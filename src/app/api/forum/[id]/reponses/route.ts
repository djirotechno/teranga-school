import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { forumDiscussions, forumReponses } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const createReponseSchema = z
  .object({
    contenu: z.string().trim().max(4000).nullable().optional(),
    audio_url: z.string().trim().max(500).nullable().optional(),
    audio_duration: z.number().int().min(0).max(3600).nullable().optional(),
  })
  .refine((data) => Boolean(data.contenu?.trim() || data.audio_url), {
    message: "Veuillez saisir une réponse ou joindre une note vocale.",
  });

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: discussionId } = await context.params;
  if (!z.string().uuid().safeParse(discussionId).success) {
    return NextResponse.json({ error: "Identifiant de discussion invalide." }, { status: 400 });
  }

  const [disc] = await db
    .select({ id: forumDiscussions.id })
    .from(forumDiscussions)
    .where(eq(forumDiscussions.id, discussionId))
    .limit(1);

  if (!disc) {
    return NextResponse.json({ error: "Discussion introuvable." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = createReponseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const isStaff = profile.role === "enseignant" || profile.role === "admin";
    const [created] = await db
      .insert(forumReponses)
      .values({
        discussionId,
        authorId: profile.id,
        contenu: parsed.data.contenu?.trim() || (parsed.data.audio_url ? "Réponse vocale" : null),
        audioUrl: parsed.data.audio_url ?? null,
        audioDuration: parsed.data.audio_duration ?? null,
        isTeacherReply: isStaff,
        isValidated: isStaff,
      })
      .returning();

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/forum/[id]/reponses]", err);
    return NextResponse.json(
      { error: "Impossible d'envoyer la réponse." },
      { status: 500 }
    );
  }
}
