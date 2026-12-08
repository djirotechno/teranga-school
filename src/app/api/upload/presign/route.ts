import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth-guard";
import {
  STORAGE_BUCKETS,
  createPresignedUploadUrl,
  type StorageBucket,
} from "@/lib/storage";

const TEACHER_ONLY_BUCKETS: StorageBucket[] = [
  "cours-videos",
  "bibliotheque-pdf",
];

const ALLOWED_MIME_PREFIXES: Record<StorageBucket, string[]> = {
  avatars: ["image/jpeg", "image/png", "image/webp"],
  "cours-videos": ["video/mp4", "video/webm", "application/pdf"],
  "bibliotheque-pdf": ["application/pdf"],
  "devoirs-eleves": [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  "notes-vocales": ["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp4", "audio/wav"],
  "pieces-jointes": [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
};

const MAX_BYTES_BY_BUCKET: Record<StorageBucket, number> = {
  avatars: 5 * 1024 * 1024, // 5 Mo
  "cours-videos": 500 * 1024 * 1024, // 500 Mo
  "bibliotheque-pdf": 50 * 1024 * 1024, // 50 Mo
  "devoirs-eleves": 20 * 1024 * 1024, // 20 Mo
  "notes-vocales": 10 * 1024 * 1024, // 10 Mo
  "pieces-jointes": 15 * 1024 * 1024, // 15 Mo
};

const presignSchema = z.object({
  bucket: z.enum(STORAGE_BUCKETS),
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(3).max(120),
  sizeBytes: z.number().int().positive(),
});

function sanitizeFileName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
}

export async function POST(request: Request) {
  const { profile, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = presignSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Paramètres d'upload invalides.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { bucket, fileName, contentType, sizeBytes } = parsed.data;

  // Contrôle d'accès par rôle sur les buckets pédagogiques
  if (
    TEACHER_ONLY_BUCKETS.includes(bucket) &&
    profile.role !== "enseignant" &&
    profile.role !== "admin"
  ) {
    return NextResponse.json(
      { error: "Seuls les enseignants et administrateurs peuvent publier dans ce bucket." },
      { status: 403 }
    );
  }

  if (!ALLOWED_MIME_PREFIXES[bucket].includes(contentType)) {
    return NextResponse.json(
      { error: `Type de fichier non autorisé (${contentType}) pour ${bucket}.` },
      { status: 400 }
    );
  }

  if (sizeBytes > MAX_BYTES_BY_BUCKET[bucket]) {
    return NextResponse.json(
      { error: "Fichier trop volumineux pour cette catégorie." },
      { status: 413 }
    );
  }

  const safeName = sanitizeFileName(fileName);
  const key = `${profile.id}/${Date.now()}-${safeName}`;

  try {
    const result = await createPresignedUploadUrl({
      bucket,
      key,
      contentType,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("[Storage Presign] Erreur :", error);
    return NextResponse.json(
      { error: "Impossible de générer l'URL d'upload." },
      { status: 500 }
    );
  }
}
