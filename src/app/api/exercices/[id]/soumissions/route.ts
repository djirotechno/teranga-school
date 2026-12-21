import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { exercices, soumissionsExercices } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureExercicesExtensions,
  gradeQuizAnswers,
} from "@/lib/exercices-schema";
import {
  createNotification,
  createNotifications,
  getAssignedTeacherIds,
} from "@/lib/notifications";

export const dynamic = "force-dynamic";

const submitExerciceSchema = z
  .object({
    fichier_rendu_url: z.string().trim().max(500).nullable().optional(),
    commentaire_eleve: z.string().trim().max(4000).nullable().optional(),
    quiz_answers: z.record(z.string(), z.number().int().min(0)).optional(),
  })
  .refine(
    (data) =>
      Boolean(
        data.fichier_rendu_url ||
          data.commentaire_eleve?.trim() ||
          (data.quiz_answers && Object.keys(data.quiz_answers).length > 0)
      ),
    { message: "Veuillez joindre un fichier, rédiger une réponse ou compléter le quiz." }
  );

const gradeSoumissionSchema = z.object({
  note: z.number().min(0, "La note minimale est 0.").max(20, "La note maximale est 20."),
  feedback_texte: z.string().trim().min(1, "Veuillez saisir un retour pédagogique.").max(4000),
});

/**
 * POST /api/exercices/[id]/soumissions
 * Dépôt d'une copie par l'élève (id = exercice_id).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["eleve", "admin"]);
  if (errorResponse) return errorResponse;

  const { id: exerciceId } = await context.params;
  if (!z.string().uuid().safeParse(exerciceId).success) {
    return NextResponse.json({ error: "Identifiant d'exercice invalide." }, { status: 400 });
  }

  await ensureExercicesExtensions();

  const [exo] = await db
    .select({
      id: exercices.id,
      titre: exercices.titre,
      enseignantId: exercices.enseignantId,
      matiereId: exercices.matiereId,
      quizData: exercices.quizData,
    })
    .from(exercices)
    .where(eq(exercices.id, exerciceId))
    .limit(1);

  if (!exo) {
    return NextResponse.json({ error: "Exercice introuvable." }, { status: 404 });
  }

  const getTeacherRecipients = async (): Promise<string[]> => {
    const ids = new Set<string>();
    if (exo.enseignantId) {
      ids.add(exo.enseignantId);
    } else if (exo.matiereId) {
      const assigned = await getAssignedTeacherIds(exo.matiereId);
      for (const tid of assigned) ids.add(tid);
    }
    ids.delete(profile.id);
    return Array.from(ids);
  };

  try {
    const body = await request.json();
    const parsed = submitExerciceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const now = new Date();
    const hasQuizSubmission = Boolean(
      parsed.data.quiz_answers &&
        exo.quizData &&
        exo.quizData.questions &&
        exo.quizData.questions.length > 0
    );

    if (hasQuizSubmission && exo.quizData && parsed.data.quiz_answers) {
      const graded = gradeQuizAnswers(exo.quizData, parsed.data.quiz_answers);
      const serializedAnswers = JSON.stringify({
        type: "quiz_submission",
        answers: parsed.data.quiz_answers,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
      });

      const [saved] = await db
        .insert(soumissionsExercices)
        .values({
          exerciceId,
          eleveId: profile.id,
          fichierRenduUrl: null,
          commentaireEleve: serializedAnswers,
          statut: "corrige",
          note: graded.note.toFixed(2),
          feedbackTexte: graded.feedbackText,
          soumisAt: now,
          corrigeAt: now,
        })
        .onConflictDoUpdate({
          target: [soumissionsExercices.exerciceId, soumissionsExercices.eleveId],
          set: {
            commentaireEleve: serializedAnswers,
            statut: "corrige",
            note: graded.note.toFixed(2),
            feedbackTexte: graded.feedbackText,
            soumisAt: now,
            corrigeAt: now,
          },
        })
        .returning();

      const teacherIds = await getTeacherRecipients();
      if (teacherIds.length > 0) {
        await createNotifications(
          teacherIds.map((teacherId) => ({
            userId: teacherId,
            type: "exercice_corrige" as const,
            title: `Quiz terminé : ${exo.titre}`.slice(0, 140),
            body: `${profile.fullName} a terminé le quiz (${graded.note}/20 — ${graded.correctCount}/${graded.totalQuestions}).`.slice(
              0,
              180
            ),
            linkUrl: "/enseignant/exercices",
          }))
        );
      }

      return NextResponse.json(
        {
          id: saved.id,
          auto_graded: true,
          note: graded.note,
          correctCount: graded.correctCount,
          totalQuestions: graded.totalQuestions,
          feedback_texte: graded.feedbackText,
          quiz_data: exo.quizData,
        },
        { status: 201 }
      );
    }

    const [saved] = await db
      .insert(soumissionsExercices)
      .values({
        exerciceId,
        eleveId: profile.id,
        fichierRenduUrl: parsed.data.fichier_rendu_url ?? null,
        commentaireEleve: parsed.data.commentaire_eleve?.trim() || null,
        statut: "envoye",
        soumisAt: now,
      })
      .onConflictDoUpdate({
        target: [soumissionsExercices.exerciceId, soumissionsExercices.eleveId],
        set: {
          fichierRenduUrl: parsed.data.fichier_rendu_url ?? null,
          commentaireEleve: parsed.data.commentaire_eleve?.trim() || null,
          statut: "envoye",
          soumisAt: now,
        },
      })
      .returning();

    const teacherIds = await getTeacherRecipients();
    if (teacherIds.length > 0) {
      await createNotifications(
        teacherIds.map((teacherId) => ({
          userId: teacherId,
          type: "exercice_corrige" as const,
          title: `Nouvelle copie rendue : ${exo.titre}`.slice(0, 140),
          body: `${profile.fullName} a déposé sa copie à corriger.`.slice(0, 180),
          linkUrl: "/enseignant/exercices",
        }))
      );
    }

    return NextResponse.json({ id: saved.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/exercices/[id]/soumissions]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre copie." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/exercices/[id]/soumissions
 * Correction et notation par l'enseignant ou l'admin (id = soumission_id).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id: soumissionId } = await context.params;
  if (!z.string().uuid().safeParse(soumissionId).success) {
    return NextResponse.json({ error: "Identifiant de soumission invalide." }, { status: 400 });
  }

  const [existing] = await db
    .select({
      id: soumissionsExercices.id,
      eleveId: soumissionsExercices.eleveId,
      exerciceTitre: exercices.titre,
      exerciceEnseignantId: exercices.enseignantId,
      exerciceMatiereId: exercices.matiereId,
    })
    .from(soumissionsExercices)
    .leftJoin(exercices, eq(soumissionsExercices.exerciceId, exercices.id))
    .where(eq(soumissionsExercices.id, soumissionId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Soumission introuvable." }, { status: 404 });
  }

  if (profile.role !== "admin") {
    let isAuthorized = existing.exerciceEnseignantId === profile.id;
    if (!isAuthorized && !existing.exerciceEnseignantId && existing.exerciceMatiereId) {
      const assignedIds = await getAssignedTeacherIds(existing.exerciceMatiereId);
      isAuthorized = assignedIds.length === 0 || assignedIds.includes(profile.id);
    }
    if (!isAuthorized) {
      return NextResponse.json(
        { error: "Vous ne pouvez corriger que les copies de vos propres exercices." },
        { status: 403 }
      );
    }
  }

  try {
    const body = await request.json();
    const parsed = gradeSoumissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données de correction invalides." },
        { status: 400 }
      );
    }

    await db
      .update(soumissionsExercices)
      .set({
        statut: "corrige",
        note: parsed.data.note.toFixed(2),
        feedbackTexte: parsed.data.feedback_texte,
        corrigePar: profile.id,
        corrigeAt: new Date(),
      })
      .where(eq(soumissionsExercices.id, soumissionId));

    await createNotification({
      userId: existing.eleveId,
      type: "exercice_corrige",
      title: `Exercice corrigé : ${parsed.data.note}/20`,
      body: existing.exerciceTitre
        ? `${existing.exerciceTitre} — corrigé par ${profile.fullName}`
        : `Corrigé par ${profile.fullName}`,
      linkUrl: "/mon-suivi/exercices",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/exercices/[id]/soumissions]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la correction." },
      { status: 500 }
    );
  }
}
