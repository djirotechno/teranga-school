import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  bibliothequeDocuments,
  chapitres,
  cours,
  exercices,
  matieres,
  profiles,
} from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const updateContentSchema = z.object({
  kind: z.enum(["cours", "document", "exercice"]),
  id: z.string().uuid("Identifiant invalide."),
  statut: z.enum(["brouillon", "publie", "archive"]),
});

const deleteContentSchema = z.object({
  kind: z.enum(["cours", "document", "exercice"]),
  id: z.string().uuid("Identifiant invalide."),
});

export async function GET() {
  const { errorResponse } = await requireAdminPermission("contenus", "read");
  if (errorResponse) return errorResponse;

  const [coursRows, docRows, exoRows] = await Promise.all([
    db
      .select({
        id: cours.id,
        titre: cours.titre,
        description: cours.description,
        type: cours.type,
        mediaUrl: cours.mediaUrl,
        thumbnailUrl: cours.thumbnailUrl,
        statut: cours.statut,
        dureeSecondes: cours.dureeSecondes,
        vuesCount: cours.vuesCount,
        createdAt: cours.createdAt,
        chapitreTitre: chapitres.titre,
        matiereNom: matieres.nom,
        enseignantNom: profiles.fullName,
      })
      .from(cours)
      .leftJoin(chapitres, eq(cours.chapitreId, chapitres.id))
      .leftJoin(matieres, eq(chapitres.matiereId, matieres.id))
      .leftJoin(profiles, eq(cours.enseignantId, profiles.id))
      .orderBy(desc(cours.createdAt)),
    db
      .select({
        id: bibliothequeDocuments.id,
        titre: bibliothequeDocuments.titre,
        description: bibliothequeDocuments.description,
        categorie: bibliothequeDocuments.categorie,
        fichierUrl: bibliothequeDocuments.fichierUrl,
        nombrePages: bibliothequeDocuments.nombrePages,
        statut: bibliothequeDocuments.statut,
        tailleOctets: bibliothequeDocuments.tailleOctets,
        telechargementsCount: bibliothequeDocuments.telechargementsCount,
        createdAt: bibliothequeDocuments.createdAt,
        chapitreTitre: chapitres.titre,
        matiereNom: matieres.nom,
        enseignantNom: profiles.fullName,
      })
      .from(bibliothequeDocuments)
      .leftJoin(matieres, eq(bibliothequeDocuments.matiereId, matieres.id))
      .leftJoin(chapitres, eq(bibliothequeDocuments.chapitreId, chapitres.id))
      .leftJoin(profiles, eq(bibliothequeDocuments.enseignantId, profiles.id))
      .orderBy(desc(bibliothequeDocuments.createdAt)),
    db
      .select({
        id: exercices.id,
        titre: exercices.titre,
        type: exercices.type,
        difficulte: exercices.difficulte,
        statut: exercices.statut,
        createdAt: exercices.createdAt,
        chapitreTitre: chapitres.titre,
        matiereNom: matieres.nom,
        enseignantNom: profiles.fullName,
      })
      .from(exercices)
      .leftJoin(matieres, eq(exercices.matiereId, matieres.id))
      .leftJoin(chapitres, eq(exercices.chapitreId, chapitres.id))
      .leftJoin(profiles, eq(exercices.enseignantId, profiles.id))
      .orderBy(desc(exercices.createdAt)),
  ]);

  const allStatuses = [
    ...coursRows.map((r) => r.statut),
    ...docRows.map((r) => r.statut),
    ...exoRows.map((r) => r.statut),
  ];

  return NextResponse.json({
    stats: {
      totalCours: coursRows.length,
      totalDocuments: docRows.length,
      totalExercices: exoRows.length,
      publies: allStatuses.filter((s) => s === "publie").length,
      brouillons: allStatuses.filter((s) => s === "brouillon").length,
      archives: allStatuses.filter((s) => s === "archive").length,
    },
    cours: coursRows.map((r) => ({
      id: r.id,
      titre: r.titre,
      description: r.description,
      type: r.type,
      video_url: r.type === "video" ? r.mediaUrl : null,
      pdf_url: r.type === "document" ? r.mediaUrl : null,
      thumbnail_url: r.thumbnailUrl,
      statut: r.statut,
      duree_secondes: r.dureeSecondes,
      vues_count: r.vuesCount,
      chapitre_titre: r.chapitreTitre ?? "—",
      matiere_nom: r.matiereNom ?? "Matière",
      enseignant_nom: r.enseignantNom ?? "Équipe pédagogique",
      created_at: r.createdAt.toISOString(),
    })),
    documents: docRows.map((r) => ({
      id: r.id,
      titre: r.titre,
      description: r.description,
      categorie: r.categorie,
      video_url: null,
      pdf_url: r.fichierUrl,
      nombre_pages: r.nombrePages,
      statut: r.statut,
      taille_octets: r.tailleOctets,
      telechargements_count: r.telechargementsCount,
      chapitre_titre: r.chapitreTitre ?? "—",
      matiere_nom: r.matiereNom ?? "Matière",
      enseignant_nom: r.enseignantNom ?? "Équipe pédagogique",
      created_at: r.createdAt.toISOString(),
    })),
    exercices: exoRows.map((r) => ({
      id: r.id,
      titre: r.titre,
      type: r.type,
      difficulte: r.difficulte,
      statut: r.statut,
      chapitre_titre: r.chapitreTitre ?? "—",
      matiere_nom: r.matiereNom ?? "Matière",
      enseignant_nom: r.enseignantNom ?? "Équipe pédagogique",
      created_at: r.createdAt.toISOString(),
    })),
  });
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = updateContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const { kind, id, statut } = parsed.data;
    const now = new Date();

    if (kind === "cours") {
      const [updated] = await db
        .update(cours)
        .set({ statut, updatedAt: now })
        .where(eq(cours.id, id))
        .returning({ id: cours.id });
      if (!updated) {
        return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
      }
    } else if (kind === "document") {
      const [updated] = await db
        .update(bibliothequeDocuments)
        .set({ statut, updatedAt: now })
        .where(eq(bibliothequeDocuments.id, id))
        .returning({ id: bibliothequeDocuments.id });
      if (!updated) {
        return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
      }
    } else {
      const [updated] = await db
        .update(exercices)
        .set({ statut, updatedAt: now })
        .where(eq(exercices.id, id))
        .returning({ id: exercices.id });
      if (!updated) {
        return NextResponse.json({ error: "Exercice introuvable." }, { status: 404 });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/admin/contenus]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour ce contenu." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = deleteContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const { kind, id } = parsed.data;

    if (kind === "cours") {
      const [deleted] = await db
        .delete(cours)
        .where(eq(cours.id, id))
        .returning({ id: cours.id });
      if (!deleted) {
        return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
      }
    } else if (kind === "document") {
      const [deleted] = await db
        .delete(bibliothequeDocuments)
        .where(eq(bibliothequeDocuments.id, id))
        .returning({ id: bibliothequeDocuments.id });
      if (!deleted) {
        return NextResponse.json({ error: "Document introuvable." }, { status: 404 });
      }
    } else {
      const [deleted] = await db
        .delete(exercices)
        .where(eq(exercices.id, id))
        .returning({ id: exercices.id });
      if (!deleted) {
        return NextResponse.json({ error: "Exercice introuvable." }, { status: 404 });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/contenus]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce contenu." },
      { status: 500 }
    );
  }
}
