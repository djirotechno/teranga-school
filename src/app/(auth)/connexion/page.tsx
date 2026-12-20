'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { signIn, signOut } from '@/lib/auth-client';
import { getHomePathForRole, type UserRole } from '@/types/user';

function ConnexionForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const errorParam = searchParams.get('error');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === 'compte_suspendu'
      ? "Ton compte est temporairement suspendu. Contacte le support Téranga S'cool."
      : errorParam === 'auth_callback_failed'
      ? 'Le lien de confirmation ou de réinitialisation est invalide ou expiré.'
      : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const trimmed = identifier.trim();
      let resolvedEmail = trimmed.toLowerCase();

      if (!trimmed.includes('@')) {
        const resolveRes = await fetch('/api/auth/resolve-identifier', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: trimmed }),
        });
        const resolveJson = await resolveRes.json().catch(() => ({}));
        if (!resolveRes.ok || !resolveJson.email) {
          setErrorMsg(
            resolveJson.error ??
              'Merci de saisir une adresse e-mail ou un numéro de téléphone sénégalais valide.'
          );
          return;
        }
        resolvedEmail = String(resolveJson.email);
      }

      const { data, error } = await signIn.email({
        email: resolvedEmail,
        password,
        rememberMe,
      });

      if (error || !data?.user) {
        setErrorMsg('Identifiant ou mot de passe incorrect.');
        return;
      }

      // Récupération du rôle autoritaire via /api/me (fallback sur la session)
      let userRole: UserRole | undefined = (data.user as { role?: UserRole }).role;
      try {
        const meRes = await fetch('/api/me', { cache: 'no-store' });
        if (meRes.status === 403) {
          await signOut();
          setErrorMsg(
            "Ton compte est temporairement suspendu. Contacte le support Téranga S'cool."
          );
          return;
        }
        if (meRes.ok) {
          const meData = (await meRes.json()) as { profile?: { role?: UserRole } };
          if (meData.profile?.role) {
            userRole = meData.profile.role;
          }
        }
      } catch {
        // Fallback sur le rôle renvoyé par Better Auth
      }

      // Les administrateurs doivent passer exclusivement par le portail dédié (/admin/connexion)
      if (userRole === 'admin') {
        await signOut();
        setErrorMsg(
          "Ce portail est réservé aux élèves et aux enseignants. Les administrateurs doivent utiliser le portail d'administration dédié."
        );
        return;
      }

      // Redirection vers le paramètre ?next= s'il est interne (hors /admin), sinon selon le rôle
      if (
        nextParam &&
        nextParam.startsWith('/') &&
        !nextParam.startsWith('//') &&
        !nextParam.startsWith('/admin')
      ) {
        router.push(nextParam);
        router.refresh();
        return;
      }

      const target = getHomePathForRole(userRole);
      router.push(target);
      router.refresh();
    } catch {
      setErrorMsg('Impossible de se connecter pour le moment. Vérifie ta connexion.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      {/* Titre centré */}
      <h1 className="text-2xl sm:text-[1.85rem] font-extrabold text-[#0B1E47] text-center tracking-tight mb-7">
        Se connecter
      </h1>

      {/* Message d'erreur */}
      {errorMsg && (
        <div
          role="alert"
          className="mb-5 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
        >
          {errorMsg}
        </div>
      )}

      {/* Formulaire de connexion */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="connexion-identifier" className="sr-only">
            E-mail ou numéro de téléphone
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-[#1F2937] pointer-events-none">
              <Mail className="w-5 h-5" strokeWidth={1.75} />
            </span>
            <input
              id="connexion-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="E-mail ou numéro de téléphone"
              required
              autoComplete="username"
              className="w-full pl-12 pr-4 py-3.5 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
            />
          </div>
        </div>

        <div>
          <label htmlFor="connexion-password" className="sr-only">
            Mot de passe
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-[#1F2937] pointer-events-none">
              <Lock className="w-5 h-5" strokeWidth={1.75} />
            </span>
            <input
              id="connexion-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe"
              required
              autoComplete="current-password"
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

        <div className="flex items-center justify-between pt-1 pb-2 gap-2">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="w-4 h-4 rounded border-[#9CA3AF] text-[#0B1E47] focus:ring-[#FDB813]/40 accent-[#0B1E47] cursor-pointer"
            />
            <span className="text-xs sm:text-[13px] text-[#1F2937] font-medium">
              Se souvenir de moi
            </span>
          </label>

          <Link
            href="/mot-de-passe-oublie"
            className="text-xs sm:text-[13px] font-semibold text-[#1E56A0] underline underline-offset-2 hover:text-[#0B1E47] transition-colors"
          >
            Mot de passe oublié ?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-[#FDB813] hover:bg-[#EEA907] active:bg-[#DE9B00] text-[#0B1E47] text-center shadow-[0_4px_14px_rgba(253,184,19,0.35)] hover:shadow-[0_6px_20px_rgba(253,184,19,0.45)] transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
        >
          {isLoading ? (
            <span className="inline-block w-4 h-4 border-2 border-[#0B1E47] border-t-transparent rounded-full animate-spin mr-2" />
          ) : null}
          Se connecter
        </button>
      </form>

      {/* Séparateur "ou" */}
      <div className="flex items-center gap-3 my-5">
        <div className="flex-1 h-px bg-[#E5E7EB]" />
        <span className="text-xs sm:text-sm font-semibold italic text-[#0B1E47]">ou</span>
        <div className="flex-1 h-px bg-[#E5E7EB]" />
      </div>

      {/* Bouton secondaire : Créer un compte */}
      <Link
        href="/inscription"
        className="w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-white hover:bg-[#0B1E47]/[0.04] active:bg-[#0B1E47]/[0.08] text-[#0B1E47] border-2 border-[#0B1E47] text-center block transition-all duration-200"
      >
        Créer un compte
      </Link>

      <div className="mt-5 text-center">
        <Link
          href="/confidentialite"
          className="text-xs font-medium text-[#6B7280] hover:text-[#0B1E47] underline underline-offset-4 transition-colors"
        >
          Politique de confidentialité
        </Link>
      </div>
    </div>
  );
}

export default function ConnexionPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full py-12 text-center text-sm text-stone-500">Chargement...</div>
      }
    >
      <ConnexionForm />
    </Suspense>
  );
}
