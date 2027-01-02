'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import type { PwaPlatform } from '@/lib/pwa-install';

interface PwaInstallButtonProps {
  variant?: 'home' | 'home-compact' | 'home-menu' | 'topbar' | 'floating';
  onAction?: () => void;
  className?: string;
}

const FLOATING_DISMISS_KEY = 'teranga_pwa_floating_dismissed';

export function PwaInstallButton({
  variant = 'topbar',
  onAction,
  className = '',
}: PwaInstallButtonProps) {
  const {
    mounted,
    isInstalled,
    canPromptNatively,
    platform,
    inAppBrowser,
    iosBrowser,
    installing,
    triggerInstall,
  } = usePwaInstall();

  const [guideOpen, setGuideOpen] = useState(false);
  const [activeGuideTab, setActiveGuideTab] = useState<'ios' | 'android'>('android');
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [floatingDismissed, setFloatingDismissed] = useState(false);

  useEffect(() => {
    if (variant !== 'floating') return;
    try {
      if (window.sessionStorage.getItem(FLOATING_DISMISS_KEY) === '1') {
        setFloatingDismissed(true);
      }
    } catch {
      // sessionStorage indisponible
    }
  }, [variant]);

  useEffect(() => {
    setActiveGuideTab(platform === 'ios' ? 'ios' : 'android');
  }, [platform]);

  useEffect(() => {
    if (!guideOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [guideOpen]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Ne pas afficher côté SSR ni si l'app est déjà ouverte en mode installé (standalone)
  if (!mounted || isInstalled) {
    return null;
  }

  if (variant === 'floating' && floatingDismissed) {
    return null;
  }

  const handleDismissFloating = () => {
    setFloatingDismissed(true);
    try {
      window.sessionStorage.setItem(FLOATING_DISMISS_KEY, '1');
    } catch {
      // sessionStorage indisponible
    }
  };

  const handleClick = async () => {
    if (canPromptNatively) {
      const outcome = await triggerInstall();
      if (outcome === 'accepted') {
        setToastMessage("Application Téranga S'cool installée avec succès !");
        onAction?.();
        return;
      }
      if (outcome === 'dismissed') {
        return;
      }
    }

    setActiveGuideTab(platform === 'ios' ? 'ios' : 'android');
    setGuideOpen(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Silencieux si le presse-papiers est restreint
    }
  };

  const renderButton = () => {
    if (variant === 'home') {
      return (
        <button
          type="button"
          onClick={handleClick}
          disabled={installing}
          title="Installer l'application Téranga S'cool sur Android ou iPhone"
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0B2358]/20 bg-[#F8F5EE] hover:bg-[#FEF0C3]/80 text-[#0B1E47] text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60 ${className}`}
        >
          <Download className="w-4 h-4 text-[#E75A24] shrink-0" />
          <span>Installer l&apos;app</span>
        </button>
      );
    }

    if (variant === 'home-compact') {
      return (
        <button
          type="button"
          onClick={handleClick}
          disabled={installing}
          aria-label="Installer l'application Téranga S'cool"
          title="Installer l'application"
          className={`hidden md:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border border-[#0B2358]/20 bg-[#F8F5EE] hover:bg-[#FEF0C3]/80 text-[#0B1E47] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${className}`}
        >
          <Download className="w-4 h-4 text-[#E75A24] shrink-0" />
          <span className="hidden sm:inline">Installer</span>
        </button>
      );
    }

    if (variant === 'home-menu') {
      return (
        <button
          type="button"
          onClick={handleClick}
          disabled={installing}
          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#0B2358]/20 bg-[#F8F5EE] hover:bg-[#FEF0C3]/80 text-[#0B1E47] text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 ${className}`}
        >
          <Download className="w-4 h-4 text-[#E75A24] shrink-0" />
          <span>Installer l&apos;application (Android &amp; iPhone)</span>
        </button>
      );
    }

    if (variant === 'floating') {
      return (
        <div
          className={`fixed right-3.5 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 md:hidden flex items-center rounded-full bg-[#0F3833] text-white shadow-[0_10px_28px_rgba(15,56,51,0.38)] border border-white/15 overflow-hidden ${className}`}
        >
          <button
            type="button"
            onClick={handleClick}
            disabled={installing}
            aria-label="Installer l'application Téranga S'cool"
            className="inline-flex items-center gap-2 pl-4 pr-3 py-2.5 text-xs font-bold hover:bg-[#0B2B27] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
          >
            <span className="w-6 h-6 rounded-full bg-[#E75A24] flex items-center justify-center shrink-0 shadow-xs">
              <Download className="w-3.5 h-3.5 text-white" />
            </span>
            <span>Installer l&apos;app</span>
          </button>
          <span className="h-5 w-px bg-white/15 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={handleDismissFloating}
            aria-label="Masquer le bouton d'installation"
            className="p-2.5 pr-3 text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    // variant === 'topbar'
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={installing}
        title="Installer l'application Téranga S'cool sur Android ou iPhone"
        aria-label="Installer l'application Téranga S'cool"
        className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-[#FBECE2] hover:bg-[#F7DFCE] text-[#0F3833] border border-[#F0CEB6] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${className}`}
      >
        <Download className="w-4 h-4 text-[#E75A24] shrink-0" />
        <span className="hidden sm:inline">Installer l&apos;app</span>
      </button>
    );
  };

  return (
    <>
      {renderButton()}

      {guideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <PwaInstallGuideModal
            platform={platform}
            inAppBrowser={inAppBrowser}
            iosBrowser={iosBrowser}
            activeTab={activeGuideTab}
            onChangeTab={setActiveGuideTab}
            copiedLink={copiedLink}
            onCopyLink={handleCopyLink}
            onClose={() => {
              setGuideOpen(false);
              onAction?.();
            }}
          />,
          document.body
        )}

      {toastMessage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 right-4 z-[90] flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#0F3833] text-white text-sm font-semibold shadow-xl border border-white/10"
          >
            <Check className="w-4 h-4 text-[#FFD21E] shrink-0" />
            <span>{toastMessage}</span>
          </div>,
          document.body
        )}
    </>
  );
}

interface PwaInstallGuideModalProps {
  platform: PwaPlatform;
  inAppBrowser: boolean;
  iosBrowser: 'safari' | 'chrome' | 'other';
  activeTab: 'ios' | 'android';
  onChangeTab: (tab: 'ios' | 'android') => void;
  copiedLink: boolean;
  onCopyLink: () => void;
  onClose: () => void;
}

function PwaInstallGuideModal({
  platform,
  inAppBrowser,
  iosBrowser,
  activeTab,
  onChangeTab,
  copiedLink,
  onCopyLink,
  onClose,
}: PwaInstallGuideModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-modal-title"
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#FAF8F4] border border-stone-200/80 shadow-2xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        {/* En-tête */}
        <div className="bg-[#0F3833] px-5 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white p-1 shrink-0 shadow-xs overflow-hidden">
              <Image
                src="/icons/icon-192.png"
                alt="Icône Téranga S'cool"
                width={44}
                height={44}
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div className="min-w-0">
              <h2
                id="pwa-install-modal-title"
                className="text-base font-extrabold leading-tight truncate"
              >
                Installer Téranga S&apos;cool
              </h2>
              <p className="text-xs text-white/80 mt-0.5">
                Accès rapide sur l&apos;écran d&apos;accueil, sans Play Store ni App Store
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corps */}
        <div className="p-5 space-y-4">
          {/* Alerte navigateur intégré (WhatsApp, Facebook, Instagram...) */}
          {inAppBrowser && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-900 leading-relaxed">
                  Vous êtes dans un navigateur intégré (WhatsApp, Facebook, Instagram…). Pour
                  installer l&apos;application, ouvrez d&apos;abord ce lien dans{' '}
                  <strong>{platform === 'ios' ? 'Safari' : 'Chrome'}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={onCopyLink}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-950 text-xs font-bold transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Lien copié ! Collez-le dans {platform === 'ios' ? 'Safari' : 'Chrome'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copier le lien de la page</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Sélecteur iPhone / Android */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#ECE5D8]">
            <button
              type="button"
              onClick={() => onChangeTab('android')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'android'
                  ? 'bg-white text-[#0F3833] shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Android (Chrome)
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('ios')}
              className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'ios'
                  ? 'bg-white text-[#0F3833] shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              iPhone / iPad (Safari)
            </button>
          </div>

          {/* Étapes iOS */}
          {activeTab === 'ios' ? (
            <div className="space-y-3">
              {platform === 'ios' && iosBrowser !== 'safari' && !inAppBrowser && (
                <p className="text-xs text-stone-600 bg-stone-100 rounded-xl px-3 py-2">
                  Astuce : l&apos;installation est la plus simple depuis <strong>Safari</strong>{' '}
                  (ou via le bouton Partager sur Chrome iOS 16.4+).
                </p>
              )}

              <ol className="space-y-2.5 text-sm text-stone-800">
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-stone-200/70">
                  <span className="w-6 h-6 rounded-full bg-[#FBECE2] text-[#E75A24] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    Appuyez sur le bouton{' '}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-stone-100 font-bold text-[#0F3833] align-middle">
                      <Share className="w-3.5 h-3.5" />
                      Partager
                    </span>{' '}
                    dans la barre de Safari.
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-stone-200/70">
                  <span className="w-6 h-6 rounded-full bg-[#FBECE2] text-[#E75A24] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    Faites défiler vers le bas puis appuyez sur{' '}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-stone-100 font-bold text-[#0F3833] align-middle">
                      <PlusSquare className="w-3.5 h-3.5" />
                      Sur l&apos;écran d&apos;accueil
                    </span>
                    .
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-stone-200/70">
                  <span className="w-6 h-6 rounded-full bg-[#FBECE2] text-[#E75A24] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    Appuyez sur <strong>« Ajouter »</strong> en haut à droite. L&apos;icône
                    Téranga S&apos;cool apparaît sur votre iPhone.
                  </div>
                </li>
              </ol>
            </div>
          ) : (
            /* Étapes Android */
            <div className="space-y-3">
              <ol className="space-y-2.5 text-sm text-stone-800">
                <li className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-stone-200/70">
                  <span className="w-6 h-6 rounded-full bg-[#EBF4EE] text-[#0F3833] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    Ouvrez ce site dans <strong>Chrome</strong> (ou Edge / Samsung Internet) et
                    appuyez sur le menu{' '}
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-stone-100 font-bold text-[#0F3833] align-middle">
                      <MoreVertical className="w-3.5 h-3.5" />
                    </span>{' '}
                    en haut à droite.
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-stone-200/70">
                  <span className="w-6 h-6 rounded-full bg-[#EBF4EE] text-[#0F3833] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    Sélectionnez <strong>« Installer l&apos;application »</strong> ou{' '}
                    <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                  </div>
                </li>

                <li className="flex items-start gap-3 p-3 rounded-2xl bg-white border border-stone-200/70">
                  <span className="w-6 h-6 rounded-full bg-[#EBF4EE] text-[#0F3833] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    Confirmez en appuyant sur <strong>« Installer »</strong>.
                  </div>
                </li>
              </ol>

              {platform === 'desktop' && (
                <p className="flex items-center gap-2 text-xs text-stone-500 px-1">
                  <Smartphone className="w-4 h-4 shrink-0 text-[#E75A24]" />
                  <span>
                    Sur ordinateur (Chrome / Edge), vous pouvez aussi cliquer sur l&apos;icône
                    d&apos;installation à droite de la barre d&apos;adresse.
                  </span>
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            J&apos;ai compris
          </button>
        </div>
      </div>
    </div>
  );
}

export default PwaInstallButton;
