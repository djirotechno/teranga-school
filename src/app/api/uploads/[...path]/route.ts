import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { conversations, exercices, soumissionsExercices } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth-guard";
import { canAccessVideoByMediaPath } from "@/lib/subscription-access";
import {
  createPresignedDownloadUrl,
  createSignedMediaCdnUrl,
  getMimeTypeForFilename,
  getUploadsBaseDir,
  getVideoPresignTtlSeconds,
  isBlockedDirectMediaAccess,
  isMediaCdnEnabled,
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

  // Bloque l'ouverture directe dans un onglet (barre d'adresse) ou cross-site des cours protégés
  if (isBlockedDirectMediaAccess(bucket, request.headers)) {
    return NextResponse.json(
      {
        error:
          "Accès direct par URL interdit. Consultez ce cours depuis l'application Téranga S'cool.",
      },
      { status: 403 }
    );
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

  // Contrôle d'accès strict sur les pièces jointes de messagerie :
  // seuls les deux participants de la conversation (ou admin) peuvent y accéder.
  if (bucket === "pieces-jointes" && fileSegments[0] === "chat" && fileSegments[1]) {
    const convId = fileSegments[1];
    if (profile.role !== "admin") {
      if (!z.string().uuid().safeParse(convId).success) {
        return NextResponse.json({ error: "Accès interdit à cette pièce jointe." }, { status: 403 });
      }
      const [conv] = await db
        .select({ eleveId: conversations.eleveId, enseignantId: conversations.enseignantId })
        .from(conversations)
        .where(eq(conversations.id, convId))
        .limit(1);
      if (!conv || (conv.eleveId !== profile.id && conv.enseignantId !== profile.id)) {
        return NextResponse.json({ error: "Accès interdit à cette pièce jointe." }, { status: 403 });
      }
    }
  }

  const safeSegments = fileSegments
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s !== "." && s !== ".." && !s.includes("\\"));

  if (safeSegments.length === 0) {
    return NextResponse.json({ error: "Chemin de fichier invalide." }, { status: 400 });
  }

  const filename = safeSegments[safeSegments.length - 1];

  // Contrôle strict sur les corrigés PDF d'exercices :
  // un élève peut ouvrir le fichier de correction dès qu'il a déposé sa réponse ('envoye' ou 'corrige').
  if (
    bucket === "bibliotheque-pdf" &&
    safeSegments[0] === "exercices-corriges" &&
    profile.role === "eleve"
  ) {
    const expectedUrl = `/api/uploads/bibliotheque-pdf/${safeSegments.join("/")}`;
    const [exoRow] = await db
      .select({ id: exercices.id })
      .from(exercices)
      .where(eq(exercices.correctionFichierUrl, expectedUrl))
      .limit(1);

    if (!exoRow) {
      return NextResponse.json(
        { error: "Accès interdit à ce fichier de correction." },
        { status: 403 }
      );
    }

    const [submittedRow] = await db
      .select({ id: soumissionsExercices.id })
      .from(soumissionsExercices)
      .where(
        and(
          eq(soumissionsExercices.exerciceId, exoRow.id),
          eq(soumissionsExercices.eleveId, profile.id),
          inArray(soumissionsExercices.statut, ["envoye", "corrige"])
        )
      )
      .limit(1);

    if (!submittedRow) {
      return NextResponse.json(
        {
          error:
            "La correction officielle sera accessible dès que vous aurez déposé votre réponse.",
          code: "CORRECTION_LOCKED",
        },
        { status: 403 }
      );
    }
  }

  // Contrôle d'abonnement sur les vidéos de cours (1 vidéo gratuite par matière pour les élèves non abonnés)
  if (bucket === "cours-videos" && profile.role === "eleve") {
    const mediaPath = `/api/uploads/cours-videos/${safeSegments.join("/")}`;
    const allowed = await canAccessVideoByMediaPath(
      profile.id,
      profile.role,
      mediaPath
    );
    if (!allowed) {
      return NextResponse.json(
        {
          error:
            "Abonnement requis pour accéder à cette vidéo. Une vidéo gratuite est offerte par matière.",
          code: "SUBSCRIPTION_REQUIRED",
        },
        { status: 403 }
      );
    }
  }

  // Pour les vidéos lourdes sur R2/RustFS :
  // - Si le Cloudflare Worker CDN protégé est configuré (MEDIA_CDN_URL + MEDIA_CDN_SIGNING_SECRET),
  //   redirection 302 vers une URL HMAC signée servie depuis le cache Edge Cloudflare (rapide au Sénégal).
  // - Sinon, redirection 302 vers une URL présignée S3 directe.
  if (bucket === "cours-videos" && isS3Enabled()) {
    const safeKey = safeSegments.join("/");
    const expiresInSeconds = getVideoPresignTtlSeconds();
    const targetUrl = isMediaCdnEnabled()
      ? createSignedMediaCdnUrl({
          bucket,
          key: safeKey,
          expiresInSeconds,
        })
      : await createPresignedDownloadUrl({
          bucket,
          key: safeKey,
          expiresInSeconds,
        });
    return NextResponse.redirect(targetUrl, {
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

  // Mode S3 pour notes vocales, pièces jointes, PDF, avatars, devoirs-eleves :
  // lecture proxy authentifiée same-origin avec support HTTP Range (206 Partial Content).
  const file = await readUploadedFile(bucket, safeSegments);
  if (!file) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const mimeType =
    bucket === "notes-vocales"
      ? getMimeTypeForFilename(filename, bucket)
      : file.mimeType;

  const baseHeaders: Record<string, string> = {
    "Content-Type": mimeType,
    "Accept-Ranges": "bytes",
    "Cache-Control":
      bucket === "devoirs-eleves" || bucket === "pieces-jointes"
        ? "private, max-age=300"
        : "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };

  if (mimeType === "application/pdf") {
    baseHeaders["Content-Disposition"] = `inline; filename="${filename.replace(/"/g, "")}"`;
  }

  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
    if (!match) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${file.size}` },
      });
    }

    const start = match[1] ? Number.parseInt(match[1], 10) : 0;
    const end = match[2] ? Number.parseInt(match[2], 10) : file.size - 1;

    if (
      Number.isNaN(start) ||
      Number.isNaN(end) ||
      start < 0 ||
      end >= file.size ||
      start > end
    ) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${file.size}` },
      });
    }

    const slice = file.buffer.subarray(start, end + 1);
    return new Response(new Uint8Array(slice), {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${file.size}`,
        "Content-Length": String(slice.byteLength),
      },
    });
  }

  return new Response(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(file.size),
    },
  });
}
