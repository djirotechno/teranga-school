'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Eye, EyeOff, ChevronDown, GraduationCap, Info, Phone } from 'lucide-react';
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
      setErrorMsg('Merci de saisir un numéro de téléphone sénégalais valide (9 chiffres, ex : 77 123 45 67).');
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
          setErrorMsg('Un compte existe déjà avec cette adresse e-mail. Essaie de te connecter.');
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
      <div className="w-full">
        <div className="bg-white p-6 rounded-2xl border border-stone-200 text-center space-y-4">
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto font-bold text-lg">
            ✓
          </div>
          <h2 className="text-xl font-extrabold text-stone-900">
            Vérifie ta boîte de réception !
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            Un lien de confirmation vient d&apos;être envoyé à{' '}
            <strong className="text-stone-900">{confirmationEmail}</strong>. Clique dessus pour activer ton compte Téranga S&apos;cool.
          </p>
          <Link
            href="/connexion"
            className="inline-block w-full py-3 px-4 rounded-xl font-bold text-sm bg-[#E75A24] hover:bg-[#D04D1B] text-white transition-colors"
          >
            Aller à la connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* En-tête */}
      <div className="mb-7">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#0F3833]/10 text-[#0F3833] mb-3">
          <GraduationCap className="w-3.5 h-3.5" />
          Espace Élève
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
          Créer mon compte élève
        </h1>
        <p className="text-sm text-stone-500 mt-1">
          Inscription dédiée aux élèves. Rejoins ton espace d&apos;apprentissage.
        </p>
      </div>

      {/* Message d'erreur */}
      {errorMsg && (
        <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Formulaire d'inscription */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Prénom et nom
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Awa Diop"
            required
            className="w-full px-4 py-2.5 sm:py-3 text-sm bg-white rounded-xl border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Adresse e-mail
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="awa.diop@exemple.sn"
            required
            className="w-full px-4 py-2.5 sm:py-3 text-sm bg-white rounded-xl border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Téléphone (Wave / Orange Money)
          </label>
          <div className="relative flex items-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-bold text-[#0F3833] bg-[#F8F5EE] border border-r-0 border-stone-200 rounded-l-xl shrink-0">
              <Phone className="w-3.5 h-3.5 text-[#E75A24]" />
              +221
            </span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="77 123 45 67"
              required
              autoComplete="tel-national"
              className="w-full px-3.5 py-2.5 sm:py-3 text-sm bg-white rounded-r-xl border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] transition-all"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-stone-700 mb-1.5">
            Niveau
          </label>
          <div className="relative flex items-center">
            <select
              value={niveau}
              onChange={(e) => setNiveau(e.target.value)}
              className="w-full appearance-none px-4 py-2.5 sm:py-3 text-sm bg-white rounded-xl border border-stone-200 text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] transition-all cursor-pointer pr-10"
            >
              <option value="Terminale">Terminale</option>
              <option value="Première">Première</option>
              <option value="Seconde">Seconde</option>
              <option value="Troisième">Troisième</option>
              <option value="Autre">Autre</option>
            </select>
            <ChevronDown className="w-4 h-4 text-stone-400 absolute right-3.5 pointer-events-none" />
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
              placeholder="Au moins 8 caractères"
              required
              minLength={8}
              className="w-full pl-10 pr-10 py-2.5 sm:py-3 text-sm bg-white rounded-xl border border-stone-200 text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-[#E75A24]/20 focus:border-[#E75A24] transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 text-stone-400 hover:text-stone-600 focus:outline-hidden transition-colors"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="pt-1">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              required
              className="mt-0.5 w-4 h-4 rounded border-stone-300 text-[#E75A24] focus:ring-[#E75A24]/30 accent-[#E75A24] cursor-pointer shrink-0"
            />
            <span className="text-xs text-stone-600 leading-snug">
              J&apos;accepte les conditions et les règles de la communauté.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-sm bg-[#E75A24] hover:bg-[#D04D1B] active:bg-[#B83E12] text-white text-center shadow-xs hover:shadow-md transition-all duration-200 flex items-center justify-center cursor-pointer disabled:opacity-70"
        >
          {isLoading ? (
            <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
          ) : null}
          Créer mon compte
        </button>
      </form>

      <div className="mt-5 p-3.5 rounded-xl bg-stone-100/80 border border-stone-200/80 flex items-start gap-2.5 text-xs text-stone-600 leading-relaxed">
        <Info className="w-4 h-4 text-[#0F3833] shrink-0 mt-0.5" />
        <p>
          <strong className="font-semibold text-stone-800">Vous êtes enseignant ?</strong>{' '}
          Cette inscription est réservée aux élèves. Les comptes enseignants sont créés par l&apos;administration.
        </p>
      </div>

      <div className="mt-6 text-center text-xs sm:text-sm text-stone-600">
        Tu as déjà un compte ?{' '}
        <Link
          href="/connexion"
          className="font-bold text-[#E75A24] hover:underline transition-colors"
        >
          Se connecter
        </Link>
      </div>
    </div>
  );
}
