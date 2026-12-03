'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UseCourseProgressOptions {
  coursId?: string | null;
  initialPercent?: number;
  initialPositionSeconds?: number;
  durationSeconds?: number;
  /** Intervalle minimal (ms) entre deux envois automatiques */
  throttleMs?: number;
  /** Variation minimale (%) déclenchant une synchro anticipée */
  minDeltaPercent?: number;
}

export function useCourseProgress({
  coursId,
  initialPercent = 0,
  initialPositionSeconds = 0,
  durationSeconds = 0,
  throttleMs = 8000,
  minDeltaPercent = 5,
}: UseCourseProgressOptions) {
  const [percent, setPercent] = useState<number>(initialPercent);
  const [positionSeconds, setPositionSeconds] = useState<number>(initialPositionSeconds);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const latestRef = useRef({
    percent: initialPercent,
    positionSeconds: initialPositionSeconds,
  });

  const lastSyncedRef = useRef({
    coursId: coursId ?? '',
    percent: initialPercent,
    ts: 0,
  });

  const isValidCourse = Boolean(coursId && UUID_REGEX.test(coursId));

  // Réinitialise l'état quand on change de vidéo
  useEffect(() => {
    setPercent(initialPercent);
    setPositionSeconds(initialPositionSeconds);
    latestRef.current = {
      percent: initialPercent,
      positionSeconds: initialPositionSeconds,
    };
    lastSyncedRef.current = {
      coursId: coursId ?? '',
      percent: initialPercent,
      ts: 0,
    };
    setSyncError(null);
  }, [coursId, initialPercent, initialPositionSeconds]);

  const sendProgression = useCallback(
    async (
      nextPercent: number,
      nextPositionSeconds: number,
      options?: { keepalive?: boolean }
    ): Promise<boolean> => {
      if (!isValidCourse || !coursId) return false;

      const clampedPercent = Math.max(0, Math.min(100, Math.round(nextPercent)));
      const clampedPos = Math.max(0, Math.round(nextPositionSeconds));

      lastSyncedRef.current = {
        coursId,
        percent: clampedPercent,
        ts: Date.now(),
      };

      setIsSyncing(true);
      setSyncError(null);
      try {
        const res = await fetch('/api/progression', {
          method: 'POST',
          credentials: 'include',
          keepalive: Boolean(options?.keepalive),
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cours_id: coursId,
            pourcentage: clampedPercent,
            derniere_position_secondes: clampedPos,
            temps_passe_secondes: clampedPos,
          }),
        });

        if (!res.ok) {
          setSyncError('Impossible de sauvegarder la progression.');
          return false;
        }

        setLastSyncedAt(new Date().toISOString());
        return true;
      } catch {
        setSyncError('Erreur réseau lors de la sauvegarde de la progression.');
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [coursId, isValidCourse]
  );

  const reportProgress = useCallback(
    (nextPercent: number, nextPositionSeconds?: number) => {
      const clampedPercent = Math.max(0, Math.min(100, Math.round(nextPercent)));
      const computedPos =
        nextPositionSeconds !== undefined
          ? Math.max(0, Math.round(nextPositionSeconds))
          : durationSeconds > 0
          ? Math.round((clampedPercent / 100) * durationSeconds)
          : latestRef.current.positionSeconds;

      setPercent(clampedPercent);
      setPositionSeconds(computedPos);
      latestRef.current = {
        percent: clampedPercent,
        positionSeconds: computedPos,
      };

      if (!isValidCourse || !coursId) return;

      const now = Date.now();
      const prev = lastSyncedRef.current;
      const sameCourse = prev.coursId === coursId;
      const delta = Math.abs(clampedPercent - prev.percent);

      if (
        clampedPercent >= 100 ||
        !sameCourse ||
        delta >= minDeltaPercent ||
        now - prev.ts >= throttleMs
      ) {
        void sendProgression(clampedPercent, computedPos);
      }
    },
    [coursId, durationSeconds, isValidCourse, minDeltaPercent, sendProgression, throttleMs]
  );

  const flushProgress = useCallback(
    (overridePercent?: number, overridePositionSeconds?: number) => {
      const pct = overridePercent ?? latestRef.current.percent;
      const pos = overridePositionSeconds ?? latestRef.current.positionSeconds;
      return sendProgression(pct, pos, { keepalive: true });
    },
    [sendProgression]
  );

  const markCompleted = useCallback(() => {
    const finalPos = durationSeconds > 0 ? durationSeconds : latestRef.current.positionSeconds;
    setPercent(100);
    setPositionSeconds(finalPos);
    latestRef.current = { percent: 100, positionSeconds: finalPos };
    return sendProgression(100, finalPos);
  }, [durationSeconds, sendProgression]);

  // Sauvegarde automatique si l'élève quitte l'onglet
  useEffect(() => {
    if (!isValidCourse) return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const { percent: p, positionSeconds: pos } = latestRef.current;
        if (p > 0 && p !== lastSyncedRef.current.percent) {
          void sendProgression(p, pos, { keepalive: true });
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isValidCourse, sendProgression]);

  return {
    percent,
    positionSeconds,
    isSyncing,
    lastSyncedAt,
    syncError,
    reportProgress,
    flushProgress,
    markCompleted,
  };
}

export default useCourseProgress;
