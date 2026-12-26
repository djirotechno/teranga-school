import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { profiles, religionDocuments } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import {
  RELIGION_CATEGORY_VALUES,
  normalizeReligionCategory,
} from "@/lib/constants/religion";
import { notifyReligionContentPublished } from "@/lib/notifications";
import { ensureReligionSchema } from "@/lib/religion-schema";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const createReligionContentSchema = z.object({
  titre: z.string().trim().min(3, "Le titre doit contenir au moins 3 caractères.").max(200),
  type: z.enum(["video", "document"]).default("video"),
  categorie: z.enum(RELIGION_CATEGORY_VALUES).default("lecture"),
  description: z.string().trim().max(3000).optional().default(""),
  fichier_url: z.string().trim().min(1, "Veuillez importer un fichier vidéo ou PDF.").max(500),
  thumbnail_url: z.string().trim().max(500).nullable().optional(),
  taille_octets: z.number().int().min(0).optional().default(0),
  nombre_pages: z.number().int().min(1).max(2000).nullable().optional(),
  duree_secondes: z.number().int().min(0).max(86400).optional().default(0),
  statut: z.enum(["brouillon", "publie", "archive"]).optional().default("publie"),
});

const updateReligionContentSchema = z.object({
  id: z.string().uuid("Identifiant invalide."),
  titre: z.string().trim().min(3).max(200).optional(),
  categorie: z.enum(RELIGION_CATEGORY_VALUES).optional(),
  description: z.string().trim().max(3000).optional(),
  thumbnail_url: z.string().trim().max(500).nullable().optional(),
  statut: z.enum(["brouillon", "publie", "archive"]).optional(),
});

const deleteReligionContentSchema = z.object({
  id: z.string().uuid("Identifiant invalide."),
});

export async function GET() {
  const { errorResponse } = await requireAdminPermission("contenus", "read");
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
      thumbnailUrl: religionDocuments.thumbnailUrl,
      tailleOctets: religionDocuments.tailleOctets,
      nombrePages: religionDocuments.nombrePages,
      dureeSecondes: religionDocuments.dureeSecondes,
      statut: religionDocuments.statut,
      createdAt: religionDocuments.createdAt,
      auteurNom: profiles.fullName,
    })
    .from(religionDocuments)
    .leftJoin(profiles, eq(religionDocuments.auteurId, profiles.id))
    .orderBy(desc(religionDocuments.createdAt));

  return NextResponse.json({
    contenus: rows.map((r) => ({
      id: r.id,
      titre: r.titre,
      type: r.type === "video" ? "video" : "document",
      categorie: normalizeReligionCategory(r.categorie),
      description: r.description,
      fichier_url: r.fichierUrl,
      thumbnail_url: r.thumbnailUrl ?? null,
      taille_octets: r.tailleOctets,
      nombre_pages: r.nombrePages,
      duree_secondes: r.dureeSecondes,
      statut: r.statut,
      auteur_nom: r.auteurNom ?? "Administrateur",
      created_at: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    await ensureReligionSchema();

    const body = await request.json();
    const parsed = createReligionContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [created] = await db
      .insert(religionDocuments)
      .values({
        titre: d.titre,
        type: d.type,
        categorie: d.categorie,
        description: d.description,
        fichierUrl: d.fichier_url,
        thumbnailUrl: d.type === "video" ? d.thumbnail_url ?? null : null,
        tailleOctets: d.taille_octets,
        nombrePages: d.type === "document" ? d.nombre_pages ?? null : null,
        dureeSecondes: d.type === "video" ? d.duree_secondes : 0,
        auteurId: profile.id,
        statut: d.statut,
      })
      .returning({ id: religionDocuments.id });

    if (d.statut === "publie") {
      await notifyReligionContentPublished({
        titre: d.titre,
        type: d.type,
        categorie: d.categorie,
        authorId: profile.id,
        authorName: profile.fullName,
      });
    }

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/religion]", err);
    return NextResponse.json(
      { error: "Impossible d'ajouter le contenu Religion." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    await ensureReligionSchema();

    const body = await request.json();
    const parsed = updateReligionContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof religionDocuments.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (d.titre !== undefined) patch.titre = d.titre;
    if (d.categorie !== undefined) patch.categorie = d.categorie;
    if (d.description !== undefined) patch.description = d.description;
    if (d.thumbnail_url !== undefined) patch.thumbnailUrl = d.thumbnail_url;
    if (d.statut !== undefined) patch.statut = d.statut;

    const [updated] = await db
      .update(religionDocuments)
      .set(patch)
      .where(eq(religionDocuments.id, d.id))
      .returning({ id: religionDocuments.id });

    if (!updated) {
      return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/admin/religion]", err);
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
    await ensureReligionSchema();

    const body = await request.json();
    const parsed = deleteReligionContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Identifiant invalide." },
        { status: 400 }
      );
    }

    const [deleted] = await db
      .delete(religionDocuments)
      .where(eq(religionDocuments.id, parsed.data.id))
      .returning({
        id: religionDocuments.id,
        fichierUrl: religionDocuments.fichierUrl,
        thumbnailUrl: religionDocuments.thumbnailUrl,
      });

    if (!deleted) {
      return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    }

    const fileRef = parseStoredFileUrl(deleted.fichierUrl);
    if (fileRef) {
      await deleteUploadedFile(fileRef.bucket, fileRef.key).catch(() => {});
    }
    if (deleted.thumbnailUrl) {
      const thumbRef = parseStoredFileUrl(deleted.thumbnailUrl);
      if (thumbRef) {
        await deleteUploadedFile(thumbRef.bucket, thumbRef.key).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/admin/religion]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce contenu." },
      { status: 500 }
    );
  }
}
