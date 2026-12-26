import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  coursCommentaires,
  forumDiscussions,
  forumReponses,
  messages,
  signalements,
} from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const treatSignalementSchema = z.object({
  statut: z.enum(["traite", "rejete"]),
  notes_moderation: z.string().trim().min(1).max(1000),
  delete_target: z.boolean().optional().default(false),
});

async function cleanupStoredFile(url?: string | null) {
  const parsed = parseStoredFileUrl(url);
  if (parsed) {
    await deleteUploadedFile(parsed.bucket, parsed.key).catch(() => {});
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireAdminPermission("moderation", "write");
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = treatSignalementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select({
        id: signalements.id,
        targetType: signalements.targetType,
        targetId: signalements.targetId,
      })
      .from(signalements)
      .where(eq(signalements.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Signalement introuvable." }, { status: 404 });
    }

    let targetDeleted = false;

    // Seul l'administrateur peut supprimer le message / contenu signalé depuis la modération
    if (parsed.data.delete_target) {
      if (existing.targetType === "forum_discussion") {
        const [deleted] = await db
          .delete(forumDiscussions)
          .where(eq(forumDiscussions.id, existing.targetId))
          .returning({ id: forumDiscussions.id, audioUrl: forumDiscussions.audioUrl });
        if (deleted) {
          targetDeleted = true;
          await cleanupStoredFile(deleted.audioUrl);
        }
      } else if (existing.targetType === "forum_reponse") {
        const [deleted] = await db
          .delete(forumReponses)
          .where(eq(forumReponses.id, existing.targetId))
          .returning({ id: forumReponses.id, audioUrl: forumReponses.audioUrl });
        if (deleted) {
          targetDeleted = true;
          await cleanupStoredFile(deleted.audioUrl);
        }
      } else if (existing.targetType === "commentaire") {
        const [deleted] = await db
          .delete(coursCommentaires)
          .where(eq(coursCommentaires.id, existing.targetId))
          .returning({ id: coursCommentaires.id, audioUrl: coursCommentaires.audioUrl });
        if (deleted) {
          targetDeleted = true;
          await cleanupStoredFile(deleted.audioUrl);
        }
      } else if (existing.targetType === "bibliotheque") {
        const [deleted] = await db
          .delete(bibliothequeDocuments)
          .where(eq(bibliothequeDocuments.id, existing.targetId))
          .returning({ id: bibliothequeDocuments.id, fichierUrl: bibliothequeDocuments.fichierUrl });
        if (deleted) {
          targetDeleted = true;
          await cleanupStoredFile(deleted.fichierUrl);
        }
      } else if (existing.targetType === "message") {
        const [deleted] = await db
          .delete(messages)
          .where(eq(messages.id, existing.targetId))
          .returning({
            id: messages.id,
            audioUrl: messages.audioUrl,
            attachmentUrl: messages.attachmentUrl,
          });
        if (deleted) {
          targetDeleted = true;
          await cleanupStoredFile(deleted.audioUrl);
          await cleanupStoredFile(deleted.attachmentUrl);
        }
      }
    }

    await db
      .update(signalements)
      .set({
        statut: parsed.data.statut,
        treatedBy: profile.id,
        treatedAt: new Date(),
        notesModeration: parsed.data.notes_moderation,
      })
      .where(eq(signalements.id, id));

    return NextResponse.json({ ok: true, target_deleted: targetDeleted });
  } catch (err) {
    console.error("[PATCH /api/admin/moderation/[id]]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la décision." },
      { status: 500 }
    );
  }
}
