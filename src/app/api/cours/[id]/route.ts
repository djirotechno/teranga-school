import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { cours, sousChapitres } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { ensureCoursPublishedAtColumn } from "@/lib/cours-visibility";
import { notifyCoursePublished } from "@/lib/notifications";
import { ensureSousChapitresSchema } from "@/lib/sous-chapitres-schema";
import { deleteUploadedFile, parseStoredFileUrl } from "@/lib/storage";

export const dynamic = "force-dynamic";

const updateCoursSchema = z.object({
  titre: z.string().trim().min(3, "Le titre est trop court.").max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  sous_chapitre_id: z.string().uuid("Sous-chapitre invalide.").nullable().optional(),
  media_url: z.string().trim().max(500).nullable().optional(),
  duree_secondes: z.number().int().min(0).max(86400).optional(),
  statut: z.enum(["brouillon", "publie", "archive"]).optional(),
  published_at: z.string().trim().nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  const [existing] = await db
    .select({
      id: cours.id,
      chapitreId: cours.chapitreId,
      titre: cours.titre,
      type: cours.type,
      statut: cours.statut,
      enseignantId: cours.enseignantId,
      mediaUrl: cours.mediaUrl,
    })
    .from(cours)
    .where(eq(cours.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
  }

  if (profile.role !== "admin" && existing.enseignantId !== profile.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez modifier que vos propres cours." },
      { status: 403 }
    );
  }

  try {
    await Promise.all([ensureCoursPublishedAtColumn(), ensureSousChapitresSchema()]);

    const body = await request.json();
    const parsed = updateCoursSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const patch: Partial<typeof cours.$inferInsert> = {};
    if (d.titre !== undefined) patch.titre = d.titre;
    if (d.description !== undefined) patch.description = d.description;
    if (d.sous_chapitre_id !== undefined) {
      if (!d.sous_chapitre_id) {
        patch.sousChapitreId = null;
      } else {
        const [scRow] = await db
          .select({ id: sousChapitres.id })
          .from(sousChapitres)
          .where(
            and(
              eq(sousChapitres.id, d.sous_chapitre_id),
              eq(sousChapitres.chapitreId, existing.chapitreId)
            )
          )
          .limit(1);
        if (!scRow) {
          return NextResponse.json(
            { error: "Le sous-chapitre sélectionné n'appartient pas à ce chapitre." },
            { status: 400 }
          );
        }
        patch.sousChapitreId = scRow.id;
      }
    }
    if (d.media_url !== undefined) patch.mediaUrl = d.media_url;
    if (d.duree_secondes !== undefined) patch.dureeSecondes = d.duree_secondes;
    if (d.statut !== undefined) patch.statut = d.statut;
    if (d.published_at !== undefined) {
      if (!d.published_at) {
        patch.publishedAt = null;
      } else {
        const candidate = new Date(d.published_at);
        if (Number.isNaN(candidate.getTime())) {
          return NextResponse.json(
            { error: "Date de publication programmée invalide." },
            { status: 400 }
          );
        }
        patch.publishedAt = candidate;
      }
    }
    if (d.statut && d.statut !== "publie") {
      patch.publishedAt = null;
    }

    await db.update(cours).set(patch).where(eq(cours.id, id));

    const becamePublishedNow =
      existing.statut !== "publie" &&
      d.statut === "publie" &&
      (!patch.publishedAt || patch.publishedAt.getTime() <= Date.now());
    if (becamePublishedNow) {
      await notifyCoursePublished({
        coursId: existing.id,
        titre: d.titre ?? existing.titre,
        type: existing.type,
        chapitreId: existing.chapitreId,
        authorId: profile.id,
        authorName: profile.fullName,
      });
    }

    // Si le média a été remplacé ou retiré, supprimer l'ancien fichier du stockage
    if (d.media_url !== undefined && existing.mediaUrl && existing.mediaUrl !== d.media_url) {
      const oldRef = parseStoredFileUrl(existing.mediaUrl);
      if (oldRef) {
        await deleteUploadedFile(oldRef.bucket, oldRef.key).catch((err) => {
          console.warn("[PATCH /api/cours/[id]] Suppression ancien média ignorée:", err);
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/cours/[id]]", err);
    return NextResponse.json(
      { error: "Erreur lors de la mise à jour du cours." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Identifiant de cours invalide." }, { status: 400 });
  }

  const [existing] = await db
    .select({
      id: cours.id,
      chapitreId: cours.chapitreId,
      titre: cours.titre,
      type: cours.type,
      statut: cours.statut,
      enseignantId: cours.enseignantId,
      mediaUrl: cours.mediaUrl,
    })
    .from(cours)
    .where(eq(cours.id, id))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Cours introuvable." }, { status: 404 });
  }

  if (profile.role !== "admin" && existing.enseignantId !== profile.id) {
    return NextResponse.json(
      { error: "Vous ne pouvez supprimer que vos propres cours." },
      { status: 403 }
    );
  }

  await db.delete(cours).where(eq(cours.id, id));

  if (existing.mediaUrl) {
    const fileRef = parseStoredFileUrl(existing.mediaUrl);
    if (fileRef) {
      await deleteUploadedFile(fileRef.bucket, fileRef.key).catch((err) => {
        console.warn("[DELETE /api/cours/[id]] Suppression média ignorée:", err);
      });
    }
  }

  return NextResponse.json({ ok: true });
}
