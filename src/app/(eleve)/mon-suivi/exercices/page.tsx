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
  GraduationCap,
  HelpCircle,
  Sparkles,
  Lock,
  BookOpenCheck,
} from 'lucide-react';
import { normalizeMatiereTag } from '@/lib/utils/formatters';
import { formatStudentSubmissionComment } from '@/lib/utils/exercices';
import { PdfViewerModal, isPdfFile, type PdfModalFile } from '@/components/media/PdfViewerModal';
import ScientificText from '@/components/sciences/ScientificText';

interface StudentQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex?: number;
  explanation?: string;
}

interface StudentQuizData {
  questions: StudentQuizQuestion[];
  source?: 'manual' | 'ai';
  bacSession?: string;
  bacSerie?: string;
}

interface ApiExerciceRow {
  id: string;
  titre: string;
  consignes: string;
  type?: 'qcm' | 'dissertation' | 'entrainement' | 'devoir' | 'epreuve_bac';
  difficulte?: 'facile' | 'moyen' | 'difficile';
  fichier_joint_url?: string | null;
  has_correction?: boolean;
  correction_texte?: string | null;
  correction_fichier_url?: string | null;
  quiz_data?: StudentQuizData | null;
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

type StatusTab = 'all' | 'bac' | 'todo' | 'submitted' | 'corrected';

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

  // Quiz modal state
  const [takingQuizExo, setTakingQuizExo] = useState<ApiExerciceRow | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<{
    note: number;
    correctCount: number;
    totalQuestions: number;
    feedback_texte: string;
    quiz_data: StudentQuizData;
  } | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 4000);
  };
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);

  const loadExercices = useCallback(async (): Promise<ApiExerciceRow[]> => {
    setIsLoading(true);
    try {
      const [res, matRes] = await Promise.all([
        fetch('/api/exercices', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/matieres', { credentials: 'include' }).catch(() => null),
      ]);
      let nextExercices: ApiExerciceRow[] = [];
      if (res.ok) {
        const json = await res.json();
        nextExercices = (json.exercices as ApiExerciceRow[]) ?? [];
        setExercices(nextExercices);
      }
      if (matRes && matRes.ok) {
        const matJson = await matRes.json().catch(() => ({}));
        if (Array.isArray(matJson.matieres)) {
          setMatiereNames(matJson.matieres.map((m: { nom: string }) => m.nom));
        }
      }
      return nextExercices;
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
    let bac = 0;
    let todo = 0;
    let submitted = 0;
    let corrected = 0;
    for (const e of exercices) {
      if (e.type === 'epreuve_bac') bac++;
      const st = e.soumission?.statut;
      if (st === 'corrige') corrected++;
      else if (st === 'envoye') submitted++;
      else todo++;
    }
    return { all: exercices.length, bac, todo, submitted, corrected };
  }, [exercices]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercices.filter((e) => {
      const st = e.soumission?.statut;
      if (statusTab === 'bac' && e.type !== 'epreuve_bac') return false;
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

  const openQuizModal = (exo: ApiExerciceRow) => {
    setTakingQuizExo(exo);
    setQuizAnswers({});
    setQuizResult(null);
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!takingQuizExo || submittingQuiz) return;
    const total = takingQuizExo.quiz_data?.questions?.length ?? 0;
    if (Object.keys(quizAnswers).length < total) {
      showToast('Réponds à toutes les questions avant de valider le quiz.', true);
      return;
    }

    setSubmittingQuiz(true);
    try {
      const res = await fetch(`/api/exercices/${takingQuizExo.id}/soumissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ quiz_answers: quizAnswers }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de corriger le quiz.', true);
        return;
      }

      setQuizResult({
        note: Number(json.note ?? 0),
        correctCount: Number(json.correctCount ?? 0),
        totalQuestions: Number(json.totalQuestions ?? total),
        feedback_texte: String(json.feedback_texte ?? ''),
        quiz_data: json.quiz_data ?? takingQuizExo.quiz_data,
      });
      showToast(`Quiz corrigé : ${json.note}/20 !`);
      await loadExercices();
    } finally {
      setSubmittingQuiz(false);
    }
  };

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

      const submittedId = submittingExo.id;
      const submittedTitle = submittingExo.titre;
      setSubmittingExo(null);
      const freshList = await loadExercices();
      const updatedExo = freshList.find((item) => item.id === submittedId);
      if (
        updatedExo &&
        (updatedExo.correction_texte || updatedExo.correction_fichier_url)
      ) {
        setSelectedExo(updatedExo);
        showToast(
          `Copie envoyée pour « ${submittedTitle} » ! Le corrigé officiel est maintenant débloqué.`
        );
      } else {
        showToast(`Copie envoyée pour « ${submittedTitle} » !`);
      }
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
            { key: 'bac', label: `Épreuves Bac (${counts.bac})` },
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
            const isBac = exo.type === 'epreuve_bac';
            const isInteractiveQuiz = Boolean(
              exo.quiz_data?.questions && exo.quiz_data.questions.length > 0
            );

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
                      {isBac && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0F3833] text-white">
                          <GraduationCap className="w-3 h-3" />
                          <span>
                            Épreuve Bac
                            {exo.quiz_data?.bacSession ? ` · ${exo.quiz_data.bacSession}` : ''}
                          </span>
                        </span>
                      )}
                      {isInteractiveQuiz && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F0EDFA] text-[#6644B8]">
                          <HelpCircle className="w-3 h-3" />
                          <span>Quiz · {exo.quiz_data?.questions.length} questions</span>
                        </span>
                      )}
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
                      {exo.has_correction && !isSubmitted && !isCorrected && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200/80"
                          title="Le corrigé officiel sera débloqué dès que tu auras déposé ta copie"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Corrigé après envoi</span>
                        </span>
                      )}
                      {(isSubmitted || isCorrected) &&
                        (exo.correction_texte || exo.correction_fichier_url) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0F3833]/10 text-[#0F3833] border border-[#0F3833]/20">
                            <BookOpenCheck className="w-3 h-3" />
                            <span>Corrigé débloqué</span>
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
                    {isCorrected ||
                    (isSubmitted && (exo.correction_texte || exo.correction_fichier_url))
                      ? 'Voir le corrigé'
                      : 'Consignes'}
                  </button>
                  {!isCorrected &&
                    (isInteractiveQuiz ? (
                      <button
                        type="button"
                        onClick={() => openQuizModal(exo)}
                        className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F3833] hover:bg-[#184540] text-white shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Faire le Quiz</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSubmitModal(exo)}
                        className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{isSubmitted ? 'Modifier ma copie' : 'Déposer'}</span>
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Quiz Modal */}
      {takingQuizExo && takingQuizExo.quiz_data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-stone-200 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F0EDFA] text-[#6644B8]">
                  <Sparkles className="w-3 h-3" />
                  <span>Quiz QCM · {takingQuizExo.matiere_nom}</span>
                </span>
                <h2 className="text-xl font-extrabold text-stone-900 mt-1.5">
                  {takingQuizExo.titre}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setTakingQuizExo(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {quizResult ? (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-[#0F3833] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-emerald-200 font-bold">
                      Résultat automatique
                    </p>
                    <p className="text-sm text-emerald-50 mt-1">{quizResult.feedback_texte}</p>
                  </div>
                  <div className="px-4 py-2 rounded-2xl bg-white text-[#0F3833] text-xl font-black shrink-0 text-center">
                    {quizResult.note} / 20
                  </div>
                </div>

                <div className="space-y-3">
                  {quizResult.quiz_data.questions.map((q, idx) => {
                    const chosen = quizAnswers[q.id];
                    const isGood = chosen === q.correctIndex;
                    return (
                      <div
                        key={q.id}
                        className={`p-4 rounded-2xl border space-y-2 ${
                          isGood
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-red-50/60 border-red-200'
                        }`}
                      >
                        <p className="text-sm font-bold text-stone-900">
                          {idx + 1}. <ScientificText text={q.question} />
                        </p>
                        <p className="text-xs text-stone-700">
                          Ta réponse :{' '}
                          <span className="font-bold">
                            <ScientificText text={q.options[chosen] ?? '—'} />
                          </span>
                        </p>
                        {!isGood && typeof q.correctIndex === 'number' && (
                          <p className="text-xs font-bold text-emerald-700">
                            Bonne réponse : <ScientificText text={q.options[q.correctIndex]} />
                          </p>
                        )}
                        {q.explanation && (
                          <ScientificText
                            text={q.explanation}
                            as="p"
                            className="text-xs text-stone-600"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setTakingQuizExo(null)}
                    className="px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold cursor-pointer"
                  >
                    Terminer
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitQuiz} className="space-y-4">
                {takingQuizExo.quiz_data.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200 space-y-2.5"
                  >
                    <p className="text-sm font-bold text-stone-900">
                      {idx + 1}. <ScientificText text={q.question} />
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const selected = quizAnswers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#0F3833] text-white border-[#0F3833] font-semibold'
                                : 'bg-white text-stone-800 border-stone-200 hover:border-[#E75A24]'
                            }`}
                          >
                            <span className="font-bold mr-2">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <ScientificText text={opt} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    disabled={submittingQuiz}
                    onClick={() => setTakingQuizExo(null)}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submittingQuiz}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                  >
                    {submittingQuiz && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Valider mes réponses</span>
                  </button>
                </div>
              </form>
            )}
          </div>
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
              <ScientificText
                text={selectedExo.consignes}
                as="div"
                className="text-sm text-stone-700 whitespace-pre-line leading-relaxed"
              />
              {selectedExo.fichier_joint_url && (
                isPdfFile(selectedExo.fichier_joint_url) ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPdfPreview({
                        url: selectedExo.fichier_joint_url!,
                        title: `Sujet — ${selectedExo.titre}`,
                        matiere: selectedExo.matiere_nom,
                        allowDownload: true,
                      })
                    }
                    className="inline-flex items-center gap-1.5 pt-2 text-xs font-bold text-[#0F3833] hover:text-[#E75A24] hover:underline cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Lire le sujet PDF</span>
                  </button>
                ) : (
                  <a
                    href={selectedExo.fichier_joint_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 pt-2 text-xs font-bold text-[#0F3833] hover:text-[#E75A24] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Télécharger / Ouvrir le sujet</span>
                  </a>
                )
              )}
            </div>

            {selectedExo.soumission && (
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <p className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                  Ma copie envoyée
                </p>
                {formatStudentSubmissionComment(selectedExo.soumission.commentaire_eleve) && (
                  <p className="text-sm text-stone-700 whitespace-pre-line">
                    {formatStudentSubmissionComment(selectedExo.soumission.commentaire_eleve)}
                  </p>
                )}
                {selectedExo.soumission.fichier_rendu_url && (
                  isPdfFile(selectedExo.soumission.fichier_rendu_url) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPdfPreview({
                          url: selectedExo.soumission!.fichier_rendu_url!,
                          title: `Ma copie — ${selectedExo.titre}`,
                          matiere: selectedExo.matiere_nom,
                          allowDownload: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E75A24] hover:underline cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Lire ma copie PDF</span>
                    </button>
                  ) : (
                    <a
                      href={selectedExo.soumission.fichier_rendu_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E75A24] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Ouvrir le fichier joint</span>
                    </a>
                  )
                )}
              </div>
            )}

            {selectedExo.soumission?.statut !== 'envoye' &&
              selectedExo.soumission?.statut !== 'corrige' &&
              selectedExo.has_correction && (
                <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-stone-200/70 text-stone-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-stone-800 uppercase tracking-wide">
                      Corrigé officiel verrouillé
                    </p>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      Fais l’exercice et dépose ta réponse avec ton raisonnement. Le corrigé
                      officiel sera débloqué automatiquement dès que tu auras déposé ta réponse.
                    </p>
                  </div>
                </div>
              )}

            {selectedExo.soumission?.statut === 'corrige' && (
              <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
                    Note &amp; retour de ton enseignant
                  </span>
                  {selectedExo.soumission.note !== null && (
                    <span className="text-sm font-extrabold text-emerald-700 bg-white px-3 py-0.5 rounded-full border border-emerald-200">
                      {selectedExo.soumission.note} / 20
                    </span>
                  )}
                </div>
                <ScientificText
                  text={selectedExo.soumission.feedback_texte || 'Aucun commentaire supplémentaire.'}
                  as="div"
                  className="text-sm text-emerald-950 leading-relaxed whitespace-pre-line"
                />
              </div>
            )}

            {(selectedExo.soumission?.statut === 'envoye' ||
              selectedExo.soumission?.statut === 'corrige') &&
              (selectedExo.correction_texte || selectedExo.correction_fichier_url) && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#0F3833]/[0.04] border border-[#0F3833]/20 space-y-3">
                  <div className="flex items-center gap-2">
                    <BookOpenCheck className="w-4 h-4 text-[#0F3833] shrink-0" />
                    <span className="text-xs font-extrabold text-[#0F3833] uppercase tracking-wide">
                      Corrigé officiel de l&apos;exercice
                    </span>
                  </div>
                  {selectedExo.correction_texte && (
                    <ScientificText
                      text={selectedExo.correction_texte}
                      as="div"
                      className="text-sm text-stone-800 leading-relaxed whitespace-pre-line"
                    />
                  )}
                  {selectedExo.correction_fichier_url && (
                    <button
                      type="button"
                      onClick={() =>
                        setPdfPreview({
                          url: selectedExo.correction_fichier_url!,
                          title: `Corrigé officiel — ${selectedExo.titre}`,
                          matiere: selectedExo.matiere_nom,
                          allowDownload: false,
                        })
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Consulter le corrigé PDF</span>
                    </button>
                  )}
                </div>
              )}

            {selectedExo.soumission?.statut === 'corrige' &&
              selectedExo.quiz_data?.questions &&
              selectedExo.quiz_data.questions.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-stone-700 uppercase tracking-wide">
                    Corrigé détaillé du Quiz
                  </p>
                  {selectedExo.quiz_data.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-stone-200 space-y-1.5"
                    >
                      <p className="text-xs sm:text-sm font-bold text-stone-900">
                        {idx + 1}. {q.question}
                      </p>
                      {typeof q.correctIndex === 'number' && q.options[q.correctIndex] && (
                        <p className="text-xs font-semibold text-emerald-700">
                          Bonne réponse : {q.options[q.correctIndex]}
                        </p>
                      )}
                      {q.explanation && (
                        <p className="text-xs text-stone-600">{q.explanation}</p>
                      )}
                    </div>
                  ))}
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
                    const isQuiz = Boolean(
                      target.quiz_data?.questions && target.quiz_data.questions.length > 0
                    );
                    setSelectedExo(null);
                    if (isQuiz) {
                      openQuizModal(target);
                    } else {
                      openSubmitModal(target);
                    }
                  }}
                  className="px-4 py-2 rounded-xl text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white cursor-pointer"
                >
                  {selectedExo.quiz_data?.questions && selectedExo.quiz_data.questions.length > 0
                    ? 'Faire le Quiz'
                    : selectedExo.soumission?.statut === 'envoye'
                    ? 'Modifier ma copie'
                    : 'Déposer ma copie'}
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
            className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 border border-stone-200 shadow-2xl space-y-4"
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
                Ta réponse et ton raisonnement
              </label>
              <textarea
                rows={5}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Explique ta démarche, les étapes de ton raisonnement et ta réponse finale (ou ajoute une précision sur ta copie jointe)..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E75A24]"
              />
            </div>

            {submittingExo.has_correction && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF8F4] border border-stone-200 text-xs text-stone-600">
                <BookOpenCheck className="w-3.5 h-3.5 text-[#0F3833] shrink-0 mt-0.5" />
                <span>
                  Dès l&apos;envoi de ta copie, le corrigé officiel de cet exercice sera
                  automatiquement débloqué et affiché.
                </span>
              </div>
            )}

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
      <PdfViewerModal file={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
