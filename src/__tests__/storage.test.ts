import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createSignedMediaCdnUrl,
  DEFAULT_VIDEO_PRESIGN_TTL_SECONDS,
  getMimeTypeForFilename,
  getUploadsBaseDir,
  getVideoPresignTtlSeconds,
  isBlockedDirectMediaAccess,
  isMediaCdnEnabled,
  isValidBucket,
  parseStoredFileUrl,
  sanitizeSubPath,
  validateUploadMetadata,
} from "@/lib/storage";

describe("storage security & validation helpers", () => {
  describe("isValidBucket", () => {
    it("accepte uniquement les 6 buckets autorisés", () => {
      expect(isValidBucket("avatars")).toBe(true);
      expect(isValidBucket("cours-videos")).toBe(true);
      expect(isValidBucket("bibliotheque-pdf")).toBe(true);
      expect(isValidBucket("devoirs-eleves")).toBe(true);
      expect(isValidBucket("notes-vocales")).toBe(true);
      expect(isValidBucket("pieces-jointes")).toBe(true);
    });

    it("rejette les buckets inconnus ou malveillants", () => {
      expect(isValidBucket("")).toBe(false);
      expect(isValidBucket("admin-secrets")).toBe(false);
      expect(isValidBucket("../etc")).toBe(false);
    });
  });

  describe("sanitizeSubPath", () => {
    it("neutralise les tentatives de path traversal (.. et backslashes)", () => {
      expect(sanitizeSubPath("../../etc/passwd")).toBe("etc/passwd");
      expect(sanitizeSubPath("..\\..\\windows\\system32\\cmd.exe")).toBe(
        "windows/system32/cmd.exe"
      );
      expect(sanitizeSubPath("./user-1/./file.pdf")).toBe("user-1/file.pdf");
    });

    it("remplace les caractères spéciaux par des underscores", () => {
      expect(sanitizeSubPath("user 1/mon cours (final)!.pdf")).toBe(
        "user_1/mon_cours__final__.pdf"
      );
    });

    it("retourne une chaîne vide pour un chemin uniquement composé de traversées", () => {
      expect(sanitizeSubPath("../../..")).toBe("");
      expect(sanitizeSubPath("///")).toBe("");
    });
  });

  describe("validateUploadMetadata", () => {
    it("valide des fichiers conformes par bucket", () => {
      expect(validateUploadMetadata("avatars", "photo.jpg", 1024 * 500)).toBeNull();
      expect(
        validateUploadMetadata("cours-videos", "lecon-1.mp4", 100 * 1024 * 1024)
      ).toBeNull();
      expect(
        validateUploadMetadata("bibliotheque-pdf", "fascicule.pdf", 2 * 1024 * 1024)
      ).toBeNull();
      expect(
        validateUploadMetadata("notes-vocales", "question.webm", 512 * 1024)
      ).toBeNull();
    });

    it("rejette les fichiers vides ou de taille invalide", () => {
      expect(validateUploadMetadata("avatars", "photo.png", 0)).toMatch(/vide/i);
      expect(validateUploadMetadata("avatars", "photo.png", -10)).toMatch(/vide/i);
    });

    it("rejette les fichiers dépassant la taille maximale du bucket", () => {
      expect(
        validateUploadMetadata("avatars", "photo.png", 6 * 1024 * 1024)
      ).toMatch(/trop lourd/i);
      expect(
        validateUploadMetadata("notes-vocales", "audio.mp3", 11 * 1024 * 1024)
      ).toMatch(/trop lourd/i);
    });

    it("rejette les extensions dangereuses ou non autorisées", () => {
      expect(
        validateUploadMetadata("avatars", "payload.svg", 1024)
      ).toMatch(/non autorisé/i);
      expect(
        validateUploadMetadata("bibliotheque-pdf", "script.exe", 1024)
      ).toMatch(/non autorisé/i);
      expect(
        validateUploadMetadata("devoirs-eleves", "shell.php", 1024)
      ).toMatch(/non autorisé/i);
    });
  });

  describe("getMimeTypeForFilename", () => {
    it("distingue audio/webm pour notes-vocales et video/webm sinon", () => {
      expect(getMimeTypeForFilename("vocal.webm", "notes-vocales")).toBe(
        "audio/webm"
      );
      expect(getMimeTypeForFilename("cours.webm", "cours-videos")).toBe(
        "video/webm"
      );
      expect(getMimeTypeForFilename("inconnu.xyz")).toBe(
        "application/octet-stream"
      );
    });
  });

  describe("parseStoredFileUrl", () => {
    it("parse correctement une URL interne /api/uploads/...", () => {
      expect(
        parseStoredFileUrl("/api/uploads/devoirs-eleves/eleve-1/copie.pdf?v=1")
      ).toEqual({
        bucket: "devoirs-eleves",
        key: "eleve-1/copie.pdf",
      });
    });

    it("rejette une URL externe non reconnue ou un bucket invalide", () => {
      expect(parseStoredFileUrl("https://evil.example.com/avatars/a.png")).toBeNull();
      expect(parseStoredFileUrl("/api/uploads/unknown-bucket/file.pdf")).toBeNull();
      expect(parseStoredFileUrl(null)).toBeNull();
    });
  });

  describe("hardening anti-téléchargement par URL", () => {
    const originalUploadDir = process.env.UPLOAD_DIR;
    const originalPresignTtl = process.env.S3_VIDEO_PRESIGN_TTL_SECONDS;
    const originalMediaCdnUrl = process.env.MEDIA_CDN_URL;
    const originalMediaCdnSecret = process.env.MEDIA_CDN_SIGNING_SECRET;

    afterEach(() => {
      if (originalUploadDir === undefined) {
        delete process.env.UPLOAD_DIR;
      } else {
        process.env.UPLOAD_DIR = originalUploadDir;
      }
      if (originalPresignTtl === undefined) {
        delete process.env.S3_VIDEO_PRESIGN_TTL_SECONDS;
      } else {
        process.env.S3_VIDEO_PRESIGN_TTL_SECONDS = originalPresignTtl;
      }
      if (originalMediaCdnUrl === undefined) {
        delete process.env.MEDIA_CDN_URL;
      } else {
        process.env.MEDIA_CDN_URL = originalMediaCdnUrl;
      }
      if (originalMediaCdnSecret === undefined) {
        delete process.env.MEDIA_CDN_SIGNING_SECRET;
      } else {
        process.env.MEDIA_CDN_SIGNING_SECRET = originalMediaCdnSecret;
      }
    });

    it("stocke le fallback disque local hors de public/ par défaut", () => {
      delete process.env.UPLOAD_DIR;
      const dir = getUploadsBaseDir();
      expect(dir).toBe(path.join(process.cwd(), ".uploads"));
      expect(dir.includes(`${path.sep}public${path.sep}`)).toBe(false);
    });

    it("borne la durée des URLs présignées vidéo entre 60s et 3600s (défaut 180s)", () => {
      delete process.env.S3_VIDEO_PRESIGN_TTL_SECONDS;
      expect(getVideoPresignTtlSeconds()).toBe(DEFAULT_VIDEO_PRESIGN_TTL_SECONDS);
      expect(getVideoPresignTtlSeconds()).toBe(180);

      process.env.S3_VIDEO_PRESIGN_TTL_SECONDS = "30";
      expect(getVideoPresignTtlSeconds()).toBe(60);

      process.env.S3_VIDEO_PRESIGN_TTL_SECONDS = "7200";
      expect(getVideoPresignTtlSeconds()).toBe(3600);

      process.env.S3_VIDEO_PRESIGN_TTL_SECONDS = "1800";
      expect(getVideoPresignTtlSeconds()).toBe(1800);
    });

    it("génère une URL signée HMAC-SHA256 valide pour le Cloudflare Worker CDN", () => {
      delete process.env.MEDIA_CDN_URL;
      delete process.env.MEDIA_CDN_SIGNING_SECRET;
      expect(isMediaCdnEnabled()).toBe(false);

      process.env.MEDIA_CDN_URL = "https://media.terangascool.com/";
      process.env.MEDIA_CDN_SIGNING_SECRET = "super_secret_test_key";
      expect(isMediaCdnEnabled()).toBe(true);

      const signed = createSignedMediaCdnUrl({
        bucket: "cours-videos",
        key: "maths/lecon 1.mp4",
        expiresInSeconds: 1800,
        nowSeconds: 1700000000,
      });

      const parsed = new URL(signed);
      expect(parsed.origin).toBe("https://media.terangascool.com");
      expect(parsed.pathname).toBe("/cours-videos/maths/lecon%201.mp4");
      expect(parsed.searchParams.get("exp")).toBe("1700001800");
      expect(parsed.searchParams.get("sig")).toMatch(/^[a-f0-9]{64}$/);
    });

    it("bloque l'ouverture directe dans un onglet ou cross-site sur cours-videos", () => {
      expect(
        isBlockedDirectMediaAccess(
          "cours-videos",
          new Headers({
            "sec-fetch-site": "none",
            "sec-fetch-mode": "navigate",
            "sec-fetch-dest": "document",
          })
        )
      ).toBe(true);

      expect(
        isBlockedDirectMediaAccess(
          "cours-videos",
          new Headers({
            "sec-fetch-site": "cross-site",
            "sec-fetch-mode": "no-cors",
            "sec-fetch-dest": "video",
          })
        )
      ).toBe(true);
    });

    it("autorise la lecture légitime dans <video> et PdfViewer sur cours-videos", () => {
      expect(
        isBlockedDirectMediaAccess(
          "cours-videos",
          new Headers({
            "sec-fetch-site": "same-origin",
            "sec-fetch-mode": "no-cors",
            "sec-fetch-dest": "video",
          })
        )
      ).toBe(false);

      expect(
        isBlockedDirectMediaAccess(
          "cours-videos",
          new Headers({
            "sec-fetch-site": "same-origin",
            "sec-fetch-mode": "cors",
            "sec-fetch-dest": "empty",
          })
        )
      ).toBe(false);
    });

    it("n'impacte pas les téléchargements légitimes de la bibliothèque, devoirs et pièces jointes", () => {
      const navHeaders = new Headers({
        "sec-fetch-site": "same-origin",
        "sec-fetch-mode": "navigate",
        "sec-fetch-dest": "document",
      });
      expect(isBlockedDirectMediaAccess("bibliotheque-pdf", navHeaders)).toBe(false);
      expect(isBlockedDirectMediaAccess("devoirs-eleves", navHeaders)).toBe(false);
      expect(isBlockedDirectMediaAccess("pieces-jointes", navHeaders)).toBe(false);
    });
  });
});
