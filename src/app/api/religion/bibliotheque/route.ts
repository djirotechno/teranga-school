import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { profiles, religionDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  RELIGION_CATEGORY_VALUES,
  normalizeReligionCategory,
} from "@/lib/constants/religion";
import { ensureReligionSchema } from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

const createReligionDocSchema = z.object({
  titre: z.string().trim().min(3, "Le titre doit contenir au moins 3 caractères.").max(200),
  categorie: z.enum(RELIGION_CATEGORY_VALUES).default("lecture"),
  description: z.string().trim().max(2000).optional().default(""),
  fichier_url: z.string().trim().min(1, "Fichier PDF requis.").max(500),
  taille_octets: z.number().int().min(0).optional().default(0),
  nombre_pages: z.number().int().min(1).max(2000).nullable().optional(),
});

const deleteReligionDocSchema = z.object({
  id: z.string().uuid("Identifiant de document invalide."),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  await ensureReligionSchema();

  const rows = await db
    .select({
      id: religionDocuments.id,
      titre: religionDocuments.titre,
      categorie: religionDocuments.categorie,
      description: religionDocuments.description,
      fichierUrl: religionDocuments.fichierUrl,
      tailleOctets: religionDocuments.tailleOctets,
      nombrePages: religionDocuments.nombrePages,
      createdAt: religionDocuments.createdAt,
      auteurNom: profiles.fullName,
    })
    .from(religionDocuments)
    .leftJoin(profiles, eq(religionDocuments.auteurId, profiles.id))
    .where(
      and(
        eq(religionDocuments.statut, "publie"),
        eq(religionDocuments.type, "document")
      )
    )
    .orderBy(desc(religionDocuments.createdAt));

  return NextResponse.json({
    documents: rows.map((r) => ({
      id: r.id,
      titre: r.titre,
      categorie: normalizeReligionCategory(r.categorie),
      description: r.description,
      fichier_url: r.fichierUrl,
      taille_octets: r.tailleOctets,
      nombre_pages: r.nombrePages,
      auteur_nom: r.auteurNom ?? null,
      created_at: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    await ensureReligionSchema();

    const body = await request.json();
    const parsed = createReligionDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(religionDocuments)
      .values({
        titre: d.titre,
        categorie: d.categorie,
        description: d.description,
        fichierUrl: d.fichier_url,
        tailleOctets: d.taille_octets,
        nombrePages: d.nombre_pages ?? null,
        auteurId: profile.id,
        statut: "publie",
      })
      .returning({ id: religionDocuments.id });

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/religion/bibliotheque]", err);
    return NextResponse.json(
      { error: "Impossible d'ajouter le document." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireApiAuth(["admin"]);
  if (errorResponse) return errorResponse;

  try {
    await ensureReligionSchema();

    const body = await request.json();
    const parsed = deleteReligionDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Identifiant invalide." },
        { status: 400 }
      );
    }

    await db.delete(religionDocuments).where(eq(religionDocuments.id, parsed.data.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/religion/bibliotheque]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer le document." },
      { status: 500 }
    );
  }
}
