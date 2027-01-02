'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Plus,
  FileText,
  Clock,
  CheckCircle2,
  Award,
  Pencil,
  Trash2,
  X,
  Upload,
  ExternalLink,
  Calendar,
  Search,
  Loader2,
  AlertCircle,
  ClipboardCheck,
  BookOpen,
  Sparkles,
  GraduationCap,
  Lock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { getMatiereTagClasses, normalizeMatiereTag } from '@/lib/utils/formatters';
import {
  formatStudentSubmissionComment,
  parseNoteInput,
  sanitizeQuizQuestions,
} from '@/lib/utils/exercices';
import QuizBuilder from '@/components/metier/QuizBuilder';
import FormulaButton from '@/components/sciences/FormulaButton';
import ScientificText from '@/components/sciences/ScientificText';
import { hasScientificMarkup } from '@/lib/sciences/scientific-parser';
import { PdfViewerModal, isPdfFile, type PdfModalFile } from '@/components/media/PdfViewerModal';
import type { QuizData, QuizQuestion } from '@/types/pedagogie';

type TabKey = 'mes_exercices' | 'epreuves_bac' | 'a_corriger' | 'corriges';
type ExerciceType = 'qcm' | 'dissertation' | 'entrainement' | 'devoir' | 'epreuve_bac';
type ExerciceDifficulty = 'facile' | 'moyen' | 'difficile';
type PublicationStatus = 'brouillon' | 'publie' | 'archive';

interface TeacherExerciceRow {
  id: string;
  titre: string;
  consignes: string;
  type: ExerciceType;
  difficulte: ExerciceDifficulty;
  fichier_joint_url: string | null;
  has_correction?: boolean;
  correction_texte?: string | null;
  correction_fichier_url?: string | null;
  quiz_data?: QuizData | null;
  date_limite: string | null;
  statut: PublicationStatus;
  matiere_id: string;
  matiere_nom: string;
  chapitre_id: string | null;
  chapitre_label: string | null;
  created_at: string;
  soumissions_en_attente: number;
  soumissions_corrigees: number;
}

interface TeacherSoumissionRow {
  id: string;
  exercice_id: string;
  exercice_titre: string;
  matiere_nom: string;
  eleve_id: string;
  eleve_nom: string;
  eleve_classe: string;
  statut: 'a_faire' | 'envoye' | 'corrige';
  note: number | null;
  feedback_texte: string | null;
  fichier_rendu_url: string | null;
  commentaire_eleve: string | null;
  soumis_at: string | null;
  corrige_at: string | null;
}

interface MatiereOpt {
  id: string;
  nom: string;
  slug: string;
}

interface ChapitreOpt {
  id: string;
  matiere_id: string;
  numero: string;
  titre: string;
}

const TYPE_LABELS: Record<ExerciceType, string> = {
  devoir: 'Devoir',
  dissertation: 'Dissertation',
  entrainement: 'Entraînement',
  qcm: 'Quiz / QCM',
  epreuve_bac: 'Épreuve Bac',
};

const DIFFICULTY_LABELS: Record<ExerciceDifficulty, { label: string; cls: string }> = {
  facile: { label: 'Facile', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  moyen: { label: 'Moyen', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  difficile: { label: 'Difficile', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const STATUS_LABELS: Record<PublicationStatus, { label: string; cls: string }> = {
  publie: { label: 'Publié', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  brouillon: { label: 'Brouillon', cls: 'bg-stone-100 text-stone-600 border-stone-200' },
  archive: { label: 'Archivé', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-SN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function EnseignantExercicesPage() {
  const { profile } = useCurrentProfile();
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const correctionPdfInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<TabKey>('mes_exercices');
  const [exercicesList, setExercicesList] = useState<TeacherExerciceRow[]>([]);
  const [soumissions, setSoumissions] = useState<TeacherSoumissionRow[]>([]);
  const [matieres, setMatieres] = useState<MatiereOpt[]>([]);
  const [chapitres, setChapitres] = useState<ChapitreOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [matiereFilter, setMatiereFilter] = useState<string>('Tout');

  // Create / Edit modal state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingExo, setEditingExo] = useState<TeacherExerciceRow | null>(null);
  const [titre, setTitre] = useState('');
  const [consignes, setConsignes] = useState('');
  const [matiereId, setMatiereId] = useState('');
  const [chapitreId, setChapitreId] = useState('');
  const [typeExo, setTypeExo] = useState<ExerciceType>('devoir');
  const [difficulte, setDifficulte] = useState<ExerciceDifficulty>('moyen');
  const [dateLimite, setDateLimite] = useState('');
  const [statut, setStatut] = useState<PublicationStatus>('publie');
  const [fichierJointUrl, setFichierJointUrl] = useState<string | null>(null);
  const [correctionTexte, setCorrectionTexte] = useState('');
  const [correctionFichierUrl, setCorrectionFichierUrl] = useState<string | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizSource, setQuizSource] = useState<'manual' | 'ai'>('manual');
  const [bacSession, setBacSession] = useState('');
  const [bacSerie, setBacSerie] = useState('');
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadingCorrectionPdf, setUploadingCorrectionPdf] = useState(false);
  const [savingExo, setSavingExo] = useState(false);

  // Delete state
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Grading modal state
  const [gradingSub, setGradingSub] = useState<TeacherSoumissionRow | null>(null);
  const [showGradingCorrectionRef, setShowGradingCorrectionRef] = useState(false);
  const [gradeNote, setGradeNote] = useState('14');
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);

  // Toast
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    if (!profile) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/exercices?scope=enseignant', {
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de charger les exercices.', true);
        return;
      }

      setExercicesList((json.exercices as TeacherExerciceRow[]) ?? []);
      setSoumissions((json.soumissions as TeacherSoumissionRow[]) ?? []);
      setMatieres((json.matieres as MatiereOpt[]) ?? []);
      setChapitres((json.chapitres as ChapitreOpt[]) ?? []);
    } finally {
      setIsLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingSoumissions = useMemo(
    () => soumissions.filter((s) => s.statut === 'envoye'),
    [soumissions]
  );
  const gradedSoumissions = useMemo(
    () => soumissions.filter((s) => s.statut === 'corrige'),
    [soumissions]
  );

  const matiereFilters = useMemo(() => {
    const tags = ['Tout'];
    for (const m of matieres) {
      const t = normalizeMatiereTag(m.nom);
      if (t && !tags.includes(t)) tags.push(t);
    }
    return tags;
  }, [matieres]);

  const bacExercicesCount = useMemo(
    () => exercicesList.filter((e) => e.type === 'epreuve_bac').length,
    [exercicesList]
  );

  const filteredExercices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exercicesList.filter((e) => {
      if (activeTab === 'epreuves_bac' && e.type !== 'epreuve_bac') {
        return false;
      }
      if (matiereFilter !== 'Tout' && normalizeMatiereTag(e.matiere_nom) !== matiereFilter) {
        return false;
      }
      if (!q) return true;
      return (
        e.titre.toLowerCase().includes(q) ||
        e.consignes.toLowerCase().includes(q) ||
        e.matiere_nom.toLowerCase().includes(q) ||
        (e.chapitre_label && e.chapitre_label.toLowerCase().includes(q))
      );
    });
  }, [activeTab, exercicesList, matiereFilter, searchQuery]);

  const filteredPending = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pendingSoumissions.filter((s) => {
      if (matiereFilter !== 'Tout' && normalizeMatiereTag(s.matiere_nom) !== matiereFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.eleve_nom.toLowerCase().includes(q) ||
        s.exercice_titre.toLowerCase().includes(q) ||
        s.matiere_nom.toLowerCase().includes(q)
      );
    });
  }, [pendingSoumissions, matiereFilter, searchQuery]);

  const filteredGraded = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gradedSoumissions.filter((s) => {
      if (matiereFilter !== 'Tout' && normalizeMatiereTag(s.matiere_nom) !== matiereFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.eleve_nom.toLowerCase().includes(q) ||
        s.exercice_titre.toLowerCase().includes(q) ||
        s.matiere_nom.toLowerCase().includes(q) ||
        (s.feedback_texte && s.feedback_texte.toLowerCase().includes(q))
      );
    });
  }, [gradedSoumissions, matiereFilter, searchQuery]);

  const editorChapitres = useMemo(
    () => chapitres.filter((c) => c.matiere_id === matiereId),
    [chapitres, matiereId]
  );

  const openCreateModal = (initialType: ExerciceType = 'devoir') => {
    setEditingExo(null);
    setTitre('');
    setConsignes('');
    const defaultMatId = matieres[0]?.id ?? '';
    setMatiereId(defaultMatId);
    setChapitreId('');
    setTypeExo(initialType);
    setDifficulte('moyen');
    setDateLimite('');
    setStatut('publie');
    setFichierJointUrl(null);
    setCorrectionTexte('');
    setCorrectionFichierUrl(null);
    setQuizQuestions([]);
    setQuizSource('manual');
    setBacSession(initialType === 'epreuve_bac' ? 'Bac 2025' : '');
    setBacSerie(initialType === 'epreuve_bac' ? 'Terminale L/S' : '');
    setIsEditorOpen(true);
  };

  const openEditModal = (exo: TeacherExerciceRow) => {
    setEditingExo(exo);
    setTitre(exo.titre);
    setConsignes(exo.consignes);
    setMatiereId(exo.matiere_id);
    setChapitreId(exo.chapitre_id ?? '');
    setTypeExo(exo.type);
    setDifficulte(exo.difficulte);
    setDateLimite(toDateInputValue(exo.date_limite));
    setStatut(exo.statut);
    setFichierJointUrl(exo.fichier_joint_url);
    setCorrectionTexte(exo.correction_texte ?? '');
    setCorrectionFichierUrl(exo.correction_fichier_url ?? null);
    setQuizQuestions(exo.quiz_data?.questions ?? []);
    setQuizSource(exo.quiz_data?.source ?? 'manual');
    setBacSession(exo.quiz_data?.bacSession ?? '');
    setBacSerie(exo.quiz_data?.bacSerie ?? '');
    setIsEditorOpen(true);
  };

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showToast('Veuillez sélectionner un fichier PDF pour le sujet.', true);
      return;
    }

    setUploadingPdf(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'bibliotheque-pdf');
      fd.append('prefix', 'exercices-sujets');

      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) {
        showToast(json.error ?? "Échec de l'envoi du sujet PDF.", true);
        return;
      }

      setFichierJointUrl(String(json.url));
      showToast('Sujet PDF joint avec succès.');
    } catch {
      showToast("Erreur réseau lors de l'envoi du PDF.", true);
    } finally {
      setUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handleUploadCorrectionPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      showToast('Veuillez sélectionner un fichier PDF pour le corrigé.', true);
      return;
    }

    setUploadingCorrectionPdf(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('bucket', 'bibliotheque-pdf');
      fd.append('prefix', 'exercices-corriges');

      const res = await fetch('/api/uploads', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) {
        showToast(json.error ?? "Échec de l'envoi du corrigé PDF.", true);
        return;
      }

      setCorrectionFichierUrl(String(json.url));
      showToast('Corrigé PDF joint avec succès (caché aux élèves avant correction).');
    } catch {
      showToast("Erreur réseau lors de l'envoi du corrigé PDF.", true);
    } finally {
      setUploadingCorrectionPdf(false);
      if (correctionPdfInputRef.current) correctionPdfInputRef.current.value = '';
    }
  };

  const handleSaveExercice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingExo) return;

    const trimmedTitre = titre.trim();
    const trimmedConsignes = consignes.trim();

    if (trimmedTitre.length < 3) {
      showToast('Le titre doit contenir au moins 3 caractères.', true);
      return;
    }
    if (trimmedConsignes.length < 5) {
      showToast('Les consignes doivent contenir au moins 5 caractères.', true);
      return;
    }
    if (!matiereId) {
      showToast('Veuillez sélectionner une matière.', true);
      return;
    }

    const cleanedQuestions =
      typeExo === 'qcm' ? sanitizeQuizQuestions(quizQuestions) : [];

    if (typeExo === 'qcm' && cleanedQuestions.length === 0) {
      showToast(
        'Ajoutez au moins une question valide (intitulé de 3+ caractères et 2 choix minimum) pour un Quiz / QCM.',
        true
      );
      return;
    }

    setSavingExo(true);
    try {
      const computedQuizData: QuizData | null =
        typeExo === 'qcm' && cleanedQuestions.length > 0
          ? {
              questions: cleanedQuestions,
              source: quizSource,
            }
          : typeExo === 'epreuve_bac' && (bacSession.trim() || bacSerie.trim())
          ? {
              questions: [],
              source: quizSource,
              bacSession: bacSession.trim() || undefined,
              bacSerie: bacSerie.trim() || undefined,
            }
          : null;

      const payload = {
        ...(editingExo ? { id: editingExo.id } : {}),
        titre: trimmedTitre,
        consignes: trimmedConsignes,
        matiere_id: matiereId,
        chapitre_id: chapitreId || null,
        type: typeExo,
        difficulte,
        date_limite: dateLimite ? `${dateLimite}T23:59:00.000Z` : null,
        fichier_joint_url: fichierJointUrl,
        correction_texte: correctionTexte.trim() || null,
        correction_fichier_url: correctionFichierUrl,
        quiz_data: computedQuizData,
        statut,
      };

      const res = await fetch('/api/exercices', {
        method: editingExo ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(json.error ?? "Impossible d'enregistrer l'exercice.", true);
        return;
      }

      setIsEditorOpen(false);
      await loadData();
      const createdMessage =
        statut === 'publie'
          ? 'Nouvel exercice publié avec succès !'
          : statut === 'brouillon'
          ? 'Exercice enregistré en brouillon.'
          : 'Exercice enregistré dans les archives.';
      showToast(editingExo ? 'Exercice mis à jour avec succès !' : createdMessage);
    } finally {
      setSavingExo(false);
    }
  };

  const handleDeleteExercice = async (exo: TeacherExerciceRow) => {
    if (
      !window.confirm(
        `Supprimer définitivement l'exercice « ${exo.titre} » et ses soumissions associées ?`
      )
    ) {
      return;
    }

    setDeletingId(exo.id);
    try {
      const res = await fetch(`/api/exercices?id=${encodeURIComponent(exo.id)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? "Impossible de supprimer l'exercice.", true);
        return;
      }
      await loadData();
      showToast('Exercice supprimé.');
    } finally {
      setDeletingId(null);
    }
  };

  const openGradingModal = (sub: TeacherSoumissionRow) => {
    setGradingSub(sub);
    setShowGradingCorrectionRef(false);
    setGradeNote(sub.note !== null ? String(sub.note) : '14');
    setGradeFeedback(sub.feedback_texte ?? '');
  };

  const gradingExercice = useMemo(() => {
    if (!gradingSub) return null;
    return exercicesList.find((e) => e.id === gradingSub.exercice_id) ?? null;
  }, [exercicesList, gradingSub]);

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSub || savingGrade) return;

    const numericNote = parseNoteInput(gradeNote);
    if (numericNote === null) {
      showToast('La note doit être comprise entre 0 et 20.', true);
      return;
    }
    if (!gradeFeedback.trim()) {
      showToast('Veuillez rédiger un commentaire pédagogique pour l’élève.', true);
      return;
    }

    setSavingGrade(true);
    try {
      const res = await fetch(`/api/exercices/${gradingSub.id}/soumissions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          note: numericNote,
          feedback_texte: gradeFeedback.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? "Impossible d'enregistrer la correction.", true);
        return;
      }

      setGradingSub(null);
      await loadData();
      showToast(`Copie de ${gradingSub.eleve_nom} notée (${numericNote}/20) et élève notifié !`);
    } finally {
      setSavingGrade(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 text-white text-sm rounded-2xl shadow-xl border border-white/10 ${
            toast.error ? 'bg-red-700' : 'bg-[#0F3833]'
          }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
            Exercices &amp; Corrections
          </h1>
          <p className="text-stone-500 text-sm sm:text-base mt-1">
            Créez vos devoirs, corrigez les copies déposées (/20) et consultez l&apos;historique des corrections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openCreateModal('qcm')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0F3833] hover:bg-[#184540] text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>Générateur de Quiz</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('epreuve_bac')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#FAF7F2] text-[#0F3833] border border-[#0F3833]/20 font-bold text-xs sm:text-sm shadow-2xs transition-all cursor-pointer"
          >
            <GraduationCap className="w-4 h-4 text-[#E75A24]" />
            <span>+ Épreuve Bac</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateModal('devoir')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Créer un exercice</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE3D6] flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-[#FCEEE7] text-[#C85A2B] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-black text-stone-900">{exercicesList.length}</p>
            <p className="text-xs text-stone-500 font-medium">Exercices créés</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE3D6] flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-black text-stone-900">{pendingSoumissions.length}</p>
            <p className="text-xs text-stone-500 font-medium">Copies à corriger</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE3D6] flex items-center gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-2xl font-black text-stone-900">{gradedSoumissions.length}</p>
            <p className="text-xs text-stone-500 font-medium">Exercices corrigés</p>
          </div>
        </div>
      </div>

      {/* Tabs + Search & Subject Filter */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('mes_exercices')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'mes_exercices'
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            Mes exercices ({exercicesList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('epreuves_bac')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'epreuves_bac'
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Épreuves Bac ({bacExercicesCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('a_corriger')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'a_corriger'
                ? 'bg-[#E75A24] text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            <span>Copies à corriger</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                activeTab === 'a_corriger'
                  ? 'bg-white/20 text-white'
                  : pendingSoumissions.length > 0
                  ? 'bg-[#FCEEE7] text-[#E75A24]'
                  : 'bg-stone-100 text-stone-500'
              }`}
            >
              {pendingSoumissions.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('corriges')}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'corriges'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            Exercices corrigés ({gradedSoumissions.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 bg-white rounded-2xl border border-[#EAE3D6] px-4 py-2.5 flex items-center">
            <Search className="w-4 h-4 text-stone-400 mr-2.5 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un exercice, un élève, une matière..."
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
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  matiereFilter === m
                    ? 'bg-[#FBE8DE] text-[#C25425]'
                    : 'bg-[#EAE4D9]/70 text-stone-600 hover:bg-[#EAE4D9]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab Content */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-12 border border-[#EAE3D6] flex items-center justify-center gap-2 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement de vos exercices...</span>
        </div>
      ) : activeTab === 'mes_exercices' || activeTab === 'epreuves_bac' ? (
        filteredExercices.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-[#EAE3D6] text-center space-y-3 text-stone-500">
            <FileText className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="text-sm font-semibold text-stone-700">
              {activeTab === 'epreuves_bac'
                ? 'Aucune épreuve Bac publiée pour le moment.'
                : 'Aucun exercice trouvé pour le moment.'}
            </p>
            <button
              type="button"
              onClick={() =>
                openCreateModal(activeTab === 'epreuves_bac' ? 'epreuve_bac' : 'devoir')
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E75A24] text-white text-xs font-bold hover:bg-[#D04D1B] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'epreuves_bac'
                  ? 'Publier ma première épreuve Bac'
                  : 'Créer mon premier exercice'}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredExercices.map((exo) => {
              const diff = DIFFICULTY_LABELS[exo.difficulte];
              const st = STATUS_LABELS[exo.statut];
              return (
                <div
                  key={exo.id}
                  className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${getMatiereTagClasses(
                          exo.matiere_nom
                        )}`}
                      >
                        {normalizeMatiereTag(exo.matiere_nom)}
                      </span>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                        {TYPE_LABELS[exo.type]}
                      </span>
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${diff.cls}`}>
                        {diff.label}
                      </span>
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${st.cls}`}>
                        {st.label}
                      </span>
                      {exo.type === 'qcm' && (exo.quiz_data?.questions?.length ?? 0) > 0 && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F0EDFA] text-[#6644B8]">
                          {exo.quiz_data!.questions.length} question
                          {exo.quiz_data!.questions.length > 1 ? 's' : ''}
                        </span>
                      )}
                      {exo.type === 'epreuve_bac' && exo.quiz_data?.bacSession && (
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#0F3833]/10 text-[#0F3833]">
                          {exo.quiz_data.bacSession}
                          {exo.quiz_data.bacSerie ? ` · ${exo.quiz_data.bacSerie}` : ''}
                        </span>
                      )}
                      {(exo.has_correction || exo.correction_texte || exo.correction_fichier_url) && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200"
                          title="Caché aux élèves jusqu'à la correction de leur copie"
                        >
                          <Lock className="w-3 h-3" />
                          <span>Corrigé prêt</span>
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-stone-900">{exo.titre}</h3>
                    <p className="text-xs sm:text-sm text-stone-600 line-clamp-2">
                      {exo.consignes}
                    </p>

                    <div className="flex items-center flex-wrap gap-3 text-[11px] text-stone-500 pt-1">
                      {exo.chapitre_label && <span>Chapitre : {exo.chapitre_label}</span>}
                      {exo.date_limite && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#E75A24]" />
                          Échéance : {formatDateShort(exo.date_limite)}
                        </span>
                      )}
                      {exo.fichier_joint_url && (
                        isPdfFile(exo.fichier_joint_url) ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPdfPreview({
                                url: exo.fichier_joint_url!,
                                title: `Sujet — ${exo.titre}`,
                                matiere: exo.matiere_nom,
                                allowDownload: true,
                              })
                            }
                            className="inline-flex items-center gap-1 font-bold text-[#0F3833] hover:text-[#E75A24] cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Lire le sujet PDF</span>
                          </button>
                        ) : (
                          <a
                            href={exo.fichier_joint_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#0F3833] hover:text-[#E75A24]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Sujet joint</span>
                          </a>
                        )
                      )}
                      {exo.correction_fichier_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPreview({
                              url: exo.correction_fichier_url!,
                              title: `Corrigé officiel — ${exo.titre}`,
                              matiere: exo.matiere_nom,
                              allowDownload: true,
                            })
                          }
                          className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-[#E75A24] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Lire le corrigé PDF</span>
                        </button>
                      )}
                      <span className="font-semibold text-amber-700">
                        {exo.soumissions_en_attente} à corriger
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {exo.soumissions_corrigees} corrigée{exo.soumissions_corrigees > 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => openEditModal(exo)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-semibold cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === exo.id}
                      onClick={() => handleDeleteExercice(exo)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {deletingId === exo.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Supprimer</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : activeTab === 'a_corriger' ? (
        filteredPending.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-[#EAE3D6] text-center space-y-2 text-stone-500">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <p className="text-sm font-semibold text-stone-700">
              Aucune copie en attente de correction !
            </p>
            <p className="text-xs text-stone-400">
              Les devoirs déposés par vos élèves apparaîtront automatiquement ici.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredPending.map((sub) => (
              <div
                key={sub.id}
                className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${getMatiereTagClasses(
                        sub.matiere_nom
                      )}`}
                    >
                      {normalizeMatiereTag(sub.matiere_nom)}
                    </span>
                    <span className="text-xs font-bold text-stone-900">
                      {sub.eleve_nom}
                    </span>
                    <span className="text-xs text-stone-400">· {sub.eleve_classe}</span>
                    {sub.soumis_at && (
                      <span className="text-[11px] text-stone-400">
                        · Déposé le {formatDateShort(sub.soumis_at)}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-stone-900">
                    {sub.exercice_titre}
                  </h3>

                  {formatStudentSubmissionComment(sub.commentaire_eleve) && (
                    <p className="text-xs sm:text-sm text-stone-600 bg-[#FAF7F2] p-3 rounded-xl border border-stone-200/60">
                      « {formatStudentSubmissionComment(sub.commentaire_eleve)} »
                    </p>
                  )}

                  {sub.fichier_rendu_url && (
                    isPdfFile(sub.fichier_rendu_url) ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPdfPreview({
                            url: sub.fichier_rendu_url!,
                            title: `Copie de ${sub.eleve_nom} — ${sub.exercice_titre}`,
                            matiere: sub.matiere_nom,
                            allowDownload: true,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3833] hover:text-[#E75A24] pt-1 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Lire la copie PDF</span>
                      </button>
                    ) : (
                      <a
                        href={sub.fichier_rendu_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3833] hover:text-[#E75A24] pt-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Consulter la copie jointe</span>
                      </a>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openGradingModal(sub)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer shrink-0 self-end md:self-center"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Corriger &amp; noter</span>
                </button>
              </div>
            ))}
          </div>
        )
      ) : filteredGraded.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-[#EAE3D6] text-center space-y-2 text-stone-500">
          <Award className="w-10 h-10 text-stone-300 mx-auto" />
          <p className="text-sm font-semibold text-stone-700">
            Aucun exercice corrigé dans l&apos;historique pour le moment.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredGraded.map((sub) => (
            <div
              key={sub.id}
              className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${getMatiereTagClasses(
                      sub.matiere_nom
                    )}`}
                  >
                    {normalizeMatiereTag(sub.matiere_nom)}
                  </span>
                  <span className="text-xs font-bold text-stone-900">{sub.eleve_nom}</span>
                  <span className="text-xs text-stone-400">· {sub.eleve_classe}</span>
                  {sub.corrige_at && (
                    <span className="text-[11px] text-emerald-700 font-medium">
                      · Corrigé le {formatDateShort(sub.corrige_at)}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-stone-900">{sub.exercice_titre}</h3>

                {sub.feedback_texte && (
                  <p className="text-xs sm:text-sm text-emerald-950 bg-emerald-50/70 p-3 rounded-xl border border-emerald-200/60">
                    {sub.feedback_texte}
                  </p>
                )}

                {sub.fichier_rendu_url && (
                  isPdfFile(sub.fichier_rendu_url) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPdfPreview({
                          url: sub.fichier_rendu_url!,
                          title: `Copie de ${sub.eleve_nom} — ${sub.exercice_titre}`,
                          matiere: sub.matiere_nom,
                          allowDownload: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3833] hover:text-[#E75A24] pt-1 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Lire la copie PDF</span>
                    </button>
                  ) : (
                    <a
                      href={sub.fichier_rendu_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F3833] hover:text-[#E75A24] pt-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Voir la copie de l&apos;élève</span>
                    </a>
                  )
                )}
              </div>

              <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-black text-base">
                  {sub.note !== null ? `${sub.note}/20` : 'Noté'}
                </span>
                <button
                  type="button"
                  onClick={() => openGradingModal(sub)}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-semibold cursor-pointer"
                >
                  Modifier
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Création / Édition d'exercice */}
      {isEditorOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingExo && setIsEditorOpen(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 sm:p-7 border border-stone-200 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-xl font-extrabold text-[#0F3833]">
                {editingExo ? 'Modifier l’exercice' : 'Créer un nouvel exercice'}
              </h2>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExercice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Titre de l&apos;exercice *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  placeholder="Ex : Devoir surveillé n°2 — L'argumentation littéraire"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Matière *
                  </label>
                  <select
                    required
                    value={matiereId}
                    onChange={(e) => {
                      setMatiereId(e.target.value);
                      setChapitreId('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    {matieres.length === 0 ? (
                      <option value="">Aucune matière disponible</option>
                    ) : (
                      matieres.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nom}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Chapitre (optionnel)
                  </label>
                  <select
                    value={chapitreId}
                    onChange={(e) => setChapitreId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="">-- Aucun chapitre spécifique --</option>
                    {editorChapitres.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.numero} — {c.titre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Type</label>
                  <select
                    value={typeExo}
                    onChange={(e) => setTypeExo(e.target.value as ExerciceType)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="devoir">Devoir</option>
                    <option value="dissertation">Dissertation</option>
                    <option value="entrainement">Entraînement</option>
                    <option value="qcm">Quiz / QCM</option>
                    <option value="epreuve_bac">Épreuve Bac</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Difficulté
                  </label>
                  <select
                    value={difficulte}
                    onChange={(e) => setDifficulte(e.target.value as ExerciceDifficulty)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="facile">Facile</option>
                    <option value="moyen">Moyen</option>
                    <option value="difficile">Difficile</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Date limite
                  </label>
                  <input
                    type="date"
                    value={dateLimite}
                    onChange={(e) => setDateLimite(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
              </div>

              {typeExo === 'epreuve_bac' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE3D6]">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Session / Année du Bac
                    </label>
                    <input
                      type="text"
                      value={bacSession}
                      onChange={(e) => setBacSession(e.target.value)}
                      placeholder="Ex : Bac 2024 — 1er Groupe"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-[#0F3833]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Série ciblée
                    </label>
                    <input
                      type="text"
                      value={bacSerie}
                      onChange={(e) => setBacSerie(e.target.value)}
                      placeholder="Ex : Terminale L2, S1, S2..."
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-[#0F3833]"
                    />
                  </div>
                </div>
              )}

              {(typeExo === 'qcm' || typeExo === 'epreuve_bac') && (
                <QuizBuilder
                  matiereName={matieres.find((m) => m.id === matiereId)?.nom ?? ''}
                  chapitreLabel={
                    editorChapitres.find((c) => c.id === chapitreId)?.titre ?? ''
                  }
                  difficulte={difficulte}
                  mode={typeExo === 'epreuve_bac' ? 'epreuve_bac' : 'qcm'}
                  questions={quizQuestions}
                  onChangeQuestions={setQuizQuestions}
                  onApplyGeneratedMeta={({ titre: t, consignes: c, aiUsed }) => {
                    if (t) setTitre(t);
                    if (c) setConsignes(c);
                    setQuizSource(aiUsed ? 'ai' : 'manual');
                  }}
                />
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-stone-700">
                    Consignes détaillées *
                  </label>
                  <FormulaButton
                    onInsert={(latex) =>
                      setConsignes((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${latex}`)
                    }
                  />
                </div>
                <textarea
                  required
                  minLength={5}
                  rows={4}
                  value={consignes}
                  onChange={(e) => setConsignes(e.target.value)}
                  placeholder="Rédigez le sujet, les attentes méthodologiques et le barème..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E75A24] resize-none"
                />
                {hasScientificMarkup(consignes) && (
                  <div className="px-3.5 py-2 rounded-xl bg-[#FAF8F4] border border-stone-200/80 text-xs sm:text-sm text-stone-800 whitespace-pre-line">
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-stone-400 mb-1">
                      Aperçu élève
                    </span>
                    <ScientificText text={consignes} as="div" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Sujet PDF joint (optionnel)
                  </label>
                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handleUploadPdf}
                    className="hidden"
                  />
                  {fichierJointUrl ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-stone-200 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setPdfPreview({
                            url: fichierJointUrl,
                            title: titre.trim() || 'Sujet PDF joint',
                            matiere: 'Aperçu sujet',
                            allowDownload: true,
                          })
                        }
                        className="font-semibold text-[#0F3833] hover:underline truncate cursor-pointer"
                      >
                        Lire le sujet PDF joint
                      </button>
                      <button
                        type="button"
                        onClick={() => setFichierJointUrl(null)}
                        className="text-stone-400 hover:text-red-600 cursor-pointer"
                        title="Retirer le PDF"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingPdf}
                      onClick={() => pdfInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-stone-300 bg-[#FAF7F2] hover:border-[#E75A24] text-xs font-semibold text-stone-700 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
                      ) : (
                        <Upload className="w-4 h-4 text-[#E75A24]" />
                      )}
                      <span>{uploadingPdf ? 'Envoi du PDF...' : 'Joindre un sujet PDF'}</span>
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Statut de publication
                  </label>
                  <select
                    value={statut}
                    onChange={(e) => setStatut(e.target.value as PublicationStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="publie">Publié (visible par les élèves)</option>
                    <option value="brouillon">Brouillon</option>
                    <option value="archive">Archivé</option>
                  </select>
                </div>
              </div>

              {/* Section Correction officielle de l'exercice */}
              <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-[#0F3833] flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-emerald-700" />
                      <span>Correction officielle de l&apos;exercice (optionnel)</span>
                    </h3>
                    <p className="text-[11px] text-stone-600 mt-0.5">
                      Publiée dès maintenant mais <strong>cachée aux élèves</strong> tant que vous
                      n&apos;avez pas corrigé et noté leur copie.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-bold text-stone-700">
                      Corrigé type / raisonnement détaillé
                    </label>
                    <div className="flex items-center gap-2">
                      <FormulaButton
                        onInsert={(latex) =>
                          setCorrectionTexte(
                            (prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${latex}`
                          )
                        }
                      />
                      <span className="text-[10px] text-stone-400">
                        {correctionTexte.length} / 12 000
                      </span>
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={12000}
                    value={correctionTexte}
                    onChange={(e) => setCorrectionTexte(e.target.value)}
                    placeholder="Rédigez le corrigé détaillé, les étapes du raisonnement attendu ou le barème..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-white text-sm text-stone-900 focus:outline-none focus:border-[#0F3833] resize-y"
                  />
                  {hasScientificMarkup(correctionTexte) && (
                    <div className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200/80 text-xs sm:text-sm text-stone-800 whitespace-pre-line">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-emerald-700/70 mb-1">
                        Aperçu du corrigé
                      </span>
                      <ScientificText text={correctionTexte} as="div" />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Corrigé PDF joint (optionnel)
                  </label>
                  <input
                    ref={correctionPdfInputRef}
                    type="file"
                    accept="application/pdf"
                    onChange={handleUploadCorrectionPdf}
                    className="hidden"
                  />
                  {correctionFichierUrl ? (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setPdfPreview({
                            url: correctionFichierUrl,
                            title: `Corrigé — ${titre.trim() || 'Exercice'}`,
                            matiere: 'Aperçu corrigé officiel',
                            allowDownload: true,
                          })
                        }
                        className="font-semibold text-emerald-800 hover:underline truncate cursor-pointer"
                      >
                        Lire le corrigé PDF joint
                      </button>
                      <button
                        type="button"
                        onClick={() => setCorrectionFichierUrl(null)}
                        className="text-stone-400 hover:text-red-600 cursor-pointer"
                        title="Retirer le corrigé PDF"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingCorrectionPdf}
                      onClick={() => correctionPdfInputRef.current?.click()}
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-emerald-300 bg-white hover:border-[#0F3833] text-xs font-semibold text-emerald-900 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingCorrectionPdf ? (
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                      ) : (
                        <Upload className="w-4 h-4 text-emerald-700" />
                      )}
                      <span>
                        {uploadingCorrectionPdf
                          ? 'Envoi du corrigé PDF...'
                          : 'Joindre un corrigé PDF'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-sm font-semibold hover:bg-stone-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingExo || uploadingPdf || uploadingCorrectionPdf}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {savingExo && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingExo ? 'Enregistrer' : 'Publier l’exercice'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Correction & Notation (/20) */}
      {gradingSub && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !savingGrade && setGradingSub(null)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 sm:p-7 border border-stone-200 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F3833]">
                  Corriger la copie de {gradingSub.eleve_nom}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  {gradingSub.exercice_titre} · {gradingSub.eleve_classe}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradingSub(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(formatStudentSubmissionComment(gradingSub.commentaire_eleve) ||
              gradingSub.fichier_rendu_url) && (
              <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-stone-200/80 space-y-2 text-xs sm:text-sm">
                {formatStudentSubmissionComment(gradingSub.commentaire_eleve) && (
                  <p className="text-stone-700 whitespace-pre-wrap">
                    {formatStudentSubmissionComment(gradingSub.commentaire_eleve)}
                  </p>
                )}
                {gradingSub.fichier_rendu_url && (
                  isPdfFile(gradingSub.fichier_rendu_url) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPdfPreview({
                          url: gradingSub.fichier_rendu_url!,
                          title: `Copie de ${gradingSub.eleve_nom} — ${gradingSub.exercice_titre}`,
                          matiere: gradingSub.matiere_nom,
                          allowDownload: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-bold text-[#E75A24] hover:underline cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Lire la copie PDF</span>
                    </button>
                  ) : (
                    <a
                      href={gradingSub.fichier_rendu_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-bold text-[#E75A24] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Ouvrir la copie jointe</span>
                    </a>
                  )
                )}
              </div>
            )}

            {gradingExercice &&
              (gradingExercice.correction_texte || gradingExercice.correction_fichier_url) && (
                <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/80 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowGradingCorrectionRef((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100/50 transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Référence : Corrigé officiel publié</span>
                    </span>
                    {showGradingCorrectionRef ? (
                      <ChevronUp className="w-4 h-4 text-emerald-700" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-emerald-700" />
                    )}
                  </button>
                  {showGradingCorrectionRef && (
                    <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-emerald-200/60 text-xs text-stone-700">
                      {gradingExercice.correction_texte && (
                        <p className="whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                          {gradingExercice.correction_texte}
                        </p>
                      )}
                      {gradingExercice.correction_fichier_url && (
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPreview({
                              url: gradingExercice.correction_fichier_url!,
                              title: `Corrigé officiel — ${gradingExercice.titre}`,
                              matiere: gradingExercice.matiere_nom,
                              allowDownload: true,
                            })
                          }
                          className="inline-flex items-center gap-1.5 font-bold text-emerald-800 hover:text-[#E75A24] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Ouvrir le corrigé PDF</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

            <form onSubmit={handleSaveGrade} className="space-y-4">
              {gradingExercice &&
                (gradingExercice.has_correction ||
                  gradingExercice.correction_texte ||
                  gradingExercice.correction_fichier_url) && (
                  <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200/70 px-3 py-2 rounded-xl">
                    Dès l&apos;enregistrement de cette correction, l&apos;élève débloquera
                    automatiquement le corrigé officiel de l&apos;exercice.
                  </p>
                )}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Note sur 20 *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={20}
                  step="0.5"
                  value={gradeNote}
                  onChange={(e) => setGradeNote(e.target.value)}
                  className="w-32 px-3.5 py-2.5 rounded-xl border border-stone-200 text-base font-bold text-stone-900 focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Retour pédagogique *
                </label>
                <textarea
                  required
                  rows={4}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  placeholder="Points forts, axes d'amélioration et conseils pour le Bac..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E75A24] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGradingSub(null)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-sm font-semibold hover:bg-stone-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingGrade}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-sm font-bold shadow-xs disabled:opacity-60 cursor-pointer"
                >
                  {savingGrade && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Enregistrer la correction</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <PdfViewerModal file={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
