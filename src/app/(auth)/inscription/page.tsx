'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ChevronDown,
  GraduationCap,
  Info,
} from 'lucide-react';
import { signUp } from '@/lib/auth-client';

function normalizeSenegalPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('00221')) {
    local = local.slice(5);
  } else if (local.startsWith('221') && local.length === 12) {
    local = local.slice(3);
  }
  if (!/^\d{9}$/.test(local)) return null;
  return `+221 ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
}

export default function InscriptionPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [niveau, setNiveau] = useState('Terminale');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!acceptTerms) {
      setErrorMsg('Veuillez accepter les conditions et les règles de la communauté.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes('@')) {
      setErrorMsg('Merci de saisir une adresse e-mail valide pour créer ton compte.');
      return;
    }

    const normalizedPhone = normalizeSenegalPhone(phone);
    if (!normalizedPhone) {
      setErrorMsg(
        'Merci de saisir un numéro de téléphone sénégalais valide (9 chiffres, ex : 77 123 45 67).'
      );
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await signUp.email({
        email: trimmedEmail.toLowerCase(),
        password,
        name: fullName.trim(),
        phone: normalizedPhone,
        niveau,
        serie: 'L',
      });

      if (error) {
        const errLower = (error.message || '').toLowerCase();
        if (errLower.includes('phone') || errLower.includes('téléphone')) {
          setErrorMsg('Ce numéro de téléphone est déjà associé à un compte.');
        } else if (errLower.includes('already') || error.code === 'USER_ALREADY_EXISTS') {
          setErrorMsg(
            'Un compte existe déjà avec cette adresse e-mail. Essaie de te connecter.'
          );
        } else {
          setErrorMsg(error.message || 'Erreur lors de la création du compte.');
        }
        return;
      }

      if (data?.user) {
        router.push('/accueil');
        router.refresh();
        return;
      }

      setConfirmationEmail(trimmedEmail);
    } catch {
      setErrorMsg('Une erreur réseau est survenue. Réessaie dans un instant.');
    } finally {
      setIsLoading(false);
    }
  };

  if (confirmationEmail) {
    return (
      <div className="w-full text-center space-y-4 py-2">
        <div className="w-14 h-14 bg-[#FDB813]/20 text-[#0B1E47] rounded-full flex items-center justify-center mx-auto font-extrabold text-xl">
          ✓
        </div>
        <h2 className="text-xl font-extrabold text-[#0B1E47]">
          Vérifie ta boîte de réception !
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
          Un lien de confirmation vient d&apos;être envoyé à{' '}
          <strong className="text-[#0B1E47]">{confirmationEmail}</strong>. Clique dessus pour
          activer ton compte Téranga S&apos;cool.
        </p>
        <Link
          href="/connexion"
          className="inline-block w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-[#FDB813] hover:bg-[#EEA907] text-[#0B1E47] transition-colors shadow-[0_4px_14px_rgba(253,184,19,0.35)]"
        >
          Aller à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* En-tête centré */}
      <div className="text-center mb-6">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FDB813]/20 text-[#0B1E47] mb-2.5">
          <GraduationCap className="w-3.5 h-3.5" />
          Espace Élève
        </span>
        <h1 className="text-2xl sm:text-[1.8rem] font-extrabold text-[#0B1E47] tracking-tight">
          Créer un compte
        </h1>
      </div>

      {/* Message d'erreur */}
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
        >
          {errorMsg}
        </div>
      )}

      {/* Formulaire d'inscription */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="inscription-fullname" className="sr-only">
            Prénom et nom
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-[#1F2937] pointer-events-none">
              <User className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </span>
            <input
              id="inscription-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Prénom et nom (ex : Awa Diop)"
              required
              autoComplete="name"
              className="w-full pl-11 pr-4 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
            />
          </div>
        </div>

        <div>
          <label htmlFor="inscription-email" className="sr-only">
            Adresse e-mail
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-[#1F2937] pointer-events-none">
              <Mail className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </span>
            <input
              id="inscription-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Adresse e-mail"
              required
              autoComplete="email"
              className="w-full pl-11 pr-4 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
            />
          </div>
        </div>

        <div>
          <label htmlFor="inscription-phone" className="sr-only">
            Téléphone (Wave / Orange Money)
          </label>
          <div className="relative flex items-center rounded-full bg-[#F7F8FA] border border-[#D4D8E1] focus-within:bg-white focus-within:border-[#0B1E47] focus-within:ring-2 focus-within:ring-[#FDB813]/40 transition-all overflow-hidden">
            <span className="inline-flex items-center gap-1.5 pl-4 pr-2.5 py-3 text-xs sm:text-sm font-bold text-[#0B1E47] border-r border-[#D4D8E1] shrink-0">
              <Phone className="w-4 h-4 text-[#0B1E47]" strokeWidth={1.75} />
              +221
            </span>
            <input
              id="inscription-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="77 123 45 67 (Wave / OM)"
              required
              autoComplete="tel-national"
              className="w-full px-3.5 py-3 text-sm bg-transparent text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="inscription-niveau" className="sr-only">
            Niveau scolaire
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-[#1F2937] pointer-events-none">
              <GraduationCap className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </span>
            <select
              id="inscription-niveau"
              value={niveau}
              onChange={(e) => setNiveau(e.target.value)}
              className="w-full appearance-none pl-11 pr-10 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] font-medium focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all cursor-pointer"
            >
              <option value="Terminale">Niveau : Terminale</option>
              <option value="Première">Niveau : Première</option>
              <option value="Seconde">Niveau : Seconde</option>
              <option value="Troisième">Niveau : Troisième</option>
              <option value="Autre">Niveau : Autre</option>
            </select>
            <ChevronDown className="w-4 h-4 text-[#1F2937] absolute right-4 pointer-events-none" />
          </div>
        </div>

        <div>
          <label htmlFor="inscription-password" className="sr-only">
            Mot de passe
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-[#1F2937] pointer-events-none">
              <Lock className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </span>
            <input
              id="inscription-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe (8 caractères min.)"
              required
              minLength={8}
              autoComplete="new-password"
              className="w-full pl-11 pr-11 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              className="absolute right-4 text-[#1F2937] hover:text-[#0B1E47] focus:outline-none transition-colors cursor-pointer"
              tabIndex={-1}
            >
              {showPassword ? (
                <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.75} />
              ) : (
                <Eye className="w-[18px] h-[18px]" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <div className="pt-0.5 pb-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              required
              className="mt-0.5 w-4 h-4 rounded border-[#9CA3AF] text-[#0B1E47] focus:ring-[#FDB813]/40 accent-[#0B1E47] cursor-pointer shrink-0"
            />
            <span className="text-xs text-[#374151] leading-snug">
              J&apos;accepte les conditions et les règles de la communauté.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-6 rounded-full font-extrabold text-[15px] bg-[#FDB813] hover:bg-[#EEA907] active:bg-[#DE9B00] text-[#0B1E47] text-center shadow-[0_4px_14px_rgba(253,184,19,0.35)] hover:shadow-[0_6px_20px_rgba(253,184,19,0.45)] transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
        >
          {isLoading ? (
            <span className="inline-block w-4 h-4 border-2 border-[#0B1E47] border-t-transparent rounded-full animate-spin mr-2" />
          ) : null}
          Créer mon compte
        </button>
      </form>

      {/* Séparateur "ou" */}
      <div className="flex items-center gap-3 my-4">
        <div className="flex-1 h-px bg-[#E5E7EB]" />
        <span className="text-xs sm:text-sm font-semibold italic text-[#0B1E47]">ou</span>
        <div className="flex-1 h-px bg-[#E5E7EB]" />
      </div>

      {/* Bouton secondaire : Se connecter */}
      <Link
        href="/connexion"
        className="w-full py-3 px-6 rounded-full font-extrabold text-[15px] bg-white hover:bg-[#0B1E47]/[0.04] active:bg-[#0B1E47]/[0.08] text-[#0B1E47] border-2 border-[#0B1E47] text-center block transition-all duration-200"
      >
        Se connecter
      </Link>

      {/* Note enseignants */}
      <div className="mt-4 px-3.5 py-2.5 rounded-2xl bg-[#0B1E47]/[0.04] border border-[#0B1E47]/10 flex items-start gap-2 text-[11px] text-[#374151] leading-relaxed">
        <Info className="w-4 h-4 text-[#0B1E47] shrink-0 mt-0.5" />
        <p>
          <strong className="font-bold text-[#0B1E47]">Vous êtes enseignant ?</strong>{' '}
          Les comptes enseignants sont créés par l&apos;administration.
        </p>
      </div>
    </div>
  );
}
