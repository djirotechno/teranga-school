import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  cours,
  coursCommentaires,
  coursLikes,
  exercices,
  matieres,
  profiles,
  progressionCours,
  soumissionsExercices,
  sousChapitres,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureCoursLikesSchema } from "@/lib/cours-likes-schema";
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

  const [, , , coursLikesReady] = await Promise.all([
    ensureCoursPublishedAtColumn(),
    ensureSousChapitresSchema(),
    ensureExercicesExtensions(),
    ensureCoursLikesSchema(),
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

  const [progRows, soumissionRows, commentRows, likeRows, isSubscribed, allowedFreeVideoId] =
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
      coursIds.length > 0 && coursLikesReady
        ? db
            .select({ coursId: coursLikes.coursId, userId: coursLikes.userId })
            .from(coursLikes)
            .where(inArray(coursLikes.coursId, coursIds))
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
  const likesCountByCours = new Map<string, number>();
  const likedCoursIds = new Set<string>();
  for (const row of likeRows) {
    likesCountByCours.set(row.coursId, (likesCountByCours.get(row.coursId) ?? 0) + 1);
    if (row.userId === profile.id) {
      likedCoursIds.add(row.coursId);
    }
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
        likes_count: likesCountByCours.get(co.id) ?? 0,
        is_liked: likedCoursIds.has(co.id),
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
    ressources: (() => {
      const seenUrls = new Set<string>();
      const items: Array<{
        id: string;
        titre: string;
        slug: string;
        description: string;
        categorie: string;
        fichier_url: string;
        taille_octets: number;
        nombre_pages: number | null;
        telechargements_count: number;
      }> = [];

      // 1. Fichiers PDF publiés comme cours/documents dans ce chapitre
      for (const co of coursRows) {
        if (co.type !== "document" || !co.mediaUrl) continue;
        if (seenUrls.has(co.mediaUrl)) continue;
        seenUrls.add(co.mediaUrl);
        items.push({
          id: co.id,
          titre: co.titre,
          slug: co.id,
          description: co.description,
          categorie: "pdf",
          fichier_url: co.mediaUrl,
          taille_octets: 0,
          nombre_pages: null,
          telechargements_count: 0,
        });
      }

      // 2. Documents PDF rattachés à ce chapitre
      for (const d of docRows) {
        if (d.fichierUrl && seenUrls.has(d.fichierUrl)) continue;
        if (d.fichierUrl) seenUrls.add(d.fichierUrl);
        items.push({
          id: d.id,
          titre: d.titre,
          slug: d.slug,
          description: d.description,
          categorie: d.categorie,
          fichier_url: d.fichierUrl,
          taille_octets: d.tailleOctets,
          nombre_pages: d.nombrePages,
          telechargements_count: d.telechargementsCount,
        });
      }

      return items;
    })(),
    discussionsCount: commentRows.length,
    has_active_subscription: isSubscribed,
  });
}
