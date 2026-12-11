import { describe, expect, it } from "vitest";
import {
  getMimeTypeForFilename,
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
});
