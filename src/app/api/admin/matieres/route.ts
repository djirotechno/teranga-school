import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chapitres, matiereNotifications, matieres, profiles, sousChapitres } from "@/db/schema";
import { requireAdminPermission } from "@/lib/auth-guard";
import { createNotifications } from "@/lib/notifications";
import { ensureSplitMatieres } from "@/lib/matieres-split";
import { ensureReligionMatiere } from "@/lib/religion-schema";
import { ensureSousChapitresSchema } from "@/lib/sous-chapitres-schema";

export const dynamic = "force-dynamic";

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Couleur hexadécimale invalide (ex. #FBECE2).");

const createMatiereSchema = z.object({
  nom: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).default(""),
  niveau_cible: z.string().trim().min(2).max(80).default("Terminale L & S"),
  couleur_bg: hexColorSchema.default("#FBECE2"),
  couleur_text: hexColorSchema.default("#C85A2B"),
  couleur_border: hexColorSchema.default("#F4DACB"),
  statut: z.enum(["disponible", "bientot_disponible"]).default("disponible"),
  ordre: z.coerce.number().int().min(0).max(999).default(0),
});

const updateMatiereSchema = z.object({
  id: z.string().uuid("Identifiant de matière invalide."),
  nom: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  niveau_cible: z.string().trim().min(2).max(80).optional(),
  couleur_bg: hexColorSchema.optional(),
  couleur_text: hexColorSchema.optional(),
  couleur_border: hexColorSchema.optional(),
  statut: z.enum(["disponible", "bientot_disponible"]).optional(),
  ordre: z.coerce.number().int().min(0).max(999).optional(),
});

const deleteMatiereSchema = z.object({
  id: z.string().uuid("Identifiant de matière invalide."),
});

export async function GET() {
  const { errorResponse } = await requireAdminPermission("contenus", "read");
  if (errorResponse) return errorResponse;

  await Promise.all([
    ensureSousChapitresSchema(),
    ensureReligionMatiere(),
    ensureSplitMatieres(),
  ]);

  const [matRows, chapRows, sousChapRows] = await Promise.all([
    db.select().from(matieres).orderBy(asc(matieres.ordre), asc(matieres.nom)),
    db.select().from(chapitres).orderBy(asc(chapitres.ordre), asc(chapitres.titre)),
    db.select().from(sousChapitres).orderBy(asc(sousChapitres.ordre), asc(sousChapitres.titre)),
  ]);

  const sousChapsByChapitre = new Map<
    string,
    Array<{
      id: string;
      chapitre_id: string;
      numero: string;
      titre: string;
      slug: string;
      objectif: string;
      ordre: number;
    }>
  >();

  for (const sc of sousChapRows) {
    const list = sousChapsByChapitre.get(sc.chapitreId) ?? [];
    list.push({
      id: sc.id,
      chapitre_id: sc.chapitreId,
      numero: sc.numero,
      titre: sc.titre,
      slug: sc.slug,
      objectif: sc.objectif,
      ordre: sc.ordre,
    });
    sousChapsByChapitre.set(sc.chapitreId, list);
  }

  const chapsByMatiere = new Map<
    string,
    Array<{
      id: string;
      matiere_id: string;
      numero: string;
      titre: string;
      slug: string;
      objectif: string;
      niveau: string;
      serie: string | null;
      ordre: number;
      sous_chapitres: Array<{
        id: string;
        chapitre_id: string;
        numero: string;
        titre: string;
        slug: string;
        objectif: string;
        ordre: number;
      }>;
    }>
  >();

  for (const c of chapRows) {
    const list = chapsByMatiere.get(c.matiereId) ?? [];
    list.push({
      id: c.id,
      matiere_id: c.matiereId,
      numero: c.numero,
      titre: c.titre,
      slug: c.slug,
      objectif: c.objectif,
      niveau: c.niveau,
      serie: c.serie,
      ordre: c.ordre,
      sous_chapitres: sousChapsByChapitre.get(c.id) ?? [],
    });
    chapsByMatiere.set(c.matiereId, list);
  }

  return NextResponse.json({
    matieres: matRows.map((m) => ({
      id: m.id,
      nom: m.nom,
      slug: m.slug,
      description: m.description,
      niveau_cible: m.niveauCible,
      couleur_bg: m.couleurBg,
      couleur_text: m.couleurText,
      couleur_border: m.couleurBorder,
      statut: m.statut,
      ordre: m.ordre,
      chapitres: chapsByMatiere.get(m.id) ?? [],
    })),
  });
}

export async function POST(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createMatiereSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const slug = slugify(d.slug && d.slug.length > 0 ? d.slug : d.nom);
    if (!slug) {
      return NextResponse.json(
        { error: "Impossible de générer un slug valide à partir du nom." },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ id: matieres.id })
      .from(matieres)
      .where(eq(matieres.slug, slug))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: `Une matière avec le slug « ${slug} » existe déjà.` },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(matieres)
      .values({
        nom: d.nom,
        slug,
        description: d.description,
        niveauCible: d.niveau_cible,
        couleurBg: d.couleur_bg,
        couleurText: d.couleur_text,
        couleurBorder: d.couleur_border,
        statut: d.statut,
        ordre: d.ordre,
      })
      .returning();

    if (created.statut === "disponible") {
      const activeStudents = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(eq(profiles.role, "eleve"), eq(profiles.statut, "actif")));

      await createNotifications(
        activeStudents.map((s) => ({
          userId: s.id,
          type: "nouvelle_matiere",
          title: `Nouvelle matière disponible : ${created.nom}`,
          body: `Découvre les chapitres et cours de ${created.nom} dès maintenant.`,
          linkUrl: `/matieres/${created.slug}`,
        }))
      );
    }

    return NextResponse.json({ matiere: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/admin/matieres]", err);
    return NextResponse.json(
      { error: "Impossible de créer la matière." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = updateMatiereSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [before] = await db
      .select({ statut: matieres.statut })
      .from(matieres)
      .where(eq(matieres.id, d.id))
      .limit(1);

    const updates: Partial<typeof matieres.$inferInsert> = {};
    if (d.nom !== undefined) updates.nom = d.nom;
    if (d.description !== undefined) updates.description = d.description;
    if (d.niveau_cible !== undefined) updates.niveauCible = d.niveau_cible;
    if (d.couleur_bg !== undefined) updates.couleurBg = d.couleur_bg;
    if (d.couleur_text !== undefined) updates.couleurText = d.couleur_text;
    if (d.couleur_border !== undefined) updates.couleurBorder = d.couleur_border;
    if (d.statut !== undefined) updates.statut = d.statut;
    if (d.ordre !== undefined) updates.ordre = d.ordre;

    const [updated] = await db
      .update(matieres)
      .set(updates)
      .where(eq(matieres.id, d.id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Matière introuvable." }, { status: 404 });
    }

    if (before && before.statut !== "disponible" && updated.statut === "disponible") {
      const subscribers = await db
        .select({ eleveId: matiereNotifications.eleveId })
        .from(matiereNotifications)
        .where(eq(matiereNotifications.matiereId, updated.id));

      const recipientIds =
        subscribers.length > 0
          ? subscribers.map((s) => s.eleveId)
          : (
              await db
                .select({ id: profiles.id })
                .from(profiles)
                .where(and(eq(profiles.role, "eleve"), eq(profiles.statut, "actif")))
            ).map((s) => s.id);

      await createNotifications(
        recipientIds.map((uid) => ({
          userId: uid,
          type: "nouvelle_matiere",
          title: `${updated.nom} est maintenant disponible !`,
          body: `Les cours de ${updated.nom} sont ouverts dans ton catalogue.`,
          linkUrl: `/matieres/${updated.slug}`,
        }))
      );

      if (subscribers.length > 0) {
        await db
          .update(matiereNotifications)
          .set({ notifiedAt: new Date() })
          .where(eq(matiereNotifications.matiereId, updated.id));
      }
    }

    return NextResponse.json({ matiere: updated });
  } catch (err) {
    console.error("[PATCH /api/admin/matieres]", err);
    return NextResponse.json(
      { error: "Impossible de mettre à jour la matière." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const { errorResponse } = await requireAdminPermission("contenus", "write");
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = deleteMatiereSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Identifiant invalide." },
        { status: 400 }
      );
    }

    await db.delete(matieres).where(eq(matieres.id, parsed.data.id));
    return NextResponse.json({ ok: true });
  } catch (err) {
    const pgCode = (err as { code?: string; cause?: { code?: string } })?.code ??
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23503") {
      return NextResponse.json(
        {
          error:
            "Impossible de supprimer cette matière car des documents ou exercices y sont encore rattachés.",
        },
        { status: 409 }
      );
    }
    console.error("[DELETE /api/admin/matieres]", err);
    return NextResponse.json(
      { error: "Impossible de supprimer la matière." },
      { status: 500 }
    );
  }
}
