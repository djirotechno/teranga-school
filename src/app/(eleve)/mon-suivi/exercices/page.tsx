'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Paperclip,
  Search,
  Upload,
  X,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { normalizeMatiereTag } from '@/lib/utils/formatters';

interface ApiExerciceRow {
  id: string;
  titre: string;
  consignes: string;
  date_limite: string | null;
  matiere_nom: string;
  enseignant_nom: string;
  soumission: {
    id: string;
    statut: 'a_faire' | 'envoye' | 'corrige';
    note: number | null;
    feedback_texte: string | null;
    fichier_rendu_url: string | null;
    commentaire_eleve: string | null;
    soumis_at: string | null;
    corrige_at: string | null;
  } | null;
}

type StatusTab = 'all' | 'todo' | 'submitted' | 'corrected';

function formatDate(iso?: string | null): string {
  if (!iso) return 'Sans date limite';
  return new Date(iso).toLocaleDateString('fr-SN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function MonSuiviExercicesPage() {
  const [exercices, setExercices] = useState<ApiExerciceRow[]>([]);
  const [matiereNames, setMatiereNames] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [matiereFilter, setMatiereFilter] = useState<string>('Tout');
  const [searchQuery, setSearchQuery] = useState('');

  // Active modals
  const [selectedExo, setSelectedExo] = useState<ApiExerciceRow | null>(null);
  const [submittingExo, setSubmittingExo] = useState<ApiExerciceRow | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [commentText, setCommentText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 4000);
  };

  const loadExercices = useCallback(async () => {
    setIsLoading(true);
    try {
      const [res, matRes] = await Promise.all([
        fetch('/api/exercices', { credentials: 'include' }),
        fetch('/api/matieres', { credentials: 'include' }).catch(() => null),
      ]);
      if (res.ok) {
        const json = await res.json();
        setExercices((json.exercices as ApiExerciceRow[]) ?? []);
      }
      if (matRes && matRes.ok) {
        const matJson = await matRes.json().catch(() => ({}));
        if (Array.isArray(matJson.matieres)) {
          setMatiereNames(matJson.matieres.map((m: { nom: string }) => m.nom));
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExercices();
  }, [loadExercices]);

  const matiereFilters = useMemo(() => {
    const tags = ['Tout'];
    for (const nom of matiereNames) {
      const normalized = normalizeMatiereTag(nom);
      if (normalized && !tags.includes(normalized)) tags.push(normalized);
    }
    for (const e of exercices) {
      const normalized = normalizeMatiereTag(e.matiere_nom);
      if (normalized && !tags.includes(normalized)) tags.push(normalized);
    }
    if (tags.length === 1) {
      tags.push('Français', 'Histoire-Géo', 'Philosophie', 'Mathématiques', 'Sciences Physiques', 'SVT');
    }
    return tags;
  }, [matiereNames, exercices]);

  const counts = useMemo(() => {
    let todo = 0;
    let submitted = 0;
    let corrected = 0;
    for (const e of exercices) {
      const st = e.soumission?.statut;
      if (st === 'corrige') corrected++;
      else if (st === 'envoye') submitted++;
      else todo++;
    }
    return { all: exercices.length, todo, submitted, corrected };
  }, [exercices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercices.filter((e) => {
      const st = e.soumission?.statut;
      if (statusTab === 'todo' && (st === 'envoye' || st === 'corrige')) return false;
      if (statusTab === 'submitted' && st !== 'envoye') return false;
      if (statusTab === 'corrected' && st !== 'corrige') return false;

      if (matiereFilter !== 'Tout' && normalizeMatiereTag(e.matiere_nom) !== matiereFilter) {
        return false;
      }

      if (!q) return true;
      return (
        e.titre.toLowerCase().includes(q) ||
        e.consignes.toLowerCase().includes(q) ||
        e.matiere_nom.toLowerCase().includes(q) ||
        e.enseignant_nom.toLowerCase().includes(q)
      );
    });
  }, [exercices, statusTab, matiereFilter, searchQuery]);

  const openSubmitModal = (exo: ApiExerciceRow) => {
    setSubmittingExo(exo);
    setUploadFile(null);
    setCommentText(exo.soumission?.commentaire_eleve ?? '');
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submittingExo || isSubmitting) return;

    if (!uploadFile && !commentText.trim()) {
      showToast('Ajoutez un fichier PDF/image ou rédigez votre réponse.', true);
      return;
    }

    setIsSubmitting(true);
    try {
      let uploadedUrl: string | null = submittingExo.soumission?.fichier_rendu_url ?? null;

      if (uploadFile) {
        const fd = new FormData();
        fd.append('file', uploadFile);
        fd.append('bucket', 'devoirs-eleves');
        fd.append('prefix', submittingExo.id);

        const upRes = await fetch('/api/uploads', {
          method: 'POST',
          credentials: 'include',
          body: fd,
        });
        const upJson = await upRes.json().catch(() => ({}));
        if (!upRes.ok) {
          showToast(upJson.error ?? "Erreur lors de l'envoi du fichier.", true);
          return;
        }
        uploadedUrl = upJson.url ?? null;
      }

      const res = await fetch(`/api/exercices/${submittingExo.id}/soumissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fichier_rendu_url: uploadedUrl,
          commentaire_eleve: commentText.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? "Impossible d'envoyer votre copie.", true);
        return;
      }

      showToast(`Copie envoyée pour « ${submittingExo.titre} » !`);
      setSubmittingExo(null);
      await loadExercices();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6 pb-12">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs sm:text-sm font-medium border ${toast.error
              ? 'bg-red-900 text-white border-red-700'
              : 'bg-[#0F3833] text-white border-white/10'
            }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3">
        <Link
          href="/mon-suivi"
          className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-50 shadow-xs transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à Mon suivi</span>
        </Link>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Mes exercices &amp; devoirs
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Consulte les consignes, dépose tes copies et retrouve les corrections détaillées de tes enseignants.
          </p>
        </div>
      </div>

      {/* Search + Matière Pills */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 bg-white rounded-2xl border border-stone-200/80 px-3.5 py-2.5 flex items-center shadow-xs">
          <Search className="w-4 h-4 text-stone-400 mr-2.5 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un exercice ou un enseignant..."
            className="w-full bg-transparent text-sm text-stone-800 placeholder-stone-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-1 text-stone-400 hover:text-stone-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {matiereFilters.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMatiereFilter(m)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${matiereFilter === m
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
                }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { key: 'all', label: `Tous (${counts.all})` },
            { key: 'todo', label: `À faire (${counts.todo})` },
            { key: 'submitted', label: `Envoyés (${counts.submitted})` },
            { key: 'corrected', label: `Corrigés (${counts.corrected})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusTab(tab.key)}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${statusTab === tab.key
                ? 'bg-[#FBECE2] text-[#E75A24] shadow-xs'
                : 'bg-stone-200/60 text-stone-600 hover:text-stone-900 hover:bg-stone-200'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Exercise Cards */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-10 border border-stone-200/80 shadow-xs flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement de tes exercices...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs text-stone-500 flex flex-col items-center gap-3">
          <FileText className="w-10 h-10 text-stone-300" />
          <p className="text-sm font-medium text-stone-700">
            Aucun exercice ne correspond à ces filtres.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {filtered.map((exo) => {
            const st = exo.soumission?.statut;
            const isCorrected = st === 'corrige';
            const isSubmitted = st === 'envoye';

            return (
              <div
                key={exo.id}
                className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs hover:border-[#E75A24]/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${isCorrected
                        ? 'bg-emerald-50 text-emerald-700'
                        : isSubmitted
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-[#FBECE2] text-[#C85A2B]'
                      }`}
                  >
                    {isCorrected ? (
                      <Award className="w-5 h-5" />
                    ) : isSubmitted ? (
                      <Clock className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                        {exo.matiere_nom}
                      </span>
                      {isCorrected && exo.soumission?.note !== null && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                          Note : {exo.soumission?.note}/20
                        </span>
                      )}
                      {isSubmitted && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                          En attente de correction
                        </span>
                      )}
                      {!isCorrected && !isSubmitted && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FBECE2] text-[#C85A2B]">
                          À faire
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-stone-900 text-base mt-1.5">
                      {exo.titre}
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5 line-clamp-2">
                      {exo.consignes}
                    </p>
                    <div className="flex items-center flex-wrap gap-3 text-[11px] text-stone-400 mt-1.5">
                      <span>Enseignant : {exo.enseignant_nom}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Échéance : {formatDate(exo.date_limite)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedExo(exo)}
                    className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    {isCorrected ? 'Voir correction' : 'Consignes'}
                  </button>
                  {!isCorrected && (
                    <button
                      type="button"
                      onClick={() => openSubmitModal(exo)}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all inline-flex items-center gap-1.5"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{isSubmitted ? 'Modifier ma copie' : 'Déposer'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail / Feedback Modal */}
      {selectedExo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 border border-stone-200 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FBECE2] text-[#C85A2B]">
                  {selectedExo.matiere_nom}
                </span>
                <h2 className="text-xl font-extrabold text-stone-900 mt-2">
                  {selectedExo.titre}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Par {selectedExo.enseignant_nom} · Échéance : {formatDate(selectedExo.date_limite)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExo(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200/80 space-y-1.5">
              <p className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                Consignes de l&apos;exercice
              </p>
              <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                {selectedExo.consignes}
              </p>
            </div>

            {selectedExo.soumission && (
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <p className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                  Ma copie envoyée
                </p>
                {selectedExo.soumission.commentaire_eleve && (
                  <p className="text-sm text-stone-700 whitespace-pre-line">
                    {selectedExo.soumission.commentaire_eleve}
                  </p>
                )}
                {selectedExo.soumission.fichier_rendu_url && (
                  <a
                    href={selectedExo.soumission.fichier_rendu_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E75A24] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Ouvrir le fichier joint</span>
                  </a>
                )}
              </div>
            )}

            {selectedExo.soumission?.statut === 'corrige' && (
              <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
                    Correction de l&apos;enseignant
                  </span>
                  {selectedExo.soumission.note !== null && (
                    <span className="text-sm font-extrabold text-emerald-700 bg-white px-3 py-0.5 rounded-full border border-emerald-200">
                      {selectedExo.soumission.note} / 20
                    </span>
                  )}
                </div>
                <p className="text-sm text-emerald-950 leading-relaxed whitespace-pre-line">
                  {selectedExo.soumission.feedback_texte || 'Aucun commentaire supplémentaire.'}
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedExo(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
              >
                Fermer
              </button>
              {selectedExo.soumission?.statut !== 'corrige' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedExo;
                    setSelectedExo(null);
                    openSubmitModal(target);
                  }}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white"
                >
                  Déposer ma copie
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submit Modal */}
      {submittingExo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitWork}
            className="bg-white rounded-3xl max-w-lg w-full p-6 border border-stone-200 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  Déposer ma copie
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">{submittingExo.titre}</p>
              </div>
              <button
                type="button"
                onClick={() => setSubmittingExo(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-stone-700">
                Fichier joint (PDF, photo de copie...)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*,.doc,.docx"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-4 rounded-2xl border-2 border-dashed border-stone-200 hover:border-[#E75A24]/60 bg-stone-50 text-stone-600 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Paperclip className="w-4 h-4 text-[#E75A24]" />
                <span>
                  {uploadFile ? uploadFile.name : 'Choisir un fichier depuis mon appareil'}
                </span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700">
                Réponse rédigée ou commentaire pour l&apos;enseignant
              </label>
              <textarea
                rows={4}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Rédige ta réponse ou ajoute une note pour ton professeur..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E75A24]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubmittingExo(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white inline-flex items-center gap-2 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Envoyer ma copie</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
