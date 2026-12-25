import { describe, expect, it } from "vitest";
import {
  normalizeReferralCode,
  validateReferralCodeAvailability,
} from "@/lib/parrainage-schema";

describe("codes de parrainage", () => {
  it("normalise les codes valides en majuscules sans espaces", () => {
    expect(normalizeReferralCode("  trg-2026  ")).toBe("TRG-2026");
    expect(normalizeReferralCode("dakar bac 25")).toBe("DAKARBAC25");
    expect(normalizeReferralCode("LYCEE_BD")).toBe("LYCEE_BD");
  });

  it("rejette les codes vides, trop courts ou avec caractères invalides", () => {
    expect(normalizeReferralCode("")).toBeNull();
    expect(normalizeReferralCode("   ")).toBeNull();
    expect(normalizeReferralCode("AB")).toBeNull();
    expect(normalizeReferralCode("CODE@INVALID")).toBeNull();
    expect(normalizeReferralCode("A".repeat(33))).toBeNull();
  });

  it("accepte un code actif, non expiré et sous la limite d'utilisations", () => {
    const now = new Date("2026-06-01T12:00:00Z");
    expect(
      validateReferralCodeAvailability(
        {
          isActive: true,
          expiresAt: new Date("2026-12-31T23:59:59Z"),
          maxUtilisations: 50,
          utilisationsCount: 10,
        },
        now
      )
    ).toEqual({ valid: true });

    expect(
      validateReferralCodeAvailability(
        {
          isActive: true,
          expiresAt: null,
          maxUtilisations: null,
          utilisationsCount: 250,
        },
        now
      )
    ).toEqual({ valid: true });
  });

  it("refuse un code inexistant, désactivé, expiré ou épuisé", () => {
    const now = new Date("2026-06-01T12:00:00Z");

    expect(validateReferralCodeAvailability(null, now).valid).toBe(false);

    expect(
      validateReferralCodeAvailability(
        {
          isActive: false,
          expiresAt: null,
          maxUtilisations: null,
          utilisationsCount: 0,
        },
        now
      )
    ).toEqual({
      valid: false,
      reason: "Ce code de parrainage est désactivé.",
    });

    expect(
      validateReferralCodeAvailability(
        {
          isActive: true,
          expiresAt: new Date("2026-05-31T23:59:59Z"),
          maxUtilisations: null,
          utilisationsCount: 0,
        },
        now
      )
    ).toEqual({
      valid: false,
      reason: "Ce code de parrainage a expiré.",
    });

    expect(
      validateReferralCodeAvailability(
        {
          isActive: true,
          expiresAt: null,
          maxUtilisations: 5,
          utilisationsCount: 5,
        },
        now
      )
    ).toEqual({
      valid: false,
      reason: "Ce code de parrainage a atteint sa limite d'utilisations.",
    });
  });
});
