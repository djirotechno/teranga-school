'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Search,
  MessageSquare,
  CheckCircle2,
  Mic,
  X,
  Moon,
  Loader2,
  AlertCircle,
  Send,
  Trash2,
} from 'lucide-react';
import type { ForumTopic, ForumReply } from '@/types/communication';
import TopicDetailModal, {
  ForumReplyPayload,
} from '@/components/metier/TopicDetailModal';
import AudioRecorder from '@/components/media/AudioRecorder';
import AudioPlayer from '@/components/media/AudioPlayer';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import { formatRelativeTime, formatAudioSeconds } from '@/lib/utils/formatters';

export default function ReligionForumPage() {
  const { profile } = useCurrentProfile();
  const [topics, setTopics] = useState<ForumTopic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState<ForumTopic | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);

  // Modal nouvelle question
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState<{
    url: string;
    formattedDuration: string;
    durationSeconds: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  const loadForum = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/forum?espace=religion', {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Erreur chargement forum : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }

      const discData: Array<{
        id: string;
        author_id: string;
        titre: string;
        contenu: string | null;
        audio_url: string | null;
        audio_duration: number | null;
        is_resolved: boolean;
        created_at: string;
        author_name: string;
        author_role: string;
        reponses: Array<{
          id: string;
          author_id: string;
          contenu: string | null;
          audio_url: string | null;
          audio_duration: number | null;
          is_validated: boolean;
          is_teacher_reply: boolean;
          created_at: string;
          author_name: string;
          author_role: string;
        }>;
      }> = json.discussions ?? [];

      const mapped: ForumTopic[] = discData.map((row) => {
        const replies: ForumReply[] = (row.reponses ?? []).map((r) => {
          const roleLabel: 'Élève' | 'Enseignant' =
            r.is_teacher_reply ||
            r.author_role === 'enseignant' ||
            r.author_role === 'admin'
              ? 'Enseignant'
              : 'Élève';
          return {
            id: r.id,
            authorId: r.author_id,
            authorName: r.author_name ?? 'Utilisateur',
            authorRole: roleLabel,
            avatarInitials: getInitials(r.author_name),
            time: formatRelativeTime(r.created_at),
            content: r.contenu ?? '',
            hasAudio: Boolean(r.audio_url),
            audioUrl: r.audio_url,
            audioDuration: formatAudioSeconds(r.audio_duration),
            audioDurationSeconds: r.audio_duration,
            isValidated: r.is_validated,
          };
        });

        return {
          id: row.id,
          authorId: row.author_id,
          title: row.titre,
          author: row.author_name ?? 'Utilisateur',
          authorRole:
            row.author_role === 'enseignant' || row.author_role === 'admin'
              ? 'Enseignant'
              : 'Élève',
          avatarInitials: getInitials(row.author_name),
          time: formatRelativeTime(row.created_at),
          tag: 'Religion',
          content: row.contenu ?? '',
          answers: replies.length,
          isSolved: row.is_resolved,
          hasAudio: Boolean(row.audio_url),
          audioUrl: row.audio_url,
          audioDuration: formatAudioSeconds(row.audio_duration),
          audioDurationSeconds: row.audio_duration,
          replies,
        };
      });

      setTopics(mapped);
      setSelectedTopic((prev) =>
        prev ? mapped.find((t) => t.id === prev.id) ?? null : null
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadForum();
  }, [loadForum]);

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q)
    );
  }, [topics, searchQuery]);

  const resetModal = () => {
    setNewTitle('');
    setNewContent('');
    setRecordedAudio(null);
    setIsRecording(false);
    setFormError(null);
    setIsNewOpen(false);
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setFormError(null);

    if (newTitle.trim().length < 5) {
      setFormError('Le titre doit comporter au moins 5 caractères.');
      return;
    }
    if (!newContent.trim() && !recordedAudio?.url) {
      setFormError('Rédige ta question ou enregistre une note vocale.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/forum', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          espace: 'religion',
          titre: newTitle.trim(),
          contenu: newContent.trim() || null,
          audio_url: recordedAudio?.url ?? null,
          audio_duration: recordedAudio?.durationSeconds ?? null,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setFormError(json.error ?? 'Impossible de publier la question.');
        return;
      }

      resetModal();
      await loadForum();
      showToast('Votre question a été publiée sur le forum Religion !');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReply = async (topicId: string, replyData: ForumReplyPayload) => {
    if (!profile) return;
    const res = await fetch(`/api/forum/${topicId}/reponses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        contenu: replyData.content.trim() || null,
        audio_url: replyData.audioUrl ?? null,
        audio_duration: replyData.audioDurationSeconds ?? null,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(`Erreur lors de l'envoi : ${json.error ?? 'Erreur serveur'}`, true);
      return;
    }
    await loadForum();
    showToast('Réponse ajoutée !');
  };

  const handleToggleSolved = async (topicId: string) => {
    const target = topics.find((t) => t.id === topicId);
    if (!target) return;

    const res = await fetch(`/api/forum/${topicId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ is_resolved: !target.isSolved }),
    });
    if (res.ok) {
      await loadForum();
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full pb-12">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 ${
            toast.error ? 'bg-red-700' : 'bg-[#0F3833]'
          }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-medium">{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Link
            href="/religion"
            className="p-2.5 rounded-2xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-colors shrink-0"
            title="Retour à l'espace Religion"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#236B48]">
              <Moon className="w-3.5 h-3.5" />
              <span>Espace Religion &amp; Valeurs</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              Forum Religion
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Pose tes questions et échange dans le respect autour de l&apos;éducation islamique et du vivre-ensemble.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsNewOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Poser une question</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative flex items-center w-full bg-white rounded-2xl border border-stone-200/80 px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.02)] focus-within:border-stone-400">
        <Search className="w-5 h-5 text-stone-400 shrink-0 mr-3" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Rechercher une discussion du forum Religion..."
          className="w-full bg-transparent text-stone-800 placeholder-stone-400 text-sm focus:outline-none"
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

      {/* Discussions list */}
      <div className="flex flex-col gap-3">
        {isLoading ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200/80 flex items-center justify-center gap-2.5 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
            <span>Chargement des discussions...</span>
          </div>
        ) : filteredTopics.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 border border-stone-200/80 text-center flex flex-col items-center gap-3">
            <MessageSquare className="w-10 h-10 text-stone-300" />
            <p className="text-sm font-bold text-stone-800">
              {searchQuery.trim()
                ? 'Aucune discussion ne correspond à votre recherche.'
                : 'Aucune discussion pour le moment dans le forum Religion.'}
            </p>
            <button
              type="button"
              onClick={() => setIsNewOpen(true)}
              className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Démarrer la première discussion</span>
            </button>
          </div>
        ) : (
          filteredTopics.map((topic) => (
            <div
              key={topic.id}
              onClick={() => setSelectedTopic(topic)}
              className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/70 shadow-2xs hover:border-stone-300 hover:shadow-xs transition-all cursor-pointer flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF4EE] text-[#236B48] border border-[#D9EADB]">
                    Religion
                  </span>
                  {topic.isSolved && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Résolue
                    </span>
                  )}
                  {topic.hasAudio && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FCEEE7] text-[#C85A2B]">
                      <Mic className="w-3 h-3" />
                      Note vocale
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-stone-400 shrink-0">{topic.time}</span>
              </div>

              <h3 className="font-bold text-base text-stone-900 leading-snug">
                {topic.title}
              </h3>

              {topic.content && (
                <p className="text-xs sm:text-sm text-stone-600 line-clamp-2">
                  {topic.content}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs text-stone-500">
                <span>
                  Par <strong className="text-stone-800">{topic.author}</strong>
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-stone-600">
                  <MessageSquare className="w-3.5 h-3.5" />
                  {topic.answers} réponse{topic.answers > 1 ? 's' : ''}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal: Poser une question dans le forum Religion */}
      {isNewOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={resetModal}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F3833]">
                  Poser une question · Religion
                </h2>
                <p className="text-xs text-stone-500">
                  Écris ta question ou enregistre une note vocale.
                </p>
              </div>
              <button
                type="button"
                onClick={resetModal}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateQuestion} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Titre de ta question *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex. Quelle est l'importance de la solidarité en Islam ?"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Détails (ou utilise une note vocale)
                </label>
                <textarea
                  rows={4}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Décris ta question..."
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              {/* Note vocale optionnelle */}
              <div className="space-y-2">
                {recordedAudio ? (
                  <div className="flex items-center gap-2 bg-[#FAF8F4] p-3 rounded-2xl border border-stone-200">
                    <div className="flex-1">
                      <AudioPlayer
                        src={recordedAudio.url}
                        duration={recordedAudio.formattedDuration}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setRecordedAudio(null)}
                      className="p-2 rounded-xl text-red-500 hover:bg-red-50 cursor-pointer"
                      title="Supprimer l'audio"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : isRecording ? (
                  <AudioRecorder
                    prefix="religion-forum"
                    onCancel={() => setIsRecording(false)}
                    onSendAudio={(formattedDuration, audioUrl, durationSeconds) => {
                      if (audioUrl) {
                        setRecordedAudio({
                          url: audioUrl,
                          formattedDuration,
                          durationSeconds: durationSeconds ?? 1,
                        });
                      }
                      setIsRecording(false);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsRecording(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8F4] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] border border-stone-200 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Ajouter une note vocale</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetModal}
                  className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Publier</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal détail d'une discussion */}
      <TopicDetailModal
        topic={selectedTopic}
        onClose={() => setSelectedTopic(null)}
        onAddReply={handleAddReply}
        onToggleSolved={handleToggleSolved}
        currentUserId={profile?.id}
      />
    </div>
  );
}
