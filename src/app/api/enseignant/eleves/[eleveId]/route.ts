import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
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

export async function GET(
  _request: Request,
  context: { params: Promise<{ eleveId: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { eleveId } = await context.params;
  if (!z.string().uuid().safeParse(eleveId).success) {
    return NextResponse.json({ error: "Identifiant d'élève invalide." }, { status: 400 });
  }

  const [student] = await db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      email: profiles.email,
      phone: profiles.phone,
      ville: profiles.ville,
      etablissement: profiles.etablissement,
      niveau: profiles.niveau,
      serie: profiles.serie,
      statut: profiles.statut,
      createdAt: profiles.createdAt,
    })
    .from(profiles)
    .where(and(eq(profiles.id, eleveId), eq(profiles.role, "eleve")))
    .limit(1);

  if (!student) {
    return NextResponse.json({ error: "Élève introuvable." }, { status: 404 });
  }

  const [soums, progs] = await Promise.all([
    db
      .select({
        id: soumissionsExercices.id,
        exerciceId: soumissionsExercices.exerciceId,
        statut: soumissionsExercices.statut,
        note: soumissionsExercices.note,
        feedbackTexte: soumissionsExercices.feedbackTexte,
        fichierRenduUrl: soumissionsExercices.fichierRenduUrl,
        commentaireEleve: soumissionsExercices.commentaireEleve,
        soumisAt: soumissionsExercices.soumisAt,
        corrigeAt: soumissionsExercices.corrigeAt,
        exerciceTitre: exercices.titre,
        exerciceConsignes: exercices.consignes,
        exerciceEnseignantId: exercices.enseignantId,
        matiereNom: matieres.nom,
      })
      .from(soumissionsExercices)
      .innerJoin(exercices, eq(soumissionsExercices.exerciceId, exercices.id))
      .leftJoin(matieres, eq(exercices.matiereId, matieres.id))
      .where(eq(soumissionsExercices.eleveId, eleveId))
      .orderBy(desc(soumissionsExercices.soumisAt), desc(soumissionsExercices.createdAt)),
    db
      .select({
        coursId: progressionCours.coursId,
        pourcentage: progressionCours.pourcentage,
        tempsPasseSecondes: progressionCours.tempsPasseSecondes,
        lastAccessedAt: progressionCours.lastAccessedAt,
        coursTitre: cours.titre,
        chapitreTitre: chapitres.titre,
        matiereNom: matieres.nom,
      })
      .from(progressionCours)
      .innerJoin(cours, eq(progressionCours.coursId, cours.id))
      .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .innerJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .where(eq(progressionCours.eleveId, eleveId))
      .orderBy(desc(progressionCours.lastAccessedAt)),
  ]);

  const gradedNotes = soums
    .map((s) => (s.note !== null ? Number(s.note) : null))
    .filter((n): n is number => n !== null);

  const moyenne =
    gradedNotes.length > 0
      ? Number((gradedNotes.reduce((a, b) => a + b, 0) / gradedNotes.length).toFixed(1))
      : null;

  const progressionMoyenne =
    progs.length > 0
      ? Math.round(progs.reduce((acc, p) => acc + p.pourcentage, 0) / progs.length)
      : 0;

  const tempsTotalMinutes = Math.round(
    progs.reduce((acc, p) => acc + (p.tempsPasseSecondes || 0), 0) / 60
  );

  return NextResponse.json({
    eleve: {
      id: student.id,
      full_name: student.fullName,
      email: student.email,
      phone: student.phone,
      ville: student.ville,
      etablissement: student.etablissement,
      niveau: student.niveau ?? "Terminale",
      serie: student.serie ?? null,
      statut: student.statut,
      created_at: student.createdAt.toISOString(),
    },
    stats: {
      moyenne,
      progressionMoyenne,
      devoirsSoumis: soums.length,
      devoirsCorriges: soums.filter((s) => s.statut === "corrige").length,
      devoirsEnAttente: soums.filter((s) => s.statut === "envoye").length,
      tempsTotalMinutes,
    },
    soumissions: soums.map((s) => ({
      id: s.id,
      exercice_id: s.exerciceId,
      exercice_titre: s.exerciceTitre,
      exercice_consignes: s.exerciceConsignes,
      matiere_nom: s.matiereNom ?? "Matière",
      statut: s.statut,
      note: s.note !== null ? Number(s.note) : null,
      feedback_texte: s.feedbackTexte,
      fichier_rendu_url: s.fichierRenduUrl,
      commentaire_eleve: s.commentaireEleve,
      soumis_at: s.soumisAt?.toISOString() ?? null,
      corrige_at: s.corrigeAt?.toISOString() ?? null,
      can_grade: profile.role === "admin" || s.exerciceEnseignantId === profile.id,
    })),
    progressions: progs.map((p) => ({
      cours_id: p.coursId,
      cours_titre: p.coursTitre,
      chapitre_titre: p.chapitreTitre,
      matiere_nom: p.matiereNom,
      pourcentage: p.pourcentage,
      temps_passe_secondes: p.tempsPasseSecondes,
      last_accessed_at: p.lastAccessedAt.toISOString(),
    })),
  });
}
