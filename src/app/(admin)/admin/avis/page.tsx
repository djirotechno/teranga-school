'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Star,
  Search,
  Loader2,
  CheckCircle2,
  Archive,
  Trash2,
  Eye,
  MessageSquareHeart,
  Building2,
  Phone,
  Sparkles,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils/formatters';

interface AvisAdminItem {
  id: string;
  note: number;
  categorie: string;
  commentaire: string;
  pole: 'ecole' | 'religion';
  statut: 'nouveau' | 'lu' | 'archive';
  created_at: string;
  eleve: {
    id: string;
    full_name: string;
    phone: string | null;
    etablissement: string | null;
    niveau: string | null;
    serie: string | null;
  };
}

interface AvisStats {
  total: number;
  nouveaux: number;
  moyenne: number;
  repartition: Record<number, number>;
}

const CATEGORIE_LABELS: Record<string, string> = {
  cours: 'Cours & vidéos',
  professeurs: 'Enseignants & suivi',
  bug: 'Problème technique',
  suggestion: 'Suggestion',
  autre: 'Autre',
};

export default function AdminAvisPage() {
  const [avis, setAvis] = useState<AvisAdminItem[]>([]);
  const [stats, setStats] = useState<AvisStats>({
    total: 0,
    nouveaux: 0,
    moyenne: 0,
    repartition: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<'all' | 'nouveau' | 'lu' | 'archive'>('all');
  const [poleFilter, setPoleFilter] = useState<'all' | 'ecole' | 'religion'>('all');
  const [noteFilter, setNoteFilter] = useState<number | 'all'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const fetchAvis = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/avis', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = await res.json();
      setAvis((json.avis as AvisAdminItem[]) ?? []);
      if (json.stats) setStats(json.stats as AvisStats);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAvis();
  }, [fetchAvis]);

  const handleUpdateStatut = async (
    item: AvisAdminItem,
    statut: 'nouveau' | 'lu' | 'archive'
  ) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/avis/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ statut }),
      });
      if (!res.ok) {
        showToast('Impossible de mettre à jour le statut.');
        return;
      }
      showToast(
        statut === 'lu'
          ? 'Avis marqué comme lu.'
          : statut === 'archive'
          ? 'Avis archivé.'
          : 'Avis remis en nouveau.'
      );
      void fetchAvis();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: AvisAdminItem) => {
    if (!window.confirm(`Supprimer l'avis de ${item.eleve.full_name} ?`)) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/avis/${item.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        showToast('Impossible de supprimer cet avis.');
        return;
      }
      showToast('Avis supprimé.');
      void fetchAvis();
    } finally {
      setBusyId(null);
    }
  };

  const filteredAvis = useMemo(() => {
    const q = search.trim().toLowerCase();
    return avis.filter((item) => {
      if (statutFilter !== 'all' && item.statut !== statutFilter) return false;
      if (poleFilter !== 'all' && item.pole !== poleFilter) return false;
      if (noteFilter !== 'all' && item.note !== noteFilter) return false;
      if (!q) return true;
      return (
        item.commentaire.toLowerCase().includes(q) ||
        item.eleve.full_name.toLowerCase().includes(q) ||
        (item.eleve.etablissement ?? '').toLowerCase().includes(q) ||
        (CATEGORIE_LABELS[item.categorie] ?? item.categorie).toLowerCase().includes(q)
      );
    });
  }, [avis, search, statutFilter, poleFilter, noteFilter]);

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto pb-12">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toast}</p>
        </div>
      )}

      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
          Avis des élèves
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-1">
          Retours internes soumis par les élèves (Pôle École et Pôle Religion).
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF3E2] text-[#D97706] flex items-center justify-center shrink-0">
            <Star className="w-6 h-6 fill-[#FDB813] text-[#FDB813]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-500">Note moyenne</p>
            <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
              {stats.total > 0 ? `${stats.moyenne} / 5` : '—'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FBECE2] text-[#E75A24] flex items-center justify-center shrink-0">
            <MessageSquareHeart className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-500">Total des avis</p>
            <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
              {stats.total}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF4EE] text-[#236B48] flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-500">Nouveaux à lire</p>
            <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
              {stats.nouveaux}
            </p>
          </div>
        </div>
      </div>

      {/* Filtres & Recherche */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/70 shadow-xs space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par élève, établissement ou contenu de l'avis..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-stone-200/80 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:bg-white focus:border-[#0F3833]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'nouveau', 'lu', 'archive'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatutFilter(st)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                statutFilter === st
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {st === 'all'
                ? 'Tous'
                : st === 'nouveau'
                ? `Nouveaux (${stats.nouveaux})`
                : st === 'lu'
                ? 'Lus'
                : 'Archivés'}
            </button>
          ))}

          <span className="h-4 w-px bg-stone-200 mx-1 hidden sm:inline-block" />

          {(['all', 'ecole', 'religion'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPoleFilter(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                poleFilter === p
                  ? 'bg-[#E75A24] text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {p === 'all' ? 'Tous les pôles' : p === 'ecole' ? 'Pôle École' : 'Pôle Religion'}
            </button>
          ))}

          <select
            value={noteFilter}
            onChange={(e) =>
              setNoteFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="ml-auto px-3 py-1.5 rounded-xl bg-stone-100 text-xs font-bold text-stone-700 border border-stone-200/80 cursor-pointer"
          >
            <option value="all">Toutes les notes</option>
            <option value="5">5 étoiles ({stats.repartition[5] ?? 0})</option>
            <option value="4">4 étoiles ({stats.repartition[4] ?? 0})</option>
            <option value="3">3 étoiles ({stats.repartition[3] ?? 0})</option>
            <option value="2">2 étoiles ({stats.repartition[2] ?? 0})</option>
            <option value="1">1 étoile ({stats.repartition[1] ?? 0})</option>
          </select>
        </div>
      </div>

      {/* Liste des avis */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 border border-stone-200/70 flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement des avis...</span>
        </div>
      ) : filteredAvis.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-stone-200/70 text-center space-y-2">
          <p className="text-base font-extrabold text-stone-800">
            Aucun avis à afficher
          </p>
          <p className="text-xs sm:text-sm text-stone-500">
            Les avis envoyés par les élèves depuis leur espace apparaîtront ici.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredAvis.map((item) => (
            <div
              key={item.id}
              className={`bg-white rounded-3xl p-5 border shadow-xs space-y-3 transition-colors ${
                item.statut === 'nouveau'
                  ? 'border-[#E75A24]/40 bg-[#FFFDFB]'
                  : 'border-stone-200/70'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm text-stone-900">
                      {item.eleve.full_name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        item.pole === 'religion'
                          ? 'bg-[#EBF4EE] text-[#236B48]'
                          : 'bg-[#FBECE2] text-[#C85A2B]'
                      }`}
                    >
                      {item.pole === 'religion' ? 'Pôle Religion' : 'Pôle École'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-stone-100 text-stone-600">
                      {CATEGORIE_LABELS[item.categorie] ?? item.categorie}
                    </span>
                    {item.statut === 'nouveau' && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-[#E75A24] text-white">
                        Nouveau
                      </span>
                    )}
                    {item.statut === 'archive' && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-stone-200 text-stone-600">
                        Archivé
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                    {item.eleve.etablissement && (
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-stone-400" />
                        {item.eleve.etablissement}
                      </span>
                    )}
                    {item.eleve.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-stone-400" />
                        {item.eleve.phone}
                      </span>
                    )}
                    <span>{formatRelativeTime(item.created_at)}</span>
                  </div>
                </div>

                {/* Note étoiles */}
                <div className="flex items-center gap-0.5 shrink-0">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        s <= item.note
                          ? 'fill-[#FDB813] text-[#FDB813]'
                          : 'text-stone-200'
                      }`}
                    />
                  ))}
                  <span className="ml-1.5 text-xs font-extrabold text-stone-700 tabular-nums">
                    {item.note}/5
                  </span>
                </div>
              </div>

              <p className="text-sm text-stone-800 leading-relaxed whitespace-pre-line bg-[#FAF8F4] rounded-2xl p-3.5 border border-stone-100">
                {item.commentaire}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                {item.statut !== 'lu' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleUpdateStatut(item, 'lu')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EBF4EE] hover:bg-[#DCECE2] text-[#236B48] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Marquer lu</span>
                  </button>
                )}
                {item.statut !== 'archive' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleUpdateStatut(item, 'archive')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Archiver</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleDelete(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-stone-500 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
