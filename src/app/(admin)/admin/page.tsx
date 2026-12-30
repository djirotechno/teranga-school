'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  User,
  CreditCard,
  ShieldCheck,
  ChevronRight,
  Radio,
  RefreshCw,
  MonitorSmartphone,
  LogOut,
  CheckCircle2,
  Loader2,
  Ticket,
} from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils/formatters';

interface LiveSessionItem {
  id: string;
  user_id: string;
  full_name: string;
  role: 'eleve' | 'enseignant' | 'admin';
  pole: 'ecole' | 'religion' | null;
  phone: string | null;
  email: string | null;
  etablissement: string | null;
  device: string;
  ip_address: string | null;
  is_online: boolean;
  is_current_session: boolean;
  last_activity_at: string;
  created_at: string;
  expires_at: string;
}

type SessionFilter = 'all' | 'online' | 'eleve' | 'ecole' | 'religion' | 'enseignant' | 'admin';

function roleBadge(role: LiveSessionItem['role'], pole: LiveSessionItem['pole']) {
  if (role === 'admin') {
    return {
      label: 'Admin',
      className: 'bg-[#0F3833] text-white',
    };
  }
  if (role === 'enseignant') {
    return {
      label: 'Enseignant',
      className: 'bg-[#E6F0FA] text-[#1D63B8]',
    };
  }
  if (pole === 'religion') {
    return {
      label: 'Élève · Religion',
      className: 'bg-[#EBF4EE] text-[#236B48]',
    };
  }
  return {
    label: 'Élève · École',
    className: 'bg-[#FBECE2] text-[#C85A2B]',
  };
}

export default function AdminDashboardPage() {
  const [kpis, setKpis] = useState({
    elevesCount: 0,
    elevesEcoleCount: 0,
    elevesReligionCount: 0,
    enseignantsCount: 0,
    abonnementsActifsCount: 0,
    abonnementsActifsEcoleCount: 0,
    abonnementsActifsReligionCount: 0,
    signalementsEnAttenteCount: 0,
  });

  const [sessions, setSessions] = useState<LiveSessionItem[]>([]);
  const [onlineUsersCount, setOnlineUsersCount] = useState(0);
  const [activeSessionsCount, setActiveSessionsCount] = useState(0);
  const [activeSessionsEcoleCount, setActiveSessionsEcoleCount] = useState(0);
  const [activeSessionsReligionCount, setActiveSessionsReligionCount] = useState(0);
  const [activeSessionsStaffCount, setActiveSessionsStaffCount] = useState(0);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsRefreshing, setSessionsRefreshing] = useState(false);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('');
  const [sessionFilter, setSessionFilter] = useState<SessionFilter>('online');
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const loadSessions = useCallback(async (silent = false) => {
    if (silent) {
      setSessionsRefreshing(true);
    } else {
      setSessionsLoading(true);
    }
    try {
      const res = await fetch('/api/admin/sessions', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setSessions((data.sessions as LiveSessionItem[]) ?? []);
      setOnlineUsersCount(Number(data.online_users_count ?? 0));
      setActiveSessionsCount(Number(data.active_sessions_count ?? 0));
      setActiveSessionsEcoleCount(Number(data.active_sessions_ecole_count ?? 0));
      setActiveSessionsReligionCount(Number(data.active_sessions_religion_count ?? 0));
      setActiveSessionsStaffCount(Number(data.active_sessions_staff_count ?? 0));
      setLastUpdatedLabel(
        new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } catch {
      // silent retry on next poll
    } finally {
      setSessionsLoading(false);
      setSessionsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/dashboard', { credentials: 'include' });
        if (res.ok && active) {
          const data = await res.json();
          setKpis({
            elevesCount: data.elevesCount ?? 0,
            elevesEcoleCount: data.elevesEcoleCount ?? 0,
            elevesReligionCount: data.elevesReligionCount ?? 0,
            enseignantsCount: data.enseignantsCount ?? 0,
            abonnementsActifsCount: data.abonnementsActifsCount ?? 0,
            abonnementsActifsEcoleCount: data.abonnementsActifsEcoleCount ?? 0,
            abonnementsActifsReligionCount: data.abonnementsActifsReligionCount ?? 0,
            signalementsEnAttenteCount: data.signalementsEnAttenteCount ?? 0,
          });
        }
      } catch {
        // fallback 0
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Chargement initial + actualisation temps réel toutes les 10 secondes
  useEffect(() => {
    void loadSessions(false);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadSessions(true);
      }
    }, 10_000);
    return () => clearInterval(interval);
  }, [loadSessions]);

  const handleRevokeSession = async (item: LiveSessionItem) => {
    if (item.is_current_session || revokingId) return;
    const confirmed = window.confirm(
      `Déconnecter ${item.full_name} (${item.device}) ?`
    );
    if (!confirmed) return;

    setRevokingId(item.id);
    try {
      const res = await fetch(`/api/admin/sessions/${item.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Impossible de fermer cette session.');
        return;
      }
      showToast(`Session de ${item.full_name} déconnectée.`);
      void loadSessions(true);
    } finally {
      setRevokingId(null);
    }
  };

  const filteredSessions = useMemo(() => {
    if (sessionFilter === 'online') return sessions.filter((s) => s.is_online);
    if (sessionFilter === 'eleve') return sessions.filter((s) => s.role === 'eleve');
    if (sessionFilter === 'ecole')
      return sessions.filter((s) => s.role === 'eleve' && s.pole === 'ecole');
    if (sessionFilter === 'religion')
      return sessions.filter((s) => s.role === 'eleve' && s.pole === 'religion');
    if (sessionFilter === 'enseignant')
      return sessions.filter((s) => s.role === 'enseignant');
    if (sessionFilter === 'admin') return sessions.filter((s) => s.role === 'admin');
    return sessions;
  }, [sessions, sessionFilter]);

  const stats = [
    {
      value: String(onlineUsersCount),
      label: 'En ligne maintenant',
      sublabel: `${activeSessionsCount} session${activeSessionsCount > 1 ? 's' : ''} active${activeSessionsCount > 1 ? 's' : ''} · École : ${activeSessionsEcoleCount} · Religion : ${activeSessionsReligionCount}${activeSessionsStaffCount > 0 ? ` · Staff : ${activeSessionsStaffCount}` : ''}`,
      live: true,
    },
    {
      value: String(kpis.elevesCount),
      label: 'Élèves inscrits',
      sublabel: `École : ${kpis.elevesEcoleCount} · Religion : ${kpis.elevesReligionCount}`,
    },
    {
      value: String(kpis.enseignantsCount),
      label: 'Enseignants',
    },
    {
      value: String(kpis.abonnementsActifsCount),
      label: 'Abonnés actifs',
      sublabel: `École : ${kpis.abonnementsActifsEcoleCount} · Religion : ${kpis.abonnementsActifsReligionCount}`,
    },
  ];

  const actionItems = [
    {
      title: 'Gérer les utilisateurs',
      subtitle: 'Comptes et rôles',
      href: '/admin/utilisateurs',
      icon: User,
    },
    {
      title: 'Abonnements',
      subtitle: 'Vérifier les accès',
      href: '/admin/abonnements',
      icon: CreditCard,
    },
    {
      title: 'Codes de parrainage',
      subtitle: 'Créer et suivre les codes d’inscription',
      href: '/admin/parrainage',
      icon: Ticket,
    },
    {
      title: 'Modération',
      subtitle: `${kpis.signalementsEnAttenteCount} signalement${kpis.signalementsEnAttenteCount > 1 ? 's' : ''} à examiner`,
      href: '/admin/moderation',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-300 pb-10">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F3833] text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <p className="text-xs sm:text-sm font-medium">{toast}</p>
        </div>
      )}

      <div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111827] tracking-tight">
          Administration
        </h1>
        <p className="text-stone-500 text-sm sm:text-base mt-1.5 font-normal">
          Vue d&apos;ensemble et suivi en temps réel de la plateforme.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {stats.map((stat, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl p-6 border border-stone-200/70 shadow-xs flex flex-col justify-center transition-all hover:shadow-sm hover:border-stone-300"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-3xl sm:text-4xl font-extrabold text-[#0B2B27] tracking-tight tabular-nums">
                {stat.value}
              </div>
              {stat.live && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  Live
                </span>
              )}
            </div>
            <div className="text-stone-500 text-sm font-medium mt-1.5">
              {stat.label}
            </div>
            {stat.sublabel && (
              <div className="text-xs text-stone-400 mt-0.5">{stat.sublabel}</div>
            )}
          </div>
        ))}
      </div>

      {/* Sessions en cours (Temps réel) */}
      <section className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/70 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#EBF4EE] text-[#236B48] flex items-center justify-center shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0F3833] tracking-tight">
                  Sessions en cours
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Temps réel
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Utilisateurs connectés actifs (fenêtre 5 min) · actualisation auto toutes les 10 s
                {lastUpdatedLabel ? ` · MAJ ${lastUpdatedLabel}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadSessions(true)}
            disabled={sessionsRefreshing}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF8F4] hover:bg-stone-100 border border-stone-200/80 text-xs font-bold text-stone-700 transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${sessionsRefreshing ? 'animate-spin' : ''}`}
            />
            <span>Actualiser</span>
          </button>
        </div>

        {/* Filtres */}
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: 'online', label: `En ligne (${onlineUsersCount})` },
              { id: 'all', label: `Toutes les sessions (${activeSessionsCount})` },
              { id: 'ecole', label: `Pôle École (${activeSessionsEcoleCount})` },
              { id: 'religion', label: `Pôle Religion (${activeSessionsReligionCount})` },
              { id: 'eleve', label: 'Tous les élèves' },
              { id: 'enseignant', label: 'Enseignants' },
              { id: 'admin', label: 'Admins' },
            ] as Array<{ id: SessionFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSessionFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                sessionFilter === tab.id
                  ? 'bg-[#0F3833] text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Liste des sessions */}
        {sessionsLoading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
            <span>Chargement des sessions en cours...</span>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="py-10 text-center text-xs sm:text-sm text-stone-500 bg-[#FAF8F4] rounded-2xl border border-stone-200/60">
            {sessionFilter === 'online'
              ? 'Aucun utilisateur actif dans les 5 dernières minutes.'
              : 'Aucune session active pour ce filtre.'}
          </div>
        ) : (
          <div className="divide-y divide-stone-100 border border-stone-200/70 rounded-2xl overflow-hidden">
            {filteredSessions.map((item) => {
              const badge = roleBadge(item.role, item.pole);
              return (
                <div
                  key={item.id}
                  className="p-3.5 sm:p-4 bg-white hover:bg-[#FAF8F4]/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-1.5 shrink-0">
                      <span
                        title={item.is_online ? 'En ligne maintenant' : 'Session ouverte (inactif)'}
                        className={`block w-2.5 h-2.5 rounded-full ${
                          item.is_online
                            ? 'bg-emerald-500 ring-4 ring-emerald-100'
                            : 'bg-stone-300'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-stone-900 truncate">
                          {item.full_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {item.is_current_session && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800">
                            Votre session
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                        <span className="inline-flex items-center gap-1">
                          <MonitorSmartphone className="w-3.5 h-3.5 text-stone-400" />
                          {item.device}
                        </span>
                        {(item.phone || item.email) && (
                          <span>{item.phone || item.email}</span>
                        )}
                        {item.ip_address && (
                          <span className="font-mono text-[11px] text-stone-400">
                            {item.ip_address}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-5 sm:pl-0 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-xs font-bold ${
                          item.is_online ? 'text-emerald-700' : 'text-stone-500'
                        }`}
                      >
                        {item.is_online ? 'En ligne' : 'Inactif'}
                      </p>
                      <p className="text-[11px] text-stone-400">
                        Actif {formatRelativeTime(item.last_activity_at)}
                      </p>
                    </div>

                    {!item.is_current_session && (
                      <button
                        type="button"
                        disabled={revokingId === item.id}
                        onClick={() => void handleRevokeSession(item)}
                        title="Déconnecter cette session"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-stone-600 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {revokingId === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <LogOut className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden md:inline">Déconnecter</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Actions de gestion */}
      <div className="pt-2">
        <h2 className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mb-4">
          Actions de gestion
        </h2>

        <div className="flex flex-col gap-3.5">
          {actionItems.map((action, idx) => {
            const Icon = action.icon;
            return (
              <Link
                key={idx}
                href={action.href}
                className="group flex items-center justify-between p-4 sm:p-5 bg-white rounded-2xl border border-stone-200/70 shadow-xs hover:border-stone-300 hover:shadow-sm hover:bg-[#FAF8F5]/60 transition-all duration-150 cursor-pointer"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#E8F1EE] text-[#0F3833] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                    <Icon className="w-6 h-6" strokeWidth={1.8} />
                  </div>

                  <div className="flex flex-col">
                    <span className="font-bold text-[#111827] text-base group-hover:text-[#0F3833] transition-colors">
                      {action.title}
                    </span>
                    <span className="text-sm text-stone-500 mt-0.5">
                      {action.subtitle}
                    </span>
                  </div>
                </div>

                <div className="text-stone-400 group-hover:text-stone-600 transition-colors pl-2">
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
