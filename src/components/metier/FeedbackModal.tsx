'use client';

import React, { useState } from 'react';
import { Star, X, Loader2, CheckCircle2, MessageSquareHeart } from 'lucide-react';
import type { AvisCategorie } from '@/lib/avis-schema';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: Array<{ value: AvisCategorie; label: string }> = [
  { value: 'cours', label: 'Cours & vidéos' },
  { value: 'professeurs', label: 'Enseignants & suivi' },
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'bug', label: 'Problème technique' },
  { value: 'autre', label: 'Autre' },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Très insuffisant',
  2: 'À améliorer',
  3: 'Correct',
  4: 'Très bien',
  5: 'Excellent !',
};

export function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
  const [note, setNote] = useState<number>(5);
  const [hoverNote, setHoverNote] = useState<number | null>(null);
  const [categorie, setCategorie] = useState<AvisCategorie>('cours');
  const [commentaire, setCommentaire] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setErrorMsg(null);
    setSubmitted(false);
    setCommentaire('');
    setNote(5);
    setCategorie('cours');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = commentaire.trim();
    if (trimmed.length < 5) {
      setErrorMsg('Merci d’écrire au moins 5 caractères pour ton avis.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/avis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          note,
          categorie,
          commentaire: trimmed,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || "Impossible d'envoyer ton avis pour le moment.");
        return;
      }
      setSubmitted(true);
    } catch {
      setErrorMsg('Erreur réseau. Réessaie dans un instant.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeRating = hoverNote ?? note;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={resetAndClose}
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200/80 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FBECE2] text-[#E75A24] flex items-center justify-center shrink-0">
              <MessageSquareHeart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F3833]">
                Donner mon avis
              </h2>
              <p className="text-xs text-stone-500">
                Ton retour nous aide à améliorer Téranga S&apos;cool
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Fermer"
            className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-5 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-[#EBF4EE] text-[#236B48] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-[#0F3833]">
                Merci pour ton avis !
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                Ton message a bien été transmis à l&apos;équipe Téranga S&apos;cool.
              </p>
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              className="w-full py-2.5 px-5 rounded-xl bg-[#0F3833] hover:bg-[#14443F] text-white text-sm font-bold cursor-pointer transition-colors"
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {errorMsg}
              </div>
            )}

            {/* Étoiles */}
            <div className="bg-[#FAF8F4] rounded-2xl p-4 border border-stone-200/70 text-center space-y-2">
              <p className="text-xs font-bold text-stone-700">
                Comment évalues-tu ton expérience ?
              </p>
              <div className="flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= activeRating;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverNote(star)}
                      onMouseLeave={() => setHoverNote(null)}
                      onClick={() => setNote(star)}
                      aria-label={`${star} étoile${star > 1 ? 's' : ''}`}
                      className="p-1 transition-transform hover:scale-110 cursor-pointer"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          filled
                            ? 'fill-[#FDB813] text-[#FDB813]'
                            : 'text-stone-300'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="text-xs font-semibold text-[#0F3833]">
                {activeRating}/5 — {RATING_LABELS[activeRating]}
              </p>
            </div>

            {/* Catégorie */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Sujet de ton avis
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategorie(cat.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                      categorie === cat.value
                        ? 'bg-[#0F3833] text-white border-[#0F3833]'
                        : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Commentaire texte */}
            <div>
              <label
                htmlFor="avis-commentaire"
                className="block text-xs font-bold text-stone-700 mb-1.5"
              >
                Ton message *
              </label>
              <textarea
                id="avis-commentaire"
                rows={4}
                required
                minLength={5}
                maxLength={1500}
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                placeholder="Dis-nous ce que tu apprécies ou ce que nous pouvons améliorer..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF8F4] border border-stone-200 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-[#0F3833] resize-none"
              />
              <p className="text-[11px] text-stone-400 text-right mt-1">
                {commentaire.length} / 1 500
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Envoyer mon avis</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default FeedbackModal;
