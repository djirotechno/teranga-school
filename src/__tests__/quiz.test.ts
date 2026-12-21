import { describe, expect, it } from "vitest";
import {
  gradeQuizAnswers,
  quizDataSchema,
  sanitizeQuizForStudent,
} from "@/lib/exercices-schema";
import {
  formatStudentSubmissionComment,
  parseNoteInput,
  sanitizeQuizQuestions,
} from "@/lib/utils/exercices";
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

  it("préserve la bonne réponse lors du nettoyage d'options vides avant correctIndex", () => {
    const cleaned = sanitizeQuizQuestions([
      {
        id: "q-shift",
        question: "  Capitale du Sénégal ?  ",
        options: ["   ", " Dakar ", " Thiès ", ""],
        correctIndex: 1,
        explanation: "  Indépendance 1960  ",
      },
      {
        id: "q-invalid",
        question: "OK", // trop courte (< 3)
        options: ["A", "B"],
        correctIndex: 0,
      },
    ]);

    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].question).toBe("Capitale du Sénégal ?");
    expect(cleaned[0].options).toEqual(["Dakar", "Thiès"]);
    expect(cleaned[0].correctIndex).toBe(0); // "Dakar" reste la bonne réponse !
    expect(cleaned[0].explanation).toBe("Indépendance 1960");
  });

  it("formate proprement le JSON de soumission QCM au lieu de l'afficher brut", () => {
    const raw = JSON.stringify({
      type: "quiz_submission",
      answers: { q1: 1, q2: 0 },
      correctCount: 2,
      totalQuestions: 3,
    });
    expect(formatStudentSubmissionComment(raw)).toBe(
      "Quiz QCM soumis : 2/3 bonnes réponses."
    );
    expect(formatStudentSubmissionComment("Voici ma dissertation.")).toBe(
      "Voici ma dissertation."
    );
    expect(formatStudentSubmissionComment("   ")).toBeNull();
  });

  it("valide et parse les notes /20 (virgule, vide, hors bornes)", () => {
    expect(parseNoteInput("14,5")).toBe(14.5);
    expect(parseNoteInput("0")).toBe(0);
    expect(parseNoteInput("20")).toBe(20);
    expect(parseNoteInput("")).toBeNull();
    expect(parseNoteInput("   ")).toBeNull();
    expect(parseNoteInput("21")).toBeNull();
    expect(parseNoteInput("-1")).toBeNull();
    expect(parseNoteInput("abc")).toBeNull();
  });
});
