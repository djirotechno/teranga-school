import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  cours,
  coursCommentaires,
  exercices,
  matieres,
  profiles,
  progressionCours,
  soumissionsExercices,
  sousChapitres,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureCoursPublishedAtColumn, isCoursVisibleToStudent } from "@/lib/cours-visibility";
import {
  ensureExercicesExtensions,
  resolveExerciseCorrectionForUser,
} from "@/lib/exercices-schema";
import { ensureSousChapitresSchema } from "@/lib/sous-chapitres-schema";
import {
  evaluateVideoLockState,
  getAllowedFreeVideoIdForStudent,
  hasActiveSubscription,
} from "@/lib/subscription-access";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; chapitreSlug: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: rawMatiere, chapitreSlug: rawChapitre } = await context.params;
  const matiereKey = decodeURIComponent(rawMatiere || "").trim();
  const chapitreKey = decodeURIComponent(rawChapitre || "").trim();

  if (!matiereKey || !chapitreKey) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const matiereIsUuid = z.string().uuid().safeParse(matiereKey).success;
  const [matiere] = await db
    .select()
    .from(matieres)
    .where(
      matiereIsUuid
        ? eq(matieres.id, matiereKey)
        : eq(matieres.slug, matiereKey.toLowerCase())
    )
    .limit(1);

  if (!matiere) {
    return NextResponse.json({ error: "Matière introuvable." }, { status: 404 });
  }

  const chapitreIsUuid = z.string().uuid().safeParse(chapitreKey).success;
  const [chapitre] = await db
    .select()
    .from(chapitres)
    .where(
      chapitreIsUuid
        ? and(eq(chapitres.id, chapitreKey), eq(chapitres.matiereId, matiere.id))
        : and(
            eq(chapitres.slug, chapitreKey.toLowerCase()),
            eq(chapitres.matiereId, matiere.id)
          )
    )
    .limit(1);

  if (!chapitre) {
    return NextResponse.json({ error: "Chapitre introuvable." }, { status: 404 });
  }

  await Promise.all([
    ensureCoursPublishedAtColumn(),
    ensureSousChapitresSchema(),
    ensureExercicesExtensions(),
  ]);

  const [sousChapRows, coursRows, exerciceRows, docRows] = await Promise.all([
    db
      .select()
      .from(sousChapitres)
      .where(eq(sousChapitres.chapitreId, chapitre.id))
      .orderBy(asc(sousChapitres.ordre), asc(sousChapitres.titre)),
    db
      .select({
        id: cours.id,
        sousChapitreId: cours.sousChapitreId,
        titre: cours.titre,
        description: cours.description,
        type: cours.type,
        mediaUrl: cours.mediaUrl,
        thumbnailUrl: cours.thumbnailUrl,
        dureeSecondes: cours.dureeSecondes,
        vuesCount: cours.vuesCount,
        ordre: cours.ordre,
        enseignantNom: profiles.fullName,
      })
      .from(cours)
      .leftJoin(profiles, eq(cours.enseignantId, profiles.id))
      .where(
        and(
          eq(cours.chapitreId, chapitre.id),
          profile.role === "eleve"
            ? isCoursVisibleToStudent()
            : eq(cours.statut, "publie")
        )
      )
      .orderBy(asc(cours.ordre), asc(cours.createdAt)),
    db
      .select()
      .from(exercices)
      .where(and(eq(exercices.chapitreId, chapitre.id), eq(exercices.statut, "publie")))
      .orderBy(desc(exercices.createdAt)),
    db
      .select()
      .from(bibliothequeDocuments)
      .where(
        and(
          eq(bibliothequeDocuments.chapitreId, chapitre.id),
          eq(bibliothequeDocuments.statut, "publie")
        )
      )
      .orderBy(desc(bibliothequeDocuments.createdAt)),
  ]);

  const coursIds = coursRows.map((c) => c.id);
  const exerciceIds = exerciceRows.map((e) => e.id);

  const [progRows, soumissionRows, commentRows, isSubscribed, allowedFreeVideoId] =
    await Promise.all([
      coursIds.length > 0
        ? db
            .select({
              coursId: progressionCours.coursId,
              pourcentage: progressionCours.pourcentage,
              dernierePositionSecondes: progressionCours.dernierePositionSecondes,
            })
            .from(progressionCours)
            .where(
              and(
                eq(progressionCours.eleveId, profile.id),
                inArray(progressionCours.coursId, coursIds)
              )
            )
        : Promise.resolve([]),
      exerciceIds.length > 0
        ? db
            .select({
              id: soumissionsExercices.id,
              exerciceId: soumissionsExercices.exerciceId,
              statut: soumissionsExercices.statut,
              note: soumissionsExercices.note,
              soumisAt: soumissionsExercices.soumisAt,
              corrigeAt: soumissionsExercices.corrigeAt,
            })
            .from(soumissionsExercices)
            .where(
              and(
                eq(soumissionsExercices.eleveId, profile.id),
                inArray(soumissionsExercices.exerciceId, exerciceIds)
              )
            )
        : Promise.resolve([]),
      coursIds.length > 0
        ? db
            .select({ id: coursCommentaires.id, coursId: coursCommentaires.coursId })
            .from(coursCommentaires)
            .where(inArray(coursCommentaires.coursId, coursIds))
        : Promise.resolve([]),
      hasActiveSubscription(profile.id, profile.role),
      getAllowedFreeVideoIdForStudent(profile.id, matiere.id),
    ]);

  const progByCours = new Map(progRows.map((p) => [p.coursId, p]));
  const soumByExercice = new Map(soumissionRows.map((s) => [s.exerciceId, s]));
  const commentCountByCours = new Map<string, number>();
  for (const row of commentRows) {
    commentCountByCours.set(row.coursId, (commentCountByCours.get(row.coursId) ?? 0) + 1);
  }

  return NextResponse.json({
    matiere: {
      id: matiere.id,
      nom: matiere.nom,
      slug: matiere.slug,
      description: matiere.description,
      niveau_cible: matiere.niveauCible,
      couleur_bg: matiere.couleurBg,
      couleur_text: matiere.couleurText,
      couleur_border: matiere.couleurBorder,
      statut: matiere.statut,
    },
    chapitre: {
      id: chapitre.id,
      numero: chapitre.numero,
      titre: chapitre.titre,
      slug: chapitre.slug,
      objectif: chapitre.objectif,
      niveau: chapitre.niveau,
      serie: chapitre.serie,
      ordre: chapitre.ordre,
    },
    sous_chapitres: sousChapRows.map((sc) => ({
      id: sc.id,
      chapitre_id: sc.chapitreId,
      numero: sc.numero,
      titre: sc.titre,
      slug: sc.slug,
      objectif: sc.objectif,
      ordre: sc.ordre,
    })),
    cours: coursRows.map((co) => {
      const prog = progByCours.get(co.id);
      const { isLocked, isFreePreview } = evaluateVideoLockState({
        role: profile.role,
        hasActiveSubscription: isSubscribed,
        coursType: co.type,
        coursId: co.id,
        allowedFreeVideoId,
      });
      return {
        id: co.id,
        sous_chapitre_id: co.sousChapitreId,
        titre: co.titre,
        description: co.description,
        type: co.type,
        media_url: isLocked ? null : co.mediaUrl,
        thumbnail_url: co.thumbnailUrl,
        duree_secondes: co.dureeSecondes,
        vues_count: co.vuesCount,
        commentaires_count: commentCountByCours.get(co.id) ?? 0,
        ordre: co.ordre,
        enseignant_nom: co.enseignantNom ?? null,
        pourcentage: prog?.pourcentage ?? 0,
        derniere_position_secondes: prog?.dernierePositionSecondes ?? 0,
        is_locked: isLocked,
        is_free_preview: isFreePreview,
      };
    }),
    exercices: exerciceRows.map((ex) => {
      const s = soumByExercice.get(ex.id);
      const correction = resolveExerciseCorrectionForUser({
        role: profile.role,
        soumissionStatut: s?.statut ?? null,
        correctionTexte: ex.correctionTexte,
        correctionFichierUrl: ex.correctionFichierUrl,
      });
      return {
        id: ex.id,
        titre: ex.titre,
        consignes: ex.consignes,
        type: ex.type,
        difficulte: ex.difficulte,
        fichier_joint_url: ex.fichierJointUrl,
        ...correction,
        date_limite: ex.dateLimite ? ex.dateLimite.toISOString() : null,
        soumission: s
          ? {
              id: s.id,
              statut: s.statut,
              note: s.note,
              soumis_at: s.soumisAt ? s.soumisAt.toISOString() : null,
              corrige_at: s.corrigeAt ? s.corrigeAt.toISOString() : null,
            }
          : null,
      };
    }),
    ressources: docRows.map((d) => ({
      id: d.id,
      titre: d.titre,
      slug: d.slug,
      description: d.description,
      categorie: d.categorie,
      fichier_url: d.fichierUrl,
      taille_octets: d.tailleOctets,
      nombre_pages: d.nombrePages,
      telechargements_count: d.telechargementsCount,
    })),
    discussionsCount: commentRows.length,
    has_active_subscription: isSubscribed,
  });
}
