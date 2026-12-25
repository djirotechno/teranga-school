import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  FileText,
  GraduationCap,
  MessageCircleQuestion,
  PlaySquare,
} from 'lucide-react';
import HomeNavbar from '@/components/layout/HomeNavbar';

function MosqueIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M24 5.5c-.6 1.2-1 2.2-1 3.1 0 1 .5 1.8 1 2.3.5-.5 1-1.3 1-2.3 0-.9-.4-1.9-1-3.1Z" />
      <path d="M24 12c-5.8 3.2-10 7.7-10 13.5V28h20v-2.5C34 19.7 29.8 15.2 24 12Z" />
      <path d="M9 17c-1.8 1.5-3 3.4-3 5.5V40h6V22.5c0-2.1-1.2-4-3-5.5Zm30 0c-1.8 1.5-3 3.4-3 5.5V40h6V22.5c0-2.1-1.2-4-3-5.5Z" />
      <path d="M14 29.5V40h6.5v-5.5a3.5 3.5 0 0 1 7 0V40H34V29.5H14Z" />
      <rect x="4" y="40" width="40" height="3" rx="1.5" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#FCFBF8] text-[#0B1E47] flex flex-col">
      {/* Rubans courbes décoratifs (Vert Sénégal & Or) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Courbe supérieure gauche */}
        <svg
          viewBox="0 0 600 320"
          fill="none"
          preserveAspectRatio="none"
          className="absolute top-12 -left-12 w-[360px] sm:w-[540px] h-[220px] sm:h-[300px]"
        >
          <path
            d="M -20,160 C 80,60 220,18 460,8 L -20,8 Z"
            fill="#007A3D"
          />
          <path
            d="M -20,188 C 88,78 232,26 485,12"
            stroke="#FDB813"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </svg>

        {/* Courbe inférieure droite */}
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

      {/* Barre de navigation supérieure (adaptée desktop & mobile) */}
      <HomeNavbar />

      {/* Contenu principal : 2 cartes Pôles (Religion & École) */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-8 lg:py-10 flex flex-col items-center justify-center gap-6 sm:gap-8">
        <section
          id="poles"
          aria-label="Choix du pôle"
          className="w-full grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-7"
        >
          {/* CARTE GAUCHE — PÔLE RELIGION */}
          <Link
            href="/connexion?next=/religion"
            className="group relative flex flex-col rounded-[30px] bg-white p-2.5 sm:p-3 shadow-[0_18px_46px_-18px_rgba(11,30,71,0.22)] border border-stone-200/80 hover:-translate-y-1.5 hover:shadow-[0_26px_58px_-16px_rgba(11,30,71,0.3)] transition-all duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FDB813]/60"
          >
            <div className="relative flex flex-col overflow-hidden rounded-[22px] bg-[#0B2A6B] flex-1">
              {/* Visuel supérieur : Imam Hamidou LY */}
              <div className="relative w-full aspect-[16/9.6] bg-white overflow-hidden">
                <Image
                  src="/images/home-pole-religion.jpg"
                  alt="Imam Hamidou LY — Professeur d'Arabe — Pôle Religion"
                  fill
                  priority
                  quality={95}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </div>

              {/* Bandeau inférieur courbé Bleu Marine & Or */}
              <div className="relative bg-gradient-to-b from-[#0D3178] to-[#082258] px-5 sm:px-7 pt-5 pb-6 sm:pb-7 text-center text-white">
                {/* Vague dorée en haut du bandeau (sans chevaucher l'image) */}
                <svg
                  viewBox="0 0 600 32"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="absolute -top-5 inset-x-0 w-full h-6 pointer-events-none"
                >
                  <path
                    d="M 0,10 Q 150,30 300,18 T 600,10 L 600,32 L 0,32 Z"
                    fill="#0D3178"
                  />
                  <path
                    d="M 0,10 Q 150,30 300,18 T 600,10"
                    fill="none"
                    stroke="#FDB813"
                    strokeWidth="4.5"
                  />
                </svg>

                {/* Motifs géométriques discrets sur les côtés */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-24 opacity-15 bg-[radial-gradient(circle_at_center,#FDB813_1px,transparent_1px)] [background-size:12px_12px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-24 opacity-15 bg-[radial-gradient(circle_at_center,#FDB813_1px,transparent_1px)] [background-size:12px_12px]"
                />

                <div className="relative z-10 flex flex-col items-center gap-3.5">
                  <div className="flex items-center justify-center gap-3.5">
                    <MosqueIcon className="w-10 h-10 sm:w-11 sm:h-11 text-white shrink-0" />
                    <span className="h-9 w-px bg-white/40" />
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                      Religion
                    </h2>
                  </div>

                  <span className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#FFD21E] group-hover:bg-[#FFC400] text-[#0B1E47] text-sm sm:text-base font-extrabold shadow-[0_6px_18px_rgba(253,184,19,0.35)] transition-all">
                    <span>Choisir ce pôle</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </div>
          </Link>

          {/* CARTE DROITE — PÔLE ÉCOLE */}
          <Link
            href="/connexion?next=/accueil"
            className="group relative flex flex-col rounded-[30px] bg-white p-2.5 sm:p-3 shadow-[0_18px_46px_-18px_rgba(11,30,71,0.22)] border border-stone-200/80 hover:-translate-y-1.5 hover:shadow-[0_26px_58px_-16px_rgba(11,30,71,0.3)] transition-all duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0B2A6B]/40"
          >
            <div className="relative flex flex-col overflow-hidden rounded-[22px] bg-[#FFD21E] flex-1">
              {/* Visuel supérieur : Équipe enseignante École */}
              <div className="relative w-full aspect-[16/9.6] bg-[#1E3A5F] overflow-hidden">
                <Image
                  src="/images/home-pole-ecole.jpg"
                  alt="Enseignants Téranga S'cool : Seck SVT, Sampil Français, Gueye Math-PC, Cissé Philo-HG"
                  fill
                  priority
                  quality={95}
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
                {/* Badges noms & matières nets au-dessus de la vague */}
                <div className="absolute inset-x-2 sm:inset-x-3 bottom-7 sm:bottom-8 z-20 grid grid-cols-4 gap-1.5 sm:gap-2 pointer-events-none">
                  {[
                    { name: 'Seck', subject: 'SVT' },
                    { name: 'Sampil', subject: 'Français' },
                    { name: 'Gueye', subject: 'Math - PC' },
                    { name: 'Cissé', subject: 'Philo - HG' },
                  ].map((teacher) => (
                    <div key={teacher.name} className="flex flex-col items-center">
                      <span className="w-full text-center px-1.5 py-0.5 rounded-t-xl rounded-b-md bg-[#0B2A6B]/95 border border-white/80 text-white text-[10px] sm:text-xs font-extrabold italic leading-tight shadow-md truncate">
                        {teacher.name}
                      </span>
                      <span className="w-[92%] -mt-0.5 text-center px-1.5 py-0.5 rounded-full bg-[#FFD21E] text-[#0B1E47] text-[9px] sm:text-[11px] font-extrabold leading-tight shadow-sm truncate">
                        {teacher.subject}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bandeau inférieur courbé Jaune Or & Bleu Marine */}
              <div className="relative bg-gradient-to-b from-[#FFD726] to-[#F7B500] px-5 sm:px-7 pt-5 pb-6 sm:pb-7 text-center text-[#0B1E47]">
                {/* Vague blanche/dorée en haut du bandeau (sans chevaucher les badges) */}
                <svg
                  viewBox="0 0 600 32"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="absolute -top-5 inset-x-0 w-full h-6 pointer-events-none"
                >
                  <path
                    d="M 0,14 Q 150,4 300,18 T 600,12 L 600,32 L 0,32 Z"
                    fill="#FFD726"
                  />
                  <path
                    d="M 0,14 Q 150,4 300,18 T 600,12"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3.5"
                  />
                </svg>

                <div className="relative z-10 flex flex-col items-center gap-3.5">
                  <div className="flex items-center justify-center gap-3.5">
                    <GraduationCap
                      className="w-10 h-10 sm:w-11 sm:h-11 text-[#0B2A6B] shrink-0"
                      strokeWidth={2.2}
                    />
                    <span className="h-9 w-px bg-[#0B2A6B]/30" />
                    <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B1E47]">
                      École
                    </h2>
                  </div>

                  <span className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#0B2A6B] group-hover:bg-[#081F52] text-white text-sm sm:text-base font-extrabold shadow-[0_6px_18px_rgba(11,42,107,0.35)] transition-all">
                    <span>Choisir ce pôle</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </div>
          </Link>
        </section>

        {/* Bandeau inférieur des 4 atouts */}
        <section
          id="avantages"
          aria-label="Atouts de la plateforme"
          className="w-full max-w-4xl"
        >
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl sm:rounded-full px-4 sm:px-7 py-3.5 sm:py-4 shadow-[0_12px_32px_-12px_rgba(11,30,71,0.18)] border border-stone-200/80 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-0 md:divide-x md:divide-stone-200">
            <div className="flex items-center justify-center gap-2.5 px-2">
              <PlaySquare className="w-5 h-5 text-[#0B2A6B] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#0B1E47]">
                Cours en vidéo
              </span>
            </div>
            <div className="flex items-center justify-center gap-2.5 px-2">
              <FileText className="w-5 h-5 text-[#0B2A6B] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#0B1E47]">
                Exercices &amp; corrigés
              </span>
            </div>
            <div className="flex items-center justify-center gap-2.5 px-2">
              <MessageCircleQuestion className="w-5 h-5 text-[#0B2A6B] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#0B1E47]">
                Accompagnement
              </span>
            </div>
            <div className="flex items-center justify-center gap-2.5 px-2">
              <GraduationCap className="w-5 h-5 text-[#0B2A6B] shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#0B1E47]">
                Préparation au Bac
              </span>
            </div>
          </div>
        </section>

        <footer className="text-center text-xs text-stone-500">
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
