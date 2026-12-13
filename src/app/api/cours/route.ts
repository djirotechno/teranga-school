import { NextResponse } from "next/server";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  cours,
  coursCommentaires,
  enseignantMatieres,
  matieres,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureCoursPublishedAtColumn } from "@/lib/cours-visibility";
import { notifyCoursePublished } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const createCoursSchema = z.object({
  chapitre_id: z.string().uuid("Chapitre invalide."),
  titre: z.string().trim().min(3, "Le titre doit comporter au moins 3 caractères.").max(200),
  description: z.string().trim().max(2000).optional().default(""),
  type: z.enum(["video", "document"]).default("video"),
  media_url: z.string().trim().max(500).nullable().optional(),
  thumbnail_url: z.string().trim().max(500).nullable().optional(),
  duree_secondes: z.number().int().min(0).max(86400).optional().default(0),
  statut: z.enum(["brouillon", "publie", "archive"]).optional().default("publie"),
  published_at: z.string().trim().nullable().optional(),
  ajouter_bibliotheque: z.boolean().optional().default(true),
  categorie_document: z.enum(["pdf", "fiche", "fascicule", "annales"]).optional().default("fiche"),
  taille_octets: z.number().int().min(0).optional().default(0),
});

function slugifyTitre(value: string): string {
  const base = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return `${base || "document"}-${Date.now().toString(36)}`;
}

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  await ensureCoursPublishedAtColumn();

  const baseCoursQuery = db
    .select({
      id: cours.id,
      titre: cours.titre,
      description: cours.description,
      type: cours.type,
      mediaUrl: cours.mediaUrl,
      thumbnailUrl: cours.thumbnailUrl,
      dureeSecondes: cours.dureeSecondes,
      vuesCount: cours.vuesCount,
      statut: cours.statut,
      publishedAt: cours.publishedAt,
      createdAt: cours.createdAt,
      chapitreTitre: chapitres.titre,
      chapitreNiveau: chapitres.niveau,
      chapitreSerie: chapitres.serie,
      matiereNom: matieres.nom,
      matiereBg: matieres.couleurBg,
      matiereText: matieres.couleurText,
    })
    .from(cours)
    .leftJoin(chapitres, eq(cours.chapitreId, chapitres.id))
    .leftJoin(matieres, eq(chapitres.matiereId, matieres.id));

  const coursRows =
    profile.role === "admin"
      ? await baseCoursQuery.orderBy(desc(cours.createdAt))
      : await baseCoursQuery
          .where(eq(cours.enseignantId, profile.id))
          .orderBy(desc(cours.createdAt));

  const coursIds = coursRows.map((r) => r.id);
  const commentCountMap = new Map<string, number>();
  if (coursIds.length > 0) {
    const commentCounts = await db
      .select({
        coursId: coursCommentaires.coursId,
        count: sql<number>`count(*)::int`,
      })
      .from(coursCommentaires)
      .where(inArray(coursCommentaires.coursId, coursIds))
      .groupBy(coursCommentaires.coursId);

    for (const row of commentCounts) {
      commentCountMap.set(row.coursId, row.count);
    }
  }

  let allowedMatieres = await db
    .select({ id: matieres.id, nom: matieres.nom, slug: matieres.slug })
    .from(matieres)
    .orderBy(asc(matieres.ordre));

  if (profile.role !== "admin") {
    const teacherMats = await db
      .select({ id: matieres.id, nom: matieres.nom, slug: matieres.slug })
      .from(enseignantMatieres)
      .innerJoin(matieres, eq(enseignantMatieres.matiereId, matieres.id))
      .where(eq(enseignantMatieres.enseignantId, profile.id))
      .orderBy(asc(matieres.ordre));

    if (teacherMats.length > 0) {
      allowedMatieres = teacherMats;
    }
  }

  const allChapitres = await db
    .select({
      id: chapitres.id,
      matiere_id: chapitres.matiereId,
      numero: chapitres.numero,
      titre: chapitres.titre,
      slug: chapitres.slug,
    })
    .from(chapitres)
    .orderBy(asc(chapitres.ordre));

  return NextResponse.json({
    cours: coursRows.map((row) => ({
      id: row.id,
      titre: row.titre,
      description: row.description,
      type: row.type,
      media_url: row.mediaUrl,
      thumbnail_url: row.thumbnailUrl,
      duree_secondes: row.dureeSecondes,
      vues_count: row.vuesCount,
      commentaires_count: commentCountMap.get(row.id) ?? 0,
      statut: row.statut,
      published_at: row.publishedAt?.toISOString() ?? null,
      created_at: row.createdAt.toISOString(),
      chapitres: row.chapitreTitre
        ? {
            titre: row.chapitreTitre,
            niveau: row.chapitreNiveau ?? "Terminale",
            serie: row.chapitreSerie,
            matieres: row.matiereNom
              ? {
                  nom: row.matiereNom,
                  couleur_bg: row.matiereBg ?? "#FBECE2",
                  couleur_text: row.matiereText ?? "#C85A2B",
                }
              : null,
          }
        : null,
    })),
    matieres: allowedMatieres,
    chapitres: allChapitres,
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  try {
    await ensureCoursPublishedAtColumn();

    const body = await request.json();
    const parsed = createCoursSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données de cours invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    let parsedPublishedAt: Date | null = null;
    if (d.published_at) {
      const candidate = new Date(d.published_at);
      if (Number.isNaN(candidate.getTime())) {
        return NextResponse.json(
          { error: "Date de publication programmée invalide." },
          { status: 400 }
        );
      }
      parsedPublishedAt = candidate;
    }

    const [chapRow] = await db
      .select({ id: chapitres.id, matiereId: chapitres.matiereId })
      .from(chapitres)
      .where(eq(chapitres.id, d.chapitre_id))
      .limit(1);

    if (!chapRow) {
      return NextResponse.json({ error: "Chapitre introuvable." }, { status: 404 });
    }

    const [created] = await db
      .insert(cours)
      .values({
        chapitreId: d.chapitre_id,
        enseignantId: profile.id,
        titre: d.titre,
        description: d.description,
        type: d.type,
        mediaUrl: d.media_url ?? null,
        thumbnailUrl: d.thumbnail_url ?? "/images/course-thumbnail.png",
        dureeSecondes: d.type === "video" ? d.duree_secondes : 0,
        statut: d.statut,
        publishedAt: d.statut === "publie" ? parsedPublishedAt : null,
      })
      .returning();

    let documentId: string | null = null;
    if (d.type === "document" && d.media_url && d.ajouter_bibliotheque) {
      const [docRow] = await db
        .insert(bibliothequeDocuments)
        .values({
          matiereId: chapRow.matiereId,
          chapitreId: chapRow.id,
          enseignantId: profile.id,
          titre: d.titre,
          slug: slugifyTitre(d.titre),
          description: d.description,
          categorie: d.categorie_document,
          fichierUrl: d.media_url,
          tailleOctets: d.taille_octets,
          statut: d.statut,
        })
        .returning({ id: bibliothequeDocuments.id });
      documentId = docRow?.id ?? null;
    }

    const isPublishedNow =
      d.statut === "publie" &&
      (!parsedPublishedAt || parsedPublishedAt.getTime() <= Date.now());
    if (isPublishedNow) {
      await notifyCoursePublished({
        coursId: created.id,
        titre: created.titre,
        type: created.type,
        chapitreId: created.chapitreId,
        authorId: profile.id,
        authorName: profile.fullName,
      });
    }

    return NextResponse.json({ id: created.id, document_id: documentId }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/cours]", err);
    return NextResponse.json(
      { error: "Erreur lors de la publication du cours." },
      { status: 500 }
    );
  }
}
