'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Check,
  Pencil,
  Trash2,
  AlertCircle,
  Loader2,
  UserPlus,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  User,
  Moon,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { getInitials, useCurrentProfile } from '@/hooks/useCurrentProfile';
import AdminPermissionsMatrix from '@/components/metier/AdminPermissionsMatrix';
import {
  ADMIN_MODULES,
  hasAdminPermission,
  isSuperAdmin,
  READ_ONLY_ADMIN_PERMISSIONS,
  resolveAdminPermissions,
} from '@/lib/admin-permissions';
import { isReligionMatiere } from '@/lib/constants/religion';
import type { CountryCode } from 'libphonenumber-js';
import {
  DEFAULT_PHONE_COUNTRY,
  getPhoneCountryByCode,
  normalizePhoneNumber,
  PHONE_COUNTRIES,
} from '@/lib/utils/phone';
import type {
  AdminPermissions,
  AdminUserRow,
  UserRole,
  UserPole,
  AccountStatus,
  NiveauScolaire,
  SerieScolaire,
} from '@/types/user';

const ROLE_LABELS: Record<UserRole, string> = {
  eleve: 'Élève',
  enseignant: 'Enseignant',
  admin: 'Admin',
};

const STATUS_LABELS: Record<AccountStatus, string> = {
  actif: 'Actif',
  en_attente: 'En attente',
  suspendu: 'Suspendu',
};

interface MatiereOption {
  id: string;
  nom: string;
  slug?: string;
}

function generateSecurePassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?';
  const all = upper + lower + digits + symbols;

  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);

  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];

  for (let i = 4; i < length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }

  // Mélange Fisher-Yates
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export default function AdminUtilisateursPage() {
  const { profile: currentProfile } = useCurrentProfile();
  const actorIsSuperAdmin = isSuperAdmin(
    currentProfile?.role,
    currentProfile?.admin_permissions
  );
  const canWriteUsers = hasAdminPermission(
    currentProfile?.role,
    currentProfile?.admin_permissions,
    'utilisateurs',
    'write'
  );

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<'all' | UserRole>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Edit modal state
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('eleve');
  const [editPole, setEditPole] = useState<UserPole>('ecole');
  const [editStatus, setEditStatus] = useState<AccountStatus>('actif');
  const [editNiveau, setEditNiveau] = useState<NiveauScolaire>('Terminale');
  const [editAdminPerms, setEditAdminPerms] = useState<AdminPermissions>(
    READ_ONLY_ADMIN_PERMISSIONS
  );
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [copiedUserId, setCopiedUserId] = useState(false);

  // Create user modal state (élève, enseignant ou admin si Super Admin)
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createRole, setCreateRole] = useState<UserRole>('enseignant');
  const [createAdminPerms, setCreateAdminPerms] = useState<AdminPermissions>(
    READ_ONLY_ADMIN_PERMISSIONS
  );
  const [createPole, setCreatePole] = useState<UserPole>('ecole');
  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPhoneCountry, setTeacherPhoneCountry] = useState<CountryCode>(DEFAULT_PHONE_COUNTRY);
  const [teacherPhone, setTeacherPhone] = useState('');
  const selectedTeacherCountry = getPhoneCountryByCode(teacherPhoneCountry);
  const [createNiveau, setCreateNiveau] = useState<NiveauScolaire>('Terminale');
  const [createSerie, setCreateSerie] = useState<SerieScolaire>('L');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [showTeacherPassword, setShowTeacherPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [selectedMatiereIds, setSelectedMatiereIds] = useState<string[]>([]);
  const [matieresList, setMatieresList] = useState<MatiereOption[]>([]);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/utilisateurs', { credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Erreur lors du chargement.', true);
        return;
      }

      setUsers((json.users as AdminUserRow[]) ?? []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/matieres', { credentials: 'include', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.matieres) return;
        setMatieresList(
          (json.matieres as { id: string; nom: string; slug?: string }[]).map((m) => ({
            id: m.id,
            nom: m.nom,
            slug: m.slug,
          }))
        );
      })
      .catch(() => {
        // Silencieux : les matières sont optionnelles à la création
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenCreateModal = () => {
    setCreateRole('enseignant');
    setCreatePole('ecole');
    setCreateAdminPerms({
      is_super_admin: false,
      modules: { ...READ_ONLY_ADMIN_PERMISSIONS.modules },
    });
    setTeacherName('');
    setTeacherEmail('');
    setTeacherPhone('');
    setCreateNiveau('Terminale');
    setCreateSerie('L');
    setTeacherPassword('');
    setShowTeacherPassword(false);
    setCopiedPassword(false);
    setSelectedMatiereIds([]);
    setCreateError(null);
    setIsCreateOpen(true);
  };

  const handleGeneratePassword = () => {
    const pwd = generateSecurePassword(12);
    setTeacherPassword(pwd);
    setShowTeacherPassword(true);
    setCopiedPassword(false);
  };

  const handleCopyPassword = async () => {
    if (!teacherPassword) return;
    try {
      await navigator.clipboard.writeText(teacherPassword);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      showToast('Impossible de copier automatiquement le mot de passe.', true);
    }
  };

  const toggleMatiereSelection = (matiereId: string) => {
    setSelectedMatiereIds((prev) =>
      prev.includes(matiereId)
        ? prev.filter((id) => id !== matiereId)
        : [...prev, matiereId]
    );
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const normalizedPhone = normalizePhoneNumber(teacherPhone, teacherPhoneCountry);
    if (!normalizedPhone) {
      setCreateError(
        `Veuillez saisir un numéro de téléphone valide pour ${selectedTeacherCountry.name} (ex : ${selectedTeacherCountry.dialCode} ${selectedTeacherCountry.placeholder}).`
      );
      return;
    }

    const trimmedEmail = teacherEmail.trim().toLowerCase();
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setCreateError('Veuillez saisir une adresse e-mail valide (ou laisser le champ vide).');
      return;
    }

    if (teacherPassword.length < 8) {
      setCreateError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/admin/utilisateurs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          role: createRole,
          pole: createRole === 'eleve' ? createPole : undefined,
          full_name: teacherName.trim(),
          phone: normalizedPhone,
          email: trimmedEmail || null,
          password: teacherPassword,
          niveau: createRole === 'eleve' && createPole === 'ecole' ? createNiveau : undefined,
          serie: createRole === 'eleve' && createPole === 'ecole' ? createSerie : undefined,
          matiere_ids: createRole === 'enseignant' ? selectedMatiereIds : [],
          admin_permissions: createRole === 'admin' ? createAdminPerms : undefined,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(json.error ?? 'Impossible de créer ce compte.');
        return;
      }

      const createdName = teacherName.trim();
      const roleLabel =
        createRole === 'eleve'
          ? 'élève'
          : createRole === 'admin'
          ? 'administrateur'
          : 'enseignant';
      setIsCreateOpen(false);
      await loadUsers();
      showToast(`Compte ${roleLabel} « ${createdName} » créé avec succès !`);
    } catch {
      setCreateError('Erreur réseau lors de la création du compte.');
    } finally {
      setCreating(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      if (selectedRoleFilter !== 'all' && user.role !== selectedRoleFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        user.id.toLowerCase().includes(q) ||
        user.full_name.toLowerCase().includes(q) ||
        (user.email ?? '').toLowerCase().includes(q) ||
        (user.phone ?? '').toLowerCase().includes(q) ||
        ROLE_LABELS[user.role].toLowerCase().includes(q) ||
        STATUS_LABELS[user.statut].toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, selectedRoleFilter]);

  // Réinitialiser à la page 1 dès qu'un filtre ou la taille de page change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedRoleFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedUsers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, safePage, pageSize]);

  const visiblePageNumbers = useMemo<(number | 'ellipsis')[]>(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push('ellipsis');
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  const rangeStart = filteredUsers.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safePage * pageSize, filteredUsers.length);

  const handleOpenEdit = (user: AdminUserRow) => {
    setEditingUser(user);
    setEditName(user.full_name);
    setEditRole(user.role);
    setEditPole(user.pole === 'religion' ? 'religion' : 'ecole');
    setEditStatus(user.statut);
    setEditNiveau(user.niveau ?? 'Terminale');
    setEditAdminPerms(
      user.role === 'admin'
        ? resolveAdminPermissions('admin', user.admin_permissions) ?? {
            is_super_admin: false,
            modules: { ...READ_ONLY_ADMIN_PERMISSIONS.modules },
          }
        : {
            is_super_admin: false,
            modules: { ...READ_ONLY_ADMIN_PERMISSIONS.modules },
          }
    );
    setShowDeleteConfirm(false);
    setCopiedUserId(false);
  };

  const handleCopyUserId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedUserId(true);
      setTimeout(() => setCopiedUserId(false), 2000);
    } catch {
      showToast("Impossible de copier l'identifiant.", true);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editName.trim()) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/utilisateurs/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          full_name: editName.trim(),
          role: editRole,
          statut: editStatus,
          niveau: editRole === 'eleve' && editPole === 'religion' ? 'Autre' : editNiveau,
          pole: editRole === 'eleve' ? editPole : undefined,
          admin_permissions:
            actorIsSuperAdmin && editRole === 'admin' ? editAdminPerms : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Erreur : ${json.error ?? 'Mise à jour impossible'}`, true);
        return;
      }

      setEditingUser(null);
      await loadUsers();
      showToast(`Utilisateur "${editName.trim()}" mis à jour !`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!editingUser) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/utilisateurs/${editingUser.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(`Suppression impossible : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }
      const deletedName = editingUser.full_name;
      setEditingUser(null);
      await loadUsers();
      showToast(`Profil "${deletedName}" supprimé.`);
    } finally {
      setSaving(false);
    }
  };

  const poleCounts = useMemo(() => {
    let ecole = 0;
    let religion = 0;
    for (const u of users) {
      if (u.role !== 'eleve') continue;
      if (u.pole === 'religion') religion += 1;
      else ecole += 1;
    }
    return { ecole, religion };
  }, [users]);

  const roleFilterLabels: Record<'all' | UserRole, string> = {
    all: 'Tous les rôles',
    eleve: 'Élèves',
    enseignant: 'Enseignants',
    admin: 'Administrateurs',
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {toast && (
        <div
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 ${
            toast.error ? 'bg-red-700' : 'bg-[#0F3833]'
          }`}
        >
          {toast.error ? (
            <AlertCircle className="w-5 h-5 text-red-200" />
          ) : (
            <Check className="w-5 h-5 text-emerald-400" />
          )}
          <span className="text-sm font-medium">{toast.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111827] tracking-tight">
            Utilisateurs
          </h1>
          <p className="text-stone-500 text-sm sm:text-base mt-1.5">
            Gérer les comptes, rôles et statuts ({users.length} inscrits).
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FBECE2] text-[#C85A2B] border border-[#F4DACB]">
              Pôle École : {poleCounts.ecole} inscrit{poleCounts.ecole > 1 ? 's' : ''}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EBF4EE] text-[#236B48] border border-[#D9EADB]">
              Pôle Religion : {poleCounts.religion} inscrit{poleCounts.religion > 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {canWriteUsers && (
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] active:bg-[#B83E12] text-white text-sm font-bold shadow-xs hover:shadow-md transition-all cursor-pointer shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Créer un utilisateur</span>
          </button>
        )}
      </div>

      {!canWriteUsers && currentProfile && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs sm:text-sm font-medium">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Mode lecture seule : vous pouvez consulter les utilisateurs, mais pas créer, modifier ou supprimer de comptes.
          </span>
        </div>
      )}

      {/* Filter Dropdown */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <button
            onClick={() => setIsFilterOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 bg-[#ECE5D8] hover:bg-[#E2D9CB] text-stone-800 px-4 py-2.5 rounded-2xl text-sm font-medium transition-colors cursor-pointer"
          >
            <span>{roleFilterLabels[selectedRoleFilter]}</span>
            <ChevronDown className="w-4 h-4 text-stone-600" />
          </button>

          {isFilterOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setIsFilterOpen(false)} />
              <div className="absolute left-0 mt-2 w-48 bg-white border border-stone-200 rounded-2xl shadow-lg z-40 py-2">
                {(['all', 'eleve', 'enseignant', 'admin'] as const).map((roleKey) => (
                  <button
                    key={roleKey}
                    onClick={() => {
                      setSelectedRoleFilter(roleKey);
                      setIsFilterOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between cursor-pointer ${
                      selectedRoleFilter === roleKey
                        ? 'text-[#0F3833] font-bold bg-[#E8F1EE]/60'
                        : 'text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    <span>{roleFilterLabels[roleKey]}</span>
                    {selectedRoleFilter === roleKey && <Check className="w-4 h-4 text-[#0F3833]" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative w-full">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Rechercher par ID, nom, téléphone, e-mail, rôle ou statut..."
          className="w-full bg-white border border-stone-200/80 rounded-2xl pl-11 pr-4 py-3 sm:py-3.5 text-sm text-stone-800 placeholder-stone-400 focus:outline-none focus:border-stone-400 shadow-xs"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Users List */}
      <div className="bg-white rounded-3xl border border-stone-200/70 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-stone-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
            <span>Chargement des utilisateurs...</span>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center text-stone-500">
            <p className="text-base font-medium">Aucun utilisateur trouvé</p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {paginatedUsers.map((user) => {
              const isEleve = user.role === 'eleve';
              return (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-4 sm:p-5 hover:bg-[#FAF8F5]/80 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#E2EBE8] text-[#14443F] font-bold text-sm sm:text-base flex items-center justify-center shrink-0">
                      {isEleve ? <User className="w-5 h-5" /> : getInitials(user.full_name)}
                    </div>
                    <div className="flex flex-col min-w-0">
                      {isEleve ? (
                        <>
                          <span className="font-mono font-semibold text-[#111827] text-sm sm:text-base truncate">
                            {user.id}
                          </span>
                          <span className="text-xs text-stone-400 mt-0.5">
                            {ROLE_LABELS[user.role]}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#111827] text-base truncate">
                              {user.full_name}
                            </span>
                            {user.role === 'admin' && (() => {
                              const perms = resolveAdminPermissions('admin', user.admin_permissions);
                              if (perms?.is_super_admin) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#0F3833] text-white">
                                    <ShieldCheck className="w-3 h-3" />
                                    Super Admin
                                  </span>
                                );
                              }
                              const writeCount = perms
                                ? ADMIN_MODULES.filter((m) => perms.modules[m] === 'write').length
                                : 0;
                              const readCount = perms
                                ? ADMIN_MODULES.filter((m) => perms.modules[m] === 'read').length
                                : 0;
                              const label =
                                writeCount === 0 && readCount > 0
                                  ? `Lecture seule (${readCount}/${ADMIN_MODULES.length})`
                                  : writeCount > 0
                                  ? `${writeCount} modif. · ${readCount} lect.`
                                  : 'Aucun accès module';
                              return (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ECE5D8] text-stone-700">
                                  {label}
                                </span>
                              );
                            })()}
                          </div>
                          <span className="text-sm text-stone-500 mt-0.5 truncate">
                            {ROLE_LABELS[user.role]}
                            {user.phone ? ` · ${user.phone}` : ''}
                            {user.email ? ` · ${user.email}` : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 pl-4">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        user.statut === 'actif'
                          ? 'bg-emerald-50 text-emerald-700'
                          : user.statut === 'en_attente'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {STATUS_LABELS[user.statut]}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(user)}
                      title="Voir les détails et modifier"
                      aria-label={`Voir les détails et modifier ${isEleve ? user.id : user.full_name}`}
                      className="p-2 rounded-xl text-stone-400 hover:text-[#0F3833] hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Barre de pagination */}
        {!isLoading && filteredUsers.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 sm:px-5 py-3.5 border-t border-stone-100 bg-[#FAF8F4]/70">
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-stone-600">
              <span>
                Affichage{' '}
                <strong className="text-stone-900">
                  {rangeStart}–{rangeEnd}
                </strong>{' '}
                sur <strong className="text-stone-900">{filteredUsers.length}</strong>{' '}
                utilisateur{filteredUsers.length > 1 ? 's' : ''}
              </span>

              <select
                aria-label="Nombre d'utilisateurs par page"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#0F3833] cursor-pointer"
              >
                {[10, 20, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size} / page
                  </option>
                ))}
              </select>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Précédent</span>
                </button>

                {visiblePageNumbers.map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      className="px-1.5 text-xs text-stone-400 select-none"
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCurrentPage(item)}
                      aria-current={item === safePage ? 'page' : undefined}
                      className={`min-w-[32px] h-8 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        item === safePage
                          ? 'bg-[#0F3833] text-white shadow-xs'
                          : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <span>Suivant</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Teacher Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => !creating && setIsCreateOpen(false)} />
          <div className="relative bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div>
                <h3 className="text-xl font-bold text-[#111827]">
                  Créer un compte utilisateur
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {createRole === 'admin'
                    ? "L'administrateur pourra se connecter sur /admin/connexion."
                    : "L'utilisateur pourra se connecter sur /connexion avec son téléphone ou son e-mail."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !creating && setIsCreateOpen(false)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {createError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{createError}</span>
              </div>
            )}

            <form onSubmit={handleCreateTeacher} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Rôle du compte *
                </label>
                <div className={`grid gap-2 ${actorIsSuperAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  {(
                    [
                      { value: 'eleve', label: 'Élève' },
                      { value: 'enseignant', label: 'Enseignant' },
                      ...(actorIsSuperAdmin
                        ? [{ value: 'admin' as const, label: 'Admin' }]
                        : []),
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCreateRole(opt.value)}
                      className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                        createRole === opt.value
                          ? 'bg-[#0F3833] text-white border-[#0F3833]'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Nom complet *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder={createRole === 'eleve' ? 'Awa Diop' : 'M. Mamadou Ndiaye'}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Téléphone *
                </label>
                <div className="flex items-center rounded-xl border border-stone-200 focus-within:border-[#0F3833] overflow-hidden bg-white">
                  <select
                    aria-label="Indicatif pays"
                    value={teacherPhoneCountry}
                    onChange={(e) => setTeacherPhoneCountry(e.target.value as CountryCode)}
                    className="px-2.5 py-2.5 text-xs sm:text-sm font-bold text-[#0F3833] bg-[#F8F5EE] border-r border-stone-200 shrink-0 focus:outline-none cursor-pointer max-w-[130px]"
                  >
                    {(['Afrique', 'Europe', 'Amérique'] as const).map((region) => (
                      <optgroup key={region} label={region}>
                        {PHONE_COUNTRIES.filter((c) => c.region === region).map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} {c.dialCode} ({c.name})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <input
                    type="tel"
                    required
                    value={teacherPhone}
                    onChange={(e) => setTeacherPhone(e.target.value)}
                    placeholder={selectedTeacherCountry.placeholder}
                    className="w-full px-3.5 py-2.5 focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Adresse e-mail{' '}
                  <span className="font-normal lowercase text-stone-400">(facultatif)</span>
                </label>
                <input
                  type="email"
                  value={teacherEmail}
                  onChange={(e) => setTeacherEmail(e.target.value)}
                  placeholder={
                    createRole === 'eleve'
                      ? 'awa.diop@exemple.sn (optionnel)'
                      : 'mamadou.ndiaye@terangascool.sn (optionnel)'
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm"
                />
              </div>

              {createRole === 'eleve' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                      Pôle
                    </label>
                    <select
                      value={createPole}
                      onChange={(e) => setCreatePole(e.target.value as UserPole)}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                    >
                      <option value="ecole">Pôle École</option>
                      <option value="religion">Pôle Religion uniquement</option>
                    </select>
                  </div>

                  {createPole === 'ecole' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                          Niveau
                        </label>
                        <select
                          value={createNiveau}
                          onChange={(e) => setCreateNiveau(e.target.value as NiveauScolaire)}
                          className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                        >
                          <option value="Terminale">Terminale</option>
                          <option value="Première">Première</option>
                          <option value="Seconde">Seconde</option>
                          <option value="Troisième">Troisième</option>
                          <option value="Autre">Autre</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                          Série
                        </label>
                        <select
                          value={createSerie}
                          onChange={(e) => setCreateSerie(e.target.value as SerieScolaire)}
                          className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                        >
                          <option value="L">L</option>
                          <option value="L1">L1</option>
                          <option value="L2">L2</option>
                          <option value="S">S</option>
                          <option value="S1">S1</option>
                          <option value="S2">S2</option>
                          <option value="G">G</option>
                          <option value="Autre">Autre</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
                    Mot de passe *
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3833] hover:text-[#E75A24] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Générer</span>
                  </button>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showTeacherPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={teacherPassword}
                    onChange={(e) => {
                      setTeacherPassword(e.target.value);
                      setCopiedPassword(false);
                    }}
                    placeholder="Au moins 8 caractères"
                    className="w-full pl-4 pr-20 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm font-mono"
                  />
                  <div className="absolute right-2.5 flex items-center gap-1">
                    {teacherPassword && (
                      <button
                        type="button"
                        onClick={handleCopyPassword}
                        title="Copier le mot de passe"
                        className="p-1.5 text-stone-400 hover:text-[#0F3833] rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                      >
                        {copiedPassword ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowTeacherPassword((prev) => !prev)}
                      title={showTeacherPassword ? 'Masquer' : 'Afficher'}
                      className="p-1.5 text-stone-400 hover:text-stone-600 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                    >
                      {showTeacherPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Notez ou copiez ce mot de passe pour le transmettre à l&apos;enseignant.
                </p>
              </div>

              {createRole === 'admin' && actorIsSuperAdmin && (
                <AdminPermissionsMatrix
                  value={createAdminPerms}
                  onChange={setCreateAdminPerms}
                />
              )}

              {createRole === 'enseignant' && matieresList.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-2">
                    Matières associées{' '}
                    <span className="font-normal lowercase text-stone-400">(optionnel)</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {matieresList.map((matiere) => {
                      const isSelected = selectedMatiereIds.includes(matiere.id);
                      const isReligion = isReligionMatiere(matiere);
                      return (
                        <button
                          key={matiere.id}
                          type="button"
                          onClick={() => toggleMatiereSelection(matiere.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#0F3833] text-white border-[#0F3833]'
                              : isReligion
                              ? 'bg-[#EBF4EE] text-[#236B48] border-[#D9EADB] hover:border-[#236B48]/40'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-stone-300'
                          }`}
                        >
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : isReligion ? (
                            <Moon className="w-3.5 h-3.5" />
                          ) : null}
                          <span>{matiere.nom}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  disabled={creating}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer disabled:opacity-60"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-60"
                >
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Créer le compte</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingUser && (() => {
        const isEditingAdminAccount =
          editingUser.role === 'admin' || editRole === 'admin';
        const canModifyThisUser =
          canWriteUsers && (!isEditingAdminAccount || actorIsSuperAdmin);
        const isSelf = editingUser.id === currentProfile?.id;

        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="fixed inset-0" onClick={() => setEditingUser(null)} />
          <div className="relative bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-stone-200 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-stone-100">
              <div>
                <h3 className="text-xl font-bold text-[#111827]">
                  Détails &amp; modification
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {ROLE_LABELS[editingUser.role]} · {STATUS_LABELS[editingUser.statut]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-stone-500 font-medium shrink-0">ID</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-stone-800 truncate">{editingUser.id}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyUserId(editingUser.id)}
                    title="Copier l'ID"
                    className="p-1 rounded-md text-stone-400 hover:text-[#0F3833] hover:bg-stone-200/60 transition-colors cursor-pointer shrink-0"
                  >
                    {copiedUserId ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-200/60">
                <div>
                  <span className="text-stone-400 block">Téléphone</span>
                  <span className="text-stone-800 font-medium">
                    {editingUser.phone || 'Non renseigné'}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 block">E-mail</span>
                  <span className="text-stone-800 font-medium break-all">
                    {editingUser.email || 'Non renseigné'}
                  </span>
                </div>
                {editingUser.role === 'eleve' && (
                  <div>
                    <span className="text-stone-400 block">Série</span>
                    <span className="text-stone-800 font-medium">
                      {editingUser.serie || 'Non renseignée'}
                    </span>
                  </div>
                )}
                {editingUser.ville && (
                  <div>
                    <span className="text-stone-400 block">Ville</span>
                    <span className="text-stone-800 font-medium">{editingUser.ville}</span>
                  </div>
                )}
                {editingUser.etablissement && (
                  <div>
                    <span className="text-stone-400 block">Établissement</span>
                    <span className="text-stone-800 font-medium">{editingUser.etablissement}</span>
                  </div>
                )}
                {editingUser.created_at && (
                  <div>
                    <span className="text-stone-400 block">Inscrit le</span>
                    <span className="text-stone-800 font-medium">
                      {new Date(editingUser.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                  Nom complet
                </label>
                <input
                  type="text"
                  required
                  disabled={!canModifyThisUser}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm disabled:bg-stone-50 disabled:text-stone-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                    Rôle
                  </label>
                  <select
                    value={editRole}
                    disabled={!canModifyThisUser || isSelf}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white disabled:bg-stone-50 disabled:text-stone-500"
                  >
                    <option value="eleve">Élève</option>
                    <option value="enseignant">Enseignant</option>
                    {(actorIsSuperAdmin || editingUser.role === 'admin') && (
                      <option value="admin">Administrateur</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                    Statut
                  </label>
                  <select
                    value={editStatus}
                    disabled={!canModifyThisUser || isSelf}
                    onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white disabled:bg-stone-50 disabled:text-stone-500"
                  >
                    <option value="actif">Actif</option>
                    <option value="en_attente">En attente</option>
                    <option value="suspendu">Suspendu</option>
                  </select>
                </div>
              </div>

              {editRole === 'admin' && (
                <AdminPermissionsMatrix
                  value={editAdminPerms}
                  onChange={setEditAdminPerms}
                  disabled={!actorIsSuperAdmin}
                  disableSuperAdminToggle={isSelf}
                />
              )}

              {editRole === 'eleve' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                    Pôle élève
                  </label>
                  <select
                    value={editPole}
                    onChange={(e) => setEditPole(e.target.value as UserPole)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                  >
                    <option value="ecole">Pôle École</option>
                    <option value="religion">Pôle Religion uniquement</option>
                  </select>
                </div>
              )}

              {!(editRole === 'eleve' && editPole === 'religion') && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
                    Niveau
                  </label>
                  <select
                    value={editNiveau}
                    onChange={(e) => setEditNiveau(e.target.value as NiveauScolaire)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm bg-white"
                  >
                    <option value="Terminale">Terminale</option>
                    <option value="Première">Première</option>
                    <option value="Seconde">Seconde</option>
                    <option value="Troisième">Troisième</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>
              )}

              {showDeleteConfirm && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs sm:text-sm text-rose-800">
                  <span>Confirmer la suppression de ce profil ?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="px-2.5 py-1 text-stone-600 text-xs font-medium cursor-pointer"
                    >
                      Non
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteUser}
                      disabled={saving}
                      className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Oui, supprimer
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-stone-100">
                {canModifyThisUser && !isSelf && !showDeleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-2 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Supprimer</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium text-stone-600 hover:bg-stone-100 cursor-pointer"
                  >
                    {canModifyThisUser ? 'Annuler' : 'Fermer'}
                  </button>
                  {canModifyThisUser && (
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-60"
                    >
                      {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Enregistrer</span>
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
