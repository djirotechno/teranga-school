'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  CreditCard,
  Clock,
  ChevronRight,
  Check,
  X,
  Loader2,
  AlertCircle,
  Search,
  RefreshCw,
  Download,
  Plus,
  Bell,
  Ban,
  Trash2,
  ShieldCheck,
  Sparkles,
  CalendarClock,
  Lock,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { hasAdminPermission } from '@/lib/admin-permissions';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import type {
  AdminSubscriptionRow,
  PaiementMethode,
  StudentOption,
} from '@/types/user';

type EffectiveStatus = 'actif' | 'expire_bientot' | 'en_attente' | 'expire';
type StatusFilter = 'all' | EffectiveStatus;
type MethodFilter = 'all' | PaiementMethode;
type ManualPlanType = 'mensuel' | 'annuel' | 'bourse' | 'personnalise';

const METHOD_LABELS: Record<PaiementMethode, string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  manuel: 'Manuel',
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getEffectiveStatus(item: AdminSubscriptionRow, nowMs: number): EffectiveStatus {
  if (item.statut === 'en_attente') return 'en_attente';
  if (item.statut === 'expire' || item.statut === 'a_renouveler') return 'expire';
  if (item.statut === 'actif') {
    if (item.date_fin) {
      const endMs = new Date(item.date_fin).getTime();
      if (endMs <= nowMs) return 'expire';
      if (endMs - nowMs <= SEVEN_DAYS_MS) return 'expire_bientot';
    }
    return 'actif';
  }
  return 'expire';
}

function getRemainingDays(dateFin?: string | null): number | null {
  if (!dateFin) return null;
  const diff = new Date(dateFin).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (24 * 60 * 60 * 1000)));
}

function formatDateFr(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-SN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTimeFr(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-SN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminAbonnementsPage() {
  const { profile: currentProfile } = useCurrentProfile();
  const canWriteAbonnements = hasAdminPermission(
    currentProfile?.role,
    currentProfile?.admin_permissions,
    'abonnements',
    'write'
  );
  const [subscriptions, setSubscriptions] = useState<AdminSubscriptionRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [providerLabel, setProviderLabel] = useState('NabooPay');
  const [providerConfigured, setProviderConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Filtres & recherche
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');

  // Modale détails & actions
  const [selectedDetailModal, setSelectedDetailModal] = useState<AdminSubscriptionRow | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');
  const [showCancelPendingConfirm, setShowCancelPendingConfirm] = useState(false);
  const [cancelPendingReason, setCancelPendingReason] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Modale accès manuel exceptionnel
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [selectedEleveId, setSelectedEleveId] = useState('');
  const [manualPlan, setManualPlan] = useState<ManualPlanType>('annuel');
  const [manualMethod, setManualMethod] = useState<PaiementMethode>('manuel');
  const [manualDurationDays, setManualDurationDays] = useState<number>(365);
  const [manualCustomEndDate, setManualCustomEndDate] = useState('');
  const [manualMontant, setManualMontant] = useState<string>('15000');
  const [manualReference, setManualReference] = useState('');
  const [manualSaving, setManualSaving] = useState(false);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/abonnements', { credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Erreur chargement abonnements.', true);
        return;
      }

      const mapped: AdminSubscriptionRow[] = json.abonnements ?? [];
      const stuList: StudentOption[] = json.students ?? [];

      setSubscriptions(mapped);
      setStudents(stuList);
      setProviderLabel(
        typeof json.paymentProviderLabel === 'string' && json.paymentProviderLabel.trim()
          ? json.paymentProviderLabel
          : 'NabooPay'
      );
      setProviderConfigured(
        Boolean(json.paymentProviderConfigured ?? json.paydunyaConfigured)
      );

      // Mettre à jour la modale ouverte si elle correspond à une ligne actualisée
      setSelectedDetailModal((prev) =>
        prev ? mapped.find((m) => m.id === prev.id) ?? null : null
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // KPIs
  const kpis = useMemo(() => {
    const now = new Date();
    const nowMs = now.getTime();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let activeCount = 0;
    const activeEcoleIds = new Set<string>();
    const activeReligionIds = new Set<string>();
    let pendingCount = 0;
    let expiringSoonCount = 0;
    let totalRevenue = 0;
    let monthRevenue = 0;

    for (const s of subscriptions) {
      const eff = getEffectiveStatus(s, nowMs);
      if (eff === 'actif' || eff === 'expire_bientot') {
        activeCount++;
        const pole =
          s.elevePole ??
          (s.plan_nom.toLowerCase().includes('religion') ? 'religion' : 'ecole');
        if (pole === 'religion') {
          activeReligionIds.add(s.eleve_id);
        } else {
          activeEcoleIds.add(s.eleve_id);
        }
      }
      if (eff === 'expire_bientot') expiringSoonCount++;
      if (eff === 'en_attente') pendingCount++;

      // Revenu encaissé : abonnements validés (date_debut ou validated_at présent et non en attente)
      if (s.statut === 'actif' || (s.statut === 'expire' && s.validated_at)) {
        totalRevenue += s.montant_xof;
        const refDate = s.validated_at ?? s.date_debut ?? s.created_at;
        if (refDate) {
          const d = new Date(refDate);
          if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
            monthRevenue += s.montant_xof;
          }
        }
      }
    }

    return {
      activeCount,
      activeEcoleCount: activeEcoleIds.size,
      activeReligionCount: activeReligionIds.size,
      pendingCount,
      expiringSoonCount,
      totalRevenue,
      monthRevenue,
    };
  }, [subscriptions]);

  const filteredSubscriptions = useMemo(() => {
    const nowMs = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return subscriptions.filter((item) => {
      const eff = getEffectiveStatus(item, nowMs);
      if (statusFilter !== 'all') {
        if (statusFilter === 'actif') {
          if (eff !== 'actif' && eff !== 'expire_bientot') return false;
        } else if (eff !== statusFilter) {
          return false;
        }
      }

      if (methodFilter !== 'all' && item.methode_paiement !== methodFilter) {
        return false;
      }

      if (!q) return true;
      return (
        item.eleveName.toLowerCase().includes(q) ||
        item.eleve_id.toLowerCase().includes(q) ||
        (item.elevePhone ?? '').toLowerCase().includes(q) ||
        (item.eleveEmail ?? '').toLowerCase().includes(q) ||
        item.plan_nom.toLowerCase().includes(q) ||
        (item.paytech_ref ?? '').toLowerCase().includes(q) ||
        (item.paytech_token ?? '').toLowerCase().includes(q)
      );
    });
  }, [subscriptions, searchQuery, statusFilter, methodFilter]);

  const handleOpenDetail = (item: AdminSubscriptionRow) => {
    setSelectedDetailModal(item);
    setShowRevokeConfirm(false);
    setRevokeReason('');
    setShowCancelPendingConfirm(false);
    setCancelPendingReason('');
    setShowDeleteConfirm(false);
  };

  const runSubscriptionAction = async (
    abonnementId: string,
    payload:
      | { action: 'sync_provider' }
      | { action: 'activate'; duration_days?: number }
      | { action: 'revoke'; reason?: string }
      | { action: 'cancel'; reason?: string }
      | { action: 'remind' },
    busyKey: string
  ) => {
    setActionBusy(busyKey);
    try {
      const res = await fetch(`/api/admin/abonnements/${abonnementId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Action impossible.', true);
        return;
      }

      setShowRevokeConfirm(false);
      setRevokeReason('');
      await loadData();
      showToast(json.message ?? 'Mise à jour effectuée.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleDeleteSubscription = async (abonnementId: string) => {
    setActionBusy('delete');
    try {
      const res = await fetch(`/api/admin/abonnements/${abonnementId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Suppression impossible.', true);
        return;
      }
      setSelectedDetailModal(null);
      setShowDeleteConfirm(false);
      await loadData();
      showToast('Demande supprimée.');
    } finally {
      setActionBusy(null);
    }
  };

  const handleOpenManualModal = () => {
    setSelectedEleveId(students[0]?.id ?? '');
    setManualPlan('annuel');
    setManualMethod('manuel');
    setManualDurationDays(365);
    setManualCustomEndDate('');
    setManualMontant('15000');
    setManualReference('');
    setIsManualOpen(true);
  };

  const handleManualPlanChange = (nextPlan: ManualPlanType) => {
    setManualPlan(nextPlan);
    if (nextPlan === 'mensuel') {
      setManualDurationDays(30);
      setManualMontant('1500');
      setManualCustomEndDate('');
    } else if (nextPlan === 'annuel') {
      setManualDurationDays(365);
      setManualMontant('15000');
      setManualCustomEndDate('');
    } else if (nextPlan === 'bourse') {
      setManualDurationDays(365);
      setManualMontant('0');
    } else {
      setManualDurationDays(30);
      setManualMontant('0');
    }
  };

  const handleCreateManualAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEleveId) return;

    setManualSaving(true);
    try {
      const parsedMontant = Number.parseInt(manualMontant, 10);
      const body: Record<string, unknown> = {
        eleve_id: selectedEleveId,
        plan: manualPlan,
        methode_paiement: manualMethod,
        duration_days: manualDurationDays,
        montant_xof:
          manualPlan === 'bourse'
            ? 0
            : Number.isFinite(parsedMontant) && parsedMontant >= 0
            ? parsedMontant
            : undefined,
        reference: manualReference.trim() || undefined,
      };
      if (manualCustomEndDate) {
        body.date_fin = new Date(`${manualCustomEndDate}T23:59:59`).toISOString();
      }

      const res = await fetch('/api/admin/abonnements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? "Impossible d'accorder cet accès.", true);
        return;
      }

      const studentName =
        students.find((s) => s.id === selectedEleveId)?.full_name ?? "l'élève";
      setIsManualOpen(false);
      await loadData();
      showToast(`Accès activé pour ${studentName} jusqu'au ${formatDateFr(json.date_fin)} !`);
    } finally {
      setManualSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredSubscriptions.length === 0) {
      showToast('Aucun abonnement à exporter.', true);
      return;
    }

    const nowMs = Date.now();
    const headers = [
      'Date création',
      'Élève',
      'ID Élève',
      'Téléphone',
      'Formule',
      'Montant (FCFA)',
      'Méthode',
      'Origine',
      'Statut',
      'Début',
      'Fin',
      'Référence',
    ];

    const lines = [
      headers.map(escapeCsvCell).join(';'),
      ...filteredSubscriptions.map((item) => {
        const eff = getEffectiveStatus(item, nowMs);
        const statutLabel =
          eff === 'actif'
            ? 'Actif'
            : eff === 'expire_bientot'
            ? 'Expire bientôt'
            : eff === 'en_attente'
            ? 'En attente'
            : 'Expiré';
        const origine =
          item.validated_by
            ? `Manuel (${item.validated_by_name ?? 'Admin'})`
            : item.paytech_token
            ? `Automatique ${providerLabel}`
            : 'Standard';

        return [
          item.created_at ? new Date(item.created_at).toISOString() : '',
          item.eleveName,
          item.eleve_id,
          item.elevePhone ?? '',
          item.plan_nom,
          item.montant_xof,
          METHOD_LABELS[item.methode_paiement],
          origine,
          statutLabel,
          item.date_debut ? new Date(item.date_debut).toISOString() : '',
          item.date_fin ? new Date(item.date_fin).toISOString() : '',
          item.paytech_ref ?? '',
        ]
          .map(escapeCsvCell)
          .join(';');
      }),
    ];

    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `abonnements-teranga-scool-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Export CSV généré (${filteredSubscriptions.length} lignes).`);
  };

  const nowMs = Date.now();

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {toast && (
        <div
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 ${
            toast.error ? 'bg-red-700' : 'bg-[#0F3833]'
          }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-200 shrink-0" />
          ) : (
            <Check className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span className="text-sm font-medium">{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111827] tracking-tight">
              Abonnements
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full ${
                providerConfigured
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                  : 'bg-amber-50 text-amber-700 border border-amber-200/70'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {providerConfigured
                ? `${providerLabel} actif (auto)`
                : `${providerLabel} non configuré`}
            </span>
          </div>
          <p className="text-stone-500 text-sm sm:text-base mt-1.5">
            Paiements et renouvellements automatiques via {providerLabel} (Wave / Orange Money), synchronisation et accès manuels exceptionnels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exporter CSV</span>
          </button>
          {canWriteAbonnements && (
            <button
              type="button"
              onClick={handleOpenManualModal}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Accès manuel</span>
            </button>
          )}
        </div>
      </div>

      {!canWriteAbonnements && currentProfile && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs sm:text-sm font-medium">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Mode lecture seule : vous pouvez consulter et exporter les abonnements, mais pas valider, prolonger ou révoquer d&apos;accès.
          </span>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/70 shadow-xs">
          <div className="text-2xl sm:text-3xl font-extrabold text-[#0B2B27]">
            {kpis.activeCount}
          </div>
          <div className="text-stone-500 text-xs sm:text-sm font-medium mt-1">
            Abonnements actifs
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FBECE2] text-[#C85A2B]">
              École : {kpis.activeEcoleCount}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EBF4EE] text-[#236B48]">
              Religion : {kpis.activeReligionCount}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/70 shadow-xs">
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600">
            {kpis.pendingCount}
          </div>
          <div className="text-stone-500 text-xs sm:text-sm font-medium mt-1">
            En attente {providerLabel}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/70 shadow-xs">
          <div className="text-2xl sm:text-3xl font-extrabold text-[#E75A24]">
            {kpis.expiringSoonCount}
          </div>
          <div className="text-stone-500 text-xs sm:text-sm font-medium mt-1">
            Expirent sous 7 jours
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/70 shadow-xs">
          <div className="text-xl sm:text-2xl font-extrabold text-[#0F3833] truncate">
            {kpis.totalRevenue.toLocaleString('fr-FR')} <span className="text-sm font-bold">FCFA</span>
          </div>
          <div className="text-stone-500 text-xs font-medium mt-1 truncate">
            Ce mois : {kpis.monthRevenue.toLocaleString('fr-FR')} FCFA
          </div>
        </div>
      </div>

      {/* Filtres & Recherche */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Rechercher par nom, ID élève, téléphone, référence ou token ${providerLabel}...`}
              className="w-full bg-white border border-stone-200/80 rounded-2xl pl-11 pr-9 py-3 text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-stone-400 shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as MethodFilter)}
            aria-label="Filtrer par méthode de paiement"
            className="bg-white border border-stone-200/80 rounded-2xl px-4 py-3 text-sm font-medium text-stone-700 focus:outline-none focus:border-stone-400 shadow-xs cursor-pointer"
          >
            <option value="all">Toutes les méthodes</option>
            <option value="wave">Wave</option>
            <option value="orange_money">Orange Money</option>
            <option value="manuel">Manuel / Bourse</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'all', label: `Tous (${subscriptions.length})` },
              { key: 'actif', label: `Actifs (${kpis.activeCount})` },
              { key: 'en_attente', label: `En attente (${kpis.pendingCount})` },
              { key: 'expire_bientot', label: `Expirent bientôt (${kpis.expiringSoonCount})` },
              { key: 'expire', label: 'Expirés' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-[#ECE5D8]/70 text-stone-700 hover:bg-[#ECE5D8]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Liste des abonnements */}
      {isLoading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-stone-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
          <span>Chargement des abonnements...</span>
        </div>
      ) : filteredSubscriptions.length === 0 ? (
        <div className="bg-white rounded-3xl border border-stone-200/70 p-10 text-center text-stone-500">
          <p className="text-base font-medium">Aucun abonnement ne correspond à ces critères.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredSubscriptions.map((item) => {
            const eff = getEffectiveStatus(item, nowMs);
            const remainingDays = getRemainingDays(item.date_fin);
            const isAutoProvider = Boolean(item.paytech_token && !item.validated_by);
            const canSync = eff === 'en_attente' && Boolean(item.paytech_token);

            const Icon =
              eff === 'actif'
                ? CreditCard
                : eff === 'expire_bientot'
                ? CalendarClock
                : Clock;

            const badgeClass =
              eff === 'actif'
                ? 'bg-emerald-50 text-emerald-700'
                : eff === 'expire_bientot'
                ? 'bg-orange-50 text-[#E75A24]'
                : eff === 'en_attente'
                ? 'bg-amber-50 text-amber-700'
                : 'bg-stone-100 text-stone-600';

            const badgeLabel =
              eff === 'actif'
                ? 'Actif'
                : eff === 'expire_bientot'
                ? `Expire dans ${remainingDays ?? 0}j`
                : eff === 'en_attente'
                ? 'En attente'
                : 'Expiré';

            return (
              <div
                key={item.id}
                onClick={() => handleOpenDetail(item)}
                className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 bg-white rounded-2xl border border-stone-200/70 shadow-xs hover:border-stone-300 hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      eff === 'actif'
                        ? 'bg-[#E8F1EE] text-[#0F3833]'
                        : eff === 'expire_bientot'
                        ? 'bg-orange-50 text-[#E75A24]'
                        : eff === 'en_attente'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-stone-100 text-stone-500'
                    }`}
                  >
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={1.8} />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[#111827] text-base truncate">
                        {item.eleveName}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                        {METHOD_LABELS[item.methode_paiement]}
                      </span>
                      {isAutoProvider && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                          <Sparkles className="w-3 h-3" />
                          {providerLabel}
                        </span>
                      )}
                    </div>
                    <span className="text-xs sm:text-sm text-stone-500 mt-0.5 truncate">
                      {item.plan_nom} · {item.montant_xof.toLocaleString('fr-FR')} FCFA
                      {item.date_fin ? ` · Fin : ${formatDateFr(item.date_fin)}` : ''}
                      {item.paytech_ref ? ` · ${item.paytech_ref}` : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0 pl-0 sm:pl-3">
                  {canSync && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        runSubscriptionAction(item.id, { action: 'sync_provider' }, `sync-${item.id}`);
                      }}
                      disabled={actionBusy === `sync-${item.id}`}
                      title={`Vérifier le paiement auprès de ${providerLabel}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          actionBusy === `sync-${item.id}` ? 'animate-spin' : ''
                        }`}
                      />
                      <span>Sync</span>
                    </button>
                  )}
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badgeClass}`}>
                    {badgeLabel}
                  </span>
                  <ChevronRight className="w-5 h-5 text-stone-400" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modale Détails & Actions */}
      {selectedDetailModal && (() => {
        const eff = getEffectiveStatus(selectedDetailModal, Date.now());
        const isCurrentlyActive = eff === 'actif' || eff === 'expire_bientot';
        const isPending = eff === 'en_attente';
        const canSync = isPending && Boolean(selectedDetailModal.paytech_token);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="fixed inset-0" onClick={() => setSelectedDetailModal(null)} />
            <div className="relative bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200 z-10">
              <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                <div>
                  <h3 className="text-xl font-bold text-[#111827]">
                    Détails de l&apos;abonnement
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {selectedDetailModal.validated_by
                      ? `Validé manuellement par ${selectedDetailModal.validated_by_name ?? 'Admin'}`
                      : selectedDetailModal.paytech_token
                      ? `Paiement automatique ${providerLabel} (Wave / Orange Money)`
                      : 'Demande en attente'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetailModal(null)}
                  className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                  <span className="text-stone-500 shrink-0">Bénéficiaire</span>
                  <span className="font-semibold text-stone-900 text-right">
                    {selectedDetailModal.eleveName}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                  <span className="text-stone-500 shrink-0">ID Élève</span>
                  <span className="font-mono text-xs text-stone-700 truncate">
                    {selectedDetailModal.eleve_id}
                  </span>
                </div>
                {selectedDetailModal.elevePhone && (
                  <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                    <span className="text-stone-500 shrink-0">Téléphone</span>
                    <span className="font-medium text-stone-800">
                      {selectedDetailModal.elevePhone}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                  <span className="text-stone-500 shrink-0">Formule</span>
                  <span className="font-medium text-stone-800">{selectedDetailModal.plan_nom}</span>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                  <span className="text-stone-500 shrink-0">Montant &amp; Méthode</span>
                  <span className="font-bold text-stone-900">
                    {selectedDetailModal.montant_xof.toLocaleString('fr-FR')} FCFA ·{' '}
                    {METHOD_LABELS[selectedDetailModal.methode_paiement]}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                  <span className="text-stone-500 shrink-0">Période</span>
                  <span className="font-medium text-stone-800 text-right">
                    {formatDateFr(selectedDetailModal.date_debut)} →{' '}
                    {formatDateFr(selectedDetailModal.date_fin)}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                  <span className="text-stone-500 shrink-0">Référence</span>
                  <span className="font-mono text-xs text-stone-700">
                    {selectedDetailModal.paytech_ref ?? '—'}
                  </span>
                </div>
                {selectedDetailModal.paytech_token && (
                  <div className="flex justify-between gap-4 py-1.5 border-b border-stone-100">
                    <span className="text-stone-500 shrink-0">Token {providerLabel}</span>
                    <span className="font-mono text-xs text-stone-700 truncate max-w-[220px]">
                      {selectedDetailModal.paytech_token}
                    </span>
                  </div>
                )}
                {selectedDetailModal.validated_at && (
                  <div className="flex justify-between gap-4 py-1.5">
                    <span className="text-stone-500 shrink-0">Validé le</span>
                    <span className="text-xs text-stone-600">
                      {formatDateTimeFr(selectedDetailModal.validated_at)}
                    </span>
                  </div>
                )}
              </div>

              {/* Zone d'actions principales */}
              <div className="space-y-2.5 pt-3 border-t border-stone-100">
                {canSync && (
                  <button
                    type="button"
                    onClick={() =>
                      runSubscriptionAction(
                        selectedDetailModal.id,
                        { action: 'sync_provider' },
                        'modal-sync'
                      )
                    }
                    disabled={Boolean(actionBusy)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${actionBusy === 'modal-sync' ? 'animate-spin' : ''}`}
                    />
                    <span>Vérifier le paiement sur {providerLabel}</span>
                  </button>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {isCurrentlyActive ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runSubscriptionAction(
                            selectedDetailModal.id,
                            { action: 'activate', duration_days: 30 },
                            'extend-30'
                          )
                        }
                        disabled={Boolean(actionBusy)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy === 'extend-30' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Prolonger +30 jours</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runSubscriptionAction(
                            selectedDetailModal.id,
                            { action: 'activate', duration_days: 365 },
                            'extend-365'
                          )
                        }
                        disabled={Boolean(actionBusy)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy === 'extend-365' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        )}
                        <span>Prolonger +1 an</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          runSubscriptionAction(
                            selectedDetailModal.id,
                            { action: 'activate' },
                            'activate'
                          )
                        }
                        disabled={Boolean(actionBusy)}
                        className={`${
                          selectedDetailModal.statut === 'en_attente' ? '' : 'sm:col-span-2'
                        } inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold cursor-pointer disabled:opacity-60`}
                      >
                        {actionBusy === 'activate' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                        <span>Valider manuellement</span>
                      </button>
                      {selectedDetailModal.statut === 'en_attente' && (
                        <button
                          type="button"
                          onClick={() => setShowCancelPendingConfirm((prev) => !prev)}
                          disabled={Boolean(actionBusy)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-semibold cursor-pointer disabled:opacity-60"
                        >
                          <Ban className="w-4 h-4" />
                          <span>Annuler la demande</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Actions secondaires : Relancer / Révoquer / Supprimer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      runSubscriptionAction(
                        selectedDetailModal.id,
                        { action: 'remind' },
                        'remind'
                      )
                    }
                    disabled={Boolean(actionBusy)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#0F3833] bg-[#E8F1EE] hover:bg-[#D9E7E2] cursor-pointer disabled:opacity-60"
                  >
                    {actionBusy === 'remind' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Bell className="w-3.5 h-3.5" />
                    )}
                    <span>Envoyer une relance</span>
                  </button>

                  {isCurrentlyActive ? (
                    <button
                      type="button"
                      onClick={() => setShowRevokeConfirm((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Révoquer l&apos;accès</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                  )}
                </div>

                {showCancelPendingConfirm && selectedDetailModal.statut === 'en_attente' && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl space-y-2.5 text-xs text-rose-900">
                    <p className="font-semibold">
                      Confirmer l&apos;annulation de cette demande en attente ?
                    </p>
                    <input
                      type="text"
                      value={cancelPendingReason}
                      onChange={(e) => setCancelPendingReason(e.target.value)}
                      placeholder="Motif optionnel (ex : paiement non reçu, doublon...)"
                      className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs text-stone-800 focus:outline-none focus:border-rose-400"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCancelPendingConfirm(false)}
                        className="px-3 py-1.5 text-stone-600 font-medium cursor-pointer"
                      >
                        Fermer
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runSubscriptionAction(
                            selectedDetailModal.id,
                            {
                              action: 'cancel',
                              reason: cancelPendingReason.trim() || undefined,
                            },
                            'cancel'
                          )
                        }
                        disabled={Boolean(actionBusy)}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {actionBusy === 'cancel' ? 'Annulation...' : 'Oui, annuler'}
                      </button>
                    </div>
                  </div>
                )}

                {showRevokeConfirm && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl space-y-2.5 text-xs text-rose-900">
                    <p className="font-semibold">
                      Confirmer la révocation immédiate de cet abonnement ?
                    </p>
                    <input
                      type="text"
                      value={revokeReason}
                      onChange={(e) => setRevokeReason(e.target.value)}
                      placeholder="Motif optionnel (ex : remboursement, erreur de validation...)"
                      className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs text-stone-800 focus:outline-none focus:border-rose-400"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowRevokeConfirm(false)}
                        className="px-3 py-1.5 text-stone-600 font-medium cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runSubscriptionAction(
                            selectedDetailModal.id,
                            { action: 'revoke', reason: revokeReason.trim() || undefined },
                            'revoke'
                          )
                        }
                        disabled={Boolean(actionBusy)}
                        className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Oui, révoquer
                      </button>
                    </div>
                  </div>
                )}

                {showDeleteConfirm && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-2 text-xs text-rose-900">
                    <span>Supprimer définitivement cette entrée ?</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(false)}
                        className="px-2.5 py-1 text-stone-600 font-medium cursor-pointer"
                      >
                        Non
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubscription(selectedDetailModal.id)}
                        disabled={Boolean(actionBusy)}
                        className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer disabled:opacity-60"
                      >
                        Oui, supprimer
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modale Accès manuel exceptionnel (Bourse / Hors-ligne / Dépannage) */}
      {isManualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => !manualSaving && setIsManualOpen(false)} />
          <div className="relative bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div>
                <h3 className="text-xl font-bold text-[#111827]">
                  Accorder un accès manuel
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Pour les cas exceptionnels : bourse, paiement hors-ligne ou geste commercial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !manualSaving && setIsManualOpen(false)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManualAccess} className="space-y-4 pt-4">
              <div>
                <label
                  htmlFor="admin-abonnement-eleve"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
                >
                  Compte élève *
                </label>
                <SearchableSelect
                  id="admin-abonnement-eleve"
                  value={selectedEleveId}
                  onChange={setSelectedEleveId}
                  placeholder="Sélectionner un élève..."
                  searchPlaceholder="Rechercher par nom, ID, téléphone ou classe..."
                  emptyText="Aucun élève ne correspond à cette recherche."
                  options={students.map((s) => {
                    const classe = [s.niveau, s.serie].filter(Boolean).join(' ');
                    const subtitle = [classe, s.phone, s.id.slice(0, 8)].filter(Boolean).join(' · ');
                    return {
                      value: s.id,
                      label: s.full_name,
                      subtitle: subtitle || undefined,
                      searchText: [s.id, s.phone, s.email, s.niveau, s.serie]
                        .filter(Boolean)
                        .join(' '),
                    };
                  })}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Type d&apos;accès *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'mensuel', label: 'Mensuel (1 500 FCFA)' },
                      { key: 'annuel', label: 'Annuel (15 000 FCFA)' },
                      { key: 'bourse', label: 'Bourse / Offert (0 FCFA)' },
                      { key: 'personnalise', label: 'Personnalisé' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => handleManualPlanChange(opt.key)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        manualPlan === opt.key
                          ? 'bg-[#0F3833] text-white border-[#0F3833]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {(manualPlan === 'bourse' || manualPlan === 'personnalise') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                      Durée (jours)
                    </label>
                    <select
                      value={manualDurationDays}
                      onChange={(e) => setManualDurationDays(Number(e.target.value))}
                      disabled={Boolean(manualCustomEndDate)}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white disabled:opacity-50"
                    >
                      <option value={30}>30 jours (1 mois)</option>
                      <option value={90}>90 jours (3 mois)</option>
                      <option value={180}>180 jours (6 mois)</option>
                      <option value={365}>365 jours (1 an)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                      Ou date de fin exacte
                    </label>
                    <input
                      type="date"
                      value={manualCustomEndDate}
                      onChange={(e) => setManualCustomEndDate(e.target.value)}
                      min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                    Méthode
                  </label>
                  <select
                    value={manualMethod}
                    onChange={(e) => setManualMethod(e.target.value as PaiementMethode)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                  >
                    <option value="manuel">Manuel / Espèces</option>
                    <option value="wave">Wave (hors {providerLabel})</option>
                    <option value="orange_money">Orange Money (hors {providerLabel})</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                    Montant (FCFA)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    disabled={manualPlan === 'bourse'}
                    value={manualPlan === 'bourse' ? '0' : manualMontant}
                    onChange={(e) => setManualMontant(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white disabled:bg-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Référence de transaction{' '}
                  <span className="font-normal lowercase text-stone-400">(facultatif)</span>
                </label>
                <input
                  type="text"
                  value={manualReference}
                  onChange={(e) => setManualReference(e.target.value)}
                  placeholder="Ex : WAVE-771234567 ou BOURSE-2026"
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm font-mono"
                />
              </div>

              <p className="text-[11px] text-stone-500 bg-[#FAF8F4] border border-stone-200/70 rounded-xl p-3">
                Si l&apos;élève dispose déjà d&apos;un abonnement actif, la nouvelle durée s&apos;ajoute automatiquement à sa date d&apos;expiration actuelle.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsManualOpen(false)}
                  disabled={manualSaving}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer disabled:opacity-60"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={manualSaving || !selectedEleveId}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {manualSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Activer l&apos;accès</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
