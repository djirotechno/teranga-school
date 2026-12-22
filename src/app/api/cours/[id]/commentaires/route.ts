import { NextResponse } from "next/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chapitres, cours, coursCommentaires, coursCommentairesLikes, matieres, profiles } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  createNotifications,
  getAssignedTeacherIds,
  getCourseLinkForRole,
  type CreateNotificationInput,
} from "@/lib/notifications";
import { publishCommentChange } from "@/lib/realtime";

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
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  try {
    const rows = await db
      .select({
        id: coursCommentaires.id,
        coursId: coursCommentaires.coursId,
        parentId: coursCommentaires.parentId,
        authorId: coursCommentaires.authorId,
        authorName: profiles.fullName,
        authorRole: profiles.role,
        contenu: coursCommentaires.contenu,
        audioUrl: coursCommentaires.audioUrl,
        audioDuration: coursCommentaires.audioDuration,
        videoTimestampSeconds: coursCommentaires.videoTimestampSeconds,
        createdAt: coursCommentaires.createdAt,
        updatedAt: coursCommentaires.updatedAt,
      })
      .from(coursCommentaires)
      .innerJoin(profiles, eq(coursCommentaires.authorId, profiles.id))
      .where(eq(coursCommentaires.coursId, id))
      .orderBy(desc(coursCommentaires.createdAt));

    const helpfulCounts = new Map<string, number>();
    const helpfulByMe = new Set<string>();

    if (rows.length > 0) {
      const likeRows = await db
        .select({
          commentaireId: coursCommentairesLikes.commentaireId,
          userId: coursCommentairesLikes.userId,
        })
        .from(coursCommentairesLikes)
        .where(
          inArray(
            coursCommentairesLikes.commentaireId,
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
        cours_id: r.coursId,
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
    console.error("[GET /api/cours/[id]/commentaires]", err);
    return NextResponse.json(
      { error: "Impossible de charger les commentaires de ce cours." },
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
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  try {
    const [existingCourse] = await db
      .select({
        id: cours.id,
        titre: cours.titre,
        enseignantId: cours.enseignantId,
        chapitreSlug: chapitres.slug,
        matiereId: chapitres.matiereId,
        matiereSlug: matieres.slug,
      })
      .from(cours)
      .leftJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .leftJoin(matieres, eq(chapitres.matiereId, matieres.id))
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

    let resolvedParentId: string | null = null;
    if (parsed.data.parent_id) {
      const [parentRow] = await db
        .select({
          id: coursCommentaires.id,
          parentId: coursCommentaires.parentId,
        })
        .from(coursCommentaires)
        .where(
          and(
            eq(coursCommentaires.id, parsed.data.parent_id),
            eq(coursCommentaires.coursId, id)
          )
        )
        .limit(1);

      if (!parentRow) {
        return NextResponse.json(
          { error: "Commentaire parent introuvable pour ce cours." },
          { status: 404 }
        );
      }

      // On conserve un fil lisible à 1 niveau d'imbrication
      resolvedParentId = parentRow.parentId ?? parentRow.id;
    }

    const [created] = await db
      .insert(coursCommentaires)
      .values({
        coursId: id,
        parentId: resolvedParentId,
        authorId: profile.id,
        contenu: parsed.data.contenu || null,
        audioUrl: parsed.data.audio_url || null,
        audioDuration: parsed.data.audio_duration ?? null,
        videoTimestampSeconds: resolvedParentId ? null : (parsed.data.video_timestamp_seconds ?? null),
      })
      .returning();

    // Notifier l'auteur du cours, les enseignants de la matière et les autres participants ayant commenté (sans auto-notification)
    try {
      const [participantRows, assignedTeacherIds] = await Promise.all([
        db
          .select({ authorId: coursCommentaires.authorId })
          .from(coursCommentaires)
          .where(eq(coursCommentaires.coursId, id)),
        getAssignedTeacherIds(existingCourse.matiereId),
      ]);

      const candidateIds = new Set<string>();
      if (existingCourse.enseignantId) {
        candidateIds.add(existingCourse.enseignantId);
      }
      for (const p of participantRows) {
        candidateIds.add(p.authorId);
      }
      for (const teacherId of assignedTeacherIds) {
        candidateIds.add(teacherId);
      }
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
        for (const user of recipients) {
          if (user.role === "eleve" && user.preferences?.notif_cours === false) {
            continue;
          }
          const baseLink = getCourseLinkForRole(
            user.role,
            existingCourse.id,
            existingCourse.matiereSlug,
            existingCourse.chapitreSlug
          );
          const commentLink =
            user.role === "eleve" && baseLink.includes("/cours/")
              ? `${baseLink}?tab=discussions`
              : baseLink;
          notifInputs.push({
            userId: user.id,
            type: "forum_reply",
            title: (
              resolvedParentId
                ? `${profile.fullName} a répondu à un commentaire`
                : `${profile.fullName} a commenté un cours`
            ).slice(0, 140),
            body: `Cours : ${existingCourse.titre}`.slice(0, 180),
            linkUrl: commentLink,
          });
        }

        await createNotifications(notifInputs);
      }
    } catch (notifErr) {
      console.error("[POST /api/cours/[id]/commentaires] notifications:", notifErr);
    }

    publishCommentChange(`cours:${id}`, {
      action: "created",
      commentId: created.id,
      actorId: profile.id,
      createdAt: created.createdAt.toISOString(),
    });

    return NextResponse.json(
      {
        commentaire: {
          id: created.id,
          cours_id: created.coursId,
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
    console.error("[POST /api/cours/[id]/commentaires]", err);
    return NextResponse.json(
      { error: "Erreur lors de l'envoi du commentaire." },
      { status: 500 }
    );
  }
}
