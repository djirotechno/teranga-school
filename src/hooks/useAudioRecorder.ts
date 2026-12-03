'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type AudioRecorderStatus = 'idle' | 'recording' | 'uploading' | 'error';

export interface UploadedAudioResult {
  url: string;
  path: string;
  durationSeconds: number;
  formattedDuration: string;
  sizeBytes: number;
}

export interface UseAudioRecorderOptions {
  /** Sous-dossier optionnel dans le bucket RustFS `notes-vocales` */
  prefix?: string;
  /** Durée maximale autorisée en secondes (par défaut 300s = 5 min) */
  maxDurationSeconds?: number;
}

const MIME_CANDIDATES: Array<{ mimeType: string; ext: string }> = [
  { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
  { mimeType: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mimeType: 'audio/mp4', ext: 'm4a' },
];

export function formatRecorderDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function pickAudioFormat(): { mimeType?: string; ext: string } {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return { ext: 'webm' };
  }
  for (const candidate of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { ext: 'webm' };
}

export function useAudioRecorder(options: UseAudioRecorderOptions = {}) {
  const { prefix = 'vocaux', maxDurationSeconds = 300 } = options;

  const [status, setStatus] = useState<AudioRecorderStatus>('idle');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<UploadedAudioResult | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);
  const formatRef = useRef<{ mimeType?: string; ext: string }>({ ext: 'webm' });

  const isSupported =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const cleanupMedia = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      setError("L'enregistrement audio n'est pas pris en charge par ce navigateur.");
      setStatus('error');
      return false;
    }

    try {
      setError(null);
      chunksRef.current = [];
      secondsRef.current = 0;
      setDurationSeconds(0);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const picked = pickAudioFormat();
      formatRef.current = picked;

      const recorder = picked.mimeType
        ? new MediaRecorder(stream, { mimeType: picked.mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setStatus('recording');

      timerRef.current = setInterval(() => {
        secondsRef.current += 1;
        setDurationSeconds(secondsRef.current);
        if (secondsRef.current >= maxDurationSeconds && mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop();
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
        }
      }, 1000);

      return true;
    } catch (err) {
      cleanupMedia();
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? "Accès au microphone refusé. Autorise le micro dans les paramètres du navigateur."
          : err instanceof DOMException && err.name === 'NotFoundError'
          ? 'Aucun microphone détecté sur cet appareil.'
          : "Impossible de démarrer l'enregistrement vocal.";
      setError(message);
      setStatus('error');
      return false;
    }
  }, [cleanupMedia, isSupported, maxDurationSeconds]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    chunksRef.current = [];
    secondsRef.current = 0;
    setDurationSeconds(0);
    setError(null);
    cleanupMedia();
    setStatus('idle');
  }, [cleanupMedia]);

  const stopAndUpload = useCallback(async (): Promise<UploadedAudioResult | null> => {
    const recorder = mediaRecorderRef.current;
    const elapsed = Math.max(1, secondsRef.current);
    const formatted = formatRecorderDuration(elapsed);

    if (!recorder) {
      setError('Aucun enregistrement actif.');
      setStatus('error');
      return null;
    }

    const blob = await new Promise<Blob>((resolve) => {
      const finalize = () => {
        const type = formatRef.current.mimeType || recorder.mimeType || 'audio/webm';
        resolve(new Blob(chunksRef.current, { type }));
      };

      if (recorder.state === 'inactive') {
        finalize();
      } else {
        recorder.onstop = finalize;
        recorder.stop();
      }
    });

    cleanupMedia();

    if (blob.size === 0) {
      setError("L'enregistrement est vide. Réessaie en parlant plus près du micro.");
      setStatus('error');
      return null;
    }

    setStatus('uploading');
    setError(null);

    try {
      const ext = formatRef.current.ext || 'webm';
      const file = new File([blob], `vocal-${Date.now()}.${ext}`, {
        type: blob.type || 'audio/webm',
      });

      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', 'notes-vocales');
      if (prefix) {
        formData.append('prefix', prefix);
      }

      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) {
        setError(json.error || "Échec de l'envoi de la note vocale.");
        setStatus('error');
        return null;
      }

      const result: UploadedAudioResult = {
        url: String(json.url),
        path: String(json.path ?? ''),
        durationSeconds: elapsed,
        formattedDuration: formatted,
        sizeBytes: blob.size,
      };

      setLastResult(result);
      setStatus('idle');
      setDurationSeconds(0);
      secondsRef.current = 0;
      chunksRef.current = [];
      return result;
    } catch {
      setError("Erreur réseau lors de l'envoi de la note vocale.");
      setStatus('error');
      return null;
    }
  }, [cleanupMedia, prefix]);

  return {
    status,
    isSupported,
    isRecording: status === 'recording',
    isUploading: status === 'uploading',
    durationSeconds,
    formattedDuration: formatRecorderDuration(durationSeconds),
    error,
    lastResult,
    startRecording,
    stopAndUpload,
    cancelRecording,
  };
}

export default useAudioRecorder;
