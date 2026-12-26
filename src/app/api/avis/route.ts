import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { avisUtilisateurs } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { AVIS_CATEGORIES, ensureAvisSchema } from "@/lib/avis-schema";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

const createAvisSchema = z.object({
  note: z
    .number()
    .int("La note doit être un nombre entier.")
    .min(1, "Veuillez choisir une note entre 1 et 5 étoiles.")
    .max(5, "Veuillez choisir une note entre 1 et 5 étoiles."),
  categorie: z.enum(AVIS_CATEGORIES).optional().default("cours"),
  commentaire: z
    .string()
    .trim()
    .min(5, "Ton avis doit contenir au moins 5 caractères.")
    .max(1500, "Ton avis ne peut pas dépasser 1 500 caractères."),
});

export async function GET() {
  const { profile, errorResponse } = await requireApiAuth(["eleve"]);
  if (errorResponse) return errorResponse;

  try {
    const ready = await ensureAvisSchema();
    if (!ready) {
      return NextResponse.json({ avis: [] });
    }

    const rows = await db
      .select()
      .from(avisUtilisateurs)
      .where(eq(avisUtilisateurs.eleveId, profile.id))
      .orderBy(desc(avisUtilisateurs.createdAt))
      .limit(10);

    return NextResponse.json({
      avis: rows.map((r) => ({
        id: r.id,
        note: r.note,
        categorie: r.categorie,
        commentaire: r.commentaire,
        created_at: r.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("[GET /api/avis]", err);
    return NextResponse.json(
      { error: "Impossible de charger tes avis." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth(["eleve"]);
  if (errorResponse) return errorResponse;

  try {
    const ready = await ensureAvisSchema();
    if (!ready) {
      return NextResponse.json(
        { error: "Le système d'avis est temporairement indisponible." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = createAvisSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Données d'avis invalides.",
        },
        { status: 400 }
      );
    }

    // Anti-spam léger : éviter les doubles envois dans la même minute
    const [latest] = await db
      .select({ createdAt: avisUtilisateurs.createdAt })
      .from(avisUtilisateurs)
      .where(eq(avisUtilisateurs.eleveId, profile.id))
      .orderBy(desc(avisUtilisateurs.createdAt))
      .limit(1);

    if (latest && Date.now() - latest.createdAt.getTime() < 60_000) {
      return NextResponse.json(
        {
          error:
            "Tu viens tout juste d'envoyer un avis. Merci d'attendre une minute avant d'en envoyer un autre.",
        },
        { status: 429 }
      );
    }

    const pole = getUserPole(profile.preferences);

    const [created] = await db
      .insert(avisUtilisateurs)
      .values({
        eleveId: profile.id,
        note: parsed.data.note,
        categorie: parsed.data.categorie,
        commentaire: parsed.data.commentaire,
        pole,
        statut: "nouveau",
      })
      .returning();

    return NextResponse.json(
      {
        avis: {
          id: created.id,
          note: created.note,
          categorie: created.categorie,
          commentaire: created.commentaire,
          created_at: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/avis]", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer ton avis pour le moment." },
      { status: 500 }
    );
  }
}
