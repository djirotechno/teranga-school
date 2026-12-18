import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, religionDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureReligionSchema } from "@/lib/religion-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  await ensureReligionSchema();

  const rows = await db
    .select({
      id: religionDocuments.id,
      titre: religionDocuments.titre,
      type: religionDocuments.type,
      categorie: religionDocuments.categorie,
      description: religionDocuments.description,
      fichierUrl: religionDocuments.fichierUrl,
      tailleOctets: religionDocuments.tailleOctets,
      nombrePages: religionDocuments.nombrePages,
      dureeSecondes: religionDocuments.dureeSecondes,
      createdAt: religionDocuments.createdAt,
      auteurNom: profiles.fullName,
    })
    .from(religionDocuments)
    .leftJoin(profiles, eq(religionDocuments.auteurId, profiles.id))
    .where(eq(religionDocuments.statut, "publie"))
    .orderBy(desc(religionDocuments.createdAt));

  return NextResponse.json({
    contenus: rows.map((r) => ({
      id: r.id,
      titre: r.titre,
      type: r.type === "video" ? "video" : "document",
      categorie: r.categorie === "ethique" ? "ethique" : "islam",
      description: r.description,
      fichier_url: r.fichierUrl,
      taille_octets: r.tailleOctets,
      nombre_pages: r.nombrePages,
      duree_secondes: r.dureeSecondes,
      auteur_nom: r.auteurNom ?? null,
      created_at: r.createdAt.toISOString(),
    })),
  });
}
