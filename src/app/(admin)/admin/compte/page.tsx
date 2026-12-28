'use client';

import React, { useState, useEffect } from 'react';
import {
  User,
  Lock,
  Check,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  ShieldCheck,
  Mail,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { normalizePhoneNumber } from '@/lib/utils/phone';

export default function AdminComptePage() {
  const { profile, initials, isLoading, refreshProfile } = useCurrentProfile();

  // Formulaire profil
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [ville, setVille] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Formulaire mot de passe
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const showToast = (text: string, error = false) => {
    setToast({ text, error });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? '');
    setPhone(profile.phone ?? '');
    setVille(profile.ville ?? '');
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      showToast('Le nom complet doit contenir au moins 2 caractères.', true);
      return;
    }

    let resolvedPhone: string | null = null;
    if (phone.trim()) {
      const normalized = normalizePhoneNumber(phone);
      if (!normalized) {
        showToast(
          'Numéro de téléphone invalide (ex : +221 77 123 45 67, +33 6 12 34 56 78, +1 514 555 0199).',
          true
        );
        return;
      }
      resolvedPhone = normalized;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/compte', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          full_name: trimmedName,
          phone: resolvedPhone,
          ville: ville.trim() || null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error ?? 'Impossible de mettre à jour le profil.', true);
        return;
      }

      if (resolvedPhone) setPhone(resolvedPhone);
      await refreshProfile();
      showToast('Profil administrateur mis à jour !');
    } catch {
      showToast('Erreur réseau lors de la mise à jour.', true);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Veuillez saisir votre mot de passe actuel.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Le nouveau mot de passe doit être différent de l’actuel.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/compte/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordError(json.error ?? 'Mot de passe actuel incorrect.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Mot de passe mis à jour avec succès !');
    } catch {
      setPasswordError('Erreur réseau lors du changement de mot de passe.');
    } finally {
      setSavingPassword(false);
    }
  };

  if (isLoading && !profile) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-stone-500 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#E75A24]" />
        <span>Chargement du compte...</span>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6 animate-in fade-in duration-300">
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
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-[#0F3833] text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-xs">
          {initials}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight truncate">
              Mon compte
            </h1>
            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-[#E8F1EE] text-[#0F3833]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Administrateur
            </span>
          </div>
          <p className="text-stone-500 text-sm mt-0.5">
            Gérez vos informations personnelles et la sécurité de votre accès administrateur.
          </p>
        </div>
      </div>

      {/* Bloc 1 : Informations du profil */}
      <section className="bg-white rounded-3xl border border-stone-200/70 p-6 sm:p-7 shadow-xs">
        <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
          <div className="w-10 h-10 rounded-2xl bg-[#E8F1EE] text-[#0F3833] flex items-center justify-center shrink-0">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#111827]">Informations du profil</h2>
            <p className="text-xs text-stone-500">
              Votre nom apparaît dans l&apos;historique des validations et actions de modération.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 pt-5">
          <div>
            <label
              htmlFor="admin-full-name"
              className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
            >
              Nom complet *
            </label>
            <input
              id="admin-full-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm text-stone-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-phone"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
              >
                Téléphone
              </label>
              <input
                id="admin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+221 77 123 45 67 ou +33 6 12 34 56 78"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="admin-ville"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
              >
                Ville
              </label>
              <input
                id="admin-ville"
                type="text"
                value={ville}
                onChange={(e) => setVille(e.target.value)}
                placeholder="Dakar"
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm text-stone-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5">
              Adresse e-mail de connexion
            </label>
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-stone-200/70 text-sm text-stone-600">
              <Mail className="w-4 h-4 text-stone-400 shrink-0" />
              <span className="truncate">{profile?.email ?? 'Non renseignée'}</span>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#0F3833] hover:bg-[#0B2B27] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Enregistrer le profil</span>
            </button>
          </div>
        </form>
      </section>

      {/* Bloc 2 : Sécurité & Mot de passe */}
      <section className="bg-white rounded-3xl border border-stone-200/70 p-6 sm:p-7 shadow-xs">
        <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
          <div className="w-10 h-10 rounded-2xl bg-[#FCEEE7] text-[#E75A24] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#111827]">Changer le mot de passe</h2>
            <p className="text-xs text-stone-500">
              Utilisez un mot de passe robuste d&apos;au moins 8 caractères pour protéger l&apos;accès administrateur.
            </p>
          </div>
        </div>

        {passwordError && (
          <div className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{passwordError}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4 pt-5">
          <div>
            <label
              htmlFor="admin-current-password"
              className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
            >
              Mot de passe actuel *
            </label>
            <div className="relative">
              <input
                id="admin-current-password"
                type={showCurrent ? 'text' : 'password'}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                aria-label={showCurrent ? 'Masquer' : 'Afficher'}
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-new-password"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
              >
                Nouveau mot de passe *
              </label>
              <div className="relative">
                <input
                  id="admin-new-password"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Minimum 8 caractères"
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                  aria-label={showNew ? 'Masquer' : 'Afficher'}
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600 mb-1.5"
              >
                Confirmer le mot de passe *
              </label>
              <div className="relative">
                <input
                  id="admin-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder="Répéter le mot de passe"
                  className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:border-[#0F3833] text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                  aria-label={showConfirm ? 'Masquer' : 'Afficher'}
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingPassword ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
              <span>Mettre à jour le mot de passe</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
