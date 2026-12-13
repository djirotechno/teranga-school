import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  getDefaultPaymentProvider,
  processVerifiedPayment,
} from "@/lib/payments";

export const dynamic = "force-dynamic";

const verifySchema = z.object({
  ref: z.string().trim().max(120).optional(),
  token: z.string().trim().max(200).optional(),
});

function serializeAbonnement(row: typeof abonnements.$inferSelect) {
  return {
    id: row.id,
    eleve_id: row.eleveId,
    plan_nom: row.planNom,
    statut: row.statut,
    date_debut: row.dateDebut?.toISOString() ?? null,
    date_fin: row.dateFin?.toISOString() ?? null,
    montant_xof: row.montantXof,
    methode_paiement: row.methodePaiement,
    paytech_ref: row.paytechRef,
    paytech_token: row.paytechToken,
    validated_by: row.validatedBy,
    validated_at: row.validatedAt?.toISOString() ?? null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

/**
 * POST /api/abonnements/verify
 * Vérifie activement le statut d'un paiement auprès de PayDunya et active
 * automatiquement l'abonnement dès que le paiement est confirmé (complément
 * immédiat au webhook IPN, sans aucune intervention administrateur).
 */
export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
    }

    const { ref, token } = parsed.data;

    let abo: typeof abonnements.$inferSelect | undefined;

    if (ref) {
      const [row] = await db
        .select()
        .from(abonnements)
        .where(
          and(
            eq(abonnements.eleveId, profile.id),
            eq(abonnements.paytechRef, ref)
          )
        )
        .limit(1);
      abo = row;
    } else if (token) {
      const [row] = await db
        .select()
        .from(abonnements)
        .where(
          and(
            eq(abonnements.eleveId, profile.id),
            eq(abonnements.paytechToken, token)
          )
        )
        .limit(1);
      abo = row;
    } else {
      const [row] = await db
        .select()
        .from(abonnements)
        .where(
          and(
            eq(abonnements.eleveId, profile.id),
            eq(abonnements.statut, "en_attente"),
            isNotNull(abonnements.paytechToken)
          )
        )
        .orderBy(desc(abonnements.createdAt))
        .limit(1);
      abo = row;
    }

    if (!abo) {
      return NextResponse.json(
        { activated: false, status: "not_found", abonnement: null },
        { status: 200 }
      );
    }

    // Déjà activé (ex. par le webhook IPN quelques millisecondes plus tôt)
    if (abo.statut === "actif") {
      return NextResponse.json({
        activated: true,
        status: "activated",
        abonnement: serializeAbonnement(abo),
      });
    }

    const provider = getDefaultPaymentProvider();
    const lookupToken = token || abo.paytechToken;

    if (!provider.isConfigured() || !provider.confirmTransaction || !lookupToken) {
      return NextResponse.json({
        activated: false,
        status: "pending",
        abonnement: serializeAbonnement(abo),
      });
    }

    const verification = await provider.confirmTransaction(lookupToken);
    if (!verification.valid) {
      return NextResponse.json({
        activated: false,
        status: "pending",
        message: verification.reason,
        abonnement: serializeAbonnement(abo),
      });
    }

    const outcome = await processVerifiedPayment({
      ...verification,
      abonnementId: verification.abonnementId ?? abo.id,
      reference: verification.reference ?? abo.paytechRef,
      token: verification.token ?? lookupToken,
    });

    const [fresh] = await db
      .select()
      .from(abonnements)
      .where(eq(abonnements.id, abo.id))
      .limit(1);

    return NextResponse.json({
      activated: outcome.status === "activated",
      status: outcome.status ?? verification.status,
      abonnement: fresh ? serializeAbonnement(fresh) : serializeAbonnement(abo),
    });
  } catch (err) {
    console.error("[POST /api/abonnements/verify]", err);
    return NextResponse.json(
      { error: "Impossible de vérifier le paiement pour le moment." },
      { status: 500 }
    );
  }
}
