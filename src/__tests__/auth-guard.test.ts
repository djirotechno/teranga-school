import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockHeaders, mockGetSession, mockSelectLimit } = vi.hoisted(() => ({
  mockHeaders: vi.fn(),
  mockGetSession: vi.fn(),
  mockSelectLimit: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: mockSelectLimit,
        }),
      }),
    }),
  },
}));

import { requireApiAuth } from "@/lib/auth-guard";

describe("requireApiAuth (API RBAC guard)", () => {
  beforeEach(() => {
    mockHeaders.mockResolvedValue(new Headers());
    mockGetSession.mockReset();
    mockSelectLimit.mockReset();
  });

  it("retourne 401 si aucune session n'est présente", async () => {
    mockGetSession.mockResolvedValue(null);

    const result = await requireApiAuth();
    expect(result.profile).toBeNull();
    expect(result.errorResponse?.status).toBe(401);
  });

  it("retourne 403 si le compte est suspendu", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u-1" } });
    mockSelectLimit.mockResolvedValue([
      { id: "u-1", role: "eleve", statut: "suspendu" },
    ]);

    const result = await requireApiAuth(["eleve"]);
    expect(result.profile).toBeNull();
    expect(result.errorResponse?.status).toBe(403);
  });

  it("retourne 403 si le rôle de l'utilisateur n'est pas autorisé", async () => {
    mockGetSession.mockResolvedValue({ user: { id: "u-2" } });
    mockSelectLimit.mockResolvedValue([
      { id: "u-2", role: "eleve", statut: "actif" },
    ]);

    const result = await requireApiAuth(["admin"]);
    expect(result.profile).toBeNull();
    expect(result.errorResponse?.status).toBe(403);
  });

  it("retourne le profil si le compte est actif et le rôle autorisé", async () => {
    const profile = { id: "u-3", role: "admin" as const, statut: "actif" as const };
    mockGetSession.mockResolvedValue({ user: { id: "u-3" } });
    mockSelectLimit.mockResolvedValue([profile]);

    const result = await requireApiAuth(["admin"]);
    expect(result.errorResponse).toBeNull();
    expect(result.profile).toEqual(profile);
  });
});
