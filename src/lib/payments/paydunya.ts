import crypto from "crypto";
import type {
  CheckoutRequest,
  CheckoutResult,
  NormalizedPaymentStatus,
  PaymentProvider,
  WebhookVerificationResult,
} from "./types";

interface PayDunyaConfig {
  masterKey: string;
  privateKey: string;
  publicKey: string;
  token: string;
  mode: "test" | "live";
}

function getPayDunyaConfig(): PayDunyaConfig {
  const modeRaw = (process.env.PAYDUNYA_MODE ?? "test").trim().toLowerCase();
  return {
    masterKey: (process.env.PAYDUNYA_MASTER_KEY ?? "").trim(),
    privateKey: (process.env.PAYDUNYA_PRIVATE_KEY ?? "").trim(),
    publicKey: (process.env.PAYDUNYA_PUBLIC_KEY ?? "").trim(),
    token: (process.env.PAYDUNYA_TOKEN ?? "").trim(),
    mode: modeRaw === "live" ? "live" : "test",
  };
}

function getPayDunyaBaseUrl(mode: "test" | "live"): string {
  return mode === "live"
    ? "https://app.paydunya.com/api/v1"
    : "https://app.paydunya.com/sandbox-api/v1";
}

function buildAuthHeaders(cfg: PayDunyaConfig): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "PAYDUNYA-MASTER-KEY": cfg.masterKey,
    "PAYDUNYA-PRIVATE-KEY": cfg.privateKey,
    "PAYDUNYA-TOKEN": cfg.token,
  };
}

/**
 * Calcule la signature SHA-512 attendue par PayDunya sur les webhooks IPN.
 * PayDunya envoie `data.hash = sha512(PAYDUNYA_MASTER_KEY)` en hexadécimal.
 */
export function computePayDunyaHash(masterKey: string): string {
  return crypto.createHash("sha512").update(masterKey, "utf8").digest("hex");
}

export function verifyPayDunyaHash(receivedHash: string | null | undefined, masterKey: string): boolean {
  if (!receivedHash || !masterKey) return false;
  const expected = computePayDunyaHash(masterKey);
  const a = Buffer.from(receivedHash.trim().toLowerCase(), "utf8");
  const b = Buffer.from(expected.toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Parse un corps `application/x-www-form-urlencoded` avec clés imbriquées
 * au format PHP/PayDunya (`data[hash]`, `data[invoice][token]`, `data[custom_data][abonnement_id]`).
 */
export function parseBracketFormData(rawBody: string): Record<string, unknown> {
  const params = new URLSearchParams(rawBody);
  const root: Record<string, unknown> = {};

  for (const [rawKey, value] of params.entries()) {
    const parts = rawKey
      .replace(/\]/g, "")
      .split("[")
      .filter((p) => p.length > 0);
    if (parts.length === 0) continue;

    let cursor: Record<string, unknown> = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (part === "__proto__" || part === "constructor" || part === "prototype") {
        cursor = {};
        break;
      }
      const next = cursor[part];
      if (!next || typeof next !== "object" || Array.isArray(next)) {
        cursor[part] = {};
      }
      cursor = cursor[part] as Record<string, unknown>;
    }

    const leaf = parts[parts.length - 1];
    if (leaf !== "__proto__" && leaf !== "constructor" && leaf !== "prototype") {
      cursor[leaf] = value;
    }
  }

  return root;
}

function normalizePayDunyaStatus(rawStatus: unknown): NormalizedPaymentStatus {
  const s = String(rawStatus ?? "").trim().toLowerCase();
  if (s === "completed" || s === "success" || s === "paid") return "completed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "failed" || s === "error") return "failed";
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

export class PayDunyaProvider implements PaymentProvider {
  readonly name = "paydunya" as const;

  isConfigured(): boolean {
    const cfg = getPayDunyaConfig();
    return Boolean(cfg.masterKey && cfg.privateKey && cfg.token);
  }

  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    const cfg = getPayDunyaConfig();
    if (!cfg.masterKey || !cfg.privateKey || !cfg.token) {
      throw new Error("Configuration PayDunya incomplète (clés API manquantes).");
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ??
      process.env.BETTER_AUTH_URL ??
      "https://terangascool.com";

    const payload = {
      invoice: {
        total_amount: req.montantXof,
        description: `Abonnement Téranga S'cool — ${req.planNom}`,
        items: {
          item_0: {
            name: req.planNom,
            quantity: 1,
            unit_price: req.montantXof,
            total_price: req.montantXof,
            description: `Accès plateforme Téranga S'cool (${req.planKey})`,
          },
        },
      },
      store: {
        name: "Téranga S'cool",
        tagline: "Bien plus que des cours",
        website_url: appUrl,
      },
      custom_data: {
        abonnement_id: req.abonnementId,
        reference: req.reference,
        plan_key: req.planKey,
        eleve_id: req.customer.id,
        methode_paiement: req.methodePaiement,
      },
      actions: {
        cancel_url: req.cancelUrl,
        return_url: req.returnUrl,
        callback_url: req.callbackUrl,
      },
    };

    const res = await fetch(`${getPayDunyaBaseUrl(cfg.mode)}/checkout-invoice/create`, {
      method: "POST",
      headers: buildAuthHeaders(cfg),
      body: JSON.stringify(payload),
    });

    const json = (await res.json().catch(() => ({}))) as {
      response_code?: string;
      response_text?: string;
      description?: string;
      token?: string;
    };

    if (!res.ok || json.response_code !== "00" || !json.token || !json.response_text) {
      const reason = json.response_text || json.description || `HTTP ${res.status}`;
      throw new Error(`Échec de création de facture PayDunya : ${reason}`);
    }

    return {
      provider: "paydunya",
      reference: req.reference,
      token: json.token,
      checkoutUrl: json.response_text,
      rawStatus: json.response_code,
    };
  }

  async parseAndVerifyWebhook(request: Request): Promise<WebhookVerificationResult> {
    const cfg = getPayDunyaConfig();
    if (!cfg.masterKey) {
      return {
        valid: false,
        reason: "PAYDUNYA_MASTER_KEY non configurée.",
        status: "pending",
        provider: "paydunya",
      };
    }

    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    const rawBody = await request.text();
    let parsedRoot: Record<string, unknown> = {};

    if (contentType.includes("application/json")) {
      try {
        parsedRoot = asRecord(JSON.parse(rawBody));
      } catch {
        return {
          valid: false,
          reason: "Corps JSON PayDunya invalide.",
          status: "pending",
          provider: "paydunya",
        };
      }
    } else {
      parsedRoot = parseBracketFormData(rawBody);
    }

    // PayDunya encapsule généralement sous `data`, mais on tolère aussi un objet à plat
    const dataNode =
      parsedRoot.data && typeof parsedRoot.data === "object"
        ? asRecord(parsedRoot.data)
        : parsedRoot;

    const receivedHash = asOptionalString(dataNode.hash);
    if (!verifyPayDunyaHash(receivedHash, cfg.masterKey)) {
      return {
        valid: false,
        reason: "Signature PayDunya (hash SHA-512) invalide.",
        status: "pending",
        provider: "paydunya",
      };
    }

    const invoiceNode = asRecord(dataNode.invoice);
    const customDataNode = asRecord(dataNode.custom_data);

    const status = normalizePayDunyaStatus(dataNode.status ?? invoiceNode.status);
    const token =
      asOptionalString(invoiceNode.token) ?? asOptionalString(dataNode.token);
    const abonnementId = asOptionalString(customDataNode.abonnement_id);
    const reference = asOptionalString(customDataNode.reference);
    const amountXof =
      asOptionalNumber(invoiceNode.total_amount) ??
      asOptionalNumber(dataNode.total_amount);
    const providerTransactionId =
      asOptionalString(dataNode.receipt_identifier) ??
      asOptionalString(invoiceNode.receipt_url) ??
      token;

    return {
      valid: true,
      status,
      provider: "paydunya",
      token,
      reference,
      abonnementId,
      amountXof,
      providerTransactionId,
    };
  }

  async confirmTransaction(token: string): Promise<WebhookVerificationResult> {
    const cfg = getPayDunyaConfig();
    if (!cfg.masterKey || !cfg.privateKey || !cfg.token) {
      return {
        valid: false,
        reason: "Configuration PayDunya incomplète.",
        status: "pending",
        provider: "paydunya",
      };
    }

    const res = await fetch(
      `${getPayDunyaBaseUrl(cfg.mode)}/checkout-invoice/confirm/${encodeURIComponent(token)}`,
      {
        method: "GET",
        headers: buildAuthHeaders(cfg),
      }
    );

    const json = asRecord(await res.json().catch(() => ({})));
    if (!res.ok || json.response_code !== "00") {
      return {
        valid: false,
        reason: `Impossible de confirmer la transaction PayDunya (${String(json.response_code ?? res.status)}).`,
        status: "pending",
        provider: "paydunya",
        token,
      };
    }

    const invoiceNode = asRecord(json.invoice);
    const customDataNode = asRecord(json.custom_data);

    return {
      valid: true,
      status: normalizePayDunyaStatus(json.status),
      provider: "paydunya",
      token,
      reference: asOptionalString(customDataNode.reference),
      abonnementId: asOptionalString(customDataNode.abonnement_id),
      amountXof: asOptionalNumber(invoiceNode.total_amount),
      providerTransactionId: asOptionalString(json.receipt_url) ?? token,
    };
  }
}
