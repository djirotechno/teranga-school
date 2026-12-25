'use client';

import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { useSubscriptionStatus } from '@/hooks/useSubscriptionStatus';
import { openPricingPlanModal } from '@/components/metier/PricingPlanModal';

export function FreeDiscoveryBanner({ className = '' }: { className?: string }) {
  const { profile } = useCurrentProfile();
  const { status, isLoading, hasPaidSubscription } = useSubscriptionStatus();

  const showBanner =
    Boolean(profile && profile.role === 'eleve') &&
    !isLoading &&
    status !== null &&
    !hasPaidSubscription;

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
          <strong className="font-bold text-white">Essai gratuit de 3 jours :</strong> bienvenue !
          Tu bénéficies de 3 jours d&apos;essai gratuit pour découvrir la plateforme. Active ton
          abonnement (1 500 FCFA) pour continuer à accéder à tous les cours et corrections.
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
