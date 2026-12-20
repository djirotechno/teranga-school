'use client';

/**
 * Détecte si l'application tourne à l'intérieur d'un wrapper natif iOS
 * (PWABuilder iOS / WKWebView / Capacitor) afin d'activer le mode "Reader App"
 * conforme à la Guideline 3.1.1 d'Apple (masquage des boutons de paiement externes).
 *
 * Ne s'active PAS dans Safari mobile classique, Android ou navigateur PC.
 */
export function isIosNativeWrapper(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  // Override explicite possible via paramètre URL ?platform=ios_app (pratique pour test & wrapper)
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('platform') === 'ios_app') {
      return true;
    }
  } catch {
    // ignore
  }

  const win = window as unknown as {
    Capacitor?: { getPlatform?: () => string; isNativePlatform?: () => boolean };
    webkit?: { messageHandlers?: Record<string, unknown> };
  };

  // 1. Capacitor iOS natif
  if (win.Capacitor?.isNativePlatform?.() && win.Capacitor?.getPlatform?.() === 'ios') {
    return true;
  }

  // 2. WKWebView iOS (PWABuilder iOS / app native) : iPhone/iPad/iPod sans token "Safari/"
  const ua = navigator.userAgent || '';
  const isIosDevice =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (!isIosDevice) return false;

  const isSafariBrowser = /Safari\//i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const hasWebkitBridge = Boolean(
    win.webkit?.messageHandlers && Object.keys(win.webkit.messageHandlers).length > 0
  );

  // Un WKWebView embarqué dans une app iOS a généralement un UA sans "Safari/" ou expose webkit.messageHandlers
  return (!isSafariBrowser && !isOtherIosBrowser) || hasWebkitBridge;
}
