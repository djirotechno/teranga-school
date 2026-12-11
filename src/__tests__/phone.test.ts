import { describe, expect, it } from "vitest";
import {
  extractSenegalLocalDigits,
  isInternalPhoneEmail,
  normalizeSenegalPhone,
  phoneToInternalEmail,
} from "@/lib/utils/phone";

describe("phone utilities", () => {
  it("normalizes Senegalese phone numbers in various formats", () => {
    expect(normalizeSenegalPhone("77 123 45 67")).toBe("+221 77 123 45 67");
    expect(normalizeSenegalPhone("771234567")).toBe("+221 77 123 45 67");
    expect(normalizeSenegalPhone("+221 77-123-45-67")).toBe("+221 77 123 45 67");
    expect(normalizeSenegalPhone("221781112233")).toBe("+221 78 111 22 33");
    expect(normalizeSenegalPhone("00221 76 555 44 33")).toBe("+221 76 555 44 33");
  });

  it("rejects invalid phone numbers", () => {
    expect(normalizeSenegalPhone("")).toBeNull();
    expect(normalizeSenegalPhone("12345")).toBeNull();
    expect(normalizeSenegalPhone("77 123 45 678")).toBeNull();
  });

  it("extracts 9 local digits and builds/detects internal phone emails", () => {
    expect(extractSenegalLocalDigits("+221 77 123 45 67")).toBe("771234567");
    const internal = phoneToInternalEmail("+221 77 123 45 67");
    expect(internal).toBe("221771234567@phone.terangascool.sn");
    expect(isInternalPhoneEmail(internal)).toBe(true);
    expect(isInternalPhoneEmail("awa.diop@terangascool.sn")).toBe(false);
    expect(isInternalPhoneEmail(null)).toBe(false);
  });
});
