import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chapitres, sousChapitres } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { ensureSousChapitresSchema } from "@/lib/sous-chapitres-schema";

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

const createSousChapitreSchema = z.object({
  chapitre_id: z.string().uuid("Chapitre invalide."),
  numero: z.string().trim().min(1).max(40).default("1.1"),
  titre: z.string().trim().min(2, "Le titre doit contenir au moins 2 caractères.").max(160),
  objectif: z
    .string()
    .trim()
    .max(5000, "La description ne doit pas dépasser 5 000 caractères.")
    .default(""),
  ordre: z.coerce.number().int().min(1).max(999).default(1),
});

const updateSousChapitreSchema = z.object({
  id: z.string().uuid("Identifiant de sous-chapitre invalide."),
  numero: z.string().trim().min(1).max(40).optional(),
  titre: z.string().trim().min(2, "Le titre doit contenir au moins 2 caractères.").max(160).optional(),
  objectif: z
    .string()
    .trim()
    .max(5000, "La description ne doit pas dépasser 5 000 caractères.")
    .optional(),
  ordre: z.coerce.number().int().min(1).max(999).optional(),
});

const deleteSousChapitreSchema = z.object({
  id: z.string().uuid("Identifiant de sous-chapitre invalide."),
});

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    await ensureSousChapitresSchema();

    const body = await request.json();
    const parsed = createSousChapitreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [parentChap] = await db
      .select({ id: chapitres.id })
      .from(chapitres)
      .where(eq(chapitres.id, d.chapitre_id))
      .limit(1);

    if (!parentChap) {
      return NextResponse.json({ error: "Chapitre parent introuvable." }, { status: 404 });
    }

    let slug = slugify(d.titre);
    if (!slug) slug = `sous-chapitre-${Date.now()}`;

    const existing = await db
      .select({ id: sousChapitres.id })
      .from(sousChapitres)
      .where(and(eq(sousChapitres.chapitreId, d.chapitre_id), eq(sousChapitres.slug, slug)))
      .limit(1);

    if (existing.length > 0) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const [created] = await db
      .insert(sousChapitres)
      .values({
        chapitreId: d.chapitre_id,
        numero: d.numero,
        titre: d.titre,
        slug,
        objectif: d.objectif,
        ordre: d.ordre,
      })
      .returning();

    return NextResponse.json({ sous_chapitre: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/sous-chapitres]", err);
    return NextResponse.json(
      { error: "Impossible de créer le sous-chapitre." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    await ensureSousChapitresSchema();

    const body = await request.json();
    const parsed = updateSousChapitreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof sousChapitres.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (d.numero !== undefined) patch.numero = d.numero;
    if (d.titre !== undefined) patch.titre = d.titre;
    if (d.objectif !== undefined) patch.objectif = d.objectif;
    if (d.ordre !== undefined) patch.ordre = d.ordre;

    const [updated] = await db
      .update(sousChapitres)
      .set(patch)
      .where(eq(sousChapitres.id, d.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Sous-chapitre introuvable." }, { status: 404 });
    }

    return NextResponse.json({ sous_chapitre: updated });
  } catch (err) {
    console.error("[PATCH /api/admin/sous-chapitres]", err);
    return NextResponse.json(
      { error: "Impossible de modifier le sous-chapitre." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    await ensureSousChapitresSchema();

    const body = await request.json();
    const parsed = deleteSousChapitreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Identifiant invalide." },
        { status: 400 }
      );
    }

    await db.delete(sousChapitres).where(eq(sousChapitres.id, parsed.data.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/sous-chapitres]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer le sous-chapitre." },
      { status: 500 }
    );
  }
}
