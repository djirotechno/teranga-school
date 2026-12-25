'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ticket,
  Plus,
  Copy,
  Link2,
  Trash2,
  CheckCircle2,
  X,
  Loader2,
  Search,
  Users,
  Sparkles,
  Power,
  Calendar,
  Building2,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils/formatters';

interface FilleulItem {
  id: string;
  eleve_id: string;
  eleve_nom: string;
  eleve_phone: string | null;
  eleve_etablissement: string | null;
  created_at: string;
}

interface ReferralCodeItem {
  id: string;
  code: string;
  label: string;
  description: string;
  max_utilisations: number | null;
  utilisations_count: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  creator_name: string | null;
  filleuls: FilleulItem[];
}

interface StatsData {
  total_codes: number;
  active_codes: number;
  total_utilisations: number;
}

function generateRandomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TRG-${suffix}`;
}

function getCodeStatus(item: ReferralCodeItem): {
  label: string;
  className: string;
} {
  if (!item.is_active) {
    return {
      label: 'Désactivé',
      className: 'bg-stone-100 text-stone-600 border-stone-200',
    };
  }
  if (item.expires_at && new Date(item.expires_at).getTime() <= Date.now()) {
    return {
      label: 'Expiré',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (
    item.max_utilisations !== null &&
    item.utilisations_count >= item.max_utilisations
  ) {
    return {
      label: 'Épuisé',
      className: 'bg-red-50 text-red-700 border-red-200',
    };
  }
  return {
    label: 'Actif',
    className: 'bg-[#EBF4EE] text-[#236B48] border-[#D9EADB]',
  };
}

export default function AdminParrainagePage() {
  const [codes, setCodes] = useState<ReferralCodeItem[]>([]);
  const [stats, setStats] = useState<StatsData>({
    total_codes: 0,
    active_codes: 0,
    total_utilisations: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newMaxUses, setNewMaxUses] = useState('');
  const [newExpiresAt, setNewExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);

  const [selectedCodeForFilleuls, setSelectedCodeForFilleuls] =
    useState<ReferralCodeItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const fetchCodes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/parrainage', { credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || 'Impossible de charger les codes de parrainage.');
        return;
      }
      setCodes(json.codes ?? []);
      setStats(
        json.stats ?? {
          total_codes: 0,
          active_codes: 0,
          total_utilisations: 0,
        }
      );
    } catch {
      setErrorMsg('Erreur réseau lors du chargement des codes de parrainage.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCodes();
  }, [fetchCodes]);

  const filteredCodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return codes;
    return codes.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [codes, search]);

  const handleOpenCreate = () => {
    setNewCode(generateRandomCode());
    setNewLabel('');
    setNewDescription('');
    setNewMaxUses('');
    setNewExpiresAt('');
    setErrorMsg(null);
    setIsCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreating(true);
    try {
      const maxVal = newMaxUses.trim() ? Number(newMaxUses.trim()) : null;
      if (maxVal !== null && (!Number.isInteger(maxVal) || maxVal < 1)) {
        setErrorMsg("La limite d'utilisations doit être un nombre entier positif.");
        setCreating(false);
        return;
      }

      const res = await fetch('/api/admin/parrainage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          code: newCode.trim().toUpperCase(),
          label: newLabel.trim(),
          description: newDescription.trim(),
          max_utilisations: maxVal,
          expires_at: newExpiresAt ? new Date(`${newExpiresAt}T23:59:59`).toISOString() : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || 'Impossible de créer le code.');
        return;
      }

      setIsCreateOpen(false);
      showToast(`Code « ${json.code?.code ?? newCode} » créé avec succès.`);
      void fetchCodes();
    } catch {
      setErrorMsg('Erreur réseau lors de la création du code.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (item: ReferralCodeItem) => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/parrainage/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        showToast(json.error || 'Erreur lors de la mise à jour.');
        return;
      }
      showToast(
        item.is_active
          ? `Code « ${item.code} » désactivé.`
          : `Code « ${item.code} » réactivé.`
      );
      void fetchCodes();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ReferralCodeItem) => {
    const confirmed = window.confirm(
      `Supprimer définitivement le code « ${item.code} » ?`
    );
    if (!confirmed) return;

    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/parrainage/${item.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        showToast(json.error || 'Impossible de supprimer ce code.');
        return;
      }
      showToast(`Code « ${item.code} » supprimé.`);
      void fetchCodes();
    } finally {
      setBusyId(null);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label);
    } catch {
      showToast('Impossible de copier dans le presse-papiers.');
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto pb-12">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toast}</p>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F3833] tracking-tight">
            Codes de parrainage
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Créez et gérez les codes de parrainage utilisables par les élèves lors de leur inscription.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold shadow-xs transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau code</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FBECE2] text-[#E75A24] flex items-center justify-center shrink-0">
            <Ticket className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-500">Codes créés</p>
            <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
              {stats.total_codes}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF4EE] text-[#236B48] flex items-center justify-center shrink-0">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-500">Codes actifs</p>
            <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
              {stats.active_codes}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E6F0FA] text-[#1D63B8] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-stone-500">Inscriptions parrainées</p>
            <p className="text-2xl font-extrabold text-stone-900 tabular-nums">
              {stats.total_utilisations}
            </p>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-stone-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par code, parrain ou campagne..."
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-stone-200/80 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-[#0F3833] focus:ring-2 focus:ring-[#0F3833]/10"
        />
      </div>

      {errorMsg && !isCreateOpen && (
        <div className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="bg-white rounded-3xl p-12 border border-stone-200/70 flex items-center justify-center gap-3 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement des codes de parrainage...</span>
        </div>
      ) : filteredCodes.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-stone-200/70 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#FBECE2] text-[#E75A24] flex items-center justify-center mx-auto">
            <Ticket className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-extrabold text-stone-900">
            {search ? 'Aucun code correspondant' : 'Aucun code de parrainage'}
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
            Créez votre premier code de parrainage pour suivre les inscriptions issues de vos ambassadeurs, lycées ou campagnes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCodes.map((item) => {
            const status = getCodeStatus(item);
            const shareUrl =
              typeof window !== 'undefined'
                ? `${window.location.origin}/inscription?code=${encodeURIComponent(item.code)}`
                : `/inscription?code=${encodeURIComponent(item.code)}`;

            return (
              <div
                key={item.id}
                className="bg-white rounded-3xl p-5 border border-stone-200/70 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-lg font-extrabold text-[#0F3833] tracking-wider bg-[#F8F5EE] px-3 py-1 rounded-xl border border-stone-200/80">
                          {item.code}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </div>
                      {item.label && (
                        <p className="text-sm font-bold text-stone-800 truncate pt-1">
                          {item.label}
                        </p>
                      )}
                      {item.description && (
                        <p className="text-xs text-stone-500 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-stone-100 font-semibold tabular-nums">
                      <Users className="w-3.5 h-3.5 text-[#E75A24]" />
                      {item.utilisations_count}
                      {item.max_utilisations !== null
                        ? ` / ${item.max_utilisations}`
                        : ''}{' '}
                      utilisation{item.utilisations_count > 1 ? 's' : ''}
                    </span>

                    {item.expires_at && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-stone-100 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-stone-500" />
                        Expire le{' '}
                        {new Date(item.expires_at).toLocaleDateString('fr-FR')}
                      </span>
                    )}

                    <span className="text-stone-400">
                      Créé {formatRelativeTime(item.created_at)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyText(item.code, `Code « ${item.code} » copié.`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Code</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void copyText(shareUrl, `Lien d'inscription copié pour ${item.code}.`)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FBECE2] hover:bg-[#F5DCCB] text-[#C85A2B] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Lien</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedCodeForFilleuls(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EBF4EE] hover:bg-[#DCECE2] text-[#236B48] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Filleuls ({item.filleuls.length})</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleToggleActive(item)}
                      title={item.is_active ? 'Désactiver le code' : 'Réactiver le code'}
                      className={`p-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                        item.is_active
                          ? 'bg-white border-stone-200 text-stone-600 hover:bg-amber-50 hover:text-amber-700'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleDelete(item)}
                      title="Supprimer le code"
                      className="p-2 rounded-xl bg-white border border-stone-200 text-stone-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200/80 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#FBECE2] text-[#E75A24] flex items-center justify-center">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0F3833]">
                    Nouveau code de parrainage
                  </h2>
                  <p className="text-xs text-stone-500">
                    Utilisable par les élèves lors de leur inscription
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Code de parrainage *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    value={newCode}
                    onChange={(e) =>
                      setNewCode(e.target.value.toUpperCase().replace(/\s+/g, ''))
                    }
                    placeholder="ex : TERANGA2026"
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#F8F5EE] border border-stone-200 text-sm font-mono font-bold text-[#0F3833] tracking-wider focus:outline-none focus:bg-white focus:border-[#0F3833]"
                  />
                  <button
                    type="button"
                    onClick={() => setNewCode(generateRandomCode())}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer shrink-0"
                    title="Générer un code aléatoire"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Générer</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Parrain / Campagne
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="ex : Ambassadeur Lycée Lamine Guèye"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EE] border border-stone-200 text-sm text-stone-800 focus:outline-none focus:bg-white focus:border-[#0F3833]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1.5">
                    Limite d&apos;utilisations (facultatif)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={newMaxUses}
                    onChange={(e) => setNewMaxUses(e.target.value)}
                    placeholder="Illimité"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EE] border border-stone-200 text-sm text-stone-800 focus:outline-none focus:bg-white focus:border-[#0F3833]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1.5">
                    Date d&apos;expiration (facultatif)
                  </label>
                  <input
                    type="date"
                    value={newExpiresAt}
                    onChange={(e) => setNewExpiresAt(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EE] border border-stone-200 text-sm text-stone-800 focus:outline-none focus:bg-white focus:border-[#0F3833]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1.5">
                  Description interne (facultatif)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Notes sur cette campagne ou ce parrain..."
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F8F5EE] border border-stone-200 text-sm text-stone-800 focus:outline-none focus:bg-white focus:border-[#0F3833] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Créer le code</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Filleuls Modal */}
      {selectedCodeForFilleuls && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-stone-200/80 space-y-4 max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0F3833]">
                  Filleuls — {selectedCodeForFilleuls.code}
                </h2>
                <p className="text-xs text-stone-500">
                  {selectedCodeForFilleuls.filleuls.length} inscription
                  {selectedCodeForFilleuls.filleuls.length > 1 ? 's' : ''} enregistrée
                  {selectedCodeForFilleuls.filleuls.length > 1 ? 's' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCodeForFilleuls(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2.5 pr-1">
              {selectedCodeForFilleuls.filleuls.length === 0 ? (
                <div className="py-10 text-center text-xs sm:text-sm text-stone-500">
                  Aucun élève ne s&apos;est encore inscrit avec ce code.
                </div>
              ) : (
                selectedCodeForFilleuls.filleuls.map((f) => (
                  <div
                    key={f.id}
                    className="p-3.5 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {f.eleve_nom}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
                        {f.eleve_phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {f.eleve_phone}
                          </span>
                        )}
                        {f.eleve_etablissement && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {f.eleve_etablissement}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-[11px] font-medium text-stone-400 shrink-0">
                      {formatRelativeTime(f.created_at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
