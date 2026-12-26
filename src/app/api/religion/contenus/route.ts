import { NextResponse } from "next/server";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { profiles, religionCommentaires, religionDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { normalizeReligionCategory } from "@/lib/constants/religion";
import {
  ensureReligionSchema,
  hasReligionVuesCountColumn,
} from "@/lib/religion-schema";
import {
  evaluateVideoLockState,
  hasActiveSubscription,
} from "@/lib/subscription-access";

export const dynamic = "force-dynamic";

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  await ensureReligionSchema();
  const hasVues = hasReligionVuesCountColumn();

  const rows = await db
    .select({
      id: religionDocuments.id,
      titre: religionDocuments.titre,
      type: religionDocuments.type,
      categorie: religionDocuments.categorie,
      description: religionDocuments.description,
      fichierUrl: religionDocuments.fichierUrl,
      thumbnailUrl: religionDocuments.thumbnailUrl,
      tailleOctets: religionDocuments.tailleOctets,
      nombrePages: religionDocuments.nombrePages,
      dureeSecondes: religionDocuments.dureeSecondes,
      ...(hasVues ? { vuesCount: religionDocuments.vuesCount } : {}),
      createdAt: religionDocuments.createdAt,
      auteurNom: profiles.fullName,
    })
    .from(religionDocuments)
    .leftJoin(profiles, eq(religionDocuments.auteurId, profiles.id))
    .where(eq(religionDocuments.statut, "publie"))
    .orderBy(desc(religionDocuments.createdAt));

  const contentIds = rows.map((r) => r.id);
  const commentCountMap = new Map<string, number>();
  const [isSubscribed] = await Promise.all([
    hasActiveSubscription(profile.id, profile.role),
    contentIds.length > 0
      ? db
          .select({
            contenuId: religionCommentaires.contenuId,
            count: sql<number>`count(*)::int`,
          })
          .from(religionCommentaires)
          .where(inArray(religionCommentaires.contenuId, contentIds))
          .groupBy(religionCommentaires.contenuId)
          .then((counts) => {
            for (const c of counts) {
              commentCountMap.set(c.contenuId, c.count);
            }
          })
      : Promise.resolve(),
  ]);

  // 1re vidéo publiée gratuite en découverte pour les élèves non abonnés (hors essai global)
  const firstFreeVideoId =
    rows.find((r) => r.type === "video")?.id ?? null;

  return NextResponse.json({
    has_active_subscription: isSubscribed,
    contenus: rows.map((r) => {
      const normalizedType = r.type === "video" ? "video" : "document";
      const { isLocked, isFreePreview } = evaluateVideoLockState({
        role: profile.role,
        hasActiveSubscription: isSubscribed,
        coursType: normalizedType,
        coursId: r.id,
        allowedFreeVideoId: firstFreeVideoId,
      });

      return {
        id: r.id,
        titre: r.titre,
        type: normalizedType,
        categorie: normalizeReligionCategory(r.categorie),
        description: r.description,
        fichier_url: isLocked ? null : r.fichierUrl,
        thumbnail_url: r.thumbnailUrl ?? null,
        taille_octets: r.tailleOctets,
        nombre_pages: r.nombrePages,
        duree_secondes: r.dureeSecondes,
        vues_count: r.vuesCount ?? 0,
        auteur_nom: r.auteurNom ?? null,
        commentaires_count: commentCountMap.get(r.id) ?? 0,
        is_locked: isLocked,
        is_free_preview: isFreePreview,
        created_at: r.createdAt.toISOString(),
      };
    }),
  });
}
