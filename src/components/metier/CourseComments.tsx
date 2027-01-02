'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Send,
  Mic,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Trash2,
  Mail,
  Flag,
  Clock,
  Play,
  X,
  RefreshCw,
  Reply,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  Pencil,
  Check,
  Sparkles,
} from 'lucide-react';
import AudioPlayer from '../media/AudioPlayer';
import AudioRecorder from '../media/AudioRecorder';
import ScientificText from '../sciences/ScientificText';
import ReportModal, { type ReportTarget } from './ReportModal';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import {
  formatAudioSeconds,
  formatRelativeTime,
  formatVideoTimestamp,
  parseVideoTimestamp,
} from '@/lib/utils/formatters';
import type { CoursCommentaireApiItem } from '@/types/pedagogie';

export interface CommentItem {
  id: string;
  parentId?: string | null;
  authorId?: string;
  authorName: string;
  authorRole: 'Élève' | 'Enseignant';
  roleBadge?: string;
  avatarInitials: string;
  timestamp: string;
  createdAtIso?: string;
  updatedAtIso?: string | null;
  isEdited?: boolean;
  content: string;
  hasAudio?: boolean;
  audioUrl?: string | null;
  audioDuration?: string;
  audioLabel?: string;
  videoTimestampSeconds?: number | null;
  helpfulCount: number;
  isHelpful: boolean;
}

interface PendingAudioAttachment {
  url: string;
  duration: string;
  durationSeconds: number;
}

interface CourseCommentsProps {
  coursId?: string | null;
  apiBasePath?: string;
  chapterTitle?: string;
  subjectName?: string;
  className?: string;
  compact?: boolean;
  onCountChange?: (count: number) => void;
  currentVideoSeconds?: number | null;
  videoDurationSeconds?: number | null;
  onSeekToTimestamp?: (seconds: number) => void;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INLINE_TIMESTAMP_REGEX = /\b(\d{1,2}:\d{2}(?::\d{2})?)\b/g;
const PAGE_SIZE = 8;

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

function computeIsEdited(createdAt?: string | null, updatedAt?: string | null): boolean {
  if (!createdAt || !updatedAt) return false;
  const c = Date.parse(createdAt);
  const u = Date.parse(updatedAt);
  if (!Number.isFinite(c) || !Number.isFinite(u)) return false;
  return u - c > 5000;
}

function renderContentWithTimestamps(
  content: string,
  onSeekToTimestamp?: (seconds: number) => void,
  videoDurationSeconds?: number | null
): React.ReactNode {
  if (!onSeekToTimestamp) return <ScientificText text={content} />;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_TIMESTAMP_REGEX.lastIndex = 0;

  while ((match = INLINE_TIMESTAMP_REGEX.exec(content)) !== null) {
    const raw = match[1];
    const parsed = parseVideoTimestamp(raw);
    const withinDuration =
      parsed !== null &&
      (!videoDurationSeconds || videoDurationSeconds <= 0 || parsed <= videoDurationSeconds);

    if (match.index > lastIndex) {
      parts.push(
        <ScientificText key={`txt-${lastIndex}`} text={content.slice(lastIndex, match.index)} />
      );
    }

    if (parsed !== null && withinDuration) {
      parts.push(
        <button
          key={`${match.index}-${raw}`}
          type="button"
          onClick={() => onSeekToTimestamp(parsed)}
          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 mx-0.5 rounded-md bg-[#FBECE2] hover:bg-[#E75A24] text-[#C85A2B] hover:text-white font-bold text-[11px] sm:text-xs tabular-nums transition-colors cursor-pointer align-baseline"
          title={`Aller à ${formatVideoTimestamp(parsed) ?? raw} dans la vidéo`}
        >
          <Play className="w-2.5 h-2.5 fill-current" />
          <span>{raw}</span>
        </button>
      );
    } else {
      parts.push(raw);
    }

    lastIndex = match.index + raw.length;
  }

  if (lastIndex === 0) return <ScientificText text={content} />;
  if (lastIndex < content.length) {
    parts.push(<ScientificText key={`txt-end-${lastIndex}`} text={content.slice(lastIndex)} />);
  }
  return parts;
}

function mapApiComment(item: CoursCommentaireApiItem): CommentItem {
  const isTeacher = item.author_role === 'enseignant' || item.author_role === 'admin';
  const rel = formatRelativeTime(item.created_at) || 'À l’instant';
  return {
    id: item.id,
    parentId: item.parent_id ?? null,
    authorId: item.author_id,
    authorName: item.author_name,
    authorRole: isTeacher ? 'Enseignant' : 'Élève',
    roleBadge: `${isTeacher ? 'Enseignant' : 'Élève'} · ${rel}`,
    avatarInitials: getInitials(item.author_name),
    timestamp: rel,
    createdAtIso: item.created_at,
    updatedAtIso: item.updated_at ?? null,
    isEdited: computeIsEdited(item.created_at, item.updated_at),
    content: item.contenu ?? '',
    hasAudio: Boolean(item.audio_url || item.audio_duration),
    audioUrl: item.audio_url ?? null,
    audioDuration: formatAudioSeconds(item.audio_duration) || '0:30',
    videoTimestampSeconds:
      typeof item.video_timestamp_seconds === 'number' ? item.video_timestamp_seconds : null,
    helpfulCount: typeof item.helpful_count === 'number' ? item.helpful_count : 0,
    isHelpful: Boolean(item.is_helpful),
  };
}

interface AutoResizeTextareaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  onSubmitShortcut?: () => void;
  minRows?: number;
  maxHeightPx?: number;
}

function AutoResizeTextarea({
  value,
  onChange,
  onSubmitShortcut,
  minRows = 2,
  maxHeightPx = 180,
  className = '',
  ...rest
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxHeightPx)}px`;
  }, [value, maxHeightPx]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && onSubmitShortcut) {
          e.preventDefault();
          onSubmitShortcut();
        }
      }}
      className={`resize-none overflow-y-auto ${className}`}
      {...rest}
    />
  );
}

export function CourseComments({
  coursId,
  apiBasePath,
  chapterTitle = "L'argumentation",
  subjectName = 'Français',
  className = '',
  compact = false,
  onCountChange,
  currentVideoSeconds,
  videoDurationSeconds,
  onSeekToTimestamp,
}: CourseCommentsProps) {
  const resolvedApiBase = apiBasePath ?? (coursId ? `/api/cours/${coursId}/commentaires` : '');
  const { profile } = useCurrentProfile();
  const [inputText, setInputText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [pendingAudio, setPendingAudio] = useState<PendingAudioAttachment | null>(null);
  const [attachedTimestamp, setAttachedTimestamp] = useState<number | null>(null);

  const [sortBy, setSortBy] = useState<'recent' | 'helpful' | 'timeline'>('recent');
  const [filterBy, setFilterBy] = useState<'all' | 'teacher' | 'timestamped'>('all');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isRecordingReply, setIsRecordingReply] = useState(false);
  const [pendingReplyAudio, setPendingReplyAudio] = useState<PendingAudioAttachment | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [togglingHelpfulId, setTogglingHelpfulId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const onCountChangeRef = useRef(onCountChange);
  onCountChangeRef.current = onCountChange;

  const isRealCourse = Boolean(coursId && UUID_REGEX.test(coursId));
  const hasVideoContext =
    typeof currentVideoSeconds === 'number' && Number.isFinite(currentVideoSeconds);
  const safeCurrentVideoSeconds = hasVideoContext
    ? Math.max(0, Math.floor(currentVideoSeconds))
    : 0;
  const formattedCurrentVideoTime = formatVideoTimestamp(safeCurrentVideoSeconds) ?? '00:00';

  const hasTimestampedComments = useMemo(
    () => comments.some((c) => typeof c.videoTimestampSeconds === 'number'),
    [comments]
  );

  const { filteredRoots, repliesByParentId, teacherThreadsCount } = useMemo(() => {
    const idSet = new Set(comments.map((c) => c.id));
    const roots: CommentItem[] = [];
    const repliesMap = new Map<string, CommentItem[]>();

    for (const c of comments) {
      if (c.parentId && idSet.has(c.parentId)) {
        const list = repliesMap.get(c.parentId) ?? [];
        list.push(c);
        repliesMap.set(c.parentId, list);
      } else {
        roots.push(c);
      }
    }

    for (const [parentId, list] of repliesMap.entries()) {
      list.sort((a, b) => {
        const ta = a.createdAtIso ? Date.parse(a.createdAtIso) : 0;
        const tb = b.createdAtIso ? Date.parse(b.createdAtIso) : 0;
        return ta - tb;
      });
      repliesMap.set(parentId, list);
    }

    const hasTeacher = (root: CommentItem) =>
      root.authorRole === 'Enseignant' ||
      (repliesMap.get(root.id) ?? []).some((r) => r.authorRole === 'Enseignant');

    const teacherCount = roots.filter(hasTeacher).length;

    let filtered = roots;
    if (filterBy === 'teacher') {
      filtered = roots.filter(hasTeacher);
    } else if (filterBy === 'timestamped') {
      filtered = roots.filter((r) => typeof r.videoTimestampSeconds === 'number');
    }

    const sorted = [...filtered];
    if (sortBy === 'timeline') {
      sorted.sort((a, b) => {
        const aHas = typeof a.videoTimestampSeconds === 'number';
        const bHas = typeof b.videoTimestampSeconds === 'number';
        if (aHas && bHas) {
          return (a.videoTimestampSeconds as number) - (b.videoTimestampSeconds as number);
        }
        if (aHas) return -1;
        if (bHas) return 1;
        return 0;
      });
    } else if (sortBy === 'helpful') {
      sorted.sort((a, b) => {
        if (b.helpfulCount !== a.helpfulCount) {
          return b.helpfulCount - a.helpfulCount;
        }
        const ta = a.createdAtIso ? Date.parse(a.createdAtIso) : 0;
        const tb = b.createdAtIso ? Date.parse(b.createdAtIso) : 0;
        return tb - ta;
      });
    }

    return {
      filteredRoots: sorted,
      repliesByParentId: repliesMap,
      teacherThreadsCount: teacherCount,
    };
  }, [comments, sortBy, filterBy]);

  const paginatedRoots = useMemo(
    () => filteredRoots.slice(0, visibleCount),
    [filteredRoots, visibleCount]
  );
  const remainingRootsCount = Math.max(0, filteredRoots.length - paginatedRoots.length);

  useEffect(() => {
    setAttachedTimestamp(null);
    setPendingAudio(null);
    setSortBy('recent');
    setFilterBy('all');
    setVisibleCount(PAGE_SIZE);
    setReplyingToId(null);
    setReplyText('');
    setPendingReplyAudio(null);
    setIsRecordingReply(false);
    setEditingId(null);
    setEditText('');
    setExpandedThreads({});
  }, [coursId]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filterBy, sortBy]);

  useEffect(() => {
    if (!isRealCourse || !coursId) {
      setComments([]);
      setLoadError(null);
      return;
    }

    let active = true;
    setIsLoading(true);
    setLoadError(null);
    (async () => {
      try {
        const res = await fetch(resolvedApiBase, {
          credentials: 'include',
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setLoadError(data.error || 'Impossible de charger les commentaires.');
          return;
        }
        const rows: CoursCommentaireApiItem[] = data.commentaires ?? [];
        setComments(rows.map(mapApiComment));
        onCountChangeRef.current?.(rows.length);
      } catch {
        if (active) {
          setLoadError('Erreur réseau lors du chargement des commentaires.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [coursId, resolvedApiBase, isRealCourse, reloadTick]);

  // Flux SSE temps réel : met à jour la liste instantanément chez tous les utilisateurs sur la vidéo
  useEffect(() => {
    if (!isRealCourse || !coursId || !resolvedApiBase) return;
    const scope = resolvedApiBase.startsWith('/api/religion/') ? 'religion' : 'cours';
    let active = true;

    const eventSource = new EventSource(
      `/api/commentaires/stream?scope=${scope}&id=${encodeURIComponent(coursId)}`,
      { withCredentials: true }
    );

    const handleCommentChange = async () => {
      try {
        const res = await fetch(resolvedApiBase, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        const rows: CoursCommentaireApiItem[] = data.commentaires ?? [];
        setComments(rows.map(mapApiComment));
        onCountChangeRef.current?.(rows.length);
      } catch {
        // Silencieux en cas d'erreur réseau ponctuelle
      }
    };

    eventSource.addEventListener('comment_change', handleCommentChange);

    return () => {
      active = false;
      eventSource.removeEventListener('comment_change', handleCommentChange);
      eventSource.close();
    };
  }, [coursId, resolvedApiBase, isRealCourse]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((c) => (c === msg ? null : c));
    }, 3500);
  };

  const handleAttachMainAudio = (
    duration: string,
    audioUrl?: string,
    durationSeconds?: number
  ) => {
    setIsRecording(false);
    if (!audioUrl) {
      showToast("L'enregistrement vocal n'a pas pu être téléversé. Réessayez.");
      return;
    }
    setPendingAudio({
      url: audioUrl,
      duration,
      durationSeconds: durationSeconds ?? parseDurationToSeconds(duration),
    });
    showToast('Note vocale jointe. Tu peux ajouter un texte ou envoyer directement.');
  };

  const handleAttachReplyAudio = (
    duration: string,
    audioUrl?: string,
    durationSeconds?: number
  ) => {
    setIsRecordingReply(false);
    if (!audioUrl) {
      showToast("L'enregistrement vocal n'a pas pu être téléversé. Réessayez.");
      return;
    }
    setPendingReplyAudio({
      url: audioUrl,
      duration,
      durationSeconds: durationSeconds ?? parseDurationToSeconds(duration),
    });
  };

  const handleSendComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputText.trim();
    if ((!trimmed && !pendingAudio) || isSubmitting) return;

    if (!isRealCourse || !coursId) {
      showToast('Sélectionnez une vidéo publiée pour poster un commentaire.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(resolvedApiBase, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contenu: trimmed || null,
          audio_url: pendingAudio?.url ?? null,
          audio_duration: pendingAudio?.durationSeconds ?? null,
          video_timestamp_seconds: attachedTimestamp,
        }),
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
      setPendingAudio(null);
      setAttachedTimestamp(null);
      showToast('Votre commentaire a été publié avec succès !');
    } catch {
      showToast('Erreur réseau lors de la publication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenReply = (rootCommentId: string, mentionAuthorName?: string) => {
    if (replyingToId === rootCommentId && !mentionAuthorName) {
      setReplyingToId(null);
      setReplyText('');
      setPendingReplyAudio(null);
      setIsRecordingReply(false);
      return;
    }
    setReplyingToId(rootCommentId);
    setIsRecordingReply(false);
    setPendingReplyAudio(null);
    setExpandedThreads((prev) => ({ ...prev, [rootCommentId]: true }));
    if (mentionAuthorName) {
      const firstName = mentionAuthorName.trim().split(/\s+/)[0];
      if (firstName) {
        const prefix = `@${firstName} `;
        setReplyText((prev) => (prev.startsWith(prefix) ? prev : `${prefix}${prev.trimStart()}`));
      }
    } else if (replyingToId !== rootCommentId) {
      setReplyText('');
    }
  };

  const handleSendReply = async (parentId: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = replyText.trim();
    if ((!trimmed && !pendingReplyAudio) || isSubmittingReply) return;
    if (!isRealCourse || !coursId) return;

    setIsSubmittingReply(true);
    try {
      const res = await fetch(resolvedApiBase, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parent_id: parentId,
          contenu: trimmed || null,
          audio_url: pendingReplyAudio?.url ?? null,
          audio_duration: pendingReplyAudio?.durationSeconds ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Impossible de publier votre réponse.');
        return;
      }

      const created = mapApiComment(data.commentaire);
      const next = [created, ...comments];
      setComments(next);
      onCountChange?.(next.length);
      setReplyText('');
      setPendingReplyAudio(null);
      setReplyingToId(null);
      setExpandedThreads((prev) => ({ ...prev, [parentId]: true }));
      showToast('Votre réponse a été publiée !');
    } catch {
      showToast('Erreur réseau lors de la publication de la réponse.');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleStartEdit = (comment: CommentItem) => {
    setEditingId(comment.id);
    setEditText(comment.content);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (comment: CommentItem) => {
    if (!isRealCourse || !coursId || isSavingEdit) return;
    const trimmed = editText.trim();
    if (!trimmed && !comment.hasAudio) {
      showToast('Le commentaire ne peut pas être vide.');
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch(`${resolvedApiBase}/${comment.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contenu: trimmed || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Impossible de modifier ce commentaire.');
        return;
      }

      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? {
                ...c,
                content: data.commentaire?.contenu ?? trimmed,
                updatedAtIso: data.commentaire?.updated_at ?? new Date().toISOString(),
                isEdited: true,
              }
            : c
        )
      );
      setEditingId(null);
      setEditText('');
      showToast('Commentaire modifié.');
    } catch {
      showToast('Erreur réseau lors de la modification.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleToggleHelpful = async (comment: CommentItem) => {
    if (!isRealCourse || !coursId || togglingHelpfulId === comment.id) return;
    setTogglingHelpfulId(comment.id);

    const prevHelpful = comment.isHelpful;
    const prevCount = comment.helpfulCount;
    const optimisticHelpful = !prevHelpful;
    const optimisticCount = Math.max(0, prevCount + (optimisticHelpful ? 1 : -1));

    setComments((prev) =>
      prev.map((c) =>
        c.id === comment.id
          ? { ...c, isHelpful: optimisticHelpful, helpfulCount: optimisticCount }
          : c
      )
    );

    try {
      const res = await fetch(`${resolvedApiBase}/${comment.id}/utile`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error('Failed');
      }
      const data = await res.json();
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? {
                ...c,
                isHelpful: Boolean(data.is_helpful),
                helpfulCount:
                  typeof data.helpful_count === 'number' ? data.helpful_count : optimisticCount,
              }
            : c
        )
      );
    } catch {
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id ? { ...c, isHelpful: prevHelpful, helpfulCount: prevCount } : c
        )
      );
      showToast('Impossible de mettre à jour votre vote.');
    } finally {
      setTogglingHelpfulId(null);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!isRealCourse || !coursId || deletingId) return;
    setDeletingId(commentId);
    try {
      const res = await fetch(`${resolvedApiBase}/${commentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || 'Impossible de supprimer ce commentaire.');
        return;
      }
      const next = comments.filter((c) => c.id !== commentId && c.parentId !== commentId);
      setComments(next);
      onCountChange?.(next.length);
      setConfirmDeleteId(null);
      if (replyingToId === commentId) {
        setReplyingToId(null);
        setReplyText('');
        setPendingReplyAudio(null);
        setIsRecordingReply(false);
      }
      if (editingId === commentId) {
        setEditingId(null);
        setEditText('');
      }
      showToast('Commentaire supprimé.');
    } catch {
      showToast('Erreur réseau lors de la suppression.');
    } finally {
      setDeletingId(null);
    }
  };

  const canSubmitMain = Boolean((inputText.trim() || pendingAudio) && !isSubmitting && isRealCourse);
  const canSubmitReply = Boolean((replyText.trim() || pendingReplyAudio) && !isSubmittingReply);

  return (
    <div className={`flex flex-col select-text ${compact ? 'gap-4' : 'gap-5'} ${className}`}>
      {/* Toast Confirmation */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toastMessage}</p>
        </div>
      )}

      {/* 1. Header: Commentaires du cours */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              className={`font-extrabold text-stone-900 tracking-tight ${
                compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              Commentaires du cours
              {comments.length > 0 && (
                <span className="ml-2 text-xs sm:text-sm font-bold text-stone-400 align-middle">
                  ({comments.length})
                </span>
              )}
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 font-normal mt-0.5">
              {chapterTitle} · {subjectName}
            </p>
          </div>
        </div>

        {/* Filters & Sorting Bar */}
        {comments.length > 0 && (
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterBy('all')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  filterBy === 'all'
                    ? 'bg-[#0F3833] text-white shadow-2xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200/80'
                }`}
              >
                Tous
              </button>
              {teacherThreadsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterBy('teacher')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    filterBy === 'teacher'
                      ? 'bg-[#0F3833] text-white shadow-2xs'
                      : 'bg-[#EBF4EE] text-[#236B48] hover:bg-[#dceee2]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Réponses enseignants ({teacherThreadsCount})</span>
                </button>
              )}
              {hasTimestampedComments && (
                <button
                  type="button"
                  onClick={() => setFilterBy('timestamped')}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    filterBy === 'timestamped'
                      ? 'bg-[#E75A24] text-white shadow-2xs'
                      : 'bg-[#FBECE2] text-[#C85A2B] hover:bg-[#f7dfd0]'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>Horodatés</span>
                </button>
              )}
            </div>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-stone-100 border border-stone-200/80 text-[11px] sm:text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSortBy('recent')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  sortBy === 'recent'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Récents
              </button>
              <button
                type="button"
                onClick={() => setSortBy('helpful')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  sortBy === 'helpful'
                    ? 'bg-white text-stone-900 shadow-2xs'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Plus utiles
              </button>
              {hasTimestampedComments && (
                <button
                  type="button"
                  onClick={() => setSortBy('timeline')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    sortBy === 'timeline'
                      ? 'bg-white text-[#C85A2B] shadow-2xs'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>Chrono</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Form Box: Ajouter un commentaire */}
      <div
        className={`bg-white rounded-3xl border border-stone-200/80 shadow-xs ${
          compact ? 'p-4' : 'p-5 sm:p-6'
        }`}
      >
        <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
          <label
            htmlFor="comment-input"
            className="block text-xs sm:text-sm font-bold text-stone-800"
          >
            Ajouter un commentaire
          </label>

          {hasVideoContext && attachedTimestamp !== null && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FBECE2] border border-[#F4DACB] text-[#C85A2B] text-xs font-bold">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">
                Moment : {formatVideoTimestamp(attachedTimestamp) ?? '00:00'}
              </span>
              {safeCurrentVideoSeconds !== attachedTimestamp && (
                <button
                  type="button"
                  onClick={() => setAttachedTimestamp(safeCurrentVideoSeconds)}
                  title={`Mettre à jour au temps actuel (${formattedCurrentVideoTime})`}
                  className="p-0.5 rounded-full hover:bg-[#E75A24]/15 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setAttachedTimestamp(null)}
                aria-label="Retirer l'horodatage"
                title="Retirer l'horodatage"
                className="p-0.5 rounded-full hover:bg-[#E75A24]/15 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSendComment} className="flex flex-col gap-3">
          <AutoResizeTextarea
            id="comment-input"
            value={inputText}
            onChange={setInputText}
            onSubmitShortcut={() => void handleSendComment()}
            minRows={compact ? 2 : 2}
            disabled={isSubmitting || !isRealCourse}
            placeholder={
              isRealCourse
                ? profile?.role === 'enseignant' || profile?.role === 'admin'
                  ? 'Réponds aux questions des élèves sur ce cours...'
                  : attachedTimestamp !== null
                    ? `Pose ta question sur le passage à ${formatVideoTimestamp(attachedTimestamp) ?? '00:00'}...`
                    : 'Écris ta question ici... (tu peux aussi joindre une note vocale)'
                : 'Aucun cours publié pour commenter pour le moment.'
            }
            className="w-full px-4 py-3 rounded-2xl bg-stone-50 border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] text-xs sm:text-sm leading-relaxed transition-all disabled:opacity-60"
          />

          {/* Audio Recorder inline */}
          {isRecording && (
            <AudioRecorder
              prefix={coursId ? `commentaires/${coursId}` : 'commentaires'}
              confirmLabel="Joindre le vocal"
              onSendAudio={handleAttachMainAudio}
              onCancel={() => setIsRecording(false)}
            />
          )}

          {/* Attached Audio Preview (texte + vocal ensemble) */}
          {pendingAudio && !isRecording && (
            <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-stone-200/80 flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-stone-500 mb-1">
                  Note vocale jointe ({pendingAudio.duration})
                </p>
                <AudioPlayer src={pendingAudio.url} duration={pendingAudio.duration} />
              </div>
              <button
                type="button"
                onClick={() => setPendingAudio(null)}
                aria-label="Retirer la note vocale"
                title="Retirer la note vocale"
                className="p-1.5 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center flex-wrap gap-2">
              {/* Primary Envoyer Button */}
              <button
                type="submit"
                disabled={!canSubmitMain}
                className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white shadow-xs transition-all ${
                  canSubmitMain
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
              {!isRecording && (
                <button
                  type="button"
                  disabled={isSubmitting || !isRealCourse}
                  onClick={() => setIsRecording(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-xs sm:text-sm transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Mic className="w-4 h-4 text-stone-600" />
                  <span>{pendingAudio ? 'Réenregistrer' : 'Vocal'}</span>
                </button>
              )}

              {/* Timestamp Capture Button (only on video playback) */}
              {hasVideoContext && (
                <button
                  type="button"
                  disabled={isSubmitting || !isRealCourse}
                  onClick={() =>
                    setAttachedTimestamp((prev) =>
                      prev === null ? safeCurrentVideoSeconds : null
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-2.5 rounded-xl border font-medium text-xs sm:text-sm transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed ${
                    attachedTimestamp !== null
                      ? 'border-[#E75A24] bg-[#FBECE2] text-[#C85A2B]'
                      : 'border-stone-200 bg-white hover:bg-[#FAF7F2] hover:border-[#F4DACB] text-stone-700'
                  }`}
                  title="Associer le moment actuel de la vidéo à ton commentaire"
                >
                  <Clock className="w-4 h-4 text-[#E75A24]" />
                  <span className="tabular-nums">
                    {attachedTimestamp !== null
                      ? formatVideoTimestamp(attachedTimestamp) ?? '00:00'
                      : `À ${formattedCurrentVideoTime}`}
                  </span>
                </button>
              )}
            </div>

            {!compact && (
              <span className="hidden sm:inline text-[11px] text-stone-400">
                Ctrl + Entrée pour envoyer
              </span>
            )}
          </div>
        </form>
      </div>

      {/* 3. List of Comments */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-8 border border-stone-200/80 text-center text-stone-500 text-sm flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
          <span>Chargement des commentaires...</span>
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-3xl p-8 border border-amber-200 text-center flex flex-col items-center gap-3 text-stone-600">
          <p className="text-sm font-semibold text-stone-800">{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Réessayer</span>
          </button>
        </div>
      ) : filteredRoots.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-stone-200/80 text-center flex flex-col items-center gap-2 text-stone-500">
          <MessageSquare className="w-8 h-8 text-stone-300" />
          <p className="text-sm font-medium text-stone-700">
            {comments.length === 0
              ? 'Aucun commentaire pour le moment.'
              : 'Aucun commentaire ne correspond à ce filtre.'}
          </p>
          <p className="text-xs text-stone-500">
            {comments.length === 0
              ? 'Pose ta première question écrite ou vocale pour lancer l’échange avec ton enseignant.'
              : 'Essaie de réinitialiser le filtre pour voir toutes les discussions.'}
          </p>
          {comments.length > 0 && filterBy !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterBy('all')}
              className="mt-1 px-3.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-colors cursor-pointer"
            >
              Afficher tous les commentaires
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {paginatedRoots.map((comment) => {
            const isOwn = Boolean(profile && comment.authorId && comment.authorId === profile.id);
            const canDelete = Boolean(
              profile &&
                (profile.role === 'admin' || profile.role === 'enseignant' || isOwn)
            );
            const formattedVideoTs = formatVideoTimestamp(comment.videoTimestampSeconds);
            const replies = repliesByParentId.get(comment.id) ?? [];
            const hasTeacherReply = replies.some((r) => r.authorRole === 'Enseignant');
            const isTeacherComment = comment.authorRole === 'Enseignant';
            const isExpanded = Boolean(expandedThreads[comment.id]) || replies.length <= 2;
            const visibleReplies = isExpanded ? replies : replies.slice(0, 2);
            const hiddenRepliesCount = replies.length - visibleReplies.length;
            const isReplyingHere = replyingToId === comment.id;
            const isEditingHere = editingId === comment.id;

            return (
              <div
                key={comment.id}
                className={`rounded-2xl sm:rounded-3xl border shadow-xs flex flex-col gap-2.5 transition-all group ${
                  compact ? 'p-4' : 'p-5'
                } ${
                  isTeacherComment
                    ? 'bg-[#0F3833]/[0.03] border-[#0F3833]/25 hover:border-[#0F3833]/40'
                    : 'bg-white border-stone-200/80 hover:border-stone-300'
                }`}
              >
                {/* Author Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm shrink-0 ${
                        isTeacherComment
                          ? 'bg-[#0F3833] text-white'
                          : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      {comment.avatarInitials}
                    </div>

                    <div className="flex flex-col leading-snug min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <h4 className="font-bold text-sm sm:text-base text-stone-900 truncate">
                          {comment.authorName}
                        </h4>
                        {isTeacherComment && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F3833] text-white text-[10px] font-bold shrink-0">
                            <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                            <span>Enseignant</span>
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-stone-400 font-normal">
                        {comment.roleBadge || `${comment.authorRole} · ${comment.timestamp}`}
                        {comment.isEdited && (
                          <span className="ml-1.5 italic text-stone-400">(modifié)</span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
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

                    {isOwn && !isEditingHere && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(comment)}
                        aria-label="Modifier ce commentaire"
                        title="Modifier ce commentaire"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-[#0F3833] hover:bg-stone-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all shrink-0 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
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

                {/* Video Timestamp Badge */}
                {formattedVideoTs && typeof comment.videoTimestampSeconds === 'number' && (
                  <div className={compact ? 'pl-0' : 'pl-1 sm:pl-13'}>
                    {onSeekToTimestamp ? (
                      <button
                        type="button"
                        onClick={() => onSeekToTimestamp(comment.videoTimestampSeconds as number)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FBECE2] hover:bg-[#E75A24] text-[#C85A2B] hover:text-white border border-[#F4DACB] hover:border-[#E75A24] text-xs font-bold tabular-nums transition-all cursor-pointer active:scale-95"
                        title={`Reprendre la vidéo à ${formattedVideoTs}`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{formattedVideoTs}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FBECE2] text-[#C85A2B] border border-[#F4DACB] text-xs font-bold tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{formattedVideoTs}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Comment Body or Inline Edit */}
                {isEditingHere ? (
                  <div className={`${compact ? 'pl-0' : 'pl-1 sm:pl-13'} flex flex-col gap-2`}>
                    <AutoResizeTextarea
                      value={editText}
                      onChange={setEditText}
                      onSubmitShortcut={() => void handleSaveEdit(comment)}
                      minRows={2}
                      autoFocus
                      disabled={isSavingEdit}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-300 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] text-xs sm:text-sm leading-relaxed"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSavingEdit || (!editText.trim() && !comment.hasAudio)}
                        onClick={() => void handleSaveEdit(comment)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isSavingEdit ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Enregistrer</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSavingEdit}
                        onClick={() => {
                          setEditingId(null);
                          setEditText('');
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                ) : (
                  comment.content && (
                    <p
                      className={`text-xs sm:text-sm text-stone-800 leading-relaxed whitespace-pre-wrap break-words ${
                        compact ? 'pl-0' : 'pl-1 sm:pl-13'
                      }`}
                    >
                      {renderContentWithTimestamps(
                        comment.content,
                        onSeekToTimestamp,
                        videoDurationSeconds
                      )}
                    </p>
                  )
                )}

                {/* Audio Waveform Player if comment has voice note */}
                {comment.hasAudio && (
                  <div className={`${compact ? 'pl-0' : 'pl-1 sm:pl-13'} pt-1`}>
                    <AudioPlayer
                      src={comment.audioUrl}
                      duration={comment.audioDuration || '0:30'}
                    />
                  </div>
                )}

                {/* Thread Footer Actions */}
                <div
                  className={`flex items-center flex-wrap gap-2 pt-1 ${
                    compact ? 'pl-0' : 'pl-1 sm:pl-13'
                  }`}
                >
                  {isRealCourse && (
                    <button
                      type="button"
                      disabled={togglingHelpfulId === comment.id}
                      onClick={() => void handleToggleHelpful(comment)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                        comment.isHelpful
                          ? 'bg-[#FBECE2] text-[#C85A2B] border border-[#F4DACB]'
                          : 'text-stone-500 hover:text-stone-900 hover:bg-stone-100 border border-transparent'
                      }`}
                      title="Marquer ce commentaire comme utile"
                    >
                      <ThumbsUp
                        className={`w-3.5 h-3.5 ${comment.isHelpful ? 'fill-current' : ''}`}
                      />
                      <span>Utile</span>
                      {comment.helpfulCount > 0 && (
                        <span className="tabular-nums font-bold">{comment.helpfulCount}</span>
                      )}
                    </button>
                  )}

                  {isRealCourse && (
                    <button
                      type="button"
                      onClick={() => handleOpenReply(comment.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isReplyingHere
                          ? 'bg-[#FBECE2] text-[#C85A2B]'
                          : 'text-stone-500 hover:text-stone-900 hover:bg-stone-100'
                      }`}
                    >
                      <Reply className="w-3.5 h-3.5" />
                      <span>{isReplyingHere ? 'Fermer' : 'Répondre'}</span>
                    </button>
                  )}

                  {replies.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-stone-500 font-medium">
                      <span>
                        {replies.length} réponse{replies.length > 1 ? 's' : ''}
                      </span>
                      {hasTeacherReply && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EBF4EE] text-[#236B48] text-[10px] font-bold">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>Réponse enseignant</span>
                        </span>
                      )}
                    </span>
                  )}
                </div>

                {/* Replies Thread */}
                {replies.length > 0 && (
                  <div
                    className={`mt-1 pl-3.5 sm:pl-4 border-l-2 border-stone-200/90 flex flex-col gap-2.5 ${
                      compact ? 'ml-2' : 'ml-3 sm:ml-12'
                    }`}
                  >
                    {visibleReplies.map((reply) => {
                      const isOwnReply = Boolean(
                        profile && reply.authorId && reply.authorId === profile.id
                      );
                      const canDeleteReply = Boolean(
                        profile &&
                          (profile.role === 'admin' ||
                            profile.role === 'enseignant' ||
                            isOwnReply)
                      );
                      const isTeacherReply = reply.authorRole === 'Enseignant';
                      const isEditingReply = editingId === reply.id;

                      return (
                        <div
                          key={reply.id}
                          className={`rounded-2xl p-3.5 border flex flex-col gap-2 transition-colors group/reply ${
                            isTeacherReply
                              ? 'bg-[#0F3833]/[0.05] border-[#0F3833]/25'
                              : 'bg-[#FAF8F4] border-stone-200/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${
                                  isTeacherReply
                                    ? 'bg-[#0F3833] text-white'
                                    : 'bg-stone-200/80 text-stone-700'
                                }`}
                              >
                                {reply.avatarInitials}
                              </div>
                              <div className="flex flex-col leading-tight min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-bold text-xs sm:text-sm text-stone-900 truncate">
                                    {reply.authorName}
                                  </span>
                                  {isTeacherReply && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#0F3833] text-white text-[10px] font-bold shrink-0">
                                      <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                                      <span>Enseignant</span>
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] text-stone-400">
                                  {reply.timestamp}
                                  {reply.isEdited && (
                                    <span className="ml-1 italic">(modifié)</span>
                                  )}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {isOwnReply && !isEditingReply && (
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(reply)}
                                  aria-label="Modifier cette réponse"
                                  title="Modifier cette réponse"
                                  className="p-1 rounded-lg text-stone-400 hover:text-[#0F3833] hover:bg-stone-200/60 sm:opacity-0 sm:group-hover/reply:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              )}

                              {isRealCourse && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenReply(comment.id, reply.authorName)}
                                  className="p-1 rounded-lg text-stone-400 hover:text-[#C85A2B] hover:bg-[#FBECE2]/70 sm:opacity-0 sm:group-hover/reply:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                  title={`Répondre à ${reply.authorName}`}
                                  aria-label={`Répondre à ${reply.authorName}`}
                                >
                                  <Reply className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {profile && reply.authorId !== profile.id && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReportTarget({
                                      targetType: 'commentaire',
                                      targetId: reply.id,
                                      extrait: reply.content || 'Note vocale',
                                      label: 'cette réponse',
                                    })
                                  }
                                  aria-label="Signaler cette réponse"
                                  title="Signaler cette réponse"
                                  className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 sm:opacity-0 sm:group-hover/reply:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                >
                                  <Flag className="w-3 h-3" />
                                </button>
                              )}

                              {canDeleteReply && (
                                confirmDeleteId === reply.id ? (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={deletingId === reply.id}
                                      onClick={() => handleDeleteComment(reply.id)}
                                      className="px-2 py-0.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      {deletingId === reply.id ? '...' : 'Supprimer'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === reply.id}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-0.5 rounded-md bg-stone-200/80 hover:bg-stone-200 text-stone-600 text-[10px] font-semibold transition-colors cursor-pointer"
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(reply.id)}
                                    aria-label="Supprimer cette réponse"
                                    title="Supprimer cette réponse"
                                    className="p-1 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 sm:opacity-0 sm:group-hover/reply:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {isEditingReply ? (
                            <div className="flex flex-col gap-2 pl-0 sm:pl-9">
                              <AutoResizeTextarea
                                value={editText}
                                onChange={setEditText}
                                onSubmitShortcut={() => void handleSaveEdit(reply)}
                                minRows={2}
                                autoFocus
                                disabled={isSavingEdit}
                                className="w-full px-3 py-2 rounded-xl bg-white border border-stone-300 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] text-xs sm:text-sm leading-relaxed"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isSavingEdit || (!editText.trim() && !reply.hasAudio)}
                                  onClick={() => void handleSaveEdit(reply)}
                                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0F3833] hover:bg-[#0B2B27] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  {isSavingEdit ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Check className="w-3 h-3" />
                                  )}
                                  <span>Enregistrer</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isSavingEdit}
                                  onClick={() => {
                                    setEditingId(null);
                                    setEditText('');
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-stone-500 hover:bg-stone-200/60 cursor-pointer"
                                >
                                  Annuler
                                </button>
                              </div>
                            </div>
                          ) : (
                            reply.content && (
                              <p
                                className={`text-xs sm:text-sm text-stone-800 leading-relaxed whitespace-pre-wrap break-words ${
                                  compact ? 'pl-0' : 'pl-0 sm:pl-10'
                                }`}
                              >
                                {renderContentWithTimestamps(
                                  reply.content,
                                  onSeekToTimestamp,
                                  videoDurationSeconds
                                )}
                              </p>
                            )
                          )}

                          {reply.hasAudio && (
                            <div className={`${compact ? 'pl-0' : 'pl-0 sm:pl-10'} pt-0.5`}>
                              <AudioPlayer
                                src={reply.audioUrl}
                                duration={reply.audioDuration || '0:30'}
                              />
                            </div>
                          )}

                          {isRealCourse && (
                            <div className={`${compact ? 'pl-0' : 'pl-0 sm:pl-10'} pt-0.5`}>
                              <button
                                type="button"
                                disabled={togglingHelpfulId === reply.id}
                                onClick={() => void handleToggleHelpful(reply)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer active:scale-95 ${
                                  reply.isHelpful
                                    ? 'bg-[#FBECE2] text-[#C85A2B] border border-[#F4DACB]'
                                    : 'text-stone-500 hover:text-stone-900 hover:bg-stone-200/60 border border-transparent'
                                }`}
                              >
                                <ThumbsUp
                                  className={`w-3 h-3 ${reply.isHelpful ? 'fill-current' : ''}`}
                                />
                                <span>Utile</span>
                                {reply.helpfulCount > 0 && (
                                  <span className="tabular-nums font-bold">
                                    {reply.helpfulCount}
                                  </span>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {replies.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedThreads((prev) => ({
                            ...prev,
                            [comment.id]: !isExpanded,
                          }))
                        }
                        className="inline-flex items-center gap-1 self-start text-xs font-bold text-[#C85A2B] hover:text-[#E75A24] px-2 py-1 rounded-lg hover:bg-[#FBECE2]/60 transition-colors cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3.5 h-3.5" />
                            <span>Masquer les réponses</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3.5 h-3.5" />
                            <span>
                              Voir {hiddenRepliesCount} autre{hiddenRepliesCount > 1 ? 's' : ''}{' '}
                              réponse{hiddenRepliesCount > 1 ? 's' : ''}
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Inline Reply Composer */}
                {isReplyingHere && (
                  <div
                    className={`mt-1 pl-3.5 sm:pl-4 border-l-2 border-[#E75A24]/50 ${
                      compact ? 'ml-2' : 'ml-3 sm:ml-12'
                    }`}
                  >
                    <div className="bg-[#FAF8F4] rounded-2xl p-3.5 border border-stone-200/80">
                      <form
                        onSubmit={(e) => void handleSendReply(comment.id, e)}
                        className="flex flex-col gap-2.5"
                      >
                        <AutoResizeTextarea
                          value={replyText}
                          onChange={setReplyText}
                          onSubmitShortcut={() => void handleSendReply(comment.id)}
                          minRows={2}
                          disabled={isSubmittingReply}
                          autoFocus
                          placeholder={`Répondre à ${comment.authorName}...`}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] text-xs sm:text-sm leading-relaxed transition-all disabled:opacity-60"
                        />

                        {isRecordingReply && (
                          <AudioRecorder
                            prefix={coursId ? `commentaires/${coursId}` : 'commentaires'}
                            confirmLabel="Joindre le vocal"
                            onSendAudio={handleAttachReplyAudio}
                            onCancel={() => setIsRecordingReply(false)}
                          />
                        )}

                        {pendingReplyAudio && !isRecordingReply && (
                          <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <AudioPlayer
                                src={pendingReplyAudio.url}
                                duration={pendingReplyAudio.duration}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => setPendingReplyAudio(null)}
                              aria-label="Retirer la note vocale"
                              className="p-1 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={!canSubmitReply}
                            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-bold text-xs text-white transition-all ${
                              canSubmitReply
                                ? 'bg-[#E75A24] hover:bg-[#D04D1B] cursor-pointer'
                                : 'bg-[#E75A24]/60 cursor-not-allowed'
                            }`}
                          >
                            {isSubmittingReply ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>Répondre</span>
                          </button>

                          {!isRecordingReply && (
                            <button
                              type="button"
                              disabled={isSubmittingReply}
                              onClick={() => setIsRecordingReply(true)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Mic className="w-3.5 h-3.5 text-stone-600" />
                              <span>{pendingReplyAudio ? 'Réenregistrer' : 'Vocal'}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isSubmittingReply}
                            onClick={() => {
                              setReplyingToId(null);
                              setReplyText('');
                              setPendingReplyAudio(null);
                              setIsRecordingReply(false);
                            }}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 transition-colors cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Pagination: Voir plus */}
          {remainingRootsCount > 0 && (
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="w-full py-3 px-4 rounded-2xl bg-white hover:bg-[#FAF7F2] border border-stone-200/80 text-stone-700 hover:text-[#C85A2B] font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2"
            >
              <ChevronDown className="w-4 h-4" />
              <span>
                Voir plus de commentaires ({remainingRootsCount} restant
                {remainingRootsCount > 1 ? 's' : ''})
              </span>
            </button>
          )}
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
