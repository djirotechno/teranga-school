export type PwaPlatform = 'ios' | 'android' | 'desktop';
export type IosBrowserType = 'safari' | 'chrome' | 'other';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

/**
 * Détecte la plateforme (iOS, Android ou Desktop) à partir des infos navigateur.
 * Prend en charge iPadOS 13+ (userAgent Macintosh + maxTouchPoints > 1).
 */
export function detectPwaPlatform(
  userAgent: string,
  maxTouchPoints = 0,
  platform = ''
): PwaPlatform {
  const ua = userAgent || '';
  const isClassicIos = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs =
    (/Macintosh/i.test(ua) || /MacIntel/i.test(platform)) && maxTouchPoints > 1;

  if (isClassicIos || isIpadOs) {
    return 'ios';
  }

  if (/Android/i.test(ua)) {
    return 'android';
  }

  return 'desktop';
}

/**
 * Détecte si la page est ouverte dans un navigateur intégré d'application
 * (WhatsApp, Facebook, Instagram, TikTok, Snapchat, WebView Android, etc.)
 * où l'installation PWA est généralement bloquée.
 */
export function isInAppBrowser(userAgent: string): boolean {
  const ua = userAgent || '';
  return /FBAN|FBAV|Instagram|WhatsApp|BytedanceWebview|Musical_ly|TikTok|Snapchat|Line\/|MicroMessenger|\bwv\b/i.test(
    ua
  );
}

/**
 * Identifie le navigateur utilisé sur iOS (Safari vs Chrome iOS vs autre).
 */
export function detectIosBrowser(userAgent: string): IosBrowserType {
  const ua = userAgent || '';
  if (/CriOS/i.test(ua)) {
    return 'chrome';
  }
  if (/FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua)) {
    return 'other';
  }
  if (/Safari/i.test(ua)) {
    return 'safari';
  }
  return 'other';
}

/**
 * Vérifie si l'application tourne déjà en mode PWA installée (standalone).
 */
export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;

  const nav = window.navigator as Navigator & { standalone?: boolean };
  const matchesStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);

  const isIosStandalone = nav.standalone === true;
  const isAndroidTrustedWebActivity =
    typeof document !== 'undefined' &&
    document.referrer.startsWith('android-app://');

  return matchesStandalone || isIosStandalone || isAndroidTrustedWebActivity;
}
