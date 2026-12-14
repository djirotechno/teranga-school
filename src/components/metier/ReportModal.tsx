'use client';

import React, { useState, useEffect } from 'react';
import { Flag, X, Loader2, Check, AlertCircle } from 'lucide-react';
import type { SignalementTargetType } from '@/types/communication';

export interface ReportTarget {
  targetType: SignalementTargetType;
  targetId: string;
  extrait?: string | null;
  label?: string;
}

interface ReportModalProps {
  target: ReportTarget | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

const PRESET_REASONS = [
  'Propos inappropriés ou insultes',
  'Harcèlement ou menaces',
  'Spam ou publicité',
  'Contenu hors sujet ou trompeur',
  'Autre motif',
] as const;

export function ReportModal({ target, onClose, onSuccess }: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>(PRESET_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (target) {
      setSelectedReason(PRESET_REASONS[0]);
      setCustomReason('');
      setError(null);
      setSent(false);
    }
  }, [target]);

  if (!target) return null;

  const isCustom = selectedReason === 'Autre motif';
  const finalMotif = isCustom ? customReason.trim() : selectedReason;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (finalMotif.length < 3) {
      setError('Précise le motif du signalement (au moins 3 caractères).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/signalements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          target_type: target.targetType,
          target_id: target.targetId,
          motif: finalMotif.slice(0, 200),
          extrait: target.extrait ? target.extrait.trim().slice(0, 500) : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Impossible d'envoyer le signalement.");
        return;
      }

      setSent(true);
      onSuccess?.('Signalement transmis aux administrateurs. Merci !');
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch {
      setError('Erreur réseau lors de l’envoi du signalement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={() => !submitting && onClose()} />
      <div className="relative bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-stone-200 z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#111827]">
                Signaler {target.label ?? 'ce contenu'}
              </h3>
              <p className="text-xs text-stone-500">
                Votre signalement sera transmis aux administrateurs.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose()}
            className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {sent ? (
          <div className="py-8 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-stone-800">
              Signalement envoyé à la modération !
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            {target.extrait && (
              <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 text-xs text-stone-600 italic line-clamp-3">
                « {target.extrait} »
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-2">
                Motif du signalement
              </label>
              <div className="flex flex-col gap-2">
                {PRESET_REASONS.map((reason) => {
                  const active = selectedReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setSelectedReason(reason)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer flex items-center justify-between ${
                        active
                          ? 'bg-[#0F3833] text-white border-[#0F3833]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <span>{reason}</span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {isCustom && (
              <div>
                <label
                  htmlFor="report-custom-reason"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
                >
                  Précisez la raison *
                </label>
                <textarea
                  id="report-custom-reason"
                  rows={2}
                  required
                  minLength={3}
                  maxLength={200}
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Expliquez brièvement le problème..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm resize-none"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Flag className="w-4 h-4" />
                )}
                <span>Signaler</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default ReportModal;
