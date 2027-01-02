'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  X,
  Send,
  MessageSquare,
  CheckCircle2,
  Mic,
  UserCheck,
  Award,
  Trash2,
  Loader2,
  ExternalLink,
  Mail,
  Flag,
} from 'lucide-react';
import type { ForumTopic } from '@/types/communication';
import AudioPlayer from '../media/AudioPlayer';
import AudioRecorder from '../media/AudioRecorder';
import FormulaButton from '../sciences/FormulaButton';
import ScientificText from '../sciences/ScientificText';
import ReportModal, { type ReportTarget } from './ReportModal';
import { getMatiereTagClasses } from '@/lib/utils/formatters';

export interface ForumReplyPayload {
  content: string;
  hasAudio?: boolean;
  audioUrl?: string | null;
  audioDuration?: string;
  audioDurationSeconds?: number | null;
}

interface TopicDetailModalProps {
  topic: ForumTopic | null;
  onClose: () => void;
  onAddReply: (topicId: string, reply: ForumReplyPayload) => Promise<void> | void;
  onToggleSolved: (topicId: string) => Promise<void> | void;
  onDeleteTopic?: (topicId: string) => Promise<void> | void;
  onDeleteReply?: (topicId: string, replyId: string) => Promise<void> | void;
  onMessageAuthor?: (topic: ForumTopic) => Promise<void> | void;
  currentUserId?: string;
  isAdmin?: boolean;
  canResolve?: boolean;
}

export function TopicDetailModal({
  topic,
  onClose,
  onAddReply,
  onToggleSolved,
  onDeleteTopic,
  onDeleteReply,
  onMessageAuthor,
  currentUserId,
  isAdmin = false,
  canResolve = true,
}: TopicDetailModalProps) {
  const [replyText, setReplyText] = useState('');
  const [isRecordingReply, setIsRecordingReply] = useState(false);
  const [replyAudio, setReplyAudio] = useState<{
    url: string;
    formattedDuration: string;
    durationSeconds: number;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [confirmDeleteTopic, setConfirmDeleteTopic] = useState(false);
  const [deletingTopic, setDeletingTopic] = useState(false);
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);
  const [deletingReplyId, setDeletingReplyId] = useState<string | null>(null);
  const [messagingAuthor, setMessagingAuthor] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  if (!topic) return null;

  const canMessageAuthor = Boolean(
    onMessageAuthor &&
      topic.authorId &&
      topic.authorRole === 'Élève' &&
      topic.authorId !== currentUserId
  );

  const handleMessageAuthor = async () => {
    if (!onMessageAuthor || messagingAuthor) return;
    setMessagingAuthor(true);
    try {
      await onMessageAuthor(topic);
    } finally {
      setMessagingAuthor(false);
    }
  };

  const canDeleteCurrentTopic = Boolean(
    onDeleteTopic &&
      (isAdmin || (currentUserId && topic.authorId === currentUserId))
  );

  const handleConfirmDeleteTopic = async () => {
    if (!onDeleteTopic || deletingTopic) return;
    setDeletingTopic(true);
    try {
      await onDeleteTopic(topic.id);
      setConfirmDeleteTopic(false);
    } finally {
      setDeletingTopic(false);
    }
  };

  const handleConfirmDeleteReply = async (replyId: string) => {
    if (!onDeleteReply || deletingReplyId) return;
    setDeletingReplyId(replyId);
    try {
      await onDeleteReply(topic.id, replyId);
      setConfirmDeleteReplyId(null);
    } finally {
      setDeletingReplyId(null);
    }
  };

  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!replyText.trim() && !replyAudio) || isSending) return;

    setIsSending(true);
    try {
      await onAddReply(topic.id, {
        content: replyText.trim(),
        hasAudio: Boolean(replyAudio),
        audioUrl: replyAudio?.url ?? null,
        audioDuration: replyAudio?.formattedDuration,
        audioDurationSeconds: replyAudio?.durationSeconds ?? null,
      });

      setReplyText('');
      setReplyAudio(null);
      setIsRecordingReply(false);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200/80 bg-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${getMatiereTagClasses(
                topic.tag
              )} shrink-0`}
            >
              {topic.tag}
            </span>
            <span className="text-xs text-stone-500 truncate">
              {topic.chapter || 'Discussion générale'} · {topic.time}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/forum/${topic.id}`}
              className="p-1.5 text-stone-400 hover:text-[#0F3833] hover:bg-stone-200/60 rounded-xl transition-colors"
              title="Ouvrir en pleine page"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>

            {canResolve && (
              <button
                type="button"
                onClick={() => onToggleSolved(topic.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  topic.isSolved
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    topic.isSolved ? 'text-emerald-600' : 'text-stone-400'
                  }`}
                />
                <span className="hidden sm:inline">
                  {topic.isSolved ? 'Résolue' : 'Marquer comme résolue'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-xl transition-colors"
              title="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col gap-6">
          {/* Main Question Card */}
          <div className="bg-[#FAF7F2] rounded-2xl p-5 border border-stone-200/80 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#E75A24] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  {topic.avatarInitials || topic.author.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-stone-900">{topic.author}</h4>
                  <p className="text-[11px] text-stone-500">
                    {topic.authorRole} · {topic.time}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canMessageAuthor && (
                  <button
                    type="button"
                    disabled={messagingAuthor}
                    onClick={handleMessageAuthor}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                    title={`Envoyer un message privé à ${topic.author}`}
                  >
                    {messagingAuthor ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    <span>Envoyer un message</span>
                  </button>
                )}

                {currentUserId && topic.authorId !== currentUserId && (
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
                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                )}

                {canDeleteCurrentTopic && (
                  confirmDeleteTopic ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={deletingTopic}
                        onClick={handleConfirmDeleteTopic}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {deletingTopic ? '...' : 'Supprimer'}
                      </button>
                      <button
                        type="button"
                        disabled={deletingTopic}
                        onClick={() => setConfirmDeleteTopic(false)}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-stone-600 border border-stone-200 text-[11px] font-semibold transition-colors cursor-pointer"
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
                      className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )
                )}
              </div>
            </div>

            <h1 className="text-base sm:text-lg font-extrabold text-stone-900 leading-snug">
              {topic.title}
            </h1>

            {topic.content && (
              <ScientificText
                text={topic.content}
                as="div"
                className="text-sm text-stone-700 leading-relaxed whitespace-pre-wrap"
              />
            )}

            {/* Audio player if question has audio */}
            {(topic.hasAudio || topic.audioUrl) && (
              <div className="mt-2 pt-3 border-t border-stone-200/60">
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

          {/* Replies Section */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base text-stone-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#E75A24]" />
                <span>Réponses ({topic.replies?.length || 0})</span>
              </h3>
            </div>

            {!topic.replies || topic.replies.length === 0 ? (
              <div className="bg-stone-50 rounded-2xl p-6 text-center border border-dashed border-stone-200 text-stone-500 text-xs sm:text-sm">
                Aucune réponse pour le moment. Sois le premier à répondre ou attends le retour d&apos;un enseignant !
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {topic.replies.map((reply) => {
                  const isTeacher = reply.authorRole === 'Enseignant';
                  const canDeleteReply = Boolean(
                    onDeleteReply &&
                      (isAdmin || (currentUserId && reply.authorId === currentUserId))
                  );
                  return (
                    <div
                      key={reply.id}
                      className={`rounded-2xl p-4 sm:p-5 border transition-all group ${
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
                            <span className="text-[11px] text-stone-400">
                              {reply.time}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {currentUserId && reply.authorId !== currentUserId && (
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
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canDeleteReply && (
                            confirmDeleteReplyId === reply.id ? (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={deletingReplyId === reply.id}
                                  onClick={() => handleConfirmDeleteReply(reply.id)}
                                  className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {deletingReplyId === reply.id ? '...' : 'Supprimer'}
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingReplyId === reply.id}
                                  onClick={() => setConfirmDeleteReplyId(null)}
                                  className="px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-600 text-[10px] font-semibold transition-colors cursor-pointer"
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
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {reply.content && (
                        <ScientificText
                          text={reply.content}
                          as="div"
                          className="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-wrap pl-1"
                        />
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
                })}
              </div>
            )}
          </div>
        </div>

        {/* Reply input footer */}
        <div className="p-4 border-t border-stone-200/80 bg-[#FAF7F2] flex flex-col gap-2.5 shrink-0">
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
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <AudioPlayer
                  src={replyAudio.url}
                  duration={replyAudio.formattedDuration}
                  className="flex-1"
                />
              </div>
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
              className="p-2.5 rounded-xl text-stone-500 hover:text-[#E75A24] hover:bg-[#FCEEE7] bg-white border border-stone-200/80 transition-colors shrink-0 disabled:opacity-40 cursor-pointer"
              title="Répondre par message vocal"
            >
              <Mic className="w-5 h-5" />
            </button>

            <FormulaButton
              label="fx"
              size="sm"
              onInsert={(latex) =>
                setReplyText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${latex}`)
              }
            />

            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Écrire une réponse d'aide..."
              className="flex-1 px-4 py-2.5 bg-white border border-stone-200/80 rounded-xl text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#E75A24] focus:ring-2 focus:ring-[#E75A24]/10 transition-all"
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
      </div>
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}

export default TopicDetailModal;
