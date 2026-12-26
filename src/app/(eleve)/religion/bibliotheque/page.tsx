'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Search,
  FileText,
  BookOpen,
  X,
  Moon,
} from 'lucide-react';
import { PdfViewerModal, type PdfModalFile } from '@/components/media/PdfViewerModal';
import {
  RELIGION_PARCOURS_OPTIONS,
  formatReligionCategoryLabel,
  type ReligionCategorie,
} from '@/lib/constants/religion';

interface ReligionDocumentItem {
  id: string;
  titre: string;
  categorie: ReligionCategorie;
  description: string;
  fichier_url: string;
  taille_octets: number;
  nombre_pages: number | null;
  auteur_nom: string | null;
  created_at: string;
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'PDF';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function categoryLabel(cat: ReligionCategorie): string {
  return formatReligionCategoryLabel(cat);
}

export default function ReligionBibliothequePage() {
  const [documents, setDocuments] = useState<ReligionDocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCat, setActiveCat] = useState<'tous' | ReligionCategorie>('tous');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewerFile, setViewerFile] = useState<PdfModalFile | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/religion/bibliotheque', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok) {
          if (active) setDocuments([]);
          return;
        }
        const json = await res.json();
        if (active) {
          setDocuments((json.documents as ReligionDocumentItem[]) ?? []);
        }
      } catch {
        if (active) setDocuments([]);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (activeCat !== 'tous' && doc.categorie !== activeCat) return false;
      if (!q) return true;
      return (
        doc.titre.toLowerCase().includes(q) ||
        doc.description.toLowerCase().includes(q) ||
        categoryLabel(doc.categorie).toLowerCase().includes(q)
      );
    });
  }, [documents, activeCat, searchQuery]);

  return (
    <div className="flex flex-col gap-5 max-w-5xl mx-auto w-full pb-12 select-none sm:select-auto">
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <Link
          href="/religion"
          className="p-2.5 rounded-2xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-colors shrink-0"
          title="Retour à l'espace Religion"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex flex-col gap-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#236B48]">
            <Moon className="w-3.5 h-3.5" />
            <span>Espace Religion &amp; Valeurs</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Bibliothèque Religion
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Consulte les ouvrages, fiches et ressources PDF dédiés à l&apos;éducation islamique et aux valeurs.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative flex items-center w-full bg-white rounded-2xl border border-stone-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.02)] px-4 py-3 focus-within:border-stone-400">
        <Search className="w-5 h-5 text-stone-400 shrink-0 mr-3 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Rechercher un document dans la bibliothèque Religion..."
          className="w-full bg-transparent text-stone-800 placeholder-stone-400 text-sm focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="p-1 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'tous' as const, label: 'Tout' },
            ...RELIGION_PARCOURS_OPTIONS.map((opt) => ({
              id: opt.value,
              label: opt.label,
            })),
          ]
        ).map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCat(cat.id)}
            className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
              activeCat === cat.id
                ? 'bg-[#0F3833] text-white font-semibold shadow-xs'
                : 'bg-[#EAE4D9]/80 text-stone-600 hover:bg-[#EAE4D9] hover:text-stone-900'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Document list */}
      <div className="flex flex-col gap-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-4 sm:p-4.5 border border-stone-200/70 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="flex items-center gap-4 flex-1">
                <div className="w-11 h-11 rounded-xl bg-stone-200/70 shrink-0" />
                <div className="space-y-2 flex-1 max-w-md">
                  <div className="h-4 w-2/3 rounded-lg bg-stone-200/70" />
                  <div className="h-3 w-1/3 rounded-lg bg-stone-100" />
                </div>
              </div>
              <div className="h-9 w-20 rounded-xl bg-stone-100 shrink-0" />
            </div>
          ))
        ) : filteredDocuments.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 border border-stone-200/70 text-center flex flex-col items-center justify-center gap-3 text-stone-500">
            <FileText className="w-10 h-10 text-stone-300" />
            <p className="text-sm font-bold text-stone-800">
              {searchQuery.trim() || activeCat !== 'tous'
                ? 'Aucun document ne correspond à votre recherche.'
                : 'Pas de document disponible'}
            </p>
            {(searchQuery.trim() || activeCat !== 'tous') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCat('tous');
                }}
                className="text-xs text-[#E75A24] font-semibold underline underline-offset-4 cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            )}
          </div>
        ) : (
          filteredDocuments.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl p-4 sm:p-4.5 border border-stone-200/70 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-center justify-between gap-3 sm:gap-4 hover:border-stone-300 hover:shadow-xs transition-all"
            >
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#EBF4EE] flex items-center justify-center shrink-0 text-[#236B48]">
                  <FileText className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.8} />
                </div>
                <div className="flex flex-col min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-stone-900 tracking-tight truncate sm:whitespace-normal">
                    {doc.titre}
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {categoryLabel(doc.categorie)} · PDF · {formatFileSize(doc.taille_octets)}
                    {doc.nombre_pages ? ` · ${doc.nombre_pages} pages` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setViewerFile({
                    url: doc.fichier_url,
                    title: doc.titre,
                    matiere: categoryLabel(doc.categorie),
                    size: formatFileSize(doc.taille_octets),
                    allowDownload: false,
                  })
                }
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl text-stone-700 bg-stone-100 hover:bg-[#EBF4EE] hover:text-[#236B48] active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <BookOpen className="w-4 h-4 text-[#236B48]" />
                <span>Lire</span>
              </button>
            </div>
          ))
        )}
      </div>

      {/* Lecteur PDF en ligne */}
      <PdfViewerModal file={viewerFile} onClose={() => setViewerFile(null)} />
    </div>
  );
}
