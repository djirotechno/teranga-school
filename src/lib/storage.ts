import { createHmac } from "node:crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const STORAGE_BUCKETS = [
  "avatars",
  "cours-videos",
  "bibliotheque-pdf",
  "devoirs-eleves",
  "notes-vocales",
  "pieces-jointes",
] as const;

export type StorageBucket = (typeof STORAGE_BUCKETS)[number];

export const ALL_STORAGE_BUCKETS: StorageBucket[] = [...STORAGE_BUCKETS];

const PUBLIC_BUCKETS = new Set<StorageBucket>([
  "avatars",
  "cours-videos",
  "bibliotheque-pdf",
]);

const BUCKET_RULES: Record<
  StorageBucket,
  { maxBytes: number; allowedExtensions: string[] }
> = {
  avatars: {
    maxBytes: 5 * 1024 * 1024,
    allowedExtensions: ["jpg", "jpeg", "png", "webp"],
  },
  "devoirs-eleves": {
    maxBytes: 20 * 1024 * 1024,
    allowedExtensions: ["pdf", "jpg", "jpeg", "png", "webp", "doc", "docx"],
  },
  "cours-videos": {
    maxBytes: 500 * 1024 * 1024,
    allowedExtensions: ["mp4", "webm", "pdf"],
  },
  "bibliotheque-pdf": {
    maxBytes: 50 * 1024 * 1024,
    allowedExtensions: ["pdf"],
  },
  "notes-vocales": {
    maxBytes: 10 * 1024 * 1024,
    allowedExtensions: ["webm", "ogg", "mp3", "m4a", "wav"],
  },
  "pieces-jointes": {
    maxBytes: 15 * 1024 * 1024,
    allowedExtensions: ["pdf", "jpg", "jpeg", "png", "webp", "doc", "docx"],
  },
};

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  mp4: "video/mp4",
  webm: "video/webm",
  ogg: "audio/ogg",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
};

const globalForStorage = globalThis as unknown as {
  terangaS3Client?: S3Client;
  terangaS3PublicSigner?: S3Client;
  terangaCheckedBuckets?: Set<string>;
};

const checkedBuckets =
  globalForStorage.terangaCheckedBuckets ?? new Set<string>();
if (!globalForStorage.terangaCheckedBuckets) {
  globalForStorage.terangaCheckedBuckets = checkedBuckets;
}

export function isS3Enabled(): boolean {
  if (process.env.S3_STORAGE_DRIVER === "local") return false;
  return Boolean(
    process.env.S3_ENDPOINT &&
      process.env.S3_ACCESS_KEY &&
      process.env.S3_SECRET_KEY
  );
}

export function getS3Client(): S3Client {
  if (!globalForStorage.terangaS3Client) {
    globalForStorage.terangaS3Client = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "us-east-1",
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY ?? "",
        secretAccessKey: process.env.S3_SECRET_KEY ?? "",
      },
      // Requis pour RustFS et tout stockage S3 auto-hébergé
      forcePathStyle: true,
    });
  }
  return globalForStorage.terangaS3Client;
}

/**
 * Client S3 dédié uniquement à la signature d'URLs présignées destinées au navigateur.
 * Utilise S3_PUBLIC_URL (ex. https://media.terangascool.com) afin que la signature SigV4
 * corresponde au header Host envoyé par le navigateur via Caddy.
 */
export function getS3PublicSignerClient(): S3Client {
  if (!globalForStorage.terangaS3PublicSigner) {
    globalForStorage.terangaS3PublicSigner = new S3Client({
      endpoint: process.env.S3_PUBLIC_URL || process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "us-east-1",
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY ?? "",
        secretAccessKey: process.env.S3_SECRET_KEY ?? "",
      },
      forcePathStyle: true,
    });
  }
  return globalForStorage.terangaS3PublicSigner;
}

export async function ensureBucketExists(bucket: StorageBucket): Promise<void> {
  if (!isS3Enabled() || checkedBuckets.has(bucket)) return;
  const s3 = getS3Client();

  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    checkedBuckets.add(bucket);
  } catch (err) {
    const status =
      (err as { $metadata?: { httpStatusCode?: number } })?.$metadata
        ?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status === 404 || name === "NotFound" || name === "NoSuchBucket") {
      try {
        await s3.send(new CreateBucketCommand({ Bucket: bucket }));
      } catch (createErr) {
        const createName = (createErr as { name?: string })?.name;
        if (
          createName !== "BucketAlreadyOwnedByYou" &&
          createName !== "BucketAlreadyExists"
        ) {
          throw createErr;
        }
      }
      checkedBuckets.add(bucket);
      return;
    }
    throw err;
  }
}

export async function createPresignedUploadUrl(params: {
  bucket: StorageBucket;
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{
  uploadUrl: string;
  publicUrl: string;
  bucket: StorageBucket;
  key: string;
}> {
  if (!isS3Enabled()) {
    throw new Error(
      "Stockage S3 RustFS non configuré (S3_ENDPOINT, S3_ACCESS_KEY, S3_SECRET_KEY requis)."
    );
  }

  await ensureBucketExists(params.bucket);
  const s3 = getS3PublicSignerClient();
  const command = new PutObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(s3, command, {
    expiresIn: params.expiresInSeconds ?? 300,
  });

  const relativePath = `${params.bucket}/${params.key}`;
  const publicBase = process.env.S3_PUBLIC_URL?.replace(/\/$/, "");
  const useDirectPublicUrl =
    Boolean(publicBase) &&
    process.env.S3_DIRECT_PUBLIC_URLS === "true" &&
    PUBLIC_BUCKETS.has(params.bucket);

  return {
    uploadUrl,
    publicUrl: useDirectPublicUrl
      ? `${publicBase}/${relativePath}`
      : `/api/uploads/${relativePath}`,
    bucket: params.bucket,
    key: params.key,
  };
}

export async function createPresignedDownloadUrl(params: {
  bucket: StorageBucket;
  key: string;
  expiresInSeconds?: number;
}): Promise<string> {
  if (!isS3Enabled()) {
    return `/api/uploads/${params.bucket}/${params.key}`;
  }
  const s3 = getS3PublicSignerClient();
  const command = new GetObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
  });
  return getSignedUrl(s3, command, {
    expiresIn: params.expiresInSeconds ?? 900,
  });
}

export const DEFAULT_VIDEO_PRESIGN_TTL_SECONDS = 180;
export const MAX_VIDEO_PRESIGN_TTL_SECONDS = 3600;

export function getVideoPresignTtlSeconds(): number {
  const raw = Number.parseInt(process.env.S3_VIDEO_PRESIGN_TTL_SECONDS ?? "", 10);
  if (!Number.isFinite(raw)) return DEFAULT_VIDEO_PRESIGN_TTL_SECONDS;
  return Math.max(60, Math.min(MAX_VIDEO_PRESIGN_TTL_SECONDS, raw));
}

export function isMediaCdnEnabled(): boolean {
  return Boolean(
    process.env.MEDIA_CDN_URL?.trim() &&
      process.env.MEDIA_CDN_SIGNING_SECRET?.trim()
  );
}

/**
 * Génère une URL signée HMAC-SHA256 vers le Cloudflare Worker CDN protégé
 * (ex. https://media.terangascool.com/cours-videos/... ?exp=...&sig=...).
 * Permet de bénéficier du cache Edge Cloudflare (avec HTTP Range 206)
 * tout en gardant un accès authentifié et temporaire.
 */
export function createSignedMediaCdnUrl(params: {
  bucket: StorageBucket;
  key: string;
  expiresInSeconds?: number;
  nowSeconds?: number;
}): string {
  const baseUrl = process.env.MEDIA_CDN_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.MEDIA_CDN_SIGNING_SECRET?.trim();
  if (!baseUrl || !secret) {
    throw new Error(
      "CDN média non configuré (MEDIA_CDN_URL et MEDIA_CDN_SIGNING_SECRET requis)."
    );
  }

  const encodedKey = params.key
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  const pathname = `/${params.bucket}/${encodedKey}`;
  const ttl = params.expiresInSeconds ?? getVideoPresignTtlSeconds();
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const exp = now + ttl;

  const sig = createHmac("sha256", secret)
    .update(`${pathname}:${exp}`)
    .digest("hex");

  return `${baseUrl}${pathname}?exp=${exp}&sig=${sig}`;
}

/**
 * Empêche l'ouverture directe dans un onglet (barre d'adresse) ou cross-site
 * des médias de cours protégés (`cours-videos` : vidéos et cours PDF en lecture seule).
 * Les lecteurs internes envoient `Sec-Fetch-Dest: video` (<video>) ou `empty` (fetch PdfViewer).
 */
export function isBlockedDirectMediaAccess(
  bucket: StorageBucket,
  headers: Pick<Headers, "get">
): boolean {
  if (bucket !== "cours-videos") {
    return false;
  }

  const fetchSite = headers.get("sec-fetch-site")?.toLowerCase().trim() ?? "";
  const fetchMode = headers.get("sec-fetch-mode")?.toLowerCase().trim() ?? "";
  const fetchDest = headers.get("sec-fetch-dest")?.toLowerCase().trim() ?? "";

  if (fetchSite === "cross-site") {
    return true;
  }

  if (fetchMode === "navigate" || fetchDest === "document") {
    return true;
  }

  return false;
}

export function getUploadsBaseDir(): string {
  return process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : path.join(process.cwd(), ".uploads");
}

export function isValidBucket(value: string): value is StorageBucket {
  return value in BUCKET_RULES;
}

export function getMimeTypeForFilename(
  filename: string,
  bucket?: StorageBucket
): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "webm" && bucket === "notes-vocales") {
    return "audio/webm";
  }
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function getBucketRule(bucket: StorageBucket): {
  maxBytes: number;
  allowedExtensions: string[];
} {
  return BUCKET_RULES[bucket];
}

export function validateUploadMetadata(
  bucket: StorageBucket,
  filename: string,
  size: number
): string | null {
  const rule = BUCKET_RULES[bucket];
  if (!Number.isFinite(size) || size <= 0) {
    return "Le fichier sélectionné est vide.";
  }
  if (size > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / (1024 * 1024));
    return `Fichier trop lourd (maximum ${maxMb} Mo).`;
  }
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (!rule.allowedExtensions.includes(ext)) {
    return `Format non autorisé (.${ext || "?"}). Formats acceptés : ${rule.allowedExtensions.join(", ")}.`;
  }
  return null;
}

export function validateUploadFile(bucket: StorageBucket, file: File): string | null {
  return validateUploadMetadata(bucket, file.name, file.size);
}

export function parseStoredFileUrl(
  url: string | null | undefined
): { bucket: StorageBucket; key: string } | null {
  if (!url) return null;
  let relative = "";

  if (url.startsWith("/api/uploads/")) {
    relative = url.slice("/api/uploads/".length);
  } else {
    const publicBase = process.env.S3_PUBLIC_URL?.replace(/\/$/, "");
    if (publicBase && url.startsWith(`${publicBase}/`)) {
      relative = url.slice(publicBase.length + 1);
    } else {
      return null;
    }
  }

  const clean = relative.split("?")[0].split("#")[0];
  const slashIdx = clean.indexOf("/");
  if (slashIdx <= 0) return null;

  const maybeBucket = clean.slice(0, slashIdx);
  const key = decodeURIComponent(clean.slice(slashIdx + 1));
  if (!isValidBucket(maybeBucket) || !key) return null;

  return { bucket: maybeBucket, key };
}

export function sanitizeSubPath(subPath: string): string {
  return subPath
    .replace(/\\/g, "/")
    .split("/")
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .map((segment) => segment.replace(/[^a-zA-Z0-9._-]/g, "_"))
    .join("/");
}

export async function saveUploadedFile(
  bucket: StorageBucket,
  subPath: string,
  file: File
): Promise<{ url: string; relativePath: string }> {
  const safeSubPath = sanitizeSubPath(subPath);
  if (!safeSubPath) {
    throw new Error("Chemin de fichier invalide.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const mimeType =
    bucket === "notes-vocales"
      ? getMimeTypeForFilename(file.name, bucket)
      : file.type || getMimeTypeForFilename(file.name, bucket);
  const relativePath = `${bucket}/${safeSubPath}`;

  if (isS3Enabled()) {
    await ensureBucketExists(bucket);
    const s3 = getS3Client();
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: safeSubPath,
        Body: buffer,
        ContentType: mimeType,
      })
    );

    const publicBase = process.env.S3_PUBLIC_URL?.replace(/\/$/, "");
    const useDirectPublicUrl =
      Boolean(publicBase) &&
      process.env.S3_DIRECT_PUBLIC_URLS === "true" &&
      PUBLIC_BUCKETS.has(bucket);

    return {
      url: useDirectPublicUrl
        ? `${publicBase}/${relativePath}`
        : `/api/uploads/${relativePath}`,
      relativePath,
    };
  }

  // Fallback disque local (dev sans conteneur RustFS)
  const uploadsRoot = path.join(getUploadsBaseDir(), bucket);
  const fullPath = path.resolve(uploadsRoot, safeSubPath);

  if (!fullPath.startsWith(path.resolve(uploadsRoot) + path.sep)) {
    throw new Error("Chemin de fichier invalide.");
  }

  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, buffer);

  return {
    url: `/api/uploads/${relativePath}`,
    relativePath,
  };
}

export async function readUploadedFile(
  bucket: StorageBucket,
  segments: string[]
): Promise<{ buffer: Buffer; mimeType: string; size: number } | null> {
  const safeSegments = segments.filter(
    (s) => s && s !== "." && s !== ".." && !s.includes("\\")
  );
  if (safeSegments.length === 0) return null;

  const key = safeSegments.join("/");
  const filename = safeSegments[safeSegments.length - 1];

  if (isS3Enabled()) {
    try {
      const s3 = getS3Client();
      const res = await s3.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        })
      );
      if (!res.Body) return null;
      const bytes = await res.Body.transformToByteArray();
      const buffer = Buffer.from(bytes);
      return {
        buffer,
        mimeType: res.ContentType || getMimeTypeForFilename(filename, bucket),
        size: buffer.byteLength,
      };
    } catch {
      return null;
    }
  }

  // Fallback disque local
  const bucketRoot = path.resolve(getUploadsBaseDir(), bucket);
  const fullPath = path.resolve(bucketRoot, ...safeSegments);
  if (!fullPath.startsWith(bucketRoot + path.sep)) {
    return null;
  }

  try {
    const fileStat = await stat(fullPath);
    if (!fileStat.isFile()) return null;
    const buffer = await readFile(fullPath);
    return {
      buffer,
      mimeType: getMimeTypeForFilename(filename, bucket),
      size: fileStat.size,
    };
  } catch {
    return null;
  }
}

export async function deleteUploadedFile(
  bucket: StorageBucket,
  subPath: string
): Promise<void> {
  const safeSubPath = sanitizeSubPath(subPath);
  if (!safeSubPath) return;

  if (isS3Enabled()) {
    const s3 = getS3Client();
    await s3.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: safeSubPath,
      })
    );
    return;
  }

  const bucketRoot = path.resolve(getUploadsBaseDir(), bucket);
  const fullPath = path.resolve(bucketRoot, safeSubPath);
  if (!fullPath.startsWith(bucketRoot + path.sep)) return;
  await unlink(fullPath).catch(() => {});
}
