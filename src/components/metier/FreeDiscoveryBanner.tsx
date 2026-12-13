'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { openPricingPlanModal } from '@/components/metier/PricingPlanModal';

export function FreeDiscoveryBanner({ className = '' }: { className?: string }) {
  const { profile } = useCurrentProfile();
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (!profile || profile.role !== 'eleve') {
      setShowBanner(false);
      return;
    }

    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/compte', { credentials: 'include' });
        if (!res.ok) return;
        const json = await res.json();
        const abo = json.abonnement as
          | { statut?: string; date_fin?: string | null }
          | null
          | undefined;

        const isActive =
          abo?.statut === 'actif' &&
          (!abo.date_fin || new Date(abo.date_fin).getTime() > Date.now());

        if (active) {
          setShowBanner(!isActive);
        }
      } catch {
        // Silencieux en cas d'erreur réseau
      }
    })();

    return () => {
      active = false;
    };
  }, [profile]);

  if (!showBanner) return null;

  return (
    <div
      className={`rounded-2xl bg-[#0F3833] text-white px-4 py-3.5 sm:px-5 sm:py-4 border border-white/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-white/10 text-[#FDB813] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <p className="text-xs sm:text-sm text-emerald-50/90 leading-snug">
          <strong className="font-bold text-white">Découverte gratuite :</strong> tu disposes
          d&apos;une vidéo gratuite dans chaque matière. Active ton abonnement (1 500 FCFA) pour
          débloquer tous les cours et corrections.
        </p>
      </div>

      <button
        type="button"
        onClick={openPricingPlanModal}
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold transition-colors shrink-0 shadow-xs cursor-pointer"
      >
        <span>Activer mon abonnement</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default FreeDiscoveryBanner;
