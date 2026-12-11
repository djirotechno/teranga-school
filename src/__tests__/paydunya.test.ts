import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PayDunyaProvider,
  computePayDunyaHash,
  getPaymentProvider,
  parseBracketFormData,
  verifyPayDunyaHash,
} from "@/lib/payments";

describe("PayDunya payment provider", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.PAYDUNYA_MASTER_KEY = "test_master_key_secret";
    process.env.PAYDUNYA_PRIVATE_KEY = "test_private_key";
    process.env.PAYDUNYA_TOKEN = "test_token";
    process.env.PAYDUNYA_MODE = "test";
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("verifies PayDunya SHA-512 master key hash", () => {
    const validHash = computePayDunyaHash("test_master_key_secret");
    expect(validHash).toHaveLength(128);
    expect(verifyPayDunyaHash(validHash, "test_master_key_secret")).toBe(true);
    expect(verifyPayDunyaHash(validHash.toUpperCase(), "test_master_key_secret")).toBe(true);
    expect(verifyPayDunyaHash("bad_hash", "test_master_key_secret")).toBe(false);
    expect(verifyPayDunyaHash(null, "test_master_key_secret")).toBe(false);
  });

  it("parses nested PayDunya bracket form-urlencoded payloads safely", () => {
    const body = new URLSearchParams({
      "data[hash]": "abc123",
      "data[status]": "completed",
      "data[invoice][token]": "tok_xyz",
      "data[invoice][total_amount]": "15000",
      "data[custom_data][abonnement_id]": "11111111-1111-4111-8111-111111111111",
      "data[custom_data][reference]": "PD-SN-TEST",
      "__proto__[polluted]": "true",
    }).toString();

    const parsed = parseBracketFormData(body);
    expect(parsed).toMatchObject({
      data: {
        hash: "abc123",
        status: "completed",
        invoice: {
          token: "tok_xyz",
          total_amount: "15000",
        },
        custom_data: {
          abonnement_id: "11111111-1111-4111-8111-111111111111",
          reference: "PD-SN-TEST",
        },
      },
    });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("verifies a valid form-urlencoded PayDunya IPN webhook", async () => {
    const provider = new PayDunyaProvider();
    const validHash = computePayDunyaHash("test_master_key_secret");
    const formBody = new URLSearchParams({
      "data[hash]": validHash,
      "data[status]": "completed",
      "data[invoice][token]": "test_invoice_tok_1",
      "data[invoice][total_amount]": "15000",
      "data[custom_data][abonnement_id]": "22222222-2222-4222-8222-222222222222",
      "data[custom_data][reference]": "PD-SN-REF1",
    }).toString();

    const req = new Request("https://terangascool.com/api/webhooks/payments/paydunya", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formBody,
    });

    const result = await provider.parseAndVerifyWebhook(req);
    expect(result).toEqual({
      valid: true,
      status: "completed",
      provider: "paydunya",
      token: "test_invoice_tok_1",
      reference: "PD-SN-REF1",
      abonnementId: "22222222-2222-4222-8222-222222222222",
      amountXof: 15000,
      providerTransactionId: "test_invoice_tok_1",
    });
  });

  it("rejects a PayDunya JSON webhook with an invalid signature", async () => {
    const provider = new PayDunyaProvider();
    const req = new Request("https://terangascool.com/api/webhooks/payments/paydunya", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: {
          hash: "0".repeat(128),
          status: "completed",
          invoice: { token: "tok_fake", total_amount: 1500 },
        },
      }),
    });

    const result = await provider.parseAndVerifyWebhook(req);
    expect(result.valid).toBe(false);
  });

  it("resolves registered providers and returns null for unknown ones", () => {
    expect(getPaymentProvider("paydunya")?.name).toBe("paydunya");
    expect(getPaymentProvider("PAYDUNYA")?.name).toBe("paydunya");
    expect(getPaymentProvider("unknown_gateway")).toBeNull();
  });
});
