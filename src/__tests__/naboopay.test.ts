import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NabooPayProvider,
  computeNabooPaySignature,
  verifyNabooPaySignature,
} from "@/lib/payments/naboopay";

describe("NabooPayProvider", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.NABOOPAY_API_KEY = "naboo_test_key_123";
    process.env.NABOOPAY_WEBHOOK_SECRET = "naboo_whsec_secret_456";
    process.env.NABOOPAY_BASE_URL = "https://api.naboopay.com/api/v2";
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it("calcule et vérifie correctement la signature HMAC-SHA256", () => {
    const body = JSON.stringify({ order_id: "ORD-001", transaction_status: "paid", amount: 1500 });
    const sig = computeNabooPaySignature(body, "my_secret");

    expect(verifyNabooPaySignature(body, sig, "my_secret")).toBe(true);
    expect(verifyNabooPaySignature(body, `sha256=${sig}`, "my_secret")).toBe(true);
    expect(verifyNabooPaySignature(body, "deadbeef", "my_secret")).toBe(false);
    expect(verifyNabooPaySignature(body, sig, "wrong_secret")).toBe(false);
  });

  it("crée une transaction NabooPay v2 et retourne checkoutUrl + order_id", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          order_id: "NBP-ORD-999",
          checkout_url: "https://checkout.naboopay.com/pay/NBP-ORD-999",
          transaction_status: "pending",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const provider = new NabooPayProvider();
    const res = await provider.createCheckout({
      reference: "PD-SN-TEST1",
      abonnementId: "11111111-1111-4111-8111-111111111111",
      planKey: "mensuel",
      planNom: "Pack Terminale Mensuel",
      montantXof: 1500,
      methodePaiement: "wave",
      customer: { id: "u1", fullName: "Awa Diop" },
      returnUrl: "https://terangascool.com/compte?payment=success",
      cancelUrl: "https://terangascool.com/compte?payment=cancel",
      callbackUrl: "https://terangascool.com/api/webhooks/payments/naboopay",
    });

    expect(res.provider).toBe("naboopay");
    expect(res.token).toBe("NBP-ORD-999");
    expect(res.checkoutUrl).toBe("https://checkout.naboopay.com/pay/NBP-ORD-999");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.naboopay.com/api/v2/transactions");
    expect((init?.headers as Record<string, string>).Authorization).toBe(
      "Bearer naboo_test_key_123"
    );
  });

  it("valide un webhook NabooPay signé et normalise le statut paid -> completed", async () => {
    const provider = new NabooPayProvider();
    const rawBody = JSON.stringify({
      order_id: "NBP-ORD-123",
      transaction_status: "paid",
      amount: 15000,
    });
    const sig = computeNabooPaySignature(rawBody, "naboo_whsec_secret_456");

    const req = new Request("https://terangascool.com/api/webhooks/payments/naboopay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-signature": sig,
      },
      body: rawBody,
    });

    const result = await provider.parseAndVerifyWebhook(req);
    expect(result.valid).toBe(true);
    expect(result.status).toBe("completed");
    expect(result.token).toBe("NBP-ORD-123");
    expect(result.amountXof).toBe(15000);
  });

  it("rejette un webhook NabooPay avec une mauvaise signature", async () => {
    const provider = new NabooPayProvider();
    const rawBody = JSON.stringify({
      order_id: "NBP-ORD-123",
      transaction_status: "paid",
      amount: 15000,
    });

    const req = new Request("https://terangascool.com/api/webhooks/payments/naboopay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-signature": "0000invalid",
      },
      body: rawBody,
    });

    const result = await provider.parseAndVerifyWebhook(req);
    expect(result.valid).toBe(false);
  });

  it("confirme une transaction via GET /api/v2/transactions/{order_id}", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          order_id: "NBP-ORD-777",
          transaction_status: "done",
          amount: 1500,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const provider = new NabooPayProvider();
    const result = await provider.confirmTransaction("NBP-ORD-777");
    expect(result.valid).toBe(true);
    expect(result.status).toBe("completed");
    expect(result.token).toBe("NBP-ORD-777");
    expect(result.amountXof).toBe(1500);
  });
});
