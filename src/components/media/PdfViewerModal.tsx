'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import PdfViewer from './PdfViewer';

export interface PdfModalFile {
  url: string;
  title: string;
  matiere?: string;
  size?: string;
  allowDownload?: boolean;
}

interface PdfViewerModalProps {
  file: PdfModalFile | null;
  onClose: () => void;
}

export function isPdfFile(url?: string | null, format?: string | null): boolean {
  if (format && format.trim().toLowerCase() === 'pdf') return true;
  if (!url) return false;
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return clean.endsWith('.pdf');
}

export function PdfViewerModal({ file, onClose }: PdfViewerModalProps) {
  useEffect(() => {
    if (!file) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [file, onClose]);

  if (!file) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative w-full max-w-4xl max-h-[94dvh] flex flex-col z-10 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le lecteur PDF"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 hover:bg-white text-stone-700 text-xs font-semibold shadow-md cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Fermer</span>
          </button>
        </div>

        <PdfViewer
          title={file.title}
          matiere={file.matiere ?? 'Document PDF'}
          size={file.size}
          url={file.url}
          allowDownload={file.allowDownload ?? true}
          heightClassName="h-[74dvh] min-h-[360px]"
        />
      </div>
    </div>
  );
}

export default PdfViewerModal;
