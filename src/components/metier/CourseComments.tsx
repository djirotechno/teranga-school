'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Send, Mic, CheckCircle2, Loader2, MessageSquare, Trash2, Mail, Flag } from 'lucide-react';
import AudioPlayer from '../media/AudioPlayer';
import AudioRecorder from '../media/AudioRecorder';
import ReportModal, { type ReportTarget } from './ReportModal';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { formatAudioSeconds, formatRelativeTime } from '@/lib/utils/formatters';
import type { CoursCommentaireApiItem } from '@/types/pedagogie';

export interface CommentItem {
  id: string;
  authorId?: string;
  authorName: string;
  authorRole: 'Élève' | 'Enseignant';
  roleBadge?: string;
  avatarInitials: string;
  timestamp: string;
  content: string;
  hasAudio?: boolean;
  audioUrl?: string | null;
  audioDuration?: string;
  audioLabel?: string;
}

interface CourseCommentsProps {
  coursId?: string | null;
  chapterTitle?: string;
  subjectName?: string;
  className?: string;
  onCountChange?: (count: number) => void;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function parseDurationToSeconds(duration: string): number {
  const parts = duration.split(':').map((n) => Number.parseInt(n, 10));
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return Math.max(1, parts[0] * 60 + parts[1]);
  }
  return 30;
}

function mapApiComment(item: CoursCommentaireApiItem): CommentItem {
  const isTeacher = item.author_role === 'enseignant' || item.author_role === 'admin';
  const rel = formatRelativeTime(item.created_at) || 'À l’instant';
  return {
    id: item.id,
    authorId: item.author_id,
    authorName: item.author_name,
    authorRole: isTeacher ? 'Enseignant' : 'Élève',
    roleBadge: `${isTeacher ? 'Enseignant' : 'Élève'} · ${rel}`,
    avatarInitials: getInitials(item.author_name),
    timestamp: rel,
    content: item.contenu || (item.audio_url ? 'Note vocale partagée :' : ''),
    hasAudio: Boolean(item.audio_url || item.audio_duration),
    audioUrl: item.audio_url ?? null,
    audioDuration: formatAudioSeconds(item.audio_duration) || '0:30',
  };
}

export function CourseComments({
  coursId,
  chapterTitle = "L'argumentation",
  subjectName = 'Français',
  className = '',
  onCountChange,
}: CourseCommentsProps) {
  const { profile } = useCurrentProfile();
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);

  const isRealCourse = Boolean(coursId && UUID_REGEX.test(coursId));

  useEffect(() => {
    if (!isRealCourse || !coursId) {
      setComments([]);
      return;
    }

    let active = true;
    setIsLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/cours/${coursId}/commentaires`, {
          credentials: 'include',
        });
        if (!res.ok) return;
        const data = await res.json();
        const rows: CoursCommentaireApiItem[] = data.commentaires ?? [];
        if (!active) return;
        setComments(rows.map(mapApiComment));
        onCountChange?.(rows.length);
      } catch {
        // ignore network error
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    const handleDeleteComment = async (commentId: string) => {
    if (!isRealCourse || !coursId || deletingId) return;
    setDeletingId(commentId);
    try {
      const res = await fetch(`/api/cours/${coursId}/commentaires/${commentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Impossible de supprimer ce commentaire.');
        return;
      }
      const next = comments.filter((c) => c.id !== commentId);
      setComments(next);
      onCountChange?.(next.length);
      setConfirmDeleteId(null);
      showToast('Commentaire supprimé.');
    } catch {
      showToast('Erreur réseau lors de la suppression.');
    } finally {
      setDeletingId(null);
    }
  };

  return () => {
      active = false;
    };
  }, [coursId, isRealCourse, onCountChange]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 3500);
  };

  const handleSendComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSubmitting) return;

    if (!isRealCourse || !coursId) {
      showToast('Sélectionnez une vidéo publiée pour poster un commentaire.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/cours/${coursId}/commentaires`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contenu: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Impossible de publier votre commentaire.');
        return;
      }

      const created = mapApiComment(data.commentaire);
      const next = [created, ...comments];
      setComments(next);
      onCountChange?.(next.length);
      setInputText('');
      showToast('Votre commentaire a été publié avec succès !');
    } catch {
      showToast('Erreur réseau lors de la publication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendAudio = async (
    duration: string,
    audioUrl?: string,
    durationSeconds?: number
  ) => {
    setIsRecording(false);
    if (!isRealCourse || !coursId) {
      showToast('Sélectionnez une vidéo publiée pour envoyer une note vocale.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/cours/${coursId}/commentaires`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contenu: 'Question vocale envoyée aux enseignants :',
          audio_url: audioUrl ?? null,
          audio_duration: durationSeconds ?? parseDurationToSeconds(duration),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Impossible d'envoyer la note vocale.");
        return;
      }
      const created = mapApiComment(data.commentaire);
      const next = [created, ...comments];
      setComments(next);
      onCountChange?.(next.length);
      showToast('Votre note vocale a été enregistrée et envoyée !');
    } catch {
      showToast('Erreur réseau lors de l’envoi de la note vocale.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!isRealCourse || !coursId || deletingId) return;
    setDeletingId(commentId);
    try {
      const res = await fetch(`/api/cours/${coursId}/commentaires/${commentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Impossible de supprimer ce commentaire.');
        return;
      }
      const next = comments.filter((c) => c.id !== commentId);
      setComments(next);
      onCountChange?.(next.length);
      setConfirmDeleteId(null);
      showToast('Commentaire supprimé.');
    } catch {
      showToast('Erreur réseau lors de la suppression.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={`flex flex-col gap-5 ${className}`}>
      {/* Toast Confirmation */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toastMessage}</p>
        </div>
      )}

      {/* 1. Header: Commentaires du cours */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          Commentaires du cours
        </h2>
        <p className="text-xs sm:text-sm text-stone-500 font-normal mt-0.5">
          {chapterTitle} · {subjectName}
        </p>
      </div>

      {/* 2. Form Box: Ajouter un commentaire */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-xs">
        <label
          htmlFor="comment-input"
          className="block text-xs sm:text-sm font-bold text-stone-800 mb-2.5"
        >
          Ajouter un commentaire
        </label>

        {isRecording ? (
          <AudioRecorder
            onSendAudio={handleSendAudio}
            onCancel={() => setIsRecording(false)}
          />
        ) : (
          <form onSubmit={handleSendComment} className="flex flex-col gap-3.5">
            <input
              id="comment-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isSubmitting || !isRealCourse}
              placeholder={
                isRealCourse
                  ? profile?.role === 'enseignant' || profile?.role === 'admin'
                    ? 'Réponds aux questions des élèves sur ce cours...'
                    : 'Écris ta question ici...'
                  : 'Aucun cours publié pour commenter pour le moment.'
              }
              className="w-full px-4 py-3 rounded-2xl bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] text-xs sm:text-sm transition-all disabled:opacity-60"
            />

            <div className="flex items-center gap-2.5">
              {/* Primary Envoyer Button */}
              <button
                type="submit"
                disabled={!inputText.trim() || isSubmitting || !isRealCourse}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white shadow-xs transition-all ${
                  inputText.trim() && !isSubmitting && isRealCourse
                    ? 'bg-[#E75A24] hover:bg-[#D04D1B] hover:shadow-md cursor-pointer'
                    : 'bg-[#E75A24]/60 cursor-not-allowed'
                }`}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Envoyer</span>
              </button>

              {/* Secondary Ajouter un vocal Button */}
              <button
                type="button"
                disabled={isSubmitting || !isRealCourse}
                onClick={() => setIsRecording(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-xs sm:text-sm transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Mic className="w-4 h-4 text-stone-600" />
                <span>Ajouter un vocal</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 3. List of Comments */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-8 border border-stone-200/80 text-center text-stone-500 text-sm flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
          <span>Chargement des commentaires...</span>
        </div>
      ) : comments.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-stone-200/80 text-center flex flex-col items-center gap-2 text-stone-500">
          <MessageSquare className="w-8 h-8 text-stone-300" />
          <p className="text-sm font-medium text-stone-700">
            Aucun commentaire pour le moment.
          </p>
          <p className="text-xs text-stone-500">
            Pose ta première question écrite ou vocale pour lancer l’échange avec ton enseignant.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {comments.map((comment) => {
            const canDelete = Boolean(
              profile &&
                (profile.role === 'admin' ||
                  profile.role === 'enseignant' ||
                  (comment.authorId && comment.authorId === profile.id))
            );
            return (
            <div
              key={comment.id}
              className="bg-white rounded-2xl sm:rounded-3xl p-5 border border-stone-200/80 shadow-xs flex flex-col gap-2.5 transition-all hover:border-stone-300 group"
            >
              {/* Author Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm shrink-0 ${
                      comment.authorRole === 'Enseignant'
                        ? 'bg-[#0F3833] text-white'
                        : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {comment.avatarInitials}
                  </div>

                  <div className="flex flex-col leading-snug min-w-0">
                    <h4 className="font-bold text-sm sm:text-base text-stone-900 truncate">
                      {comment.authorName}
                    </h4>
                    <span className="text-xs text-stone-400 font-normal">
                      {comment.roleBadge || `${comment.authorRole} · ${comment.timestamp}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {profile?.role === 'enseignant' &&
                    comment.authorRole === 'Élève' &&
                    comment.authorId && (
                      <Link
                        href={`/enseignant/messages?eleveId=${encodeURIComponent(comment.authorId)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] border border-stone-200 text-[11px] font-semibold transition-colors"
                        title={`Envoyer un message privé à ${comment.authorName}`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Message</span>
                      </Link>
                    )}

                  {profile && comment.authorId !== profile.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          targetType: 'commentaire',
                          targetId: comment.id,
                          extrait: comment.content || 'Note vocale',
                          label: 'ce commentaire',
                        })
                      }
                      aria-label="Signaler ce commentaire"
                      title="Signaler ce commentaire"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all shrink-0 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {canDelete && (
                    confirmDeleteId === comment.id ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={deletingId === comment.id}
                          onClick={() => handleDeleteComment(comment.id)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === comment.id ? '...' : 'Supprimer'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === comment.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(comment.id)}
                        aria-label="Supprimer ce commentaire"
                        title="Supprimer ce commentaire"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Comment Body */}
              {comment.content && (
                <p className="text-xs sm:text-sm text-stone-800 leading-relaxed pl-1 sm:pl-13">
                  {comment.content}
                </p>
              )}

              {/* Audio Waveform Player if comment has voice note */}
              {comment.hasAudio && (
                <div className="pl-1 sm:pl-13 pt-1">
                  <AudioPlayer
                    src={comment.audioUrl}
                    duration={comment.audioDuration || '0:30'}
                  />
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSuccess={(msg) => showToast(msg)}
      />
    </div>
  );
}

export default CourseComments;
