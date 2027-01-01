'use client';

import { useEffect } from 'react';
import { initPwaInstallListeners } from '@/hooks/usePwaInstall';

export function ServiceWorkerRegister() {
  useEffect(() => {
    initPwaInstallListeners();

    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (window.location.protocol !== 'https:' && !isLocalhost) {
      return;
    }

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => {
        // Enregistrement silencieux si bloqué par le navigateur
      });
  }, []);

  return null;
}

export default ServiceWorkerRegister;
