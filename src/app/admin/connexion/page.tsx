'use client';

import React, { Suspense, useState } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { signIn, signOut } from '@/lib/auth-client';
import type { UserRole } from '@/types/user';

function AdminConnexionForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const errorParam = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === 'compte_suspendu'
      ? 'Ce compte administrateur est temporairement suspendu.'
      : null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const trimmed = email.trim().toLowerCase();

      if (!trimmed.includes('@')) {
        setErrorMsg('Veuillez saisir une adresse e-mail administrateur valide.');
        return;
      }

      const { data, error } = await signIn.email({
        email: trimmed,
        password,
      });

      if (error || !data?.user) {
        setErrorMsg('Identifiants administrateur incorrects.');
        return;
      }

      // Vérification stricte du rôle côté serveur via /api/me
      let resolvedRole: UserRole | undefined = (data.user as { role?: UserRole }).role;
      try {
        const meRes = await fetch('/api/me', { cache: 'no-store' });
        if (meRes.status === 403) {
          await signOut();
          setErrorMsg('Ce compte administrateur est temporairement suspendu.');
          return;
        }
        if (meRes.ok) {
          const meData = (await meRes.json()) as { profile?: { role?: UserRole } };
          if (meData.profile?.role) {
            resolvedRole = meData.profile.role;
          }
        }
      } catch {
        // Fallback sur le rôle renvoyé par la session Better Auth
      }

      if (resolvedRole !== 'admin') {
        await signOut();
        setErrorMsg(
          'Accès refusé. Cet espace est strictement réservé aux administrateurs.'
        );
        return;
      }

      if (
        nextParam &&
        nextParam.startsWith('/admin') &&
        !nextParam.startsWith('//') &&
        nextParam !== '/admin/connexion'
      ) {
        router.push(nextParam);
        router.refresh();
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setErrorMsg('Impossible de se connecter pour le moment. Vérifiez votre connexion.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0F3833] flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Cercles d'ambiance subtils */}
      <div className="absolute -top-36 -left-36 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-36 -right-36 w-96 h-96 bg-emerald-400/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-[420px] z-10">
        {/* En-tête marque */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-16 h-16 bg-white rounded-2xl p-2 shadow-lg flex items-center justify-center mb-4 border border-white/15">
            <Image
              src="/images/logo-teranga.jpeg"
              alt="Téranga S'cool"
              width={56}
              height={56}
              className="w-full h-full object-contain"
              priority
            />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-emerald-100 border border-white/15 mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            Administration
          </span>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Portail Administrateur
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/75 mt-1">
            Téranga S&apos;cool — Accès strictement réservé à l&apos;administration
          </p>
        </div>

        {/* Carte de connexion */}
        <div className="bg-[#FAF8F4] rounded-3xl p-6 sm:p-8 shadow-2xl border border-white/10">
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Adresse e-mail administrateur
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-stone-400 pointer-events-none">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@terangascool.sn"
                  required
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-2.5 sm:py-3 text-sm bg-white rounded-xl border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#0F3833]/20 focus:border-[#0F3833] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Mot de passe
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 text-stone-400 pointer-events-none">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-10 py-2.5 sm:py-3 text-sm bg-white rounded-xl border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#0F3833]/20 focus:border-[#0F3833] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-stone-400 hover:text-stone-600 focus:outline-hidden transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-sm bg-[#0F3833] hover:bg-[#0B2B27] active:bg-[#08211E] text-white text-center shadow-xs hover:shadow-md transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
            >
              {isLoading ? (
                <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
              ) : null}
              Accéder à l&apos;administration
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-[11px] text-emerald-100/50">
          Toute tentative d&apos;accès non autorisé est refusée.
        </p>
      </div>
    </div>
  );
}

export default function AdminConnexionPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#0F3833] flex items-center justify-center text-sm text-emerald-100/70">
          Chargement...
        </div>
      }
    >
      <AdminConnexionForm />
    </Suspense>
  );
}
