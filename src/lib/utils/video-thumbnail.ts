const MAX_THUMBNAIL_WIDTH = 960;

/**
 * Capture automatiquement une miniature JPEG depuis une vidéo locale (vers t = 1s).
 * Retourne null en silence si le navigateur ne peut pas décoder l'image.
 */
export async function captureVideoThumbnail(videoFile: File): Promise<File | null> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return null;
  }

  const objectUrl = URL.createObjectURL(videoFile);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objectUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("timeout")), 6000);
      video.onloadeddata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error("video load error"));
      };
    });

    const targetTime =
      Number.isFinite(video.duration) && video.duration > 1.5
        ? Math.min(1.5, video.duration * 0.15)
        : 0;

    if (targetTime > 0) {
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 2500);
        video.onseeked = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        video.currentTime = targetTime;
      });
    }

    const srcWidth = video.videoWidth || 1280;
    const srcHeight = video.videoHeight || 720;
    const scale = Math.min(1, MAX_THUMBNAIL_WIDTH / srcWidth);
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.84)
    );
    if (!blob || blob.size === 0) return null;

    const baseName = videoFile.name.replace(/\.[^.]+$/, "").slice(0, 60) || "video";
    return new File([blob], `${baseName}-thumb.jpg`, { type: "image/jpeg" });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
