import { and, asc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  abonnements,
  chapitres,
  cours,
  freeVideoUnlocks,
  religionDocuments,
} from "@/db/schema";
import {
  ensureCoursPublishedAtColumn,
  isCoursVisibleToStudent,
} from "@/lib/cours-visibility";
import { ensureReligionSchema } from "@/lib/religion-schema";
import type { UserRole } from "@/types/user";

const globalForFreeUnlocks = globalThis as unknown as {
  terangaFreeUnlocksReady?: Promise<void>;
};

/**
 * Garantit la présence de la table `free_video_unlocks` en base (idempotent).
 * Contrainte UNIQUE (eleve_id, matiere_id) : au maximum 1 vidéo gratuite par matière.
 */
export async function ensureFreeVideoUnlocksTable(): Promise<void> {
  if (!globalForFreeUnlocks.terangaFreeUnlocksReady) {
    globalForFreeUnlocks.terangaFreeUnlocksReady = (async () => {
      const existing = await db.execute(sql`
        SELECT to_regclass('public.free_video_unlocks') AS tbl;
      `);
      const firstRow = existing.rows[0] as { tbl?: string | null } | undefined;
      if (firstRow?.tbl) {
        return;
      }

      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS public.free_video_unlocks (
          id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          eleve_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
          matiere_id  UUID NOT NULL REFERENCES public.matieres(id) ON DELETE CASCADE,
          cours_id    UUID NOT NULL REFERENCES public.cours(id) ON DELETE CASCADE,
          unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      await db.execute(sql`
        CREATE UNIQUE INDEX IF NOT EXISTS free_video_unlocks_eleve_matiere_uidx
          ON public.free_video_unlocks (eleve_id, matiere_id);
      `);
    })().catch((err) => {
      globalForFreeUnlocks.terangaFreeUnlocksReady = undefined;
      throw err;
    });
  }
  await globalForFreeUnlocks.terangaFreeUnlocksReady;
}

/**
 * Règle pure (testable unitairement) pour savoir si une vidéo est verrouillée.
 */
export function evaluateVideoLockState(params: {
  role: UserRole;
  hasActiveSubscription: boolean;
  coursType: "video" | "document";
  coursId: string;
  allowedFreeVideoId: string | null;
}): { isLocked: boolean; isFreePreview: boolean } {
  if (params.coursType !== "video") {
    return { isLocked: false, isFreePreview: false };
  }

  const isFreePreview = Boolean(
    params.allowedFreeVideoId && params.coursId === params.allowedFreeVideoId
  );

  if (params.role === "admin" || params.role === "enseignant" || params.hasActiveSubscription) {
    return { isLocked: false, isFreePreview };
  }

  return {
    isLocked: !isFreePreview,
    isFreePreview,
  };
}

/**
 * Interrupteur de période d'essai globale (toutes les vidéos accessibles gratuitement).
 * - Par défaut activé (`true`) pour le lancement de la période d'essai.
 * - Surchargeable sans redéploiement via `.env.production` :
 *   - `FREE_TRIAL_ALL_VIDEOS="false"` pour réactiver immédiatement le verrou (1 vidéo gratuite / matière).
 *   - `FREE_TRIAL_UNTIL="2027-01-31T23:59:59Z"` (optionnel) pour terminer l'essai automatiquement à une date précise.
 */
export const DEFAULT_FREE_TRIAL_ALL_VIDEOS = true;
export const DEFAULT_FREE_TRIAL_UNTIL = "2027-01-01T23:59:59Z";

export function isFreeTrialPeriodActive(
  now: Date = new Date(),
  env: Record<string, string | undefined> = process.env
): boolean {
  const rawFlag = env.FREE_TRIAL_ALL_VIDEOS?.trim().toLowerCase();
  if (rawFlag === "false" || rawFlag === "0" || rawFlag === "no") {
    return false;
  }

  const enabled =
    rawFlag === "true" || rawFlag === "1" || rawFlag === "yes"
      ? true
      : DEFAULT_FREE_TRIAL_ALL_VIDEOS;

  if (!enabled) {
    return false;
  }

  const rawUntil =
    env.FREE_TRIAL_UNTIL !== undefined
      ? env.FREE_TRIAL_UNTIL.trim()
      : DEFAULT_FREE_TRIAL_UNTIL;
  if (rawUntil) {
    const until = new Date(rawUntil);
    if (!Number.isNaN(until.getTime())) {
      return now.getTime() <= until.getTime();
    }
  }

  return true;
}

/**
 * Vérifie si l'utilisateur dispose d'un abonnement actif valide (ou est enseignant/admin,
 * ou si la période d'essai globale est active).
 */
export async function hasActiveSubscription(
  userId: string,
  role: UserRole
): Promise<boolean> {
  if (role === "admin" || role === "enseignant" || isFreeTrialPeriodActive()) {
    return true;
  }

  const now = new Date();
  const [active] = await db
    .select({ id: abonnements.id })
    .from(abonnements)
    .where(
      and(
        eq(abonnements.eleveId, userId),
        eq(abonnements.statut, "actif"),
        or(isNull(abonnements.dateFin), gt(abonnements.dateFin, now))
      )
    )
    .limit(1);

  return Boolean(active);
}

/**
 * Retourne l'ID de la 1re vidéo publiée de la matière (Option A : 1re vidéo gratuite fixe).
 */
export async function getFirstFreeVideoIdForMatiere(
  matiereId: string
): Promise<string | null> {
  await ensureCoursPublishedAtColumn();

  const [firstVideo] = await db
    .select({ id: cours.id })
    .from(cours)
    .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
    .where(
      and(
        eq(chapitres.matiereId, matiereId),
        eq(cours.type, "video"),
        isCoursVisibleToStudent()
      )
    )
    .orderBy(asc(chapitres.ordre), asc(cours.ordre), asc(cours.createdAt))
    .limit(1);

  return firstVideo?.id ?? null;
}

/**
 * Sélectionne de manière déterministe la 1re vidéo publiée du Pôle Religion
 * (la plus ancienne par `createdAt`, puis par `id` en cas d'égalité),
 * afin qu'elle reste fixe même lorsque de nouvelles vidéos sont publiées.
 */
export function pickFirstFreeReligionVideoId(
  items: ReadonlyArray<{ id: string; type: string; createdAt: Date | string }>
): string | null {
  const videos = items.filter((item) => item.type === "video");
  if (videos.length === 0) return null;

  let earliest = videos[0];
  let earliestTime = new Date(earliest.createdAt).getTime();

  for (let i = 1; i < videos.length; i += 1) {
    const candidate = videos[i];
    const candidateTime = new Date(candidate.createdAt).getTime();
    if (
      candidateTime < earliestTime ||
      (candidateTime === earliestTime && candidate.id < earliest.id)
    ) {
      earliest = candidate;
      earliestTime = candidateTime;
    }
  }

  return earliest.id;
}

/**
 * Retourne l'ID de la 1re vidéo publiée du Pôle Religion (fixe : la plus ancienne publiée).
 */
export async function getFirstFreeReligionVideoId(): Promise<string | null> {
  await ensureReligionSchema();

  const [firstVideo] = await db
    .select({ id: religionDocuments.id })
    .from(religionDocuments)
    .where(
      and(
        eq(religionDocuments.type, "video"),
        eq(religionDocuments.statut, "publie")
      )
    )
    .orderBy(asc(religionDocuments.createdAt), asc(religionDocuments.id))
    .limit(1);

  return firstVideo?.id ?? null;
}

/**
 * Retourne l'ID de la vidéo gratuite autorisée pour cet élève dans cette matière :
 * - Si une entrée existe déjà dans `free_video_unlocks` ET que ce cours est toujours
 *   une vidéo visible/publiée, la conserve.
 * - Sinon, retourne la 1re vidéo publiée de la matière (Règle 1 : 1 vidéo gratuite / matière).
 */
export async function getAllowedFreeVideoIdForStudent(
  eleveId: string,
  matiereId: string
): Promise<string | null> {
  await Promise.all([
    ensureFreeVideoUnlocksTable(),
    ensureCoursPublishedAtColumn(),
  ]);

  const [unlocked] = await db
    .select({ coursId: freeVideoUnlocks.coursId })
    .from(freeVideoUnlocks)
    .innerJoin(cours, eq(freeVideoUnlocks.coursId, cours.id))
    .where(
      and(
        eq(freeVideoUnlocks.eleveId, eleveId),
        eq(freeVideoUnlocks.matiereId, matiereId),
        eq(cours.type, "video"),
        isCoursVisibleToStudent()
      )
    )
    .limit(1);

  if (unlocked?.coursId) {
    return unlocked.coursId;
  }

  return getFirstFreeVideoIdForMatiere(matiereId);
}

/**
 * Retourne la politique d'accès aux vidéos d'une matière pour un utilisateur :
 * - Si enseignant, admin ou élève abonné actif : `hasFullAccess: true`, `isLocked: false`, `accessibleVideoIds: null` (accès total).
 * - Sinon : `hasFullAccess: false`, `isLocked: true`, `accessibleVideoIds` contenant uniquement l'ID de la vidéo gratuite autorisée (ou `[]`).
 */
export async function getAccessibleVideoIdsForMatiere(
  userId: string,
  role: UserRole,
  matiereId: string
): Promise<{
  hasFullAccess: boolean;
  isLocked: boolean;
  allowedFreeVideoId: string | null;
  accessibleVideoIds: string[] | null;
}> {
  const isSubscribed = await hasActiveSubscription(userId, role);
  if (isSubscribed) {
    return {
      hasFullAccess: true,
      isLocked: false,
      allowedFreeVideoId: null,
      accessibleVideoIds: null,
    };
  }

  const allowedFreeVideoId = await getAllowedFreeVideoIdForStudent(userId, matiereId);
  return {
    hasFullAccess: false,
    isLocked: true,
    allowedFreeVideoId,
    accessibleVideoIds: allowedFreeVideoId ? [allowedFreeVideoId] : [],
  };
}

/**
 * Enregistre la consommation de la vidéo gratuite pour `(eleve_id, matiere_id)`.
 * Met à jour l'entrée si la précédente vidéo n'était plus publiée et a été remplacée.
 */
export async function recordFreeVideoUnlock(
  eleveId: string,
  matiereId: string,
  coursId: string
): Promise<void> {
  await ensureFreeVideoUnlocksTable();

  await db
    .insert(freeVideoUnlocks)
    .values({ eleveId, matiereId, coursId })
    .onConflictDoUpdate({
      target: [freeVideoUnlocks.eleveId, freeVideoUnlocks.matiereId],
      set: {
        coursId,
        unlockedAt: new Date(),
      },
    });
}

/**
 * Vérifie si un utilisateur a le droit d'accéder à un cours (par son coursId).
 * Si c'est la vidéo gratuite autorisée, enregistre le déblocage dans `free_video_unlocks`.
 */
export async function canAccessCours(
  userId: string,
  role: UserRole,
  coursId: string
): Promise<{ allowed: boolean; matiereId?: string }> {
  const isSubscribed = await hasActiveSubscription(userId, role);
  if (isSubscribed) {
    return { allowed: true };
  }

  const [row] = await db
    .select({
      id: cours.id,
      type: cours.type,
      matiereId: chapitres.matiereId,
    })
    .from(cours)
    .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
    .where(eq(cours.id, coursId))
    .limit(1);

  if (!row) {
    return { allowed: false };
  }

  if (row.type !== "video") {
    return { allowed: true, matiereId: row.matiereId };
  }

  const allowedFreeId = await getAllowedFreeVideoIdForStudent(userId, row.matiereId);
  if (allowedFreeId && allowedFreeId === row.id) {
    await recordFreeVideoUnlock(userId, row.matiereId, row.id);
    return { allowed: true, matiereId: row.matiereId };
  }

  return { allowed: false, matiereId: row.matiereId };
}

/**
 * Vérifie si un élève peut streamer un fichier vidéo par son chemin `/api/uploads/cours-videos/...`.
 * Couvre à la fois les vidéos du Pôle École (`cours`) et celles du Pôle Religion (`religion_documents`).
 */
export async function canAccessVideoByMediaPath(
  userId: string,
  role: UserRole,
  mediaPath: string
): Promise<boolean> {
  const isSubscribed = await hasActiveSubscription(userId, role);
  if (isSubscribed) {
    return true;
  }

  const [coursRow] = await db
    .select({
      id: cours.id,
      type: cours.type,
      matiereId: chapitres.matiereId,
    })
    .from(cours)
    .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
    .where(eq(cours.mediaUrl, mediaPath))
    .limit(1);

  if (coursRow) {
    if (coursRow.type !== "video") {
      return true;
    }

    const allowedFreeId = await getAllowedFreeVideoIdForStudent(userId, coursRow.matiereId);
    if (allowedFreeId && allowedFreeId === coursRow.id) {
      await recordFreeVideoUnlock(userId, coursRow.matiereId, coursRow.id);
      return true;
    }

    return false;
  }

  // Vérification pour les vidéos du Pôle Religion (stockées dans `religion_documents`)
  await ensureReligionSchema();
  const [religionRow] = await db
    .select({
      id: religionDocuments.id,
      type: religionDocuments.type,
      statut: religionDocuments.statut,
    })
    .from(religionDocuments)
    .where(eq(religionDocuments.fichierUrl, mediaPath))
    .limit(1);

  if (religionRow && religionRow.type === "video") {
    if (religionRow.statut !== "publie") {
      return false;
    }
    const firstFreeReligionVideoId = await getFirstFreeReligionVideoId();
    return Boolean(
      firstFreeReligionVideoId && firstFreeReligionVideoId === religionRow.id
    );
  }

  // Si aucun cours ni contenu Religion n'est rattaché à ce chemin, ne pas bloquer à tort
  return true;
}
