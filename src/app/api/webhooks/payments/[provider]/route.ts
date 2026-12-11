import { NextResponse } from "next/server";
import { getPaymentProvider, processVerifiedPayment } from "@/lib/payments";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider: providerParam } = await context.params;
  const provider = getPaymentProvider(providerParam);

  if (!provider) {
    return NextResponse.json(
      { error: `Prestataire de paiement inconnu : ${providerParam}` },
      { status: 404 }
    );
  }

  if (!provider.isConfigured()) {
    return NextResponse.json(
      { error: `Prestataire ${provider.name} non configuré.` },
      { status: 503 }
    );
  }

  try {
    const verification = await provider.parseAndVerifyWebhook(request);
    if (!verification.valid) {
      return NextResponse.json(
        { error: verification.reason ?? "Signature webhook invalide." },
        { status: 401 }
      );
    }

    const outcome = await processVerifiedPayment(verification);
    if (!outcome.found) {
      return NextResponse.json(
        { error: "Abonnement correspondant introuvable." },
        { status: 404 }
      );
    }

    if (outcome.status === "amount_mismatch") {
      return NextResponse.json(
        { error: "Le montant payé ne correspond pas à la formule choisie." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      ok: true,
      provider: provider.name,
      status: outcome.status,
      already_active: outcome.alreadyActive ?? false,
      abonnement_id: outcome.abonnementId,
    });
  } catch (err) {
    console.error(`[POST /api/webhooks/payments/${providerParam}]`, err);
    return NextResponse.json(
      { error: "Erreur interne lors du traitement du webhook." },
      { status: 500 }
    );
  }
}
