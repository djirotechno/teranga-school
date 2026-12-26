'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Upload,
  Video,
  FileText,
  CheckCircle2,
  Loader2,
  AlertCircle,
  X,
  ExternalLink,
  BookOpen,
  CalendarClock,
  Moon,
  Image as ImageIcon,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import {
  RELIGION_PARCOURS_OPTIONS,
  isReligionMatiere,
  type ReligionCategorie,
} from '@/lib/constants/religion';
import { uploadMediaFile, type UploadProgressInfo } from '@/lib/upload-client';
import { captureVideoThumbnail } from '@/lib/utils/video-thumbnail';
import { PdfViewerModal, type PdfModalFile } from '@/components/media/PdfViewerModal';
import type {
  ChapitreOption,
  DocumentCategory,
  MatiereOption,
  PublicationStatus,
  SousChapitreOption,
} from '@/types/pedagogie';

const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const MAX_PDF_BYTES = 50 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 Ko';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function formatDurationClock(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '00:00';
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export default function PublierCoursPage() {
  const { profile } = useCurrentProfile();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [matieres, setMatieres] = useState<MatiereOption[]>([]);
  const [chapitres, setChapitres] = useState<ChapitreOption[]>([]);
  const [sousChapitres, setSousChapitres] = useState<SousChapitreOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [titre, setTitre] = useState('');
  const [matiereId, setMatiereId] = useState('');
  const [chapitreId, setChapitreId] = useState('');
  const [sousChapitreId, setSousChapitreId] = useState('');
  const [dureeMinutes, setDureeMinutes] = useState(15);
  const [dureeSecondes, setDureeSecondes] = useState(0);
  const [detectedVideoSeconds, setDetectedVideoSeconds] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [typeContenu, setTypeContenu] = useState<'video' | 'document'>('video');
  const [statut, setStatut] = useState<PublicationStatus>('publie');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState('');
  const [ajouterBibliotheque, setAjouterBibliotheque] = useState(false);
  const [categorieDoc, setCategorieDoc] = useState<DocumentCategory>('fiche');
  const [religionCategorie, setReligionCategorie] = useState<ReligionCategorie>('lecture');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<PdfModalFile | null>(null);

  // Nettoyer l'URL blob d'aperçu
  useEffect(() => {
    if (!selectedFile) {
      setPreviewObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  // Nettoyer l'URL blob d'aperçu de la miniature
  useEffect(() => {
    if (!thumbnailFile) {
      setThumbnailPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(thumbnailFile);
    setThumbnailPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [thumbnailFile]);

  // Charger les matières autorisées pour l'enseignant (ou toutes si admin) et leurs chapitres
  useEffect(() => {
    if (!profile) return;
    let active = true;
    (async () => {
      setLoadingOptions(true);
      try {
        const res = await fetch('/api/cours', { credentials: 'include' });
        if (!res.ok) return;
        const json = await res.json();

        const matList: MatiereOption[] = json.matieres ?? [];
        const allChaps: ChapitreOption[] = json.chapitres ?? [];
        const allSousChaps: SousChapitreOption[] = json.sous_chapitres ?? [];

        if (!active) return;
        setMatieres(matList);
        setChapitres(allChaps);
        setSousChapitres(allSousChaps);

        if (matList.length > 0) {
          const firstMatId = matList[0].id;
          setMatiereId(firstMatId);
          const firstChap = allChaps.find((c) => c.matiere_id === firstMatId);
          if (firstChap) setChapitreId(firstChap.id);
        }
      } finally {
        if (active) setLoadingOptions(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [profile]);

  const selectedMatiere = matieres.find((m) => m.id === matiereId) ?? null;
  const isReligionSelected = selectedMatiere ? isReligionMatiere(selectedMatiere) : false;
  const filteredChapitres = chapitres.filter((c) => c.matiere_id === matiereId);
  const filteredSousChapitres = sousChapitres.filter((sc) => sc.chapitre_id === chapitreId);

  const handleMatiereChange = (newMatId: string) => {
    setMatiereId(newMatId);
    const nextMat = matieres.find((m) => m.id === newMatId);
    if (nextMat && isReligionMatiere(nextMat)) {
      setIsScheduled(false);
      setScheduledDateTime('');
    }
    const firstChap = chapitres.find((c) => c.matiere_id === newMatId);
    setChapitreId(firstChap?.id ?? '');
    setSousChapitreId('');
  };

  const handleChapitreChange = (newChapId: string) => {
    setChapitreId(newChapId);
    setSousChapitreId('');
  };

  const handleTypeChange = (nextType: 'video' | 'document') => {
    if (nextType === typeContenu) return;
    setTypeContenu(nextType);
    setSelectedFile(null);
    setThumbnailFile(null);
    setDetectedVideoSeconds(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
  };

  const handleThumbnailChange = (file: File | null) => {
    if (!file) {
      setThumbnailFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      setErrorMsg('Format de miniature non pris en charge (JPG, PNG ou WEBP uniquement).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('La miniature dépasse la taille maximale autorisée (5 Mo).');
      return;
    }
    setErrorMsg(null);
    setThumbnailFile(file);
  };

  const validateAndSelectFile = (file: File | null) => {
    setErrorMsg(null);
    setDetectedVideoSeconds(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (typeContenu === 'video') {
      if (!['mp4', 'webm'].includes(ext)) {
        setErrorMsg('Format vidéo non pris en charge. Utilisez un fichier MP4 ou WEBM.');
        return;
      }
      if (file.size > MAX_VIDEO_BYTES) {
        setErrorMsg('La vidéo dépasse la taille maximale autorisée (500 Mo).');
        return;
      }
    } else {
      if (ext !== 'pdf') {
        setErrorMsg('Format de document non pris en charge. Veuillez sélectionner un fichier PDF.');
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setErrorMsg('Le document PDF dépasse la taille maximale autorisée (50 Mo).');
        return;
      }
    }

    if (file.size === 0) {
      setErrorMsg('Le fichier sélectionné est vide.');
      return;
    }

    setSelectedFile(file);

    if (typeContenu === 'video' && !thumbnailFile) {
      void captureVideoThumbnail(file).then((autoThumb) => {
        if (autoThumb) {
          setThumbnailFile((prev) => prev ?? autoThumb);
        }
      });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    validateAndSelectFile(dropped);
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setErrorMsg(null);

    if (isReligionSelected) {
      if (!selectedFile) {
        setErrorMsg(
          `Veuillez sélectionner un fichier ${
            typeContenu === 'video' ? 'vidéo (MP4 ou WEBM)' : 'PDF'
          } pour l'espace Religion.`
        );
        return;
      }

      setIsSubmitting(true);
      setUploadProgress(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const bucket = typeContenu === 'video' ? 'cours-videos' : 'bibliotheque-pdf';
        const uploaded = await uploadMediaFile({
          file: selectedFile,
          bucket,
          prefix: `religion/${religionCategorie}`,
          signal: controller.signal,
          onProgress: (info) => setUploadProgress(info),
        });

        let uploadedThumbnailUrl: string | null = null;
        if (typeContenu === 'video' && thumbnailFile) {
          const uploadedThumb = await uploadMediaFile({
            file: thumbnailFile,
            bucket: 'avatars',
            prefix: `thumbnails/religion/${religionCategorie}`,
            signal: controller.signal,
          });
          uploadedThumbnailUrl = uploadedThumb.url;
        }

        const manualDurationSeconds =
          Math.max(0, Math.floor(Number(dureeMinutes) || 0)) * 60 +
          Math.min(59, Math.max(0, Math.floor(Number(dureeSecondes) || 0)));

        const finalDurationSeconds =
          typeContenu === 'video'
            ? detectedVideoSeconds && detectedVideoSeconds > 0
              ? detectedVideoSeconds
              : manualDurationSeconds
            : 0;

        const res = await fetch('/api/enseignant/religion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            titre: titre.trim(),
            type: typeContenu,
            categorie: religionCategorie,
            description: description.trim(),
            fichier_url: uploaded.url,
            thumbnail_url: uploadedThumbnailUrl,
            taille_octets: uploaded.size,
            duree_secondes: finalDurationSeconds,
            statut,
          }),
        });
        const json = await res.json().catch(() => ({}));

        if (!res.ok) {
          setErrorMsg(`Erreur lors de la publication : ${json.error ?? 'Erreur serveur'}`);
          return;
        }

        setSuccess(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erreur réseau pendant l’envoi.';
        setErrorMsg(msg);
      } finally {
        abortControllerRef.current = null;
        setIsSubmitting(false);
      }
      return;
    }

    if (!chapitreId) {
      setErrorMsg('Veuillez sélectionner un chapitre pour ce cours.');
      return;
    }

    let publishedAtIso: string | null = null;
    if (statut === 'publie' && isScheduled) {
      if (!scheduledDateTime) {
        setErrorMsg('Veuillez choisir la date et l’heure de publication programmée.');
        return;
      }
      const parsedDate = new Date(scheduledDateTime);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
        setErrorMsg('La date de publication programmée doit être dans le futur.');
        return;
      }
      publishedAtIso = parsedDate.toISOString();
    }

    setIsSubmitting(true);
    setUploadProgress(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      let mediaUrl: string | null = null;
      let uploadedSize = 0;

      if (selectedFile) {
        const matSlug = matieres.find((m) => m.id === matiereId)?.slug ?? 'general';
        const chapSlug = chapitres.find((c) => c.id === chapitreId)?.slug ?? 'chapitre';
        const bucket = typeContenu === 'video' ? 'cours-videos' : 'bibliotheque-pdf';

        const uploaded = await uploadMediaFile({
          file: selectedFile,
          bucket,
          prefix: `${matSlug}/${chapSlug}`,
          signal: controller.signal,
          onProgress: (info) => setUploadProgress(info),
        });

        mediaUrl = uploaded.url;
        uploadedSize = uploaded.size;
      }

      let uploadedThumbnailUrl = '/images/course-thumbnail.png';
      if (typeContenu === 'video' && thumbnailFile) {
        const matSlug = matieres.find((m) => m.id === matiereId)?.slug ?? 'general';
        const uploadedThumb = await uploadMediaFile({
          file: thumbnailFile,
          bucket: 'avatars',
          prefix: `thumbnails/${matSlug}`,
          signal: controller.signal,
        });
        uploadedThumbnailUrl = uploadedThumb.url;
      }

      const manualDurationSeconds =
        Math.max(0, Math.floor(Number(dureeMinutes) || 0)) * 60 +
        Math.min(59, Math.max(0, Math.floor(Number(dureeSecondes) || 0)));

      const finalDurationSeconds =
        typeContenu === 'video'
          ? detectedVideoSeconds && detectedVideoSeconds > 0
            ? detectedVideoSeconds
            : manualDurationSeconds
          : 0;

      const res = await fetch('/api/cours', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          chapitre_id: chapitreId,
          sous_chapitre_id: sousChapitreId || null,
          titre: titre.trim(),
          description: description.trim(),
          type: typeContenu,
          media_url: mediaUrl,
          thumbnail_url: uploadedThumbnailUrl,
          duree_secondes: finalDurationSeconds,
          statut,
          published_at: publishedAtIso,
          ajouter_bibliotheque: typeContenu === 'document' && ajouterBibliotheque,
          categorie_document: categorieDoc,
          taille_octets: uploadedSize,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(`Erreur lors de la publication : ${json.error ?? 'Erreur serveur'}`);
        return;
      }

      setSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur réseau pendant l’envoi.';
      setErrorMsg(msg);
    } finally {
      abortControllerRef.current = null;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <Link
          href="/enseignant/cours"
          className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à mes cours</span>
        </Link>
      </div>

      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
          Publier un nouveau cours
        </h1>
        <p className="text-stone-500 text-sm sm:text-base mt-1">
          Ajoutez une leçon vidéo (jusqu&apos;à 500 Mo) ou une fiche PDF (jusqu&apos;à 50 Mo) pour vos élèves.
        </p>
      </div>

      {success ? (
        <div className="bg-white rounded-3xl p-8 border border-stone-200 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-stone-900">
            {statut === 'publie' && isScheduled
              ? 'Publication programmée avec succès !'
              : statut === 'publie'
              ? 'Cours publié avec succès !'
              : 'Brouillon enregistré !'}
          </h2>
          <p className="text-stone-600 max-w-md mx-auto text-sm sm:text-base">
            {statut === 'publie' && isScheduled && scheduledDateTime
              ? `Votre contenu « ${titre} » sera automatiquement visible par les élèves le ${new Date(
                  scheduledDateTime
                ).toLocaleString('fr-SN', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}.`
              : `Votre contenu « ${titre} » a bien été stocké et est prêt dans votre espace enseignant.`}
          </p>
          <div className="pt-4 flex flex-wrap justify-center gap-4">
            <Link
              href="/enseignant/cours"
              className="px-6 py-2.5 rounded-xl bg-[#0F3833] text-white font-medium hover:bg-[#184540] transition-colors"
            >
              Voir et lire mes cours
            </Link>
            <button
              type="button"
              onClick={() => {
                setSuccess(false);
                setTitre('');
                setDescription('');
                setSelectedFile(null);
                setThumbnailFile(null);
                setDetectedVideoSeconds(null);
                setDureeMinutes(15);
                setDureeSecondes(0);
                setIsScheduled(false);
                setScheduledDateTime('');
                setUploadProgress(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
                if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
              }}
              className="px-6 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
            >
              Publier un autre cours
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] space-y-6"
        >
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Format selection */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-stone-900">Format du contenu</label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleTypeChange('video')}
                className={`flex items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer disabled:opacity-60 ${
                  typeContenu === 'video'
                    ? 'border-[#E75A24] bg-[#FFF5F0] text-[#E75A24] font-bold'
                    : 'border-stone-200 text-stone-600 hover:border-stone-300'
                }`}
              >
                <Video className="w-5 h-5" />
                <span>Vidéo de cours</span>
              </button>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleTypeChange('document')}
                className={`flex items-center justify-center gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer disabled:opacity-60 ${
                  typeContenu === 'document'
                    ? 'border-[#E75A24] bg-[#FFF5F0] text-[#E75A24] font-bold'
                    : 'border-stone-200 text-stone-600 hover:border-stone-300'
                }`}
              >
                <FileText className="w-5 h-5" />
                <span>Document / Fiche PDF</span>
              </button>
            </div>
          </div>

          {/* Course title */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-stone-900">Titre du cours *</label>
            <input
              type="text"
              required
              disabled={isSubmitting}
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex: La dissertation littéraire : structure et argumentation"
              className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm disabled:bg-stone-50"
            />
          </div>

          {/* Matière & Chapitre */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-bold text-stone-900">Matière *</label>
              <select
                value={matiereId}
                onChange={(e) => handleMatiereChange(e.target.value)}
                disabled={loadingOptions || isSubmitting}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm bg-white disabled:bg-stone-50"
              >
                {matieres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom}
                  </option>
                ))}
              </select>
            </div>

            {isReligionSelected ? (
              <div className="space-y-2">
                <label className="text-sm font-bold text-stone-900">Parcours Religion *</label>
                <select
                  value={religionCategorie}
                  onChange={(e) => setReligionCategorie(e.target.value as ReligionCategorie)}
                  disabled={loadingOptions || isSubmitting}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm bg-white disabled:bg-stone-50"
                >
                  {RELIGION_PARCOURS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-bold text-stone-900">Chapitre *</label>
                <select
                  value={chapitreId}
                  onChange={(e) => handleChapitreChange(e.target.value)}
                  disabled={loadingOptions || filteredChapitres.length === 0 || isSubmitting}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm bg-white disabled:bg-stone-50"
                >
                  {filteredChapitres.length === 0 ? (
                    <option value="">Aucun chapitre disponible</option>
                  ) : (
                    filteredChapitres.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.numero} — {c.titre}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>

          {isReligionSelected && (
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#EBF4EE] border border-[#D9EADB] text-[#236B48]">
              <Moon className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold">Publication dans l&apos;espace Religion</p>
                <p className="text-[#236B48]/90 mt-0.5">
                  Ce contenu sera directement publié dans l&apos;espace Religion des élèves
                  {typeContenu === 'document'
                    ? ' (accueil Religion et Bibliothèque Religion).'
                    : ' (section Vidéos & cours Religion).'}
                </p>
              </div>
            </div>
          )}

          {/* Sous-chapitre (optionnel) */}
          {!isReligionSelected && filteredSousChapitres.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-bold text-stone-900">
                Sous-chapitre{' '}
                <span className="font-normal text-stone-400 text-xs">(optionnel)</span>
              </label>
              <select
                value={sousChapitreId}
                onChange={(e) => setSousChapitreId(e.target.value)}
                disabled={loadingOptions || isSubmitting}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm bg-white disabled:bg-stone-50"
              >
                <option value="">Aucun sous-chapitre (chapitre général)</option>
                {filteredSousChapitres.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.numero} — {sc.titre}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Durée (vidéo) + Statut */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {typeContenu === 'video' ? (
              <div className="space-y-2">
                <label className="text-sm font-bold text-stone-900">
                  Durée (min &amp; sec)
                  {detectedVideoSeconds ? (
                    <span className="ml-2 text-xs font-semibold text-emerald-700">
                      Détectée : {formatDurationClock(detectedVideoSeconds)}
                    </span>
                  ) : null}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      min={0}
                      max={240}
                      disabled={isSubmitting}
                      value={dureeMinutes}
                      onChange={(e) => {
                        setDetectedVideoSeconds(null);
                        const val = Math.max(0, Math.min(240, Number(e.target.value) || 0));
                        setDureeMinutes(val);
                      }}
                      className="w-full pl-3.5 pr-12 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm disabled:bg-stone-50"
                    />
                    <span className="absolute right-3.5 text-xs font-semibold text-stone-400 pointer-events-none">
                      min
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      min={0}
                      max={59}
                      disabled={isSubmitting}
                      value={dureeSecondes}
                      onChange={(e) => {
                        setDetectedVideoSeconds(null);
                        const val = Math.max(0, Math.min(59, Number(e.target.value) || 0));
                        setDureeSecondes(val);
                      }}
                      className="w-full pl-3.5 pr-12 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm disabled:bg-stone-50"
                    />
                    <span className="absolute right-3.5 text-xs font-semibold text-stone-400 pointer-events-none">
                      sec
                    </span>
                  </div>
                </div>
              </div>
            ) : !isReligionSelected ? (
              <div className="space-y-2">
                <label className="text-sm font-bold text-stone-900">Catégorie du document</label>
                <select
                  value={categorieDoc}
                  disabled={isSubmitting}
                  onChange={(e) => setCategorieDoc(e.target.value as DocumentCategory)}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm bg-white disabled:bg-stone-50"
                >
                  <option value="fiche">Fiche de synthèse</option>
                  <option value="fascicule">Fascicule de cours</option>
                  <option value="pdf">Document PDF</option>
                  <option value="annales">Annales / Sujets Bac</option>
                </select>
              </div>
            ) : (
              <div />
            )}

            <div className="space-y-2">
              <label className="text-sm font-bold text-stone-900">Visibilité</label>
              <select
                value={statut === 'publie' && isScheduled && !isReligionSelected ? 'programme' : statut}
                disabled={isSubmitting}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'programme') {
                    setStatut('publie');
                    setIsScheduled(true);
                  } else {
                    setStatut(v as PublicationStatus);
                    setIsScheduled(false);
                    setScheduledDateTime('');
                  }
                }}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm bg-white disabled:bg-stone-50"
              >
                <option value="publie">Publier immédiatement</option>
                {!isReligionSelected && (
                  <option value="programme">Programmer la publication</option>
                )}
                <option value="brouillon">Enregistrer en brouillon</option>
              </select>
            </div>
          </div>

          {!isReligionSelected && statut === 'publie' && isScheduled && (
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 space-y-2">
              <label className="text-xs sm:text-sm font-bold text-amber-950 flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#E75A24]" />
                <span>Date et heure de publication automatique *</span>
              </label>
              <input
                type="datetime-local"
                required
                disabled={isSubmitting}
                value={scheduledDateTime}
                min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16)}
                onChange={(e) => setScheduledDateTime(e.target.value)}
                className="w-full sm:w-80 px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white text-sm font-medium text-stone-900 focus:outline-none focus:border-[#E75A24]"
              />
              <p className="text-xs text-amber-900/80">
                Le cours restera masqué aux élèves jusqu&apos;à cette date, puis apparaîtra automatiquement dans leur catalogue.
              </p>
            </div>
          )}

          {typeContenu === 'document' && !isReligionSelected && (
            <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EAE3D6] cursor-pointer">
              <input
                type="checkbox"
                checked={ajouterBibliotheque}
                disabled={isSubmitting}
                onChange={(e) => setAjouterBibliotheque(e.target.checked)}
                className="w-4 h-4 accent-[#E75A24] rounded"
              />
              <div className="text-xs sm:text-sm">
                <span className="font-bold text-stone-800 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#0F3833]" />
                  Publier aussi comme livre au programme (Bibliothèque)
                </span>
                <p className="text-stone-500 text-xs mt-0.5">
                  Cochez uniquement s&apos;il s&apos;agit d&apos;un livre officiel au programme. Sinon, le PDF apparaîtra uniquement dans les Ressources du cours.
                </p>
              </div>
            </label>
          )}

          {/* Description */}
          <div className="space-y-2">
            <label className="text-sm font-bold text-stone-900">
              Description ou objectifs pédagogiques
            </label>
            <textarea
              rows={4}
              disabled={isSubmitting}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez les compétences visées, le plan du cours et les conseils méthodologiques..."
              className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#E75A24] text-stone-900 text-sm disabled:bg-stone-50"
            />
          </div>

          {/* File Upload zone (drag & drop + preview) */}
          <div className="space-y-3">
            <label className="text-sm font-bold text-stone-900">
              Fichier {typeContenu === 'video' ? 'vidéo (MP4 / WEBM)' : 'PDF'}
              {isReligionSelected ? ' *' : ''}
            </label>

            <input
              ref={fileInputRef}
              type="file"
              disabled={isSubmitting}
              accept={typeContenu === 'video' ? 'video/mp4,video/webm' : 'application/pdf'}
              onChange={(e) => {
                validateAndSelectFile(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
              className="hidden"
            />
            <div
              onClick={() => !isSubmitting && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isSubmitting) setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-7 text-center space-y-3 transition-colors ${
                isSubmitting
                  ? 'border-stone-200 bg-stone-50 cursor-not-allowed opacity-75'
                  : isDragging
                  ? 'border-[#E75A24] bg-[#FFF5F0] cursor-pointer'
                  : 'border-stone-300 bg-[#FAF7F2] hover:border-[#E75A24] cursor-pointer'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center mx-auto text-[#0F3833] shadow-xs">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-bold text-stone-800">
                  {selectedFile
                    ? `Remplacer : ${selectedFile.name}`
                    : 'Glissez-déposez votre fichier ici ou cliquez pour parcourir'}
                </p>
                <p className="text-xs text-stone-500 mt-1">
                  {typeContenu === 'video'
                    ? 'MP4 ou WEBM · Maximum 500 Mo · Upload direct sécurisé'
                    : 'PDF uniquement · Maximum 50 Mo · Stockage sécurisé'}
                </p>
              </div>
            </div>

            {/* Aperçu local avant publication */}
            {selectedFile && previewObjectUrl && (
              <div className="rounded-2xl border border-[#EAE3D6] bg-[#FAF7F2] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-[#E75A24] shrink-0">
                      {typeContenu === 'video' ? (
                        <Video className="w-5 h-5" />
                      ) : (
                        <FileText className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-xs text-stone-500">
                        {formatBytes(selectedFile.size)}
                        {detectedVideoSeconds
                          ? ` · Durée réelle : ${formatDurationClock(detectedVideoSeconds)}`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {typeContenu === 'document' && previewObjectUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPdfPreview({
                            url: previewObjectUrl,
                            title: selectedFile.name,
                            size: formatBytes(selectedFile.size),
                            matiere: 'Aperçu du document',
                            allowDownload: false,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Aperçu PDF</span>
                      </button>
                    )}
                    {!isSubmitting && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFile(null);
                          setDetectedVideoSeconds(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="p-1.5 rounded-xl text-stone-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                        title="Retirer le fichier"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {typeContenu === 'video' && (
                  <video
                    src={previewObjectUrl}
                    controls
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      const secs = Math.round(e.currentTarget.duration);
                      if (Number.isFinite(secs) && secs > 0) {
                        setDetectedVideoSeconds(secs);
                        setDureeMinutes(Math.floor(secs / 60));
                        setDureeSecondes(secs % 60);
                      }
                    }}
                    className="w-full max-h-64 rounded-xl bg-black"
                  />
                )}
              </div>
            )}

            {/* Miniature vidéo (auto-capturée ou personnalisée) */}
            {typeContenu === 'video' && (
              <div className="rounded-2xl border border-[#EAE3D6] bg-[#FAF7F2] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-stone-800 flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#0F3833]" />
                      <span>Miniature de la vidéo (optionnel)</span>
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Capturée automatiquement depuis la vidéo ou choisissez votre propre image (JPG, PNG, WEBP · max 5 Mo).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={thumbnailInputRef}
                      type="file"
                      disabled={isSubmitting}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        handleThumbnailChange(e.target.files?.[0] ?? null);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => thumbnailInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer disabled:opacity-60"
                    >
                      {thumbnailFile ? 'Changer la miniature' : 'Choisir une image'}
                    </button>
                    {thumbnailFile && !isSubmitting && (
                      <button
                        type="button"
                        onClick={() => {
                          setThumbnailFile(null);
                          if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
                        }}
                        className="p-1.5 rounded-xl text-stone-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Retirer la miniature"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {thumbnailPreviewUrl && (
                  <div className="relative aspect-video max-w-xs rounded-xl overflow-hidden border border-stone-200 bg-stone-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbnailPreviewUrl}
                      alt="Aperçu de la miniature"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Barre de progression réelle pendant l'upload */}
            {isSubmitting && selectedFile && uploadProgress && (
              <div className="rounded-2xl border border-[#EAE3D6] bg-white p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[#0F3833]">
                    {uploadProgress.percent < 100
                      ? 'Transfert du fichier vers le stockage sécurisé...'
                      : 'Enregistrement du cours...'}
                  </span>
                  <span className="text-[#E75A24] font-bold">
                    {uploadProgress.percent} % ({formatBytes(uploadProgress.loaded)} /{' '}
                    {formatBytes(uploadProgress.total)})
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-stone-200 overflow-hidden">
                  <div
                    className="h-full bg-[#E75A24] rounded-full transition-all duration-150"
                    style={{ width: `${uploadProgress.percent}%` }}
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleCancelUpload}
                    className="text-xs font-semibold text-stone-500 hover:text-red-600 cursor-pointer"
                  >
                    Annuler l&apos;envoi
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-100">
            <Link
              href="/enseignant/cours"
              className="px-5 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-medium hover:bg-stone-50 text-sm transition-colors"
            >
              Annuler
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || loadingOptions}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isSubmitting
                  ? uploadProgress && uploadProgress.percent < 100
                    ? `Envoi (${uploadProgress.percent} %)...`
                    : 'Enregistrement...'
                  : statut === 'publie' && isScheduled
                  ? 'Programmer la publication'
                  : statut === 'publie'
                  ? 'Publier le cours'
                  : 'Enregistrer en brouillon'}
              </span>
            </button>
          </div>
        </form>
      )}
      <PdfViewerModal file={pdfPreview} onClose={() => setPdfPreview(null)} />
    </div>
  );
}
