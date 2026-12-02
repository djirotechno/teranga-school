import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cours } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const updateCoursSchema = z.object({
  titre: z.string().trim().min(3, "Le titre est trop court.").max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  duree_secondes: z.number().int().min(0).max(86400).optional(),
  statut: z.enum(["brouillon", "publie", "archive"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  const [existing] = await db
    .select({ id: cours.id, enseignantId: cours.enseignantId })
    .from(cours)
    .where(eq(cours.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
  }

  if (profile.role !== "admin" && existing.enseignantId !== profile.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez modifier que vos propres cours." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = updateCoursSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof cours.$inferInsert> = {};
    if (d.titre !== undefined) patch.titre = d.titre;
    if (d.description !== undefined) patch.description = d.description;
    if (d.duree_secondes !== undefined) patch.dureeSecondes = d.duree_secondes;
    if (d.statut !== undefined) patch.statut = d.statut;

    await db.update(cours).set(patch).where(eq(cours.id, id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/cours/[id]]", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du cours." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  const [existing] = await db
    .select({ id: cours.id, enseignantId: cours.enseignantId })
    .from(cours)
    .where(eq(cours.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
  }

  if (profile.role !== "admin" && existing.enseignantId !== profile.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez supprimer que vos propres cours." },
      { status: 403 }
    );
  }

  await db.delete(cours).where(eq(cours.id, id));
  return NextResponse.json({ ok: true });
}
