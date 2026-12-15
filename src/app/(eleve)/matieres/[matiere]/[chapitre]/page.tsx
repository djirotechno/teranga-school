'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import {
  Play,
  ArrowLeft,
  FileText,
  BookOpen,
  CheckCircle2,
  X,
  ExternalLink,
  Loader2,
  BookMarked,
  ChevronRight,
  Paperclip,
} from 'lucide-react';
import ChapitreItem from '@/components/metier/ChapitreItem';
import CourseComments from '@/components/metier/CourseComments';
import type {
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

export default function ChapitreDetailPage() {
  const params = useParams();
  const matiereSlug = decodeURIComponent((params?.matiere as string) || '').toLowerCase();
  const chapitreSlug = decodeURIComponent((params?.chapitre as string) || '').toLowerCase();

  const [data, setData] = useState<ChapitreDetailApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeTab, setActiveTab] = useState<'cours' | 'exercices' | 'ressources' | 'discussions'>('cours');
  const [discussionsCount, setDiscussionsCount] = useState(0);
  const [readingPdf, setReadingPdf] = useState<{
    id?: string;
    title: string;
    description?: string;
    url?: string | null;
    fileSize?: string;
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
          setDiscussionsCount(json.discussionsCount);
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

  const featuredVideo = useMemo(() => {
    if (!data) return null;
    const videos = data.cours.filter((c) => c.type === 'video');
    if (videos.length === 0) return null;
    const inProgress = videos.find((v) => v.pourcentage > 0 && v.pourcentage < 100);
    return inProgress || videos[0];
  }, [data]);

  const handleReadPdf = (item: {
    id?: string;
    title: string;
    description?: string;
    url?: string | null;
    fileSize?: string;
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
          href={`/matieres/${matiereSlug}`}
          className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à la matière</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 border border-stone-200/80 shadow-xs flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement du chapitre...</span>
        </div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-14">
        <Link
          href={`/matieres/${matiereSlug || ''}`}
          className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à la matière</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs flex flex-col items-center gap-4 max-w-xl mx-auto w-full">
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900">
            Chapitre introuvable
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Ce chapitre n’est pas encore disponible dans le programme.
          </p>
          <Link
            href="/matieres"
            className="py-2.5 px-5 rounded-xl font-bold text-xs sm:text-sm bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all"
          >
            Voir toutes les matières
          </Link>
        </div>
      </div>
    );
  }

  const { matiere, chapitre, cours: coursList, exercices, ressources } = data;
  const sousChapitres = data.sous_chapitres ?? [];
  const firstCourseId = featuredVideo?.id ?? coursList[0]?.id ?? null;

  const renderLessonItem = (lesson: (typeof coursList)[number]) => {
    const isVideo = lesson.type === 'video';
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
          lesson.pourcentage > 0 ? ` · ${lesson.pourcentage} %` : ''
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
  };

  const sousChapitreIds = new Set(sousChapitres.map((sc) => sc.id));
  const ungroupedCours = coursList.filter(
    (c) => !c.sous_chapitre_id || !sousChapitreIds.has(c.sous_chapitre_id)
  );

  // Éviter les doublons quand un PDF publié est à la fois dans `cours` et dans `bibliotheque_documents`
  const coursMediaUrls = new Set(
    coursList.map((c) => c.media_url).filter((u): u is string => Boolean(u))
  );
  const uniqueRessourcesInChapter = ressources.filter(
    (r) => !coursMediaUrls.has(r.fichier_url)
  );
  const ressourceUrls = new Set(ressources.map((r) => r.fichier_url));
  const pdfCoursOnly = coursList.filter(
    (c) => c.type === 'document' && (!c.media_url || !ressourceUrls.has(c.media_url))
  );
  const totalRessourcesCount = ressources.length + pdfCoursOnly.length;

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-14 select-none sm:select-auto">
      {/* 1. Header with Breadcrumb pill & Title */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Link
            href={`/matieres/${matiere.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-transform hover:scale-105"
            style={{
              backgroundColor: matiere.couleur_bg || '#FBECE2',
              color: matiere.couleur_text || '#C85A2B',
            }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{matiere.nom}</span>
          </Link>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-stone-900 tracking-tight leading-tight">
            {chapitre.titre}
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 font-normal mt-1">
            {chapitre.numero}
            {chapitre.objectif ? ` · Objectif : ${chapitre.objectif}` : ''}
          </p>
        </div>
      </section>

      {/* 2. Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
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
          Ressources {totalRessourcesCount > 0 && `(${totalRessourcesCount})`}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('discussions')}
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all ${
            activeTab === 'discussions'
              ? 'bg-[#FBECE2] text-[#E75A24] shadow-xs'
              : 'bg-stone-200/60 text-stone-600 hover:text-stone-900 hover:bg-stone-200'
          }`}
        >
          Discussions {discussionsCount > 0 && `(${discussionsCount})`}
        </button>
      </div>

      {/* 3. TAB: COURS */}
      {activeTab === 'cours' && (
        <div className="flex flex-col gap-7 animate-in fade-in duration-200">
          {featuredVideo && (
            <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] border border-stone-200/80 flex flex-col md:flex-row gap-5 items-stretch md:items-center">
              <div className="relative group w-full md:w-[320px] lg:w-[360px] h-[190px] shrink-0 rounded-2xl overflow-hidden shadow-xs bg-gradient-to-br from-[#0F3833] via-[#0B2B27] to-stone-950">
                <Link
                  href={`/matieres/${matiere.slug}/${chapitre.slug}/cours/${featuredVideo.id}`}
                  className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition-colors"
                  aria-label="Lire la vidéo"
                >
                  <div className="w-12 h-12 rounded-full bg-white/95 group-hover:bg-white text-stone-900 flex items-center justify-center shadow-lg transition-transform group-hover:scale-110">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                </Link>
                <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-xs text-white text-[11px] font-semibold tracking-wide">
                  {formatDuration(featuredVideo.duree_secondes)}
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-between py-1 gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center flex-wrap gap-2">
                    <span
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
                      style={{
                        backgroundColor: matiere.couleur_bg || '#FBECE2',
                        color: matiere.couleur_text || '#C85A2B',
                      }}
                    >
                      {matiere.nom}
                    </span>
                    {!data.has_active_subscription &&
                      (featuredVideo.is_locked ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0F3833] text-white">
                          🔒 Abonné
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0F3833]/10 text-[#0F3833] border border-[#0F3833]/20">
                          Gratuit
                        </span>
                      ))}
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight leading-snug">
                    {featuredVideo.titre}
                  </h3>
                  {featuredVideo.description && (
                    <p className="text-xs sm:text-sm text-stone-500 line-clamp-2">
                      {featuredVideo.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 w-full max-w-xl">
                  <span className="text-xs text-stone-500 font-medium">
                    {featuredVideo.pourcentage} % visionné
                  </span>
                  <div className="w-full bg-[#EAE3D6] h-2 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#E75A24] rounded-full transition-all duration-300"
                      style={{ width: `${featuredVideo.pourcentage}%` }}
                    />
                  </div>
                </div>

                <div>
                  <Link
                    href={
                      featuredVideo.is_locked
                        ? '/compte/abonnement'
                        : `/matieres/${matiere.slug}/${chapitre.slug}/cours/${featuredVideo.id}`
                    }
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold text-sm shadow-xs hover:shadow-md transition-all cursor-pointer ${
                      featuredVideo.is_locked
                        ? 'bg-[#0F3833] hover:bg-[#184540]'
                        : 'bg-[#E75A24] hover:bg-[#D04D1B]'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                    <span>
                      {featuredVideo.is_locked
                        ? 'Débloquer avec l’abonnement'
                        : featuredVideo.pourcentage > 0
                        ? 'Reprendre le cours'
                        : 'Commencer le cours'}
                    </span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* Section: Dans ce chapitre */}
          <section className="flex flex-col gap-3">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
              Dans ce chapitre
            </h2>

            {coursList.length === 0 &&
            sousChapitres.length === 0 &&
            ressources.length === 0 &&
            exercices.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-stone-200/80 shadow-xs text-stone-500 text-sm">
                Aucun contenu publié dans ce chapitre pour le moment.
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {sousChapitres.length > 0 ? (
                  <>
                    {sousChapitres.map((sc) => {
                      const scLessons = coursList.filter((c) => c.sous_chapitre_id === sc.id);
                      return (
                        <div
                          key={sc.id}
                          className="bg-white/70 rounded-3xl p-4 sm:p-5 border border-stone-200/80 space-y-3"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0F3833] text-white">
                                {sc.numero}
                              </span>
                              <h3 className="text-base sm:text-lg font-bold text-stone-900">
                                {sc.titre}
                              </h3>
                            </div>
                            {sc.objectif && (
                              <p className="text-xs sm:text-sm text-stone-500 mt-1">
                                {sc.objectif}
                              </p>
                            )}
                          </div>

                          {scLessons.length === 0 ? (
                            <p className="text-xs text-stone-400 italic px-1">
                              Aucun cours publié dans ce sous-chapitre pour le moment.
                            </p>
                          ) : (
                            <div className="flex flex-col gap-2.5">
                              {scLessons.map(renderLessonItem)}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {ungroupedCours.length > 0 && (
                      <div className="flex flex-col gap-2.5">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-stone-500 px-1">
                          Autres leçons du chapitre
                        </h3>
                        {ungroupedCours.map(renderLessonItem)}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {coursList.map(renderLessonItem)}
                  </div>
                )}

                {uniqueRessourcesInChapter.map((res: ChapitreRessourceApiItem) => (
                  <ChapitreItem
                    key={`res-${res.id}`}
                    title={res.titre}
                    type="pdf"
                    subtitle={`PDF · ${formatFileSize(res.taille_octets)}${
                      res.nombre_pages ? ` · ${res.nombre_pages} pages` : ''
                    }`}
                    onRead={() =>
                      handleReadPdf({
                        id: res.id,
                        title: res.titre,
                        description: res.description,
                        url: res.fichier_url,
                        fileSize: formatFileSize(res.taille_octets),
                      })
                    }
                    onClick={() =>
                      handleReadPdf({
                        id: res.id,
                        title: res.titre,
                        description: res.description,
                        url: res.fichier_url,
                        fileSize: formatFileSize(res.taille_octets),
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
                    href="/mon-suivi"
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 4. TAB: EXERCICES */}
      {activeTab === 'exercices' && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
              Exercices &amp; Entraînements du chapitre
            </h2>
            <span className="text-xs text-stone-500">
              {exercices.length} exercice{exercices.length > 1 ? 's' : ''} disponible{exercices.length > 1 ? 's' : ''}
            </span>
          </div>

          {exercices.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-stone-200/80 shadow-xs text-stone-500 text-sm">
              Les exercices pour ce chapitre seront mis en ligne très prochainement.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {exercices.map((ex) => (
                <div
                  key={ex.id}
                  className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#E75A24]/40 transition-all"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#236B48] flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-stone-900 text-base">{ex.titre}</h4>
                      <p className="text-xs text-stone-500 mt-0.5 line-clamp-2">
                        {ex.consignes}
                      </p>
                      <p className="text-[11px] text-stone-400 mt-1">
                        Type : <span className="font-semibold text-stone-600 uppercase">{ex.type}</span> · Difficulté :{' '}
                        <span className="font-semibold text-stone-700">{difficultyLabel(ex.difficulte)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                    {ex.soumission?.statut === 'corrige' && ex.soumission.note && (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
                        Note : {ex.soumission.note}/20
                      </span>
                    )}
                    {ex.soumission?.statut === 'envoye' && (
                      <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/60">
                        Envoyé
                      </span>
                    )}
                    <Link
                      href="/mon-suivi"
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white transition-all shadow-xs"
                    >
                      {ex.soumission ? 'Voir ma copie' : "Rendre l'exercice"}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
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
        </div>
      )}

      {/* 5. TAB: RESSOURCES */}
      {activeTab === 'ressources' && (
        <div className="flex flex-col gap-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 tracking-tight">
              Fiches PDF &amp; Annales à consulter
            </h2>
          </div>

          {totalRessourcesCount === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-stone-200/80 shadow-xs text-stone-500 text-sm">
              Aucune ressource supplémentaire pour ce chapitre.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {pdfCoursOnly.map((pdfCours) => (
                <div
                  key={`cours-pdf-${pdfCours.id}`}
                  className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#FBECE2] text-[#C85A2B] flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-stone-900 text-base">{pdfCours.titre}</h4>
                      {pdfCours.description && (
                        <p className="text-xs text-stone-500 mt-0.5">{pdfCours.description}</p>
                      )}
                      <span className="inline-block text-[11px] font-semibold text-stone-400 mt-1">
                        PDF DU COURS
                        {pdfCours.enseignant_nom ? ` · Par ${pdfCours.enseignant_nom}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        handleReadPdf({
                          title: pdfCours.titre,
                          description: pdfCours.description,
                          url: pdfCours.media_url,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-stone-700 bg-stone-100 hover:bg-[#FCEEE7] hover:text-[#C85A2B] active:scale-95 transition-all cursor-pointer"
                      title="Lire le document"
                    >
                      <BookOpen className="w-4 h-4 text-[#C85A2B]" />
                      <span>Lire</span>
                    </button>
                  </div>
                </div>
              ))}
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

      {/* 6. TAB: DISCUSSIONS */}
      {activeTab === 'discussions' && (
        <div className="flex flex-col gap-5 animate-in fade-in duration-200">
          <CourseComments
            coursId={firstCourseId}
            chapterTitle={chapitre.titre}
            subjectName={matiere.nom}
            onCountChange={setDiscussionsCount}
          />
        </div>
      )}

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

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[#EFECE6]/70 flex justify-center">
              {isLivePdfUrl(readingPdf.url) && readingPdf.url ? (
                <iframe
                  src={`${readingPdf.url.split('#')[0]}#toolbar=0&navpanes=0`}
                  title={readingPdf.title}
                  className="w-full min-h-[65vh] rounded-2xl bg-white border border-stone-200 shadow-sm"
                />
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
                      Téléchargez cette fiche pour réviser hors ligne avant vos exercices.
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
