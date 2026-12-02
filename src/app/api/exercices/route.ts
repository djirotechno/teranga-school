import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  chapitres,
  cours,
  exercices,
  matieres,
  profiles,
  progressionCours,
  soumissionsExercices,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [exos, soums, progs] = await Promise.all([
    db
      .select({
        id: exercices.id,
        titre: exercices.titre,
        consignes: exercices.consignes,
        dateLimite: exercices.dateLimite,
        matiereNom: matieres.nom,
        enseignantNom: profiles.fullName,
      })
      .from(exercices)
      .leftJoin(matieres, eq(exercices.matiereId, matieres.id))
      .leftJoin(profiles, eq(exercices.enseignantId, profiles.id))
      .where(eq(exercices.statut, "publie"))
      .orderBy(desc(exercices.createdAt)),
    db
      .select()
      .from(soumissionsExercices)
      .where(eq(soumissionsExercices.eleveId, profile.id)),
    db
      .select({
        pourcentage: progressionCours.pourcentage,
        tempsPasseSecondes: progressionCours.tempsPasseSecondes,
        matiereNom: matieres.nom,
      })
      .from(progressionCours)
      .leftJoin(cours, eq(progressionCours.coursId, cours.id))
      .leftJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .leftJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .where(eq(progressionCours.eleveId, profile.id)),
  ]);

  const soumByExo = new Map(soums.map((s) => [s.exerciceId, s]));

  const exercicesPayload = exos.map((e) => {
    const s = soumByExo.get(e.id);
    return {
      id: e.id,
      titre: e.titre,
      consignes: e.consignes,
      date_limite: e.dateLimite?.toISOString() ?? null,
      matiere_nom: e.matiereNom ?? "Matière",
      enseignant_nom: e.enseignantNom ?? "Enseignant",
      soumission: s
        ? {
            id: s.id,
            statut: s.statut,
            note: s.note !== null ? Number(s.note) : null,
            feedback_texte: s.feedbackTexte,
            fichier_rendu_url: s.fichierRenduUrl,
            commentaire_eleve: s.commentaireEleve,
            soumis_at: s.soumisAt?.toISOString() ?? null,
            corrige_at: s.corrigeAt?.toISOString() ?? null,
          }
        : null,
    };
  });

  return NextResponse.json({
    exercices: exercicesPayload,
    progressions: progs.map((p) => ({
      pourcentage: p.pourcentage,
      temps_passe_secondes: p.tempsPasseSecondes,
      matiere_nom: p.matiereNom ?? "Général",
    })),
  });
}
