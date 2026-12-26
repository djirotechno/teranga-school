import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { avisUtilisateurs } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { AVIS_STATUTS, ensureAvisSchema } from "@/lib/avis-schema";

export const dynamic = "force-dynamic";

const patchAvisSchema = z.object({
  statut: z.enum(AVIS_STATUTS),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminPermission("moderation", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    await ensureAvisSchema();
    const body = await request.json();
    const parsed = patchAvisSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Statut invalide." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(avisUtilisateurs)
      .set({
        statut: parsed.data.statut,
        updatedAt: new Date(),
      })
      .where(eq(avisUtilisateurs.id, id))
      .returning({ id: avisUtilisateurs.id, statut: avisUtilisateurs.statut });

    if (!updated) {
      return NextResponse.json({ error: "Avis introuvable." }, { status: 404 });
    }

    return NextResponse.json({ avis: updated });
  } catch (err) {
    console.error("[PATCH /api/admin/avis/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour cet avis." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminPermission("moderation", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    await ensureAvisSchema();
    const [deleted] = await db
      .delete(avisUtilisateurs)
      .where(eq(avisUtilisateurs.id, id))
      .returning({ id: avisUtilisateurs.id });

    if (!deleted) {
      return NextResponse.json({ error: "Avis introuvable." }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id: deleted.id });
  } catch (err) {
    console.error("[DELETE /api/admin/avis/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer cet avis." },
      { status: 500 }
    );
  }
}
