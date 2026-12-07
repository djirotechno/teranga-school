import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  createPresignedDownloadUrl,
  getMimeTypeForFilename,
  getUploadsBaseDir,
  isS3Enabled,
  isValidBucket,
  readUploadedFile,
} from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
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

  const safeSegments = fileSegments
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "." && s !== ".." && !s.includes("\\"));

  if (safeSegments.length === 0) {
    return NextResponse.json({ error: "Chemin de fichier invalide." }, { status: 400 });
  }

  const filename = safeSegments[safeSegments.length - 1];

  // Pour les vidéos et notes vocales sur RustFS/S3 : redirection 302 vers une URL présignée (15 min)
  // Caddy + RustFS gèrent nativement le streaming HTTP Range (206 Partial Content) sans consommer la RAM de Node.js.
  if (
    (bucket === "cours-videos" || bucket === "notes-vocales") &&
    isS3Enabled()
  ) {
    const safeKey = safeSegments.join("/");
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

  // En mode disque local (dev/fallback) : streaming natif avec support HTTP Range (206 Partial Content)
  // indispensable pour le seeking vidéo/audio (<video> / <audio>) sans charger tout le fichier en RAM.
  if (!isS3Enabled()) {
    const bucketRoot = path.resolve(getUploadsBaseDir(), bucket);
    const fullPath = path.resolve(bucketRoot, ...safeSegments);
    if (!fullPath.startsWith(bucketRoot + path.sep)) {
      return NextResponse.json({ error: "Chemin de fichier invalide." }, { status: 400 });
    }

    let fileStat;
    try {
      fileStat = await stat(fullPath);
      if (!fileStat.isFile()) {
        return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
      }
    } catch {
      return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
    }

    const totalSize = fileStat.size;
    const mimeType = getMimeTypeForFilename(filename, bucket);
    const rangeHeader = request.headers.get("range");
    const commonHeaders: Record<string, string> = {
      "Content-Type": mimeType,
      "Accept-Ranges": "bytes",
      "Cache-Control":
        bucket === "devoirs-eleves"
          ? "private, max-age=300"
          : "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    };

    if (mimeType === "application/pdf") {
      commonHeaders["Content-Disposition"] = `inline; filename="${filename.replace(/"/g, "")}"`;
    }

    if (rangeHeader) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
      if (!match) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Number.parseInt(match[2], 10) : totalSize - 1;

      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        end >= totalSize ||
        start > end
      ) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${totalSize}` },
        });
      }

      const chunkSize = end - start + 1;
      const nodeStream = createReadStream(fullPath, { start, end });
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;

      return new Response(webStream, {
        status: 206,
        headers: {
          ...commonHeaders,
          "Content-Range": `bytes ${start}-${end}/${totalSize}`,
          "Content-Length": String(chunkSize),
        },
      });
    }

    const nodeStream = createReadStream(fullPath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;
    return new Response(webStream, {
      status: 200,
      headers: {
        ...commonHeaders,
        "Content-Length": String(totalSize),
      },
    });
  }

  // Mode S3 pour PDF, avatars, devoirs-eleves : lecture proxy authentifiée
  const file = await readUploadedFile(bucket, safeSegments);
  if (!file) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const headers: Record<string, string> = {
    "Content-Type": file.mimeType,
    "Content-Length": String(file.size),
    "Accept-Ranges": "bytes",
    "Cache-Control":
      bucket === "devoirs-eleves"
        ? "private, max-age=300"
        : "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };

  if (file.mimeType === "application/pdf") {
    headers["Content-Disposition"] = `inline; filename="${filename.replace(/"/g, "")}"`;
  }

  return new Response(new Uint8Array(file.buffer), {
    status: 200,
    headers,
  });
}
