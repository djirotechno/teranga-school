import { NextResponse } from "next/server";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cours, coursLikes } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureCoursLikesSchema } from "@/lib/cours-likes-schema";
import {
  ensureCoursPublishedAtColumn,
  isCoursVisibleToStudent,
} from "@/lib/cours-visibility";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: coursId } = await context.params;
  if (!z.string().uuid().safeParse(coursId).success) {
    return NextResponse.json(
      { error: "Identifiant de cours invalide." },
      { status: 400 }
    );
  }

  try {
    const [, likesReady] = await Promise.all([
      ensureCoursPublishedAtColumn(),
      ensureCoursLikesSchema(),
    ]);

    if (!likesReady) {
      return NextResponse.json(
        { error: "Le système de likes n'est pas encore initialisé en base de données." },
        { status: 503 }
      );
    }

    const [course] = await db
      .select({ id: cours.id, type: cours.type })
      .from(cours)
      .where(
        and(
          eq(cours.id, coursId),
          profile.role === "eleve" ? isCoursVisibleToStudent() : undefined
        )
      )
      .limit(1);

    if (!course) {
      return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
    }

    const deleted = await db
      .delete(coursLikes)
      .where(
        and(eq(coursLikes.coursId, coursId), eq(coursLikes.userId, profile.id))
      )
      .returning({ userId: coursLikes.userId });

    let isLiked = false;
    if (deleted.length === 0) {
      await db
        .insert(coursLikes)
        .values({
          coursId,
          userId: profile.id,
        })
        .onConflictDoNothing();
      isLiked = true;
    }

    const [agg] = await db
      .select({ total: count() })
      .from(coursLikes)
      .where(eq(coursLikes.coursId, coursId));

    return NextResponse.json({
      is_liked: isLiked,
      likes_count: Number(agg?.total ?? 0),
    });
  } catch (err) {
    console.error("[POST /api/cours/[id]/like]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre mention J'aime." },
      { status: 500 }
    );
  }
}
