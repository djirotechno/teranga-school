'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import DynamicWatermark from './DynamicWatermark';

interface PdfViewerProps {
  title: string;
  matiere?: string;
  size?: string;
  pagesCount?: number;
  url?: string | null;
  onDownload?: () => void;
  allowDownload?: boolean;
  heightClassName?: string;
}

function isLivePdfUrl(url?: string | null): url is string {
  if (!url) return false;
  return (
    url.startsWith('/api/uploads/') ||
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:')
  );
}

export default function PdfViewer({
  title,
  matiere = 'Général',
  size,
  pagesCount,
  url,
  onDownload,
  allowDownload = true,
  heightClassName = 'h-[68vh] min-h-[420px]',
}: PdfViewerProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [isShieldActive, setIsShieldActive] = useState(false);
  const hasLivePdf = isLivePdfUrl(url);

  // Protection Niveau 1 sur les documents en lecture seule (cours PDF non téléchargeables)
  useEffect(() => {
    if (allowDownload) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isBlocked =
        ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'p' || key === 'u')) ||
        e.key === 'PrintScreen' ||
        (e.metaKey && e.shiftKey && (key === '3' || key === '4' || key === '5'));
      if (isBlocked) {
        e.preventDefault();
        setIsShieldActive(true);
      }
    };

    const handleBlur = () => setIsShieldActive(true);
    const handleFocus = () => setIsShieldActive(false);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [allowDownload]);
  const totalPages = Math.max(1, pagesCount ?? 1);
  const iframeSrc = hasLivePdf
    ? allowDownload
      ? url
      : `${url.split('#')[0]}#toolbar=0&navpanes=0`
    : '';

  return (
    <div
      onContextMenu={(e) => {
        if (!allowDownload) e.preventDefault();
      }}
      className="flex flex-col w-full rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden select-none"
    >
      {/* Header toolbar */}
      <div className="flex items-center justify-between gap-2 p-3 border-b border-stone-100 bg-[#FAF7F2]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#FCEEE7] text-[#C85A2B] shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-bold text-stone-800 truncate">{title}</h4>
            <p className="text-[11px] text-stone-500 truncate">
              {matiere}
              {pagesCount ? ` · ${pagesCount} pages` : ''}
              {size ? ` · ${size}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!hasLivePdf && (
            <div className="flex items-center bg-stone-100 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(80, z - 10))}
                className="p-1 text-stone-600 hover:text-stone-900 rounded"
                title="Zoom arrière"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-medium px-1.5 text-stone-600">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(140, z + 10))}
                className="p-1 text-stone-600 hover:text-stone-900 rounded"
                title="Zoom avant"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {allowDownload && hasLivePdf && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:text-[#0F3833] hover:bg-stone-200/70 rounded-lg transition-colors"
              title="Ouvrir dans un nouvel onglet"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ouvrir</span>
            </a>
          )}

          {allowDownload && onDownload ? (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#C85A2B] bg-[#FCEEE7] hover:bg-[#E75A24] hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Télécharger"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Télécharger</span>
            </button>
          ) : allowDownload && hasLivePdf ? (
            <a
              href={url}
              download
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#C85A2B] bg-[#FCEEE7] hover:bg-[#E75A24] hover:text-white rounded-lg transition-colors"
              title="Télécharger le PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Télécharger</span>
            </a>
          ) : null}
        </div>
      </div>

      {/* Document Area */}
      {hasLivePdf ? (
        <div className="relative bg-stone-100/70 p-2 sm:p-3">
          <iframe
            src={iframeSrc}
            title={title}
            className={`w-full ${heightClassName} rounded-xl border border-stone-200 bg-white`}
          />
          <DynamicWatermark theme="light" />
          {!allowDownload && isShieldActive && (
            <div
              onClick={() => setIsShieldActive(false)}
              className="absolute inset-0 z-30 bg-stone-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-white gap-3 cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-[#E75A24]">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold">Document protégé masqué</p>
              <p className="text-xs text-stone-300 max-w-sm">
                Ce support de cours est en lecture seule. Cliquez ici pour revenir au document.
              </p>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="p-6 bg-stone-100/60 flex items-center justify-center min-h-[320px]">
            <div
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'center center' }}
              className="w-full max-w-md bg-white rounded-xl shadow-xs border border-stone-200 p-6 transition-transform text-center flex flex-col items-center justify-center gap-3"
            >
              <div className="w-12 h-12 rounded-xl bg-[#FCEEE7] text-[#C85A2B] flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <h5 className="font-bold text-stone-800 text-sm">{title}</h5>
              <p className="text-xs text-stone-500">
                Aucun fichier PDF n&apos;est encore attaché à ce cours. Utilisez « Modifier » pour importer un document.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between p-2.5 border-t border-stone-100 bg-white text-xs text-stone-600">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 hover:bg-stone-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Précédent</span>
            </button>
            <span className="font-medium">
              Page {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 hover:bg-stone-50 disabled:opacity-40"
            >
              <span>Suivant</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
