'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  type BeforeInstallPromptEvent,
  type IosBrowserType,
  type PwaPlatform,
  detectIosBrowser,
  detectPwaPlatform,
  isInAppBrowser,
  isStandaloneDisplayMode,
} from '@/lib/pwa-install';

type InstallOutcome = 'accepted' | 'dismissed' | 'manual';

interface PwaStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
}

let storeState: PwaStoreState = {
  deferredPrompt: null,
  isInstalled: false,
};

const listeners = new Set<() => void>();
let globalListenersAttached = false;

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

/**
 * Attache une seule fois les écouteurs globaux PWA afin de ne jamais manquer
 * l'événement `beforeinstallprompt`, même avant le montage du bouton.
 */
export function initPwaInstallListeners() {
  if (typeof window === 'undefined' || globalListenersAttached) return;
  globalListenersAttached = true;

  storeState = {
    ...storeState,
    isInstalled: isStandaloneDisplayMode(),
  };

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    storeState = {
      ...storeState,
      deferredPrompt: event as BeforeInstallPromptEvent,
      isInstalled: false,
    };
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    storeState = {
      deferredPrompt: null,
      isInstalled: true,
    };
    notifyListeners();
  });

  if (typeof window.matchMedia === 'function') {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        storeState = {
          deferredPrompt: null,
          isInstalled: true,
        };
        notifyListeners();
      }
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleDisplayModeChange);
    }
  }
}

export function usePwaInstall() {
  const [mounted, setMounted] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [platform, setPlatform] = useState<PwaPlatform>('desktop');
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [iosBrowser, setIosBrowser] = useState<IosBrowserType>('safari');
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    initPwaInstallListeners();

    const ua = window.navigator.userAgent || '';
    const maxTouchPoints = window.navigator.maxTouchPoints || 0;
    const navPlatform = window.navigator.platform || '';

    setPlatform(detectPwaPlatform(ua, maxTouchPoints, navPlatform));
    setInAppBrowser(isInAppBrowser(ua));
    setIosBrowser(detectIosBrowser(ua));
    setDeferredPrompt(storeState.deferredPrompt);
    setIsInstalled(storeState.isInstalled || isStandaloneDisplayMode());
    setMounted(true);

    const syncState = () => {
      setDeferredPrompt(storeState.deferredPrompt);
      setIsInstalled(storeState.isInstalled);
    };

    listeners.add(syncState);
    return () => {
      listeners.delete(syncState);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<InstallOutcome> => {
    const promptEvent = storeState.deferredPrompt;
    if (!promptEvent) {
      return 'manual';
    }

    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;

      storeState = {
        deferredPrompt: null,
        isInstalled: choice.outcome === 'accepted' ? true : storeState.isInstalled,
      };
      notifyListeners();

      return choice.outcome === 'accepted' ? 'accepted' : 'dismissed';
    } catch {
      return 'manual';
    } finally {
      setInstalling(false);
    }
  }, []);

  return {
    mounted,
    isInstalled,
    canPromptNatively: deferredPrompt !== null,
    platform,
    inAppBrowser,
    iosBrowser,
    installing,
    triggerInstall,
  };
}
