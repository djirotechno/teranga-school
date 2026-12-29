import { and, desc, eq, gt, or } from "drizzle-orm";
import { db } from "@/db";
import { abonnements } from "@/db/schema";
import { createNotification } from "@/lib/notifications";
import { PayDunyaProvider } from "./paydunya";
import { NabooPayProvider } from "./naboopay";
import {
  SUBSCRIPTION_PLANS,
  type PaymentProvider,
  type PaymentProviderName,
  type WebhookVerificationResult,
} from "./types";

export * from "./types";
export { PayDunyaProvider, computePayDunyaHash, verifyPayDunyaHash, parseBracketFormData } from "./paydunya";
export { NabooPayProvider, computeNabooPaySignature, verifyNabooPaySignature } from "./naboopay";

const PROVIDERS: Record<PaymentProviderName, PaymentProvider> = {
  paydunya: new PayDunyaProvider(),
  naboopay: new NabooPayProvider(),
};

const PROVIDER_LABELS: Record<PaymentProviderName, string> = {
  naboopay: "NabooPay",
  paydunya: "PayDunya",
};

export function getPaymentProviderLabel(name: PaymentProviderName): string {
  return PROVIDER_LABELS[name] ?? "NabooPay";
}

export function getPaymentProvider(name?: string | null): PaymentProvider | null {
  const key = (name ?? process.env.PAYMENT_PROVIDER ?? "naboopay")
    .trim()
    .toLowerCase() as PaymentProviderName;
  return PROVIDERS[key] ?? null;
}

export function getDefaultPaymentProvider(): PaymentProvider {
  return getPaymentProvider(process.env.PAYMENT_PROVIDER) ?? PROVIDERS.naboopay;
}

function getDurationDaysForPlan(planNom: string, montantXof: number): number {
  const lower = planNom.toLowerCase();
  if (lower.includes("annuel") || montantXof >= SUBSCRIPTION_PLANS.annuel.montantXof) {
    return SUBSCRIPTION_PLANS.annuel.durationDays;
  }
  return SUBSCRIPTION_PLANS.mensuel.durationDays;
}

export interface ActivationOutcome {
  found: boolean;
  alreadyActive?: boolean;
  status?: "activated" | "cancelled" | "amount_mismatch" | "ignored";
  abonnementId?: string;
}

/**
 * Active (ou annule) de manière idempotente un abonnement suite à une notification
 * vérifiée d'un prestataire de paiement.
 */
export async function processVerifiedPayment(
  verification: WebhookVerificationResult
): Promise<ActivationOutcome> {
  const conditions = [];
  if (verification.abonnementId) {
    conditions.push(eq(abonnements.id, verification.abonnementId));
  }
  if (verification.token) {
    conditions.push(eq(abonnements.paytechToken, verification.token));
  }
  if (verification.reference) {
    conditions.push(eq(abonnements.paytechRef, verification.reference));
  }

  if (conditions.length === 0) {
    return { found: false };
  }

  const [abo] = await db
    .select()
    .from(abonnements)
    .where(conditions.length === 1 ? conditions[0] : or(...conditions))
    .limit(1);

  if (!abo) {
    return { found: false };
  }

  if (verification.status === "completed") {
    // Idempotence : si déjà actif, ne rien prolonger une seconde fois
    if (abo.statut === "actif") {
      return {
        found: true,
        alreadyActive: true,
        status: "activated",
        abonnementId: abo.id,
      };
    }

    // Contrôle du montant payé
    if (
      typeof verification.amountXof === "number" &&
      verification.amountXof < abo.montantXof
    ) {
      console.warn(
        `[payments] Montant insuffisant pour abonnement ${abo.id}: reçu ${verification.amountXof}, attendu ${abo.montantXof}`
      );
      return {
        found: true,
        status: "amount_mismatch",
        abonnementId: abo.id,
      };
    }

    const now = new Date();
    const durationDays = getDurationDaysForPlan(abo.planNom, abo.montantXof);

    // Si l'élève a déjà un abonnement actif en cours, prolonger à partir de sa date de fin
    const [currentActive] = await db
      .select({ dateFin: abonnements.dateFin })
      .from(abonnements)
      .where(
        and(
          eq(abonnements.eleveId, abo.eleveId),
          eq(abonnements.statut, "actif"),
          gt(abonnements.dateFin, now)
        )
      )
      .orderBy(desc(abonnements.dateFin))
      .limit(1);

    const startDate =
      currentActive?.dateFin && currentActive.dateFin.getTime() > now.getTime()
        ? currentActive.dateFin
        : now;
    const endDate = new Date(startDate.getTime() + durationDays * 24 * 60 * 60 * 1000);

    await db
      .update(abonnements)
      .set({
        statut: "actif",
        dateDebut: now,
        dateFin: endDate,
        paytechToken: verification.token ?? abo.paytechToken,
        validatedAt: now,
        updatedAt: now,
      })
      .where(eq(abonnements.id, abo.id));

    await createNotification({
      userId: abo.eleveId,
      type: "system",
      title: "Abonnement activé !",
      body: `Votre ${abo.planNom} est actif jusqu'au ${endDate.toLocaleDateString("fr-SN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })}.`,
      linkUrl: "/compte?tab=abonnement",
    });

    return {
      found: true,
      alreadyActive: false,
      status: "activated",
      abonnementId: abo.id,
    };
  }

  if (
    (verification.status === "failed" || verification.status === "cancelled") &&
    abo.statut === "en_attente"
  ) {
    await db
      .update(abonnements)
      .set({
        statut: "expire",
        updatedAt: new Date(),
      })
      .where(eq(abonnements.id, abo.id));

    return {
      found: true,
      status: "cancelled",
      abonnementId: abo.id,
    };
  }

  return {
    found: true,
    status: "ignored",
    abonnementId: abo.id,
  };
}
