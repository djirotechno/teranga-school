import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chapitres } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const createChapitreSchema = z.object({
  matiere_id: z.string().uuid("Matière invalide."),
  numero: z.string().trim().min(1).max(40).default("Chapitre 01"),
  titre: z.string().trim().min(2, "Le titre doit contenir au moins 2 caractères.").max(140),
  objectif: z.string().trim().max(5000, "L'objectif pédagogique ne doit pas dépasser 5 000 caractères.").default(""),
  niveau: z
    .enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"])
    .default("Terminale"),
  serie: z
    .enum(["L", "L1", "L2", "S", "S1", "S2", "G", "Autre"])
    .nullable()
    .optional(),
  ordre: z.coerce.number().int().min(1).max(999).default(1),
});

const updateChapitreSchema = z.object({
  id: z.string().uuid("Identifiant de chapitre invalide."),
  numero: z.string().trim().min(1).max(40).optional(),
  titre: z.string().trim().min(2, "Le titre doit contenir au moins 2 caractères.").max(140).optional(),
  objectif: z.string().trim().max(5000, "L'objectif pédagogique ne doit pas dépasser 5 000 caractères.").optional(),
  niveau: z
    .enum(["Terminale", "Première", "Seconde", "Troisième", "Autre"])
    .optional(),
  serie: z
    .enum(["L", "L1", "L2", "S", "S1", "S2", "G", "Autre"])
    .nullable()
    .optional(),
  ordre: z.coerce.number().int().min(1).max(999).optional(),
});

const deleteChapitreSchema = z.object({
  id: z.string().uuid("Identifiant de chapitre invalide."),
});

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createChapitreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let slug = slugify(d.titre);
    if (!slug) slug = `chapitre-${Date.now()}`;

    const existing = await db
      .select({ id: chapitres.id })
      .from(chapitres)
      .where(and(eq(chapitres.matiereId, d.matiere_id), eq(chapitres.slug, slug)))
      .limit(1);

    if (existing.length > 0) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const [created] = await db
      .insert(chapitres)
      .values({
        matiereId: d.matiere_id,
        numero: d.numero,
        titre: d.titre,
        slug,
        objectif: d.objectif,
        niveau: d.niveau,
        serie: d.serie ?? null,
        ordre: d.ordre,
      })
      .returning();

    return NextResponse.json({ chapitre: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/chapitres]", err);
    return NextResponse.json(
      { error: "Impossible de créer le chapitre." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = updateChapitreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof chapitres.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (d.numero !== undefined) patch.numero = d.numero;
    if (d.titre !== undefined) patch.titre = d.titre;
    if (d.objectif !== undefined) patch.objectif = d.objectif;
    if (d.niveau !== undefined) patch.niveau = d.niveau;
    if (d.serie !== undefined) patch.serie = d.serie;
    if (d.ordre !== undefined) patch.ordre = d.ordre;

    const [updated] = await db
      .update(chapitres)
      .set(patch)
      .where(eq(chapitres.id, d.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Chapitre introuvable." }, { status: 404 });
    }

    return NextResponse.json({ chapitre: updated });
  } catch (err) {
    console.error("[PATCH /api/admin/chapitres]", err);
    return NextResponse.json(
      { error: "Impossible de modifier le chapitre." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = deleteChapitreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Identifiant invalide." },
        { status: 400 }
      );
    }

    await db.delete(chapitres).where(eq(chapitres.id, parsed.data.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/chapitres]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer le chapitre." },
      { status: 500 }
    );
  }
}
