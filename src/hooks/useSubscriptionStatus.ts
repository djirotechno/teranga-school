'use client';

import { useEffect, useState } from 'react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';

export interface SubscriptionAccessStatus {
  hasPaidSubscription: boolean;
  hasActiveAccess: boolean;
  freeTrialActive: boolean;
}

const CACHE_TTL_MS = 60_000;

interface SubscriptionCacheState {
  userId: string | null;
  status: SubscriptionAccessStatus | null;
  fetchedAt: number;
  inFlight: Promise<SubscriptionAccessStatus | null> | null;
  inFlightUserId: string | null;
}

const subCache: SubscriptionCacheState = {
  userId: null,
  status: null,
  fetchedAt: 0,
  inFlight: null,
  inFlightUserId: null,
};

export function clearSubscriptionStatusCache() {
  subCache.userId = null;
  subCache.status = null;
  subCache.fetchedAt = 0;
  subCache.inFlight = null;
  subCache.inFlightUserId = null;
}

export async function fetchSubscriptionStatusDeduplicated(
  userId: string,
  forceRefresh = false
): Promise<SubscriptionAccessStatus | null> {
  const now = Date.now();
  if (
    !forceRefresh &&
    subCache.userId === userId &&
    subCache.status !== null &&
    now - subCache.fetchedAt < CACHE_TTL_MS
  ) {
    return subCache.status;
  }

  if (!forceRefresh && subCache.inFlight && subCache.inFlightUserId === userId) {
    return subCache.inFlight;
  }

  const requestPromise: Promise<SubscriptionAccessStatus | null> = (async (): Promise<SubscriptionAccessStatus | null> => {
    try {
      const res = await fetch('/api/compte', { credentials: 'include' });
      if (!res.ok) return null;
      const json = await res.json();
      const abo = json.abonnement as
        | { statut?: string; date_fin?: string | null }
        | null
        | undefined;

      const hasPaidSubscription = Boolean(
        abo?.statut === 'actif' &&
          (!abo.date_fin || new Date(abo.date_fin).getTime() > Date.now())
      );
      const freeTrialActive = Boolean(json.free_trial_active);
      const status: SubscriptionAccessStatus = {
        hasPaidSubscription,
        hasActiveAccess: hasPaidSubscription || freeTrialActive,
        freeTrialActive,
      };

      subCache.userId = userId;
      subCache.status = status;
      subCache.fetchedAt = Date.now();
      return status;
    } catch {
      return subCache.userId === userId ? subCache.status : null;
    }
  })().finally(() => {
    if (subCache.inFlight === requestPromise) {
      subCache.inFlight = null;
      subCache.inFlightUserId = null;
    }
  });

  subCache.inFlight = requestPromise;
  subCache.inFlightUserId = userId;
  return requestPromise;
}

export function useSubscriptionStatus() {
  const { profile, isLoading: isProfileLoading } = useCurrentProfile();
  const userId = profile?.id ?? null;

  const [status, setStatus] = useState<SubscriptionAccessStatus | null>(() =>
    userId && subCache.userId === userId ? subCache.status : null
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => !(userId && subCache.userId === userId && subCache.status !== null)
  );

  useEffect(() => {
    if (isProfileLoading) return;

    if (!userId) {
      clearSubscriptionStatusCache();
      setStatus(null);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    fetchSubscriptionStatusDeduplicated(userId).then((loaded) => {
      if (!cancelled) {
        setStatus(loaded);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [userId, isProfileLoading]);

  return {
    status,
    isLoading: isProfileLoading || isLoading,
    hasPaidSubscription: status?.hasPaidSubscription ?? false,
    hasActiveAccess: status?.hasActiveAccess ?? false,
    freeTrialActive: status?.freeTrialActive ?? false,
  };
}
