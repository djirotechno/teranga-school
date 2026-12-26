'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  X,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useSession } from '@/lib/auth-client';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { fetchSubscriptionStatusDeduplicated } from '@/hooks/useSubscriptionStatus';
import { getUserPole } from '@/types/user';

const STORAGE_KEY = 'teranga_pricing_modal_shown_session';
const OPEN_EVENT = 'teranga:open-pricing-modal';
const ENABLE_ENTRY_AUTO_OPEN =
  process.env.NEXT_PUBLIC_ENABLE_ENTRY_PRICING_MODAL === 'true';

export function openPricingPlanModal() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  }
}

export function PricingPlanModal() {
  const pathname = usePathname();
  const { data: sessionData, isPending: isSessionPending } = useSession();
  const { profile, isLoading: isProfileLoading } = useCurrentProfile();

  const [isOpen, setIsOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'mensuel' | 'annuel'>('mensuel');
  const [selectedMethod, setSelectedMethod] = useState<'wave' | 'orange_money'>('wave');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sessionId = sessionData?.session?.id;

  // Ouverture manuelle depuis le bouton "Activer mon abonnement"
  useEffect(() => {
    const handleOpen = () => {
      setErrorMsg(null);
      setIsOpen(true);
    };
    window.addEventListener(OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_EVENT, handleOpen);
  }, []);

  // Ouverture automatique à chaque connexion (suspendue par défaut ; réactivable via NEXT_PUBLIC_ENABLE_ENTRY_PRICING_MODAL=true)
  useEffect(() => {
    if (!ENABLE_ENTRY_AUTO_OPEN) return;
    if (isSessionPending || isProfileLoading) return;
    if (!profile || profile.role !== 'eleve' || !sessionId) return;

    // Ne pas afficher par-dessus la page d'abonnement elle-même
    if (pathname?.startsWith('/compte/abonnement')) return;

    try {
      const alreadyShownForSession = sessionStorage.getItem(STORAGE_KEY);
      if (alreadyShownForSession === sessionId) return;
    } catch {
      // sessionStorage indisponible
    }

    let active = true;
    (async () => {
      try {
        const status = await fetchSubscriptionStatusDeduplicated(profile.id);
        if (!active || !status) return;

        try {
          sessionStorage.setItem(STORAGE_KEY, sessionId);
        } catch {
          // ignore
        }

        if (!status.hasPaidSubscription) {
          setIsOpen(true);
        }
      } catch {
        // Silencieux en cas d'erreur réseau
      }
    })();

    return () => {
      active = false;
    };
  }, [profile, sessionId, isSessionPending, isProfileLoading, pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleCheckout = async () => {
    if (isSubmitting) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/abonnements/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          plan: selectedPlan,
          methode_paiement: selectedMethod,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(
          json.error ?? "Impossible d'initier le paiement pour le moment. Réessaie dans un instant."
        );
        return;
      }

      if (json.mode === 'redirect' && typeof json.checkout_url === 'string' && json.checkout_url) {
        window.location.href = json.checkout_url;
        return;
      }

      setErrorMsg(
        json.message ?? 'Redirection vers le paiement impossible. Veuillez réessayer.'
      );
    } catch {
      setErrorMsg('Erreur réseau. Vérifie ta connexion puis réessaie.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isReligionPole =
    profile?.pole === 'religion' || getUserPole(profile?.preferences) === 'religion';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pricing-modal-title"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="relative w-full max-w-xl bg-[#FAF8F4] rounded-3xl shadow-2xl border border-stone-200/80 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Vert Téranga (compact) */}
        <div className="relative bg-[#0F3833] text-white px-5 py-4 sm:px-6 sm:py-4.5">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Fermer la fenêtre des tarifs"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-[#FDB813] text-[11px] font-bold mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span>
              {isReligionPole ? "Pass Téranga S'cool · Pôle Religion" : "Pass Téranga S'cool · Pôle École"}
            </span>
          </div>

          <h2
            id="pricing-modal-title"
            className="text-lg sm:text-xl font-extrabold tracking-tight leading-snug pr-8"
          >
            {isReligionPole
              ? 'Débloque tous les cours du Pôle Religion'
              : 'Débloque tous tes cours en illimité'}
          </h2>
        </div>

        {/* Contenu compact (sans défilement) */}
        <div className="p-4 sm:p-5 flex flex-col gap-3.5">
          {/* Les 2 formules côte à côte */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            {/* Pack Mensuel */}
            <button
              type="button"
              onClick={() => setSelectedPlan('mensuel')}
              className={`text-left rounded-2xl p-3.5 transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                selectedPlan === 'mensuel'
                  ? 'bg-white border-2 border-[#E75A24] shadow-sm'
                  : 'bg-white border border-stone-200/90 hover:border-stone-300 shadow-xs'
              }`}
            >
              <div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    selectedPlan === 'mensuel' ? 'text-[#E75A24]' : 'text-stone-500'
                  }`}
                >
                  Mensuel
                </span>
                <h3 className="text-xs sm:text-sm font-extrabold text-stone-900 mt-0.5 leading-tight">
                  {isReligionPole ? 'Pack Religion Mensuel' : 'Pack École Mensuel'}
                </h3>
                <div className="mt-2 flex items-baseline gap-1 flex-wrap">
                  <span
                    className={`text-lg sm:text-2xl font-black tabular-nums ${
                      selectedPlan === 'mensuel' ? 'text-[#E75A24]' : 'text-stone-900'
                    }`}
                  >
                    1 500 FCFA
                  </span>
                  <span className="text-[11px] font-medium text-stone-500">/ mois</span>
                </div>
              </div>
              <p className="text-[11px] text-stone-500 leading-snug">
                Sans engagement
              </p>
            </button>

            {/* Pack Annuel */}
            <button
              type="button"
              onClick={() => setSelectedPlan('annuel')}
              className={`relative text-left rounded-2xl p-3.5 transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                selectedPlan === 'annuel'
                  ? 'bg-white border-2 border-[#E75A24] shadow-sm'
                  : 'bg-white border border-stone-200/90 hover:border-stone-300 shadow-xs'
              }`}
            >
              <span className="absolute -top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#E75A24] text-white text-[10px] font-bold shadow-xs">
                2 mois offerts
              </span>
              <div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    selectedPlan === 'annuel' ? 'text-[#E75A24]' : 'text-stone-500'
                  }`}
                >
                  Annuel
                </span>
                <h3 className="text-xs sm:text-sm font-extrabold text-stone-900 mt-0.5 leading-tight">
                  {isReligionPole ? 'Pack Religion Annuel' : 'Pack École Annuel'}
                </h3>
                <div className="mt-2 flex items-baseline gap-1 flex-wrap">
                  <span
                    className={`text-lg sm:text-2xl font-black tabular-nums ${
                      selectedPlan === 'annuel' ? 'text-[#E75A24]' : 'text-stone-900'
                    }`}
                  >
                    15 000 FCFA
                  </span>
                  <span className="text-[11px] font-medium text-stone-500">/ an</span>
                </div>
              </div>
              <p className="text-[11px] text-stone-500 leading-snug">
                Toute l&apos;année incluse
              </p>
            </button>
          </div>

          {/* Avantages inclus (compact 2x2) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 bg-white px-3.5 py-2.5 rounded-2xl border border-stone-200/70 text-xs text-stone-700">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Toutes les vidéos HD en illimité</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Fiches PDF &amp; ressources de cours</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {isReligionPole ? 'Parcours Lecture, Fiqh & Coran' : 'Exercices & corrigés officiels'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Échanges directs avec tes profs</span>
            </div>
          </div>

          {/* Moyen de paiement */}
          <div className="flex items-center justify-between gap-2 bg-[#F4EFE6] px-3.5 py-2.5 rounded-2xl flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-stone-700">
              <ShieldCheck className="w-4 h-4 text-[#0F3833] shrink-0" />
              <span className="font-semibold">Paiement :</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedMethod('wave')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedMethod === 'wave'
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300'
                }`}
              >
                Wave Money
              </button>
              <button
                type="button"
                onClick={() => setSelectedMethod('orange_money')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedMethod === 'orange_money'
                    ? 'bg-[#E75A24] text-white border-[#E75A24]'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-stone-300'
                }`}
              >
                Orange Money
              </button>
            </div>
          </div>

          {/* Message d'erreur éventuel */}
          {errorMsg && (
            <div
              role="alert"
              className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {/* Boutons d'action */}
          <div className="flex items-center justify-between sm:justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
            >
              Plus tard
            </button>
            <button
              type="button"
              onClick={handleCheckout}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Redirection...</span>
                </>
              ) : (
                <>
                  <span>
                    Activer ({selectedPlan === 'mensuel' ? '1 500 FCFA' : '15 000 FCFA'})
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PricingPlanModal;
