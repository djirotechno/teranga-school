'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';

/**
 * Passer à `false` (ou supprimer <SiteConstructionBanner /> dans src/app/layout.tsx)
 * pour retirer instantanément le bandeau sur tout le site.
 */
const SHOW_CONSTRUCTION_BANNER = true;
const STORAGE_KEY = 'teranga_construction_banner_dismissed';

export function SiteConstructionBanner() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === '1') {
        setDismissed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  if (!SHOW_CONSTRUCTION_BANNER || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div
      role="status"
      className="relative z-40 w-full bg-[#0F3833] text-white/95 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-3 text-[11px] sm:text-xs">
        <div className="flex items-center gap-2 min-w-0 mx-auto">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDB813]/20 text-[#FDB813] font-bold shrink-0">
            <Sparkles className="w-3 h-3" />
            <span>En construction</span>
          </span>
          <p className="text-white/90 truncate sm:whitespace-normal">
            Plateforme en cours d&apos;amélioration continue — de nouveaux cours et contenus sont ajoutés régulièrement.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fermer le bandeau"
          className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export default SiteConstructionBanner;
