'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  School,
  X,
  AlertCircle,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils/formatters';
import {
  formatStudentSubmissionComment,
  parseNoteInput,
} from '@/lib/utils/exercices';
import { PdfViewerModal, isPdfFile, type PdfModalFile } from '@/components/media/PdfViewerModal';

interface StudentDetailPayload {
  eleve: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    ville: string | null;
    etablissement: string | null;
    niveau: string;
    serie: string | null;
    statut: string;
    created_at: string;
  };
  stats: {
    moyenne: number | null;
    progressionMoyenne: number;
    devoirsSoumis: number;
    devoirsCorriges: number;
    devoirsEnAttente: number;
    tempsTotalMinutes: number;
  };
  soumissions: Array<{
    id: string;
    exercice_id: string;
    exercice_titre: string;
    exercice_consignes: string;
    matiere_nom: string;
    statut: 'a_faire' | 'envoye' | 'corrige';
    note: number | null;
    feedback_texte: string | null;
    fichier_rendu_url: string | null;
    commentaire_eleve: string | null;
    soumis_at: string | null;
    corrige_at: string | null;
    can_grade?: boolean;
  }>;
  progressions: Array<{
    cours_id: string;
    cours_titre: string;
    chapitre_titre: string;
    matiere_nom: string;
    pourcentage: number;
    temps_passe_secondes: number;
    last_accessed_at: string;
  }>;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function EnseignantEleveDetailPage() {
  const params = useParams();
  const eleveId = (params?.eleveId as string) || '';

  const [data, setData] = useState<StudentDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Grading modal state
  const [gradingItem, setGradingItem] = useState<StudentDetailPayload['soumissions'][number] | null>(
    null
  );
  const [gradeValue, setGradeValue] = useState('');
  const [feedbackValue, setFeedbackValue] = useState('');
  const [savingGrade, setSavingGrade] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  const loadStudent = useCallback(async () => {
    if (!eleveId) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotFound(false);
    try {
      const res = await fetch(`/api/enseignant/eleves/${encodeURIComponent(eleveId)}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        setNotFound(true);
        return;
      }
      const json: StudentDetailPayload = await res.json();
      setData(json);
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [eleveId]);

  useEffect(() => {
    loadStudent();
  }, [loadStudent]);

  const openGradeModal = (soum: StudentDetailPayload['soumissions'][number]) => {
    setGradingItem(soum);
    setGradeValue(soum.note !== null ? String(soum.note) : '');
    setFeedbackValue(soum.feedback_texte ?? '');
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingItem || savingGrade) return;

    const numericNote = parseNoteInput(gradeValue);
    if (numericNote === null) {
      showToast('Veuillez saisir une note valide entre 0 et 20.', true);
      return;
    }
    if (!feedbackValue.trim()) {
      showToast('Veuillez saisir un commentaire pédagogique.', true);
      return;
    }

    setSavingGrade(true);
    try {
      const res = await fetch(`/api/exercices/${gradingItem.id}/soumissions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          note: numericNote,
          feedback_texte: feedbackValue.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? "Impossible d'enregistrer la correction.", true);
        return;
      }
      showToast(`Correction enregistrée (${numericNote}/20).`);
      setGradingItem(null);
      await loadStudent();
    } finally {
      setSavingGrade(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        <Link
          href="/enseignant/eleves"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à mes élèves</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 border border-[#EAE3D6] flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement de la fiche élève...</span>
        </div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-12">
        <Link
          href="/enseignant/eleves"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à mes élèves</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 text-center border border-[#EAE3D6] space-y-3">
          <h1 className="text-xl font-extrabold text-[#0F3833]">Élève introuvable</h1>
          <p className="text-sm text-stone-500">
            Ce profil élève n&apos;existe pas ou n&apos;est plus accessible.
          </p>
        </div>
      </div>
    );
  }

  const { eleve, stats, soumissions, progressions } = data;
  const classe = [eleve.niveau, eleve.serie].filter(Boolean).join(' ') || 'Terminale';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs sm:text-sm font-medium border ${
            toast.error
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

      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/enseignant/eleves"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à mes élèves</span>
        </Link>

        <Link
          href="/enseignant/messages"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Envoyer un message</span>
        </Link>
      </div>

      {/* Student Profile Header */}
      <div className="bg-white rounded-3xl p-6 border border-[#EAE3D6] shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#0F3833] text-white font-extrabold text-xl flex items-center justify-center shrink-0">
            {makeInitials(eleve.full_name)}
          </div>
          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F3833]">
                {eleve.full_name}
              </h1>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FBECE2] text-[#C85A2B]">
                {classe}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500 mt-1.5">
              {eleve.etablissement && (
                <span className="inline-flex items-center gap-1">
                  <School className="w-3.5 h-3.5" />
                  {eleve.etablissement}
                </span>
              )}
              {eleve.ville && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {eleve.ville}
                </span>
              )}
              {eleve.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {eleve.email}
                </span>
              )}
              {eleve.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {eleve.phone}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <span className="text-xs font-semibold text-stone-500">Moyenne générale</span>
          <p className="text-2xl font-extrabold text-[#0F3833] mt-1.5">
            {stats.moyenne !== null ? `${stats.moyenne}/20` : '—'}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <span className="text-xs font-semibold text-stone-500">Progression cours</span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1.5">
            {stats.progressionMoyenne} %
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <span className="text-xs font-semibold text-stone-500">Devoirs corrigés</span>
          <p className="text-2xl font-extrabold text-[#0F3833] mt-1.5">
            {stats.devoirsCorriges}
            <span className="text-sm font-medium text-stone-400 ml-1">
              / {stats.devoirsSoumis}
            </span>
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <span className="text-xs font-semibold text-stone-500">À corriger</span>
          <p className="text-2xl font-extrabold text-[#E75A24] mt-1.5">
            {stats.devoirsEnAttente}
          </p>
        </div>
      </div>

      {/* Devoirs & Soumissions */}
      <section className="bg-white rounded-3xl border border-[#EAE3D6] shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0F3833] flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#E75A24]" />
            <span>Devoirs &amp; exercices rendus</span>
          </h2>
          <span className="text-xs font-semibold text-stone-400">
            {soumissions.length} soumission(s)
          </span>
        </div>

        {soumissions.length === 0 ? (
          <div className="p-8 text-center text-stone-500 text-sm">
            Cet élève n&apos;a pas encore rendu de devoir.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {soumissions.map((s) => (
              <div
                key={s.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">
                      {s.matiere_nom}
                    </span>
                    {s.statut === 'corrige' ? (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                        Corrigé · {s.note !== null ? `${s.note}/20` : 'Noté'}
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                        À corriger
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                    {s.exercice_titre}
                  </h3>
                  {formatStudentSubmissionComment(s.commentaire_eleve) && (
                    <p className="text-xs text-stone-600 line-clamp-2">
                      « {formatStudentSubmissionComment(s.commentaire_eleve)} »
                    </p>
                  )}
                  <div className="flex items-center gap-3 text-[11px] text-stone-400">
                    {s.soumis_at && <span>Envoyé {formatRelativeTime(s.soumis_at)}</span>}
                    {s.fichier_rendu_url && (
                      isPdfFile(s.fichier_rendu_url) ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPreview({
                              url: s.fichier_rendu_url!,
                              title: `Copie — ${s.exercice_titre}`,
                              matiere: s.matiere_nom,
                              allowDownload: true,
                            })
                          }
                          className="inline-flex items-center gap-1 font-semibold text-[#E75A24] hover:underline cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Lire la copie PDF</span>
                        </button>
                      ) : (
                        <a
                          href={s.fichier_rendu_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#E75A24] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Copie jointe</span>
                        </a>
                      )
                    )}
                  </div>
                </div>

                <div className="shrink-0 self-end md:self-auto">
                  {s.can_grade !== false ? (
                    <button
                      type="button"
                      onClick={() => openGradeModal(s)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                        s.statut === 'corrige'
                          ? 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                          : 'bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs'
                      }`}
                    >
                      <Award className="w-4 h-4" />
                      <span>{s.statut === 'corrige' ? 'Modifier la note' : 'Corriger / Noter'}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-stone-400">
                      Autre enseignant
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Course Progressions */}
      <section className="bg-white rounded-3xl border border-[#EAE3D6] shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#0F3833] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700" />
            <span>Progression dans les cours</span>
          </h2>
          <span className="text-xs font-semibold text-stone-400">
            {stats.tempsTotalMinutes} min visionnées
          </span>
        </div>

        {progressions.length === 0 ? (
          <div className="p-8 text-center text-stone-500 text-sm">
            Aucune activité vidéo enregistrée pour le moment.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {progressions.map((p) => (
              <div key={p.cours_id} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-[#C85A2B]">
                      {p.matiere_nom} · {p.chapitre_titre}
                    </span>
                    <h3 className="font-bold text-stone-900 text-sm truncate">
                      {p.cours_titre}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm font-extrabold text-[#0F3833]">
                      {p.pourcentage} %
                    </span>
                    <p className="text-[11px] text-stone-400 flex items-center gap-1 justify-end">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(p.last_accessed_at)}
                    </p>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EAE3D6] overflow-hidden">
                  <div
                    className="h-full bg-[#E75A24] rounded-full transition-all"
                    style={{ width: `${p.pourcentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Grading Modal */}
      {gradingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <form
            onSubmit={handleSaveGrade}
            className="bg-white rounded-3xl max-w-lg w-full p-6 border border-stone-200 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F3833]">
                  Corriger la copie de {eleve.full_name}
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">{gradingItem.exercice_titre}</p>
              </div>
              <button
                type="button"
                onClick={() => setGradingItem(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(formatStudentSubmissionComment(gradingItem.commentaire_eleve) ||
              gradingItem.fichier_rendu_url) && (
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 text-xs text-stone-700 space-y-2">
                {formatStudentSubmissionComment(gradingItem.commentaire_eleve) && (
                  <div>
                    <p className="font-bold text-stone-900 mb-1">Réponse de l&apos;élève :</p>
                    <p className="whitespace-pre-line">
                      {formatStudentSubmissionComment(gradingItem.commentaire_eleve)}
                    </p>
                  </div>
                )}
                {gradingItem.fichier_rendu_url && (
                  isPdfFile(gradingItem.fichier_rendu_url) ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPdfPreview({
                          url: gradingItem.fichier_rendu_url!,
                          title: `Copie de ${eleve.full_name} — ${gradingItem.exercice_titre}`,
                          matiere: gradingItem.matiere_nom,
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
                      href={gradingItem.fichier_rendu_url}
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

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700">Note (/20)</label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="20"
                required
                value={gradeValue}
                onChange={(e) => setGradeValue(e.target.value)}
                placeholder="Ex : 15.5"
                className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-sm font-semibold text-stone-900 focus:outline-none focus:border-[#E75A24]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-700">
                Retour pédagogique
              </label>
              <textarea
                rows={4}
                required
                value={feedbackValue}
                onChange={(e) => setFeedbackValue(e.target.value)}
                placeholder="Points forts, axes d'amélioration et conseils pour le Bac..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-[#E75A24]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGradingItem(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingGrade}
                className="px-5 py-2 rounded-xl text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white inline-flex items-center gap-2 disabled:opacity-60"
              >
                {savingGrade && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Enregistrer la correction</span>
              </button>
            </div>
          </form>
        </div>
      )}
      <PdfViewerModal file={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
