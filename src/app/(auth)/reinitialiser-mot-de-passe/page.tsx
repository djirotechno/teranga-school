'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

function ReinitialiserMotDePasseForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    !token ? 'Lien de réinitialisation invalide ou manquant.' : null
  );
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!token) {
      setErrorMsg('Lien de réinitialisation invalide ou expiré.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await authClient.resetPassword({
        newPassword: password,
        token,
      });

      if (error) {
        setErrorMsg(
          'Impossible de mettre à jour le mot de passe. Le lien a peut-être expiré.'
        );
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/connexion');
        router.refresh();
      }, 1500);
    } catch {
      setErrorMsg('Une erreur inattendue est survenue. Réessaie.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="text-center mb-7">
        <h1 className="text-2xl sm:text-[1.75rem] font-extrabold text-[#0B1E47] tracking-tight">
          Nouveau mot de passe
        </h1>
        <p className="text-xs sm:text-sm text-[#4B5563] mt-1.5 leading-relaxed">
          Choisis un nouveau mot de passe sécurisé pour ton compte.
        </p>
      </div>

      {success ? (
        <div className="text-center space-y-3 py-2">
          <div className="w-14 h-14 bg-[#FDB813]/20 text-[#0B1E47] rounded-full flex items-center justify-center mx-auto font-extrabold text-xl">
            ✓
          </div>
          <h3 className="font-extrabold text-lg text-[#0B1E47]">Mot de passe mis à jour !</h3>
          <p className="text-xs sm:text-sm text-[#4B5563]">
            Redirection vers la page de connexion...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="new-password" className="sr-only">
              Nouveau mot de passe
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-[#1F2937] pointer-events-none">
                <Lock className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nouveau mot de passe (8 caractères min.)"
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full pl-12 pr-12 py-3.5 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute right-4 text-[#1F2937] hover:text-[#0B1E47] focus:outline-none transition-colors cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" strokeWidth={1.75} />
                ) : (
                  <Eye className="w-5 h-5" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirm-password" className="sr-only">
              Confirmer le mot de passe
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-[#1F2937] pointer-events-none">
                <Lock className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirmer le mot de passe"
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full pl-12 pr-4 py-3.5 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || !token}
            className="w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-[#FDB813] hover:bg-[#EEA907] active:bg-[#DE9B00] text-[#0B1E47] text-center shadow-[0_4px_14px_rgba(253,184,19,0.35)] hover:shadow-[0_6px_20px_rgba(253,184,19,0.45)] transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
          >
            {isLoading && (
              <span className="inline-block w-4 h-4 border-2 border-[#0B1E47] border-t-transparent rounded-full animate-spin mr-2" />
            )}
            Enregistrer le nouveau mot de passe
          </button>

          <div className="pt-2 text-center">
            <Link
              href="/connexion"
              className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-[#1E56A0] hover:text-[#0B1E47] hover:underline transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Retour à la connexion
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ReinitialiserMotDePassePage() {
  return (
    <Suspense
      fallback={
        <div className="w-full py-12 text-center text-sm text-stone-500">Chargement...</div>
      }
    >
      <ReinitialiserMotDePasseForm />
    </Suspense>
  );
}
