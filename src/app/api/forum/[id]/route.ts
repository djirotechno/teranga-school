import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  chapitres,
  forumDiscussions,
  forumReponses,
  matieres,
  profiles,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const patchDiscussionSchema = z.object({
  is_resolved: z.boolean(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: "Identifiant de discussion invalide." },
      { status: 400 }
    );
  }

  const [disc] = await db
    .select({
      id: forumDiscussions.id,
      authorId: forumDiscussions.authorId,
      matiereId: forumDiscussions.matiereId,
      chapitreId: forumDiscussions.chapitreId,
      titre: forumDiscussions.titre,
      contenu: forumDiscussions.contenu,
      audioUrl: forumDiscussions.audioUrl,
      audioDuration: forumDiscussions.audioDuration,
      isResolved: forumDiscussions.isResolved,
      reponsesCount: forumDiscussions.reponsesCount,
      createdAt: forumDiscussions.createdAt,
      matiereNom: matieres.nom,
      chapitreTitre: chapitres.titre,
      authorName: profiles.fullName,
      authorRole: profiles.role,
    })
    .from(forumDiscussions)
    .leftJoin(matieres, eq(forumDiscussions.matiereId, matieres.id))
    .leftJoin(chapitres, eq(forumDiscussions.chapitreId, chapitres.id))
    .leftJoin(profiles, eq(forumDiscussions.authorId, profiles.id))
    .where(eq(forumDiscussions.id, id))
    .limit(1);

  if (!disc) {
    return NextResponse.json(
      { error: "Discussion introuvable." },
      { status: 404 }
    );
  }

  const repRows = await db
    .select({
      id: forumReponses.id,
      authorId: forumReponses.authorId,
      contenu: forumReponses.contenu,
      audioUrl: forumReponses.audioUrl,
      audioDuration: forumReponses.audioDuration,
      isValidated: forumReponses.isValidated,
      isTeacherReply: forumReponses.isTeacherReply,
      createdAt: forumReponses.createdAt,
      authorName: profiles.fullName,
      authorRole: profiles.role,
    })
    .from(forumReponses)
    .leftJoin(profiles, eq(forumReponses.authorId, profiles.id))
    .where(eq(forumReponses.discussionId, id))
    .orderBy(asc(forumReponses.createdAt));

  return NextResponse.json({
    discussion: {
      id: disc.id,
      author_id: disc.authorId,
      matiere_id: disc.matiereId,
      chapitre_id: disc.chapitreId,
      titre: disc.titre,
      contenu: disc.contenu,
      audio_url: disc.audioUrl,
      audio_duration: disc.audioDuration,
      is_resolved: disc.isResolved,
      reponses_count: disc.reponsesCount,
      created_at: disc.createdAt.toISOString(),
      matiere_nom: disc.matiereNom,
      chapitre_titre: disc.chapitreTitre,
      author_name: disc.authorName ?? "Utilisateur",
      author_role: disc.authorRole ?? "eleve",
      reponses: repRows.map((r) => ({
        id: r.id,
        author_id: r.authorId,
        contenu: r.contenu,
        audio_url: r.audioUrl,
        audio_duration: r.audioDuration,
        is_validated: r.isValidated,
        is_teacher_reply: r.isTeacherReply,
        created_at: r.createdAt.toISOString(),
        author_name: r.authorName ?? "Utilisateur",
        author_role: r.authorRole ?? "eleve",
      })),
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: "Identifiant de discussion invalide." },
      { status: 400 }
    );
  }

  const [disc] = await db
    .select({ id: forumDiscussions.id, authorId: forumDiscussions.authorId })
    .from(forumDiscussions)
    .where(eq(forumDiscussions.id, id))
    .limit(1);

  if (!disc) {
    return NextResponse.json(
      { error: "Discussion introuvable." },
      { status: 404 }
    );
  }

  const canResolve =
    disc.authorId === profile.id ||
    profile.role === "enseignant" ||
    profile.role === "admin";

  if (!canResolve) {
    return NextResponse.json(
      { error: "Action réservée à l'auteur de la question ou à un enseignant." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = patchDiscussionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Données invalides." }, { status: 400 });
    }

    await db
      .update(forumDiscussions)
      .set({ isResolved: parsed.data.is_resolved, updatedAt: new Date() })
      .where(eq(forumDiscussions.id, id));

    return NextResponse.json({ ok: true, is_resolved: parsed.data.is_resolved });
  } catch (err) {
    console.error("[PATCH /api/forum/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour la discussion." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: "Identifiant de discussion invalide." },
      { status: 400 }
    );
  }

  const [disc] = await db
    .select({
      id: forumDiscussions.id,
      authorId: forumDiscussions.authorId,
      audioUrl: forumDiscussions.audioUrl,
    })
    .from(forumDiscussions)
    .where(eq(forumDiscussions.id, id))
    .limit(1);

  if (!disc) {
    return NextResponse.json(
      { error: "Discussion introuvable." },
      { status: 404 }
    );
  }

  const canDelete =
    disc.authorId === profile.id ||
    profile.role === "enseignant" ||
    profile.role === "admin";

  if (!canDelete) {
    return NextResponse.json(
      { error: "Action réservée à l'auteur ou à l'équipe pédagogique." },
      { status: 403 }
    );
  }

  try {
    const replyAudios = await db
      .select({ audioUrl: forumReponses.audioUrl })
      .from(forumReponses)
      .where(eq(forumReponses.discussionId, id));

    await db.delete(forumDiscussions).where(eq(forumDiscussions.id, id));

    // Nettoyage asynchrone des notes vocales stockées (RustFS / disque)
    const urlsToClean = [
      disc.audioUrl,
      ...replyAudios.map((r) => r.audioUrl),
    ].filter((u): u is string => Boolean(u));

    await Promise.all(
      urlsToClean.map(async (url) => {
        const parsed = parseStoredFileUrl(url);
        if (parsed) {
          await deleteUploadedFile(parsed.bucket, parsed.key).catch(() => {});
        }
      })
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/forum/[id]]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer la discussion." },
      { status: 500 }
    );
  }
}
