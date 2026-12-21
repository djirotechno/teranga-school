import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { coursCommentaires, coursCommentairesLikes } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function POST(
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
    .select({ id: coursCommentaires.id })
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

  try {
    const [existing] = await db
      .select({ userId: coursCommentairesLikes.userId })
      .from(coursCommentairesLikes)
      .where(
        and(
          eq(coursCommentairesLikes.commentaireId, commentaireId),
          eq(coursCommentairesLikes.userId, profile.id)
        )
      )
      .limit(1);

    let isHelpful: boolean;
    if (existing) {
      await db
        .delete(coursCommentairesLikes)
        .where(
          and(
            eq(coursCommentairesLikes.commentaireId, commentaireId),
            eq(coursCommentairesLikes.userId, profile.id)
          )
        );
      isHelpful = false;
    } else {
      await db
        .insert(coursCommentairesLikes)
        .values({
          commentaireId,
          userId: profile.id,
        })
        .onConflictDoNothing();
      isHelpful = true;
    }

    const [agg] = await db
      .select({ total: count() })
      .from(coursCommentairesLikes)
      .where(eq(coursCommentairesLikes.commentaireId, commentaireId));

    return NextResponse.json({
      is_helpful: isHelpful,
      helpful_count: Number(agg?.total ?? 0),
    });
  } catch (err) {
    console.error("[POST /api/cours/[id]/commentaires/[commentaireId]/utile]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre réaction." },
      { status: 500 }
    );
  }
}
