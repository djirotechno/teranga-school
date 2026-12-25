import { NextResponse } from "next/server";
import { and, asc, desc, eq, ne } from "drizzle-orm";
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
import {
  createNotifications,
  getAssignedTeacherIds,
  getForumLinkForRole,
  type CreateNotificationInput,
} from "@/lib/notifications";
import { ensureReligionSchema, getReligionTeacherIds } from "@/lib/religion-schema";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

const audioUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val.startsWith("/api/uploads/notes-vocales/"),
    "URL de note vocale invalide."
  );

const createDiscussionSchema = z
  .object({
    titre: z
      .string()
      .trim()
      .min(5, "Le titre doit comporter au moins 5 caractères.")
      .max(200, "Le titre est trop long (200 caractères maximum)."),
    contenu: z.string().trim().max(4000).nullable().optional(),
    matiere_id: z.string().uuid().nullable().optional(),
    chapitre_id: z.string().uuid().nullable().optional(),
    espace: z.enum(["scolaire", "religion"]).optional().default("scolaire"),
    audio_url: audioUrlSchema.nullable().optional(),
    audio_duration: z.number().int().min(1).max(3600).nullable().optional(),
  })
  .refine((data) => Boolean(data.contenu?.trim() || data.audio_url), {
    message: "Veuillez rédiger votre question ou enregistrer une note vocale.",
  });

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  await ensureReligionSchema();

  const { searchParams } = new URL(request.url);
  const espace = searchParams.get("espace") === "religion" ? "religion" : "scolaire";

  const [matRows, chapRows, discRows, repRows] = await Promise.all([
    db
      .select({ id: matieres.id, nom: matieres.nom, statut: matieres.statut })
      .from(matieres)
      .orderBy(asc(matieres.ordre)),
    db
      .select({
        id: chapitres.id,
        matiereId: chapitres.matiereId,
        numero: chapitres.numero,
        titre: chapitres.titre,
      })
      .from(chapitres)
      .orderBy(asc(chapitres.ordre)),
    db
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
      .where(eq(forumDiscussions.espace, espace))
      .orderBy(desc(forumDiscussions.createdAt)),
    db
      .select({
        id: forumReponses.id,
        discussionId: forumReponses.discussionId,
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
    chapitres: chapRows.map((c) => ({
      id: c.id,
      matiere_id: c.matiereId,
      numero: c.numero,
      titre: c.titre,
    })),
    discussions: discRows.map((d) => ({
      id: d.id,
      author_id: d.authorId,
      matiere_id: d.matiereId,
      chapitre_id: d.chapitreId,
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
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    await ensureReligionSchema();

    const body = await request.json();
    const parsed = createDiscussionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const cleanContent = d.contenu?.trim() || null;
    const audioUrl = d.audio_url ?? null;
    const audioDuration =
      audioUrl && d.audio_duration && d.audio_duration > 0
        ? Math.round(d.audio_duration)
        : null;

    const [created] = await db
      .insert(forumDiscussions)
      .values({
        authorId: profile.id,
        matiereId: d.espace === "religion" ? null : d.matiere_id ?? null,
        chapitreId: d.espace === "religion" ? null : d.chapitre_id ?? null,
        espace: d.espace,
        titre: d.titre,
        contenu: cleanContent || (audioUrl ? "Question posée par note vocale" : null),
        audioUrl,
        audioDuration,
      })
      .returning();

    // Notifier les enseignants (affectés à la matière en priorité ; pour Religion : uniquement les enseignants Religion),
    // les élèves (préférence notif_forum) et les admins
    try {
      const isReligionSpace = d.espace === "religion";
      const [matRow, assignedTeachers, activeUsers] = await Promise.all([
        !isReligionSpace && d.matiere_id
          ? db
              .select({ nom: matieres.nom })
              .from(matieres)
              .where(eq(matieres.id, d.matiere_id))
              .limit(1)
              .then((rows) => rows[0] ?? null)
          : Promise.resolve(null),
        isReligionSpace ? getReligionTeacherIds() : getAssignedTeacherIds(d.matiere_id),
        db
          .select({
            id: profiles.id,
            role: profiles.role,
            preferences: profiles.preferences,
          })
          .from(profiles)
          .where(and(eq(profiles.statut, "actif"), ne(profiles.id, profile.id))),
      ]);

      const assignedSet = new Set(assignedTeachers);
      const hasAssignedTeachers = assignedSet.size > 0;
      const matiereSuffix = isReligionSpace
        ? " Religion"
        : matRow?.nom
        ? ` (${matRow.nom})`
        : "";
      const title = `Nouvelle question sur le forum${matiereSuffix}`.slice(0, 140);
      const bodyText = `${profile.fullName} : ${d.titre}`.slice(0, 180);

      const notifInputs: CreateNotificationInput[] = [];
      for (const user of activeUsers) {
        if (user.role === "enseignant") {
          if (isReligionSpace) {
            if (!assignedSet.has(user.id)) continue;
          } else if (hasAssignedTeachers && !assignedSet.has(user.id)) {
            continue;
          }
          notifInputs.push({
            userId: user.id,
            type: "forum_reply",
            title,
            body: bodyText,
            linkUrl: getForumLinkForRole("enseignant", created.id, d.espace),
          });
        } else if (user.role === "eleve") {
          const studentPole = getUserPole(user.preferences);
          if (isReligionSpace && studentPole !== "religion") continue;
          if (!isReligionSpace && studentPole === "religion") continue;
          if (user.preferences?.notif_forum === false) continue;
          notifInputs.push({
            userId: user.id,
            type: "forum_reply",
            title,
            body: bodyText,
            linkUrl: getForumLinkForRole("eleve", created.id, d.espace),
          });
        } else if (user.role === "admin") {
          notifInputs.push({
            userId: user.id,
            type: "forum_reply",
            title,
            body: bodyText,
            linkUrl: getForumLinkForRole("admin", created.id, d.espace),
          });
        }
      }

      await createNotifications(notifInputs);
    } catch (notifErr) {
      console.error("[POST /api/forum] notifications:", notifErr);
    }

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/forum]", err);
    return NextResponse.json(
      { error: "Impossible de publier la question." },
      { status: 500 }
    );
  }
}
