'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSession } from '@/lib/auth-client';
import type { Profile, UserPreferences } from '@/types/user';

const DEFAULT_PREFERENCES: UserPreferences = {
  wolof_support: false,
  notif_forum: true,
  notif_cours: true,
  notif_rappels: true,
};

const PROFILE_CACHE_TTL_MS = 60_000;

interface ProfileCacheState {
  userId: string | null;
  profile: Profile | null;
  fetchedAt: number;
  inFlight: Promise<Profile | null> | null;
  inFlightUserId: string | null;
}

const cacheState: ProfileCacheState = {
  userId: null,
  profile: null,
  fetchedAt: 0,
  inFlight: null,
  inFlightUserId: null,
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

export function clearCurrentProfileCache() {
  cacheState.userId = null;
  cacheState.profile = null;
  cacheState.fetchedAt = 0;
  cacheState.inFlight = null;
  cacheState.inFlightUserId = null;
  notifyListeners();
}

function normalizeProfile(raw: Profile): Profile {
  const rawPrefs =
    raw.preferences &&
    typeof raw.preferences === 'object' &&
    !Array.isArray(raw.preferences)
      ? (raw.preferences as Partial<UserPreferences>)
      : {};

  return {
    ...raw,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...rawPrefs,
    },
  };
}

async function fetchProfileDeduplicated(
  userId: string,
  forceRefresh = false
): Promise<Profile | null> {
  const now = Date.now();
  const isFresh =
    !forceRefresh &&
    cacheState.userId === userId &&
    cacheState.profile !== null &&
    now - cacheState.fetchedAt < PROFILE_CACHE_TTL_MS;

  if (isFresh) {
    return cacheState.profile;
  }

  if (!forceRefresh && cacheState.inFlight && cacheState.inFlightUserId === userId) {
    return cacheState.inFlight;
  }

  const requestPromise: Promise<Profile | null> = (async (): Promise<Profile | null> => {
    try {
      const res = await fetch('/api/me', { cache: 'no-store' });
      if (!res.ok) {
        if (cacheState.userId === userId) {
          cacheState.profile = null;
          cacheState.fetchedAt = Date.now();
          notifyListeners();
        }
        return null;
      }

      const payload = (await res.json()) as { profile?: Profile };
      const normalized = payload.profile ? normalizeProfile(payload.profile) : null;

      cacheState.userId = userId;
      cacheState.profile = normalized;
      cacheState.fetchedAt = Date.now();
      notifyListeners();
      return normalized;
    } catch {
      // Fallback silencieux si hors-ligne
      return cacheState.userId === userId ? cacheState.profile : null;
    }
  })().finally(() => {
    if (cacheState.inFlight === requestPromise) {
      cacheState.inFlight = null;
      cacheState.inFlightUserId = null;
    }
  });

  cacheState.inFlight = requestPromise;
  cacheState.inFlightUserId = userId;
  return requestPromise;
}

export function getInitials(fullName?: string | null): string {
  if (!fullName) return 'TS';
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((p) => !/^(M\.|Mme|Mlle|Dr\.?)$/i.test(p));
  if (parts.length === 0) return 'TS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRoleLabel(profile?: Profile | null): string {
  if (!profile) return 'Utilisateur';
  if (profile.role === 'admin') return 'Administrateur';
  if (profile.role === 'enseignant') return 'Enseignant';
  const classe = [profile.niveau, profile.serie].filter(Boolean).join(' ');
  return classe ? `Élève · ${classe}` : 'Élève';
}

export function useCurrentProfile() {
  const { data: sessionData, isPending: isSessionPending } = useSession();
  const sessionUserId = sessionData?.user?.id ?? null;

  const [profile, setProfile] = useState<Profile | null>(() =>
    sessionUserId && cacheState.userId === sessionUserId ? cacheState.profile : null
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !(sessionUserId && cacheState.userId === sessionUserId && cacheState.profile !== null)
  );

  useEffect(() => {
    const syncFromCache = () => {
      if (sessionUserId && cacheState.userId === sessionUserId) {
        setProfile(cacheState.profile);
        setIsLoading(false);
      } else if (!sessionUserId) {
        setProfile(null);
        setIsLoading(false);
      }
    };

    listeners.add(syncFromCache);
    return () => {
      listeners.delete(syncFromCache);
    };
  }, [sessionUserId]);

  const refreshProfile = useCallback(async () => {
    if (!sessionUserId) {
      clearCurrentProfileCache();
      setProfile(null);
      setIsLoading(false);
      return;
    }
    const updated = await fetchProfileDeduplicated(sessionUserId, true);
    setProfile(updated);
    setIsLoading(false);
  }, [sessionUserId]);

  useEffect(() => {
    if (isSessionPending) return;

    if (!sessionUserId) {
      if (cacheState.userId !== null) {
        clearCurrentProfileCache();
      }
      setProfile(null);
      setIsLoading(false);
      return;
    }

    if (cacheState.userId === sessionUserId && cacheState.profile !== null) {
      setProfile(cacheState.profile);
      setIsLoading(false);
      // Rafraîchit en arrière-plan uniquement si le TTL est expiré
      if (Date.now() - cacheState.fetchedAt >= PROFILE_CACHE_TTL_MS) {
        void fetchProfileDeduplicated(sessionUserId, false);
      }
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    fetchProfileDeduplicated(sessionUserId, false).then((loaded) => {
      if (!cancelled) {
        setProfile(loaded);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sessionUserId, isSessionPending]);

  return {
    profile,
    isLoading: isSessionPending || isLoading,
    initials: getInitials(profile?.full_name),
    roleLabel: formatRoleLabel(profile),
    refreshProfile,
  };
}
