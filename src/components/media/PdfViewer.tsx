'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  BookOpen,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  FileText,
  ShieldAlert,
  Loader2,
  AlertCircle,
  Maximize2,
  Minimize2,
  RotateCcw,
} from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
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

export function isLivePdfUrl(url?: string | null): url is string {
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
  heightClassName = 'h-[68dvh] min-h-[400px]',
}: PdfViewerProps) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(Math.max(1, pagesCount ?? 1));
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(100);
  const [isLoadingDoc, setIsLoadingDoc] = useState<boolean>(false);
  const [isRenderingPage, setIsRenderingPage] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fallbackBlobUrl, setFallbackBlobUrl] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isShieldActive, setIsShieldActive] = useState<boolean>(false);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportBoxRef = useRef<HTMLDivElement | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);

  const hasLivePdf = isLivePdfUrl(url);

  // Observer la largeur du conteneur pour ajuster le rendu mobile/desktop
  useEffect(() => {
    const el = viewportBoxRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(240, Math.floor(el.clientWidth - 24));
      setContainerWidth(next);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen]);

  // Fermer le mode plein écran avec Échap
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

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

  // Charger le document PDF avec pdfjs-dist (fallback natif iframe si pdfjs échoue)
  const loadPdfDocument = useCallback(async (targetUrl: string, signal: AbortSignal) => {
    setIsLoadingDoc(true);
    setLoadError(null);
    setPdfDoc(null);
    setFallbackBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setCurrentPage(1);

    try {
      const isSameOrigin =
        targetUrl.startsWith('/') ||
        (typeof window !== 'undefined' && targetUrl.startsWith(window.location.origin));

      const response = await fetch(targetUrl, {
        credentials: isSameOrigin ? 'include' : 'omit',
        signal,
      });
      if (!response.ok) {
        throw new Error(`Impossible de charger le document (HTTP ${response.status}).`);
      }

      const arrayBuffer = await response.arrayBuffer();
      if (signal.aborted) return;

      if (arrayBuffer.byteLength === 0) {
        throw new Error('Le fichier PDF est vide.');
      }

      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

        // Copier le buffer avant transfert au worker afin de pouvoir basculer sur le fallback si besoin
        const pdfBytes = new Uint8Array(arrayBuffer.slice(0));
        const loadingTask = pdfjs.getDocument({
          data: pdfBytes,
          useSystemFonts: true,
        });

        const doc = await loadingTask.promise;
        if (signal.aborted) {
          await loadingTask.destroy().catch(() => {});
          return;
        }

        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      } catch (pdfjsErr) {
        if (signal.aborted) return;
        console.warn('[PdfViewer] pdfjs fallback to native viewer:', pdfjsErr);
        const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
        const objectUrl = URL.createObjectURL(blob);
        setFallbackBlobUrl(objectUrl);
      }
    } catch (err) {
      if (signal.aborted) return;
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Impossible d’afficher ce document PDF.';
      setLoadError(msg);
    } finally {
      if (!signal.aborted) {
        setIsLoadingDoc(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!hasLivePdf || !url) {
      setPdfDoc(null);
      setLoadError(null);
      setNumPages(Math.max(1, pagesCount ?? 1));
      return;
    }

    const controller = new AbortController();
    loadPdfDocument(url, controller.signal);

    return () => {
      controller.abort();
    };
  }, [hasLivePdf, url, pagesCount, loadPdfDocument]);

  // Nettoyer l'instance PDFDocumentProxy et le Blob URL au démontage / changement
  useEffect(() => {
    return () => {
      if (pdfDoc) {
        pdfDoc.cleanup().catch(() => {});
      }
    };
  }, [pdfDoc]);

  useEffect(() => {
    return () => {
      if (fallbackBlobUrl) {
        URL.revokeObjectURL(fallbackBlobUrl);
      }
    };
  }, [fallbackBlobUrl]);

  // Rendre la page courante sur le canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || containerWidth <= 0) return;

    let cancelled = false;
    setIsRenderingPage(true);

    (async () => {
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore
          }
          renderTaskRef.current = null;
        }

        const page = await pdfDoc.getPage(currentPage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(2.2, containerWidth / baseViewport.width);
        const displayScale = Math.max(0.4, fitScale * (zoom / 100));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const viewport = page.getViewport({ scale: displayScale });
        const outputViewport = page.getViewport({ scale: displayScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(outputViewport.width);
        canvas.height = Math.floor(outputViewport.height);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport: outputViewport,
        });
        renderTaskRef.current = renderTask;

        await renderTask.promise;
        renderTaskRef.current = null;
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== 'RenderingCancelledException' && !cancelled) {
          console.error('[PdfViewer render]', err);
        }
      } finally {
        if (!cancelled) {
          setIsRenderingPage(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, currentPage, zoom, containerWidth]);

  const handlePrevPage = () => setCurrentPage((p) => Math.max(1, p - 1));
  const handleNextPage = () => setCurrentPage((p) => Math.min(numPages, p + 1));

  const wrapperClasses = isFullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-white select-none'
    : 'flex flex-col w-full rounded-2xl bg-white border border-stone-200 shadow-sm overflow-hidden select-none';

  return (
    <div
      onContextMenu={(e) => {
        if (!allowDownload) e.preventDefault();
      }}
      className={wrapperClasses}
    >
      {/* Header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 sm:p-3 border-b border-stone-100 bg-[#FAF7F2] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="p-1.5 rounded-lg bg-[#FCEEE7] text-[#C85A2B] shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-bold text-stone-800 truncate">{title}</h4>
            <p className="text-[11px] text-stone-500 truncate">
              {matiere}
              {numPages ? ` · ${numPages} page${numPages > 1 ? 's' : ''}` : ''}
              {size ? ` · ${size}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Zoom controls */}
          <div className="flex items-center bg-stone-100 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(60, z - 15))}
              className="p-1.5 text-stone-600 hover:text-stone-900 rounded cursor-pointer"
              title="Zoom arrière"
              aria-label="Zoom arrière"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              className="text-[11px] font-semibold px-1.5 text-stone-700 hover:text-[#0F3833] cursor-pointer"
              title="Réinitialiser le zoom"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(200, z + 15))}
              className="p-1.5 text-stone-600 hover:text-stone-900 rounded cursor-pointer"
              title="Zoom avant"
              aria-label="Zoom avant"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fullscreen toggle */}
          {hasLivePdf && (
            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              className="p-1.5 text-stone-600 hover:text-[#0F3833] hover:bg-stone-200/70 rounded-lg transition-colors cursor-pointer"
              title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
              aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Download button (only if allowed) */}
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

      {/* Document Canvas Area */}
      {hasLivePdf ? (
        <>
          <div
            ref={viewportBoxRef}
            className={`relative bg-stone-100/80 overflow-auto flex justify-center items-start p-3 ${
              isFullscreen ? 'flex-1' : heightClassName
            }`}
          >
            {isLoadingDoc ? (
              <div className="my-auto flex flex-col items-center justify-center gap-2.5 text-stone-500 py-12">
                <Loader2 className="w-7 h-7 animate-spin text-[#E75A24]" />
                <span className="text-xs sm:text-sm font-medium">
                  Chargement du document PDF...
                </span>
              </div>
            ) : loadError ? (
              <div className="my-auto max-w-sm bg-white rounded-2xl border border-red-200 p-6 text-center space-y-3 shadow-xs">
                <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 mx-auto flex items-center justify-center">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-stone-900">Lecture impossible</p>
                <p className="text-xs text-stone-500">{loadError}</p>
                <button
                  type="button"
                  onClick={() => {
                    if (url) {
                      const c = new AbortController();
                      loadPdfDocument(url, c.signal);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F3833] text-white text-xs font-semibold hover:bg-[#0B2B27] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réessayer</span>
                </button>
              </div>
            ) : fallbackBlobUrl ? (
              <iframe
                src={allowDownload ? fallbackBlobUrl : `${fallbackBlobUrl}#toolbar=0&navpanes=0`}
                title={title}
                className="w-full h-full min-h-[420px] rounded-xl border border-stone-200 bg-white"
              />
            ) : (
              <div className="relative inline-block shadow-md rounded-lg overflow-hidden bg-white">
                <canvas ref={canvasRef} className="block" />
                {isRenderingPage && (
                  <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-xs rounded-lg px-2 py-1 flex items-center gap-1.5 text-[11px] text-stone-600 shadow-xs">
                    <Loader2 className="w-3 h-3 animate-spin text-[#E75A24]" />
                    <span>Rendu...</span>
                  </div>
                )}
              </div>
            )}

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

          {/* Pagination Footer */}
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-stone-100 bg-white text-xs text-stone-700 shrink-0">
            <button
              type="button"
              disabled={currentPage <= 1 || isLoadingDoc}
              onClick={handlePrevPage}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Précédent</span>
            </button>

            <span className="font-semibold text-stone-700">
              Page {currentPage} / {numPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= numPages || isLoadingDoc}
              onClick={handleNextPage}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Suivant</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      ) : (
        <div className="p-6 bg-stone-100/60 flex items-center justify-center min-h-[280px]">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xs border border-stone-200 p-6 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#FCEEE7] text-[#C85A2B] flex items-center justify-center">
              <FileText className="w-6 h-6" />
            </div>
            <h5 className="font-bold text-stone-800 text-sm">{title}</h5>
            <p className="text-xs text-stone-500">
              Aucun fichier PDF n&apos;est encore attaché à ce document.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
