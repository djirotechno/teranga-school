import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { forumDiscussions, forumReponses } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const audioUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val.startsWith("/api/uploads/notes-vocales/"),
    "URL de note vocale invalide."
  );

const createReponseSchema = z
  .object({
    contenu: z.string().trim().max(4000).nullable().optional(),
    audio_url: audioUrlSchema.nullable().optional(),
    audio_duration: z.number().int().min(1).max(3600).nullable().optional(),
    mark_resolved: z.boolean().optional(),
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
    return NextResponse.json(
      { error: "Identifiant de discussion invalide." },
      { status: 400 }
    );
  }

  const [disc] = await db
    .select({
      id: forumDiscussions.id,
      authorId: forumDiscussions.authorId,
      titre: forumDiscussions.titre,
    })
    .from(forumDiscussions)
    .where(eq(forumDiscussions.id, discussionId))
    .limit(1);

  if (!disc) {
    return NextResponse.json(
      { error: "Discussion introuvable." },
      { status: 404 }
    );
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
    const cleanContent = parsed.data.contenu?.trim() || null;
    const audioUrl = parsed.data.audio_url ?? null;
    const audioDuration =
      audioUrl && parsed.data.audio_duration && parsed.data.audio_duration > 0
        ? Math.round(parsed.data.audio_duration)
        : null;

    const [created] = await db
      .insert(forumReponses)
      .values({
        discussionId,
        authorId: profile.id,
        contenu: cleanContent || (audioUrl ? "Réponse vocale" : null),
        audioUrl,
        audioDuration,
        isTeacherReply: isStaff,
        isValidated: isStaff,
      })
      .returning();

    if (parsed.data.mark_resolved && (isStaff || disc.authorId === profile.id)) {
      await db
        .update(forumDiscussions)
        .set({ isResolved: true, updatedAt: new Date() })
        .where(eq(forumDiscussions.id, discussionId));
    }

    if (disc.authorId !== profile.id) {
      await createNotification({
        userId: disc.authorId,
        type: "forum_reply",
        title: `${profile.fullName} a répondu sur le forum`,
        body: `Discussion : ${disc.titre}`.slice(0, 140),
        linkUrl: `/forum/${discussionId}`,
      });
    }

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/forum/[id]/reponses]", err);
    return NextResponse.json(
      { error: "Impossible d'envoyer la réponse." },
      { status: 500 }
    );
  }
}
