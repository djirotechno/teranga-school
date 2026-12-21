import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { religionCommentaires, religionCommentairesLikes } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureReligionSchema } from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

export async function POST(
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

    const [comment] = await db
      .select({ id: religionCommentaires.id })
      .from(religionCommentaires)
      .where(
        and(
          eq(religionCommentaires.id, commentId),
          eq(religionCommentaires.contenuId, id)
        )
      )
      .limit(1);

    if (!comment) {
      return NextResponse.json({ error: "Commentaire introuvable." }, { status: 404 });
    }

    const [existingLike] = await db
      .select({ commentaireId: religionCommentairesLikes.commentaireId })
      .from(religionCommentairesLikes)
      .where(
        and(
          eq(religionCommentairesLikes.commentaireId, commentId),
          eq(religionCommentairesLikes.userId, profile.id)
        )
      )
      .limit(1);

    let isHelpful: boolean;
    if (existingLike) {
      await db
        .delete(religionCommentairesLikes)
        .where(
          and(
            eq(religionCommentairesLikes.commentaireId, commentId),
            eq(religionCommentairesLikes.userId, profile.id)
          )
        );
      isHelpful = false;
    } else {
      await db
        .insert(religionCommentairesLikes)
        .values({ commentaireId: commentId, userId: profile.id })
        .onConflictDoNothing();
      isHelpful = true;
    }

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(religionCommentairesLikes)
      .where(eq(religionCommentairesLikes.commentaireId, commentId));

    return NextResponse.json({
      is_helpful: isHelpful,
      helpful_count: countRow?.count ?? 0,
    });
  } catch (err) {
    console.error("[POST /api/religion/contenus/[id]/commentaires/[commentId]/utile]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour votre vote." },
      { status: 500 }
    );
  }
}
