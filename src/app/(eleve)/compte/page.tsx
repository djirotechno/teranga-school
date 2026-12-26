'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  User,
  Settings,
  CreditCard,
  Save,
  CheckCircle2,
  Lock,
  Bell,
  Globe,
  Camera,
  Mail,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Clock,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import { useCurrentProfile, getInitials } from '@/hooks/useCurrentProfile';
import { clearSubscriptionStatusCache } from '@/hooks/useSubscriptionStatus';
import { signOut } from '@/lib/auth-client';
import { isIosNativeWrapper } from '@/lib/ios-app';
import {
  getHomePathForRole,
  type Abonnement,
  type NiveauScolaire,
  type SerieScolaire,
} from '@/types/user';

const NIVEAU_OPTIONS: NiveauScolaire[] = [
  'Terminale',
  'Première',
  'Seconde',
  'Troisième',
  'Autre',
];

const SERIE_OPTIONS: { value: SerieScolaire; label: string }[] = [
  { value: 'L', label: 'Série L (Littéraire)' },
  { value: 'L1', label: 'Série L1 (Lettres & Langues)' },
  { value: 'L2', label: 'Série L2 (Sciences Humaines)' },
  { value: 'S', label: 'Série S (Scientifique)' },
  { value: 'S1', label: 'Série S1 (Sciences Exactes)' },
  { value: 'S2', label: 'Série S2 (Sciences Expérimentales)' },
  { value: 'G', label: 'Série G (Gestion & Tertiaire)' },
  { value: 'Autre', label: 'Autre / Enseignant' },
];

function splitFullName(fullName: string): { prenom: string; nom: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return { prenom: parts[0] || '', nom: '' };
  return { prenom: parts[0], nom: parts.slice(1).join(' ') };
}

function formatDateFr(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-SN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatRoleBadge(role?: string): string {
  if (role === 'admin') return 'Administrateur';
  if (role === 'enseignant') return 'Enseignant';
  return 'Élève';
}

function CompteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') as 'profil' | 'parametres' | 'abonnement' | null;
  const { profile, isLoading: profileLoading, refreshProfile } = useCurrentProfile();

  const [isIosApp, setIsIosApp] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setIsIosApp(isIosNativeWrapper());
  }, []);

  const [activeTab, setActiveTab] = useState<'profil' | 'parametres' | 'abonnement'>('profil');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialTab === 'parametres' || initialTab === 'abonnement' || initialTab === 'profil') {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Profile Form State
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [ville, setVille] = useState('');
  const [etablissement, setEtablissement] = useState('');
  const [niveau, setNiveau] = useState<NiveauScolaire>('Terminale');
  const [serie, setSerie] = useState<SerieScolaire>('L');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  // Settings State
  const [langueWolof, setLangueWolof] = useState(false);
  const [notifForum, setNotifForum] = useState(true);
  const [notifCours, setNotifCours] = useState(true);
  const [notifRappels, setNotifRappels] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ text: string; error: boolean } | null>(null);

  // Abonnement State
  const [abonnement, setAbonnement] = useState<Abonnement | null>(null);
  const [loadingAbo, setLoadingAbo] = useState(true);
  const [creatingAbo, setCreatingAbo] = useState(false);
  const [verifyingAbo, setVerifyingAbo] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'mensuel' | 'annuel'>('annuel');
  const [selectedMethod, setSelectedMethod] = useState<'wave' | 'orange_money'>('wave');
  const [showRenewalForm, setShowRenewalForm] = useState(false);

  // Toast notification
  const [toast, setToast] = useState<{ msg: string; error?: boolean } | null>(null);

  const showToast = (msg: string, error = false) => {
    setToast({ msg, error });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // Hydrate form from live user profile
  useEffect(() => {
    if (!profile) return;
    const { prenom: p, nom: n } = splitFullName(profile.full_name);
    setPrenom(p);
    setNom(n);
    setEmail(profile.email ?? '');
    setTelephone(profile.phone ?? '');
    setVille(profile.ville ?? '');
    setEtablissement(profile.etablissement ?? '');
    setNiveau((profile.niveau as NiveauScolaire) ?? 'Terminale');
    setSerie((profile.serie as SerieScolaire) ?? 'L');
    setAvatarUrl(profile.avatar_url ?? null);

    setLangueWolof(Boolean(profile.preferences?.wolof_support));
    setNotifForum(profile.preferences?.notif_forum ?? true);
    setNotifCours(profile.preferences?.notif_cours ?? true);
    setNotifRappels(profile.preferences?.notif_rappels ?? true);
  }, [profile]);

  // Gérer le retour depuis PayDunya (?payment=success&ref=... | cancel) avec vérification automatique immédiate
  useEffect(() => {
    const paymentStatus = searchParams?.get('payment');
    const refParam = searchParams?.get('ref') ?? undefined;
    const tokenParam = searchParams?.get('token') ?? undefined;

    if (paymentStatus === 'cancel') {
      showToast('Paiement annulé. Vous pouvez réessayer à tout moment.', true);
      return;
    }

    if (paymentStatus === 'success' && profile?.id) {
      let active = true;
      setVerifyingAbo(true);
      (async () => {
        try {
          const res = await fetch('/api/abonnements/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ ref: refParam, token: tokenParam }),
          });
          const json = await res.json().catch(() => ({}));
          if (!active) return;

          if (json.abonnement) {
            setAbonnement(json.abonnement);
          }

          if (json.activated) {
            clearSubscriptionStatusCache();
            showToast('Paiement confirmé ! Votre abonnement est maintenant actif.');
          } else {
            showToast(
              'Paiement reçu ! Vérification en cours, votre accès va s’activer automatiquement.'
            );
          }
        } catch {
          if (active) {
            showToast('Paiement reçu ! Actualisez la page dans quelques secondes.');
          }
        } finally {
          if (active) setVerifyingAbo(false);
        }
      })();
      return () => {
        active = false;
      };
    }
  }, [searchParams, profile?.id]);

  // Load latest subscription from /api/compte
  useEffect(() => {
    if (!profile?.id) return;
    let active = true;
    (async () => {
      setLoadingAbo(true);
      try {
        const res = await fetch('/api/compte', { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          if (active) setAbonnement(data.abonnement ?? null);
        }
      } finally {
        if (active) setLoadingAbo(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [profile?.id]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast('Image trop lourde (maximum 5 Mo).', true);
      e.target.value = '';
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bucket', 'avatars');

      const uploadRes = await fetch('/api/uploads', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const uploadJson = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok) {
        showToast(`Échec de l'envoi : ${uploadJson.error ?? 'Erreur réseau'}`, true);
        return;
      }

      const publicUrl = `${uploadJson.url}?t=${Date.now()}`;
      const patchRes = await fetch('/api/compte', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ avatar_url: publicUrl }),
      });
      const patchJson = await patchRes.json().catch(() => ({}));
      if (!patchRes.ok) {
        showToast(patchJson.error ?? 'Erreur lors de la mise à jour.', true);
        return;
      }

      setAvatarUrl(publicUrl);
      await refreshProfile();
      showToast('Photo de profil mise à jour !');
    } catch {
      showToast("Une erreur réseau est survenue lors de l'envoi.", true);
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (!profile || !avatarUrl || removingAvatar || uploadingAvatar) return;
    setRemovingAvatar(true);
    try {
      const patchRes = await fetch('/api/compte', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ avatar_url: null }),
      });
      const patchJson = await patchRes.json().catch(() => ({}));
      if (!patchRes.ok) {
        showToast(patchJson.error ?? 'Impossible de supprimer la photo.', true);
        return;
      }
      setAvatarUrl(null);
      await refreshProfile();
      showToast('Photo de profil supprimée.');
    } catch {
      showToast('Erreur réseau lors de la suppression de la photo.', true);
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    const fullName = [prenom.trim(), nom.trim()].filter(Boolean).join(' ');
    if (fullName.length < 2) {
      showToast('Veuillez saisir un prénom et un nom valides.', true);
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/compte', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          full_name: fullName,
          phone: telephone.trim() || null,
          ville: ville.trim() || null,
          etablissement: etablissement.trim() || null,
          niveau,
          serie,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Erreur lors de l'enregistrement : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }

      await refreshProfile();
      showToast('Vos informations de profil ont été enregistrées !');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setSavingSettings(true);
    try {
      const res = await fetch('/api/compte', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          preferences: {
            wolof_support: langueWolof,
            notif_forum: notifForum,
            notif_cours: notifCours,
            notif_rappels: notifRappels,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Erreur : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }

      await refreshProfile();
      showToast('Vos préférences et paramètres ont été enregistrés !');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMsg({ text: 'Veuillez remplir tous les champs du mot de passe.', error: true });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordMsg({ text: 'Le nouveau mot de passe doit comporter au moins 8 caractères.', error: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ text: 'Les deux nouveaux mots de passe ne correspondent pas.', error: true });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/compte/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        setPasswordMsg({ text: json.error ?? 'Erreur lors de la mise à jour.', error: true });
        return;
      }

      setPasswordMsg({ text: 'Mot de passe modifié avec succès !', error: false });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswords(false);
      showToast('Votre mot de passe a été mis à jour.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletingAccount) return;
    setDeleteError(null);

    if (deleteConfirmText.trim().toUpperCase() !== 'SUPPRIMER') {
      setDeleteError('Veuillez saisir exactement « SUPPRIMER » pour confirmer.');
      return;
    }

    setDeletingAccount(true);
    try {
      const res = await fetch('/api/compte', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ confirmation: 'SUPPRIMER' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(json.error ?? 'Impossible de supprimer le compte.');
        return;
      }

      try {
        await signOut();
      } catch {
        // Session déjà invalidée côté serveur
      }
      router.replace('/connexion');
      router.refresh();
    } catch {
      setDeleteError('Erreur réseau. Veuillez réessayer.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleRequestSubscription = async () => {
    if (!profile) return;
    setCreatingAbo(true);
    try {
      const res = await fetch('/api/abonnements/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          plan: selectedPlan,
          methode_paiement: selectedMethod,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(`Impossible d'initier le paiement : ${json.error ?? 'Erreur serveur'}`, true);
        return;
      }

      if (json.abonnement) {
        setAbonnement(json.abonnement);
      }

      if (json.mode === 'redirect' && typeof json.checkout_url === 'string' && json.checkout_url) {
        window.location.href = json.checkout_url;
        return;
      }

      showToast(
        json.message ??
          'Redirection vers le paiement impossible. Veuillez réessayer.',
        true
      );
    } finally {
      setCreatingAbo(false);
    }
  };

  const handleVerifyPendingPayment = async () => {
    if (!profile || verifyingAbo) return;
    setVerifyingAbo(true);
    try {
      const res = await fetch('/api/abonnements/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ref: abonnement?.paytech_ref ?? undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (json.abonnement) {
        setAbonnement(json.abonnement);
      }
      if (json.activated) {
        clearSubscriptionStatusCache();
        showToast('Paiement validé ! Votre abonnement est maintenant actif.');
      } else if (json.status === 'cancelled') {
        showToast('Ce paiement a été annulé ou a échoué. Vous pouvez réessayer.', true);
      } else {
        showToast('Paiement encore en attente de confirmation auprès de l’opérateur.');
      }
    } finally {
      setVerifyingAbo(false);
    }
  };

  const displayFullName = [prenom, nom].filter(Boolean).join(' ') || profile?.full_name || 'Utilisateur';
  const backHref = getHomePathForRole(profile?.role);

  if (profileLoading && !profile) {
    return (
      <div className="flex items-center justify-center py-24 text-stone-500 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
        <span>Chargement de ton compte...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full pb-14 select-none sm:select-auto">
      {/* Toast notification */}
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
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header section with back button */}
      <div className="flex items-center gap-3.5">
        <Link
          href={backHref}
          className="p-2.5 rounded-2xl bg-white text-stone-600 hover:text-stone-900 shadow-xs border border-stone-200/80 hover:bg-stone-50 transition-colors"
          title="Retour à l'accueil"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Mon Compte
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Gère tes informations personnelles, tes préférences et ton abonnement
          </p>
        </div>
      </div>

      {/* Profile Hero Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200/80 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
          {/* Avatar with upload & delete triggers */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingAvatar || removingAvatar}
              onClick={() => fileInputRef.current?.click()}
              className="relative group cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-[#E75A24]/50 disabled:opacity-70"
              title="Changer ma photo de profil"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayFullName}
                  className="w-20 h-20 rounded-full object-cover shadow-sm border-2 border-[#0F3833]/10"
                />
              ) : (
                <Avatar
                  initials={getInitials(displayFullName)}
                  size="lg"
                  variant="green"
                  className="w-20 h-20 text-2xl shadow-sm"
                />
              )}
              <span className="absolute bottom-0 right-0 p-1.5 rounded-full bg-[#E75A24] text-white shadow-sm ring-2 ring-white group-hover:scale-105 transition-transform">
                {uploadingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={uploadingAvatar || removingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] font-bold text-[#0F3833] hover:text-[#E75A24] transition-colors cursor-pointer disabled:opacity-50"
              >
                {uploadingAvatar ? 'Envoi...' : avatarUrl ? 'Changer' : 'Ajouter photo'}
              </button>
              {avatarUrl && (
                <>
                  <span className="text-stone-300 text-xs">·</span>
                  <button
                    type="button"
                    disabled={uploadingAvatar || removingAvatar}
                    onClick={() => void handleRemoveAvatar()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {removingAvatar ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Trash2 className="w-3 h-3" />
                    )}
                    <span>Supprimer</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-stone-900">
                {displayFullName}
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-[#FCEEE7] text-[#C85A2B] text-xs font-bold">
                {formatRoleBadge(profile?.role)}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 font-medium">
              {[niveau, serie !== 'Autre' ? `Série ${serie}` : null, etablissement, ville ? `(${ville})` : null]
                .filter(Boolean)
                .join(' · ') || 'Complète ton profil scolaire ci-dessous'}
            </p>
            <div className="flex items-center justify-center sm:justify-start gap-3 mt-1 text-xs text-stone-400">
              {email && (
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {email}
                </span>
              )}
              <span>·</span>
              <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                {profile?.statut === 'actif' ? 'Compte actif' : profile?.statut ?? 'Actif'}
              </span>
            </div>
          </div>
        </div>

        {/* Quick status pill */}
        {abonnement?.statut === 'actif' ? (
          <div className="p-3 bg-[#EAF7EE] border border-[#CEEFD8] rounded-2xl flex items-center gap-2.5 self-stretch sm:self-auto justify-center">
            <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
            <div className="text-left">
              <div className="text-xs font-bold text-emerald-900">{abonnement.plan_nom}</div>
              <div className="text-[11px] text-emerald-700">
                Actif jusqu&apos;au {formatDateFr(abonnement.date_fin)}
              </div>
            </div>
          </div>
        ) : abonnement?.statut === 'en_attente' ? (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl flex items-center gap-2.5 self-stretch sm:self-auto justify-center">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="text-left">
              <div className="text-xs font-bold text-amber-900">Validation en cours</div>
              <div className="text-[11px] text-amber-700">{abonnement.plan_nom}</div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Tabs navigation */}
      <div className="flex items-center gap-2 border-b border-stone-200/80 pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('profil')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 ${
            activeTab === 'profil'
              ? 'bg-[#E75A24] text-white shadow-xs'
              : 'bg-white text-stone-600 hover:bg-stone-100 hover:text-stone-900 border border-stone-200/60'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Mon Profil</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('parametres')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 ${
            activeTab === 'parametres'
              ? 'bg-[#E75A24] text-white shadow-xs'
              : 'bg-white text-stone-600 hover:bg-stone-100 hover:text-stone-900 border border-stone-200/60'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Paramètres</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('abonnement')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition-all cursor-pointer shrink-0 ${
            activeTab === 'abonnement'
              ? 'bg-[#E75A24] text-white shadow-xs'
              : 'bg-white text-stone-600 hover:bg-stone-100 hover:text-stone-900 border border-stone-200/60'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Mon Abonnement</span>
        </button>
      </div>

      {/* TAB 1: MON PROFIL */}
      {activeTab === 'profil' && (
        <form onSubmit={handleSaveProfile} className="flex flex-col gap-6 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-6">
            <div className="border-b border-stone-100 pb-3">
              <h3 className="text-base sm:text-lg font-bold text-stone-900">
                Informations Personnelles
              </h3>
              <p className="text-xs text-stone-500">
                Ces informations permettent de personnaliser ton accompagnement pédagogique
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Prénom
                </label>
                <input
                  type="text"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Nom de famille
                </label>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Adresse e-mail
                </label>
                <input
                  type="email"
                  value={email}
                  disabled
                  className="px-4 py-3 bg-stone-100 text-stone-500 text-sm rounded-xl border border-stone-200 cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Numéro de téléphone (Sénégal)
                </label>
                <input
                  type="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  placeholder="+221 77 123 45 67"
                  className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                />
              </div>
            </div>

            <div className="border-t border-stone-100 pt-5">
              <h3 className="text-base sm:text-lg font-bold text-stone-900 mb-1">
                Cursus & Établissement
              </h3>
              <p className="text-xs text-stone-500 mb-4">
                Programme officiel sénégalais
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Niveau
                  </label>
                  <select
                    value={niveau}
                    onChange={(e) => setNiveau(e.target.value as NiveauScolaire)}
                    className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                  >
                    {NIVEAU_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Série
                  </label>
                  <select
                    value={serie}
                    onChange={(e) => setSerie(e.target.value as SerieScolaire)}
                    className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                  >
                    {SERIE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Lycée / Établissement{' '}
                    <span className="font-normal normal-case text-stone-400">(optionnel)</span>
                  </label>
                  <input
                    type="text"
                    value={etablissement}
                    onChange={(e) => setEtablissement(e.target.value)}
                    placeholder="Renseigne ton établissement"
                    className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 placeholder:text-stone-400 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Ville / Région{' '}
                    <span className="font-normal normal-case text-stone-400">(optionnel)</span>
                  </label>
                  <input
                    type="text"
                    value={ville}
                    onChange={(e) => setVille(e.target.value)}
                    placeholder="Renseigne ta ville ou région"
                    className="px-4 py-3 bg-[#F8F5EE] focus:bg-white text-stone-900 placeholder:text-stone-400 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t border-stone-100 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#E75A24] hover:bg-[#D04D1B] active:scale-95 text-white rounded-xl font-bold text-sm shadow-xs hover:shadow-md transition-all cursor-pointer disabled:opacity-60"
              >
                {savingProfile ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{savingProfile ? 'Enregistrement...' : 'Enregistrer les modifications'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: PARAMÈTRES */}
      {activeTab === 'parametres' && (
        <div className="flex flex-col gap-6 animate-in fade-in duration-150">
          <form onSubmit={handleSaveSettings} className="flex flex-col gap-6">
            {/* Preferences Linguistiques & Audio */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-5">
              <div className="flex items-center gap-3 border-b border-stone-100 pb-3">
                <div className="w-9 h-9 rounded-xl bg-[#EAF7EE] text-[#1B7843] flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900">
                    Langues & Pédagogie bilingue
                  </h3>
                  <p className="text-xs text-stone-500">
                    Adapte la langue de l&apos;interface et les explications orales
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200/80">
                <div className="flex flex-col pr-4">
                  <span className="text-sm font-bold text-stone-900">
                    Explications audio en Wolof
                  </span>
                  <span className="text-xs text-stone-500 mt-0.5">
                    Permet aux enseignants de joindre des résumés oraux et explications en Wolof sous les cours et dans le forum
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={langueWolof}
                    onChange={(e) => setLangueWolof(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#E75A24]"></div>
                </label>
              </div>
            </div>

            {/* Notifications */}
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-5">
              <div className="flex items-center gap-3 border-b border-stone-100 pb-3">
                <div className="w-9 h-9 rounded-xl bg-[#FCEEE7] text-[#C85A2B] flex items-center justify-center">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900">
                    Notifications & Alertes
                  </h3>
                  <p className="text-xs text-stone-500">
                    Choisis les notifications que tu souhaites recevoir
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200/70">
                  <div className="flex flex-col">
                    <span className="text-xs sm:text-sm font-semibold text-stone-900">
                      Réponses des enseignants sur le forum
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Notification dès qu&apos;un professeur répond à l&apos;une de tes questions
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifForum}
                    onChange={(e) => setNotifForum(e.target.checked)}
                    className="w-4 h-4 accent-[#E75A24] rounded-md cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200/70">
                  <div className="flex flex-col">
                    <span className="text-xs sm:text-sm font-semibold text-stone-900">
                      Nouveaux cours et fascicules publiés
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Alerte lorsque de nouvelles fiches ou vidéos sont ajoutées
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifCours}
                    onChange={(e) => setNotifCours(e.target.checked)}
                    className="w-4 h-4 accent-[#E75A24] rounded-md cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-stone-50 border border-stone-200/70">
                  <div className="flex flex-col">
                    <span className="text-xs sm:text-sm font-semibold text-stone-900">
                      Rappels de révisions pour le Bac
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Rappels quotidiens d&apos;exercices et de quiz
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifRappels}
                    onChange={(e) => setNotifRappels(e.target.checked)}
                    className="w-4 h-4 accent-[#E75A24] rounded-md cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#E75A24] hover:bg-[#D04D1B] text-white rounded-xl font-bold text-sm shadow-xs transition-all cursor-pointer disabled:opacity-60"
                >
                  {savingSettings ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savingSettings ? 'Enregistrement...' : 'Enregistrer mes préférences'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Sécurité & Mot de passe */}
          <form onSubmit={handleUpdatePassword} className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-5">
            <div className="flex items-center gap-3 border-b border-stone-100 pb-3">
              <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-stone-900">
                  Sécurité & Mot de passe
                </h3>
                <p className="text-xs text-stone-500">
                  Protège l&apos;accès à ton compte Téranga S&apos;cool
                </p>
              </div>
            </div>

            {passwordMsg && (
              <div
                className={`p-3 rounded-2xl text-xs sm:text-sm flex items-center gap-2 ${
                  passwordMsg.error
                    ? 'bg-red-50 text-red-800 border border-red-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {passwordMsg.error ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{passwordMsg.text}</span>
              </div>
            )}

            <div className="flex flex-col gap-3 max-w-md">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Mot de passe actuel
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Saisis ton mot de passe actuel"
                  className="px-4 py-2.5 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Nouveau mot de passe
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Au moins 8 caractères"
                  minLength={8}
                  className="px-4 py-2.5 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Confirmer le nouveau mot de passe
                </label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Répète le nouveau mot de passe"
                  minLength={8}
                  className="px-4 py-2.5 bg-[#F8F5EE] focus:bg-white text-stone-900 text-sm rounded-xl border border-stone-200 focus:border-[#E75A24] focus:outline-none transition-all"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 pt-1 text-xs sm:text-sm font-medium text-stone-700 cursor-pointer select-none w-fit">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(e) => setShowPasswords(e.target.checked)}
                  className="w-4 h-4 rounded border-stone-300 accent-[#E75A24] cursor-pointer"
                />
                <span>Afficher les mots de passe</span>
              </label>
            </div>

            <div className="pt-2 flex justify-start">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-stone-900 hover:bg-black text-white text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-60"
              >
                {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Mettre à jour le mot de passe</span>
              </button>
            </div>
          </form>

          {/* Lien Politique de confidentialité (exigence Google Play & App Store) */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0F3833]/10 text-[#0F3833] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  Confidentialité &amp; protection des données
                </h3>
                <p className="text-xs text-stone-500">
                  Consulte comment Téranga S&apos;cool protège tes informations personnelles.
                </p>
              </div>
            </div>
            <Link
              href="/confidentialite"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-stone-200/70 text-[#0F3833] border border-stone-200 text-xs font-bold transition-colors shrink-0"
            >
              Lire les règles de confidentialité
            </Link>
          </div>

          {/* Suppression de compte (conformité Apple 5.1.1 / Google Play) */}
          {profile?.role !== 'admin' && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-red-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-bold text-red-700 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  <span>Supprimer mon compte</span>
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 max-w-xl">
                  Cette action supprime définitivement ton compte Téranga S&apos;cool, ta progression et tes données personnelles. Elle est irréversible.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmText('');
                  setDeleteError(null);
                  setShowDeleteModal(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-600 text-red-700 hover:text-white border border-red-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>Supprimer mon compte</span>
              </button>
            </div>
          )}

          {showDeleteModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
              <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-stone-200 shadow-2xl space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-red-700">
                      Confirmer la suppression du compte
                    </h3>
                    <p className="text-xs text-stone-500 mt-1">
                      Toutes tes données (profil, progression, soumissions) seront définitivement effacées.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => setShowDeleteModal(false)}
                    className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {deleteError && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                    {deleteError}
                  </div>
                )}

                <form onSubmit={handleDeleteAccount} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1.5">
                      Tape <span className="font-mono text-red-700">SUPPRIMER</span> pour confirmer :
                    </label>
                    <input
                      type="text"
                      required
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="SUPPRIMER"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 text-sm text-stone-900 focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={() => setShowDeleteModal(false)}
                      className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 text-stone-700 hover:bg-stone-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={deletingAccount}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-60"
                    >
                      {deletingAccount && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Supprimer définitivement</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: MON ABONNEMENT */}
      {activeTab === 'abonnement' && (() => {
        const effectiveAboStatus =
          abonnement &&
          abonnement.statut === 'actif' &&
          abonnement.date_fin &&
          new Date(abonnement.date_fin).getTime() <= Date.now()
            ? 'expire'
            : abonnement?.statut ?? null;

        const isExpiredOrToRenew =
          effectiveAboStatus === 'expire' || effectiveAboStatus === 'a_renouveler';
        const isActiveAbo = effectiveAboStatus === 'actif';
        const isPendingAbo = effectiveAboStatus === 'en_attente';
        const shouldShowCheckoutForm =
          !abonnement || isExpiredOrToRenew || showRenewalForm;

        return (
        <div className="flex flex-col gap-6 animate-in fade-in duration-150">
          {loadingAbo ? (
            <div className="bg-white rounded-3xl p-10 border border-stone-200/80 text-center text-stone-500 text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
              <span>Chargement de ton abonnement...</span>
            </div>
          ) : (
            <>
              {abonnement && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-5">
                    <div>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                          isActiveAbo
                            ? 'bg-emerald-100 text-emerald-800'
                            : isPendingAbo
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {isActiveAbo
                          ? 'Abonnement actif'
                          : isPendingAbo
                          ? 'En attente de confirmation paiement'
                          : effectiveAboStatus === 'a_renouveler'
                          ? 'À renouveler'
                          : 'Expiré'}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-black text-stone-900 mt-2">
                        {abonnement.plan_nom}
                      </h3>
                      <p className="text-xs sm:text-sm text-stone-500">
                        Référence : {abonnement.paytech_ref ?? '—'} ·{' '}
                        {abonnement.montant_xof.toLocaleString('fr-FR')} FCFA
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <span
                        className={`text-2xl sm:text-3xl font-black ${
                          isActiveAbo
                            ? 'text-emerald-700'
                            : isPendingAbo
                            ? 'text-[#E75A24]'
                            : 'text-red-600'
                        }`}
                      >
                        {isActiveAbo
                          ? 'Actif'
                          : isPendingAbo
                          ? 'En attente'
                          : effectiveAboStatus === 'a_renouveler'
                          ? 'À renouveler'
                          : 'Expiré'}
                      </span>
                      <p className="text-[11px] text-stone-400">
                        {abonnement.date_fin
                          ? isExpiredOrToRenew
                            ? `Expiré le ${formatDateFr(abonnement.date_fin)}`
                            : `Valide jusqu'au ${formatDateFr(abonnement.date_fin)}`
                          : `Initié le ${formatDateFr(abonnement.created_at)}`}
                      </p>
                    </div>
                  </div>

                  {isPendingAbo && (
                    <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs sm:text-sm text-amber-900">
                        <p className="font-bold">Activation automatique dès validation du paiement</p>
                        <p className="text-amber-800/90 mt-0.5">
                          Tu viens de valider ton paiement Wave ou Orange Money ? Clique ci-contre pour synchroniser immédiatement ton accès.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={verifyingAbo}
                          onClick={handleVerifyPendingPayment}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
                        >
                          {verifyingAbo && <Loader2 className="w-4 h-4 animate-spin" />}
                          <span>{verifyingAbo ? 'Vérification...' : 'Vérifier mon paiement'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowRenewalForm((prev) => !prev)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-amber-100/60 text-amber-900 border border-amber-300 text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{showRenewalForm ? 'Masquer' : 'Relancer un paiement'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inclus dans l'abonnement */}
                  <div className="flex flex-col gap-3">
                    <h4 className="text-sm font-bold text-stone-900">
                      Services inclus dans ta formule :
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm text-stone-700">
                      <div className="flex items-center gap-2 p-3 bg-stone-50 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Tous les cours vidéo en haute définition</span>
                      </div>
                      <div className="flex items-center gap-2 p-3 bg-stone-50 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Fascicules et fiches de synthèse PDF téléchargeables</span>
                      </div>
                      <div className="flex items-center gap-2 p-3 bg-stone-50 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Forum d&apos;entraide avec professeurs certifiés</span>
                      </div>
                      <div className="flex items-center gap-2 p-3 bg-stone-50 rounded-xl">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Explications orales bilingues en Wolof & Français</span>
                      </div>
                    </div>
                  </div>

                  {/* Mode de paiement + prolongation anticipée */}
                  <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-[10px]">
                        {abonnement.methode_paiement === 'wave'
                          ? 'WAVE'
                          : abonnement.methode_paiement === 'orange_money'
                          ? 'OM'
                          : 'MANUEL'}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-stone-900">
                          {abonnement.methode_paiement === 'wave'
                            ? 'Wave Money'
                            : abonnement.methode_paiement === 'orange_money'
                            ? 'Orange Money'
                            : 'Validation manuelle'}
                        </div>
                        <div className="text-xs text-stone-500">
                          {telephone || email || 'Compte Téranga S’cool'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                          isActiveAbo
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : isPendingAbo
                            ? 'text-amber-700 bg-amber-50 border-amber-200'
                            : 'text-red-700 bg-red-50 border-red-200'
                        }`}
                      >
                        {isActiveAbo
                          ? 'Paiement validé'
                          : isPendingAbo
                          ? 'En attente'
                          : effectiveAboStatus === 'a_renouveler'
                          ? 'À renouveler'
                          : 'Expiré'}
                      </span>

                      {isActiveAbo && !isIosApp && (
                        <button
                          type="button"
                          onClick={() => setShowRenewalForm((prev) => !prev)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>
                            {showRenewalForm
                              ? 'Fermer la prolongation'
                              : 'Prolonger mon abonnement'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {shouldShowCheckoutForm && isIosApp && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs space-y-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0F3833]/10 text-[#0F3833] text-xs font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Gestion de votre accès</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-stone-900">
                    Accès Téranga S&apos;cool
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                    Votre statut d&apos;accès est synchronisé automatiquement avec votre compte Téranga S&apos;cool. Si vous disposez déjà d&apos;un accès actif, tous vos cours, exercices et ressources sont immédiatement débloqués dans cette application.
                  </p>
                </div>
              )}

              {shouldShowCheckoutForm && !isIosApp && (
                <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs flex flex-col gap-6">
                  <div>
                    <h3 className="text-xl font-black text-stone-900">
                      {!abonnement
                        ? "Activer mon Pass Téranga S'cool"
                        : isActiveAbo
                        ? "Prolonger mon Pass Téranga S'cool"
                        : "Renouveler mon Pass Téranga S'cool"}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-500 mt-1">
                      {isActiveAbo && abonnement?.date_fin
                        ? `Les jours supplémentaires s'ajouteront automatiquement à partir du ${formatDateFr(abonnement.date_fin)} : tu ne perds aucun jour.`
                        : 'Choisis ta formule et ton moyen de paiement local (Wave ou Orange Money). Activation automatique dès validation.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setSelectedPlan('mensuel')}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                        selectedPlan === 'mensuel'
                          ? 'border-[#E75A24] bg-[#FCEEE7]/40'
                          : 'border-stone-200 bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="text-sm font-bold text-stone-900">Pack Terminale Mensuel</div>
                      <div className="text-xl font-black text-[#E75A24] mt-1">1 500 FCFA / mois</div>
                      <div className="text-[11px] text-stone-500 mt-1">+30 jours d&apos;accès complet</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPlan('annuel')}
                      className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                        selectedPlan === 'annuel'
                          ? 'border-[#E75A24] bg-[#FCEEE7]/40'
                          : 'border-stone-200 bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="text-sm font-bold text-stone-900">Pack Terminale Annuel</div>
                      <div className="text-xl font-black text-[#E75A24] mt-1">15 000 FCFA / an</div>
                      <div className="text-[11px] text-stone-500 mt-1">+365 jours d&apos;accès complet (2 mois offerts)</div>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('wave')}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        selectedMethod === 'wave'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      Wave Money
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedMethod('orange_money')}
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        selectedMethod === 'orange_money'
                          ? 'bg-[#E75A24] text-white border-[#E75A24]'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      Orange Money
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleRequestSubscription}
                      disabled={creatingAbo}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#E75A24] hover:bg-[#D04D1B] text-white rounded-xl font-bold text-sm shadow-xs transition-all cursor-pointer disabled:opacity-60"
                    >
                      {creatingAbo && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>
                        {!abonnement
                          ? "Activer mon abonnement"
                          : isActiveAbo
                          ? "Prolonger mon abonnement"
                          : "Renouveler mon abonnement"}
                      </span>
                    </button>
                    {(isActiveAbo || isPendingAbo) && showRenewalForm && (
                      <button
                        type="button"
                        onClick={() => setShowRenewalForm(false)}
                        className="px-4 py-3 rounded-xl text-sm font-semibold text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
                      >
                        Annuler
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        );
      })()}
    </div>
  );
}

export default function ComptePage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-stone-500 text-sm">Chargement du compte...</div>
      }
    >
      <CompteContent />
    </Suspense>
  );
}
