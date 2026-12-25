import { describe, expect, it } from "vitest";
import {
  formatAudioSeconds,
  formatVideoTimestamp,
  getMatiereTagClasses,
  normalizeMatiereTag,
  parseVideoTimestamp,
} from "@/lib/utils/formatters";

describe("formatters utilities", () => {
  it("formate les durées audio en mm:ss", () => {
    expect(formatAudioSeconds(0)).toBeUndefined();
    expect(formatAudioSeconds(null)).toBeUndefined();
    expect(formatAudioSeconds(5)).toBe("0:05");
    expect(formatAudioSeconds(65)).toBe("1:05");
    expect(formatAudioSeconds(125)).toBe("2:05");
  });

  it("formate les horodatages vidéo en MM:SS ou H:MM:SS", () => {
    expect(formatVideoTimestamp(null)).toBeUndefined();
    expect(formatVideoTimestamp(undefined)).toBeUndefined();
    expect(formatVideoTimestamp(-5)).toBeUndefined();
    expect(formatVideoTimestamp(0)).toBe("00:00");
    expect(formatVideoTimestamp(9)).toBe("00:09");
    expect(formatVideoTimestamp(225)).toBe("03:45");
    expect(formatVideoTimestamp(3665)).toBe("1:01:05");
  });

  it("parse les horodatages vidéo écrits en texte", () => {
    expect(parseVideoTimestamp("00:00")).toBe(0);
    expect(parseVideoTimestamp("3:45")).toBe(225);
    expect(parseVideoTimestamp("03:45")).toBe(225);
    expect(parseVideoTimestamp("1:02:30")).toBe(3750);
    expect(parseVideoTimestamp("03:65")).toBeNull();
    expect(parseVideoTimestamp("1:70:10")).toBeNull();
    expect(parseVideoTimestamp("abc")).toBeNull();
  });

  it("normalise les libellés de matières sénégalaises", () => {
    expect(normalizeMatiereTag("francais")).toBe("Français");
    expect(normalizeMatiereTag("Histoire")).toBe("Histoire");
    expect(normalizeMatiereTag("Géographie")).toBe("Géographie");
    expect(normalizeMatiereTag("Histoire et Géographie")).toBe("Histoire-Géo");
    expect(normalizeMatiereTag("Philosophie Terminale")).toBe("Philosophie");
    expect(normalizeMatiereTag("Mathématiques S1")).toBe("Mathématiques");
    expect(normalizeMatiereTag("Physique")).toBe("Physique");
    expect(normalizeMatiereTag("Chimie")).toBe("Chimie");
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
