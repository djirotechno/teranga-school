import { NextResponse } from "next/server";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  conversations,
  cours,
  exercices,
  forumDiscussions,
  messages,
  profiles,
  religionDocuments,
  soumissionsExercices,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureReligionSchema, isTeacherAssignedToReligion } from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const soumWhere =
    profile.role === "admin"
      ? eq(soumissionsExercices.statut, "envoye")
      : and(
          eq(soumissionsExercices.statut, "envoye"),
          eq(exercices.enseignantId, profile.id)
        );

  const canSeeReligion =
    profile.role === "admin" || (await isTeacherAssignedToReligion(profile.id));
  if (canSeeReligion) {
    await ensureReligionSchema();
  }

  const [forumRows, forumCountRes, soumRows, soumCountRes, coursCountRes, religionCountRes, convRows] =
    await Promise.all([
      db
        .select({
          id: forumDiscussions.id,
          titre: forumDiscussions.titre,
          contenu: forumDiscussions.contenu,
          audioUrl: forumDiscussions.audioUrl,
          audioDuration: forumDiscussions.audioDuration,
          createdAt: forumDiscussions.createdAt,
          authorName: profiles.fullName,
        })
        .from(forumDiscussions)
        .leftJoin(profiles, eq(forumDiscussions.authorId, profiles.id))
        .where(eq(forumDiscussions.isResolved, false))
        .orderBy(desc(forumDiscussions.createdAt))
        .limit(5),
      db
        .select({ value: count() })
        .from(forumDiscussions)
        .where(eq(forumDiscussions.isResolved, false)),
      db
        .select({
          id: soumissionsExercices.id,
          commentaireEleve: soumissionsExercices.commentaireEleve,
          fichierRenduUrl: soumissionsExercices.fichierRenduUrl,
          soumisAt: soumissionsExercices.soumisAt,
          exerciceTitre: exercices.titre,
          eleveName: profiles.fullName,
        })
        .from(soumissionsExercices)
        .innerJoin(exercices, eq(soumissionsExercices.exerciceId, exercices.id))
        .leftJoin(profiles, eq(soumissionsExercices.eleveId, profiles.id))
        .where(soumWhere)
        .orderBy(desc(soumissionsExercices.soumisAt))
        .limit(5),
      db
        .select({ value: count() })
        .from(soumissionsExercices)
        .innerJoin(exercices, eq(soumissionsExercices.exerciceId, exercices.id))
        .where(soumWhere),
      profile.role === "admin"
        ? db.select({ value: count() }).from(cours)
        : db
            .select({ value: count() })
            .from(cours)
            .where(eq(cours.enseignantId, profile.id)),
      canSeeReligion
        ? db.select({ value: count() }).from(religionDocuments)
        : Promise.resolve([{ value: 0 }]),
      db
        .select({
          id: conversations.id,
          lastMessageAt: conversations.lastMessageAt,
          eleveName: profiles.fullName,
        })
        .from(conversations)
        .leftJoin(profiles, eq(conversations.eleveId, profiles.id))
        .where(eq(conversations.enseignantId, profile.id))
        .orderBy(desc(conversations.lastMessageAt))
        .limit(5),
    ]);

  const convIds = convRows.map((c) => c.id);
  const convMsgs =
    convIds.length > 0
      ? await db
          .select()
          .from(messages)
          .where(inArray(messages.conversationId, convIds))
      : [];

  const unreadItems = convRows
    .map((c) => {
      const unread = convMsgs.filter(
        (m) => m.conversationId === c.id && m.senderId !== profile.id && !m.isRead
      );
      if (unread.length === 0) return null;
      const latest = unread[unread.length - 1];
      return {
        id: c.id,
        eleveName: c.eleveName ?? "Élève",
        unreadCount: unread.length,
        latestContenu: latest.contenu,
        latestCreatedAt: latest.createdAt.toISOString(),
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return NextResponse.json({
    kpi: {
      questions: Number(forumCountRes[0]?.value ?? forumRows.length),
      exercices: Number(soumCountRes[0]?.value ?? soumRows.length),
      cours:
        Number(coursCountRes[0]?.value ?? 0) + Number(religionCountRes[0]?.value ?? 0),
    },
    soumissions: soumRows.map((s) => ({
      id: s.id,
      exercice_titre: s.exerciceTitre ?? "Exercice",
      eleve_name: s.eleveName ?? "Élève",
      commentaire_eleve: s.commentaireEleve,
      fichier_rendu_url: s.fichierRenduUrl,
      soumis_at: s.soumisAt?.toISOString() ?? null,
    })),
    forum: forumRows.map((f) => ({
      id: f.id,
      titre: f.titre,
      contenu: f.contenu,
      audio_url: f.audioUrl,
      audio_duration: f.audioDuration,
      author_name: f.authorName ?? "Élève",
      created_at: f.createdAt.toISOString(),
    })),
    unreadConversations: unreadItems,
  });
}
