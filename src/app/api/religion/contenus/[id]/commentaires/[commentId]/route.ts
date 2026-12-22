import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { religionCommentaires } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { publishCommentChange } from "@/lib/realtime";
import {
  ensureReligionSchema,
  isTeacherAssignedToReligion,
} from "@/lib/religion-schema";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const updateCommentSchema = z.object({
  contenu: z
    .string()
    .trim()
    .min(1, "Le commentaire ne peut pas être vide.")
    .max(2000, "Commentaire trop long."),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id, commentId } = await context.params;
  if (
    !z.string().uuid().safeParse(id).success ||
    !z.string().uuid().safeParse(commentId).success
  ) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    await ensureReligionSchema();

    const [existing] = await db
      .select({
        id: religionCommentaires.id,
        authorId: religionCommentaires.authorId,
      })
      .from(religionCommentaires)
      .where(
        and(
          eq(religionCommentaires.id, commentId),
          eq(religionCommentaires.contenuId, id)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Commentaire introuvable." }, { status: 404 });
    }

    if (existing.authorId !== profile.id && profile.role !== "admin") {
      return NextResponse.json(
        { error: "Vous ne pouvez modifier que vos propres commentaires." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = updateCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(religionCommentaires)
      .set({
        contenu: parsed.data.contenu,
        updatedAt: new Date(),
      })
      .where(eq(religionCommentaires.id, commentId))
      .returning();

    publishCommentChange(`religion:${id}`, {
      action: "updated",
      commentId: updated.id,
      actorId: profile.id,
      createdAt: updated.updatedAt.toISOString(),
    });

    return NextResponse.json({
      commentaire: {
        id: updated.id,
        contenu: updated.contenu,
        updated_at: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("[PATCH /api/religion/contenus/[id]/commentaires/[commentId]]", err);
    return NextResponse.json(
      { error: "Impossible de modifier ce commentaire." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id, commentId } = await context.params;
  if (
    !z.string().uuid().safeParse(id).success ||
    !z.string().uuid().safeParse(commentId).success
  ) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    await ensureReligionSchema();

    const [existing] = await db
      .select({
        id: religionCommentaires.id,
        authorId: religionCommentaires.authorId,
        audioUrl: religionCommentaires.audioUrl,
      })
      .from(religionCommentaires)
      .where(
        and(
          eq(religionCommentaires.id, commentId),
          eq(religionCommentaires.contenuId, id)
        )
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Commentaire introuvable." }, { status: 404 });
    }

    const canDelete =
      existing.authorId === profile.id ||
      profile.role === "admin" ||
      (profile.role === "enseignant" && (await isTeacherAssignedToReligion(profile.id)));

    if (!canDelete) {
      return NextResponse.json(
        { error: "Action non autorisée sur ce commentaire." },
        { status: 403 }
      );
    }

    await db.delete(religionCommentaires).where(eq(religionCommentaires.id, commentId));

    if (existing.audioUrl) {
      const ref = parseStoredFileUrl(existing.audioUrl);
      if (ref) {
        await deleteUploadedFile(ref.bucket, ref.key).catch(() => {});
      }
    }

    publishCommentChange(`religion:${id}`, {
      action: "deleted",
      commentId,
      actorId: profile.id,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/religion/contenus/[id]/commentaires/[commentId]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce commentaire." },
      { status: 500 }
    );
  }
}
