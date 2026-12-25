import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import type { QuizData, QuizQuestion } from "@/types/pedagogie";

export const quizQuestionSchema = z
  .object({
    id: z.string().trim().min(1).max(80),
    question: z.string().trim().min(3, "La question est trop courte.").max(600),
    options: z
      .array(z.string().trim().min(1, "Chaque choix doit être renseigné.").max(300))
      .min(2, "Un QCM doit proposer au moins 2 choix.")
      .max(6, "Maximum 6 choix par question."),
    correctIndex: z.number().int().min(0),
    explanation: z.string().trim().max(800).optional(),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: "L'index de la bonne réponse est invalide.",
  });

export const quizDataSchema = z.object({
  questions: z.array(quizQuestionSchema).max(40),
  source: z.enum(["manual", "ai"]).optional(),
  bacSession: z.string().trim().max(80).optional(),
  bacSerie: z.string().trim().max(40).optional(),
});

const globalForExercicesExt = globalThis as unknown as {
  terangaExercicesExtReady?: Promise<void>;
};

function isPermissionDeniedError(err: unknown): boolean {
  const anyErr = err as { code?: string; cause?: { code?: string } } | null;
  return anyErr?.code === "42501" || anyErr?.cause?.code === "42501";
}

export async function ensureExercicesExtensions(): Promise<void> {
  if (!globalForExercicesExt.terangaExercicesExtReady) {
    globalForExercicesExt.terangaExercicesExtReady = (async () => {
      const [enumCheck, colsCheck] = await Promise.all([
        db.execute(sql`
          SELECT 1
          FROM pg_enum e
          JOIN pg_type t ON e.enumtypid = t.oid
          JOIN pg_namespace n ON t.typnamespace = n.oid
          WHERE n.nspname = 'public'
            AND t.typname = 'exercice_type'
            AND e.enumlabel = 'epreuve_bac'
          LIMIT 1;
        `),
        db.execute(sql`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'exercices'
            AND column_name IN ('quiz_data', 'correction_texte', 'correction_fichier_url');
        `),
      ]);

      const existingCols = new Set(
        (colsCheck.rows as Array<{ column_name?: string }>).map((r) => r.column_name)
      );

      if (enumCheck.rows.length === 0) {
        try {
          await db.execute(sql`
            ALTER TYPE public.exercice_type ADD VALUE IF NOT EXISTS 'epreuve_bac';
          `);
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          console.warn(
            "[ensureExercicesExtensions] Droits insuffisants pour modifier exercice_type. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
        }
      }

      if (
        !existingCols.has("quiz_data") ||
        !existingCols.has("correction_texte") ||
        !existingCols.has("correction_fichier_url")
      ) {
        try {
          if (!existingCols.has("quiz_data")) {
            await db.execute(sql`
              ALTER TABLE public.exercices ADD COLUMN IF NOT EXISTS quiz_data JSONB;
            `);
          }
          if (!existingCols.has("correction_texte")) {
            await db.execute(sql`
              ALTER TABLE public.exercices ADD COLUMN IF NOT EXISTS correction_texte TEXT;
            `);
          }
          if (!existingCols.has("correction_fichier_url")) {
            await db.execute(sql`
              ALTER TABLE public.exercices ADD COLUMN IF NOT EXISTS correction_fichier_url TEXT;
            `);
          }
        } catch (err) {
          if (!isPermissionDeniedError(err)) throw err;
          console.warn(
            "[ensureExercicesExtensions] Droits insuffisants pour modifier public.exercices. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
        }
      }
    })().catch((err) => {
      globalForExercicesExt.terangaExercicesExtReady = undefined;
      throw err;
    });
  }
  await globalForExercicesExt.terangaExercicesExtReady;
}

export interface StudentQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex?: number;
  explanation?: string;
}

export interface StudentQuizData {
  questions: StudentQuizQuestion[];
  source?: "manual" | "ai";
  bacSession?: string;
  bacSerie?: string;
}

/**
 * Masque les réponses exactes tant que l'élève n'a pas encore soumis le quiz.
 */
export function sanitizeQuizForStudent(
  quizData: QuizData | null | undefined,
  revealSolutions: boolean
): StudentQuizData | null {
  if (!quizData) return null;
  return {
    source: quizData.source,
    bacSession: quizData.bacSession,
    bacSerie: quizData.bacSerie,
    questions: (quizData.questions ?? []).map((q: QuizQuestion) =>
      revealSolutions
        ? {
            id: q.id,
            question: q.question,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.explanation,
          }
        : {
            id: q.id,
            question: q.question,
            options: q.options,
          }
    ),
  };
}

/**
 * Corrige automatiquement un quiz QCM côté serveur et calcule une note sur 20.
 */
export function gradeQuizAnswers(
  quizData: QuizData,
  answers: Record<string, number>
): {
  note: number;
  correctCount: number;
  totalQuestions: number;
  feedbackText: string;
} {
  const questions = quizData.questions ?? [];
  const totalQuestions = questions.length;
  if (totalQuestions === 0) {
    return {
      note: 0,
      correctCount: 0,
      totalQuestions: 0,
      feedbackText: "Aucune question dans ce quiz.",
    };
  }

  let correctCount = 0;
  for (const q of questions) {
    if (answers[q.id] === q.correctIndex) {
      correctCount += 1;
    }
  }

  const rawNote = (correctCount / totalQuestions) * 20;
  const note = Math.round(rawNote * 2) / 2; // arrondi au 0,5 le plus proche
  const pct = Math.round((correctCount / totalQuestions) * 100);

  let appreciation = "Continue tes efforts et révise les points corrigés ci-dessous.";
  if (note >= 16) {
    appreciation = "Excellent travail ! Notion très bien maîtrisée.";
  } else if (note >= 12) {
    appreciation = "Bon résultat ! Quelques détails à consolider.";
  } else if (note >= 10) {
    appreciation = "Résultat satisfaisant, tu peux encore progresser en relisant les explications.";
  }

  const feedbackText = `Correction automatique du Quiz : ${correctCount}/${totalQuestions} bonnes réponses (${pct} %). ${appreciation}`;

  return { note, correctCount, totalQuestions, feedbackText };
}

/**
 * Règle stricte de visibilité de la correction officielle d'un exercice :
 * - Enseignant / Admin : toujours visible.
 * - Élève : débloquée dès que sa réponse a été déposée (`statut === 'envoye'` ou `'corrige'`).
 */
export function resolveExerciseCorrectionForUser(params: {
  role: "eleve" | "enseignant" | "admin";
  soumissionStatut?: "a_faire" | "envoye" | "corrige" | null;
  correctionTexte?: string | null;
  correctionFichierUrl?: string | null;
}): {
  has_correction: boolean;
  correction_texte: string | null;
  correction_fichier_url: string | null;
} {
  const cleanTexte = params.correctionTexte?.trim() || null;
  const cleanUrl = params.correctionFichierUrl?.trim() || null;
  const hasCorrection = Boolean(cleanTexte || cleanUrl);

  const canReveal =
    params.role === "enseignant" ||
    params.role === "admin" ||
    params.soumissionStatut === "envoye" ||
    params.soumissionStatut === "corrige";

  return {
    has_correction: hasCorrection,
    correction_texte: canReveal ? cleanTexte : null,
    correction_fichier_url: canReveal ? cleanUrl : null,
  };
}

export {
  sanitizeQuizQuestions,
  formatStudentSubmissionComment,
  parseNoteInput,
} from "@/lib/utils/exercices";
