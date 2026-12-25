import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  HeartHandshake,
  Mic,
  MoonStar,
  PlaySquare,
  Sparkles,
  Users,
} from 'lucide-react';
import HomeNavbar from '@/components/layout/HomeNavbar';

export const metadata: Metadata = {
  title: "À propos — Téranga S'cool",
  description:
    "Découvrez Téranga S'cool : plateforme éducative sénégalaise réunissant le Pôle École et le Pôle Religion pour apprendre, comprendre et réussir.",
};

export default function AProposPage() {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#FCFBF8] text-[#0B1E47] flex flex-col">
      {/* Rubans courbes décoratifs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <svg
          viewBox="0 0 600 320"
          fill="none"
          preserveAspectRatio="none"
          className="absolute top-12 -left-12 w-[360px] sm:w-[540px] h-[220px] sm:h-[300px]"
        >
          <path d="M -20,160 C 80,60 220,18 460,8 L -20,8 Z" fill="#007A3D" />
          <path
            d="M -20,188 C 88,78 232,26 485,12"
            stroke="#FDB813"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </svg>

        <svg
          viewBox="0 0 600 340"
          fill="none"
          preserveAspectRatio="none"
          className="absolute -bottom-6 -right-10 w-[340px] sm:w-[560px] h-[220px] sm:h-[310px]"
        >
          <path
            d="M 140,340 C 350,310 510,210 610,60 L 610,340 Z"
            fill="#FFD21E"
          />
          <path
            d="M 240,340 C 415,318 540,248 615,155 L 615,340 Z"
            fill="#007A3D"
          />
        </svg>
      </div>

      <HomeNavbar />

      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10">
        {/* Hero À propos */}
        <section className="bg-white/95 backdrop-blur-sm rounded-3xl p-6 sm:p-10 border border-stone-200/80 shadow-[0_14px_40px_-18px_rgba(11,30,71,0.16)] text-center space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#FEF0C3] text-[#0B1E47] text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#E75A24]" />
            <span>Sénégal &amp; Afrique de l&apos;Ouest</span>
          </span>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#0B1E47]">
            Bien plus que des cours.
            <span className="block text-[#0F3833] mt-1">
              Apprendre · Comprendre · Réussir
            </span>
          </h1>

          <p className="text-sm sm:text-base text-stone-600 max-w-2xl mx-auto leading-relaxed">
            <strong>Téranga S&apos;cool</strong> est une plateforme éducative pensée pour les élèves
            et apprenants du Sénégal et d&apos;Afrique de l&apos;Ouest. Notre ambition est de rendre
            l&apos;accompagnement pédagogique et spirituel clair, humain et accessible depuis
            n&apos;importe quel téléphone ou ordinateur.
          </p>
        </section>

        {/* Nos deux pôles */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <article className="bg-white rounded-3xl p-6 sm:p-7 border border-stone-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FFD21E] text-[#0B1E47] flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#0B1E47]">Pôle École</h2>
                <p className="text-xs font-semibold text-stone-500">
                  Enseignement secondaire &amp; Préparation au Bac
                </p>
              </div>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">
              Un accompagnement complet aligné sur le programme sénégalais (Français, Histoire,
              Géographie, Philosophie, Mathématiques, Physique, Chimie, SVT) avec des professeurs
              dédiés.
            </p>

            <ul className="space-y-2 text-sm text-stone-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#007A3D] shrink-0" />
                <span>Cours vidéo structurés par chapitres et sous-chapitres</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#007A3D] shrink-0" />
                <span>Bibliothèque de fiches PDF, fascicules et annales</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#007A3D] shrink-0" />
                <span>Exercices, quiz, copies corrigées (/20) et suivi personnalisé</span>
              </li>
            </ul>

            <div className="pt-2">
              <Link
                href="/inscription?pole=ecole"
                className="inline-flex items-center gap-2 text-sm font-extrabold text-[#0B2A6B] hover:text-[#E75A24] transition-colors"
              >
                <span>Rejoindre le Pôle École</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </article>

          <article className="bg-gradient-to-br from-[#0D3178] to-[#082258] text-white rounded-3xl p-6 sm:p-7 border border-[#1E4596] shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/15 text-[#FFD21E] flex items-center justify-center shrink-0">
                <MoonStar className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-white">Pôle Religion</h2>
                <p className="text-xs font-semibold text-blue-100/80">
                  Éducation islamique, Arabe &amp; Valeurs
                </p>
              </div>
            </div>

            <p className="text-sm text-blue-100/90 leading-relaxed">
              Un espace dédié et apaisé pour approfondir l&apos;éducation islamique, l&apos;apprentissage
              de l&apos;arabe, les textes fondamentaux et les valeurs du vivre-ensemble.
            </p>

            <ul className="space-y-2 text-sm text-blue-50/95">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#FFD21E] shrink-0" />
                <span>Vidéos et enseignements commentés en temps réel</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#FFD21E] shrink-0" />
                <span>Bibliothèque Religion dédiée (ouvrages &amp; fiches PDF)</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#FFD21E] shrink-0" />
                <span>Forum d&apos;entraide et échanges directs avec l&apos;enseignant</span>
              </li>
            </ul>

            <div className="pt-2">
              <Link
                href="/inscription?pole=religion"
                className="inline-flex items-center gap-2 text-sm font-extrabold text-[#FFD21E] hover:text-white transition-colors"
              >
                <span>Rejoindre le Pôle Religion</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </article>
        </section>

        {/* Nos piliers pédagogiques */}
        <section className="bg-white/95 rounded-3xl p-6 sm:p-8 border border-stone-200/80 shadow-xs space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B1E47]">
              Ce qui fait la différence Téranga S&apos;cool
            </h2>
            <p className="text-xs sm:text-sm text-stone-500">
              Une approche pensée pour les usages réels de nos apprenants.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 space-y-2">
              <Mic className="w-5 h-5 text-[#E75A24]" />
              <h3 className="font-bold text-sm text-[#0B1E47]">Approche Audio-First</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Pose tes questions par écrit ou par note vocale (Français et Wolof) sur le forum, les
                commentaires et les messages.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 space-y-2">
              <PlaySquare className="w-5 h-5 text-[#0B2A6B]" />
              <h3 className="font-bold text-sm text-[#0B1E47]">Vidéos claires &amp; structurées</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Reprise automatique de la lecture, commentaires horodatés et ressources PDF à portée
                de main.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 space-y-2">
              <Users className="w-5 h-5 text-[#007A3D]" />
              <h3 className="font-bold text-sm text-[#0B1E47]">Proximité enseignante</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Échange directement en messagerie temps réel avec des enseignants engagés et
                bienveillants.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF8F4] border border-stone-200/70 space-y-2">
              <HeartHandshake className="w-5 h-5 text-[#0F3833]" />
              <h3 className="font-bold text-sm text-[#0B1E47]">Esprit de Téranga</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                Un cadre respectueux, sécurisé et accessible sur mobile, tablette et ordinateur.
              </p>
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="bg-[#0F3833] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 shadow-md">
          <div className="space-y-1.5 text-center sm:text-left">
            <h2 className="text-xl sm:text-2xl font-extrabold">
              Prêt(e) à commencer avec Téranga S&apos;cool ?
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/85">
              Crée ton compte en moins d&apos;une minute et choisis ton pôle.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              href="/connexion?next=/accueil"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFD21E] hover:bg-[#FFC400] text-[#0B1E47] text-sm font-extrabold transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>Se connecter</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition-colors"
            >
              <span>Retour à l&apos;accueil</span>
            </Link>
          </div>
        </section>

        <footer className="text-center text-xs text-stone-500 pb-4">
          <span>Téranga S&apos;cool · Apprendre · Comprendre · Réussir</span>
          <span className="mx-2 text-stone-300">•</span>
          <Link
            href="/confidentialite"
            className="hover:text-[#0B1E47] underline underline-offset-4 transition-colors"
          >
            Confidentialité
          </Link>
        </footer>
      </main>
    </div>
  );
}
