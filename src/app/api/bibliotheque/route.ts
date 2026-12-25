import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { bibliothequeDocuments, matieres } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  // La Bibliothèque est réservée uniquement aux livres au programme (chapitreId IS NULL)
  const docRows = await db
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
    })
    .from(bibliothequeDocuments)
    .innerJoin(matieres, eq(bibliothequeDocuments.matiereId, matieres.id))
    .where(
      and(
        eq(bibliothequeDocuments.statut, "publie"),
        isNull(bibliothequeDocuments.chapitreId)
      )
    )
    .orderBy(desc(bibliothequeDocuments.createdAt));

  const documents = docRows.map((r) => ({
    id: r.id,
    titre: r.titre,
    slug: r.slug,
    description: r.description,
    categorie: r.categorie,
    fichier_url: r.fichierUrl,
    taille_octets: r.tailleOctets,
    nombre_pages: r.nombrePages,
    telechargements_count: r.telechargementsCount,
    matiere_nom: r.matiereNom,
    matiere_slug: r.matiereSlug,
    created_at: r.createdAt.toISOString(),
  }));

  return NextResponse.json({ documents });
}
