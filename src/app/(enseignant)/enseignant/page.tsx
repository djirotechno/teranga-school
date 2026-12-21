'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Mic,
  FileText,
  MessageCircle,
  Plus,
  ChevronRight,
  X,
  Send,
  CheckCircle2,
  ArrowRight,
  Award,
  Loader2,
  AlertCircle,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { formatRelativeTime, formatAudioSeconds } from '@/lib/utils/formatters';
import {
  formatStudentSubmissionComment,
  parseNoteInput,
} from '@/lib/utils/exercices';
import AudioPlayer from '@/components/media/AudioPlayer';
import AudioRecorder from '@/components/media/AudioRecorder';
import { PdfViewerModal, isPdfFile, type PdfModalFile } from '@/components/media/PdfViewerModal';

interface PriorityItem {
  id: string;
  targetId: string;
  type: 'forum' | 'exercice' | 'message';
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  subtitle: string;
  author: string;
  time: string;
  badge?: string;
  previewText?: string;
  fichierUrl?: string | null;
  audioUrl?: string | null;
  audioDuration?: string;
}

export default function DashboardEnseignantPage() {
  const { profile } = useCurrentProfile();
  const [kpi, setKpi] = useState({ questions: 0, exercices: 0, cours: 0 });
  const [priorityItems, setPriorityItems] = useState<PriorityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeModalItem, setActiveModalItem] = useState<PriorityItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isRecordingReply, setIsRecordingReply] = useState(false);
  const [replyAudio, setReplyAudio] = useState<{
    url: string;
    formattedDuration: string;
    durationSeconds: number;
  } | null>(null);
  const [grade, setGrade] = useState('16');
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!profile) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/enseignant/dashboard', { credentials: 'include' });
      if (!res.ok) return;
      const json = await res.json();

      setKpi(json.kpi ?? { questions: 0, exercices: 0, cours: 0 });

      const items: PriorityItem[] = [];

      for (const s of (json.soumissions ?? []) as Array<{
        id: string;
        exercice_titre: string;
        eleve_name: string;
        commentaire_eleve: string | null;
        fichier_rendu_url: string | null;
        soumis_at: string | null;
      }>) {
        const formattedComment = formatStudentSubmissionComment(s.commentaire_eleve);
        items.push({
          id: `exo-${s.id}`,
          targetId: s.id,
          type: 'exercice',
          icon: FileText,
          title: s.exercice_titre,
          subtitle: `Exercice reçu · ${s.eleve_name}`,
          author: s.eleve_name,
          time: formatRelativeTime(s.soumis_at),
          badge: 'À corriger',
          previewText:
            formattedComment ||
            (s.fichier_rendu_url
              ? 'Copie déposée en pièce jointe.'
              : 'Devoir soumis par l’élève.'),
          fichierUrl: s.fichier_rendu_url,
        });
      }

      for (const f of (json.forum ?? []) as Array<{
        id: string;
        titre: string;
        contenu: string | null;
        audio_url: string | null;
        audio_duration: number | null;
        author_name: string;
        created_at: string;
      }>) {
        items.push({
          id: `forum-${f.id}`,
          targetId: f.id,
          type: 'forum',
          icon: Mic,
          title: f.titre,
          subtitle: `Forum · ${f.author_name}`,
          author: f.author_name,
          time: formatRelativeTime(f.created_at),
          badge: f.audio_url ? 'Vocal + Texte' : 'Question forum',
          previewText: f.contenu ?? 'Question vocale.',
          audioUrl: f.audio_url,
          audioDuration: formatAudioSeconds(f.audio_duration),
        });
      }

      for (const c of (json.unreadConversations ?? []) as Array<{
        id: string;
        eleveName: string;
        unreadCount: number;
        latestContenu: string | null;
        latestCreatedAt: string;
      }>) {
        items.push({
          id: `msg-${c.id}`,
          targetId: c.id,
          type: 'message',
          icon: MessageCircle,
          title: `Message de ${c.eleveName}`,
          subtitle: `Messages · ${c.unreadCount} non lu${c.unreadCount > 1 ? 's' : ''}`,
          author: c.eleveName,
          time: formatRelativeTime(c.latestCreatedAt),
          badge: `${c.unreadCount} non lu${c.unreadCount > 1 ? 's' : ''}`,
          previewText: c.latestContenu ?? 'Note vocale reçue.',
        });
      }

      setPriorityItems(items);
    } finally {
      setIsLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = [
    { label: 'Questions à traiter', value: kpi.questions, href: '/enseignant/forum' },
    { label: 'Exercices à corriger', value: kpi.exercices, href: '/enseignant/exercices' },
    { label: 'Cours publiés', value: kpi.cours, href: '/enseignant/cours' },
  ];

  const handleOpenItem = (item: PriorityItem) => {
    setActiveModalItem(item);
    setFeedbackSent(false);
    setErrorMsg(null);
    setReplyText('');
    setReplyAudio(null);
    setIsRecordingReply(false);
    setGrade('16');
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const canSend =
      activeModalItem?.type === 'forum'
        ? Boolean(replyText.trim() || replyAudio)
        : Boolean(replyText.trim());
    if (!canSend || !activeModalItem || !profile) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (activeModalItem.type === 'exercice') {
        const numericGrade = parseNoteInput(grade);
        if (numericGrade === null) {
          setErrorMsg('Veuillez saisir une note valide entre 0 et 20.');
          return;
        }
        const res = await fetch(`/api/exercices/${activeModalItem.targetId}/soumissions`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            note: numericGrade,
            feedback_texte: replyText.trim(),
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error ?? 'Erreur lors de la correction.');
          return;
        }
      } else if (activeModalItem.type === 'forum') {
        const res = await fetch(`/api/forum/${activeModalItem.targetId}/reponses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            contenu: replyText.trim() || null,
            audio_url: replyAudio?.url ?? null,
            audio_duration: replyAudio?.durationSeconds ?? null,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error ?? 'Erreur lors de l’envoi.');
          return;
        }
      } else if (activeModalItem.type === 'message') {
        const res = await fetch(`/api/messages/${activeModalItem.targetId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ contenu: replyText.trim() }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setErrorMsg(json.error ?? 'Erreur lors de l’envoi.');
          return;
        }
        await fetch(`/api/messages/${activeModalItem.targetId}`, {
          method: 'PATCH',
          credentials: 'include',
        });
      }

      setFeedbackSent(true);
      await loadDashboard();
      setTimeout(() => {
        setActiveModalItem(null);
        setFeedbackSent(false);
        setReplyText('');
      }, 900);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F3833] tracking-tight">
          Bonjour {profile?.full_name ?? 'Enseignant'}
        </h1>
        <p className="text-stone-500 font-medium text-sm sm:text-base mt-1.5">
          Espace enseignant · Tableau de bord en direct
        </p>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {stats.map((stat, idx) => (
          <Link
            key={idx}
            href={stat.href}
            className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:border-stone-300 hover:shadow-md transition-all group flex flex-col justify-center"
          >
            <div className="text-2xl sm:text-3xl font-bold text-[#0F3833] tracking-tight group-hover:text-[#E75A24] transition-colors">
              {stat.value}
            </div>
            <div className="text-stone-500 font-medium text-xs sm:text-sm mt-1.5">
              {stat.label}
            </div>
          </Link>
        ))}
      </div>

      {/* Priority Section */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
            À traiter en priorité
          </h2>
          <Link
            href="/enseignant/cours/publier"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white font-semibold text-sm sm:text-base shadow-xs hover:shadow-sm transition-all shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            <span>Publier un cours</span>
          </Link>
        </div>

        {isLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
            <span>Chargement des tâches prioritaires...</span>
          </div>
        ) : priorityItems.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 border border-[#EAE3D6] text-center text-stone-500 text-sm">
            Aucune tâche en attente pour le moment. Bravo !
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 sm:gap-4">
            {priorityItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  onClick={() => handleOpenItem(item)}
                  className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:border-stone-300 hover:shadow-md transition-all group flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-[#E8F1EE] flex items-center justify-center shrink-0 text-[#0F3833] group-hover:scale-105 group-hover:bg-[#d8e9e4] transition-all">
                      <Icon className="w-6 h-6" strokeWidth={1.8} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-stone-900 text-base sm:text-lg truncate group-hover:text-[#E75A24] transition-colors">
                        {item.title}
                      </span>
                      <span className="text-stone-500 font-medium text-xs sm:text-sm mt-0.5 truncate">
                        {item.subtitle} · {item.time}
                      </span>
                    </div>
                  </div>
                  <div className="pl-3">
                    <ChevronRight className="w-5 h-5 text-stone-400 group-hover:text-stone-800 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Action Modal */}
      {activeModalItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setActiveModalItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#E8F1EE] flex items-center justify-center text-[#0F3833] shrink-0">
                  {React.createElement(activeModalItem.icon, { className: 'w-6 h-6', strokeWidth: 2 })}
                </div>
                <div>
                  <h3 className="font-bold text-lg sm:text-xl text-stone-900">
                    {activeModalItem.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-500">
                    {activeModalItem.subtitle} · {activeModalItem.time}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveModalItem(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full hover:bg-stone-100 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-[#FAF7F2] p-4 sm:p-5 rounded-2xl border border-[#EAE3D6] space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                  <span>Message de {activeModalItem.author}</span>
                  {activeModalItem.badge && (
                    <span className="bg-[#0F3833]/10 text-[#0F3833] px-2.5 py-0.5 rounded-full">
                      {activeModalItem.badge}
                    </span>
                  )}
                </div>
                <p className="text-stone-800 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                  {activeModalItem.previewText}
                </p>
                {activeModalItem.fichierUrl && (
                  <div className="pt-2 border-t border-stone-200/70">
                    {isPdfFile(activeModalItem.fichierUrl) ? (
                      <button
                        type="button"
                        onClick={() =>
                          setPdfPreview({
                            url: activeModalItem.fichierUrl!,
                            title: `Copie de ${activeModalItem.author} — ${activeModalItem.title}`,
                            matiere: 'Copie élève',
                            allowDownload: true,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E75A24] hover:underline cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Lire la copie PDF</span>
                      </button>
                    ) : (
                      <a
                        href={activeModalItem.fichierUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E75A24] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Ouvrir la copie jointe</span>
                      </a>
                    )}
                  </div>
                )}
                {activeModalItem.audioUrl && (
                  <div className="pt-2 border-t border-stone-200/70">
                    <AudioPlayer
                      src={activeModalItem.audioUrl}
                      duration={activeModalItem.audioDuration ?? '0:30'}
                    />
                  </div>
                )}
              </div>

              {activeModalItem.type === 'exercice' && (
                <div className="flex items-center gap-4 bg-emerald-50 border border-emerald-100 p-4 rounded-2xl">
                  <Award className="w-6 h-6 text-emerald-700 shrink-0" />
                  <div className="flex-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                      Attribuer une note
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="number"
                        min="0"
                        max="20"
                        step="0.5"
                        value={grade}
                        onChange={(e) => setGrade(e.target.value)}
                        className="w-20 px-3 py-1.5 bg-white border border-emerald-300 rounded-lg text-emerald-900 font-bold text-center text-sm focus:outline-emerald-600"
                      />
                      <span className="text-emerald-900 font-semibold text-sm">/ 20</span>
                    </div>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="flex items-center gap-2 text-red-700 text-sm bg-red-50 p-3 rounded-xl border border-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSendFeedback} className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                  Votre retour d&apos;enseignant
                </label>
                <textarea
                  rows={3}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Rédiger une réponse pédagogique pour ${activeModalItem.author}...`}
                  className="w-full p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-stone-900 text-sm focus:bg-white focus:border-[#E75A24] focus:outline-none transition-all"
                />

                {activeModalItem.type === 'forum' && (
                  <div>
                    {isRecordingReply ? (
                      <AudioRecorder
                        prefix="forum-reponses"
                        onSendAudio={(dur, audioUrl, durationSeconds) => {
                          if (audioUrl) {
                            setReplyAudio({
                              url: audioUrl,
                              formattedDuration: dur,
                              durationSeconds:
                                durationSeconds && durationSeconds > 0
                                  ? durationSeconds
                                  : 1,
                            });
                          }
                          setIsRecordingReply(false);
                        }}
                        onCancel={() => setIsRecordingReply(false)}
                      />
                    ) : replyAudio ? (
                      <div className="p-2.5 bg-[#EAF7EE] border border-[#CEEFD8] rounded-xl flex items-center justify-between gap-2">
                        <AudioPlayer
                          src={replyAudio.url}
                          duration={replyAudio.formattedDuration}
                          className="flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => setReplyAudio(null)}
                          className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg hover:bg-white transition-colors"
                          title="Supprimer la note vocale"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsRecordingReply(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] border border-stone-200 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Mic className="w-4 h-4 text-[#E75A24]" />
                        <span>Joindre une réponse vocale</span>
                      </button>
                    )}
                  </div>
                )}

                {feedbackSent && (
                  <div className="flex items-center gap-2 text-emerald-700 text-sm font-semibold bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Enregistré et envoyé à l&apos;élève !</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Link
                    href={
                      activeModalItem.type === 'forum'
                        ? '/enseignant/forum'
                        : activeModalItem.type === 'exercice'
                        ? '/enseignant/exercices'
                        : '/enseignant/messages'
                    }
                    className="text-xs sm:text-sm font-semibold text-[#0F3833] hover:underline flex items-center gap-1"
                  >
                    <span>Ouvrir l&apos;espace complet</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  <button
                    type="submit"
                    disabled={
                      (activeModalItem.type === 'forum'
                        ? !replyText.trim() && !replyAudio
                        : !replyText.trim()) ||
                      submitting ||
                      feedbackSent ||
                      isRecordingReply
                    }
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] disabled:opacity-50 text-white font-medium text-sm transition-all cursor-pointer shadow-xs"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {activeModalItem.type === 'exercice'
                        ? 'Valider la correction'
                        : 'Envoyer la réponse'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      <PdfViewerModal file={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
