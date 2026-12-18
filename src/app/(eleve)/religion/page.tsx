'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Moon,
  BookOpen,
  HeartHandshake,
  Sparkles,
  Clock,
  ArrowRight,
  Mic,
  Library,
  Video,
  Layers,
  Bell,
  CheckCircle2,
  Loader2,
  FileText,
} from 'lucide-react';
import type { MatiereCatalogItem } from '@/types/pedagogie';
import { isReligionMatiere } from '@/lib/constants/religion';

interface ReligionDocumentItem {
  id: string;
  titre: string;
  description: string | null;
  matiere_nom: string | null;
  categorie: string;
  nombre_pages: number | null;
}

const FALLBACK_MODULES = [
  {
    id: 'education-islamique',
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
    id: 'education-chretienne',
    title: 'Éducation chrétienne',
    categoryLabel: 'Christianisme',
    description:
      'Découverte des textes bibliques, vie communautaire, sens de l’engagement et repères spirituels.',
    themes: ['Textes & paraboles', 'Histoire & foi', 'Service & fraternité'],
    badgeStyle: 'bg-[#E6F0FA] text-[#1D63B8] border-[#D0E2F7]',
    iconBg: 'bg-[#E6F0FA]',
    iconColor: 'text-[#1D63B8]',
    icon: BookOpen,
  },
  {
    id: 'valeurs-teranga',
    title: 'Valeurs, Éthique & Vivre-ensemble',
    categoryLabel: 'Vivre-ensemble',
    description:
      'Dialogue interreligieux, respect mutuel, civisme et esprit de Téranga au Sénégal et en Afrique de l’Ouest.',
    themes: ['Dialogue & tolérance', 'Respect & solidarité', 'Citoyenneté'],
    badgeStyle: 'bg-[#FBECE2] text-[#C85A2B] border-[#F4DACB]',
    iconBg: 'bg-[#FBECE2]',
    iconColor: 'text-[#C85A2B]',
    icon: HeartHandshake,
  },
];

export default function ReligionPage() {
  const [matieres, setMatieres] = useState<MatiereCatalogItem[]>([]);
  const [documents, setDocuments] = useState<ReligionDocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notifiedIds, setNotifiedIds] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [res, docsRes] = await Promise.all([
          fetch('/api/matieres', {
            credentials: 'include',
            cache: 'no-store',
          }),
          fetch('/api/bibliotheque', {
            credentials: 'include',
            cache: 'no-store',
          }).catch(() => null),
        ]);
        if (!res.ok) {
          if (active) {
            setLoadError('Impossible de charger les cours de religion pour le moment.');
          }
          return;
        }
        const json = (await res.json()) as { matieres?: MatiereCatalogItem[] };
        const religionMatieres = (json.matieres ?? []).filter(isReligionMatiere);
        if (!active) return;

        setMatieres(religionMatieres);
        const initialNotified: Record<string, boolean> = {};
        for (const m of religionMatieres) {
          if (m.isNotified) initialNotified[m.id] = true;
        }
        setNotifiedIds(initialNotified);

        if (docsRes && docsRes.ok) {
          const docsJson = (await docsRes.json().catch(() => ({}))) as {
            documents?: ReligionDocumentItem[];
          };
          const religionDocs = (docsJson.documents ?? []).filter((d) =>
            isReligionMatiere({ nom: d.matiere_nom })
          );
          if (active) setDocuments(religionDocs);
        }
      } catch {
        if (active) {
          setLoadError('Erreur réseau lors du chargement des cours.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleNotify = async (matiere: MatiereCatalogItem) => {
    try {
      const res = await fetch(`/api/matieres/${matiere.id}/notify`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return;
      setNotifiedIds((prev) => ({ ...prev, [matiere.id]: true }));
      showToast(`Tu seras prévenu dès la publication de ${matiere.nom}.`);
    } catch {
      // ignore
    }
  };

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
              Éducation religieuse &amp; vivre-ensemble
            </h1>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed">
              Cours vidéo, fiches PDF et échanges encadrés par nos enseignants autour des
              repères religieux, des textes fondamentaux et des valeurs de Téranga.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/bibliotheque"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <Library className="w-4 h-4" />
              <span>Bibliothèque</span>
            </Link>
            <Link
              href="/forum"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
            >
              <Mic className="w-4 h-4" />
              <span>Poser une question</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Contenu dynamique depuis /api/matieres */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-stone-500 gap-2.5">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span className="text-sm font-medium">Chargement des parcours religieux...</span>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl bg-white border border-red-200 p-6 text-sm text-red-700">
          {loadError}
        </div>
      ) : matieres.length > 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {matieres.map((mat) => {
            const isAvailable = mat.statut === 'disponible';
            const isNotified = Boolean(notifiedIds[mat.id]);
            const bgColor = mat.couleur_bg || '#EBF4EE';
            const textColor = mat.couleur_text || '#236B48';
            const borderColor = mat.couleur_border || '#D9EADB';

            return (
              <article
                key={mat.id}
                className="flex flex-col justify-between bg-white rounded-3xl p-6 border border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-md transition-shadow"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center border"
                      style={{
                        backgroundColor: bgColor,
                        color: textColor,
                        borderColor,
                      }}
                    >
                      <Moon className="w-5 h-5" />
                    </div>
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
                      style={{
                        backgroundColor: bgColor,
                        color: textColor,
                        borderColor,
                      }}
                    >
                      {mat.niveau_cible || 'Tous niveaux'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-stone-900">{mat.nom}</h2>
                    {mat.description && (
                      <p className="text-sm text-stone-600 leading-relaxed">
                        {mat.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 text-xs font-medium text-stone-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#0F3833]" />
                      {mat.chaptersCount} chapitre{mat.chaptersCount > 1 ? 's' : ''}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-[#E75A24]" />
                      {mat.videosCount} vidéo{mat.videosCount > 1 ? 's' : ''}
                    </span>
                  </div>

                  {mat.previewChapters.length > 0 && (
                    <ul className="space-y-2 pt-1">
                      {mat.previewChapters.map((chap) => (
                        <li
                          key={chap}
                          className="flex items-center gap-2 text-xs font-medium text-stone-700"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#E75A24] shrink-0" />
                          <span className="truncate">{chap}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-stone-100">
                  {isAvailable ? (
                    <Link
                      href={`/matieres/${mat.slug}`}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold transition-colors"
                    >
                      <span>Accéder aux cours</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleNotify(mat)}
                      disabled={isNotified}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${
                        isNotified
                          ? 'bg-[#EBF4EE] text-[#236B48] cursor-default'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
                      }`}
                    >
                      {isNotified ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Alerte activée</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-4 h-4" />
                          <span>Être prévenu</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* Vitrine d'attente tant qu'aucune matière Religion n'est encore créée en base */
        <section className="space-y-4">
          <div className="rounded-2xl bg-white border border-stone-200/80 px-5 py-4 flex items-center gap-3 text-sm text-stone-600">
            <Clock className="w-4 h-4 text-[#E75A24] shrink-0" />
            <span>
              Les premiers cours et chapitres publiés par nos enseignants dans la matière{' '}
              <strong className="text-stone-900">Religion</strong> apparaîtront
              automatiquement ici.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {FALLBACK_MODULES.map((mod) => {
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
                      Bientôt disponible
                    </span>
                    <Link
                      href="/forum"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E75A24] hover:text-[#D04D1B] transition-colors"
                    >
                      <span>Échanger</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {documents.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-stone-900">
              Documents &amp; fiches Religion
            </h2>
            <span className="text-xs font-semibold text-stone-500">
              {documents.length} document{documents.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {documents.map((doc) => (
              <Link
                key={doc.id}
                href={`/bibliotheque/${doc.id}`}
                className="flex flex-col justify-between bg-white rounded-2xl p-5 border border-stone-200/70 hover:border-[#E75A24]/40 hover:shadow-sm transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#236B48] bg-[#EBF4EE] px-2.5 py-1 rounded-full">
                      <FileText className="w-3.5 h-3.5" />
                      {doc.categorie?.toUpperCase() || 'PDF'}
                    </span>
                    {doc.nombre_pages ? (
                      <span className="text-xs text-stone-400">
                        {doc.nombre_pages} page{doc.nombre_pages > 1 ? 's' : ''}
                      </span>
                    ) : null}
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
                  <span>Consulter le document</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-5 py-3 rounded-2xl shadow-lg text-sm font-medium">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
