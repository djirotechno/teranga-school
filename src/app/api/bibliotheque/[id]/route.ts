import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  matieres,
  profiles,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id: rawIdentifier } = await context.params;
  const identifier = decodeURIComponent(rawIdentifier || "").trim();
  if (!identifier) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  const isUuid = z.string().uuid().safeParse(identifier).success;

  const [row] = await db
    .select({
      id: bibliothequeDocuments.id,
      titre: bibliothequeDocuments.titre,
      slug: bibliothequeDocuments.slug,
      description: bibliothequeDocuments.description,
      categorie: bibliothequeDocuments.categorie,
      fichierUrl: bibliothequeDocuments.fichierUrl,
      tailleOctets: bibliothequeDocuments.tailleOctets,
      nombrePages: bibliothequeDocuments.nombrePages,
      telechargementsCount: bibliothequeDocuments.telechargementsCount,
      createdAt: bibliothequeDocuments.createdAt,
      matiereNom: matieres.nom,
      matiereSlug: matieres.slug,
      couleurBg: matieres.couleurBg,
      couleurText: matieres.couleurText,
      chapitreTitre: chapitres.titre,
      chapitreSlug: chapitres.slug,
      enseignantNom: profiles.fullName,
    })
    .from(bibliothequeDocuments)
    .innerJoin(matieres, eq(bibliothequeDocuments.matiereId, matieres.id))
    .leftJoin(chapitres, eq(bibliothequeDocuments.chapitreId, chapitres.id))
    .leftJoin(profiles, eq(bibliothequeDocuments.enseignantId, profiles.id))
    .where(
      and(
        eq(bibliothequeDocuments.statut, "publie"),
        isUuid
          ? eq(bibliothequeDocuments.id, identifier)
          : eq(bibliothequeDocuments.slug, identifier.toLowerCase())
      )
    )
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
  }

  return NextResponse.json({
    document: {
      id: row.id,
      titre: row.titre,
      slug: row.slug,
      description: row.description,
      categorie: row.categorie,
      fichier_url: row.fichierUrl,
      taille_octets: row.tailleOctets,
      nombre_pages: row.nombrePages,
      telechargements_count: row.telechargementsCount,
      matiere_nom: row.matiereNom,
      matiere_slug: row.matiereSlug,
      couleur_bg: row.couleurBg,
      couleur_text: row.couleurText,
      chapitre_titre: row.chapitreTitre ?? null,
      chapitre_slug: row.chapitreSlug ?? null,
      enseignant_nom: row.enseignantNom ?? null,
      created_at: row.createdAt.toISOString(),
    },
  });
}
