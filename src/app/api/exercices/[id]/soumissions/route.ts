import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { exercices, soumissionsExercices } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { createNotification } from "@/lib/notifications";

export const dynamic = "force-dynamic";

const submitExerciceSchema = z
  .object({
    fichier_rendu_url: z.string().trim().max(500).nullable().optional(),
    commentaire_eleve: z.string().trim().max(4000).nullable().optional(),
  })
  .refine(
    (data) => Boolean(data.fichier_rendu_url || data.commentaire_eleve?.trim()),
    { message: "Veuillez joindre un fichier ou rédiger une réponse." }
  );

const gradeSoumissionSchema = z.object({
  note: z.number().min(0, "La note minimale est 0.").max(20, "La note maximale est 20."),
  feedback_texte: z.string().trim().min(1, "Veuillez saisir un retour pédagogique.").max(4000),
});

/**
 * POST /api/exercices/[id]/soumissions
 * Dépôt d'une copie par l'élève (id = exercice_id).
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["eleve", "admin"]);
  if (errorResponse) return errorResponse;

  const { id: exerciceId } = await context.params;
  if (!z.string().uuid().safeParse(exerciceId).success) {
    return NextResponse.json({ error: "Identifiant d'exercice invalide." }, { status: 400 });
  }

  const [exo] = await db
    .select({ id: exercices.id })
    .from(exercices)
    .where(eq(exercices.id, exerciceId))
    .limit(1);

  if (!exo) {
    return NextResponse.json({ error: "Exercice introuvable." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = submitExerciceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données invalides." },
        { status: 400 }
      );
    }

    const now = new Date();
    const [saved] = await db
      .insert(soumissionsExercices)
      .values({
        exerciceId,
        eleveId: profile.id,
        fichierRenduUrl: parsed.data.fichier_rendu_url ?? null,
        commentaireEleve: parsed.data.commentaire_eleve?.trim() || null,
        statut: "envoye",
        soumisAt: now,
      })
      .onConflictDoUpdate({
        target: [soumissionsExercices.exerciceId, soumissionsExercices.eleveId],
        set: {
          fichierRenduUrl: parsed.data.fichier_rendu_url ?? null,
          commentaireEleve: parsed.data.commentaire_eleve?.trim() || null,
          statut: "envoye",
          soumisAt: now,
        },
      })
      .returning();

    return NextResponse.json({ id: saved.id }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/exercices/[id]/soumissions]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre copie." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/exercices/[id]/soumissions
 * Correction et notation par l'enseignant ou l'admin (id = soumission_id).
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { profile, errorResponse } = await requireApiAuth(["enseignant", "admin"]);
  if (errorResponse) return errorResponse;

  const { id: soumissionId } = await context.params;
  if (!z.string().uuid().safeParse(soumissionId).success) {
    return NextResponse.json({ error: "Identifiant de soumission invalide." }, { status: 400 });
  }

  const [existing] = await db
    .select({
      id: soumissionsExercices.id,
      eleveId: soumissionsExercices.eleveId,
      exerciceTitre: exercices.titre,
    })
    .from(soumissionsExercices)
    .leftJoin(exercices, eq(soumissionsExercices.exerciceId, exercices.id))
    .where(eq(soumissionsExercices.id, soumissionId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Soumission introuvable." }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = gradeSoumissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Données de correction invalides." },
        { status: 400 }
      );
    }

    await db
      .update(soumissionsExercices)
      .set({
        statut: "corrige",
        note: parsed.data.note.toFixed(2),
        feedbackTexte: parsed.data.feedback_texte,
        corrigePar: profile.id,
        corrigeAt: new Date(),
      })
      .where(eq(soumissionsExercices.id, soumissionId));

    await createNotification({
      userId: existing.eleveId,
      type: "exercice_corrige",
      title: `Exercice corrigé : ${parsed.data.note}/20`,
      body: existing.exerciceTitre
        ? `${existing.exerciceTitre} — corrigé par ${profile.fullName}`
        : `Corrigé par ${profile.fullName}`,
      linkUrl: "/mon-suivi/exercices",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/exercices/[id]/soumissions]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer la correction." },
      { status: 500 }
    );
  }
}
