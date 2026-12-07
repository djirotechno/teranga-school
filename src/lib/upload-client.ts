import type { StorageBucket } from "@/lib/storage";

export interface UploadProgressInfo {
  loaded: number;
  total: number;
  percent: number;
}

export interface UploadMediaResult {
  url: string;
  path: string;
  name: string;
  size: number;
  mode: "s3" | "local";
}

interface PresignS3Response {
  mode: "s3";
  uploadUrl: string;
  publicUrl: string;
  path: string;
  contentType: string;
}

interface PresignLocalResponse {
  mode: "local";
}

type PresignResponse = PresignS3Response | PresignLocalResponse;

function xhrUpload(params: {
  method: "PUT" | "POST";
  url: string;
  body: Document | XMLHttpRequestBodyInit;
  headers?: Record<string, string>;
  withCredentials?: boolean;
  onProgress?: (info: UploadProgressInfo) => void;
  signal?: AbortSignal;
}): Promise<{ status: number; responseText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(params.method, params.url, true);

    if (params.withCredentials) {
      xhr.withCredentials = true;
    }

    if (params.headers) {
      for (const [k, v] of Object.entries(params.headers)) {
        xhr.setRequestHeader(k, v);
      }
    }

    xhr.upload.onprogress = (evt) => {
      if (!evt.lengthComputable || !params.onProgress) return;
      const percent = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
      params.onProgress({
        loaded: evt.loaded,
        total: evt.total,
        percent,
      });
    };

    xhr.onload = () => {
      resolve({ status: xhr.status, responseText: xhr.responseText ?? "" });
    };

    xhr.onerror = () => {
      reject(new Error("Erreur réseau pendant le transfert du fichier."));
    };

    xhr.onabort = () => {
      reject(new Error("Envoi annulé."));
    };

    if (params.signal) {
      if (params.signal.aborted) {
        xhr.abort();
        return;
      }
      params.signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }

    xhr.send(params.body);
  });
}

export async function uploadMediaFile(params: {
  file: File;
  bucket: StorageBucket;
  prefix?: string;
  onProgress?: (info: UploadProgressInfo) => void;
  signal?: AbortSignal;
}): Promise<UploadMediaResult> {
  const { file, bucket, prefix, onProgress, signal } = params;

  const presignRes = await fetch("/api/uploads/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    signal,
    body: JSON.stringify({
      bucket,
      filename: file.name,
      size: file.size,
      contentType: file.type || undefined,
      prefix: prefix || undefined,
    }),
  });

  const presignJson = (await presignRes.json().catch(() => ({}))) as Partial<PresignResponse> & {
    error?: string;
  };

  if (!presignRes.ok) {
    throw new Error(presignJson.error ?? "Impossible de préparer l'envoi du fichier.");
  }

  // 1. Mode S3 / RustFS : PUT direct vers l'URL présignée (aucune charge RAM Node.js, jusqu'à 500 Mo)
  if (presignJson.mode === "s3" && presignJson.uploadUrl && presignJson.publicUrl) {
    const putResult = await xhrUpload({
      method: "PUT",
      url: presignJson.uploadUrl,
      body: file,
      headers: {
        "Content-Type": presignJson.contentType || file.type || "application/octet-stream",
      },
      withCredentials: false,
      onProgress,
      signal,
    });

    if (putResult.status < 200 || putResult.status >= 300) {
      throw new Error(
        `Échec du transfert vers le stockage (code ${putResult.status}). Vérifiez votre connexion.`
      );
    }

    onProgress?.({ loaded: file.size, total: file.size, percent: 100 });
    return {
      url: presignJson.publicUrl,
      path: presignJson.path ?? "",
      name: file.name,
      size: file.size,
      mode: "s3",
    };
  }

  // 2. Fallback disque local (dev sans conteneur RustFS) : POST multipart vers /api/uploads
  const formData = new FormData();
  formData.append("file", file);
  formData.append("bucket", bucket);
  if (prefix) formData.append("prefix", prefix);

  const postResult = await xhrUpload({
    method: "POST",
    url: "/api/uploads",
    body: formData,
    withCredentials: true,
    onProgress,
    signal,
  });

  let parsed: { url?: string; path?: string; error?: string } = {};
  try {
    parsed = JSON.parse(postResult.responseText);
  } catch {
    // ignore
  }

  if (postResult.status < 200 || postResult.status >= 300 || !parsed.url) {
    throw new Error(parsed.error ?? "Échec de l'enregistrement du fichier.");
  }

  onProgress?.({ loaded: file.size, total: file.size, percent: 100 });
  return {
    url: parsed.url,
    path: parsed.path ?? "",
    name: file.name,
    size: file.size,
    mode: "local",
  };
}
