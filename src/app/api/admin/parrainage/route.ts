import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { codesParrainage, parrainageUtilisations, profiles } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import {
  ensureParrainageSchema,
  normalizeReferralCode,
} from "@/lib/parrainage-schema";

export const dynamic = "force-dynamic";

const createCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Le code doit contenir au moins 3 caractères.")
    .max(32, "Le code ne peut pas dépasser 32 caractères."),
  label: z
    .string()
    .trim()
    .max(120, "Le libellé est trop long.")
    .optional()
    .default(""),
  description: z
    .string()
    .trim()
    .max(400, "La description est trop longue.")
    .optional()
    .default(""),
  max_utilisations: z
    .union([z.number().int().min(1).max(100000), z.null()])
    .optional()
    .default(null),
  expires_at: z.string().trim().optional().nullable().default(null),
  is_active: z.boolean().optional().default(true),
});

export async function GET() {
  const { errorResponse } = await requireAdminPermission("abonnements", "read");
  if (errorResponse) return errorResponse;

  try {
    const ready = await ensureParrainageSchema();
    if (!ready) {
      return NextResponse.json(
        {
          error:
            "Les tables de parrainage ne sont pas encore initialisées en base de données.",
        },
        { status: 503 }
      );
    }

    const rows = await db
      .select({
        id: codesParrainage.id,
        code: codesParrainage.code,
        label: codesParrainage.label,
        description: codesParrainage.description,
        maxUtilisations: codesParrainage.maxUtilisations,
        utilisationsCount: codesParrainage.utilisationsCount,
        isActive: codesParrainage.isActive,
        expiresAt: codesParrainage.expiresAt,
        createdAt: codesParrainage.createdAt,
        creatorName: profiles.fullName,
      })
      .from(codesParrainage)
      .leftJoin(profiles, eq(codesParrainage.createdBy, profiles.id))
      .orderBy(desc(codesParrainage.createdAt));

    const codeIds = rows.map((r) => r.id);
    const usageRows =
      codeIds.length > 0
        ? await db
            .select({
              id: parrainageUtilisations.id,
              codeId: parrainageUtilisations.codeId,
              createdAt: parrainageUtilisations.createdAt,
              eleveId: profiles.id,
              eleveNom: profiles.fullName,
              elevePhone: profiles.phone,
              eleveEtablissement: profiles.etablissement,
            })
            .from(parrainageUtilisations)
            .innerJoin(profiles, eq(parrainageUtilisations.eleveId, profiles.id))
            .where(inArray(parrainageUtilisations.codeId, codeIds))
            .orderBy(desc(parrainageUtilisations.createdAt))
        : [];

    const usagesByCode = new Map<
      string,
      Array<{
        id: string;
        eleve_id: string;
        eleve_nom: string;
        eleve_phone: string | null;
        eleve_etablissement: string | null;
        created_at: string;
      }>
    >();

    for (const u of usageRows) {
      const list = usagesByCode.get(u.codeId) ?? [];
      list.push({
        id: u.id,
        eleve_id: u.eleveId,
        eleve_nom: u.eleveNom,
        eleve_phone: u.elevePhone,
        eleve_etablissement: u.eleveEtablissement,
        created_at: u.createdAt.toISOString(),
      });
      usagesByCode.set(u.codeId, list);
    }

    const now = Date.now();
    const formatted = rows.map((r) => ({
      id: r.id,
      code: r.code,
      label: r.label,
      description: r.description,
      max_utilisations: r.maxUtilisations,
      utilisations_count: r.utilisationsCount,
      is_active: r.isActive,
      expires_at: r.expiresAt ? r.expiresAt.toISOString() : null,
      created_at: r.createdAt.toISOString(),
      creator_name: r.creatorName ?? null,
      filleuls: usagesByCode.get(r.id) ?? [],
    }));

    const totalCodes = formatted.length;
    const activeCodes = formatted.filter(
      (c) =>
        c.is_active &&
        (!c.expires_at || new Date(c.expires_at).getTime() > now) &&
        (c.max_utilisations === null || c.utilisations_count < c.max_utilisations)
    ).length;
    const totalUtilisations = formatted.reduce(
      (sum, c) => sum + c.utilisations_count,
      0
    );

    return NextResponse.json({
      codes: formatted,
      stats: {
        total_codes: totalCodes,
        active_codes: activeCodes,
        total_utilisations: totalUtilisations,
      },
    });
  } catch (err) {
    console.error("[GET /api/admin/parrainage]", err);
    return NextResponse.json(
      { error: "Impossible de charger les codes de parrainage." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireAdminPermission("abonnements", "write");
  if (errorResponse) return errorResponse;

  try {
    const ready = await ensureParrainageSchema();
    if (!ready) {
      return NextResponse.json(
        {
          error:
            "Les tables de parrainage ne sont pas encore initialisées en base de données.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = createCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Données de code de parrainage invalides.",
        },
        { status: 400 }
      );
    }

    const normalizedCode = normalizeReferralCode(parsed.data.code);
    if (!normalizedCode) {
      return NextResponse.json(
        {
          error:
            "Format de code invalide : utilisez 3 à 32 caractères (lettres, chiffres, tiret ou underscore).",
        },
        { status: 400 }
      );
    }

    let expiresDate: Date | null = null;
    if (parsed.data.expires_at) {
      const dt = new Date(parsed.data.expires_at);
      if (Number.isNaN(dt.getTime())) {
        return NextResponse.json(
          { error: "Date d'expiration invalide." },
          { status: 400 }
        );
      }
      expiresDate = dt;
    }

    const [existing] = await db
      .select({ id: codesParrainage.id })
      .from(codesParrainage)
      .where(eq(codesParrainage.code, normalizedCode))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: `Le code « ${normalizedCode} » existe déjà.` },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(codesParrainage)
      .values({
        code: normalizedCode,
        label: parsed.data.label,
        description: parsed.data.description,
        maxUtilisations: parsed.data.max_utilisations,
        isActive: parsed.data.is_active,
        expiresAt: expiresDate,
        createdBy: profile.id,
      })
      .returning();

    return NextResponse.json(
      {
        code: {
          id: created.id,
          code: created.code,
          label: created.label,
          description: created.description,
          max_utilisations: created.maxUtilisations,
          utilisations_count: created.utilisationsCount,
          is_active: created.isActive,
          expires_at: created.expiresAt ? created.expiresAt.toISOString() : null,
          created_at: created.createdAt.toISOString(),
          creator_name: profile.fullName,
          filleuls: [],
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/admin/parrainage]", err);
    return NextResponse.json(
      { error: "Impossible de créer le code de parrainage." },
      { status: 500 }
    );
  }
}
