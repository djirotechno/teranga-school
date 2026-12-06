import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  createPresignedDownloadUrl,
  isS3Enabled,
  isValidBucket,
  readUploadedFile,
} from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { path: rawSegments } = await context.params;
  if (!rawSegments || rawSegments.length < 2) {
    return NextResponse.json({ error: "Chemin de fichier invalide." }, { status: 400 });
  }

  const [bucket, ...fileSegments] = rawSegments;
  if (!isValidBucket(bucket)) {
    return NextResponse.json({ error: "Espace de stockage inconnu." }, { status: 400 });
  }

  // Contrôle d'accès strict sur les copies d'élèves : seul l'élève propriétaire, un enseignant ou un admin peut y accéder
  if (bucket === "devoirs-eleves" && profile.role === "eleve") {
    const ownerId = fileSegments[0];
    if (ownerId !== profile.id) {
      return NextResponse.json(
        { error: "Accès interdit à la copie d'un autre élève." },
        { status: 403 }
      );
    }
  }

  // Pour les vidéos et notes vocales sur RustFS/S3 : redirection 302 vers une URL présignée (15 min)
  // Caddy + RustFS gèrent nativement le streaming HTTP Range (206 Partial Content) sans consommer la RAM de Node.js.
  if (
    (bucket === "cours-videos" || bucket === "notes-vocales") &&
    isS3Enabled()
  ) {
    const safeKey = fileSegments
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s !== "." && s !== "..")
      .join("/");
    if (safeKey) {
      const signedUrl = await createPresignedDownloadUrl({
        bucket,
        key: safeKey,
        expiresInSeconds: 900,
      });
      return NextResponse.redirect(signedUrl, {
        status: 302,
        headers: {
          "Cache-Control": "private, no-store",
        },
      });
    }
  }

  const file = await readUploadedFile(bucket, fileSegments);
  if (!file) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  return new Response(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(file.size),
      "Cache-Control":
        bucket === "devoirs-eleves"
          ? "private, max-age=300"
          : "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
