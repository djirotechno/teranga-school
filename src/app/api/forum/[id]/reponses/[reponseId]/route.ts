import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { forumReponses } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const patchReponseSchema = z.object({
  is_validated: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; reponseId: string }> }
) {
  const { errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id: discussionId, reponseId } = await context.params;
  if (
    !z.string().uuid().safeParse(discussionId).success ||
    !z.string().uuid().safeParse(reponseId).success
  ) {
    return NextResponse.json(
      { error: "Identifiant invalide." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const parsed = patchReponseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides." }, { status: 400 });
    }

    const [updated] = await db
      .update(forumReponses)
      .set({ isValidated: parsed.data.is_validated, updatedAt: new Date() })
      .where(
        and(
          eq(forumReponses.id, reponseId),
          eq(forumReponses.discussionId, discussionId)
        )
      )
      .returning({ id: forumReponses.id, isValidated: forumReponses.isValidated });

    if (!updated) {
      return NextResponse.json(
        { error: "Réponse introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, is_validated: updated.isValidated });
  } catch (err) {
    console.error("[PATCH /api/forum/[id]/reponses/[reponseId]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour la réponse." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; reponseId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: discussionId, reponseId } = await context.params;
  if (
    !z.string().uuid().safeParse(discussionId).success ||
    !z.string().uuid().safeParse(reponseId).success
  ) {
    return NextResponse.json(
      { error: "Identifiant invalide." },
      { status: 400 }
    );
  }

  const [rep] = await db
    .select({
      id: forumReponses.id,
      authorId: forumReponses.authorId,
      audioUrl: forumReponses.audioUrl,
    })
    .from(forumReponses)
    .where(
      and(
        eq(forumReponses.id, reponseId),
        eq(forumReponses.discussionId, discussionId)
      )
    )
    .limit(1);

  if (!rep) {
    return NextResponse.json(
      { error: "Réponse introuvable." },
      { status: 404 }
    );
  }

  const canDelete =
    rep.authorId === profile.id ||
    profile.role === "enseignant" ||
    profile.role === "admin";

  if (!canDelete) {
    return NextResponse.json(
      { error: "Action réservée à l'auteur ou à l'équipe pédagogique." },
      { status: 403 }
    );
  }

  try {
    await db.delete(forumReponses).where(eq(forumReponses.id, reponseId));

    if (rep.audioUrl) {
      const parsed = parseStoredFileUrl(rep.audioUrl);
      if (parsed) {
        await deleteUploadedFile(parsed.bucket, parsed.key).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/forum/[id]/reponses/[reponseId]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer la réponse." },
      { status: 500 }
    );
  }
}
