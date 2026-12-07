'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  Film,
  Loader2,
  Search,
  Trash2,
  AlertCircle,
  Archive,
  Eye,
  X,
} from 'lucide-react';
import type { PublicationStatus } from '@/types/pedagogie';
import { AdminMatieresTab } from '@/components/metier/AdminMatieresTab';

interface AdminCoursRow {
  id: string;
  titre: string;
  type: 'video' | 'document';
  statut: PublicationStatus;
  duree_secondes: number;
  vues_count: number;
  chapitre_titre: string;
  matiere_nom: string;
  enseignant_nom: string;
  created_at: string;
}

interface AdminDocumentRow {
  id: string;
  titre: string;
  categorie: string;
  statut: PublicationStatus;
  taille_octets: number;
  telechargements_count: number;
  chapitre_titre: string;
  matiere_nom: string;
  enseignant_nom: string;
  created_at: string;
}

interface AdminExerciceRow {
  id: string;
  titre: string;
  type: string;
  difficulte: string;
  statut: PublicationStatus;
  chapitre_titre: string;
  matiere_nom: string;
  enseignant_nom: string;
  created_at: string;
}

interface AdminContenusPayload {
  stats: {
    totalCours: number;
    totalDocuments: number;
    totalExercices: number;
    publies: number;
    brouillons: number;
    archives: number;
  };
  cours: AdminCoursRow[];
  documents: AdminDocumentRow[];
  exercices: AdminExerciceRow[];
}

type ContentKind = 'cours' | 'document' | 'exercice';
type AdminContenuTab = ContentKind | 'matieres';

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

export default function AdminContenusPage() {
  const [data, setData] = useState<AdminContenusPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminContenuTab>('matieres');
  const [statusFilter, setStatusFilter] = useState<'all' | PublicationStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<{
    kind: ContentKind;
    id: string;
    titre: string;
  } | null>(null);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = useCallback((text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadContenus = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/contenus', { credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de charger les contenus.', true);
        return;
      }
      setData(json as AdminContenusPayload);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContenus();
  }, [loadContenus]);

  const handleChangeStatus = async (
    kind: ContentKind,
    id: string,
    statut: PublicationStatus
  ) => {
    setBusyId(id);
    try {
      const res = await fetch('/api/admin/contenus', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ kind, id, statut }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Mise à jour impossible.', true);
        return;
      }
      showToast(`Statut mis à jour : ${STATUS_BADGES[statut].label}.`);
      await loadContenus();
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      const res = await fetch('/api/admin/contenus', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ kind: confirmDelete.kind, id: confirmDelete.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Suppression impossible.', true);
        return;
      }
      showToast(`« ${confirmDelete.titre} » supprimé définitivement.`);
      setConfirmDelete(null);
      await loadContenus();
    } finally {
      setBusyId(null);
    }
  };

  const filteredCours = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.cours ?? []).filter((item) => {
      if (statusFilter !== 'all' && item.statut !== statusFilter) return false;
      if (!q) return true;
      return (
        item.titre.toLowerCase().includes(q) ||
        item.matiere_nom.toLowerCase().includes(q) ||
        item.chapitre_titre.toLowerCase().includes(q) ||
        item.enseignant_nom.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, statusFilter]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.documents ?? []).filter((item) => {
      if (statusFilter !== 'all' && item.statut !== statusFilter) return false;
      if (!q) return true;
      return (
        item.titre.toLowerCase().includes(q) ||
        item.matiere_nom.toLowerCase().includes(q) ||
        item.enseignant_nom.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, statusFilter]);

  const filteredExos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.exercices ?? []).filter((item) => {
      if (statusFilter !== 'all' && item.statut !== statusFilter) return false;
      if (!q) return true;
      return (
        item.titre.toLowerCase().includes(q) ||
        item.matiere_nom.toLowerCase().includes(q) ||
        item.enseignant_nom.toLowerCase().includes(q)
      );
    });
  }, [data, searchQuery, statusFilter]);

  const stats = data?.stats ?? {
    totalCours: 0,
    totalDocuments: 0,
    totalExercices: 0,
    publies: 0,
    brouillons: 0,
    archives: 0,
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs sm:text-sm font-medium border ${
            toast.error
              ? 'bg-red-900 text-white border-red-700'
              : 'bg-[#0F3833] text-white border-white/10'
          }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
          Gestion des contenus
        </h1>
        <p className="text-stone-500 text-sm sm:text-base mt-1">
          Supervisez, publiez ou archivez les cours vidéo, documents PDF et exercices de la plateforme.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Cours</span>
            <Film className="w-4 h-4 text-[#E75A24]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] mt-2">
            {stats.totalCours}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Bibliothèque PDF</span>
            <BookOpen className="w-4 h-4 text-[#236B48]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] mt-2">
            {stats.totalDocuments}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Exercices</span>
            <ClipboardList className="w-4 h-4 text-[#6644B8]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] mt-2">
            {stats.totalExercices}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-[#EAE3D6] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Publiés / Brouillons</span>
            <Eye className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] mt-2">
            {stats.publies}
            <span className="text-sm font-semibold text-stone-400 ml-1.5">
              / {stats.brouillons} br.
            </span>
          </p>
        </div>
      </div>

      {/* Tabs + Search + Status filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(
            [
              { key: 'matieres', label: 'Matières & Chapitres' },
              { key: 'cours', label: `Cours (${stats.totalCours})` },
              { key: 'document', label: `Bibliothèque (${stats.totalDocuments})` },
              { key: 'exercice', label: `Exercices (${stats.totalExercices})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-[#0F3833] text-white shadow-xs'
                  : 'bg-white border border-stone-200 text-stone-600 hover:text-stone-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab !== 'matieres' && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un titre, matière..."
                className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-stone-200 text-xs sm:text-sm text-stone-800 focus:outline-none focus:border-[#E75A24]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PublicationStatus)}
              className="px-3 py-2 bg-white rounded-xl border border-stone-200 text-xs sm:text-sm font-medium text-stone-700 focus:outline-none focus:border-[#E75A24]"
            >
              <option value="all">Tous les statuts</option>
              <option value="publie">Publiés</option>
              <option value="brouillon">Brouillons</option>
              <option value="archive">Archivés</option>
            </select>
          </div>
        )}
      </div>

      {/* Content List */}
      {activeTab === 'matieres' ? (
        <AdminMatieresTab onNotify={showToast} />
      ) : (
      <div className="bg-white rounded-3xl border border-[#EAE3D6] shadow-[0_2px_8px_rgba(0,0,0,0.03)] overflow-hidden">
        {isLoading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
            <span>Chargement des contenus pédagogiques...</span>
          </div>
        ) : activeTab === 'cours' ? (
          filteredCours.length === 0 ? (
            <div className="p-10 text-center text-stone-500 text-sm">
              Aucun cours ne correspond aux filtres sélectionnés.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredCours.map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#FBECE2] text-[#C85A2B] flex items-center justify-center shrink-0">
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
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {item.matiere_nom} · {item.chapitre_titre} · Par {item.enseignant_nom} ·{' '}
                        {formatDate(item.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                    <select
                      disabled={busyId === item.id}
                      value={item.statut}
                      onChange={(e) =>
                        handleChangeStatus('cours', item.id, e.target.value as PublicationStatus)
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
                      onClick={() =>
                        setConfirmDelete({ kind: 'cours', id: item.id, titre: item.titre })
                      }
                      className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Supprimer ce cours"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'document' ? (
          filteredDocs.length === 0 ? (
            <div className="p-10 text-center text-stone-500 text-sm">
              Aucun document ne correspond aux filtres sélectionnés.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#EBF4EE] text-[#236B48] flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <h3 className="font-bold text-stone-900 text-sm sm:text-base truncate">
                          {doc.titre}
                        </h3>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_BADGES[doc.statut].className}`}
                        >
                          {STATUS_BADGES[doc.statut].label}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {doc.matiere_nom} · {doc.categorie.toUpperCase()} ({formatFileSize(doc.taille_octets)}) ·{' '}
                        {doc.telechargements_count} téléchargement(s) · {formatDate(doc.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                    <select
                      disabled={busyId === doc.id}
                      value={doc.statut}
                      onChange={(e) =>
                        handleChangeStatus('document', doc.id, e.target.value as PublicationStatus)
                      }
                      className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#E75A24]"
                    >
                      <option value="publie">Publié</option>
                      <option value="brouillon">Brouillon</option>
                      <option value="archive">Archivé</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyId === doc.id}
                      onClick={() =>
                        setConfirmDelete({ kind: 'document', id: doc.id, titre: doc.titre })
                      }
                      className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Supprimer ce document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : filteredExos.length === 0 ? (
          <div className="p-10 text-center text-stone-500 text-sm">
            Aucun exercice ne correspond aux filtres sélectionnés.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredExos.map((exo) => (
              <div
                key={exo.id}
                className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#F0EDFA] text-[#6644B8] flex items-center justify-center shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2">
                      <h3 className="font-bold text-stone-900 text-sm sm:text-base truncate">
                        {exo.titre}
                      </h3>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_BADGES[exo.statut].className}`}
                      >
                        {STATUS_BADGES[exo.statut].label}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {exo.matiere_nom} · {exo.chapitre_titre} · {exo.type.toUpperCase()} · Difficulté{' '}
                      {exo.difficulte} · {formatDate(exo.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                  <select
                    disabled={busyId === exo.id}
                    value={exo.statut}
                    onChange={(e) =>
                      handleChangeStatus('exercice', exo.id, e.target.value as PublicationStatus)
                    }
                    className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#E75A24]"
                  >
                    <option value="publie">Publié</option>
                    <option value="brouillon">Brouillon</option>
                    <option value="archive">Archivé</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyId === exo.id}
                    onClick={() =>
                      setConfirmDelete({ kind: 'exercice', id: exo.id, titre: exo.titre })
                    }
                    className="p-2 rounded-xl text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    title="Supprimer cet exercice"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-red-50 text-red-600">
                  <Archive className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-stone-900">Confirmer la suppression</h2>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-stone-600 leading-relaxed">
              Voulez-vous vraiment supprimer définitivement{' '}
              <span className="font-bold text-stone-900">« {confirmDelete.titre} »</span> ? Cette action est irréversible.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={busyId === confirmDelete.id}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-red-600 hover:bg-red-700 text-white inline-flex items-center gap-2 disabled:opacity-60"
              >
                {busyId === confirmDelete.id && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Supprimer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
