import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth-guard";
import type { QuizQuestion } from "@/types/pedagogie";

export const dynamic = "force-dynamic";

const generateQuizSchema = z.object({
  matiere: z.string().trim().min(2).max(120),
  chapitre: z.string().trim().max(200).optional().default(""),
  theme: z.string().trim().min(3, "Précisez un thème ou une notion (min. 3 caractères).").max(300),
  niveau: z.string().trim().max(60).optional().default("Terminale"),
  serie: z.string().trim().max(30).optional().default("L/S"),
  difficulte: z.enum(["facile", "moyen", "difficile"]).optional().default("moyen"),
  nbQuestions: z.number().int().min(2).max(15).optional().default(5),
  mode: z.enum(["qcm", "epreuve_bac"]).optional().default("qcm"),
});

function buildTemplateFallback(params: z.infer<typeof generateQuizSchema>): {
  titre: string;
  consignes: string;
  questions: QuizQuestion[];
} {
  const scopeLabel = [params.matiere, params.chapitre].filter(Boolean).join(" — ");

  if (params.mode === "epreuve_bac") {
    return {
      titre: `Épreuve type Bac (${params.niveau} ${params.serie}) — ${params.theme}`,
      consignes: [
        `Matière : ${scopeLabel}`,
        `Niveau / Série : ${params.niveau} ${params.serie} · Difficulté : ${params.difficulte}`,
        "",
        "PARTIE I — Maîtrise des connaissances (8 points)",
        `1. Définissez les notions clés liées à : ${params.theme}.`,
        "2. Analysez les mécanismes ou arguments fondamentaux étudiés en cours.",
        "",
        "PARTIE II — Étude de document / Problème de synthèse (12 points)",
        `À partir de vos connaissances sur « ${params.theme} », rédigez une analyse structurée (introduction, développement argumenté avec exemples du programme sénégalais, conclusion).`,
      ].join("\n"),
      questions: [],
    };
  }

  const questions: QuizQuestion[] = Array.from({ length: params.nbQuestions }, (_, i) => ({
    id: crypto.randomUUID(),
    question: `Question ${i + 1} (${params.matiere}) : Quelle affirmation est exacte à propos de « ${params.theme} » ?`,
    options: [
      `Proposition A (à personnaliser pour ${params.theme})`,
      "Proposition B (distracteur plausible)",
      "Proposition C (distracteur plausible)",
      "Proposition D (distracteur plausible)",
    ],
    correctIndex: 0,
    explanation: `Rappel pédagogique sur ${params.theme} (${params.niveau}).`,
  }));

  return {
    titre: `Quiz ${params.matiere} — ${params.theme}`,
    consignes: `Réponds aux ${params.nbQuestions} questions à choix multiples sur « ${params.theme} ». Une seule bonne réponse par question. La correction est automatique sur 20.`,
    questions,
  };
}

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = generateQuizSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Paramètres de génération invalides." },
        { status: 400 }
      );
    }

    const params = parsed.data;
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      const fallback = buildTemplateFallback(params);
      return NextResponse.json({
        ...fallback,
        ai_used: false,
        notice:
          "Modèle structuré généré localement (configurez GEMINI_API_KEY sur le serveur pour activer la génération IA automatique).",
      });
    }

    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
    const prompt =
      params.mode === "epreuve_bac"
        ? `Tu es un professeur agrégé du secondaire au Sénégal préparant les élèves au Baccalauréat (${params.niveau} ${params.serie}).
Génère un sujet complet d'Épreuve Type Bac en français sur :
- Matière : ${params.matiere}
- Chapitre : ${params.chapitre || "Programme officiel"}
- Thème : ${params.theme}
- Difficulté : ${params.difficulte}

Réponds STRICTEMENT en JSON valide avec cette structure :
{
  "titre": "Titre concis de l'épreuve Bac",
  "consignes": "Énoncé complet, clair, structuré en parties avec barème sur 20 points"
}`
        : `Tu es un professeur du secondaire au Sénégal préparant les élèves au Baccalauréat (${params.niveau} ${params.serie}).
Génère exactement ${params.nbQuestions} questions QCM pédagogiques en français sur :
- Matière : ${params.matiere}
- Chapitre : ${params.chapitre || "Programme officiel"}
- Thème : ${params.theme}
- Difficulté : ${params.difficulte}

Réponds STRICTEMENT en JSON valide avec cette structure :
{
  "titre": "Titre concis du quiz",
  "consignes": "Consigne courte pour l'élève",
  "questions": [
    {
      "question": "Intitulé clair de la question",
      "options": ["Choix A", "Choix B", "Choix C", "Choix D"],
      "correctIndex": 0,
      "explanation": "Explication pédagogique courte de la bonne réponse"
    }
  ]
}`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.6,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!geminiRes.ok) {
      const fallback = buildTemplateFallback(params);
      return NextResponse.json({
        ...fallback,
        ai_used: false,
        notice:
          "Service IA temporairement indisponible : un modèle modifiable a été généré à la place.",
      });
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = (geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "");

    let parsedAi: {
      titre?: string;
      consignes?: string;
      questions?: Array<{
        question?: string;
        options?: string[];
        correctIndex?: number;
        explanation?: string;
      }>;
    };

    try {
      parsedAi = JSON.parse(rawText);
    } catch {
      const fallback = buildTemplateFallback(params);
      return NextResponse.json({
        ...fallback,
        ai_used: false,
        notice:
          "Réponse IA incomplète : un modèle modifiable a été généré à la place.",
      });
    }

    const sanitizedQuestions: QuizQuestion[] = Array.isArray(parsedAi.questions)
      ? parsedAi.questions
          .filter((q) => q?.question && Array.isArray(q.options) && q.options.length >= 2)
          .slice(0, 15)
          .map((q) => {
            const opts = q.options!.slice(0, 4).map((o) => String(o).trim()).filter(Boolean);
            const idx =
              typeof q.correctIndex === "number" &&
              q.correctIndex >= 0 &&
              q.correctIndex < opts.length
                ? Math.floor(q.correctIndex)
                : 0;
            return {
              id: crypto.randomUUID(),
              question: String(q.question).trim(),
              options: opts,
              correctIndex: idx,
              explanation: q.explanation ? String(q.explanation).trim() : undefined,
            };
          })
      : [];

    return NextResponse.json({
      titre: parsedAi.titre?.trim() || `Quiz ${params.matiere} — ${params.theme}`,
      consignes:
        parsedAi.consignes?.trim() ||
        `Réponds aux questions sur « ${params.theme} ».`,
      questions: sanitizedQuestions,
      ai_used: true,
    });
  } catch (err) {
    console.error("[POST /api/exercices/generate-quiz]", err);
    return NextResponse.json(
      { error: "Impossible de générer le quiz pour le moment." },
      { status: 500 }
    );
  }
}
