import { describe, expect, it } from "vitest";
import {
  gradeQuizAnswers,
  quizDataSchema,
  sanitizeQuizForStudent,
} from "@/lib/exercices-schema";
import type { QuizData } from "@/types/pedagogie";

const SAMPLE_QUIZ: QuizData = {
  source: "manual",
  questions: [
    {
      id: "q1",
      question: "Quelle est la capitale du Sénégal ?",
      options: ["Saint-Louis", "Dakar", "Thiès", "Ziguinchor"],
      correctIndex: 1,
      explanation: "Dakar est la capitale du Sénégal depuis 1960.",
    },
    {
      id: "q2",
      question: "Combien vaut la dérivée de x² ?",
      options: ["2x", "x", "x²", "2"],
      correctIndex: 0,
      explanation: "La dérivée de x^n est n·x^(n-1).",
    },
    {
      id: "q3",
      question: "Qui a écrit « Cahier d'un retour au pays natal » ?",
      options: ["Léopold Sédar Senghor", "Aimé Césaire", "Birago Diop", "Cheikh Hamidou Kane"],
      correctIndex: 1,
      explanation: "Aimé Césaire a publié ce poème en 1939.",
    },
  ],
};

describe("Quiz QCM & Épreuves Bac helpers", () => {
  it("masque les réponses exactes tant que l'élève n'a pas été corrigé", () => {
    const hidden = sanitizeQuizForStudent(SAMPLE_QUIZ, false);
    expect(hidden?.questions).toHaveLength(3);
    expect(hidden?.questions[0].correctIndex).toBeUndefined();
    expect(hidden?.questions[0].explanation).toBeUndefined();

    const revealed = sanitizeQuizForStudent(SAMPLE_QUIZ, true);
    expect(revealed?.questions[0].correctIndex).toBe(1);
    expect(revealed?.questions[0].explanation).toContain("Dakar");
  });

  it("corrige automatiquement un quiz et calcule la note sur 20", () => {
    const perfect = gradeQuizAnswers(SAMPLE_QUIZ, { q1: 1, q2: 0, q3: 1 });
    expect(perfect.correctCount).toBe(3);
    expect(perfect.totalQuestions).toBe(3);
    expect(perfect.note).toBe(20);

    const partial = gradeQuizAnswers(SAMPLE_QUIZ, { q1: 1, q2: 0, q3: 0 });
    expect(partial.correctCount).toBe(2);
    expect(partial.note).toBe(13.5);
    expect(partial.feedbackText).toContain("2/3");
  });

  it("valide la structure Zod d'un quiz et rejette un correctIndex hors limites", () => {
    expect(quizDataSchema.safeParse(SAMPLE_QUIZ).success).toBe(true);

    const invalid = {
      questions: [
        {
          id: "q-bad",
          question: "Question test ?",
          options: ["A", "B"],
          correctIndex: 3,
        },
      ],
    };
    expect(quizDataSchema.safeParse(invalid).success).toBe(false);
  });
});
