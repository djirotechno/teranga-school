import crypto from "crypto";
import type {
  CheckoutRequest,
  CheckoutResult,
  NormalizedPaymentStatus,
  PaymentProvider,
  WebhookVerificationResult,
} from "./types";

interface NabooPayConfig {
  apiKey: string;
  webhookSecret: string;
  baseUrl: string;
}

function getNabooPayConfig(): NabooPayConfig {
  const baseUrlRaw = (
    process.env.NABOOPAY_BASE_URL ?? "https://api.naboopay.com/api/v2"
  )
    .trim()
    .replace(/\/+$/, "");

  return {
    apiKey: (process.env.NABOOPAY_API_KEY ?? "").trim(),
    webhookSecret: (process.env.NABOOPAY_WEBHOOK_SECRET ?? "").trim(),
    baseUrl: baseUrlRaw || "https://api.naboopay.com/api/v2",
  };
}

function buildAuthHeaders(cfg: NabooPayConfig): Record<string, string> {
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    Authorization: `Bearer ${cfg.apiKey}`,
  };
}

/**
 * Calcule la signature HMAC-SHA256 attendue par NabooPay sur le corps brut du webhook.
 */
export function computeNabooPaySignature(rawBody: string | Buffer, webhookSecret: string): string {
  return crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody)
    .digest("hex");
}

/**
 * Vérifie en temps constant la signature HMAC-SHA256 reçue dans l'en-tête NabooPay.
 * Accepte le format hex brut ou préfixé (`sha256=...`).
 */
export function verifyNabooPaySignature(
  rawBody: string | Buffer,
  receivedSignature: string | null | undefined,
  webhookSecret: string
): boolean {
  if (!receivedSignature || !webhookSecret) return false;
  const cleaned = receivedSignature
    .trim()
    .replace(/^sha256=/i, "")
    .toLowerCase();
  if (!cleaned) return false;

  const expected = computeNabooPaySignature(rawBody, webhookSecret).toLowerCase();
  const a = Buffer.from(cleaned, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function normalizeNabooPayStatus(rawStatus: unknown): NormalizedPaymentStatus {
  const s = String(rawStatus ?? "").trim().toLowerCase();
  if (s === "paid" || s === "done" || s === "completed" || s === "success" || s === "paid_done") {
    return "completed";
  }
  if (s === "cancel" || s === "cancelled" || s === "canceled") {
    return "cancelled";
  }
  if (s === "failed" || s === "error" || s === "rejected") {
    return "failed";
  }
  return "pending";
}

function asRecord(val: unknown): Record<string, unknown> {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function asOptionalString(val: unknown): string | null {
  if (typeof val === "string" && val.trim().length > 0) return val.trim();
  if (typeof val === "number" && Number.isFinite(val)) return String(val);
  return null;
}

function asOptionalNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim().length > 0) {
    const n = Number(val.trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export class NabooPayProvider implements PaymentProvider {
  readonly name = "naboopay" as const;

  isConfigured(): boolean {
    const cfg = getNabooPayConfig();
    return Boolean(cfg.apiKey);
  }

  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    const cfg = getNabooPayConfig();
    if (!cfg.apiKey) {
      throw new Error("Configuration NabooPay incomplète (NABOOPAY_API_KEY manquante).");
    }

    const method = req.methodePaiement === "orange_money" ? "orange_money" : "wave";

    const payload = {
      method_of_payment: [method],
      products: [
        {
          name: req.planNom,
          price: req.montantXof,
          quantity: 1,
          description: `Abonnement Téranga S'cool (${req.planKey}) — réf. ${req.reference}`,
        },
      ],
      success_url: req.returnUrl,
      error_url: req.cancelUrl,
      fees_customer_side: false,
      is_escrow: false,
      is_merchant: true,
    };

    const res = await fetch(`${cfg.baseUrl}/transactions`, {
      method: "POST",
      headers: buildAuthHeaders(cfg),
      body: JSON.stringify(payload),
    });

    const json = asRecord(await res.json().catch(() => ({})));
    const orderId = asOptionalString(json.order_id) ?? asOptionalString(json.id);
    const checkoutUrl = asOptionalString(json.checkout_url);

    if (!res.ok || !orderId || !checkoutUrl) {
      const reason =
        asOptionalString(json.message) ??
        asOptionalString(json.detail) ??
        asOptionalString(json.error) ??
        `HTTP ${res.status}`;
      throw new Error(`Échec de création de transaction NabooPay : ${reason}`);
    }

    return {
      provider: "naboopay",
      reference: req.reference,
      token: orderId,
      checkoutUrl,
      rawStatus: asOptionalString(json.transaction_status) ?? asOptionalString(json.status) ?? undefined,
    };
  }

  async parseAndVerifyWebhook(request: Request): Promise<WebhookVerificationResult> {
    const cfg = getNabooPayConfig();
    if (!cfg.webhookSecret) {
      return {
        valid: false,
        reason: "NABOOPAY_WEBHOOK_SECRET non configuré.",
        status: "pending",
        provider: "naboopay",
      };
    }

    const rawBody = await request.text();
    const signature =
      request.headers.get("x-signature") ??
      request.headers.get("x-naboopay-signature") ??
      request.headers.get("x-webhook-signature");

    if (!verifyNabooPaySignature(rawBody, signature, cfg.webhookSecret)) {
      return {
        valid: false,
        reason: "Signature NabooPay (HMAC-SHA256) invalide.",
        status: "pending",
        provider: "naboopay",
      };
    }

    let parsedRoot: Record<string, unknown>;
    try {
      parsedRoot = asRecord(JSON.parse(rawBody));
    } catch {
      return {
        valid: false,
        reason: "Corps JSON NabooPay invalide.",
        status: "pending",
        provider: "naboopay",
      };
    }

    const dataNode =
      parsedRoot.data && typeof parsedRoot.data === "object"
        ? asRecord(parsedRoot.data)
        : parsedRoot;

    const orderId =
      asOptionalString(dataNode.order_id) ??
      asOptionalString(parsedRoot.order_id) ??
      asOptionalString(dataNode.id);

    const status = normalizeNabooPayStatus(
      dataNode.transaction_status ?? dataNode.status ?? parsedRoot.transaction_status ?? parsedRoot.status
    );

    const amountXof =
      asOptionalNumber(dataNode.amount) ??
      asOptionalNumber(dataNode.amount_to_pay) ??
      asOptionalNumber(parsedRoot.amount);

    const reference =
      asOptionalString(dataNode.reference) ?? asOptionalString(parsedRoot.reference);

    return {
      valid: true,
      status,
      provider: "naboopay",
      token: orderId,
      reference,
      amountXof,
      providerTransactionId: orderId,
    };
  }

  async confirmTransaction(token: string): Promise<WebhookVerificationResult> {
    const cfg = getNabooPayConfig();
    if (!cfg.apiKey) {
      return {
        valid: false,
        reason: "Configuration NabooPay incomplète.",
        status: "pending",
        provider: "naboopay",
        token,
      };
    }

    const res = await fetch(`${cfg.baseUrl}/transactions/${encodeURIComponent(token)}`, {
      method: "GET",
      headers: buildAuthHeaders(cfg),
    });

    const json = asRecord(await res.json().catch(() => ({})));
    if (!res.ok) {
      const reason =
        asOptionalString(json.message) ??
        asOptionalString(json.detail) ??
        `HTTP ${res.status}`;
      return {
        valid: false,
        reason: `Impossible de confirmer la transaction NabooPay (${reason}).`,
        status: "pending",
        provider: "naboopay",
        token,
      };
    }

    const dataNode =
      json.data && typeof json.data === "object" ? asRecord(json.data) : json;

    const orderId = asOptionalString(dataNode.order_id) ?? token;
    const status = normalizeNabooPayStatus(
      dataNode.transaction_status ?? dataNode.status
    );
    const amountXof =
      asOptionalNumber(dataNode.amount) ?? asOptionalNumber(dataNode.amount_to_pay);

    return {
      valid: true,
      status,
      provider: "naboopay",
      token: orderId,
      reference: asOptionalString(dataNode.reference),
      amountXof,
      providerTransactionId: orderId,
    };
  }
}
