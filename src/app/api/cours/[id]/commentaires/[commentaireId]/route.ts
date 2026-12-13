import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { coursCommentaires } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; commentaireId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: coursId, commentaireId } = await context.params;
  if (
    !z.string().uuid().safeParse(coursId).success ||
    !z.string().uuid().safeParse(commentaireId).success
  ) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  const [comment] = await db
    .select({
      id: coursCommentaires.id,
      authorId: coursCommentaires.authorId,
      audioUrl: coursCommentaires.audioUrl,
    })
    .from(coursCommentaires)
    .where(
      and(
        eq(coursCommentaires.id, commentaireId),
        eq(coursCommentaires.coursId, coursId)
      )
    )
    .limit(1);

  if (!comment) {
    return NextResponse.json({ error: "Commentaire introuvable." }, { status: 404 });
  }

  const canDelete =
    comment.authorId === profile.id ||
    profile.role === "enseignant" ||
    profile.role === "admin";
  if (!canDelete) {
    return NextResponse.json(
      { error: "Vous ne pouvez supprimer que vos propres commentaires." },
      { status: 403 }
    );
  }

  try {
    await db.delete(coursCommentaires).where(eq(coursCommentaires.id, commentaireId));

    if (comment.audioUrl) {
      const parsed = parseStoredFileUrl(comment.audioUrl);
      if (parsed) {
        await deleteUploadedFile(parsed.bucket, parsed.key).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/cours/[id]/commentaires/[commentaireId]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce commentaire." },
      { status: 500 }
    );
  }
}
