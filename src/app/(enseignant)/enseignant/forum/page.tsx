'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  Mic,
  MessageSquare,
  Mail,
  CheckCircle2,
  Send,
  Loader2,
  AlertCircle,
  Search,
  X,
  Trash2,
  Award,
  UserCheck,
  Moon,
} from 'lucide-react';
import type { ForumTopic, ForumReply } from '@/types/communication';
import AudioPlayer from '@/components/media/AudioPlayer';
import AudioRecorder from '@/components/media/AudioRecorder';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import {
  formatRelativeTime,
  formatAudioSeconds,
  getMatiereTagClasses,
  normalizeMatiereTag,
} from '@/lib/utils/formatters';

type StatusFilter = 'all' | 'unsolved' | 'audio' | 'solved';

export default function EnseignantForumPage() {
  const router = useRouter();
  const { profile } = useCurrentProfile();
  const [topics, setTopics] = useState<ForumTopic[]>([]);
  const [matiereNames, setMatiereNames] = useState<string[]>([]);
  const [canManageReligion, setCanManageReligion] = useState(false);
  const [activeEspace, setActiveEspace] = useState<'scolaire' | 'religion'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('espace') === 'religion') return 'religion';
    }
    return 'scolaire';
  });
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [matiereFilter, setMatiereFilter] = useState<string>('Tout');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<ForumTopic | null>(null);

  const [replyText, setReplyText] = useState('');
  const [isRecordingReply, setIsRecordingReply] = useState(false);
  const [replyAudio, setReplyAudio] = useState<{
    url: string;
    formattedDuration: string;
    durationSeconds: number;
  } | null>(null);
  const [markResolvedOnSend, setMarkResolvedOnSend] = useState(false);
  const [sending, setSending] = useState(false);
  const [validatingReplyId, setValidatingReplyId] = useState<string | null>(null);
  const [confirmDeleteTopicId, setConfirmDeleteTopicId] = useState<string | null>(null);
  const [deletingTopicId, setDeletingTopicId] = useState<string | null>(null);
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);
  const [messagingAuthorId, setMessagingAuthorId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);

  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/enseignant/religion', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return;
        setCanManageReligion(Boolean(json?.canManageReligion));
      })
      .catch(() => {
        if (active) setCanManageReligion(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadTopics = useCallback(async () => {
    setIsLoading(true);
    try {
      const [forumRes, matieresRes] = await Promise.all([
        fetch(`/api/forum?espace=${activeEspace}`, {
          credentials: 'include',
          cache: 'no-store',
        }),
        fetch('/api/matieres', { credentials: 'include' }).catch(() => null),
      ]);
      const json = await forumRes.json().catch(() => ({}));

      if (!forumRes.ok) {
        showToast(json.error ?? 'Erreur chargement du forum.', true);
        return;
      }

      const matJson = matieresRes && matieresRes.ok ? await matieresRes.json().catch(() => ({})) : {};
      const matSource: Array<{ nom: string }> =
        Array.isArray(matJson.matieres) && matJson.matieres.length > 0
          ? matJson.matieres
          : json.matieres ?? [];
      setMatiereNames(matSource.map((m) => m.nom));

      const discData: Array<{
        id: string;
        author_id: string;
        matiere_id: string | null;
        chapitre_id: string | null;
        titre: string;
        contenu: string | null;
        audio_url: string | null;
        audio_duration: number | null;
        is_resolved: boolean;
        created_at: string;
        matiere_nom: string | null;
        chapitre_titre: string | null;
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
        const replies: ForumReply[] = (row.reponses ?? []).map((r) => ({
          id: r.id,
          authorId: r.author_id,
          authorName: r.author_name ?? 'Utilisateur',
          authorRole:
            r.is_teacher_reply ||
            r.author_role === 'enseignant' ||
            r.author_role === 'admin'
              ? 'Enseignant'
              : 'Élève',
          avatarInitials: getInitials(r.author_name),
          time: formatRelativeTime(r.created_at),
          content: r.contenu ?? '',
          hasAudio: Boolean(r.audio_url),
          audioUrl: r.audio_url,
          audioDuration: formatAudioSeconds(r.audio_duration),
          audioDurationSeconds: r.audio_duration,
          isValidated: r.is_validated,
        }));

        return {
          id: row.id,
          authorId: row.author_id,
          title: row.titre,
          author: row.author_name ?? 'Élève',
          authorRole:
            row.author_role === 'enseignant' || row.author_role === 'admin'
              ? 'Enseignant'
              : 'Élève',
          avatarInitials: getInitials(row.author_name),
          time: formatRelativeTime(row.created_at),
          tag: activeEspace === 'religion' ? 'Religion' : normalizeMatiereTag(row.matiere_nom),
          matiereId: row.matiere_id,
          matiereNom: row.matiere_nom,
          chapitreId: row.chapitre_id,
          chapter: row.chapitre_titre ?? undefined,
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
      setActiveTopic((prev) =>
        prev ? mapped.find((t) => t.id === prev.id) ?? mapped[0] ?? null : mapped[0] ?? null
      );
    } finally {
      setIsLoading(false);
    }
  }, [activeEspace]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const matiereFilters = useMemo(() => {
    const tags = ['Tout'];
    for (const nom of matiereNames) {
      const normalized = normalizeMatiereTag(nom);
      if (normalized && !tags.includes(normalized)) {
        tags.push(normalized);
      }
    }
    for (const t of topics) {
      if (t.tag && !tags.includes(t.tag)) {
        tags.push(t.tag);
      }
    }
    if (tags.length === 1) {
      tags.push('Français', 'Histoire-Géo', 'Philosophie', 'Mathématiques', 'Sciences Physiques', 'SVT');
    }
    return tags;
  }, [matiereNames, topics]);

  const displayedTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return topics.filter((t) => {
      if (filter === 'unsolved' && t.isSolved) return false;
      if (filter === 'solved' && !t.isSolved) return false;
      if (filter === 'audio' && !t.hasAudio) return false;
      if (matiereFilter !== 'Tout' && t.tag !== matiereFilter) return false;
      if (q) {
        const match =
          t.title.toLowerCase().includes(q) ||
          t.content.toLowerCase().includes(q) ||
          t.author.toLowerCase().includes(q) ||
          (t.chapter && t.chapter.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [topics, filter, matiereFilter, searchQuery]);

  const handleSelectTopic = (topic: ForumTopic) => {
    setActiveTopic(topic);
    setReplyText('');
    setReplyAudio(null);
    setIsRecordingReply(false);
    setMarkResolvedOnSend(false);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!replyText.trim() && !replyAudio) || !activeTopic || !profile || sending) return;

    setSending(true);
    try {
      const res = await fetch(`/api/forum/${activeTopic.id}/reponses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          contenu: replyText.trim() || null,
          audio_url: replyAudio?.url ?? null,
          audio_duration: replyAudio?.durationSeconds ?? null,
          mark_resolved: markResolvedOnSend,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Erreur : ${json.error ?? 'Envoi impossible'}`, true);
        return;
      }

      setReplyText('');
      setReplyAudio(null);
      setIsRecordingReply(false);
      setMarkResolvedOnSend(false);
      await loadTopics();
      showToast(
        markResolvedOnSend
          ? 'Réponse publiée et question marquée comme résolue !'
          : 'Réponse pédagogique publiée !'
      );
    } finally {
      setSending(false);
    }
  };

  const handleToggleResolved = async (topic: ForumTopic) => {
    const res = await fetch(`/api/forum/${topic.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ is_resolved: !topic.isSolved }),
    });
    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      showToast(json.error ?? 'Action non autorisée.', true);
      return;
    }
    await loadTopics();
    showToast(topic.isSolved ? 'Question rouverte.' : 'Question marquée comme résolue !');
  };

  const handleToggleValidateReply = async (topicId: string, reply: ForumReply) => {
    setValidatingReplyId(reply.id);
    try {
      const res = await fetch(`/api/forum/${topicId}/reponses/${reply.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_validated: !reply.isValidated }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Action impossible.', true);
        return;
      }
      await loadTopics();
      showToast(
        reply.isValidated
          ? 'Validation retirée.'
          : "Réponse de l'élève validée !"
      );
    } finally {
      setValidatingReplyId(null);
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    if (deletingTopicId) return;
    setDeletingTopicId(topicId);
    try {
      const res = await fetch(`/api/forum/${topicId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de supprimer la discussion.', true);
        return;
      }
      setConfirmDeleteTopicId(null);
      await loadTopics();
      showToast('Discussion supprimée.');
    } finally {
      setDeletingTopicId(null);
    }
  };

  const handleDeleteReply = async (topicId: string, replyId: string) => {
    if (deletingReplyId) return;
    setDeletingReplyId(replyId);
    try {
      const res = await fetch(`/api/forum/${topicId}/reponses/${replyId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de supprimer la réponse.', true);
        return;
      }
      setConfirmDeleteReplyId(null);
      await loadTopics();
      showToast('Réponse supprimée.');
    } finally {
      setDeletingReplyId(null);
    }
  };

  const handleMessageStudent = async (topic: ForumTopic) => {
    if (!topic.authorId || messagingAuthorId) return;
    setMessagingAuthorId(topic.authorId);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          eleve_id: topic.authorId,
          matiere_id: topic.matiereId ?? null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.id) {
        router.push(
          `/enseignant/messages?eleveId=${encodeURIComponent(topic.authorId)}&conversationId=${encodeURIComponent(String(json.id))}`
        );
        return;
      }
      // Fallback: laisser /enseignant/messages ouvrir ou initialiser via ?eleveId=
      router.push(`/enseignant/messages?eleveId=${encodeURIComponent(topic.authorId)}`);
    } catch {
      router.push(`/enseignant/messages?eleveId=${encodeURIComponent(topic.authorId)}`);
    } finally {
      setMessagingAuthorId(null);
    }
  };

  const unsolvedCount = topics.filter((t) => !t.isSolved).length;
  const audioCount = topics.filter((t) => t.hasAudio).length;
  const solvedCount = topics.filter((t) => t.isSolved).length;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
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

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
            {activeEspace === 'religion'
              ? 'Forum Religion · Questions des élèves'
              : 'Questions des élèves & Forum'}
          </h1>
          <p className="text-stone-500 text-sm sm:text-base mt-1">
            {activeEspace === 'religion'
              ? "Répondez aux questions des élèves dans l'espace Religion (écrit ou note vocale)."
              : "Écoutez les notes vocales, répondez par écrit ou à l'oral (Français / Wolof) et validez les résolutions."}
          </p>
        </div>

        {canManageReligion && (
          <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl bg-white border border-[#EAE3D6] shadow-2xs self-start">
            <button
              type="button"
              onClick={() => {
                setActiveEspace('scolaire');
                setMatiereFilter('Tout');
                setActiveTopic(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeEspace === 'scolaire'
                  ? 'bg-[#0F3833] text-white'
                  : 'text-stone-600 hover:bg-stone-50'
              }`}
            >
              Forum scolaire
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveEspace('religion');
                setMatiereFilter('Tout');
                setActiveTopic(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeEspace === 'religion'
                  ? 'bg-[#236B48] text-white'
                  : 'text-[#236B48] hover:bg-[#EBF4EE]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Forum Religion</span>
            </button>
          </div>
        )}
      </div>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="relative flex items-center w-full bg-white rounded-2xl border border-[#EAE3D6] px-4 py-2.5 shadow-2xs focus-within:border-[#0F3833] transition-colors">
          <Search className="w-4 h-4 text-stone-400 shrink-0 mr-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par titre, élève, chapitre ou mot-clé..."
            className="w-full bg-transparent text-sm text-stone-800 placeholder-stone-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-1 text-stone-400 hover:text-stone-700 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              Toutes ({topics.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unsolved')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                filter === 'unsolved'
                  ? 'bg-[#E75A24] text-white'
                  : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              À traiter ({unsolvedCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('audio')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                filter === 'audio'
                  ? 'bg-[#C85A2B] text-white'
                  : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Notes vocales ({audioCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilter('solved')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                filter === 'solved'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              Résolues ({solvedCount})
            </button>
          </div>

          {/* Subject Pills */}
          {activeEspace === 'scolaire' && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {matiereFilters.map(
                (mat) => (
                  <button
                    key={mat}
                    type="button"
                    onClick={() => setMatiereFilter(mat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      matiereFilter === mat
                        ? 'bg-[#FBE8DE] text-[#C25425]'
                        : 'bg-[#EAE4D9]/70 text-stone-600 hover:bg-[#EAE4D9]'
                    }`}
                  >
                    {mat}
                  </button>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement du forum...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Topics List */}
          <div className="lg:col-span-6 space-y-3.5">
            {displayedTopics.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 border border-[#EAE3D6] text-center text-stone-500 text-sm">
                Aucune question ne correspond à vos filtres.
              </div>
            ) : (
              displayedTopics.map((topic) => {
                const isSelected = activeTopic?.id === topic.id;
                return (
                  <div
                    key={topic.id}
                    onClick={() => handleSelectTopic(topic)}
                    className={`bg-white rounded-2xl p-5 border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#E75A24] ring-2 ring-[#E75A24]/20 shadow-md'
                        : 'border-[#EAE3D6] hover:border-stone-300 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-7 h-7 rounded-full bg-[#E8F1EE] text-[#0F3833] font-bold text-xs flex items-center justify-center shrink-0">
                          {topic.avatarInitials}
                        </span>
                        <span className="text-xs font-semibold text-stone-700">
                          {topic.author}
                        </span>
                        {topic.isSolved && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3 h-3" /> Résolue
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-stone-400 shrink-0">
                        {topic.time}
                      </span>
                    </div>

                    <h3 className="font-bold text-stone-900 text-base leading-snug">
                      {topic.title}
                    </h3>
                    {topic.content && (
                      <p className="text-stone-600 text-xs sm:text-sm line-clamp-2 mt-1.5">
                        {topic.content}
                      </p>
                    )}

                    <div className="flex items-center justify-between text-xs text-stone-500 pt-3 mt-3 border-t border-stone-100 gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2.5 py-1 rounded-md font-semibold border shrink-0 ${getMatiereTagClasses(
                            topic.tag
                          )}`}
                        >
                          {topic.tag}
                        </span>
                        {topic.chapter && (
                          <span className="truncate text-stone-400">
                            {topic.chapter}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {topic.hasAudio && (
                          <span className="flex items-center gap-1 text-[#E75A24] font-semibold">
                            <Mic className="w-3.5 h-3.5" />
                            {topic.audioDuration ?? 'Vocal'}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" /> {topic.answers} rép.
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Selected Topic Thread View */}
          <div className="lg:col-span-6 sticky top-20">
            {activeTopic ? (
              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-4">
                <div className="border-b border-stone-100 pb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#E75A24]">
                        {activeTopic.tag}
                      </span>
                      {activeTopic.chapter && (
                        <span className="text-xs text-stone-400">
                          · {activeTopic.chapter}
                        </span>
                      )}
                    </div>
                    <h2 className="font-bold text-stone-900 text-lg mt-1 leading-snug">
                      {activeTopic.title}
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Posée par <span className="font-semibold">{activeTopic.author}</span> ·{' '}
                      {activeTopic.time}
                    </p>
                  </div>
                  <div className="flex items-center flex-wrap justify-end gap-2 shrink-0">
                    {activeTopic.authorId &&
                      activeTopic.authorRole === 'Élève' &&
                      activeTopic.authorId !== profile?.id && (
                        <button
                          type="button"
                          disabled={messagingAuthorId === activeTopic.authorId}
                          onClick={() => handleMessageStudent(activeTopic)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0F3833] hover:bg-[#184540] text-white transition-colors cursor-pointer disabled:opacity-60"
                          title={`Envoyer un message privé à ${activeTopic.author}`}
                        >
                          {messagingAuthorId === activeTopic.authorId ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mail className="w-3.5 h-3.5" />
                          )}
                          <span>Envoyer un message</span>
                        </button>
                      )}
                    {profile &&
                      (activeTopic.authorId === profile.id ||
                        profile.role === 'enseignant' ||
                        profile.role === 'admin') && (
                        confirmDeleteTopicId === activeTopic.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingTopicId === activeTopic.id}
                              onClick={() => handleDeleteTopic(activeTopic.id)}
                              className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {deletingTopicId === activeTopic.id ? '...' : 'Supprimer'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingTopicId === activeTopic.id}
                              onClick={() => setConfirmDeleteTopicId(null)}
                              className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTopicId(activeTopic.id)}
                            aria-label="Supprimer cette discussion"
                            title="Supprimer cette discussion"
                            className="p-1.5 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    <button
                      type="button"
                      onClick={() => handleToggleResolved(activeTopic)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                        activeTopic.isSolved
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-stone-100 text-stone-700 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      {activeTopic.isSolved ? '✓ Résolue' : 'Marquer résolue'}
                    </button>
                  </div>
                </div>

                {/* Question content + Student Voice Note */}
                <div className="bg-[#FAF7F2] p-4 rounded-2xl text-stone-800 text-sm leading-relaxed space-y-3 border border-stone-200/60">
                  {activeTopic.content && (
                    <p className="whitespace-pre-wrap">{activeTopic.content}</p>
                  )}

                  {(activeTopic.hasAudio || activeTopic.audioUrl) && (
                    <div className="pt-2 border-t border-stone-200/70">
                      <p className="text-xs font-semibold text-emerald-800 mb-2 flex items-center gap-1.5">
                        <Mic className="w-3.5 h-3.5 text-emerald-600" />
                        Note vocale de l&apos;élève :
                      </p>
                      <AudioPlayer
                        src={activeTopic.audioUrl}
                        duration={activeTopic.audioDuration ?? '0:30'}
                      />
                    </div>
                  )}
                </div>

                {/* Replies list */}
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {activeTopic.replies.length === 0 ? (
                    <p className="text-xs text-stone-400 text-center py-4">
                      Aucune réponse pour le moment. Soyez le premier à guider cet élève.
                    </p>
                  ) : (
                    activeTopic.replies.map((reply) => {
                      const isTeacher = reply.authorRole === 'Enseignant';
                      const canDeleteReply = Boolean(
                        profile &&
                          (reply.authorId === profile.id ||
                            profile.role === 'enseignant' ||
                            profile.role === 'admin')
                      );
                      return (
                        <div
                          key={reply.id}
                          className={`p-3.5 rounded-xl border space-y-2 group ${
                            isTeacher
                              ? 'bg-[#F4FAF6] border-emerald-200/80'
                              : reply.isValidated
                              ? 'bg-[#FFFDF7] border-amber-200'
                              : 'bg-stone-50 border-stone-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#0F3833]">
                                {reply.authorName}
                              </span>
                              {isTeacher && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  <UserCheck className="w-3 h-3" />
                                  Prof
                                </span>
                              )}
                              {!isTeacher && reply.isValidated && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                  <Award className="w-3 h-3" />
                                  Validée
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {!isTeacher && (
                                <button
                                  type="button"
                                  disabled={validatingReplyId === reply.id}
                                  onClick={() =>
                                    handleToggleValidateReply(activeTopic.id, reply)
                                  }
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                                    reply.isValidated
                                      ? 'text-amber-700 bg-amber-100/80 hover:bg-amber-200/70'
                                      : 'text-stone-500 bg-white border border-stone-200 hover:border-amber-300 hover:text-amber-700'
                                  }`}
                                >
                                  {reply.isValidated ? 'Retirer validation' : 'Valider'}
                                </button>
                              )}
                              <span className="text-stone-400">{reply.time}</span>
                              {canDeleteReply && (
                                confirmDeleteReplyId === reply.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={deletingReplyId === reply.id}
                                      onClick={() => handleDeleteReply(activeTopic.id, reply.id)}
                                      className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      {deletingReplyId === reply.id ? '...' : 'Supprimer'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingReplyId === reply.id}
                                      onClick={() => setConfirmDeleteReplyId(null)}
                                      className="px-2 py-0.5 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 text-[10px] font-semibold transition-colors cursor-pointer"
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteReplyId(reply.id)}
                                    aria-label="Supprimer cette réponse"
                                    title="Supprimer cette réponse"
                                    className="p-1 rounded-md text-stone-400 hover:text-red-600 hover:bg-red-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {reply.content && (
                            <p className="text-stone-700 text-xs sm:text-sm whitespace-pre-wrap">
                              {reply.content}
                            </p>
                          )}

                          {(reply.hasAudio || reply.audioUrl) && (
                            <AudioPlayer
                              src={reply.audioUrl}
                              duration={reply.audioDuration ?? '0:30'}
                            />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Teacher Reply Form (Texte + Vocal) */}
                <form
                  onSubmit={handleSendReply}
                  className="space-y-3 pt-3 border-t border-stone-100"
                >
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
                        className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg hover:bg-white transition-colors shrink-0"
                        title="Supprimer la note vocale"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : null}

                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Rédigez votre explication pédagogique (ou joignez une note vocale ci-dessous)..."
                    className="w-full p-3 bg-stone-50 rounded-xl border border-stone-200 text-sm text-stone-900 focus:bg-white focus:outline-none focus:border-[#E75A24] resize-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={isRecordingReply || sending}
                      onClick={() => setIsRecordingReply(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] border border-stone-200 text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Mic className="w-4 h-4 text-[#E75A24]" />
                      <span>{replyAudio ? 'Réenregistrer vocal' : 'Répondre par vocal'}</span>
                    </button>

                    {!activeTopic.isSolved && (
                      <label className="inline-flex items-center gap-2 text-xs text-stone-600 font-medium cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={markResolvedOnSend}
                          onChange={(e) => setMarkResolvedOnSend(e.target.checked)}
                          className="rounded border-stone-300 text-[#0F3833] focus:ring-[#0F3833]"
                        />
                        <span>Marquer résolue à l&apos;envoi</span>
                      </label>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={(!replyText.trim() && !replyAudio) || sending || isRecordingReply}
                    className="w-full py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {replyAudio && !replyText.trim()
                        ? 'Envoyer la réponse vocale'
                        : "Répondre à l'élève"}
                    </span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-8 border border-dashed border-stone-300 text-center text-stone-500 text-sm">
                Sélectionnez une question à gauche pour écouter, consulter la discussion et répondre.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
