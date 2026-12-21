import type { QuizQuestion } from "@/types/pedagogie";

/**
 * Nettoie les questions d'un QCM avant sauvegarde en préservant exactement
 * la bonne réponse même si des options vides précèdent `correctIndex`.
 */
export function sanitizeQuizQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  const cleaned: QuizQuestion[] = [];

  for (const q of questions) {
    const trimmedQuestion = q.question.trim();
    if (trimmedQuestion.length < 3) continue;

    const indexedOptions = q.options
      .map((opt, idx) => ({ text: opt.trim(), originalIndex: idx }))
      .filter((item) => item.text.length > 0);

    if (indexedOptions.length < 2) continue;

    const mappedCorrectIndex = indexedOptions.findIndex(
      (item) => item.originalIndex === q.correctIndex
    );

    cleaned.push({
      id: q.id,
      question: trimmedQuestion,
      options: indexedOptions.map((item) => item.text),
      correctIndex: mappedCorrectIndex >= 0 ? mappedCorrectIndex : 0,
      explanation: q.explanation?.trim() || undefined,
    });
  }

  return cleaned;
}

/**
 * Formate `commentaire_eleve` pour éviter d'afficher du JSON brut sur les QCM.
 */
export function formatStudentSubmissionComment(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("{") && trimmed.includes('"quiz_submission"')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        type?: string;
        correctCount?: number;
        totalQuestions?: number;
      };
      if (parsed?.type === "quiz_submission") {
        if (
          typeof parsed.correctCount === "number" &&
          typeof parsed.totalQuestions === "number"
        ) {
          return `Quiz QCM soumis : ${parsed.correctCount}/${parsed.totalQuestions} bonne${
            parsed.correctCount > 1 ? "s" : ""
          } réponse${parsed.correctCount > 1 ? "s" : ""}.`;
        }
        return "Quiz QCM soumis.";
      }
    } catch {
      // fallback texte brut si JSON invalide
    }
  }

  return trimmed;
}

/**
 * Parse une saisie de note sur 20 (gère la virgule française et rejette le vide/NaN).
 */
export function parseNoteInput(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > 20) return null;
  return value;
}
