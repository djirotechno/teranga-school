import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { bibliothequeDocuments, chapitres, cours, matieres } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [docRows, pdfCoursRows] = await Promise.all([
    db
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
      .where(eq(bibliothequeDocuments.statut, "publie"))
      .orderBy(desc(bibliothequeDocuments.createdAt)),
    db
      .select({
        id: cours.id,
        titre: cours.titre,
        description: cours.description,
        mediaUrl: cours.mediaUrl,
        createdAt: cours.createdAt,
        matiereNom: matieres.nom,
        matiereSlug: matieres.slug,
      })
      .from(cours)
      .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .innerJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .where(
        and(
          eq(cours.statut, "publie"),
          eq(cours.type, "document"),
          isNotNull(cours.mediaUrl)
        )
      )
      .orderBy(desc(cours.createdAt)),
  ]);

  const seenUrls = new Set(docRows.map((r) => r.fichierUrl).filter(Boolean));

  const documents = [
    ...docRows.map((r) => ({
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
    })),
    ...pdfCoursRows
      .filter((c) => Boolean(c.mediaUrl) && !seenUrls.has(c.mediaUrl!))
      .map((c) => ({
        id: c.id,
        titre: c.titre,
        slug: c.id,
        description: c.description,
        categorie: "pdf" as const,
        fichier_url: c.mediaUrl!,
        taille_octets: 0,
        nombre_pages: null,
        telechargements_count: 0,
        matiere_nom: c.matiereNom,
        matiere_slug: c.matiereSlug,
        created_at: c.createdAt.toISOString(),
      })),
  ];

  return NextResponse.json({ documents });
}
