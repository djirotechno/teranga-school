import { NextResponse } from "next/server";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { profiles, religionCommentaires, religionDocuments } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  RELIGION_CATEGORY_VALUES,
  normalizeReligionCategory,
} from "@/lib/constants/religion";
import { notifyReligionContentPublished } from "@/lib/notifications";
import {
  ensureReligionSchema,
  isTeacherAssignedToReligion,
} from "@/lib/religion-schema";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const createReligionContentSchema = z.object({
  titre: z
    .string()
    .trim()
    .min(3, "Le titre doit contenir au moins 3 caractères.")
    .max(200),
  type: z.enum(["video", "document"]).default("video"),
  categorie: z.enum(RELIGION_CATEGORY_VALUES).default("lecture"),
  description: z.string().trim().max(3000).optional().default(""),
  fichier_url: z
    .string()
    .trim()
    .min(1, "Veuillez importer un fichier vidéo ou PDF.")
    .max(500),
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
  statut: z.enum(["brouillon", "publie", "archive"]).optional(),
  duree_secondes: z.number().int().min(0).max(86400).optional(),
  fichier_url: z.string().trim().min(1).max(500).optional(),
  thumbnail_url: z.string().trim().max(500).nullable().optional(),
  taille_octets: z.number().int().min(0).optional(),
});

const deleteReligionContentSchema = z.object({
  id: z.string().uuid("Identifiant invalide."),
});

async function canAccessReligionManagement(profile: {
  id: string;
  role: string;
}): Promise<boolean> {
  if (profile.role === "admin") return true;
  if (profile.role === "enseignant") {
    return isTeacherAssignedToReligion(profile.id);
  }
  return false;
}

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  await ensureReligionSchema();

  const canManage = await canAccessReligionManagement(profile);
  if (!canManage) {
    return NextResponse.json({ canManageReligion: false, contenus: [] });
  }

  const baseQuery = db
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
      auteurId: religionDocuments.auteurId,
      auteurNom: profiles.fullName,
    })
    .from(religionDocuments)
    .leftJoin(profiles, eq(religionDocuments.auteurId, profiles.id));

  // Tout enseignant affecté à Religion/Arabe (et tout admin) peut voir tous les contenus
  // Religion pour les consulter et répondre aux commentaires. Modifier/Supprimer reste
  // strictement réservé à l'auteur du contenu (ou à un admin).
  const rows = await baseQuery.orderBy(desc(religionDocuments.createdAt));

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
    canManageReligion: true,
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
      auteur_nom: r.auteurNom ?? "Administration",
      can_edit: profile.role === "admin" || r.auteurId === profile.id,
      commentaires_count: commentCountMap.get(r.id) ?? 0,
      created_at: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const canManage = await canAccessReligionManagement(profile);
  if (!canManage) {
    return NextResponse.json(
      { error: "Vous n'êtes pas affecté à la matière Religion." },
      { status: 403 }
    );
  }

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
    console.error("[POST /api/enseignant/religion]", err);
    return NextResponse.json(
      { error: "Impossible de publier ce contenu dans l'espace Religion." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const canManage = await canAccessReligionManagement(profile);
  if (!canManage) {
    return NextResponse.json(
      { error: "Vous n'êtes pas affecté à la matière Religion." },
      { status: 403 }
    );
  }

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
    const [existing] = await db
      .select({
        id: religionDocuments.id,
        auteurId: religionDocuments.auteurId,
        fichierUrl: religionDocuments.fichierUrl,
        thumbnailUrl: religionDocuments.thumbnailUrl,
      })
      .from(religionDocuments)
      .where(eq(religionDocuments.id, d.id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    }

    if (profile.role !== "admin" && existing.auteurId !== profile.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez modifier que vos propres contenus Religion." },
        { status: 403 }
      );
    }

    const patch: Partial<typeof religionDocuments.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (d.titre !== undefined) patch.titre = d.titre;
    if (d.categorie !== undefined) patch.categorie = d.categorie;
    if (d.description !== undefined) patch.description = d.description;
    if (d.statut !== undefined) patch.statut = d.statut;
    if (d.duree_secondes !== undefined) patch.dureeSecondes = d.duree_secondes;
    if (d.fichier_url !== undefined) patch.fichierUrl = d.fichier_url;
    if (d.thumbnail_url !== undefined) patch.thumbnailUrl = d.thumbnail_url;
    if (d.taille_octets !== undefined) patch.tailleOctets = d.taille_octets;

    await db
      .update(religionDocuments)
      .set(patch)
      .where(eq(religionDocuments.id, d.id));

    if (d.fichier_url && d.fichier_url !== existing.fichierUrl) {
      const oldRef = parseStoredFileUrl(existing.fichierUrl);
      if (oldRef) {
        await deleteUploadedFile(oldRef.bucket, oldRef.key).catch(() => {});
      }
    }
    if (
      d.thumbnail_url !== undefined &&
      existing.thumbnailUrl &&
      d.thumbnail_url !== existing.thumbnailUrl
    ) {
      const oldThumbRef = parseStoredFileUrl(existing.thumbnailUrl);
      if (oldThumbRef) {
        await deleteUploadedFile(oldThumbRef.bucket, oldThumbRef.key).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/enseignant/religion]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour ce contenu Religion." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const canManage = await canAccessReligionManagement(profile);
  if (!canManage) {
    return NextResponse.json(
      { error: "Vous n'êtes pas affecté à la matière Religion." },
      { status: 403 }
    );
  }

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

    const [existing] = await db
      .select({
        id: religionDocuments.id,
        auteurId: religionDocuments.auteurId,
        fichierUrl: religionDocuments.fichierUrl,
        thumbnailUrl: religionDocuments.thumbnailUrl,
      })
      .from(religionDocuments)
      .where(eq(religionDocuments.id, parsed.data.id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Contenu introuvable." }, { status: 404 });
    }

    if (profile.role !== "admin" && existing.auteurId !== profile.id) {
      return NextResponse.json(
        { error: "Vous ne pouvez supprimer que vos propres contenus Religion." },
        { status: 403 }
      );
    }

    await db.delete(religionDocuments).where(eq(religionDocuments.id, existing.id));

    const fileRef = parseStoredFileUrl(existing.fichierUrl);
    if (fileRef) {
      await deleteUploadedFile(fileRef.bucket, fileRef.key).catch(() => {});
    }
    if (existing.thumbnailUrl) {
      const thumbRef = parseStoredFileUrl(existing.thumbnailUrl);
      if (thumbRef) {
        await deleteUploadedFile(thumbRef.bucket, thumbRef.key).catch(() => {});
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/enseignant/religion]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer ce contenu Religion." },
      { status: 500 }
    );
  }
}
