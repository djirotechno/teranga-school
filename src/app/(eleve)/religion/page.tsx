'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Moon,
  HeartHandshake,
  Sparkles,
  Clock,
  ArrowRight,
  Mic,
  Library,
  Play,
  Loader2,
  FileText,
  X,
} from 'lucide-react';
import { VideoPlayer } from '@/components/media/VideoPlayer';
import { PdfViewerModal, type PdfModalFile } from '@/components/media/PdfViewerModal';

interface ReligionContentItem {
  id: string;
  titre: string;
  type: 'video' | 'document';
  categorie: 'islam' | 'ethique';
  description: string;
  fichier_url: string;
  taille_octets: number;
  nombre_pages: number | null;
  duree_secondes: number;
  auteur_nom: string | null;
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
  const [contenus, setContenus] = useState<ReligionContentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCat, setActiveCat] = useState<'tous' | 'islam' | 'ethique'>('tous');
  const [playingVideo, setPlayingVideo] = useState<ReligionContentItem | null>(null);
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
          const json = (await res.json()) as { contenus?: ReligionContentItem[] };
          if (active) setContenus(json.contenus ?? []);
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

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Hero Banner */}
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
            <Link
              href="/religion/forum"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
            >
              <Mic className="w-4 h-4" />
              <span>Forum Religion</span>
            </Link>
          </div>
        </div>
      </section>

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
                    href="/religion/forum"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E75A24] hover:text-[#D04D1B] transition-colors"
                  >
                    <span>Forum Religion</span>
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
                  Vidéos &amp; cours Religion
                </h2>
                <span className="text-xs font-semibold text-stone-500">
                  {videos.length} vidéo{videos.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {videos.map((vid) => (
                  <button
                    key={vid.id}
                    type="button"
                    onClick={() => setPlayingVideo(vid)}
                    className="group text-left bg-white rounded-3xl overflow-hidden border border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col cursor-pointer"
                  >
                    <div className="relative h-40 w-full bg-gradient-to-br from-[#0F3833] via-[#0B2B27] to-stone-950 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/90 group-hover:bg-white text-stone-900 flex items-center justify-center shadow-lg transition-transform group-hover:scale-110">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                      <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/80 text-white text-[11px] font-semibold">
                        {formatDuration(vid.duree_secondes)}
                      </span>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF4EE] text-[#236B48]">
                          {categoryLabel(vid.categorie)}
                        </span>
                        <h3 className="font-bold text-base text-stone-900 group-hover:text-[#E75A24] transition-colors line-clamp-2">
                          {vid.titre}
                        </h3>
                        {vid.description && (
                          <p className="text-xs text-stone-500 line-clamp-2">
                            {vid.description}
                          </p>
                        )}
                      </div>
                      <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-[#E75A24]">
                        <span>Regarder la vidéo</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </button>
                ))}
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
                    onClick={() =>
                      setViewerPdf({
                        url: doc.fichier_url,
                        title: doc.titre,
                        matiere: categoryLabel(doc.categorie),
                        size: formatFileSize(doc.taille_octets),
                        allowDownload: false,
                      })
                    }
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

      {/* Modal lecteur vidéo Religion */}
      {playingVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/75 backdrop-blur-sm"
          onClick={() => setPlayingVideo(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-stone-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-[#FAF8F4]">
              <div>
                <span className="text-[11px] font-semibold text-[#236B48]">
                  {categoryLabel(playingVideo.categorie)}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0F3833]">
                  {playingVideo.titre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <VideoPlayer
                title={playingVideo.titre}
                durationSeconds={playingVideo.duree_secondes}
                mediaUrl={playingVideo.fichier_url}
              />
              {playingVideo.description && (
                <p className="text-sm text-stone-700 whitespace-pre-line">
                  {playingVideo.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal lecteur PDF Religion */}
      <PdfViewerModal file={viewerPdf} onClose={() => setViewerPdf(null)} />
    </div>
  );
}
