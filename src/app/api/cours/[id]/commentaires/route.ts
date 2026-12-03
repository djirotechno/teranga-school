import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cours, coursCommentaires, profiles } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const createCommentSchema = z
  .object({
    contenu: z.string().trim().max(2000, "Commentaire trop long.").optional().nullable(),
    audio_url: z.string().trim().max(1000).optional().nullable(),
    audio_duration: z.number().int().min(1).max(600).optional().nullable(),
  })
  .refine(
    (data) => Boolean((data.contenu && data.contenu.length > 0) || data.audio_url),
    { message: "Ajoutez un message texte ou une note vocale." }
  );

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  const rows = await db
    .select({
      id: coursCommentaires.id,
      coursId: coursCommentaires.coursId,
      authorId: coursCommentaires.authorId,
      authorName: profiles.fullName,
      authorRole: profiles.role,
      contenu: coursCommentaires.contenu,
      audioUrl: coursCommentaires.audioUrl,
      audioDuration: coursCommentaires.audioDuration,
      createdAt: coursCommentaires.createdAt,
    })
    .from(coursCommentaires)
    .innerJoin(profiles, eq(coursCommentaires.authorId, profiles.id))
    .where(eq(coursCommentaires.coursId, id))
    .orderBy(desc(coursCommentaires.createdAt));

  return NextResponse.json({
    commentaires: rows.map((r) => ({
      id: r.id,
      cours_id: r.coursId,
      author_id: r.authorId,
      author_name: r.authorName,
      author_role: r.authorRole,
      contenu: r.contenu,
      audio_url: r.audioUrl,
      audio_duration: r.audioDuration,
      created_at: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  try {
    const [existingCourse] = await db
      .select({ id: cours.id })
      .from(cours)
      .where(eq(cours.id, id))
      .limit(1);

    if (!existingCourse) {
      return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(coursCommentaires)
      .values({
        coursId: id,
        authorId: profile.id,
        contenu: parsed.data.contenu || null,
        audioUrl: parsed.data.audio_url || null,
        audioDuration: parsed.data.audio_duration ?? null,
      })
      .returning();

    return NextResponse.json(
      {
        commentaire: {
          id: created.id,
          cours_id: created.coursId,
          author_id: created.authorId,
          author_name: profile.fullName,
          author_role: profile.role,
          contenu: created.contenu,
          audio_url: created.audioUrl,
          audio_duration: created.audioDuration,
          created_at: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/cours/[id]/commentaires]", err);
    return NextResponse.json(
      { error: "Erreur lors de l'envoi du commentaire." },
      { status: 500 }
    );
  }
}
