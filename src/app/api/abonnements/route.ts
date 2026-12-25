import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { getUserPole } from "@/types/user";

export const dynamic = "force-dynamic";

const createAbonnementSchema = z.object({
  plan: z.enum(["mensuel", "annuel"]),
  methode_paiement: z.enum(["wave", "orange_money"]),
});

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createAbonnementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Formule ou méthode invalide." },
        { status: 400 }
      );
    }

    // Prix calculé côté serveur uniquement
    const isReligionPole = getUserPole(profile.preferences) === "religion";
    const planNom = isReligionPole
      ? parsed.data.plan === "annuel"
        ? "Pack Religion Annuel"
        : "Pack Religion Mensuel"
      : parsed.data.plan === "annuel"
      ? "Pack Terminale Annuel"
      : "Pack Terminale Mensuel";
    const montantXof = parsed.data.plan === "annuel" ? 15000 : 1500;
    const paytechRef = `PT-SN-${Date.now().toString().slice(-6)}`;

    const [created] = await db
      .insert(abonnements)
      .values({
        eleveId: profile.id,
        planNom,
        statut: "en_attente",
        montantXof,
        methodePaiement: parsed.data.methode_paiement,
        paytechRef,
      })
      .returning();

    return NextResponse.json(
      {
        abonnement: {
          id: created.id,
          eleve_id: created.eleveId,
          plan_nom: created.planNom,
          statut: created.statut,
          date_debut: created.dateDebut?.toISOString() ?? null,
          date_fin: created.dateFin?.toISOString() ?? null,
          montant_xof: created.montantXof,
          methode_paiement: created.methodePaiement,
          paytech_ref: created.paytechRef,
          validated_by: created.validatedBy,
          validated_at: created.validatedAt?.toISOString() ?? null,
          created_at: created.createdAt.toISOString(),
          updated_at: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/abonnements]", err);
    return NextResponse.json(
      { error: "Impossible d'initier la demande d'abonnement." },
      { status: 500 }
    );
  }
}
