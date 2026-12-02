import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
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

export const dynamic = "force-dynamic";

const createDiscussionSchema = z.object({
  titre: z.string().trim().min(3, "Le titre doit comporter au moins 3 caractères.").max(200),
  contenu: z.string().trim().max(4000).nullable().optional(),
  matiere_id: z.string().uuid().nullable().optional(),
  chapitre_id: z.string().uuid().nullable().optional(),
  audio_url: z.string().trim().max(500).nullable().optional(),
  audio_duration: z.number().int().min(0).max(3600).nullable().optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [matRows, discRows, repRows] = await Promise.all([
    db
      .select({ id: matieres.id, nom: matieres.nom })
      .from(matieres)
      .orderBy(asc(matieres.ordre)),
    db
      .select({
        id: forumDiscussions.id,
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
      .orderBy(desc(forumDiscussions.createdAt)),
    db
      .select({
        id: forumReponses.id,
        discussionId: forumReponses.discussionId,
        contenu: forumReponses.contenu,
        audioUrl: forumReponses.audioUrl,
        audioDuration: forumReponses.audioDuration,
        isTeacherReply: forumReponses.isTeacherReply,
        createdAt: forumReponses.createdAt,
        authorName: profiles.fullName,
        authorRole: profiles.role,
      })
      .from(forumReponses)
      .leftJoin(profiles, eq(forumReponses.authorId, profiles.id))
      .orderBy(asc(forumReponses.createdAt)),
  ]);

  const repliesByDisc = new Map<string, typeof repRows>();
  for (const r of repRows) {
    const arr = repliesByDisc.get(r.discussionId) ?? [];
    arr.push(r);
    repliesByDisc.set(r.discussionId, arr);
  }

  return NextResponse.json({
    matieres: matRows,
    discussions: discRows.map((d) => ({
      id: d.id,
      titre: d.titre,
      contenu: d.contenu,
      audio_url: d.audioUrl,
      audio_duration: d.audioDuration,
      is_resolved: d.isResolved,
      reponses_count: d.reponsesCount,
      created_at: d.createdAt.toISOString(),
      matiere_nom: d.matiereNom,
      chapitre_titre: d.chapitreTitre,
      author_name: d.authorName ?? "Utilisateur",
      author_role: d.authorRole ?? "eleve",
      reponses: (repliesByDisc.get(d.id) ?? []).map((r) => ({
        id: r.id,
        contenu: r.contenu,
        audio_url: r.audioUrl,
        audio_duration: r.audioDuration,
        is_teacher_reply: r.isTeacherReply,
        created_at: r.createdAt.toISOString(),
        author_name: r.authorName ?? "Utilisateur",
        author_role: r.authorRole ?? "eleve",
      })),
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createDiscussionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(forumDiscussions)
      .values({
        authorId: profile.id,
        matiereId: d.matiere_id ?? null,
        chapitreId: d.chapitre_id ?? null,
        titre: d.titre,
        contenu: d.contenu || (d.audio_url ? "Question vocale" : null),
        audioUrl: d.audio_url ?? null,
        audioDuration: d.audio_duration ?? null,
      })
      .returning();

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/forum]", err);
    return NextResponse.json(
      { error: "Impossible de publier la question." },
      { status: 500 }
    );
  }
}
