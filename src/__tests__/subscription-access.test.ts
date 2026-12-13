import { describe, expect, it } from "vitest";
import { evaluateVideoLockState } from "@/lib/subscription-access";

describe("subscription access (1 vidéo gratuite par matière)", () => {
  it("autorise la 1re vidéo gratuite à un élève non abonné", () => {
    const res = evaluateVideoLockState({
      role: "eleve",
      hasActiveSubscription: false,
      coursType: "video",
      coursId: "video-1",
      allowedFreeVideoId: "video-1",
    });
    expect(res).toEqual({ isLocked: false, isFreePreview: true });
  });

  it("verrouille les vidéos suivantes d'une matière pour un élève non abonné", () => {
    const res = evaluateVideoLockState({
      role: "eleve",
      hasActiveSubscription: false,
      coursType: "video",
      coursId: "video-2",
      allowedFreeVideoId: "video-1",
    });
    expect(res).toEqual({ isLocked: true, isFreePreview: false });
  });

  it("débloque toutes les vidéos pour un élève avec abonnement actif", () => {
    const res = evaluateVideoLockState({
      role: "eleve",
      hasActiveSubscription: true,
      coursType: "video",
      coursId: "video-2",
      allowedFreeVideoId: "video-1",
    });
    expect(res).toEqual({ isLocked: false, isFreePreview: false });
  });

  it("ne bloque jamais les enseignants ni les administrateurs", () => {
    expect(
      evaluateVideoLockState({
        role: "enseignant",
        hasActiveSubscription: false,
        coursType: "video",
        coursId: "video-2",
        allowedFreeVideoId: "video-1",
      }).isLocked
    ).toBe(false);

    expect(
      evaluateVideoLockState({
        role: "admin",
        hasActiveSubscription: false,
        coursType: "video",
        coursId: "video-2",
        allowedFreeVideoId: "video-1",
      }).isLocked
    ).toBe(false);
  });

  it("ne verrouille pas les documents PDF du cours", () => {
    expect(
      evaluateVideoLockState({
        role: "eleve",
        hasActiveSubscription: false,
        coursType: "document",
        coursId: "doc-1",
        allowedFreeVideoId: "video-1",
      })
    ).toEqual({ isLocked: false, isFreePreview: false });
  });
});
