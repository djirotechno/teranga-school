import { NextResponse } from "next/server";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { profiles, religionCommentaires, religionDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  ensureReligionSchema,
  hasReligionVuesCountColumn,
} from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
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
  if (contentIds.length > 0) {
    const counts = await db
      .select({
        contenuId: religionCommentaires.contenuId,
        count: sql<number>`count(*)::int`,
      })
      .from(religionCommentaires)
      .where(inArray(religionCommentaires.contenuId, contentIds))
      .groupBy(religionCommentaires.contenuId);
    for (const c of counts) {
      commentCountMap.set(c.contenuId, c.count);
    }
  }

  return NextResponse.json({
    contenus: rows.map((r) => ({
      id: r.id,
      titre: r.titre,
      type: r.type === "video" ? "video" : "document",
      categorie: r.categorie === "ethique" ? "ethique" : "islam",
      description: r.description,
      fichier_url: r.fichierUrl,
      thumbnail_url: r.thumbnailUrl ?? null,
      taille_octets: r.tailleOctets,
      nombre_pages: r.nombrePages,
      duree_secondes: r.dureeSecondes,
      vues_count: r.vuesCount ?? 0,
      auteur_nom: r.auteurNom ?? null,
      commentaires_count: commentCountMap.get(r.id) ?? 0,
      created_at: r.createdAt.toISOString(),
    })),
  });
}
