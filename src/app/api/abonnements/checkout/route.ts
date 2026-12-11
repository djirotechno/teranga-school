import crypto from "crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  SUBSCRIPTION_PLANS,
  getPaymentProvider,
  type PaymentProviderName,
} from "@/lib/payments";

export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  plan: z.enum(["mensuel", "annuel"]),
  methode_paiement: z.enum(["wave", "orange_money"]),
  provider: z.enum(["paydunya"]).optional(),
});

function resolveAppOrigin(request: Request): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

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

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Formule ou méthode de paiement invalide." },
        { status: 400 }
      );
    }

    const planSpec = SUBSCRIPTION_PLANS[parsed.data.plan];
    const provider = getPaymentProvider(parsed.data.provider as PaymentProviderName | undefined);
    if (!provider) {
      return NextResponse.json(
        { error: "Prestataire de paiement non pris en charge." },
        { status: 400 }
      );
    }

    const reference = `PD-SN-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;

    const [created] = await db
      .insert(abonnements)
      .values({
        eleveId: profile.id,
        planNom: planSpec.planNom,
        statut: "en_attente",
        montantXof: planSpec.montantXof,
        methodePaiement: parsed.data.methode_paiement,
        paytechRef: reference,
      })
      .returning();

    // Si les clés PayDunya ne sont pas encore configurées (ex. dev local), fallback propre vers validation manuelle
    if (!provider.isConfigured()) {
      return NextResponse.json(
        {
          mode: "manual",
          provider: provider.name,
          checkout_url: null,
          token: null,
          message:
            "Paiement en ligne non configuré sur cet environnement. Votre demande a été enregistrée pour validation manuelle.",
          abonnement: serializeAbonnement(created),
        },
        { status: 201 }
      );
    }

    const appOrigin = resolveAppOrigin(request);
    const returnUrl = `${appOrigin}/compte?tab=abonnement&payment=success&ref=${encodeURIComponent(reference)}`;
    const cancelUrl = `${appOrigin}/compte?tab=abonnement&payment=cancel&ref=${encodeURIComponent(reference)}`;
    const callbackUrl = `${appOrigin}/api/webhooks/payments/${provider.name}`;

    try {
      const checkout = await provider.createCheckout({
        reference,
        abonnementId: created.id,
        planKey: planSpec.key,
        planNom: planSpec.planNom,
        montantXof: planSpec.montantXof,
        methodePaiement: parsed.data.methode_paiement,
        customer: {
          id: profile.id,
          fullName: profile.fullName,
          email: profile.email,
          phone: profile.phone,
        },
        returnUrl,
        cancelUrl,
        callbackUrl,
      });

      const [updated] = await db
        .update(abonnements)
        .set({
          paytechToken: checkout.token,
          updatedAt: new Date(),
        })
        .where(eq(abonnements.id, created.id))
        .returning();

      return NextResponse.json(
        {
          mode: "redirect",
          provider: checkout.provider,
          checkout_url: checkout.checkoutUrl,
          token: checkout.token,
          abonnement: serializeAbonnement(updated ?? created),
        },
        { status: 201 }
      );
    } catch (providerErr) {
      // Marquer la tentative avortée pour ne pas laisser de ligne orpheline ambiguë
      await db
        .update(abonnements)
        .set({ statut: "expire", updatedAt: new Date() })
        .where(eq(abonnements.id, created.id))
        .catch(() => {});

      console.error("[POST /api/abonnements/checkout] provider error:", providerErr);
      return NextResponse.json(
        {
          error:
            providerErr instanceof Error
              ? providerErr.message
              : "Impossible d'initier le paiement PayDunya.",
        },
        { status: 502 }
      );
    }
  } catch (err) {
    console.error("[POST /api/abonnements/checkout]", err);
    return NextResponse.json(
      { error: "Impossible d'initier le paiement pour le moment." },
      { status: 500 }
    );
  }
}
