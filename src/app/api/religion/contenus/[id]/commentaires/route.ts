import { NextResponse } from "next/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  profiles,
  religionCommentaires,
  religionCommentairesLikes,
  religionDocuments,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  createNotifications,
  type CreateNotificationInput,
} from "@/lib/notifications";
import { publishCommentChange } from "@/lib/realtime";
import {
  ensureReligionSchema,
  getReligionTeacherIds,
} from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

const createCommentSchema = z
  .object({
    parent_id: z.string().uuid("Commentaire parent invalide.").optional().nullable(),
    contenu: z.string().trim().max(2000, "Commentaire trop long.").optional().nullable(),
    audio_url: z.string().trim().max(1000).optional().nullable(),
    audio_duration: z.number().int().min(1).max(600).optional().nullable(),
    video_timestamp_seconds: z.number().int().min(0).max(86400).optional().nullable(),
  })
  .refine(
    (data) => Boolean((data.contenu && data.contenu.length > 0) || data.audio_url),
    { message: "Ajoutez un message texte ou une note vocale." }
  );

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de contenu invalide." }, { status: 400 });
  }

  try {
    await ensureReligionSchema();

    const rows = await db
      .select({
        id: religionCommentaires.id,
        contenuId: religionCommentaires.contenuId,
        parentId: religionCommentaires.parentId,
        authorId: religionCommentaires.authorId,
        authorName: profiles.fullName,
        authorRole: profiles.role,
        contenu: religionCommentaires.contenu,
        audioUrl: religionCommentaires.audioUrl,
        audioDuration: religionCommentaires.audioDuration,
        videoTimestampSeconds: religionCommentaires.videoTimestampSeconds,
        createdAt: religionCommentaires.createdAt,
        updatedAt: religionCommentaires.updatedAt,
      })
      .from(religionCommentaires)
      .innerJoin(profiles, eq(religionCommentaires.authorId, profiles.id))
      .where(eq(religionCommentaires.contenuId, id))
      .orderBy(desc(religionCommentaires.createdAt));

    const helpfulCounts = new Map<string, number>();
    const helpfulByMe = new Set<string>();

    if (rows.length > 0) {
      const likeRows = await db
        .select({
          commentaireId: religionCommentairesLikes.commentaireId,
          userId: religionCommentairesLikes.userId,
        })
        .from(religionCommentairesLikes)
        .where(
          inArray(
            religionCommentairesLikes.commentaireId,
            rows.map((r) => r.id)
          )
        );

      for (const l of likeRows) {
        helpfulCounts.set(l.commentaireId, (helpfulCounts.get(l.commentaireId) ?? 0) + 1);
        if (l.userId === profile.id) {
          helpfulByMe.add(l.commentaireId);
        }
      }
    }

    return NextResponse.json({
      commentaires: rows.map((r) => ({
        id: r.id,
        cours_id: r.contenuId,
        parent_id: r.parentId ?? null,
        author_id: r.authorId,
        author_name: r.authorName,
        author_role: r.authorRole,
        contenu: r.contenu,
        audio_url: r.audioUrl,
        audio_duration: r.audioDuration,
        video_timestamp_seconds: r.videoTimestampSeconds ?? null,
        helpful_count: helpfulCounts.get(r.id) ?? 0,
        is_helpful: helpfulByMe.has(r.id),
        created_at: r.createdAt.toISOString(),
        updated_at: r.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[GET /api/religion/contenus/[id]/commentaires]", err);
    return NextResponse.json(
      { error: "Impossible de charger les commentaires de cette vidéo." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de contenu invalide." }, { status: 400 });
  }

  try {
    await ensureReligionSchema();

    const [existingContent] = await db
      .select({
        id: religionDocuments.id,
        titre: religionDocuments.titre,
        auteurId: religionDocuments.auteurId,
      })
      .from(religionDocuments)
      .where(eq(religionDocuments.id, id))
      .limit(1);

    if (!existingContent) {
      return NextResponse.json({ error: "Contenu Religion introuvable." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = createCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    let resolvedParentId: string | null = null;
    let parentAuthorId: string | null = null;
    if (parsed.data.parent_id) {
      const [parentRow] = await db
        .select({
          id: religionCommentaires.id,
          parentId: religionCommentaires.parentId,
          authorId: religionCommentaires.authorId,
        })
        .from(religionCommentaires)
        .where(
          and(
            eq(religionCommentaires.id, parsed.data.parent_id),
            eq(religionCommentaires.contenuId, id)
          )
        )
        .limit(1);

      if (!parentRow) {
        return NextResponse.json(
          { error: "Commentaire parent introuvable." },
          { status: 404 }
        );
      }

      resolvedParentId = parentRow.parentId ?? parentRow.id;
      parentAuthorId = parentRow.authorId;
    }

    const audioUrl = parsed.data.audio_url?.trim() || null;
    const cleanText = parsed.data.contenu?.trim() || null;

    const [created] = await db
      .insert(religionCommentaires)
      .values({
        contenuId: id,
        parentId: resolvedParentId,
        authorId: profile.id,
        contenu: cleanText,
        audioUrl,
        audioDuration: audioUrl ? parsed.data.audio_duration ?? 1 : null,
        videoTimestampSeconds:
          typeof parsed.data.video_timestamp_seconds === "number"
            ? parsed.data.video_timestamp_seconds
            : null,
      })
      .returning();

    // Notifier l'auteur du contenu, les enseignants Religion et l'auteur du commentaire parent
    try {
      const religionTeacherIds = await getReligionTeacherIds();
      const candidateIds = new Set<string>(religionTeacherIds);
      if (existingContent.auteurId) candidateIds.add(existingContent.auteurId);
      if (parentAuthorId) candidateIds.add(parentAuthorId);
      candidateIds.delete(profile.id);

      if (candidateIds.size > 0) {
        const recipients = await db
          .select({
            id: profiles.id,
            role: profiles.role,
            preferences: profiles.preferences,
          })
          .from(profiles)
          .where(
            and(
              eq(profiles.statut, "actif"),
              inArray(profiles.id, Array.from(candidateIds)),
              ne(profiles.id, profile.id)
            )
          );

        const notifInputs: CreateNotificationInput[] = [];
        for (const recipient of recipients) {
          if (recipient.role === "eleve" && recipient.preferences?.notif_forum === false) {
            continue;
          }
          const linkUrl =
            recipient.role === "enseignant"
              ? "/enseignant/cours"
              : recipient.role === "admin"
              ? "/admin/contenus"
              : `/religion?video=${id}`;
          notifInputs.push({
            userId: recipient.id,
            type: "forum_reply",
            title: `${profile.fullName} a commenté une vidéo Religion`.slice(0, 140),
            body: `${existingContent.titre}${cleanText ? ` : ${cleanText}` : " (Note vocale)"}`.slice(
              0,
              180
            ),
            linkUrl,
          });
        }
        await createNotifications(notifInputs);
      }
    } catch (notifErr) {
      console.error("[POST /api/religion/contenus/[id]/commentaires] notifications:", notifErr);
    }

    publishCommentChange(`religion:${id}`, {
      action: "created",
      commentId: created.id,
      actorId: profile.id,
      createdAt: created.createdAt.toISOString(),
    });

    return NextResponse.json(
      {
        commentaire: {
          id: created.id,
          cours_id: created.contenuId,
          parent_id: created.parentId ?? null,
          author_id: created.authorId,
          author_name: profile.fullName,
          author_role: profile.role,
          contenu: created.contenu,
          audio_url: created.audioUrl,
          audio_duration: created.audioDuration,
          video_timestamp_seconds: created.videoTimestampSeconds ?? null,
          helpful_count: 0,
          is_helpful: false,
          created_at: created.createdAt.toISOString(),
          updated_at: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/religion/contenus/[id]/commentaires]", err);
    return NextResponse.json(
      { error: "Impossible de publier votre commentaire." },
      { status: 500 }
    );
  }
}
