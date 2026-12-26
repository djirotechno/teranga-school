'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Film,
  FileText,
  Trash2,
  Loader2,
  X,
  Upload,
  Eye,
  Moon,
} from 'lucide-react';
import type { PublicationStatus } from '@/types/pedagogie';
import { uploadMediaFile, type UploadProgressInfo } from '@/lib/upload-client';
import {
  RELIGION_PARCOURS_OPTIONS,
  formatReligionCategoryLabel,
  type ReligionCategorie,
} from '@/lib/constants/religion';
import { captureVideoThumbnail } from '@/lib/utils/video-thumbnail';
import { VideoPlayer } from '@/components/media/VideoPlayer';
import PdfViewer from '@/components/media/PdfViewer';

interface AdminReligionContent {
  id: string;
  titre: string;
  type: 'video' | 'document';
  categorie: ReligionCategorie;
  description: string;
  fichier_url: string;
  thumbnail_url?: string | null;
  taille_octets: number;
  nombre_pages: number | null;
  duree_secondes: number;
  statut: PublicationStatus;
  auteur_nom: string;
  created_at: string;
}

const STATUS_BADGES: Record<PublicationStatus, { label: string; className: string }> = {
  publie: {
    label: 'Publié',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
  },
  brouillon: {
    label: 'Brouillon',
    className: 'bg-amber-50 text-amber-800 border border-amber-200/80',
  },
  archive: {
    label: 'Archivé',
    className: 'bg-stone-100 text-stone-600 border border-stone-200',
  },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-SN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function categoryLabel(cat: ReligionCategorie): string {
  return formatReligionCategoryLabel(cat);
}

interface AdminReligionTabProps {
  onNotify: (text: string, error?: boolean) => void;
}

export function AdminReligionTab({ onNotify }: AdminReligionTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const [items, setItems] = useState<AdminReligionContent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<AdminReligionContent | null>(null);

  // Create modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [type, setType] = useState<'video' | 'document'>('video');
  const [categorie, setCategorie] = useState<ReligionCategorie>('lecture');
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [statut, setStatut] = useState<PublicationStatus>('publie');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [detectedSeconds, setDetectedSeconds] = useState<number>(0);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressInfo | null>(null);
  const [saving, setSaving] = useState(false);

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/religion', {
        credentials: 'include',
        cache: 'no-store',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json.error ?? 'Impossible de charger les contenus Religion.', true);
        return;
      }
      setItems((json.contenus as AdminReligionContent[]) ?? []);
    } finally {
      setIsLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const resetForm = () => {
    setType('video');
    setCategorie('islam');
    setTitre('');
    setDescription('');
    setStatut('publie');
    setSelectedFile(null);
    setThumbnailFile(null);
    setDetectedSeconds(0);
    setUploadProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (thumbInputRef.current) thumbInputRef.current.value = '';
    setIsModalOpen(false);
  };

  const handleFileChange = (file: File | null) => {
    setDetectedSeconds(0);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (type === 'video' && !['mp4', 'webm'].includes(ext)) {
      onNotify('Format vidéo non pris en charge (MP4 ou WEBM uniquement).', true);
      return;
    }
    if (type === 'document' && ext !== 'pdf') {
      onNotify('Format de document non pris en charge (PDF uniquement).', true);
      return;
    }
    setSelectedFile(file);

    if (type === 'video') {
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        if (Number.isFinite(vid.duration) && vid.duration > 0) {
          setDetectedSeconds(Math.round(vid.duration));
        }
        URL.revokeObjectURL(url);
      };
      vid.onerror = () => URL.revokeObjectURL(url);
      vid.src = url;

      if (!thumbnailFile) {
        void captureVideoThumbnail(file).then((autoThumb) => {
          if (autoThumb) setThumbnailFile((prev) => prev ?? autoThumb);
        });
      }
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titre.trim()) return;
    if (!selectedFile) {
      onNotify('Veuillez sélectionner un fichier vidéo ou PDF.', true);
      return;
    }

    setSaving(true);
    setUploadProgress(null);
    try {
      const bucket = type === 'video' ? 'cours-videos' : 'bibliotheque-pdf';
      const uploaded = await uploadMediaFile({
        file: selectedFile,
        bucket,
        prefix: `religion/${categorie}`,
        onProgress: (info) => setUploadProgress(info),
      });

      let uploadedThumbUrl: string | null = null;
      if (type === 'video' && thumbnailFile) {
        const uploadedThumb = await uploadMediaFile({
          file: thumbnailFile,
          bucket: 'avatars',
          prefix: `thumbnails/religion/${categorie}`,
        });
        uploadedThumbUrl = uploadedThumb.url;
      }

      const res = await fetch('/api/admin/religion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          titre: titre.trim(),
          type,
          categorie,
          description: description.trim(),
          fichier_url: uploaded.url,
          thumbnail_url: uploadedThumbUrl,
          taille_octets: uploaded.size,
          duree_secondes: type === 'video' ? detectedSeconds : 0,
          statut,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json.error ?? "Impossible d'ajouter ce contenu.", true);
        return;
      }

      onNotify(`Contenu Religion « ${titre.trim()} » ajouté !`);
      resetForm();
      await loadItems();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Erreur pendant l'envoi du fichier.",
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, nextStatut: PublicationStatus) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/religion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id, statut: nextStatut }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json.error ?? 'Mise à jour impossible.', true);
        return;
      }
      onNotify(`Statut mis à jour : ${STATUS_BADGES[nextStatut].label}.`);
      await loadItems();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: AdminReligionContent) => {
    if (!window.confirm(`Supprimer définitivement « ${item.titre} » de l'espace Religion ?`)) {
      return;
    }
    setBusyId(item.id);
    try {
      const res = await fetch('/api/admin/religion', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: item.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        onNotify(json.error ?? 'Suppression impossible.', true);
        return;
      }
      onNotify(`« ${item.titre} » supprimé.`);
      await loadItems();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#0F3833] flex items-center gap-2">
            <Moon className="w-4 h-4 text-[#236B48]" />
            <span>Contenus de l&apos;espace Religion ({items.length})</span>
          </h2>
          <p className="text-xs text-stone-500">
            Les vidéos et documents ajoutés ici sont visibles uniquement dans l&apos;espace Religion des élèves.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter un contenu Religion</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] overflow-hidden">
        {isLoading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
            <span>Chargement des contenus Religion...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Moon className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm text-stone-500">
              Aucun contenu Religion publié pour le moment.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-[#0F3833] text-white text-xs font-semibold hover:bg-[#184540] cursor-pointer"
            >
              Ajouter le premier contenu
            </button>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      item.type === 'video'
                        ? 'bg-[#FBECE2] text-[#C85A2B]'
                        : 'bg-[#EBF4EE] text-[#236B48]'
                    }`}
                  >
                    {item.type === 'video' ? (
                      <Film className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <h3 className="font-bold text-stone-900 text-sm sm:text-base truncate">
                        {item.titre}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_BADGES[item.statut].className}`}
                      >
                        {STATUS_BADGES[item.statut].label}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF4EE] text-[#236B48]">
                        {categoryLabel(item.categorie)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {item.type === 'video' ? 'Vidéo' : 'Document PDF'} ·{' '}
                      {formatFileSize(item.taille_octets)} · {formatDate(item.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F3833]/10 hover:bg-[#0F3833] text-[#0F3833] hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Voir</span>
                  </button>
                  <select
                    disabled={busyId === item.id}
                    value={item.statut}
                    onChange={(e) =>
                      handleStatusChange(item.id, e.target.value as PublicationStatus)
                    }
                    className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="publie">Publié</option>
                    <option value="brouillon">Brouillon</option>
                    <option value="archive">Archivé</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item)}
                    className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Supprimer ce contenu"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal d'ajout */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs"
          onClick={() => !saving && resetForm()}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#0F3833]">
                  Nouveau contenu Religion
                </h3>
                <p className="text-xs text-stone-500">
                  Visible uniquement dans l&apos;espace Religion des élèves.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={resetForm}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              {/* Type */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setType('video');
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 text-xs sm:text-sm font-bold cursor-pointer ${
                    type === 'video'
                      ? 'border-[#E75A24] bg-[#FFF5F0] text-[#E75A24]'
                      : 'border-stone-200 text-stone-600'
                  }`}
                >
                  <Film className="w-4 h-4" />
                  <span>Vidéo</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setType('document');
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 text-xs sm:text-sm font-bold cursor-pointer ${
                    type === 'document'
                      ? 'border-[#E75A24] bg-[#FFF5F0] text-[#E75A24]'
                      : 'border-stone-200 text-stone-600'
                  }`}
                >
                  <FileText className="w-4 h-4" />
                  <span>Document PDF</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Parcours
                  </label>
                  <select
                    value={categorie}
                    disabled={saving}
                    onChange={(e) => setCategorie(e.target.value as ReligionCategorie)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-white text-sm focus:outline-none focus:border-[#E75A24]"
                  >
                    {RELIGION_PARCOURS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={statut}
                    disabled={saving}
                    onChange={(e) => setStatut(e.target.value as PublicationStatus)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 bg-white text-sm focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="publie">Publié</option>
                    <option value="brouillon">Brouillon</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Titre *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  disabled={saving}
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  placeholder="Ex. Les fondements de l'éthique en Islam"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Description (optionnel)
                </label>
                <textarea
                  rows={3}
                  disabled={saving}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Présentation courte du contenu..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Fichier {type === 'video' ? '(MP4 / WEBM)' : '(PDF)'} *
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  disabled={saving}
                  accept={type === 'video' ? 'video/mp4,video/webm' : 'application/pdf'}
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-stone-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#FAF8F4] file:text-[#0F3833] hover:file:bg-[#EAE3D6] cursor-pointer"
                />
                {selectedFile && (
                  <p className="text-[11px] text-stone-500 mt-1">
                    {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </p>
                )}
              </div>

              {type === 'video' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Miniature vidéo (optionnel — JPG, PNG ou WEBP)
                  </label>
                  <input
                    ref={thumbInputRef}
                    type="file"
                    disabled={saving}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setThumbnailFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-stone-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#FAF8F4] file:text-[#0F3833] hover:file:bg-[#EAE3D6] cursor-pointer"
                  />
                  {thumbnailFile && (
                    <p className="text-[11px] text-emerald-700 mt-1">
                      Miniature prête : {thumbnailFile.name} ({formatFileSize(thumbnailFile.size)})
                    </p>
                  )}
                </div>
              )}

              {uploadProgress && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-stone-600">
                    <span>Envoi en cours...</span>
                    <span>{uploadProgress.percent} %</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full bg-[#E75A24] transition-all"
                      style={{ width: `${uploadProgress.percent}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={resetForm}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>{saving ? 'Publication...' : 'Publier dans Religion'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal prévisualisation */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/70 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col border border-stone-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-[#FAF8F4]">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#0F3833]">
                  {previewItem.titre}
                </h3>
                <p className="text-xs text-stone-500">
                  {categoryLabel(previewItem.categorie)} · {formatDate(previewItem.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              {previewItem.type === 'video' ? (
                <VideoPlayer
                  title={previewItem.titre}
                  durationSeconds={previewItem.duree_secondes}
                  mediaUrl={previewItem.fichier_url}
                  thumbnailUrl={previewItem.thumbnail_url ?? undefined}
                />
              ) : (
                <PdfViewer
                  title={previewItem.titre}
                  matiere={categoryLabel(previewItem.categorie)}
                  url={previewItem.fichier_url}
                  size={formatFileSize(previewItem.taille_octets)}
                  allowDownload={true}
                  heightClassName="h-[60vh] min-h-[380px]"
                />
              )}
              {previewItem.description && (
                <p className="text-sm text-stone-700 whitespace-pre-line">
                  {previewItem.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
