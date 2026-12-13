import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { chapitres, cours, matieres, progressionCours } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { canAccessCours } from "@/lib/subscription-access";

export const dynamic = "force-dynamic";

const upsertProgressionSchema = z.object({
  cours_id: z.string().uuid("Cours invalide."),
  pourcentage: z.number().int().min(0).max(100),
  derniere_position_secondes: z.number().int().min(0).optional().default(0),
  temps_passe_secondes: z.number().int().min(0).optional().default(0),
});

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rows = await db
    .select({
      cours_id: progressionCours.coursId,
      pourcentage: progressionCours.pourcentage,
      derniere_position_secondes: progressionCours.dernierePositionSecondes,
      temps_passe_secondes: progressionCours.tempsPasseSecondes,
      last_accessed_at: progressionCours.lastAccessedAt,
      cours_titre: cours.titre,
      thumbnail_url: cours.thumbnailUrl,
      duree_secondes: cours.dureeSecondes,
      chapitre_slug: chapitres.slug,
      matiere_nom: matieres.nom,
      matiere_slug: matieres.slug,
    })
    .from(progressionCours)
    .innerJoin(cours, eq(progressionCours.coursId, cours.id))
    .innerJoin(chapitres, eq(cours.chapitreId, chapitres.id))
    .innerJoin(matieres, eq(chapitres.matiereId, matieres.id))
    .where(eq(progressionCours.eleveId, profile.id))
    .orderBy(desc(progressionCours.lastAccessedAt));

  return NextResponse.json({
    progressions: rows.map((r) => ({
      ...r,
      last_accessed_at: r.last_accessed_at.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = upsertProgressionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const access = await canAccessCours(profile.id, profile.role, d.cours_id);
    if (!access.allowed) {
      return NextResponse.json(
        {
          error: "Abonnement requis pour accéder à ce cours.",
          code: "SUBSCRIPTION_REQUIRED",
        },
        { status: 403 }
      );
    }

    const now = new Date();
    await db
      .insert(progressionCours)
      .values({
        eleveId: profile.id,
        coursId: d.cours_id,
        pourcentage: d.pourcentage,
        dernierePositionSecondes: d.derniere_position_secondes,
        tempsPasseSecondes: d.temps_passe_secondes,
        lastAccessedAt: now,
      })
      .onConflictDoUpdate({
        target: [progressionCours.eleveId, progressionCours.coursId],
        set: {
          pourcentage: d.pourcentage,
          dernierePositionSecondes: d.derniere_position_secondes,
          tempsPasseSecondes: d.temps_passe_secondes,
          lastAccessedAt: now,
        },
      });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/progression]", err);
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement de la progression." },
      { status: 500 }
    );
  }
}
