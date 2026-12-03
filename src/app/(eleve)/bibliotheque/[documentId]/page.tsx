'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Download,
  CheckCircle,
  BookMarked,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  FileText,
} from 'lucide-react';
import type { BibliothequeDetailApiDoc } from '@/types/pedagogie';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'PDF';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function isLivePdfUrl(url?: string | null): boolean {
  if (!url) return false;
  return url.startsWith('/api/uploads/') || url.startsWith('http://') || url.startsWith('https://');
}

export default function DocumentDetailPage() {
  const params = useParams();
  const documentId = decodeURIComponent((params?.documentId as string) || '').trim();

  const [doc, setDoc] = useState<BibliothequeDetailApiDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  useEffect(() => {
    if (!documentId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setNotFound(false);

    (async () => {
      try {
        const res = await fetch(`/api/bibliotheque/${encodeURIComponent(documentId)}`, {
          credentials: 'include',
        });
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json = await res.json();
        if (active && json.document) {
          setDoc(json.document);
        } else if (active) {
          setNotFound(true);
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
  }, [documentId]);

  const handleDownload = async () => {
    if (!doc) return;
    let targetUrl = doc.fichier_url;
    try {
      const res = await fetch(`/api/bibliotheque/${doc.id}/download`, {
        method: 'POST',
        credentials: 'include',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.fichier_url) targetUrl = json.fichier_url;
        setDoc((prev) =>
          prev
            ? { ...prev, telechargements_count: prev.telechargements_count + 1 }
            : prev
        );
      }
    } catch {
      // ignore network error
    }

    if (isLivePdfUrl(targetUrl)) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }

    const sizeLabel = formatFileSize(doc.taille_octets);
    setDownloadToast(`Téléchargement lancé : ${doc.titre} (${sizeLabel})`);
    setTimeout(() => {
      setDownloadToast(null);
    }, 3500);
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full pb-12">
        <Link
          href="/bibliotheque"
          className="inline-flex items-center gap-2 self-start px-3 py-2 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à la bibliothèque</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 border border-stone-200/80 shadow-xs flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement du document...</span>
        </div>
      </div>
    );
  }

  if (notFound || !doc) {
    return (
      <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full pb-12">
        <Link
          href="/bibliotheque"
          className="inline-flex items-center gap-2 self-start px-3 py-2 rounded-xl bg-white border border-stone-200/80 text-xs sm:text-sm font-semibold text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à la bibliothèque</span>
        </Link>
        <div className="bg-white rounded-3xl p-10 text-center border border-stone-200/80 shadow-xs flex flex-col items-center gap-4 max-w-xl mx-auto w-full">
          <FileText className="w-10 h-10 text-stone-300" />
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900">
            Document introuvable
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Ce document n’est pas disponible dans la bibliothèque.
          </p>
          <Link
            href="/bibliotheque"
            className="py-2.5 px-5 rounded-xl font-bold text-xs sm:text-sm bg-[#E75A24] hover:bg-[#D04D1B] text-white shadow-xs transition-all"
          >
            Explorer la bibliothèque
          </Link>
        </div>
      </div>
    );
  }

  const hasLivePdf = isLivePdfUrl(doc.fichier_url);
  const pagesCount = Math.max(1, doc.nombre_pages ?? 1);
  const sizeLabel = formatFileSize(doc.taille_octets);
  const formatLabel = doc.categorie.toUpperCase();

  return (
    <div className="flex flex-col gap-5 max-w-4xl mx-auto w-full pb-12">
      {/* Toast notification */}
      {downloadToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 bg-[#0F3833] text-white text-sm rounded-2xl shadow-xl border border-white/10">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{downloadToast}</span>
        </div>
      )}

      {/* Top navigation bar */}
      <div className="flex items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/bibliotheque"
            className="p-2 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors shrink-0"
            title="Retour à la bibliothèque"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-md"
                style={{
                  backgroundColor: doc.couleur_bg || '#FCEEE7',
                  color: doc.couleur_text || '#C85A2B',
                }}
              >
                {doc.matiere_nom}
              </span>
              <span className="text-xs text-stone-400">
                {formatLabel} · {sizeLabel}
                {doc.nombre_pages ? ` · ${doc.nombre_pages} pages` : ''}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-stone-900 truncate">
              {doc.titre}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!hasLivePdf && (
            <div className="hidden sm:flex items-center bg-stone-100 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(80, z - 10))}
                className="p-1.5 text-stone-600 hover:text-stone-900 rounded-lg hover:bg-white transition-colors"
                title="Zoom arrière"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold px-2 text-stone-600">
                {zoomLevel}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(140, z + 10))}
                className="p-1.5 text-stone-600 hover:text-stone-900 rounded-lg hover:bg-white transition-colors"
                title="Zoom avant"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          )}

          {hasLivePdf && (
            <a
              href={doc.fichier_url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs sm:text-sm font-semibold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Ouvrir</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#E75A24] hover:bg-[#d44f1c] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Télécharger</span>
          </button>
        </div>
      </div>

      {/* Document Viewer */}
      {hasLivePdf ? (
        <div className="bg-white rounded-3xl p-3 sm:p-4 border border-stone-200/80 shadow-xs flex flex-col gap-3">
          <iframe
            src={doc.fichier_url}
            title={doc.titre}
            className="w-full h-[75vh] rounded-2xl border border-stone-200 bg-stone-50"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-stone-500">
            <span>
              {doc.chapitre_titre ? `Chapitre : ${doc.chapitre_titre}` : doc.matiere_nom}
              {doc.enseignant_nom ? ` · Publié par ${doc.enseignant_nom}` : ''}
            </span>
            <span>
              {doc.telechargements_count} téléchargement{doc.telechargements_count > 1 ? 's' : ''}
            </span>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-center p-2 sm:p-6 bg-[#EFECE6]/60 rounded-3xl border border-stone-200/80">
            <div
              style={{ transform: `scale(${zoomLevel / 100})`, transformOrigin: 'top center' }}
              className="w-full max-w-2xl bg-white rounded-2xl shadow-md border border-stone-200/90 p-6 sm:p-10 transition-transform duration-150 flex flex-col gap-6"
            >
              <div className="border-b border-stone-200 pb-5 text-center">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-400">
                  République du Sénégal · Espace Élève Téranga S&apos;cool
                </p>
                <h2 className="text-xl sm:text-2xl font-black text-stone-900 mt-2">
                  {doc.titre}
                </h2>
                <p className="text-xs font-semibold text-[#C85A2B] mt-1">
                  {doc.matiere_nom}
                  {doc.chapitre_titre ? ` · ${doc.chapitre_titre}` : ''}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF7F2] border-l-4 border-[#C85A2B] text-xs sm:text-sm text-stone-700 leading-relaxed">
                <p className="font-semibold text-stone-900 mb-1">Résumé pédagogique</p>
                <p>
                  {doc.description ||
                    'Support pédagogique officiel préparé par nos enseignants pour la réussite au Baccalauréat.'}
                </p>
              </div>

              {doc.chapitre_slug && (
                <div className="flex items-center justify-between p-4 rounded-xl bg-stone-50 border border-stone-200/80 text-xs sm:text-sm">
                  <span className="text-stone-700 font-medium">
                    Ce document accompagne le chapitre « {doc.chapitre_titre} ».
                  </span>
                  <Link
                    href={`/matieres/${doc.matiere_slug}/${doc.chapitre_slug}`}
                    className="font-bold text-[#E75A24] hover:underline shrink-0 ml-3"
                  >
                    Voir le chapitre
                  </Link>
                </div>
              )}

              <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <BookMarked className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Conseil pour l&apos;examen : </span>
                  Téléchargez cette fiche pour la réviser hors ligne et vous entraîner sur les exercices associés.
                </div>
              </div>

              <div className="pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-400">
                <span>
                  Page {currentPage} sur {pagesCount}
                </span>
                <span>
                  {doc.enseignant_nom ? `Par ${doc.enseignant_nom} · ` : ''}
                  {doc.telechargements_count} téléchargement{doc.telechargements_count > 1 ? 's' : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom pagination */}
          <div className="flex items-center justify-between bg-white px-5 py-3 rounded-2xl border border-stone-200/80 shadow-xs">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Page précédente</span>
            </button>

            <span className="text-xs sm:text-sm text-stone-600 font-semibold">
              Page {currentPage} sur {pagesCount}
            </span>

            <button
              type="button"
              disabled={currentPage >= pagesCount}
              onClick={() => setCurrentPage((p) => Math.min(pagesCount, p + 1))}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <span>Page suivante</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
