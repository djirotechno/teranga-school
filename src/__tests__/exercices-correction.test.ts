import { describe, expect, it } from "vitest";
import { resolveExerciseCorrectionForUser } from "@/lib/exercices-schema";

const SAMPLE_TEXTE = "1. Identifier la problématique.\n2. Développer en deux axes.";
const SAMPLE_PDF_URL = "/api/uploads/bibliotheque-pdf/exercices-corriges/1700000000-corrige.pdf";

describe("resolveExerciseCorrectionForUser — visibilité de la correction officielle", () => {
  it("masque la correction pour un élève qui n'a pas encore déposé sa copie", () => {
    const res = resolveExerciseCorrectionForUser({
      role: "eleve",
      soumissionStatut: null,
      correctionTexte: SAMPLE_TEXTE,
      correctionFichierUrl: SAMPLE_PDF_URL,
    });

    expect(res).toEqual({
      has_correction: true,
      correction_texte: null,
      correction_fichier_url: null,
    });
  });

  it("masque toujours la correction pour un élève dont la copie est en statut 'a_faire' ou 'envoye'", () => {
    for (const statut of ["a_faire", "envoye"] as const) {
      const res = resolveExerciseCorrectionForUser({
        role: "eleve",
        soumissionStatut: statut,
        correctionTexte: SAMPLE_TEXTE,
        correctionFichierUrl: SAMPLE_PDF_URL,
      });

      expect(res).toEqual({
        has_correction: true,
        correction_texte: null,
        correction_fichier_url: null,
      });
    }
  });

  it("débloque la correction officielle pour un élève une fois sa copie notée ('corrige')", () => {
    const res = resolveExerciseCorrectionForUser({
      role: "eleve",
      soumissionStatut: "corrige",
      correctionTexte: `  ${SAMPLE_TEXTE}  `,
      correctionFichierUrl: ` ${SAMPLE_PDF_URL} `,
    });

    expect(res).toEqual({
      has_correction: true,
      correction_texte: SAMPLE_TEXTE,
      correction_fichier_url: SAMPLE_PDF_URL,
    });
  });

  it("laisse la correction toujours visible pour les enseignants et administrateurs", () => {
    for (const role of ["enseignant", "admin"] as const) {
      const res = resolveExerciseCorrectionForUser({
        role,
        soumissionStatut: null,
        correctionTexte: SAMPLE_TEXTE,
        correctionFichierUrl: SAMPLE_PDF_URL,
      });

      expect(res).toEqual({
        has_correction: true,
        correction_texte: SAMPLE_TEXTE,
        correction_fichier_url: SAMPLE_PDF_URL,
      });
    }
  });

  it("retourne has_correction=false lorsque l'exercice n'a ni corrigé texte ni PDF", () => {
    const res = resolveExerciseCorrectionForUser({
      role: "eleve",
      soumissionStatut: "corrige",
      correctionTexte: "   ",
      correctionFichierUrl: "",
    });

    expect(res).toEqual({
      has_correction: false,
      correction_texte: null,
      correction_fichier_url: null,
    });
  });

  it("gère les exercices ayant uniquement un corrigé PDF ou uniquement un corrigé texte", () => {
    const pdfOnly = resolveExerciseCorrectionForUser({
      role: "eleve",
      soumissionStatut: "corrige",
      correctionTexte: null,
      correctionFichierUrl: SAMPLE_PDF_URL,
    });
    expect(pdfOnly).toEqual({
      has_correction: true,
      correction_texte: null,
      correction_fichier_url: SAMPLE_PDF_URL,
    });

    const texteOnly = resolveExerciseCorrectionForUser({
      role: "eleve",
      soumissionStatut: "corrige",
      correctionTexte: SAMPLE_TEXTE,
      correctionFichierUrl: null,
    });
    expect(texteOnly).toEqual({
      has_correction: true,
      correction_texte: SAMPLE_TEXTE,
      correction_fichier_url: null,
    });
  });
});
