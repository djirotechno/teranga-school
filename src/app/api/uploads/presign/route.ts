import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  createPresignedUploadUrl,
  getMimeTypeForFilename,
  isS3Enabled,
  isValidBucket,
  sanitizeSubPath,
  validateUploadMetadata,
} from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const presignSchema = z.object({
  bucket: z.string().min(1),
  filename: z.string().trim().min(1).max(255),
  size: z.number().int().positive(),
  contentType: z.string().trim().max(150).optional(),
  prefix: z.string().trim().max(200).optional(),
});

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = presignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Paramètres d'upload invalides." },
        { status: 400 }
      );
    }

    const { bucket, filename, size, contentType, prefix } = parsed.data;
    if (!isValidBucket(bucket)) {
      return NextResponse.json(
        { error: "Espace de stockage invalide." },
        { status: 400 }
      );
    }

    if (
      (bucket === "cours-videos" || bucket === "bibliotheque-pdf") &&
      profile.role === "eleve"
    ) {
      return NextResponse.json(
        { error: "Seuls les enseignants et administrateurs peuvent déposer des cours." },
        { status: 403 }
      );
    }

    const validationError = validateUploadMetadata(bucket, filename, size);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    if (!isS3Enabled()) {
      return NextResponse.json({ mode: "local" as const });
    }

    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const rawKey = prefix
      ? `${prefix}/${Date.now()}-${safeName}`
      : `${profile.id}/${Date.now()}-${safeName}`;
    const safeKey = sanitizeSubPath(rawKey);
    if (!safeKey) {
      return NextResponse.json(
        { error: "Chemin de destination invalide." },
        { status: 400 }
      );
    }

    const resolvedContentType = contentType || getMimeTypeForFilename(filename);
    const signed = await createPresignedUploadUrl({
      bucket,
      key: safeKey,
      contentType: resolvedContentType,
      expiresInSeconds: 900,
    });

    return NextResponse.json({
      mode: "s3" as const,
      uploadUrl: signed.uploadUrl,
      publicUrl: signed.publicUrl,
      path: `${signed.bucket}/${signed.key}`,
      contentType: resolvedContentType,
    });
  } catch (err) {
    console.error("[POST /api/uploads/presign]", err);
    return NextResponse.json(
      { error: "Impossible de préparer l'envoi du fichier." },
      { status: 500 }
    );
  }
}
