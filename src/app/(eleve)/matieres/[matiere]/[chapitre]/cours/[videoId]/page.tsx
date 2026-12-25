'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  BookOpen,
  X,
  ExternalLink,
  Loader2,
  BookMarked,
  Lock,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Paperclip,
  PanelRightOpen,
  PanelRightClose,
  ListVideo,
  Heart,
  Eye,
} from 'lucide-react';
import VideoPlayer, { type VideoPlayerHandle } from '@/components/media/VideoPlayer';
import PdfViewer from '@/components/media/PdfViewer';
import ChapitreItem from '@/components/metier/ChapitreItem';
import CourseComments from '@/components/metier/CourseComments';
import { useCourseProgress } from '@/hooks/useCourseProgress';
import { isIosNativeWrapper } from '@/lib/ios-app';
import { formatVideoTimestamp } from '@/lib/utils/formatters';
import type {
  ChapitreCoursApiItem,
  ChapitreDetailApiResponse,
  ChapitreExerciceApiItem,
  ChapitreRessourceApiItem,
} from '@/types/pedagogie';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '15:00';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'PDF';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function difficultyLabel(d: ChapitreExerciceApiItem['difficulte']): string {
  if (d === 'facile') return 'Facile';
  if (d === 'difficile') return 'Difficile';
  return 'Moyen';
}

function isLivePdfUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith('/api/uploads/') || url.startsWith('http://') || url.startsWith('https://');
}

export default function CoursVideoPage() {
  const params = useParams();
  const matiereSlug = decodeURIComponent((params?.matiere as string) || '').toLowerCase();
  const chapitreSlug = decodeURIComponent((params?.chapitre as string) || '').toLowerCase();
  const videoId = decodeURIComponent((params?.videoId as string) || '').trim();

  const [data, setData] = useState<ChapitreDetailApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeTab, setActiveTab] = useState<'cours' | 'exercices' | 'ressources' | 'discussions'>('cours');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'discussions') {
      setActiveTab('discussions');
    }
  }, []);
  const [discussionsCount, setDiscussionsCount] = useState(0);
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [isChapterMenuOpen, setIsChapterMenuOpen] = useState(false);
  const [isExercicesMenuOpen, setIsExercicesMenuOpen] = useState(false);
  const [isRessourcesMenuOpen, setIsRessourcesMenuOpen] = useState(false);
  const [currentVideoSeconds, setCurrentVideoSeconds] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [vuesCount, setVuesCount] = useState(0);
  const [likePending, setLikePending] = useState(false);
  const [isIosApp, setIsIosApp] = useState(false);
  const videoPlayerRef = useRef<VideoPlayerHandle>(null);
  const countedViewIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setIsIosApp(isIosNativeWrapper());
  }, []);
  const [downloadNotification, setDownloadNotification] = useState<string | null>(null);
  const [readingPdf, setReadingPdf] = useState<{
    id?: string;
    title: string;
    description?: string;
    url?: string | null;
    matiere: string;
  } | null>(null);

  useEffect(() => {
    if (!matiereSlug || !chapitreSlug) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setNotFound(false);

    (async () => {
      try {
        const res = await fetch(
          `/api/matieres/${encodeURIComponent(matiereSlug)}/chapitres/${encodeURIComponent(chapitreSlug)}`,
          { credentials: 'include' }
        );
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json: ChapitreDetailApiResponse = await res.json();
        if (active) {
          setData(json);
        }
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [matiereSlug, chapitreSlug]);

  const activeLesson: ChapitreCoursApiItem | null = useMemo(() => {
    if (!data || data.cours.length === 0) return null;
    const exactMatch = data.cours.find((c) => c.id === videoId);
    if (exactMatch) return exactMatch;
    const byOrder = data.cours.find((c) => String(c.ordre) === videoId && c.type === 'video');
    if (byOrder) return byOrder;
    return data.cours.find((c) => c.type === 'video') ?? data.cours[0];
  }, [data, videoId]);

  const { reportProgress, markCompleted } = useCourseProgress({
    coursId: activeLesson?.id ?? null,
    initialPercent: activeLesson?.pourcentage ?? 0,
    initialPositionSeconds: activeLesson?.derniere_position_secondes ?? 0,
    durationSeconds: activeLesson?.duree_secondes ?? 0,
  });

  const showToast = useCallback((msg: string) => {
    setDownloadNotification(msg);
    setTimeout(() => {
      setDownloadNotification((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    setCurrentVideoSeconds(activeLesson?.derniere_position_secondes ?? 0);
    setDiscussionsCount(activeLesson?.commentaires_count ?? 0);
    setIsLiked(Boolean(activeLesson?.is_liked));
    setLikesCount(activeLesson?.likes_count ?? 0);
    setVuesCount(activeLesson?.vues_count ?? 0);
  }, [
    activeLesson?.id,
    activeLesson?.derniere_position_secondes,
    activeLesson?.commentaires_count,
    activeLesson?.is_liked,
    activeLesson?.likes_count,
    activeLesson?.vues_count,
  ]);

  const recordCourseView = useCallback(async (coursId: string) => {
    if (!coursId || countedViewIdsRef.current.has(coursId)) return;
    countedViewIdsRef.current.add(coursId);
    try {
      const res = await fetch(`/api/cours/${encodeURIComponent(coursId)}/view`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        countedViewIdsRef.current.delete(coursId);
        return;
      }
      const json: { vues_count?: number } = await res.json();
      if (typeof json.vues_count === 'number') {
        const nextCount = json.vues_count;
        setVuesCount(nextCount);
        setData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            cours: prev.cours.map((c) =>
              c.id === coursId ? { ...c, vues_count: nextCount } : c
            ),
          };
        });
      }
    } catch {
      countedViewIdsRef.current.delete(coursId);
    }
  }, []);

  useEffect(() => {
    if (activeLesson && activeLesson.type === 'document' && !activeLesson.is_locked) {
      void recordCourseView(activeLesson.id);
    }
  }, [activeLesson, recordCourseView]);

  const handleToggleLike = useCallback(async () => {
    if (!activeLesson || likePending) return;
    const coursId = activeLesson.id;
    const prevLiked = isLiked;
    const prevCount = likesCount;
    const nextLiked = !prevLiked;
    const nextCount = prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1;

    setIsLiked(nextLiked);
    setLikesCount(nextCount);
    setLikePending(true);

    try {
      const res = await fetch(`/api/cours/${encodeURIComponent(coursId)}/like`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.error || 'Impossible d’enregistrer votre mention J’aime.');
      }
      const json: { is_liked: boolean; likes_count: number } = await res.json();
      setIsLiked(json.is_liked);
      setLikesCount(json.likes_count);
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          cours: prev.cours.map((c) =>
            c.id === coursId
              ? { ...c, is_liked: json.is_liked, likes_count: json.likes_count }
              : c
          ),
        };
      });
    } catch (err) {
      setIsLiked(prevLiked);
      setLikesCount(prevCount);
      showToast(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre mention J’aime.'
      );
    } finally {
      setLikePending(false);
    }
  }, [activeLesson, isLiked, likesCount, likePending, showToast]);

  const handleSeekToTimestamp = useCallback(
    (seconds: number) => {
      videoPlayerRef.current?.seekTo(seconds, true);
      videoPlayerRef.current?.scrollIntoView();
      const label = formatVideoTimestamp(seconds);
      if (label) {
        showToast(`Lecture reprise à ${label}`);
      }
    },
    [showToast]
  );

  const handleReadPdf = (item: {
    id?: string;
    title: string;
    description?: string;
    url?: string | null;
  }) => {
    if (!data) return;
    setReadingPdf({
      ...item,
      matiere: data.matiere.nom,
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-14">
        <Link
          href={`/matieres/${matiereSlug}/${chapitreSlug}`}
          className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour au chapitre</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 border border-stone-200/80 shadow-xs flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement du cours...</span>
        </div>
      </div>
    );
  }

  if (notFound || !data || !activeLesson) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-14">
        <Link
          href={`/matieres/${matiereSlug}/${chapitreSlug}`}
          className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour au chapitre</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs flex flex-col items-center gap-4 max-w-xl mx-auto w-full">
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900">
            Cours introuvable
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Cette leçon n’est pas encore publiée ou n’existe plus.
          </p>
          <Link
            href={`/matieres/${matiereSlug || ''}`}
            className="py-2.5 px-5 rounded-xl font-bold text-xs sm:text-sm bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all"
          >
            Retour à la matière
          </Link>
        </div>
      </div>
    );
  }

  const { matiere, chapitre, cours: coursList, exercices, ressources } = data;
  const coursMediaUrls = new Set(
    coursList.map((c) => c.media_url).filter((u): u is string => Boolean(u))
  );
  const uniqueRessourcesInChapter = ressources.filter(
    (r) => !coursMediaUrls.has(r.fichier_url)
  );

  const canUseVideoTimestamps = Boolean(
    activeLesson && activeLesson.type === 'video' && !activeLesson.is_locked
  );

  const toggleSidePanel = () => {
    setIsSidePanelOpen((prev) => {
      const next = !prev;
      if (next && activeTab === 'discussions') {
        setActiveTab('cours');
      }
      return next;
    });
  };

  return (
    <div
      className={`flex flex-col gap-6 mx-auto pb-14 select-none sm:select-auto transition-all duration-200 ${
        isSidePanelOpen ? 'max-w-7xl' : 'max-w-5xl'
      }`}
    >
      {/* Toast Notification */}
      {downloadNotification && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{downloadNotification}</p>
        </div>
      )}

      {/* Navigation header with back link */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <Link
          href={`/matieres/${matiere.slug}/${chapitre.slug}`}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-50 transition-all shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour au chapitre</span>
        </Link>

        <div className="flex items-center gap-2">
          {canUseVideoTimestamps && (
            <button
              type="button"
              onClick={toggleSidePanel}
              className={`hidden lg:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-2xs ${
                isSidePanelOpen
                  ? 'bg-[#0F3833] text-white border-[#0F3833]'
                  : 'bg-white text-stone-700 border-stone-200/80 hover:bg-[#FAF7F2] hover:border-[#F4DACB] hover:text-[#C85A2B]'
              }`}
              title={
                isSidePanelOpen
                  ? 'Fermer le panneau commentaires côte à côte'
                  : 'Afficher les commentaires à côté de la vidéo'
              }
            >
              {isSidePanelOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
              <span>
                Commentaires{discussionsCount > 0 ? ` (${discussionsCount})` : ''}
              </span>
            </button>
          )}

          <Link
            href={`/matieres/${matiere.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold hover:scale-105 transition-transform"
            style={{
              backgroundColor: matiere.couleur_bg || '#FBECE2',
              color: matiere.couleur_text || '#C85A2B',
            }}
          >
            <span>{matiere.nom}</span>
          </Link>
        </div>
      </div>

      {/* Main Content Layout (single column or side-by-side with live comments panel on lg+) */}
      <div
        className={
          isSidePanelOpen
            ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_410px] gap-6 items-start'
            : 'flex flex-col gap-6'
        }
      >
        <div className="flex flex-col gap-6 min-w-0">

      {/* Primary Media Player Area (Vidéo ou Document PDF) */}
      <div className="w-full">
        {activeLesson.type === 'document' ? (
          <PdfViewer
            title={activeLesson.titre}
            matiere={matiere.nom}
            url={activeLesson.media_url}
            allowDownload={false}
            heightClassName="h-[70vh] min-h-[460px]"
          />
        ) : activeLesson.is_locked ? (
          <div className="relative w-full rounded-3xl overflow-hidden bg-gradient-to-br from-[#0F3833] via-[#0B2B27] to-stone-950 text-white p-7 sm:p-10 shadow-xl border border-white/10">
            <div className="max-w-xl mx-auto text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8 text-[#E75A24]" />
              </div>

              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-emerald-200 border border-white/15">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  Accès réservé aux abonnés
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  Débloque toutes les vidéos de {matiere.nom}
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
                  {isIosApp
                    ? "Tu as déjà découvert la vidéo gratuite de cette matière. Ce cours complet est réservé aux comptes disposant d'un accès actif Téranga S'cool."
                    : "Tu as déjà découvert la vidéo gratuite de cette matière. Active ton abonnement (1 500 FCFA) pour débloquer tous les cours, exercices et corrections !"}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                {!isIosApp && (
                  <Link
                    href="/compte/abonnement"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white font-bold text-sm shadow-lg transition-all"
                  >
                    <span>Souscrire à l&apos;abonnement (1 500 FCFA)</span>
                  </Link>
                )}
                <Link
                  href={`/matieres/${matiere.slug}/${chapitre.slug}`}
                  className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 transition-colors"
                >
                  Retour au chapitre
                </Link>
              </div>

              {!isIosApp && (
                <p className="text-[11px] text-emerald-100/60">
                  Paiement rapide par Wave ou Orange Money · Activation immédiate
                </p>
              )}
            </div>
          </div>
        ) : (
          <VideoPlayer
            ref={videoPlayerRef}
            title={activeLesson.titre}
            duration={formatDuration(activeLesson.duree_secondes)}
            durationSeconds={activeLesson.duree_secondes}
            mediaUrl={activeLesson.media_url}
            initialProgressPercent={activeLesson.pourcentage}
            initialPositionSeconds={activeLesson.derniere_position_secondes}
            onTimeChange={setCurrentVideoSeconds}
            onPlayStart={() => {
              void recordCourseView(activeLesson.id);
            }}
            onProgressUpdate={(pct, pos) => reportProgress(pct, pos)}
            onEnded={() => {
              void markCompleted();
              showToast('Bravo ! Cours terminé et progression enregistrée.');
            }}
          />
        )}
      </div>

      {/* Course Title, Chapter and Progress Meta */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center flex-wrap gap-2 text-xs font-bold text-stone-500 uppercase tracking-wider">
          <span>{matiere.nom}</span>
          <span>•</span>
          <span>{chapitre.numero}</span>
          {activeLesson.enseignant_nom && (
            <>
              <span>•</span>
              <span className="normal-case font-semibold text-stone-600">
                Par {activeLesson.enseignant_nom}
              </span>
            </>
          )}
          <span>•</span>
          <span className="text-emerald-700 font-semibold">
            {activeLesson.type === 'document' ? 'Document PDF' : 'Vidéo en cours'}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1 normal-case font-semibold text-stone-600 tabular-nums">
            <Eye className="w-3.5 h-3.5 text-stone-400" />
            {vuesCount} vue{vuesCount > 1 ? 's' : ''}
          </span>
        </div>

        <div className="flex items-start justify-between gap-3 flex-wrap">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight leading-tight">
            {activeLesson.titre}
          </h1>

          {activeLesson.type === 'video' && (
            <button
              type="button"
              onClick={() => void handleToggleLike()}
              disabled={likePending}
              aria-pressed={isLiked}
              aria-label={
                isLiked
                  ? `Retirer mon J'aime (${likesCount})`
                  : `Aimer cette vidéo (${likesCount})`
              }
              title={isLiked ? "Retirer mon J'aime" : "J'aime cette vidéo"}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all shrink-0 cursor-pointer active:scale-95 disabled:opacity-70 ${
                isLiked
                  ? 'bg-[#FBECE2] text-[#E75A24] border-[#F4DACB] shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200/80 hover:bg-[#FAF7F2] hover:border-[#F4DACB] hover:text-[#E75A24] shadow-2xs'
              }`}
            >
              <Heart
                className={`w-4 h-4 transition-transform ${
                  isLiked ? 'fill-[#E75A24] text-[#E75A24] scale-110' : 'text-stone-500'
                }`}
              />
              <span>{isLiked ? 'Aimé' : "J'aime"}</span>
              {likesCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                    isLiked
                      ? 'bg-[#E75A24]/15 text-[#C85A2B]'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {likesCount}
                </span>
              )}
            </button>
          )}
        </div>

        <p className="text-xs sm:text-sm text-stone-500 font-normal">
          {activeLesson.description ||
            `${chapitre.titre}${chapitre.objectif ? ` · Objectif : ${chapitre.objectif}` : ''}`}
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-stone-200/60 pt-2">
        <button
          type="button"
          onClick={() => setActiveTab('cours')}
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'cours'
              ? 'bg-[#FBECE2] text-[#E75A24] shadow-xs'
              : 'bg-stone-200/60 text-stone-600 hover:text-stone-900 hover:bg-stone-200'
          }`}
        >
          Cours
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('exercices')}
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'exercices'
              ? 'bg-[#FBECE2] text-[#E75A24] shadow-xs'
              : 'bg-stone-200/60 text-stone-600 hover:text-stone-900 hover:bg-stone-200'
          }`}
        >
          Exercices {exercices.length > 0 && `(${exercices.length})`}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ressources')}
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'ressources'
              ? 'bg-[#FBECE2] text-[#E75A24] shadow-xs'
              : 'bg-stone-200/60 text-stone-600 hover:text-stone-900 hover:bg-stone-200'
          }`}
        >
          Ressources {ressources.length > 0 && `(${ressources.length})`}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsSidePanelOpen(false);
            setActiveTab('discussions');
          }}
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'discussions' && !isSidePanelOpen
              ? 'bg-[#FBECE2] text-[#E75A24] shadow-xs'
              : 'bg-stone-200/60 text-stone-600 hover:text-stone-900 hover:bg-stone-200'
          }`}
        >
          Discussions {discussionsCount > 0 && `(${discussionsCount})`}
        </button>
      </div>

      {/* 1. COURS TAB — Menu déroulant */}
      {activeTab === 'cours' && (
        <section className="flex flex-col gap-3.5 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
            <button
              type="button"
              onClick={() => setIsChapterMenuOpen((prev) => !prev)}
              aria-expanded={isChapterMenuOpen}
              className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FBECE2] text-[#C85A2B] flex items-center justify-center shrink-0">
                  <ListVideo className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight">
                      Dans ce chapitre
                    </h2>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] text-stone-600 border border-stone-200/80">
                      {coursList.length + uniqueRessourcesInChapter.length + exercices.length} élément(s) au programme
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 truncate mt-0.5">
                    {isChapterMenuOpen
                      ? 'Clique pour replier la liste des cours, PDF et exercices'
                      : `En cours : ${activeLesson.titre}`}
                  </p>
                </div>
              </div>

              <span className="w-9 h-9 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
                <ChevronDown
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isChapterMenuOpen ? 'rotate-180 text-[#E75A24]' : ''
                  }`}
                />
              </span>
            </button>

            {isChapterMenuOpen && (
              <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-stone-100 bg-[#FAF8F4]/70 flex flex-col gap-2.5 animate-in fade-in duration-150">
                {coursList.map((lesson) => {
                  const isVideo = lesson.type === 'video';
                  const isCurrent = lesson.id === activeLesson.id;
                  const showLockedBadge = Boolean(
                    isVideo && !data.has_active_subscription && lesson.is_locked
                  );
                  const showFreeBadge = Boolean(
                    isVideo &&
                      !data.has_active_subscription &&
                      !lesson.is_locked &&
                      lesson.is_free_preview
                  );

                  const subtitle = isVideo
                    ? `Vidéo · ${formatDuration(lesson.duree_secondes)}${
                        isCurrent ? ' • En cours de lecture' : lesson.pourcentage > 0 ? ` · ${lesson.pourcentage} %` : ''
                      }`
                    : 'Document PDF du cours';

                  return (
                    <ChapitreItem
                      key={lesson.id}
                      title={lesson.titre}
                      type={isVideo ? 'video' : 'pdf'}
                      subtitle={subtitle}
                      isLocked={showLockedBadge}
                      isFreePreview={showFreeBadge}
                      href={
                        isVideo
                          ? `/matieres/${matiere.slug}/${chapitre.slug}/cours/${lesson.id}`
                          : undefined
                      }
                      isActive={isCurrent}
                      onRead={
                        !isVideo
                          ? () =>
                              handleReadPdf({
                                title: lesson.titre,
                                description: lesson.description,
                                url: lesson.media_url,
                              })
                          : undefined
                      }
                      onClick={
                        !isVideo
                          ? () =>
                              handleReadPdf({
                                title: lesson.titre,
                                description: lesson.description,
                                url: lesson.media_url,
                              })
                          : undefined
                      }
                    />
                  );
                })}

                {uniqueRessourcesInChapter.map((res: ChapitreRessourceApiItem) => (
                  <ChapitreItem
                    key={`res-${res.id}`}
                    title={res.titre}
                    type="pdf"
                    subtitle={`PDF · ${formatFileSize(res.taille_octets)}`}
                    onRead={() =>
                      handleReadPdf({
                        id: res.id,
                        title: res.titre,
                        description: res.description,
                        url: res.fichier_url,
                      })
                    }
                    onClick={() =>
                      handleReadPdf({
                        id: res.id,
                        title: res.titre,
                        description: res.description,
                        url: res.fichier_url,
                      })
                    }
                  />
                ))}

                {exercices.map((ex) => (
                  <ChapitreItem
                    key={`ex-${ex.id}`}
                    title={ex.titre}
                    type="exercise"
                    subtitle={`Exercice · Difficulté ${difficultyLabel(ex.difficulte)}`}
                    href="/mon-suivi/exercices"
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. EXERCICES TAB — Menu déroulant */}
      {activeTab === 'exercices' && (
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden animate-in fade-in duration-200">
          <button
            type="button"
            onClick={() => setIsExercicesMenuOpen((prev) => !prev)}
            aria-expanded={isExercicesMenuOpen}
            className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#0F3833] flex items-center justify-center shrink-0">
                <BookMarked className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center flex-wrap gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight">
                    Exercices du chapitre
                  </h2>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] text-stone-600 border border-stone-200/80">
                    {exercices.length} exercice{exercices.length > 1 ? 's' : ''} disponible{exercices.length > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  {isExercicesMenuOpen
                    ? 'Clique pour replier les exercices'
                    : 'Clique pour ouvrir les exercices et déposer ton travail'}
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
              <ChevronDown
                className={`w-5 h-5 transition-transform duration-200 ${
                  isExercicesMenuOpen ? 'rotate-180 text-[#E75A24]' : ''
                }`}
              />
            </span>
          </button>

          {isExercicesMenuOpen && (
            <div className="p-4 sm:p-5 border-t border-stone-100 bg-[#FAF8F4]/70 grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-150">
              <div className="bg-white rounded-2xl p-6 border border-stone-200/80 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-stone-900">
                    S&apos;entraîner &amp; répondre en ligne
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-500 font-normal mt-1">
                    Accède à tes quiz, épreuves du Bac et exercices à faire directement sur la plateforme.
                  </p>
                </div>
                <div>
                  <Link
                    href="/mon-suivi/exercices"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F3833] text-white hover:bg-[#0B2B27] font-medium text-sm transition-all shadow-xs active:scale-95"
                  >
                    <span>Faire mon exercice</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 border border-stone-200/80 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <h3 className="font-bold text-base sm:text-lg text-stone-900">
                    Déposer un exercice
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-500 font-normal mt-1">
                    Envoie un document ou une photo lisible à ton enseignant.
                  </p>
                </div>
                <div>
                  <Link
                    href="/mon-suivi"
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] text-white hover:bg-[#D04D1B] font-medium text-sm transition-all shadow-xs active:scale-95"
                  >
                    <Paperclip className="w-4 h-4" />
                    <span>Joindre mon travail</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. RESSOURCES TAB — Menu déroulant */}
      {activeTab === 'ressources' && (
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden animate-in fade-in duration-200">
          <button
            type="button"
            onClick={() => setIsRessourcesMenuOpen((prev) => !prev)}
            aria-expanded={isRessourcesMenuOpen}
            className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#FBECE2] text-[#C85A2B] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center flex-wrap gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight">
                    Ressources et fiches de synthèse
                  </h2>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] text-stone-600 border border-stone-200/80">
                    {ressources.length} document{ressources.length > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  {isRessourcesMenuOpen
                    ? 'Clique pour replier les ressources'
                    : 'Clique pour dérouler les fiches PDF du chapitre'}
                </p>
              </div>
            </div>
            <span className="w-9 h-9 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
              <ChevronDown
                className={`w-5 h-5 transition-transform duration-200 ${
                  isRessourcesMenuOpen ? 'rotate-180 text-[#E75A24]' : ''
                }`}
              />
            </span>
          </button>

          {isRessourcesMenuOpen && (
            <div className="p-4 sm:p-5 border-t border-stone-100 bg-[#FAF8F4]/70 animate-in fade-in duration-150">
              {ressources.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 text-center border border-stone-200/80 text-stone-500 text-sm">
                  Aucune ressource supplémentaire pour ce chapitre.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {ressources.map((res) => (
                    <div
                      key={res.id}
                      className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-xl bg-[#FBECE2] text-[#C85A2B] flex items-center justify-center shrink-0 mt-0.5">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-bold text-stone-900 text-base">{res.titre}</h4>
                          {res.description && (
                            <p className="text-xs text-stone-500 mt-0.5">{res.description}</p>
                          )}
                          <span className="inline-block text-[11px] font-semibold text-stone-400 mt-1">
                            {res.categorie.toUpperCase()} · {formatFileSize(res.taille_octets)}
                            {res.nombre_pages ? ` · ${res.nombre_pages} pages` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <Link
                          href={`/bibliotheque/${res.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 bg-stone-100 hover:bg-[#FCEEE7] hover:text-[#C85A2B] active:scale-95 transition-all"
                          title="Lire le document"
                        >
                          <BookOpen className="w-4 h-4 text-[#C85A2B]" />
                          <span>Lire</span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. PARTIE COMMENTAIRES — Toujours directement visible (hors menu déroulant) quand le panneau latéral est fermé */}
      {!isSidePanelOpen && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          <CourseComments
            coursId={activeLesson.id}
            chapterTitle={chapitre.titre}
            subjectName={matiere.nom}
            onCountChange={setDiscussionsCount}
            currentVideoSeconds={canUseVideoTimestamps ? currentVideoSeconds : null}
            videoDurationSeconds={activeLesson.duree_secondes}
            onSeekToTimestamp={canUseVideoTimestamps ? handleSeekToTimestamp : undefined}
          />
        </div>
      )}
        </div>

        {/* Side-by-side Live Comments Panel (lg+ screens) */}
        {isSidePanelOpen && (
          <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto lg:pr-1 animate-in fade-in slide-in-from-right-2 duration-200">
            <CourseComments
              compact
              coursId={activeLesson.id}
              chapterTitle={chapitre.titre}
              subjectName={matiere.nom}
              onCountChange={setDiscussionsCount}
              currentVideoSeconds={canUseVideoTimestamps ? currentVideoSeconds : null}
              videoDurationSeconds={activeLesson.duree_secondes}
              onSeekToTimestamp={canUseVideoTimestamps ? handleSeekToTimestamp : undefined}
            />
          </aside>
        )}
      </div>

      {/* Reader Modal */}
      {readingPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-4 border-b border-stone-200/80 bg-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-[#FCEEE7] text-[#C85A2B] shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-200 text-stone-700">
                      {readingPdf.matiere}
                    </span>
                    <span className="text-xs text-stone-400 truncate">
                      {chapitre.titre}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 truncate">
                    {readingPdf.title}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {readingPdf.id && (
                  <Link
                    href={`/bibliotheque/${readingPdf.id}`}
                    className="p-2 text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 rounded-xl transition-colors"
                    title="Ouvrir la page dédiée"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setReadingPdf(null)}
                  className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-200/80 rounded-xl transition-colors"
                  title="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5 bg-[#EFECE6]/70 flex justify-center">
              {isLivePdfUrl(readingPdf.url) && readingPdf.url ? (
                <div className="w-full">
                  <PdfViewer
                    title={readingPdf.title}
                    matiere={readingPdf.matiere}
                    url={readingPdf.url}
                    allowDownload={false}
                    heightClassName="h-[65dvh] min-h-[380px]"
                  />
                </div>
              ) : (
                <div className="w-full max-w-2xl bg-white rounded-2xl shadow-md border border-stone-200/90 p-6 sm:p-10 flex flex-col gap-5">
                  <div className="border-b border-stone-200 pb-4 text-center">
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
                      République du Sénégal · Téranga S&apos;cool
                    </p>
                    <h3 className="text-xl sm:text-2xl font-black text-stone-900 mt-2">
                      {readingPdf.title}
                    </h3>
                    <p className="text-xs font-semibold text-[#C85A2B] mt-1">
                      {readingPdf.matiere} · {chapitre.titre}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#FAF7F2] border-l-4 border-[#C85A2B] text-xs sm:text-sm text-stone-700 leading-relaxed">
                    <p className="font-semibold text-stone-900 mb-1">Présentation du document</p>
                    <p>
                      {readingPdf.description ||
                        'Support pédagogique officiel préparé par nos enseignants pour la préparation au Baccalauréat.'}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <BookMarked className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Conseil de l&apos;enseignant : </span>
                      Relisez régulièrement cette fiche avant vos exercices d&apos;entraînement.
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
