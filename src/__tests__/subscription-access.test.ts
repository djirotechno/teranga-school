import { describe, expect, it } from "vitest";
import {
  evaluateVideoLockState,
  isFreeTrialPeriodActive,
  pickFirstFreeReligionVideoId,
} from "@/lib/subscription-access";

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

describe("isFreeTrialPeriodActive (période d'essai globale)", () => {
  it("est actif par défaut jusqu'au 1er janvier 2027 inclus puis expire automatiquement", () => {
    expect(isFreeTrialPeriodActive(new Date("2026-12-24T12:00:00Z"), {})).toBe(true);
    expect(isFreeTrialPeriodActive(new Date("2027-01-01T23:59:59Z"), {})).toBe(true);
    expect(isFreeTrialPeriodActive(new Date("2027-01-02T00:00:00Z"), {})).toBe(false);
  });

  it("se désactive immédiatement quand FREE_TRIAL_ALL_VIDEOS='false'", () => {
    expect(
      isFreeTrialPeriodActive(new Date("2026-12-24T12:00:00Z"), {
        FREE_TRIAL_ALL_VIDEOS: "false",
      })
    ).toBe(false);
  });

  it("respecte la date limite FREE_TRIAL_UNTIL avant et après échéance", () => {
    const env = {
      FREE_TRIAL_ALL_VIDEOS: "true",
      FREE_TRIAL_UNTIL: "2027-01-15T23:59:59Z",
    };
    expect(isFreeTrialPeriodActive(new Date("2027-01-10T10:00:00Z"), env)).toBe(true);
    expect(isFreeTrialPeriodActive(new Date("2027-01-16T00:00:01Z"), env)).toBe(false);
  });
});

describe("pickFirstFreeReligionVideoId (1re vidéo gratuite fixe du Pôle Religion)", () => {
  it("choisit toujours la 1re vidéo publiée (plus ancienne) même si la liste est triée par date décroissante", () => {
    const items = [
      { id: "vid-3", type: "video", createdAt: "2026-12-20T10:00:00Z" },
      { id: "doc-1", type: "document", createdAt: "2026-12-01T10:00:00Z" },
      { id: "vid-2", type: "video", createdAt: "2026-12-10T10:00:00Z" },
      { id: "vid-1", type: "video", createdAt: "2026-12-05T10:00:00Z" },
    ];
    expect(pickFirstFreeReligionVideoId(items)).toBe("vid-1");
  });

  it("retourne null s'il n'y a aucune vidéo publiée", () => {
    expect(
      pickFirstFreeReligionVideoId([
        { id: "doc-1", type: "document", createdAt: "2026-12-01T10:00:00Z" },
      ])
    ).toBeNull();
    expect(pickFirstFreeReligionVideoId([])).toBeNull();
  });

  it("départage deux vidéos créées au même instant par leur id", () => {
    const items = [
      { id: "vid-b", type: "video", createdAt: "2026-12-05T10:00:00Z" },
      { id: "vid-a", type: "video", createdAt: "2026-12-05T10:00:00Z" },
    ];
    expect(pickFirstFreeReligionVideoId(items)).toBe("vid-a");
  });
});
