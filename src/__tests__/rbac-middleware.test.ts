import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { getHomePathForRole } from "@/types/user";

const { mockGetSessionCookie } = vi.hoisted(() => ({
  mockGetSessionCookie: vi.fn(),
}));

vi.mock("better-auth/cookies", () => ({
  getSessionCookie: mockGetSessionCookie,
}));

function makeRequest(path: string, cookie = ""): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("RBAC middleware & role routing", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockGetSessionCookie.mockReset();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("retourne le bon chemin d'accueil par rôle", () => {
    expect(getHomePathForRole("eleve")).toBe("/accueil");
    expect(getHomePathForRole("enseignant")).toBe("/enseignant");
    expect(getHomePathForRole("admin")).toBe("/admin");
    expect(getHomePathForRole(undefined)).toBe("/accueil");
  });

  it("SEC-01 : redirige un visiteur anonyme sur /accueil vers /connexion?next=/accueil", async () => {
    mockGetSessionCookie.mockReturnValue(null);
    const res = await middleware(makeRequest("/accueil"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/connexion?next=%2Faccueil"
    );
  });

  it("SEC-02 : redirige un visiteur anonyme sur /admin/utilisateurs vers /admin/connexion", async () => {
    mockGetSessionCookie.mockReturnValue(null);
    const res = await middleware(makeRequest("/admin/utilisateurs"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/admin/connexion?next=%2Fadmin%2Futilisateurs"
    );
  });

  it("laisse passer les pages publiques d'authentification sans session", async () => {
    mockGetSessionCookie.mockReturnValue(null);
    const res = await middleware(makeRequest("/connexion"));
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  it("SEC-03 : bloque un élève qui tente d'accéder à /admin ou /enseignant", async () => {
    mockGetSessionCookie.mockReturnValue("session-token");
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ profile: { role: "eleve", statut: "actif" } }), {
          status: 200,
        })
      )
    );

    const resAdmin = await middleware(makeRequest("/admin", "better-auth=ok"));
    expect(resAdmin.status).toBe(307);
    expect(resAdmin.headers.get("location")).toBe("http://localhost:3000/accueil");

    const resProf = await middleware(makeRequest("/enseignant", "better-auth=ok"));
    expect(resProf.status).toBe(307);
    expect(resProf.headers.get("location")).toBe("http://localhost:3000/accueil");

    const resAllowed = await middleware(makeRequest("/mon-suivi", "better-auth=ok"));
    expect(resAllowed.status).toBe(200);

    const resReligion = await middleware(makeRequest("/religion", "better-auth=ok"));
    expect(resReligion.status).toBe(200);
  });

  it("SEC-04 : bloque un enseignant qui tente d'accéder à /accueil ou /admin", async () => {
    mockGetSessionCookie.mockReturnValue("session-token");
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ profile: { role: "enseignant", statut: "actif" } }),
          { status: 200 }
        )
      )
    );

    const resEleve = await middleware(makeRequest("/accueil", "better-auth=ok"));
    expect(resEleve.status).toBe(307);
    expect(resEleve.headers.get("location")).toBe(
      "http://localhost:3000/enseignant"
    );

    const resAllowed = await middleware(
      makeRequest("/enseignant/exercices", "better-auth=ok")
    );
    expect(resAllowed.status).toBe(200);
  });

  it("SEC-05 : autorise un admin à superviser toute la plateforme (/admin, /religion, /accueil, /enseignant)", async () => {
    mockGetSessionCookie.mockReturnValue("session-token");
    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ profile: { role: "admin", statut: "actif" } }), {
          status: 200,
        })
      )
    );

    const resEleve = await middleware(makeRequest("/accueil", "better-auth=ok"));
    expect(resEleve.status).toBe(200);

    const resReligion = await middleware(makeRequest("/religion", "better-auth=ok"));
    expect(resReligion.status).toBe(200);

    const resEnseignant = await middleware(makeRequest("/enseignant", "better-auth=ok"));
    expect(resEnseignant.status).toBe(200);

    const resAllowed = await middleware(
      makeRequest("/admin/contenus", "better-auth=ok")
    );
    expect(resAllowed.status).toBe(200);
  });

  it("E2E-06 : redirige un compte suspendu (403 /api/me) vers ?error=compte_suspendu", async () => {
    mockGetSessionCookie.mockReturnValue("session-token");
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ error: "suspendu" }), { status: 403 }));

    const res = await middleware(makeRequest("/accueil", "better-auth=ok"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(
      "http://localhost:3000/connexion?error=compte_suspendu"
    );
  });
});
