import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const { mockRequireApiAuth, mockIsS3Enabled, mockCreatePresignedUploadUrl } =
  vi.hoisted(() => ({
    mockRequireApiAuth: vi.fn(),
    mockIsS3Enabled: vi.fn(),
    mockCreatePresignedUploadUrl: vi.fn(),
  }));

vi.mock("@/lib/auth-guard", () => ({
  requireApiAuth: mockRequireApiAuth,
}));

vi.mock("@/lib/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/storage")>();
  return {
    ...actual,
    isS3Enabled: mockIsS3Enabled,
    createPresignedUploadUrl: mockCreatePresignedUploadUrl,
  };
});

import { POST } from "@/app/api/uploads/presign/route";

function makeJsonRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/uploads/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/uploads/presign", () => {
  beforeEach(() => {
    mockRequireApiAuth.mockReset();
    mockIsS3Enabled.mockReset();
    mockCreatePresignedUploadUrl.mockReset();
  });

  it("SEC-08 : retourne 401 si l'utilisateur n'est pas authentifié", async () => {
    mockRequireApiAuth.mockResolvedValue({
      profile: null,
      errorResponse: NextResponse.json(
        { error: "Authentification requise." },
        { status: 401 }
      ),
    });

    const res = await POST(
      makeJsonRequest({ bucket: "avatars", filename: "a.png", size: 1024 })
    );
    expect(res.status).toBe(401);
  });

  it("SEC-09 : interdit à un élève d'uploader dans cours-videos ou bibliotheque-pdf (403)", async () => {
    mockRequireApiAuth.mockResolvedValue({
      profile: { id: "eleve-1", role: "eleve", statut: "actif" },
      errorResponse: null,
    });

    const resVideo = await POST(
      makeJsonRequest({
        bucket: "cours-videos",
        filename: "lecon.mp4",
        size: 1024 * 1024,
      })
    );
    expect(resVideo.status).toBe(403);

    const resPdf = await POST(
      makeJsonRequest({
        bucket: "bibliotheque-pdf",
        filename: "cours.pdf",
        size: 1024 * 1024,
      })
    );
    expect(resPdf.status).toBe(403);
  });

  it("SEC-11 : retourne 400 pour un bucket invalide ou une extension interdite", async () => {
    mockRequireApiAuth.mockResolvedValue({
      profile: { id: "prof-1", role: "enseignant", statut: "actif" },
      errorResponse: null,
    });

    const resBucket = await POST(
      makeJsonRequest({ bucket: "inconnu", filename: "a.pdf", size: 1024 })
    );
    expect(resBucket.status).toBe(400);

    const resExt = await POST(
      makeJsonRequest({
        bucket: "bibliotheque-pdf",
        filename: "virus.exe",
        size: 1024,
      })
    );
    expect(resExt.status).toBe(400);
  });

  it("retourne mode=local si S3 n'est pas activé", async () => {
    mockRequireApiAuth.mockResolvedValue({
      profile: { id: "eleve-1", role: "eleve", statut: "actif" },
      errorResponse: null,
    });
    mockIsS3Enabled.mockReturnValue(false);

    const res = await POST(
      makeJsonRequest({
        bucket: "devoirs-eleves",
        filename: "copie.pdf",
        size: 2048,
      })
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ mode: "local" });
  });

  it("retourne une URL présignée S3 valide pour un enseignant sur cours-videos", async () => {
    mockRequireApiAuth.mockResolvedValue({
      profile: { id: "prof-1", role: "enseignant", statut: "actif" },
      errorResponse: null,
    });
    mockIsS3Enabled.mockReturnValue(true);
    mockCreatePresignedUploadUrl.mockResolvedValue({
      uploadUrl: "https://media.terangascool.com/cours-videos/signed-put",
      publicUrl: "/api/uploads/cours-videos/prof-1/lecon.mp4",
      bucket: "cours-videos",
      key: "prof-1/lecon.mp4",
    });

    const res = await POST(
      makeJsonRequest({
        bucket: "cours-videos",
        filename: "lecon.mp4",
        size: 5 * 1024 * 1024,
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.mode).toBe("s3");
    expect(json.uploadUrl).toContain("signed-put");
    expect(json.contentType).toBe("video/mp4");
    expect(mockCreatePresignedUploadUrl).toHaveBeenCalledOnce();
  });
});
