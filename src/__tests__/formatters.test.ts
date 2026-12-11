import { describe, expect, it } from "vitest";
import {
  formatAudioSeconds,
  getMatiereTagClasses,
  normalizeMatiereTag,
} from "@/lib/utils/formatters";

describe("formatters utilities", () => {
  it("formate les durées audio en mm:ss", () => {
    expect(formatAudioSeconds(0)).toBeUndefined();
    expect(formatAudioSeconds(null)).toBeUndefined();
    expect(formatAudioSeconds(5)).toBe("0:05");
    expect(formatAudioSeconds(65)).toBe("1:05");
    expect(formatAudioSeconds(125)).toBe("2:05");
  });

  it("normalise les libellés de matières sénégalaises", () => {
    expect(normalizeMatiereTag("francais")).toBe("Français");
    expect(normalizeMatiereTag("Histoire et Géographie")).toBe("Histoire-Géo");
    expect(normalizeMatiereTag("Philosophie Terminale")).toBe("Philosophie");
    expect(normalizeMatiereTag("Mathématiques S1")).toBe("Mathématiques");
    expect(normalizeMatiereTag("Physique-Chimie")).toBe("Sciences Physiques");
    expect(normalizeMatiereTag("Sciences de la Vie et de la Terre")).toBe("SVT");
    expect(normalizeMatiereTag("")).toBe("Général");
  });

  it("retourne les classes sémantiques du Design System par matière", () => {
    expect(getMatiereTagClasses("Français")).toContain("#FBECE2");
    expect(getMatiereTagClasses("Mathématiques")).toContain("#E6F0FA");
    expect(getMatiereTagClasses("Autre")).toContain("bg-stone-100");
  });
});
