import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { coursCommentaires } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { publishCommentChange } from "@/lib/realtime";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const updateCommentSchema = z.object({
  contenu: z.string().trim().max(2000, "Commentaire trop long.").optional().nullable(),
  video_timestamp_seconds: z.number().int().min(0).max(86400).optional().nullable(),
});

export async function PATCH(
  request: Request,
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
      coursId: coursCommentaires.coursId,
      parentId: coursCommentaires.parentId,
      authorId: coursCommentaires.authorId,
      audioUrl: coursCommentaires.audioUrl,
      audioDuration: coursCommentaires.audioDuration,
      videoTimestampSeconds: coursCommentaires.videoTimestampSeconds,
      createdAt: coursCommentaires.createdAt,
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

  if (comment.authorId !== profile.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez modifier que vos propres commentaires." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = updateCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const nextContent = parsed.data.contenu?.trim() || null;
    if (!nextContent && !comment.audioUrl) {
      return NextResponse.json(
        { error: "Le commentaire ne peut pas être vide." },
        { status: 400 }
      );
    }

    const nextTimestamp =
      comment.parentId !== null
        ? null
        : parsed.data.video_timestamp_seconds !== undefined
          ? parsed.data.video_timestamp_seconds
          : comment.videoTimestampSeconds;

    const [updated] = await db
      .update(coursCommentaires)
      .set({
        contenu: nextContent,
        videoTimestampSeconds: nextTimestamp,
        updatedAt: new Date(),
      })
      .where(eq(coursCommentaires.id, commentaireId))
      .returning();

    publishCommentChange(`cours:${coursId}`, {
      action: "updated",
      commentId: updated.id,
      actorId: profile.id,
      createdAt: updated.updatedAt.toISOString(),
    });

    return NextResponse.json({
      commentaire: {
        id: updated.id,
        cours_id: updated.coursId,
        parent_id: updated.parentId ?? null,
        author_id: updated.authorId,
        author_name: profile.fullName,
        author_role: profile.role,
        contenu: updated.contenu,
        audio_url: updated.audioUrl,
        audio_duration: updated.audioDuration,
        video_timestamp_seconds: updated.videoTimestampSeconds ?? null,
        created_at: updated.createdAt.toISOString(),
        updated_at: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("[PATCH /api/cours/[id]/commentaires/[commentaireId]]", err);
    return NextResponse.json(
      { error: "Impossible de modifier ce commentaire." },
      { status: 500 }
    );
  }
}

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
    const childReplies = await db
      .select({ audioUrl: coursCommentaires.audioUrl })
      .from(coursCommentaires)
      .where(eq(coursCommentaires.parentId, commentaireId));

    await db.delete(coursCommentaires).where(eq(coursCommentaires.id, commentaireId));

    const audioUrlsToDelete = [
      comment.audioUrl,
      ...childReplies.map((r) => r.audioUrl),
    ].filter((u): u is string => Boolean(u));

    for (const url of audioUrlsToDelete) {
      const parsed = parseStoredFileUrl(url);
      if (parsed) {
        await deleteUploadedFile(parsed.bucket, parsed.key).catch(() => {});
      }
    }

    publishCommentChange(`cours:${coursId}`, {
      action: "deleted",
      commentId: commentaireId,
      actorId: profile.id,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/cours/[id]/commentaires/[commentaireId]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce commentaire." },
      { status: 500 }
    );
  }
}
