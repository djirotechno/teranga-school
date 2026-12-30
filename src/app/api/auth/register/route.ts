import { NextResponse } from "next/server";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  codesParrainage,
  parrainageUtilisations,
  profiles,
  user,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { resolveNiveauForDb } from "@/lib/niveau-enum";
import {
  ensureParrainageSchema,
  normalizeReferralCode,
  validateReferralCodeAvailability,
} from "@/lib/parrainage-schema";
import {
  getPhoneLookupCandidates,
  normalizePhoneNumber,
  phoneToInternalEmail,
} from "@/lib/utils/phone";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Le prénom et nom doit contenir au moins 2 caractères.")
    .max(120),
  phone: z.string().trim().min(6, "Le numéro de téléphone est obligatoire.").max(30),
  email: z
    .string()
    .trim()
    .max(255)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, {
      message: "Merci de saisir une adresse e-mail valide (ou laisse le champ vide).",
    }),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128),
  etablissement: z
    .string()
    .trim()
    .max(160, "Le nom de l'établissement est trop long.")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  niveau: z
    .enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"])
    .optional()
    .default("Terminale"),
  serie: z
    .enum(["L", "L1", "L2", "S", "S1", "S2", "G", "Autre"])
    .optional()
    .default("L"),
  pole: z.enum(["ecole", "religion"]).optional().default("ecole"),
  code_parrainage: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
}).superRefine((data, ctx) => {
  if (data.pole !== "religion" && (!data.etablissement || data.etablissement.length < 2)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["etablissement"],
      message: "Le nom de ton établissement est obligatoire.",
    });
  }
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données d'inscription invalides." },
        { status: 400 }
      );
    }

    const {
      full_name,
      email: optionalEmail,
      password,
      pole,
      etablissement,
      code_parrainage: rawReferralCode,
    } = parsed.data;
    const niveau = pole === "religion" ? "Autre" : parsed.data.niveau;
    const serie = pole === "religion" ? "Autre" : parsed.data.serie;
    const resolvedEtablissement = pole === "religion" ? null : etablissement;
    const normalizedPhone = normalizePhoneNumber(parsed.data.phone);
    const phoneCandidates = getPhoneLookupCandidates(parsed.data.phone);

    if (!normalizedPhone || phoneCandidates.length === 0) {
      return NextResponse.json(
        {
          error:
            "Merci de saisir un numéro de téléphone valide (ex : +221 77 123 45 67, +33 6 12 34 56 78, +1 514 555 0199).",
        },
        { status: 400 }
      );
    }

    // 1. Vérifier unicité du téléphone (normalisé ou mêmes chiffres E.164 / locaux)
    const [existingByPhone] = await db
      .select({ id: user.id })
      .from(user)
      .where(
        or(
          eq(user.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${user.phone}, ''), '\\D', '', 'g') IN (${sql.join(
            phoneCandidates.map((c) => sql`${c}`),
            sql`, `
          )})`
        )
      )
      .limit(1);

    if (existingByPhone) {
      return NextResponse.json(
        { error: "Ce numéro de téléphone est déjà associé à un compte." },
        { status: 409 }
      );
    }

    const [existingProfileByPhone] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(
        or(
          eq(profiles.phone, normalizedPhone),
          sql`regexp_replace(coalesce(${profiles.phone}, ''), '\\D', '', 'g') IN (${sql.join(
            phoneCandidates.map((c) => sql`${c}`),
            sql`, `
          )})`
        )
      )
      .limit(1);

    if (existingProfileByPhone) {
      return NextResponse.json(
        { error: "Ce numéro de téléphone est déjà associé à un compte." },
        { status: 409 }
      );
    }

    // 2. Vérifier unicité de l'e-mail si renseigné
    if (optionalEmail) {
      const [existingByEmail] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, optionalEmail))
        .limit(1);

      if (existingByEmail) {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cette adresse e-mail. Essaie de te connecter." },
          { status: 409 }
        );
      }
    }

    // 2b. Valider le code de parrainage si renseigné
    let matchedReferralCode: { id: string; code: string } | null = null;
    if (rawReferralCode) {
      const normalizedCode = normalizeReferralCode(rawReferralCode);
      if (!normalizedCode) {
        return NextResponse.json(
          { error: "Le format du code de parrainage est invalide." },
          { status: 400 }
        );
      }

      const parrainageReady = await ensureParrainageSchema();
      if (!parrainageReady) {
        return NextResponse.json(
          { error: "Le système de parrainage est temporairement indisponible." },
          { status: 503 }
        );
      }

      const [codeRow] = await db
        .select({
          id: codesParrainage.id,
          code: codesParrainage.code,
          isActive: codesParrainage.isActive,
          expiresAt: codesParrainage.expiresAt,
          maxUtilisations: codesParrainage.maxUtilisations,
          utilisationsCount: codesParrainage.utilisationsCount,
        })
        .from(codesParrainage)
        .where(eq(codesParrainage.code, normalizedCode))
        .limit(1);

      const check = validateReferralCodeAvailability(codeRow ?? null);
      if (!check.valid || !codeRow) {
        return NextResponse.json(
          { error: check.reason ?? "Code de parrainage invalide." },
          { status: 400 }
        );
      }

      matchedReferralCode = { id: codeRow.id, code: codeRow.code };
    }

    // 3. Générer l'identifiant interne Better Auth côté serveur si aucun e-mail fourni
    const authEmail = optionalEmail ?? phoneToInternalEmail(normalizedPhone);
    const dbNiveau = await resolveNiveauForDb(niveau);

    const signUpResponse = await auth.api.signUpEmail({
      body: {
        email: authEmail,
        password,
        name: full_name,
        phone: normalizedPhone,
        niveau: dbNiveau,
        serie,
      },
      headers: request.headers,
      asResponse: true,
    });

    if (!signUpResponse.ok) {
      const errData = (await signUpResponse.json().catch(() => ({}))) as {
        message?: string;
        code?: string;
      };
      const msgLower = (errData.message ?? "").toLowerCase();
      if (msgLower.includes("phone") || msgLower.includes("téléphone")) {
        return NextResponse.json(
          { error: "Ce numéro de téléphone est déjà associé à un compte." },
          { status: 409 }
        );
      }
      if (msgLower.includes("already") || errData.code === "USER_ALREADY_EXISTS") {
        return NextResponse.json(
          { error: "Un compte existe déjà avec cet identifiant. Essaie de te connecter." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: errData.message ?? "Erreur lors de la création du compte." },
        { status: signUpResponse.status }
      );
    }

    // Persister l'établissement et le pôle (ecole | religion) dans profiles et s'assurer que profiles.email = null sans e-mail réel
    const [updatedProfile] = await db
      .update(profiles)
      .set({
        ...(optionalEmail ? {} : { email: null }),
        etablissement: resolvedEtablissement,
        preferences: {
          wolof_support: false,
          notif_forum: true,
          notif_cours: true,
          notif_rappels: true,
          pole,
        },
      })
      .where(eq(profiles.phone, normalizedPhone))
      .returning({ id: profiles.id })
      .catch(() => [] as Array<{ id: string }>);

    // Enregistrer l'utilisation du code de parrainage si un code valide a été fourni
    if (matchedReferralCode && updatedProfile?.id) {
      try {
        const [incremented] = await db
          .update(codesParrainage)
          .set({
            utilisationsCount: sql`${codesParrainage.utilisationsCount} + 1`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(codesParrainage.id, matchedReferralCode.id),
              eq(codesParrainage.isActive, true),
              or(
                isNull(codesParrainage.maxUtilisations),
                lt(codesParrainage.utilisationsCount, codesParrainage.maxUtilisations)
              )
            )
          )
          .returning({ id: codesParrainage.id });

        if (incremented) {
          await db
            .insert(parrainageUtilisations)
            .values({
              codeId: matchedReferralCode.id,
              eleveId: updatedProfile.id,
            })
            .onConflictDoNothing();
        }
      } catch (refErr) {
        console.error("[POST /api/auth/register] parrainage record error:", refErr);
      }
    }

    return signUpResponse;
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      { error: "Impossible de créer le compte pour le moment." },
      { status: 500 }
    );
  }
}
