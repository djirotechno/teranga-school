'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft } from 'lucide-react';
import { authClient } from '@/lib/auth-client';

export default function MotDePasseOubliePage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes('@')) {
      setErrorMsg('Merci de saisir une adresse e-mail valide pour recevoir le lien.');
      return;
    }

    setIsLoading(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';

      const { error } = await authClient.requestPasswordReset({
        email: trimmed,
        redirectTo: `${origin}/reinitialiser-mot-de-passe`,
      });

      if (error) {
        setErrorMsg(
          "Impossible d'envoyer le lien pour le moment. Réessaie dans quelques minutes."
        );
        return;
      }

      setSubmitted(true);
    } catch {
      setErrorMsg('Une erreur réseau est survenue. Vérifie ta connexion.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      {/* En-tête centré */}
      <div className="text-center mb-7">
        <h1 className="text-2xl sm:text-[1.75rem] font-extrabold text-[#0B1E47] tracking-tight">
          Mot de passe oublié
        </h1>
        <p className="text-xs sm:text-sm text-[#4B5563] mt-1.5 leading-relaxed">
          Saisis ton adresse e-mail pour réinitialiser ton accès.
        </p>
      </div>

      {submitted ? (
        <div className="text-center space-y-4 py-2">
          <div className="w-14 h-14 bg-[#FDB813]/20 text-[#0B1E47] rounded-full flex items-center justify-center mx-auto font-extrabold text-xl">
            ✓
          </div>
          <h3 className="font-extrabold text-lg text-[#0B1E47]">Instructions envoyées !</h3>
          <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
            Si un compte correspond à <strong className="text-[#0B1E47]">{email}</strong>, tu
            recevras un lien de réinitialisation sous peu.
          </p>
          <Link
            href="/connexion"
            className="inline-flex items-center justify-center gap-2 w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-[#FDB813] hover:bg-[#EEA907] text-[#0B1E47] shadow-[0_4px_14px_rgba(253,184,19,0.35)] transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour à la connexion
          </Link>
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
            <label htmlFor="reset-email" className="sr-only">
              Adresse e-mail
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-[#1F2937] pointer-events-none">
                <Mail className="w-5 h-5" strokeWidth={1.75} />
              </span>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="awa.diop@terangascool.sn"
                required
                autoComplete="email"
                className="w-full pl-12 pr-4 py-3.5 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-[#FDB813] hover:bg-[#EEA907] active:bg-[#DE9B00] text-[#0B1E47] text-center shadow-[0_4px_14px_rgba(253,184,19,0.35)] hover:shadow-[0_6px_20px_rgba(253,184,19,0.45)] transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
          >
            {isLoading && (
              <span className="inline-block w-4 h-4 border-2 border-[#0B1E47] border-t-transparent rounded-full animate-spin mr-2" />
            )}
            Envoyer le lien de réinitialisation
          </button>

          <div className="pt-2 text-center">
            <Link
              href="/connexion"
              className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-[#1E56A0] hover:text-[#0B1E47] hover:underline transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Retour à la page de connexion
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
