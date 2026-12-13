import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  cours,
  matiereNotifications,
  matieres,
  progressionCours,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureCoursPublishedAtColumn,
  isCoursVisibleToStudent,
} from "@/lib/cours-visibility";
import {
  evaluateVideoLockState,
  getAccessibleVideoIdsForMatiere,
} from "@/lib/subscription-access";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: rawIdentifier } = await context.params;
  const identifier = decodeURIComponent(rawIdentifier || "").trim();
  if (!identifier) {
    return NextResponse.json({ error: "Matière invalide." }, { status: 400 });
  }

  const isUuid = z.string().uuid().safeParse(identifier).success;

  const [matiere] = await db
    .select()
    .from(matieres)
    .where(isUuid ? eq(matieres.id, identifier) : eq(matieres.slug, identifier.toLowerCase()))
    .limit(1);

  if (!matiere) {
    return NextResponse.json({ error: "Matière introuvable." }, { status: 404 });
  }

  const [chapRows, notifRows, docRows] = await Promise.all([
    db
      .select()
      .from(chapitres)
      .where(eq(chapitres.matiereId, matiere.id))
      .orderBy(asc(chapitres.ordre)),
    db
      .select({ id: matiereNotifications.id })
      .from(matiereNotifications)
      .where(
        and(
          eq(matiereNotifications.eleveId, profile.id),
          eq(matiereNotifications.matiereId, matiere.id)
        )
      )
      .limit(1),
    db
      .select({
        id: bibliothequeDocuments.id,
        chapitreId: bibliothequeDocuments.chapitreId,
      })
      .from(bibliothequeDocuments)
      .where(
        and(
          eq(bibliothequeDocuments.matiereId, matiere.id),
          eq(bibliothequeDocuments.statut, "publie")
        )
      ),
  ]);

  const chapIds = chapRows.map((c) => c.id);

  await ensureCoursPublishedAtColumn();

  const coursRows =
    chapIds.length > 0
      ? await db
          .select({
            id: cours.id,
            chapitreId: cours.chapitreId,
            type: cours.type,
            dureeSecondes: cours.dureeSecondes,
          })
          .from(cours)
          .where(
            and(
              inArray(cours.chapitreId, chapIds),
              profile.role === "eleve"
                ? isCoursVisibleToStudent()
                : eq(cours.statut, "publie")
            )
          )
      : [];

  const coursIds = coursRows.map((c) => c.id);
  const [progRows, accessInfo] = await Promise.all([
    coursIds.length > 0
      ? db
          .select({
            coursId: progressionCours.coursId,
            pourcentage: progressionCours.pourcentage,
          })
          .from(progressionCours)
          .where(
            and(
              eq(progressionCours.eleveId, profile.id),
              inArray(progressionCours.coursId, coursIds)
            )
          )
      : Promise.resolve([]),
    getAccessibleVideoIdsForMatiere(profile.id, profile.role, matiere.id),
  ]);

  const progByCours = new Map(progRows.map((p) => [p.coursId, p.pourcentage]));

  const statsByChapitre = new Map<
    string,
    {
      videosCount: number;
      docsCount: number;
      totalDuration: number;
      progressSum: number;
      lockedVideosCount: number;
      hasFreePreview: boolean;
    }
  >();

  for (const co of coursRows) {
    const stat = statsByChapitre.get(co.chapitreId) ?? {
      videosCount: 0,
      docsCount: 0,
      totalDuration: 0,
      progressSum: 0,
      lockedVideosCount: 0,
      hasFreePreview: false,
    };
    if (co.type === "video") {
      stat.videosCount += 1;
      stat.totalDuration += co.dureeSecondes || 0;
      stat.progressSum += progByCours.get(co.id) ?? 0;
      const lockState = evaluateVideoLockState({
        role: profile.role,
        hasActiveSubscription: accessInfo.hasFullAccess,
        coursType: co.type,
        coursId: co.id,
        allowedFreeVideoId: accessInfo.allowedFreeVideoId,
      });
      if (lockState.isLocked) stat.lockedVideosCount += 1;
      if (lockState.isFreePreview) stat.hasFreePreview = true;
    } else {
      stat.docsCount += 1;
    }
    statsByChapitre.set(co.chapitreId, stat);
  }

  for (const d of docRows) {
    if (!d.chapitreId) continue;
    const stat = statsByChapitre.get(d.chapitreId) ?? {
      videosCount: 0,
      docsCount: 0,
      totalDuration: 0,
      progressSum: 0,
      lockedVideosCount: 0,
      hasFreePreview: false,
    };
    stat.docsCount += 1;
    statsByChapitre.set(d.chapitreId, stat);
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
      ordre: matiere.ordre,
      isNotified: notifRows.length > 0,
    },
    has_active_subscription: accessInfo.hasFullAccess,
    allowed_free_video_id: accessInfo.allowedFreeVideoId,
    chapitres: chapRows.map((c) => {
      const st = statsByChapitre.get(c.id);
      const videosCount = st?.videosCount ?? 0;
      const lockedVideosCount = st?.lockedVideosCount ?? 0;
      return {
        id: c.id,
        numero: c.numero,
        titre: c.titre,
        slug: c.slug,
        objectif: c.objectif,
        niveau: c.niveau,
        serie: c.serie,
        ordre: c.ordre,
        videosCount,
        documentsCount: st?.docsCount ?? 0,
        totalDurationSeconds: st?.totalDuration ?? 0,
        averageProgress: videosCount > 0 ? Math.round((st?.progressSum ?? 0) / videosCount) : 0,
        lockedVideosCount,
        hasFreePreview: st?.hasFreePreview ?? false,
        is_locked: videosCount > 0 && lockedVideosCount === videosCount,
        is_free_preview: st?.hasFreePreview ?? false,
      };
    }),
  });
}
