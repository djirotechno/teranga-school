'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  MessageSquare,
  CheckCircle2,
  Mic,
  Send,
  UserCheck,
  Award,
  Loader2,
  AlertCircle,
  Trash2,
  Flag,
} from 'lucide-react';
import type { ForumTopic, ForumReply } from '@/types/communication';
import AudioPlayer from '@/components/media/AudioPlayer';
import AudioRecorder from '@/components/media/AudioRecorder';
import ReportModal, { type ReportTarget } from '@/components/metier/ReportModal';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import {
  formatRelativeTime,
  formatAudioSeconds,
  getMatiereTagClasses,
  normalizeMatiereTag,
} from '@/lib/utils/formatters';

export default function ForumDiscussionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const discussionId = params?.discussionId as string;
  const { profile } = useCurrentProfile();

  const [topic, setTopic] = useState<ForumTopic | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isRecordingReply, setIsRecordingReply] = useState(false);
  const [replyAudio, setReplyAudio] = useState<{
    url: string;
    formattedDuration: string;
    durationSeconds: number;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [confirmDeleteTopic, setConfirmDeleteTopic] = useState(false);
  const [deletingTopic, setDeletingTopic] = useState(false);
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);

  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  const loadDiscussion = useCallback(async () => {
    if (!discussionId) return;
    setIsLoading(true);
    setNotFoundError(null);
    try {
      const res = await fetch(`/api/forum/${discussionId}`, {
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.discussion) {
        setNotFoundError(json.error ?? 'Discussion introuvable.');
        setTopic(null);
        return;
      }

      const row = json.discussion;
      const replies: ForumReply[] = (row.reponses ?? []).map(
        (r: {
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
        }) => ({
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
        })
      );

      setTopic({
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
        tag: normalizeMatiereTag(row.matiere_nom),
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
      });
    } catch {
      setNotFoundError('Erreur réseau lors du chargement de la discussion.');
    } finally {
      setIsLoading(false);
    }
  }, [discussionId]);

  useEffect(() => {
    loadDiscussion();
  }, [loadDiscussion]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!replyText.trim() && !replyAudio) || !topic || isSending) return;

    setIsSending(true);
    try {
      const res = await fetch(`/api/forum/${topic.id}/reponses`, {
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
        showToast(json.error ?? "Impossible d'envoyer la réponse.", true);
        return;
      }

      setReplyText('');
      setReplyAudio(null);
      setIsRecordingReply(false);
      await loadDiscussion();
      showToast('Réponse ajoutée !');
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleSolved = async () => {
    if (!topic) return;
    const nextSolved = !topic.isSolved;
    const res = await fetch(`/api/forum/${topic.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ is_resolved: nextSolved }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(json.error ?? 'Action non autorisée.', true);
      return;
    }
    setTopic((prev) => (prev ? { ...prev, isSolved: nextSolved } : prev));
    showToast(nextSolved ? 'Discussion marquée comme résolue !' : 'Discussion rouverte.');
  };

  const handleDeleteTopic = async () => {
    if (!topic || deletingTopic) return;
    setDeletingTopic(true);
    try {
      const res = await fetch(`/api/forum/${topic.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de supprimer cette discussion.', true);
        return;
      }
      router.push('/forum');
    } finally {
      setDeletingTopic(false);
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (!topic || deletingReplyId) return;
    setDeletingReplyId(replyId);
    try {
      const res = await fetch(`/api/forum/${topic.id}/reponses/${replyId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de supprimer cette réponse.', true);
        return;
      }
      setConfirmDeleteReplyId(null);
      await loadDiscussion();
      showToast('Réponse supprimée.');
    } finally {
      setDeletingReplyId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-stone-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
        <span>Chargement de la discussion...</span>
      </div>
    );
  }

  if (notFoundError || !topic) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 mx-auto flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-stone-900">
          {notFoundError ?? 'Discussion introuvable'}
        </h2>
        <Link
          href="/forum"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3833] text-white text-sm font-semibold hover:bg-[#184540] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour au forum</span>
        </Link>
      </div>
    );
  }

  const canResolve = Boolean(
    profile &&
      (topic.authorId === profile.id ||
        profile.role === 'enseignant' ||
        profile.role === 'admin')
  );

  const canDeleteTopic = Boolean(
    profile && (topic.authorId === profile.id || profile.role === 'admin')
  );

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full pb-14">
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
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <Link
            href="/forum"
            className="p-2.5 rounded-2xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-colors"
            title="Retour au forum"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${getMatiereTagClasses(
                topic.tag
              )}`}
            >
              {topic.tag}
            </span>
            <p className="text-xs text-stone-500 mt-1">
              {topic.chapter || 'Discussion'} · {topic.time}
            </p>
          </div>
        </div>

        {canResolve && (
          <button
            type="button"
            onClick={handleToggleSolved}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
              topic.isSolved
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
            }`}
          >
            <CheckCircle2
              className={`w-3.5 h-3.5 ${
                topic.isSolved ? 'text-emerald-600' : 'text-stone-400'
              }`}
            />
            <span>{topic.isSolved ? 'Résolue' : 'Marquer comme résolue'}</span>
          </button>
        )}
      </div>

      {/* Main Question Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#E75A24] text-white flex items-center justify-center font-bold text-sm shadow-xs">
              {topic.avatarInitials}
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-stone-900">
                {topic.author}
              </h3>
              <p className="text-xs text-stone-400">
                {topic.authorRole} · {topic.time}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {profile && topic.authorId !== profile.id && (
              <button
                type="button"
                onClick={() =>
                  setReportTarget({
                    targetType: 'forum_discussion',
                    targetId: topic.id,
                    extrait: topic.content ? `${topic.title} — ${topic.content}` : topic.title,
                    label: 'cette discussion',
                  })
                }
                aria-label="Signaler cette discussion"
                title="Signaler cette discussion"
                className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
              >
                <Flag className="w-4 h-4" />
              </button>
            )}

            {canDeleteTopic && (
              confirmDeleteTopic ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={deletingTopic}
                    onClick={handleDeleteTopic}
                    className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {deletingTopic ? '...' : 'Supprimer'}
                  </button>
                  <button
                    type="button"
                    disabled={deletingTopic}
                    onClick={() => setConfirmDeleteTopic(false)}
                    className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTopic(true)}
                  aria-label="Supprimer cette discussion"
                  title="Supprimer cette discussion"
                  className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )
            )}
          </div>
        </div>

        <h1 className="text-xl sm:text-2xl font-black text-stone-900 leading-snug">
          {topic.title}
        </h1>

        {topic.content && (
          <p className="text-sm sm:text-base text-stone-700 leading-relaxed whitespace-pre-wrap">
            {topic.content}
          </p>
        )}

        {(topic.hasAudio || topic.audioUrl) && (
          <div className="pt-3 border-t border-stone-100">
            <p className="text-xs font-semibold text-emerald-800 mb-2 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-emerald-600" />
              Note vocale de l&apos;auteur :
            </p>
            <AudioPlayer
              src={topic.audioUrl}
              duration={topic.audioDuration ?? '0:30'}
            />
          </div>
        )}
      </div>

      {/* Replies list */}
      <div className="flex flex-col gap-3">
        <h2 className="font-bold text-base text-stone-900 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-[#E75A24]" />
          <span>Réponses ({topic.replies?.length || 0})</span>
        </h2>

        {!topic.replies || topic.replies.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200 text-stone-500 text-sm">
            Aucune réponse pour le moment. Sois le premier à répondre !
          </div>
        ) : (
          topic.replies.map((reply) => {
            const isTeacher = reply.authorRole === 'Enseignant';
            const canDeleteReply = Boolean(
              profile && (reply.authorId === profile.id || profile.role === 'admin')
            );
            return (
              <div
                key={reply.id}
                className={`rounded-2xl p-5 border transition-all group ${
                  isTeacher
                    ? 'bg-[#F9FCFA] border-emerald-200 shadow-2xs'
                    : reply.isValidated
                    ? 'bg-[#FFFDF9] border-amber-200 shadow-2xs'
                    : 'bg-white border-stone-200/80 shadow-2xs'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                        isTeacher
                          ? 'bg-[#1B7843] text-white shadow-xs'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {reply.avatarInitials}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-stone-900">
                          {reply.authorName}
                        </span>
                        {isTeacher && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            <UserCheck className="w-3 h-3" />
                            Enseignant certifié
                          </span>
                        )}
                        {!isTeacher && reply.isValidated && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            <Award className="w-3 h-3" />
                            Validée par un prof
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-stone-400">{reply.time}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {profile && reply.authorId !== profile.id && (
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            targetType: 'forum_reponse',
                            targetId: reply.id,
                            extrait: reply.content || 'Note vocale',
                            label: 'cette réponse',
                          })
                        }
                        aria-label="Signaler cette réponse"
                        title="Signaler cette réponse"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all shrink-0 cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    )}

                    {canDeleteReply && (
                      confirmDeleteReplyId === reply.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={deletingReplyId === reply.id}
                            onClick={() => handleDeleteReply(reply.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {deletingReplyId === reply.id ? '...' : 'Supprimer'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingReplyId === reply.id}
                            onClick={() => setConfirmDeleteReplyId(null)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 text-[11px] font-semibold transition-colors cursor-pointer"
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
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {reply.content && (
                  <p className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-wrap pl-1">
                    {reply.content}
                  </p>
                )}

                {(reply.hasAudio || reply.audioUrl) && (
                  <div className="mt-3 pl-1">
                    <AudioPlayer
                      src={reply.audioUrl}
                      duration={reply.audioDuration ?? '0:30'}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Reply input */}
      <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-xs flex flex-col gap-3">
        {isRecordingReply ? (
          <AudioRecorder
            prefix="forum-reponses"
            onSendAudio={(dur, audioUrl, durationSeconds) => {
              if (audioUrl) {
                setReplyAudio({
                  url: audioUrl,
                  formattedDuration: dur,
                  durationSeconds:
                    durationSeconds && durationSeconds > 0 ? durationSeconds : 1,
                });
              }
              setIsRecordingReply(false);
            }}
            onCancel={() => setIsRecordingReply(false)}
          />
        ) : replyAudio ? (
          <div className="p-2.5 bg-[#EAF7EE] border border-[#CEEFD8] rounded-xl flex items-center justify-between gap-3">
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

        <form onSubmit={handleSendReply} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRecordingReply(true)}
            disabled={isRecordingReply || isSending}
            className="p-2.5 rounded-xl text-stone-500 hover:text-[#E75A24] hover:bg-[#FCEEE7] border border-stone-200 transition-colors shrink-0 disabled:opacity-40 cursor-pointer"
            title="Répondre par message vocal"
          >
            <Mic className="w-5 h-5" />
          </button>

          <input
            type="text"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Écrire une réponse d'aide..."
            className="flex-1 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:bg-white focus:border-[#E75A24] focus:ring-2 focus:ring-[#E75A24]/10 transition-all"
          />

          <button
            type="submit"
            disabled={(!replyText.trim() && !replyAudio) || isSending || isRecordingReply}
            className="p-2.5 bg-[#E75A24] hover:bg-[#D04D1B] disabled:opacity-40 text-white rounded-xl shadow-xs transition-all shrink-0 cursor-pointer"
            title="Envoyer la réponse"
          >
            {isSending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </form>
      </div>
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSuccess={(msg) => showToast(msg)}
      />
    </div>
  );
}
