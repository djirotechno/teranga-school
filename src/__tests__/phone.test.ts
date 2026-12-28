import { describe, expect, it } from "vitest";
import {
  extractPhoneDigits,
  extractSenegalLocalDigits,
  getPhoneLookupCandidates,
  isInternalPhoneEmail,
  normalizePhoneNumber,
  normalizeSenegalPhone,
  phoneToInternalEmail,
} from "@/lib/utils/phone";

describe("phone utilities", () => {
  it("normalizes Senegalese phone numbers in various formats (default country SN)", () => {
    expect(normalizeSenegalPhone("77 123 45 67")).toBe("+221 77 123 45 67");
    expect(normalizeSenegalPhone("771234567")).toBe("+221 77 123 45 67");
    expect(normalizeSenegalPhone("+221 77-123-45-67")).toBe("+221 77 123 45 67");
    expect(normalizeSenegalPhone("221781112233")).toBe("+221 78 111 22 33");
    expect(normalizeSenegalPhone("00221 76 555 44 33")).toBe("+221 76 555 44 33");
    expect(normalizePhoneNumber("70 987 65 43")).toBe("+221 70 987 65 43");
    expect(normalizePhoneNumber("71 123 45 67")).toBe("+221 71 123 45 67");
    expect(normalizePhoneNumber("33 821 12 34")).toBe("+221 33 821 12 34");
  });

  it("normalizes European phone numbers (France, Belgium, Switzerland, Spain, Italy, UK)", () => {
    expect(normalizePhoneNumber("+33 6 12 34 56 78")).toBe("+33 6 12 34 56 78");
    expect(normalizePhoneNumber("0033 6 12 34 56 78")).toBe("+33 6 12 34 56 78");
    expect(normalizePhoneNumber("06 12 34 56 78", "FR")).toBe("+33 6 12 34 56 78");
    expect(normalizePhoneNumber("0470 12 34 56", "BE")).toBe("+32 470 12 34 56");
    expect(normalizePhoneNumber("+41 79 123 45 67")).toBe("+41 79 123 45 67");
    expect(normalizePhoneNumber("+34 612 34 56 78")).toBe("+34 612 34 56 78");
    expect(normalizePhoneNumber("+39 312 345 6789")).toBe("+39 312 345 6789");
    expect(normalizePhoneNumber("+44 7400 123456")).toBe("+44 7400 123456");
  });

  it("normalizes American phone numbers (US, Canada, Brazil)", () => {
    expect(normalizePhoneNumber("+1 202 555 0143")).toBe("+1 202 555 0143");
    expect(normalizePhoneNumber("(514) 555-0199", "CA")).toBe("+1 514 555 0199");
    expect(normalizePhoneNumber("001 202 555 0143")).toBe("+1 202 555 0143");
    expect(normalizePhoneNumber("+55 11 91234-5678")).toBe("+55 11 91234 5678");
  });

  it("normalizes other African phone numbers (Côte d'Ivoire, Mali, Morocco, Cameroon, Gambia)", () => {
    expect(normalizePhoneNumber("+225 07 12 34 56 78")).toBe("+225 07 12 34 5678");
    expect(normalizePhoneNumber("07 12 34 56 78", "CI")).toBe("+225 07 12 34 5678");
    expect(normalizePhoneNumber("+223 70 12 34 56")).toBe("+223 70 12 34 56");
    expect(normalizePhoneNumber("+212 6 12 34 56 78")).toBe("+212 6 12 34 56 78");
    expect(normalizePhoneNumber("+237 6 71 23 45 67")).toBe("+237 6 71 23 45 67");
    expect(normalizePhoneNumber("301 2345", "GM")).toBe("+220 301 2345");
  });

  it("rejects invalid phone numbers", () => {
    expect(normalizePhoneNumber("")).toBeNull();
    expect(normalizePhoneNumber("12345")).toBeNull();
    expect(normalizePhoneNumber("77 123 45 678")).toBeNull();
    expect(normalizePhoneNumber("+33 6 12 34")).toBeNull();
    expect(normalizePhoneNumber("+1 123")).toBeNull();
  });

  it("returns lookup candidates with backward compatibility for Senegalese local digits", () => {
    expect(getPhoneLookupCandidates("+221 77 123 45 67")).toEqual(["221771234567", "771234567"]);
    expect(getPhoneLookupCandidates("+33 6 12 34 56 78")).toEqual(["33612345678"]);
    expect(getPhoneLookupCandidates("+1 514 555 0199")).toEqual(["15145550199"]);
  });

  it("extracts digits and builds/detects internal phone emails", () => {
    expect(extractSenegalLocalDigits("+221 77 123 45 67")).toBe("771234567");
    expect(extractSenegalLocalDigits("+33 6 12 34 56 78")).toBeNull();
    expect(extractPhoneDigits("+33 6 12 34 56 78")).toBe("33612345678");

    const internalSn = phoneToInternalEmail("+221 77 123 45 67");
    expect(internalSn).toBe("221771234567@phone.terangascool.sn");
    expect(isInternalPhoneEmail(internalSn)).toBe(true);

    const internalFr = phoneToInternalEmail("+33 6 12 34 56 78");
    expect(internalFr).toBe("33612345678@phone.terangascool.sn");
    expect(isInternalPhoneEmail(internalFr)).toBe(true);

    expect(isInternalPhoneEmail("awa.diop@terangascool.sn")).toBe(false);
    expect(isInternalPhoneEmail(null)).toBe(false);
  });
});
