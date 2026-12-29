'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Plus,
  Play,
  FileText,
  Eye,
  Pencil,
  Trash2,
  X,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Upload,
  BookOpen,
  CalendarClock,
  MessageSquare,
  Moon,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { VideoPlayer } from '@/components/media/VideoPlayer';
import {
  RELIGION_PARCOURS_OPTIONS,
  formatReligionCategoryLabel,
  type ReligionCategorie,
} from '@/lib/constants/religion';
import PdfViewer from '@/components/media/PdfViewer';
import CourseComments from '@/components/metier/CourseComments';
import { uploadMediaFile, type UploadProgressInfo } from '@/lib/upload-client';
import type {
  CoursItem,
  CoursType,
  PublicationStatus,
  SousChapitreOption,
} from '@/types/pedagogie';

function formatDuration(seconds: number, type: CoursType): string {
  if (type === 'document') return 'Document PDF';
  if (!seconds || seconds <= 0) return 'Vidéo';
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} min`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-SN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatScheduledLabel(iso: string): string {
  return new Date(iso).toLocaleString('fr-SN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 Ko';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

interface ReligionCourseItem {
  id: string;
  titre: string;
  type: 'video' | 'document';
  categorie: ReligionCategorie;
  description: string;
  fichier_url: string;
  taille_octets: number;
  nombre_pages: number | null;
  duree_secondes: number;
  statut: PublicationStatus;
  auteur_nom: string;
  can_edit?: boolean;
  commentaires_count?: number;
  created_at: string;
}

function religionCategoryLabel(cat: ReligionCategorie): string {
  return formatReligionCategoryLabel(cat);
}

export default function MesCoursPage() {
  const { profile } = useCurrentProfile();
  const editFileInputRef = useRef<HTMLInputElement>(null);

  const [coursList, setCoursList] = useState<CoursItem[]>([]);
  const [religionList, setReligionList] = useState<ReligionCourseItem[]>([]);
  const [canManageReligion, setCanManageReligion] = useState(false);
  const [sousChapitres, setSousChapitres] = useState<SousChapitreOption[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'video' | 'document'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Preview / Player modal state
  const [previewing, setPreviewing] = useState<CoursItem | null>(null);
  const [previewingReligion, setPreviewingReligion] = useState<ReligionCourseItem | null>(null);

  // Edit Religion modal state
  const editReligionFileInputRef = useRef<HTMLInputElement>(null);
  const [editingReligion, setEditingReligion] = useState<ReligionCourseItem | null>(null);
  const [editRelTitre, setEditRelTitre] = useState('');
  const [editRelDesc, setEditRelDesc] = useState('');
  const [editRelCategorie, setEditRelCategorie] = useState<ReligionCategorie>('lecture');
  const [editRelMinutes, setEditRelMinutes] = useState(15);
  const [editRelStatut, setEditRelStatut] = useState<PublicationStatus>('publie');
  const [editRelFile, setEditRelFile] = useState<File | null>(null);
  const [editRelUploadProgress, setEditRelUploadProgress] = useState<UploadProgressInfo | null>(null);
  const [savingRelEdit, setSavingRelEdit] = useState(false);
  const [deletingRelId, setDeletingRelId] = useState<string | null>(null);

  // Edit modal state
  const [editing, setEditing] = useState<CoursItem | null>(null);
  const [editTitre, setEditTitre] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editSousChapitreId, setEditSousChapitreId] = useState('');
  const [editMinutes, setEditMinutes] = useState(15);
  const [editStatut, setEditStatut] = useState<PublicationStatus>('publie');
  const [editPublishedAt, setEditPublishedAt] = useState('');
  const [editReplacementFile, setEditReplacementFile] = useState<File | null>(null);
  const [editUploadProgress, setEditUploadProgress] = useState<UploadProgressInfo | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete loading id
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  const loadCours = useCallback(async () => {
    if (!profile) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [coursRes, religionRes] = await Promise.all([
        fetch('/api/cours', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/enseignant/religion', { credentials: 'include', cache: 'no-store' }).catch(
          () => null
        ),
      ]);
      const json = await coursRes.json().catch(() => ({}));
      if (!coursRes.ok) {
        setErrorMsg(json.error ?? 'Erreur lors du chargement des cours.');
        return;
      }

      setCoursList((json.cours as CoursItem[]) ?? []);
      setSousChapitres((json.sous_chapitres as SousChapitreOption[]) ?? []);

      if (religionRes && religionRes.ok) {
        const relJson = await religionRes.json().catch(() => ({}));
        setCanManageReligion(Boolean(relJson.canManageReligion));
        setReligionList((relJson.contenus as ReligionCourseItem[]) ?? []);
      } else {
        setCanManageReligion(false);
        setReligionList([]);
      }
    } finally {
      setIsLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    loadCours();
  }, [loadCours]);

  const openEditModal = (item: CoursItem) => {
    setEditing(item);
    setEditTitre(item.titre);
    setEditDesc(item.description);
    setEditSousChapitreId(item.sous_chapitre_id ?? '');
    setEditMinutes(Math.max(0, Math.round(item.duree_secondes / 60)));
    setEditStatut(item.statut);
    setEditPublishedAt(toDatetimeLocalValue(item.published_at));
    setEditReplacementFile(null);
    setEditUploadProgress(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setEditUploadProgress(null);

    try {
      let nextMediaUrl: string | undefined = undefined;

      if (editReplacementFile) {
        const bucket = editing.type === 'video' ? 'cours-videos' : 'bibliotheque-pdf';
        const uploaded = await uploadMediaFile({
          file: editReplacementFile,
          bucket,
          prefix: `cours/${editing.id}`,
          onProgress: (info) => setEditUploadProgress(info),
        });
        nextMediaUrl = uploaded.url;
      }

      const nextPublishedAtIso =
        editStatut === 'publie' && editPublishedAt
          ? new Date(editPublishedAt).toISOString()
          : null;

      const payload: Record<string, unknown> = {
        titre: editTitre.trim(),
        description: editDesc.trim(),
        sous_chapitre_id: editSousChapitreId || null,
        duree_secondes: editing.type === 'video' ? Math.max(0, Number(editMinutes) * 60) : 0,
        statut: editStatut,
        published_at: nextPublishedAtIso,
      };
      if (nextMediaUrl !== undefined) {
        payload.media_url = nextMediaUrl;
      }

      const res = await fetch(`/api/cours/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Erreur lors de la modification : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }

      const matchedSc = editSousChapitreId
        ? sousChapitres.find((sc) => sc.id === editSousChapitreId) ?? null
        : null;

      setCoursList((prev) =>
        prev.map((c) =>
          c.id === editing.id
            ? {
                ...c,
                titre: editTitre.trim(),
                description: editDesc.trim(),
                sous_chapitre_id: editSousChapitreId || null,
                sous_chapitre: matchedSc
                  ? { id: matchedSc.id, numero: matchedSc.numero, titre: matchedSc.titre }
                  : null,
                duree_secondes: editing.type === 'video' ? Math.max(0, Number(editMinutes) * 60) : 0,
                statut: editStatut,
                published_at: nextPublishedAtIso,
                media_url: nextMediaUrl !== undefined ? nextMediaUrl : c.media_url,
              }
            : c
        )
      );
      setEditing(null);
      setEditReplacementFile(null);
      showToast(
        nextMediaUrl ? 'Cours et fichier média mis à jour !' : 'Cours mis à jour avec succès !'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur réseau';
      showToast(`Échec de l’envoi du fichier : ${msg}`, true);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (item: CoursItem) => {
    if (!window.confirm(`Supprimer définitivement le cours « ${item.titre} » et son fichier ?`)) {
      return;
    }
    setDeletingId(item.id);
    try {
      const res = await fetch(`/api/cours/${item.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(`Impossible de supprimer : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }
      setCoursList((prev) => prev.filter((c) => c.id !== item.id));
      if (previewing?.id === item.id) setPreviewing(null);
      showToast('Cours et média supprimés.');
    } finally {
      setDeletingId(null);
    }
  };

  const openEditReligionModal = (item: ReligionCourseItem) => {
    setEditingReligion(item);
    setEditRelTitre(item.titre);
    setEditRelDesc(item.description);
    setEditRelCategorie(item.categorie);
    setEditRelMinutes(Math.max(0, Math.round(item.duree_secondes / 60)));
    setEditRelStatut(item.statut);
    setEditRelFile(null);
    setEditRelUploadProgress(null);
  };

  const handleSaveReligionEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReligion) return;
    setSavingRelEdit(true);
    setEditRelUploadProgress(null);

    try {
      let nextFileUrl: string | undefined;
      let nextFileSize: number | undefined;

      if (editRelFile) {
        const bucket = editingReligion.type === 'video' ? 'cours-videos' : 'bibliotheque-pdf';
        const uploaded = await uploadMediaFile({
          file: editRelFile,
          bucket,
          prefix: `religion/${editRelCategorie}`,
          onProgress: (info) => setEditRelUploadProgress(info),
        });
        nextFileUrl = uploaded.url;
        nextFileSize = uploaded.size;
      }

      const payload: Record<string, unknown> = {
        id: editingReligion.id,
        titre: editRelTitre.trim(),
        categorie: editRelCategorie,
        description: editRelDesc.trim(),
        statut: editRelStatut,
        duree_secondes:
          editingReligion.type === 'video' ? Math.max(0, Number(editRelMinutes) * 60) : 0,
      };
      if (nextFileUrl !== undefined) {
        payload.fichier_url = nextFileUrl;
        payload.taille_octets = nextFileSize ?? 0;
      }

      const res = await fetch('/api/enseignant/religion', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(`Erreur lors de la modification : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }

      setReligionList((prev) =>
        prev.map((item) =>
          item.id === editingReligion.id
            ? {
                ...item,
                titre: editRelTitre.trim(),
                categorie: editRelCategorie,
                description: editRelDesc.trim(),
                statut: editRelStatut,
                duree_secondes:
                  editingReligion.type === 'video'
                    ? Math.max(0, Number(editRelMinutes) * 60)
                    : 0,
                fichier_url: nextFileUrl ?? item.fichier_url,
                taille_octets: nextFileSize ?? item.taille_octets,
              }
            : item
        )
      );
      setEditingReligion(null);
      setEditRelFile(null);
      showToast('Contenu Religion mis à jour avec succès !');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur réseau';
      showToast(`Échec de l’envoi du fichier : ${msg}`, true);
    } finally {
      setSavingRelEdit(false);
    }
  };

  const handleDeleteReligion = async (item: ReligionCourseItem) => {
    if (
      !window.confirm(
        `Supprimer définitivement le contenu Religion « ${item.titre} » et son fichier ?`
      )
    ) {
      return;
    }
    setDeletingRelId(item.id);
    try {
      const res = await fetch('/api/enseignant/religion', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: item.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(`Impossible de supprimer : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }
      setReligionList((prev) => prev.filter((c) => c.id !== item.id));
      if (previewingReligion?.id === item.id) setPreviewingReligion(null);
      showToast('Contenu Religion supprimé.');
    } finally {
      setDeletingRelId(null);
    }
  };

  const filteredCours = coursList.filter((c) =>
    filterType === 'all' ? true : c.type === filterType
  );
  const filteredReligion = religionList.filter((c) =>
    filterType === 'all' ? true : c.type === filterType
  );
  const totalCount = coursList.length + religionList.length;
  const videoCount =
    coursList.filter((c) => c.type === 'video').length +
    religionList.filter((c) => c.type === 'video').length;
  const pdfCount =
    coursList.filter((c) => c.type === 'document').length +
    religionList.filter((c) => c.type === 'document').length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 text-white text-sm rounded-2xl shadow-xl border border-white/10 ${
            toast.error ? 'bg-red-700' : 'bg-[#0F3833]'
          }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
            Mes cours publiés
          </h1>
          <p className="text-stone-500 text-sm sm:text-base mt-1">
            Gérez et prévisualisez vos {totalCount} cours vidéos et fiches PDF en ligne.
          </p>
        </div>

        <Link
          href="/enseignant/cours/publier"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white font-semibold text-sm shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Publier un cours</span>
        </Link>
      </div>

      {/* Filtres par format */}
      {!isLoading && totalCount > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              filterType === 'all'
                ? 'bg-[#0F3833] text-white'
                : 'bg-white border border-[#EAE3D6] text-stone-600 hover:bg-stone-50'
            }`}
          >
            Tous ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('video')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              filterType === 'video'
                ? 'bg-[#E75A24] text-white'
                : 'bg-white border border-[#EAE3D6] text-stone-600 hover:bg-stone-50'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            Vidéos ({videoCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('document')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              filterType === 'document'
                ? 'bg-[#0F3833] text-white'
                : 'bg-white border border-[#EAE3D6] text-stone-600 hover:bg-stone-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Documents PDF ({pdfCount})
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement de vos cours...</span>
        </div>
      ) : filteredCours.length === 0 && filteredReligion.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-[#EAE3D6] text-center space-y-3">
          <p className="text-stone-700 font-bold">
            {totalCount === 0
              ? 'Aucun cours publié pour le moment.'
              : 'Aucun contenu dans cette catégorie.'}
          </p>
          <p className="text-sm text-stone-500">
            Cliquez sur « Publier un cours » pour ajouter votre première vidéo ou fiche PDF.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {filteredCours.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCours.map((cours) => {
            const matiere = cours.chapitres?.matieres;
            const niveauLabel = [cours.chapitres?.niveau, cours.chapitres?.serie]
              .filter(Boolean)
              .join(' ');
            const hasMedia = Boolean(cours.media_url);

            return (
              <div
                key={cours.id}
                className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-stone-500 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {matiere && (
                        <span
                          className="px-2.5 py-0.5 rounded-full"
                          style={{
                            backgroundColor: matiere.couleur_bg,
                            color: matiere.couleur_text,
                          }}
                        >
                          {matiere.nom}
                        </span>
                      )}
                      {niveauLabel && (
                        <span className="bg-[#0F3833]/10 text-[#0F3833] px-2.5 py-0.5 rounded-full">
                          {niveauLabel}
                        </span>
                      )}
                    </div>
                    <span className="flex items-center gap-1 shrink-0">
                      {cours.type === 'video' ? (
                        <Play className="w-3.5 h-3.5 text-[#E75A24]" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-[#0F3833]" />
                      )}
                      {formatDuration(cours.duree_secondes, cours.type)}
                    </span>
                  </div>

                  <h3 className="font-bold text-stone-900 text-base leading-snug">
                    {cours.titre}
                  </h3>
                  {cours.chapitres?.titre && (
                    <p className="text-xs text-stone-500 mt-1">
                      Chapitre : {cours.chapitres.titre}
                    </p>
                  )}
                  {cours.description && (
                    <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                      {cours.description}
                    </p>
                  )}

                  {!hasMedia && (
                    <p className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      Aucun fichier {cours.type === 'video' ? 'vidéo' : 'PDF'} attaché
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-3 border-t border-stone-100">
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span className="flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      {cours.vues_count} vue{cours.vues_count > 1 ? 's' : ''}
                    </span>
                    {(() => {
                      const isFutureScheduled =
                        cours.statut === 'publie' &&
                        Boolean(cours.published_at) &&
                        new Date(cours.published_at as string).getTime() > Date.now();

                      if (isFutureScheduled && cours.published_at) {
                        return (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                            <CalendarClock className="w-3 h-3" />
                            <span>Programmé · {formatScheduledLabel(cours.published_at)}</span>
                          </span>
                        );
                      }

                      return (
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold ${
                            cours.statut === 'publie'
                              ? 'bg-emerald-50 text-emerald-700'
                              : cours.statut === 'brouillon'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {cours.statut === 'publie'
                            ? 'Publié'
                            : cours.statut === 'brouillon'
                            ? 'Brouillon'
                            : 'Archivé'}
                        </span>
                      );
                    })()}
                    <span>{formatDate(cours.created_at)}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewing(cours)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        hasMedia
                          ? 'bg-[#0F3833] hover:bg-[#184540] text-white'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
                      }`}
                    >
                      {cours.type === 'video' ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <BookOpen className="w-3.5 h-3.5" />
                      )}
                      <span>{cours.type === 'video' ? 'Lire' : 'Ouvrir PDF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewing(cours)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] text-xs font-semibold transition-colors cursor-pointer"
                      title="Voir et répondre aux commentaires de ce cours"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{cours.commentaires_count ?? 0}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditModal(cours)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-stone-200/70 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
                      title="Modifier ce cours"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(cours)}
                      disabled={deletingId === cours.id}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      title="Supprimer ce cours"
                    >
                      {deletingId === cours.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
            </div>
          )}

          {/* Section dédiée aux contenus de l'espace Religion */}
          {(canManageReligion || religionList.length > 0) && filteredReligion.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#EBF4EE] text-[#236B48] flex items-center justify-center">
                    <Moon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0F3833]">
                      Contenus de l&apos;espace Religion ({filteredReligion.length})
                    </h2>
                    <p className="text-xs text-stone-500">
                      Visibles directement dans l&apos;espace Religion des élèves.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredReligion.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl p-5 border border-[#D9EADB] shadow-[0_2px_8px_rgba(0,0,0,0.03)] hover:shadow-md transition-all flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-stone-500 mb-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EBF4EE] text-[#236B48]">
                            <Moon className="w-3 h-3" />
                            Religion
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700">
                            {religionCategoryLabel(item.categorie)}
                          </span>
                        </div>
                        <span className="flex items-center gap-1 shrink-0">
                          {item.type === 'video' ? (
                            <Play className="w-3.5 h-3.5 text-[#E75A24]" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-[#236B48]" />
                          )}
                          {formatDuration(item.duree_secondes, item.type)}
                        </span>
                      </div>

                      <h3 className="font-bold text-stone-900 text-base leading-snug">
                        {item.titre}
                      </h3>
                      {item.description && (
                        <p className="text-xs text-stone-500 mt-2 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-stone-100">
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span
                          className={`px-2 py-0.5 rounded-md font-semibold ${
                            item.statut === 'publie'
                              ? 'bg-emerald-50 text-emerald-700'
                              : item.statut === 'brouillon'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {item.statut === 'publie'
                            ? 'Publié'
                            : item.statut === 'brouillon'
                            ? 'Brouillon'
                            : 'Archivé'}
                        </span>
                        <span>
                          {formatBytes(item.taille_octets)} · {formatDate(item.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewingReligion(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          {item.type === 'video' ? (
                            <Play className="w-3.5 h-3.5" />
                          ) : (
                            <BookOpen className="w-3.5 h-3.5" />
                          )}
                          <span>{item.type === 'video' ? 'Lire' : 'Ouvrir PDF'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewingReligion(item)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE7] text-stone-700 hover:text-[#C85A2B] text-xs font-semibold transition-colors cursor-pointer"
                          title="Voir et répondre aux commentaires"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{item.commentaires_count ?? 0}</span>
                        </button>

                        {item.can_edit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditReligionModal(item)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-stone-200/70 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
                              title="Modifier ce contenu Religion"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Modifier</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteReligion(item)}
                              disabled={deletingRelId === item.id}
                              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                              title="Supprimer ce contenu Religion"
                            >
                              {deletingRelId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal de lecture / prévisualisation (Vidéo ou PDF) */}
      {previewing && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreviewing(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  {previewing.chapitres?.matieres && (
                    <span
                      className="text-xs font-bold px-2.5 py-0.5 rounded-full"
                      style={{
                        backgroundColor: previewing.chapitres.matieres.couleur_bg,
                        color: previewing.chapitres.matieres.couleur_text,
                      }}
                    >
                      {previewing.chapitres.matieres.nom}
                    </span>
                  )}
                  {previewing.chapitres?.titre && (
                    <span className="text-xs text-stone-500 truncate">
                      {previewing.chapitres.titre}
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0F3833]">
                  {previewing.titre}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setPreviewing(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer shrink-0"
                title="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewing.type === 'video' ? (
              previewing.media_url ? (
                <VideoPlayer
                  title={previewing.titre}
                  duration={formatDuration(previewing.duree_secondes, previewing.type)}
                  durationSeconds={previewing.duree_secondes}
                  mediaUrl={previewing.media_url}
                />
              ) : (
                <div className="rounded-2xl bg-[#FAF7F2] border border-stone-200 p-10 text-center space-y-3">
                  <p className="text-sm font-bold text-stone-800">
                    Aucune vidéo n&apos;est encore attachée à ce cours.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewing;
                      setPreviewing(null);
                      openEditModal(target);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Importer une vidéo
                  </button>
                </div>
              )
            ) : (
              <PdfViewer
                title={previewing.titre}
                matiere={previewing.chapitres?.matieres?.nom ?? 'Cours'}
                url={previewing.media_url}
                heightClassName="h-[65vh] min-h-[420px]"
              />
            )}

            {previewing.description && (
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EAE3D6] text-xs sm:text-sm text-stone-700">
                <p className="font-bold text-stone-900 mb-1">Description pédagogique</p>
                <p className="whitespace-pre-line">{previewing.description}</p>
              </div>
            )}

            <div className="pt-2 border-t border-stone-200">
              <CourseComments
                coursId={previewing.id}
                chapterTitle={previewing.chapitres?.titre ?? previewing.titre}
                subjectName={previewing.chapitres?.matieres?.nom ?? 'Cours'}
                onCountChange={(count) => {
                  setCoursList((prev) =>
                    prev.map((c) =>
                      c.id === previewing.id ? { ...c, commentaires_count: count } : c
                    )
                  );
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal de modification */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-stone-200 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#0F3833]">Modifier le cours</h2>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditing(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Titre *</label>
                <input
                  type="text"
                  required
                  disabled={savingEdit}
                  value={editTitre}
                  onChange={(e) => setEditTitre(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  disabled={savingEdit}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              {editing.chapitre_id &&
                sousChapitres.some((sc) => sc.chapitre_id === editing.chapitre_id) && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Sous-chapitre <span className="font-normal text-stone-400">(optionnel)</span>
                    </label>
                    <select
                      value={editSousChapitreId}
                      disabled={savingEdit}
                      onChange={(e) => setEditSousChapitreId(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:border-[#E75A24]"
                    >
                      <option value="">Aucun sous-chapitre (chapitre général)</option>
                      {sousChapitres
                        .filter((sc) => sc.chapitre_id === editing.chapitre_id)
                        .map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.numero} — {sc.titre}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

              <div className="grid grid-cols-2 gap-3">
                {editing.type === 'video' ? (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Durée (minutes)
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={savingEdit}
                      value={editMinutes}
                      onChange={(e) => setEditMinutes(Number(e.target.value))}
                      className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                    />
                  </div>
                ) : (
                  <div className="flex items-end pb-2 text-xs text-stone-500">
                    Format : Document PDF
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Statut</label>
                  <select
                    value={editStatut}
                    disabled={savingEdit}
                    onChange={(e) => setEditStatut(e.target.value as PublicationStatus)}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="publie">Publié</option>
                    <option value="brouillon">Brouillon</option>
                    <option value="archive">Archivé</option>
                  </select>
                </div>
              </div>

              {editStatut === 'publie' && (
                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-stone-200 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#E75A24]" />
                      <span>Publication programmée (optionnel)</span>
                    </label>
                    {editPublishedAt && (
                      <button
                        type="button"
                        onClick={() => setEditPublishedAt('')}
                        className="text-[11px] font-semibold text-[#E75A24] hover:underline cursor-pointer"
                      >
                        Publier maintenant
                      </button>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    disabled={savingEdit}
                    value={editPublishedAt}
                    onChange={(e) => setEditPublishedAt(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-[#E75A24]"
                  />
                  <p className="text-[11px] text-stone-500">
                    Laissez vide pour rendre le cours immédiatement visible aux élèves.
                  </p>
                </div>
              )}

              {/* Remplacement / ajout du fichier vidéo ou PDF */}
              <div className="space-y-2 pt-1">
                <label className="block text-xs font-bold text-stone-700">
                  {editing.media_url
                    ? `Remplacer le fichier ${editing.type === 'video' ? 'vidéo' : 'PDF'} (optionnel)`
                    : `Ajouter un fichier ${editing.type === 'video' ? 'vidéo' : 'PDF'}`}
                </label>
                <div
                  onClick={() => !savingEdit && editFileInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-300 hover:border-[#E75A24] rounded-2xl p-4 bg-[#FAF7F2] text-center cursor-pointer transition-colors"
                >
                  <input
                    ref={editFileInputRef}
                    type="file"
                    disabled={savingEdit}
                    accept={editing.type === 'video' ? 'video/mp4,video/webm' : 'application/pdf'}
                    onChange={(e) => setEditReplacementFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-stone-700">
                    <Upload className="w-4 h-4 text-[#E75A24]" />
                    <span>
                      {editReplacementFile
                        ? `${editReplacementFile.name} (${formatBytes(editReplacementFile.size)})`
                        : editing.type === 'video'
                        ? 'Choisir une nouvelle vidéo (MP4 / WEBM)'
                        : 'Choisir un nouveau document PDF'}
                    </span>
                  </div>
                </div>

                {savingEdit && editReplacementFile && editUploadProgress && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-semibold text-stone-600">
                      <span>Transfert en cours...</span>
                      <span className="text-[#E75A24]">{editUploadProgress.percent} %</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-[#E75A24] rounded-full transition-all"
                        style={{ width: `${editUploadProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:bg-stone-50 cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingEdit ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>
                    {savingEdit && editUploadProgress
                      ? `Envoi (${editUploadProgress.percent} %)...`
                      : 'Enregistrer'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal prévisualisation contenu Religion */}
      {previewingReligion && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setPreviewingReligion(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 border border-stone-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EBF4EE] text-[#236B48]">
                    <Moon className="w-3 h-3" />
                    Religion
                  </span>
                  <span className="text-xs text-stone-500">
                    {religionCategoryLabel(previewingReligion.categorie)}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0F3833]">
                  {previewingReligion.titre}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setPreviewingReligion(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer shrink-0"
                title="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {previewingReligion.type === 'video' ? (
              <VideoPlayer
                title={previewingReligion.titre}
                duration={formatDuration(previewingReligion.duree_secondes, 'video')}
                durationSeconds={previewingReligion.duree_secondes}
                mediaUrl={previewingReligion.fichier_url}
              />
            ) : (
              <PdfViewer
                title={previewingReligion.titre}
                matiere={religionCategoryLabel(previewingReligion.categorie)}
                url={previewingReligion.fichier_url}
                size={formatBytes(previewingReligion.taille_octets)}
                heightClassName="h-[65vh] min-h-[420px]"
              />
            )}

            {previewingReligion.description && (
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#EAE3D6] text-xs sm:text-sm text-stone-700">
                <p className="font-bold text-stone-900 mb-1">Description</p>
                <p className="whitespace-pre-line">{previewingReligion.description}</p>
              </div>
            )}

            <div className="pt-2 border-t border-stone-200">
              <CourseComments
                coursId={previewingReligion.id}
                apiBasePath={`/api/religion/contenus/${previewingReligion.id}/commentaires`}
                chapterTitle={previewingReligion.titre}
                subjectName={religionCategoryLabel(previewingReligion.categorie)}
                onCountChange={(count) => {
                  setReligionList((prev) =>
                    prev.map((c) =>
                      c.id === previewingReligion.id
                        ? { ...c, commentaires_count: count }
                        : c
                    )
                  );
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal modification contenu Religion */}
      {editingReligion && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 border border-stone-200 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#0F3833] flex items-center gap-2">
                <Moon className="w-4 h-4 text-[#236B48]" />
                <span>Modifier le contenu Religion</span>
              </h2>
              <button
                type="button"
                disabled={savingRelEdit}
                onClick={() => setEditingReligion(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveReligionEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Titre *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  disabled={savingRelEdit}
                  value={editRelTitre}
                  onChange={(e) => setEditRelTitre(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Parcours</label>
                  <select
                    value={editRelCategorie}
                    disabled={savingRelEdit}
                    onChange={(e) => setEditRelCategorie(e.target.value as ReligionCategorie)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    {RELIGION_PARCOURS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Statut</label>
                  <select
                    value={editRelStatut}
                    disabled={savingRelEdit}
                    onChange={(e) => setEditRelStatut(e.target.value as PublicationStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-sm bg-white focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="publie">Publié</option>
                    <option value="brouillon">Brouillon</option>
                    <option value="archive">Archivé</option>
                  </select>
                </div>
              </div>

              {editingReligion.type === 'video' && (
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Durée (minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={savingRelEdit}
                    value={editRelMinutes}
                    onChange={(e) => setEditRelMinutes(Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  disabled={savingRelEdit}
                  value={editRelDesc}
                  onChange={(e) => setEditRelDesc(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#E75A24]"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-bold text-stone-700">
                  Remplacer le fichier {editingReligion.type === 'video' ? 'vidéo' : 'PDF'} (optionnel)
                </label>
                <div
                  onClick={() => !savingRelEdit && editReligionFileInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-300 hover:border-[#E75A24] rounded-2xl p-4 bg-[#FAF7F2] text-center cursor-pointer transition-colors"
                >
                  <input
                    ref={editReligionFileInputRef}
                    type="file"
                    disabled={savingRelEdit}
                    accept={
                      editingReligion.type === 'video' ? 'video/mp4,video/webm' : 'application/pdf'
                    }
                    onChange={(e) => setEditRelFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-stone-700">
                    <Upload className="w-4 h-4 text-[#E75A24]" />
                    <span>
                      {editRelFile
                        ? `${editRelFile.name} (${formatBytes(editRelFile.size)})`
                        : editingReligion.type === 'video'
                        ? 'Choisir une nouvelle vidéo (MP4 / WEBM)'
                        : 'Choisir un nouveau document PDF'}
                    </span>
                  </div>
                </div>

                {savingRelEdit && editRelFile && editRelUploadProgress && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-semibold text-stone-600">
                      <span>Transfert en cours...</span>
                      <span className="text-[#E75A24]">{editRelUploadProgress.percent} %</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-[#E75A24] rounded-full transition-all"
                        style={{ width: `${editRelUploadProgress.percent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={savingRelEdit}
                  onClick={() => setEditingReligion(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:bg-stone-50 cursor-pointer disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingRelEdit}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingRelEdit ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>
                    {savingRelEdit && editRelUploadProgress
                      ? `Envoi (${editRelUploadProgress.percent} %)...`
                      : 'Enregistrer'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
