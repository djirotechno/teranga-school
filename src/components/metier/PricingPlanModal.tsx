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

        if (!active) return;

        try {
          sessionStorage.setItem(STORAGE_KEY, sessionId);
        } catch {
          // ignore
        }

        if (!isActive) {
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pricing-modal-title"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="relative w-full max-w-2xl bg-[#FAF8F4] rounded-3xl shadow-2xl border border-stone-200/80 overflow-hidden max-h-[92vh] overflow-y-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Vert Téranga */}
        <div className="relative bg-[#0F3833] text-white px-6 py-6 sm:px-8 sm:py-7">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Fermer la fenêtre des tarifs"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#FDB813] text-xs font-bold mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Pass Téranga S&apos;cool · Terminale</span>
          </div>

          <h2
            id="pricing-modal-title"
            className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug pr-8"
          >
            Débloque tous tes cours pour réussir le Bac !
          </h2>
          <p className="text-xs sm:text-sm text-emerald-50/85 mt-1.5 leading-relaxed">
            Accède en illimité à toutes les vidéos, fascicules PDF, exercices corrigés et échanges
            avec nos enseignants.
          </p>
        </div>

        {/* Contenu */}
        <div className="p-6 sm:p-8 flex flex-col gap-5">
          {/* Les 2 formules sélectionnables */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Pack Mensuel */}
            <button
              type="button"
              onClick={() => setSelectedPlan('mensuel')}
              className={`text-left rounded-2xl p-5 transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                selectedPlan === 'mensuel'
                  ? 'bg-white border-2 border-[#E75A24] shadow-sm'
                  : 'bg-white border border-stone-200/90 hover:border-stone-300 shadow-xs'
              }`}
            >
              <div>
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    selectedPlan === 'mensuel' ? 'text-[#E75A24]' : 'text-stone-500'
                  }`}
                >
                  Mensuel
                </span>
                <h3 className="text-base font-extrabold text-stone-900 mt-0.5">
                  Pack Terminale Mensuel
                </h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span
                    className={`text-2xl sm:text-3xl font-black ${
                      selectedPlan === 'mensuel' ? 'text-[#E75A24]' : 'text-stone-900'
                    }`}
                  >
                    1 500 FCFA
                  </span>
                  <span className="text-xs font-medium text-stone-500">/ mois</span>
                </div>
              </div>
              <p className="text-xs text-stone-500">
                Sans engagement · Idéal pour démarrer sereinement.
              </p>
            </button>

            {/* Pack Annuel */}
            <button
              type="button"
              onClick={() => setSelectedPlan('annuel')}
              className={`relative text-left rounded-2xl p-5 transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                selectedPlan === 'annuel'
                  ? 'bg-white border-2 border-[#E75A24] shadow-sm'
                  : 'bg-white border border-stone-200/90 hover:border-stone-300 shadow-xs'
              }`}
            >
              <span className="absolute -top-3 right-4 px-2.5 py-0.5 rounded-full bg-[#E75A24] text-white text-[11px] font-bold shadow-xs">
                Recommandé · 2 mois offerts
              </span>
              <div>
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    selectedPlan === 'annuel' ? 'text-[#E75A24]' : 'text-stone-500'
                  }`}
                >
                  Annuel
                </span>
                <h3 className="text-base font-extrabold text-stone-900 mt-0.5">
                  Pack Terminale Annuel
                </h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span
                    className={`text-2xl sm:text-3xl font-black ${
                      selectedPlan === 'annuel' ? 'text-[#E75A24]' : 'text-stone-900'
                    }`}
                  >
                    15 000 FCFA
                  </span>
                  <span className="text-xs font-medium text-stone-500">/ an</span>
                </div>
              </div>
              <p className="text-xs text-stone-500">
                Couvre toute l&apos;année scolaire jusqu&apos;au Baccalauréat.
              </p>
            </button>
          </div>

          {/* Avantages inclus */}
          <div className="flex flex-col gap-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Inclus dans chaque formule
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-stone-700">
              <div className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-stone-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Tous les cours vidéo en haute définition</span>
              </div>
              <div className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-stone-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Fascicules et fiches PDF téléchargeables</span>
              </div>
              <div className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-stone-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Exercices corrigés et suivi de progression</span>
              </div>
              <div className="flex items-center gap-2.5 bg-white p-3 rounded-xl border border-stone-100">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Forum &amp; explications en Wolof et Français</span>
              </div>
            </div>
          </div>

          {/* Moyen de paiement */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F4EFE6] px-4 py-3 rounded-2xl">
            <div className="flex items-center gap-2 text-xs text-stone-600">
              <ShieldCheck className="w-4 h-4 text-[#0F3833] shrink-0" />
              <span className="font-semibold text-stone-800">Moyen de paiement :</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedMethod('wave')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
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
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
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
              className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}

          {/* Boutons d'action */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-5 py-3 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
            >
              Continuer en découverte gratuite
            </button>
            <button
              type="button"
              onClick={handleCheckout}
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Redirection vers le paiement...</span>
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
