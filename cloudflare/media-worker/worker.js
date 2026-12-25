/**
 * Téranga S'cool — Cloudflare Worker CDN protégé pour les vidéos de cours (R2)
 *
 * Ce Worker :
 * 1. Vérifie la signature HMAC-SHA256 (?exp=...&sig=...) générée par Next.js (/api/uploads/cours-videos/...)
 * 2. Sert les vidéos depuis le cache Edge Cloudflare (caches.default) avec support complet HTTP Range (206)
 * 3. Lit depuis le bucket R2 `COURS_VIDEOS` en cas de cache MISS et préchauffe le cache Edge
 *
 * Bindings requis dans Cloudflare Dashboard (Worker → Settings → Variables and Secrets / Bindings) :
 * - R2 Bucket Binding : nom = COURS_VIDEOS  → bucket = cours-videos
 * - Secret            : nom = MEDIA_CDN_SIGNING_SECRET  (même valeur que dans .env.production)
 * - Variable (opt.)   : nom = ALLOWED_ORIGIN            (défaut : https://terangascool.com)
 */

const MAX_CACHEABLE_BYTES = 500 * 1024 * 1024; // 500 Mo (limite cache Cloudflare Free = 512 Mo)
const EDGE_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 jours sur le CDN Cloudflare

function corsHeaders(env) {
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "https://terangascool.com",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, Content-Type",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, ETag, X-Teranga-Cache",
  };
}

function timingSafeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacHex(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifySignedUrl(url, secret) {
  if (!secret) return { ok: false, status: 500, reason: "Signing secret missing" };

  const expParam = url.searchParams.get("exp");
  const sigParam = url.searchParams.get("sig");
  if (!expParam || !sigParam || !/^\d+$/.test(expParam) || !/^[a-f0-9]{64}$/i.test(sigParam)) {
    return { ok: false, status: 403, reason: "Missing or malformed signature" };
  }

  const exp = Number.parseInt(expParam, 10);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(exp) || exp < now) {
    return { ok: false, status: 403, reason: "Link expired" };
  }

  const expectedSig = await computeHmacHex(secret, `${url.pathname}:${exp}`);
  if (!timingSafeEqual(expectedSig, sigParam.toLowerCase())) {
    return { ok: false, status: 403, reason: "Invalid signature" };
  }

  return { ok: true };
}

function resolveRangeMeta(r2Range, totalSize) {
  if (!r2Range || !Number.isFinite(totalSize) || totalSize <= 0) return null;

  let start = 0;
  let end = totalSize - 1;

  if (typeof r2Range.suffix === "number") {
    start = Math.max(0, totalSize - r2Range.suffix);
    end = totalSize - 1;
  } else {
    start = typeof r2Range.offset === "number" ? r2Range.offset : 0;
    if (typeof r2Range.length === "number") {
      end = Math.min(totalSize - 1, start + r2Range.length - 1);
    }
  }

  const length = Math.max(0, end - start + 1);
  return { start, end, length };
}

function getContentType(objectKey, r2HttpMetadata) {
  if (r2HttpMetadata && r2HttpMetadata.contentType) {
    return r2HttpMetadata.contentType;
  }
  const lower = objectKey.toLowerCase();
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: cors });
    }

    const url = new URL(request.url);

    // 1. Vérification du préfixe /cours-videos/
    const prefix = "/cours-videos/";
    if (!url.pathname.startsWith(prefix)) {
      return new Response("Not Found", { status: 404, headers: cors });
    }

    let objectKey;
    try {
      objectKey = decodeURIComponent(url.pathname.slice(prefix.length));
    } catch {
      return new Response("Bad Request", { status: 400, headers: cors });
    }

    if (!objectKey || objectKey.includes("..") || objectKey.includes("\\")) {
      return new Response("Bad Request", { status: 400, headers: cors });
    }

    // 2. Vérification de la signature HMAC-SHA256 & expiration
    const auth = await verifySignedUrl(url, env.MEDIA_CDN_SIGNING_SECRET);
    if (!auth.ok) {
      return new Response(auth.reason, {
        status: auth.status,
        headers: { ...cors, "Cache-Control": "no-store" },
      });
    }

    // 3. Clé de cache canonique SANS ?exp=...&sig=... pour mutualiser le cache CDN entre tous les élèves
    const cacheKeyUrl = new URL(url.origin + url.pathname);
    const cache = caches.default;

    const cacheReqHeaders = new Headers();
    const rangeHeader = request.headers.get("range");
    if (rangeHeader) {
      cacheReqHeaders.set("Range", rangeHeader);
    }
    const cacheMatchReq = new Request(cacheKeyUrl.toString(), {
      method: request.method,
      headers: cacheReqHeaders,
    });

    const cachedResponse = await cache.match(cacheMatchReq);
    if (cachedResponse) {
      const headers = new Headers(cachedResponse.headers);
      for (const [k, v] of Object.entries(cors)) headers.set(k, v);
      headers.set("Cache-Control", "private, max-age=300");
      headers.set("X-Teranga-Cache", "HIT");
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(request.method === "HEAD" ? null : cachedResponse.body, {
        status: cachedResponse.status,
        statusText: cachedResponse.statusText,
        headers,
      });
    }

    // 4. Cache MISS → lecture depuis le bucket R2 COURS_VIDEOS
    if (request.method === "HEAD") {
      const head = await env.COURS_VIDEOS.head(objectKey);
      if (!head) {
        return new Response("Not Found", { status: 404, headers: cors });
      }
      return new Response(null, {
        status: 200,
        headers: {
          ...cors,
          "Content-Type": getContentType(objectKey, head.httpMetadata),
          "Content-Length": String(head.size),
          "Accept-Ranges": "bytes",
          ETag: head.httpEtag,
          "Cache-Control": "private, max-age=300",
          "X-Teranga-Cache": "MISS",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const object = rangeHeader
      ? await env.COURS_VIDEOS.get(objectKey, { range: request.headers })
      : await env.COURS_VIDEOS.get(objectKey);

    if (!object) {
      return new Response("Not Found", { status: 404, headers: cors });
    }

    const contentType = getContentType(objectKey, object.httpMetadata);
    const baseHeaders = {
      ...cors,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      ETag: object.httpEtag,
      "Cache-Control": "private, max-age=300",
      "X-Teranga-Cache": "MISS",
      "X-Content-Type-Options": "nosniff",
    };

    if (rangeHeader && object.range) {
      const rangeMeta = resolveRangeMeta(object.range, object.size);
      if (rangeMeta) {
        // Préchauffe le cache Edge Cloudflare en arrière-plan dès le premier segment (bytes=0-...)
        if (rangeMeta.start === 0 && object.size <= MAX_CACHEABLE_BYTES) {
          ctx.waitUntil(
            (async () => {
              try {
                const fullObject = await env.COURS_VIDEOS.get(objectKey);
                if (!fullObject) return;
                const cacheResp = new Response(fullObject.body, {
                  status: 200,
                  headers: {
                    "Content-Type": contentType,
                    "Content-Length": String(fullObject.size),
                    "Accept-Ranges": "bytes",
                    ETag: fullObject.httpEtag,
                    "Cache-Control": `public, max-age=${EDGE_CACHE_TTL_SECONDS}, immutable`,
                  },
                });
                await cache.put(new Request(cacheKeyUrl.toString()), cacheResp);
              } catch {
                // Silencieux : ne bloque jamais la lecture en cours
              }
            })()
          );
        }

        return new Response(object.body, {
          status: 206,
          headers: {
            ...baseHeaders,
            "Content-Range": `bytes ${rangeMeta.start}-${rangeMeta.end}/${object.size}`,
            "Content-Length": String(rangeMeta.length),
          },
        });
      }
    }

    // Requête complète (200 OK) : on streame vers le client et on met en cache Edge en parallèle
    if (object.size <= MAX_CACHEABLE_BYTES && object.body) {
      const [clientStream, cacheStream] = object.body.tee();
      const cacheResp = new Response(cacheStream, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Content-Length": String(object.size),
          "Accept-Ranges": "bytes",
          ETag: object.httpEtag,
          "Cache-Control": `public, max-age=${EDGE_CACHE_TTL_SECONDS}, immutable`,
        },
      });
      ctx.waitUntil(cache.put(new Request(cacheKeyUrl.toString()), cacheResp).catch(() => {}));

      return new Response(clientStream, {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Length": String(object.size),
        },
      });
    }

    return new Response(object.body, {
      status: 200,
      headers: {
        ...baseHeaders,
        "Content-Length": String(object.size),
      },
    });
  },
};
