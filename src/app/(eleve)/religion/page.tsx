'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Moon,
  HeartHandshake,
  Sparkles,
  Clock,
  ArrowRight,
  Library,
  Play,
  Loader2,
  FileText,
  X,
  MessageSquare,
  User,
  Calendar,
  ChevronLeft,
  Eye,
  Lock,
} from 'lucide-react';
import { VideoPlayer, type VideoPlayerHandle } from '@/components/media/VideoPlayer';
import { PdfViewerModal, type PdfModalFile } from '@/components/media/PdfViewerModal';
import CourseComments from '@/components/metier/CourseComments';
import FreeDiscoveryBanner from '@/components/metier/FreeDiscoveryBanner';
import { formatRelativeTime } from '@/lib/utils/formatters';

interface ReligionContentItem {
  id: string;
  titre: string;
  type: 'video' | 'document';
  categorie: 'islam' | 'ethique';
  description: string;
  fichier_url: string | null;
  thumbnail_url?: string | null;
  taille_octets: number;
  nombre_pages: number | null;
  duree_secondes: number;
  vues_count?: number;
  auteur_nom: string | null;
  commentaires_count?: number;
  is_locked?: boolean;
  is_free_preview?: boolean;
  created_at: string;
}

const FALLBACK_MODULES = [
  {
    id: 'education-islamique',
    categorie: 'islam' as const,
    title: 'Éducation islamique',
    categoryLabel: 'Islam',
    description:
      'Fondements, histoire prophétique, compréhension des textes et repères spirituels adaptés aux lycéens.',
    themes: ['Piliers & pratiques', 'Histoire & repères', 'Éthique au quotidien'],
    badgeStyle: 'bg-[#EBF4EE] text-[#236B48] border-[#D9EADB]',
    iconBg: 'bg-[#EBF4EE]',
    iconColor: 'text-[#236B48]',
    icon: Moon,
  },
  {
    id: 'valeurs-teranga',
    categorie: 'ethique' as const,
    title: 'Valeurs, Éthique & Vivre-ensemble',
    categoryLabel: 'Vivre-ensemble',
    description:
      'Dialogue, respect mutuel, civisme et esprit de Téranga au Sénégal et en Afrique de l’Ouest.',
    themes: ['Dialogue & tolérance', 'Respect & solidarité', 'Citoyenneté'],
    badgeStyle: 'bg-[#FBECE2] text-[#C85A2B] border-[#F4DACB]',
    iconBg: 'bg-[#FBECE2]',
    iconColor: 'text-[#C85A2B]',
    icon: HeartHandshake,
  },
];

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return 'Vidéo';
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

function categoryLabel(cat: 'islam' | 'ethique'): string {
  return cat === 'ethique' ? 'Valeurs & Vivre-ensemble' : 'Éducation islamique';
}

export default function ReligionPage() {
  const playerRef = useRef<VideoPlayerHandle>(null);
  const theaterRef = useRef<HTMLDivElement>(null);
  const countedViewIdsRef = useRef<Set<string>>(new Set());

  const recordReligionView = async (contenuId: string) => {
    if (!contenuId || countedViewIdsRef.current.has(contenuId)) return;
    countedViewIdsRef.current.add(contenuId);
    try {
      const res = await fetch(
        `/api/religion/contenus/${encodeURIComponent(contenuId)}/view`,
        {
          method: 'POST',
          credentials: 'include',
        }
      );
      if (!res.ok) {
        countedViewIdsRef.current.delete(contenuId);
        return;
      }
      const json: { vues_count?: number } = await res.json();
      if (typeof json.vues_count === 'number') {
        const nextCount = json.vues_count;
        setContenus((prev) =>
          prev.map((item) =>
            item.id === contenuId ? { ...item, vues_count: nextCount } : item
          )
        );
      }
    } catch {
      countedViewIdsRef.current.delete(contenuId);
    }
  };

  const [contenus, setContenus] = useState<ReligionContentItem[]>([]);
  const [hasActiveSubscription, setHasActiveSubscription] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCat, setActiveCat] = useState<'tous' | 'islam' | 'ethique'>('tous');
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const [currentVideoSeconds, setCurrentVideoSeconds] = useState<number>(0);
  const [viewerPdf, setViewerPdf] = useState<PdfModalFile | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/religion/contenus', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (res.ok) {
          const json = (await res.json()) as {
            contenus?: ReligionContentItem[];
            has_active_subscription?: boolean;
          };
          const items = json.contenus ?? [];
          if (active) {
            setContenus(items);
            if (typeof json.has_active_subscription === 'boolean') {
              setHasActiveSubscription(json.has_active_subscription);
            }
            if (typeof window !== 'undefined') {
              const videoParam = new URLSearchParams(window.location.search).get('video');
              if (
                videoParam &&
                items.some((item) => item.id === videoParam && item.type === 'video')
              ) {
                setPlayingVideoId(videoParam);
              }
            }
          }
        } else if (active) {
          setContenus([]);
        }
      } catch {
        if (active) setContenus([]);
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const playingVideo = useMemo(
    () => contenus.find((c) => c.id === playingVideoId && c.type === 'video') ?? null,
    [contenus, playingVideoId]
  );

  const filteredContenus = useMemo(() => {
    if (activeCat === 'tous') return contenus;
    return contenus.filter((c) => c.categorie === activeCat);
  }, [contenus, activeCat]);

  const videos = useMemo(
    () => filteredContenus.filter((c) => c.type === 'video'),
    [filteredContenus]
  );
  const documents = useMemo(
    () => filteredContenus.filter((c) => c.type === 'document'),
    [filteredContenus]
  );

  const visibleFallbackModules = useMemo(() => {
    if (activeCat === 'tous') return FALLBACK_MODULES;
    return FALLBACK_MODULES.filter((m) => m.categorie === activeCat);
  }, [activeCat]);

  const handleSelectVideo = (vid: ReligionContentItem) => {
    setPlayingVideoId(vid.id);
    setCurrentVideoSeconds(0);
    setTimeout(() => {
      theaterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Hero Banner (compact quand une vidéo est ouverte) */}
      {!playingVideo && (
        <section className="relative overflow-hidden rounded-3xl bg-[#0F3833] text-white p-6 sm:p-8 shadow-sm">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#9DCAC2] text-xs font-semibold">
                <Moon className="w-3.5 h-3.5" />
                <span>Espace Religion &amp; Valeurs</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Éducation islamique &amp; vivre-ensemble
              </h1>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                Cours vidéo, fiches PDF et échanges dédiés autour de l&apos;éducation islamique,
                des textes fondamentaux et des valeurs de Téranga.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/religion/bibliotheque"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                <Library className="w-4 h-4" />
                <span>Bibliothèque Religion</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Bandeau essai gratuit / activation abonnement */}
      {!playingVideo && <FreeDiscoveryBanner />}

      {/* Lecteur vidéo intégré (mode cinéma + commentaires côte à côte) */}
      {playingVideo && (
        <section ref={theaterRef} className="space-y-4 scroll-mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPlayingVideoId(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Toutes les vidéos Religion</span>
            </button>

            <div className="flex items-center gap-2">
              <Link
                href="/religion/bibliotheque"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <Library className="w-3.5 h-3.5 text-[#236B48]" />
                <span>Bibliothèque</span>
              </Link>
              <button
                type="button"
                onClick={() => setPlayingVideoId(null)}
                className="p-2 rounded-xl bg-white border border-stone-200/80 text-stone-400 hover:text-stone-700 hover:bg-stone-50 cursor-pointer"
                title="Fermer le lecteur"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Colonne principale : Vidéo + détails */}
            <div className="lg:col-span-7 xl:col-span-8 space-y-4">
              <div className="rounded-3xl overflow-hidden bg-stone-950 shadow-lg border border-stone-200/60">
                {playingVideo.is_locked ? (
                  <div className="relative w-full bg-gradient-to-br from-[#0F3833] via-[#0B2B27] to-stone-950 text-white p-7 sm:p-10 text-center space-y-5">
                    <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mx-auto">
                      <Lock className="w-8 h-8 text-[#E75A24]" />
                    </div>
                    <div className="space-y-2 max-w-lg mx-auto">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-emerald-200 border border-white/15">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        Accès réservé aux abonnés Religion
                      </span>
                      <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                        Débloque toutes les vidéos du Pôle Religion
                      </h3>
                      <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
                        Active ton abonnement Pack Religion (1 500 FCFA/mois) pour accéder à
                        l&apos;ensemble des cours vidéo et accompagnements.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                      <Link
                        href="/compte?tab=abonnement"
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white font-bold text-sm shadow-lg transition-all"
                      >
                        <span>Activer mon abonnement (1 500 FCFA)</span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <VideoPlayer
                    ref={playerRef}
                    key={playingVideo.id}
                    title={playingVideo.titre}
                    duration={formatDuration(playingVideo.duree_secondes)}
                    durationSeconds={playingVideo.duree_secondes}
                    mediaUrl={playingVideo.fichier_url}
                    thumbnailUrl={playingVideo.thumbnail_url ?? undefined}
                    onTimeChange={setCurrentVideoSeconds}
                    onPlayStart={() => {
                      void recordReligionView(playingVideo.id);
                    }}
                  />
                )}
              </div>

              <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF4EE] text-[#236B48] border border-[#D9EADB]">
                    <Moon className="w-3.5 h-3.5" />
                    {categoryLabel(playingVideo.categorie)}
                  </span>
                  {playingVideo.duree_secondes > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600">
                      <Clock className="w-3 h-3" />
                      {formatDuration(playingVideo.duree_secondes)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-600 tabular-nums">
                    <Eye className="w-3 h-3" />
                    {playingVideo.vues_count ?? 0} vue
                    {(playingVideo.vues_count ?? 0) > 1 ? 's' : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FBECE2] text-[#C85A2B]">
                    <MessageSquare className="w-3 h-3" />
                    {playingVideo.commentaires_count ?? 0} commentaire
                    {(playingVideo.commentaires_count ?? 0) > 1 ? 's' : ''}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F3833] leading-snug">
                  {playingVideo.titre}
                </h2>

                <div className="flex flex-wrap items-center gap-4 text-xs text-stone-500">
                  {playingVideo.auteur_nom && (
                    <span className="inline-flex items-center gap-1.5 font-medium text-stone-700">
                      <User className="w-3.5 h-3.5 text-[#236B48]" />
                      {playingVideo.auteur_nom}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    Publié {formatRelativeTime(playingVideo.created_at)}
                  </span>
                </div>

                {playingVideo.description && (
                  <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line pt-2 border-t border-stone-100">
                    {playingVideo.description}
                  </p>
                )}
              </div>
            </div>

            {/* Colonne latérale : Commentaires & Notes vocales */}
            <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] lg:max-h-[82vh] lg:overflow-y-auto">
              <CourseComments
                coursId={playingVideo.id}
                apiBasePath={`/api/religion/contenus/${playingVideo.id}/commentaires`}
                chapterTitle={playingVideo.titre}
                subjectName={categoryLabel(playingVideo.categorie)}
                compact
                currentVideoSeconds={currentVideoSeconds}
                videoDurationSeconds={playingVideo.duree_secondes}
                onSeekToTimestamp={(seconds) => {
                  playerRef.current?.seekTo(seconds, true);
                  playerRef.current?.scrollIntoView();
                }}
                onCountChange={(count) => {
                  setContenus((prev) =>
                    prev.map((item) =>
                      item.id === playingVideo.id
                        ? { ...item, commentaires_count: count }
                        : item
                    )
                  );
                }}
              />
            </div>
          </div>
        </section>
      )}

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'tous', label: 'Tous les parcours' },
            { id: 'islam', label: 'Éducation islamique' },
            { id: 'ethique', label: 'Valeurs & Vivre-ensemble' },
          ] as const
        ).map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => setActiveCat(filter.id)}
            className={`px-4 py-2 rounded-2xl text-sm font-medium transition-all cursor-pointer ${
              activeCat === filter.id
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'bg-white text-stone-700 border border-stone-200/80 hover:border-stone-300 hover:bg-stone-50'
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {/* Contenus publiés exclusivement pour l'espace Religion */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-stone-500 gap-2.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span className="text-sm font-medium">Chargement des contenus Religion...</span>
        </div>
      ) : videos.length === 0 && documents.length === 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleFallbackModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <article
                key={mod.id}
                className="flex flex-col justify-between bg-white rounded-3xl p-6 border border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center ${mod.iconBg} ${mod.iconColor}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${mod.badgeStyle}`}
                    >
                      {mod.categoryLabel}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-stone-900">{mod.title}</h2>
                    <p className="text-sm text-stone-600 leading-relaxed">
                      {mod.description}
                    </p>
                  </div>

                  <ul className="space-y-2 pt-1">
                    {mod.themes.map((theme) => (
                      <li
                        key={theme}
                        className="flex items-center gap-2 text-xs font-medium text-stone-700"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#E75A24] shrink-0" />
                        <span>{theme}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                    <Clock className="w-3.5 h-3.5" />
                    Contenus en préparation
                  </span>
                  <Link
                    href="/religion/bibliotheque"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E75A24] hover:text-[#D04D1B] transition-colors"
                  >
                    <span>Bibliothèque Religion</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="space-y-8">
          {/* Vidéos Religion */}
          {videos.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-stone-900">
                  {playingVideo ? 'Autres vidéos & cours Religion' : 'Vidéos & cours Religion'}
                </h2>
                <span className="text-xs font-semibold text-stone-500">
                  {videos.length} vidéo{videos.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {videos.map((vid) => {
                  const isActive = playingVideo?.id === vid.id;
                  const commentCount = vid.commentaires_count ?? 0;

                  return (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => handleSelectVideo(vid)}
                      className={`group text-left bg-white rounded-3xl overflow-hidden border transition-all flex flex-col cursor-pointer ${
                        isActive
                          ? 'border-[#E75A24] ring-2 ring-[#E75A24]/20 shadow-md'
                          : 'border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-md hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Vignette 16:9 : miniature personnalisée ou aperçu réel de la vidéo */}
                      <div className="relative aspect-video w-full bg-gradient-to-br from-[#0F3833] via-[#144740] to-[#081F1C] flex items-center justify-center overflow-hidden">
                        {vid.thumbnail_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={vid.thumbnail_url}
                            alt={vid.titre}
                            loading="lazy"
                            className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : vid.fichier_url ? (
                          <video
                            src={`${vid.fichier_url}#t=1`}
                            preload="metadata"
                            muted
                            playsInline
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : null}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/30" />
                        <span className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/50 backdrop-blur-xs text-white/95 border border-white/15">
                          <Moon className="w-3 h-3 text-[#9DCAC2]" />
                          {categoryLabel(vid.categorie)}
                        </span>

                        {isActive ? (
                          <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#E75A24] text-white shadow-sm">
                            En lecture
                          </span>
                        ) : vid.is_locked ? (
                          <span className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/70 text-amber-300 border border-white/15">
                            <Lock className="w-3 h-3" />
                            Abonnés
                          </span>
                        ) : !hasActiveSubscription && vid.is_free_preview ? (
                          <span className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white shadow-sm">
                            Gratuit
                          </span>
                        ) : null}

                        <div className="relative z-10 w-14 h-14 rounded-full bg-white/95 group-hover:bg-[#E75A24] text-[#0F3833] group-hover:text-white flex items-center justify-center shadow-xl ring-4 ring-white/20 transition-all duration-200 group-hover:scale-110">
                          {vid.is_locked ? (
                            <Lock className="w-6 h-6" />
                          ) : (
                            <Play className="w-6 h-6 fill-current ml-0.5" />
                          )}
                        </div>

                        <div className="absolute bottom-2.5 left-3 right-3 z-10 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-white/90 text-[11px] font-medium tabular-nums">
                              <Eye className="w-3 h-3" />
                              {vid.vues_count ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 text-white/90 text-[11px] font-medium tabular-nums">
                              <MessageSquare className="w-3 h-3" />
                              {commentCount}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-black/80 text-white text-[11px] font-semibold tabular-nums">
                            {formatDuration(vid.duree_secondes)}
                          </span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <h3 className="font-bold text-base text-stone-900 group-hover:text-[#E75A24] transition-colors line-clamp-2 leading-snug">
                            {vid.titre}
                          </h3>
                          {vid.description && (
                            <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed">
                              {vid.description}
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-stone-500 truncate">
                            {vid.auteur_nom ? `${vid.auteur_nom} · ` : ''}
                            {formatRelativeTime(vid.created_at)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#E75A24] shrink-0">
                            <span>{isActive ? 'Voir' : 'Regarder'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Documents PDF Religion */}
          {documents.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-stone-900">
                  Documents &amp; fiches Religion
                </h2>
                <Link
                  href="/religion/bibliotheque"
                  className="text-xs font-semibold text-[#E75A24] hover:underline"
                >
                  Voir toute la bibliothèque
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {documents.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      if (!doc.fichier_url) return;
                      setViewerPdf({
                        url: doc.fichier_url,
                        title: doc.titre,
                        matiere: categoryLabel(doc.categorie),
                        size: formatFileSize(doc.taille_octets),
                        allowDownload: false,
                      });
                    }}
                    className="text-left flex flex-col justify-between bg-white rounded-2xl p-5 border border-stone-200/70 hover:border-[#E75A24]/40 hover:shadow-sm transition-all cursor-pointer"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#236B48] bg-[#EBF4EE] px-2.5 py-1 rounded-full">
                          <FileText className="w-3.5 h-3.5" />
                          {categoryLabel(doc.categorie)}
                        </span>
                        <span className="text-xs text-stone-400">
                          {formatFileSize(doc.taille_octets)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-stone-900 line-clamp-2">
                        {doc.titre}
                      </h3>
                      {doc.description && (
                        <p className="text-xs text-stone-600 line-clamp-2">
                          {doc.description}
                        </p>
                      )}
                    </div>
                    <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-[#E75A24]">
                      <span>Lire le document</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal lecteur PDF Religion */}
      <PdfViewerModal file={viewerPdf} onClose={() => setViewerPdf(null)} />
    </div>
  );
}
