'use client';

import React, { useEffect, useState } from 'react';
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
  MoonStar,
  Building2,
  Ticket,
} from 'lucide-react';
import type { CountryCode } from 'libphonenumber-js';
import {
  DEFAULT_PHONE_COUNTRY,
  getPhoneCountryByCode,
  normalizePhoneNumber,
  PHONE_COUNTRIES,
} from '@/lib/utils/phone';
import type { UserPole } from '@/types/user';

export default function InscriptionPage() {
  const router = useRouter();
  const [pole, setPole] = useState<UserPole>('ecole');
  const [isPoleLocked, setIsPoleLocked] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get('pole');
    if (p === 'religion' || p === 'ecole') {
      setPole(p);
      setIsPoleLocked(true);
    }
  }, []);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>(DEFAULT_PHONE_COUNTRY);
  const [phone, setPhone] = useState('');
  const selectedPhoneCountry = getPhoneCountryByCode(phoneCountry);
  const [etablissement, setEtablissement] = useState('');
  const [niveau, setNiveau] = useState('Terminale');
  const [codeParrainage, setCodeParrainage] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('code') || params.get('parrainage') || '';
      return fromUrl.trim().toUpperCase();
    }
    return '';
  });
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
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setErrorMsg('Merci de saisir une adresse e-mail valide ou de laisser ce champ vide.');
      return;
    }

    const trimmedEtablissement = etablissement.trim();
    if (pole === 'ecole' && trimmedEtablissement.length < 2) {
      setErrorMsg("Merci d'indiquer le nom de ton établissement.");
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone, phoneCountry);
    if (!normalizedPhone) {
      setErrorMsg(
        `Merci de saisir un numéro de téléphone valide pour ${selectedPhoneCountry.name} (ex : ${selectedPhoneCountry.dialCode} ${selectedPhoneCountry.placeholder}) ou avec son indicatif international (+...).`
      );
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: normalizedPhone,
          email: trimmedEmail ? trimmedEmail.toLowerCase() : null,
          etablissement: pole === 'religion' ? null : trimmedEtablissement,
          password,
          pole,
          niveau: pole === 'religion' ? 'Autre' : niveau,
          serie: pole === 'religion' ? 'Autre' : 'L',
          code_parrainage:
            pole === 'ecole' && codeParrainage.trim()
              ? codeParrainage.trim().toUpperCase()
              : null,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(data.error || 'Erreur lors de la création du compte.');
        return;
      }

      const targetHome = pole === 'religion' ? '/religion' : '/accueil';
      if (data?.user) {
        router.push(targetHome);
        router.refresh();
        return;
      }

      if (trimmedEmail) {
        setConfirmationEmail(trimmedEmail);
      } else {
        router.push(targetHome);
        router.refresh();
      }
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
      <div className="text-center mb-5">
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2.5 ${
            pole === 'religion'
              ? 'bg-[#EBF4EE] text-[#236B48]'
              : 'bg-[#FDB813]/20 text-[#0B1E47]'
          }`}
        >
          {pole === 'religion' ? (
            <MoonStar className="w-3.5 h-3.5" />
          ) : (
            <GraduationCap className="w-3.5 h-3.5" />
          )}
          {pole === 'religion' ? 'Pôle Religion' : 'Pôle École'}
        </span>
        <h1 className="text-2xl sm:text-[1.8rem] font-extrabold text-[#0B1E47] tracking-tight">
          Créer un compte
        </h1>
      </div>

      {/* Sélecteur de pôle (affiché uniquement si aucun pôle n'est déjà choisi dans l'URL) */}
      {!isPoleLocked && (
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F3F4F6] border border-stone-200/80 mb-4">
          <button
            type="button"
            onClick={() => setPole('ecole')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              pole === 'ecole'
                ? 'bg-[#0B1E47] text-white shadow-xs'
                : 'text-stone-600 hover:text-[#0B1E47]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Pôle École</span>
          </button>
          <button
            type="button"
            onClick={() => setPole('religion')}
            className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              pole === 'religion'
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'text-stone-600 hover:text-[#0F3833]'
            }`}
          >
            <MoonStar className="w-4 h-4" />
            <span>Pôle Religion</span>
          </button>
        </div>
      )}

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
          <label htmlFor="inscription-phone" className="sr-only">
            Téléphone (obligatoire)
          </label>
          <div className="relative flex items-center rounded-full bg-[#F7F8FA] border border-[#D4D8E1] focus-within:bg-white focus-within:border-[#0B1E47] focus-within:ring-2 focus-within:ring-[#FDB813]/40 transition-all overflow-hidden">
            <div className="relative flex items-center gap-1 pl-3.5 pr-2 py-3 border-r border-[#D4D8E1] shrink-0 text-[#0B1E47] hover:bg-stone-100/70 transition-colors">
              <Phone className="w-3.5 h-3.5 text-[#0B1E47] shrink-0" strokeWidth={1.75} />
              <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                {selectedPhoneCountry.dialCode}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
              <select
                aria-label="Indicatif pays"
                value={phoneCountry}
                onChange={(e) => setPhoneCountry(e.target.value as CountryCode)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                {(['Afrique', 'Europe', 'Amérique'] as const).map((region) => (
                  <optgroup key={region} label={region}>
                    {PHONE_COUNTRIES.filter((c) => c.region === region).map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} {c.dialCode} — {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <input
              id="inscription-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={`${selectedPhoneCountry.placeholder} (obligatoire)`}
              required
              autoComplete="tel"
              className="w-full px-3.5 py-3 text-sm bg-transparent text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="inscription-email" className="sr-only">
            Adresse e-mail (facultatif)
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
              placeholder="Adresse e-mail (facultatif)"
              autoComplete="email"
              className="w-full pl-11 pr-4 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
            />
          </div>
        </div>

        {pole === 'ecole' && (
          <div>
            <label htmlFor="inscription-etablissement" className="sr-only">
              Établissement (obligatoire)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-[#1F2937] pointer-events-none">
                <Building2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>
              <input
                id="inscription-etablissement"
                type="text"
                value={etablissement}
                onChange={(e) => setEtablissement(e.target.value)}
                placeholder="Établissement / Lycée (obligatoire)"
                required
                minLength={2}
                maxLength={160}
                autoComplete="organization"
                className="w-full pl-11 pr-4 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
              />
            </div>
          </div>
        )}

        {pole === 'ecole' && (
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
        )}

        {pole === 'ecole' && (
          <div>
            <label htmlFor="inscription-parrainage" className="sr-only">
              Code de parrainage (facultatif)
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-[#1F2937] pointer-events-none">
                <Ticket className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>
              <input
                id="inscription-parrainage"
                type="text"
                value={codeParrainage}
                onChange={(e) => setCodeParrainage(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                placeholder="Code de parrainage (facultatif)"
                maxLength={32}
                autoCapitalize="characters"
                className="w-full pl-11 pr-4 py-3 text-sm bg-[#F7F8FA] rounded-full border border-[#D4D8E1] text-[#0B1E47] placeholder:text-[#6B7280] font-medium tracking-wide focus:outline-none focus:bg-white focus:border-[#0B1E47] focus:ring-2 focus:ring-[#FDB813]/40 transition-all"
              />
            </div>
          </div>
        )}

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
          className="w-full py-2.5 px-5 rounded-full font-bold text-sm bg-[#FDB813] hover:bg-[#EEA907] active:bg-[#DE9B00] text-[#0B1E47] text-center shadow-[0_3px_10px_rgba(253,184,19,0.3)] hover:shadow-[0_4px_14px_rgba(253,184,19,0.4)] transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
        >
          {isLoading ? (
            <span className="inline-block w-4 h-4 border-2 border-[#0B1E47] border-t-transparent rounded-full animate-spin mr-2" />
          ) : null}
          Créer mon compte
        </button>
      </form>

      {/* Séparateur "ou" */}
      <div className="flex items-center gap-3 my-2.5">
        <div className="flex-1 h-px bg-[#E5E7EB]" />
        <span className="text-xs font-semibold italic text-[#0B1E47]">ou</span>
        <div className="flex-1 h-px bg-[#E5E7EB]" />
      </div>

      {/* Bouton secondaire : Se connecter */}
      <Link
        href="/connexion"
        className="w-full py-2 px-5 rounded-full font-bold text-sm bg-white hover:bg-[#0B1E47]/[0.04] active:bg-[#0B1E47]/[0.08] text-[#0B1E47] border-[1.5px] border-[#0B1E47] text-center block transition-all duration-200"
      >
        Se connecter
      </Link>

      <div className="mt-4 text-center">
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
