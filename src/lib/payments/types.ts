export type PaymentProviderName = "paydunya" | "naboopay";

export type SubscriptionPlanKey = "mensuel" | "annuel";

export type PaymentMethodKey = "wave" | "orange_money";

export interface SubscriptionPlanSpec {
  key: SubscriptionPlanKey;
  planNom: string;
  montantXof: number;
  durationDays: number;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanKey, SubscriptionPlanSpec> = {
  mensuel: {
    key: "mensuel",
    planNom: "Pack Terminale Mensuel",
    montantXof: 1500,
    durationDays: 30,
  },
  annuel: {
    key: "annuel",
    planNom: "Pack Terminale Annuel",
    montantXof: 15000,
    durationDays: 365,
  },
};

export interface CheckoutRequest {
  reference: string;
  abonnementId: string;
  planKey: SubscriptionPlanKey;
  planNom: string;
  montantXof: number;
  methodePaiement: PaymentMethodKey;
  customer: {
    id: string;
    fullName: string;
    email?: string | null;
    phone?: string | null;
  };
  returnUrl: string;
  cancelUrl: string;
  callbackUrl: string;
}

export interface CheckoutResult {
  provider: PaymentProviderName;
  reference: string;
  token: string;
  checkoutUrl: string;
  rawStatus?: string;
}

export type NormalizedPaymentStatus = "completed" | "failed" | "cancelled" | "pending";

export interface WebhookVerificationResult {
  valid: boolean;
  reason?: string;
  status: NormalizedPaymentStatus;
  provider: PaymentProviderName;
  token?: string | null;
  reference?: string | null;
  abonnementId?: string | null;
  amountXof?: number | null;
  providerTransactionId?: string | null;
}

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  isConfigured(): boolean;
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  parseAndVerifyWebhook(request: Request): Promise<WebhookVerificationResult>;
  confirmTransaction?(token: string): Promise<WebhookVerificationResult>;
}
