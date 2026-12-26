'use client';

import React, { Suspense } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';

function AuthBackgroundInner() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const poleParam = searchParams.get('pole');

  const isReligion =
    poleParam === 'religion' || Boolean(nextParam?.startsWith('/religion'));

  return (
    <>
      {/* Photo / illustration d'arrière-plan plein écran selon le pôle (desktop uniquement) */}
      <div className="hidden lg:block fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
        {isReligion ? (
          <Image
            src="/images/auth-bg-religion.jpg"
            alt="Illustration Pôle Religion — Coran ouvert, lanterne et mosquée"
            fill
            priority
            quality={92}
            sizes="100vw"
            className="object-cover object-left-bottom lg:object-center"
          />
        ) : (
          <Image
            src="/images/auth-bg.jpg"
            alt="Élèves Téranga S'cool étudiant ensemble"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[28%_bottom] lg:object-center"
          />
        )}

        {/* Halo lumineux doux en haut à gauche pour garantir une lisibilité parfaite du logo et du slogan */}
        <div
          className="absolute inset-0"
          style={{
            background: isReligion
              ? 'radial-gradient(ellipse 68% 58% at 26% 18%, rgba(252,250,245,0.88) 0%, rgba(252,250,245,0.52) 48%, rgba(252,250,245,0.06) 85%, rgba(252,250,245,0) 100%)'
              : 'radial-gradient(ellipse 68% 58% at 26% 18%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.62) 48%, rgba(255,255,255,0.08) 85%, rgba(255,255,255,0) 100%)',
          }}
        />
        {/* Voile léger sur mobile/tablette pour garder la carte très lisible */}
        <div className="absolute inset-0 bg-white/35 lg:bg-transparent" />
      </div>

      {/* Vagues décoratives en bas à droite (desktop uniquement) */}
      <div
        aria-hidden="true"
        className="hidden lg:block fixed bottom-0 right-0 z-10 pointer-events-none select-none w-full lg:w-[62%] h-20 sm:h-28 lg:h-36"
      >
        <svg
          viewBox="0 0 900 180"
          preserveAspectRatio="none"
          className="w-full h-full block"
        >
          <path
            d="M 80,180 C 260,175 430,130 620,115 C 745,105 835,62 900,8 L 900,180 Z"
            fill="#FDB813"
          />
          <path
            d="M 40,180 C 210,120 385,112 560,128 C 705,142 815,98 900,26 L 900,180 Z"
            fill={isReligion ? '#0F3833' : '#0A2E5C'}
          />
          <path
            d="M 520,180 C 660,164 795,126 900,72 L 900,84 C 798,136 675,172 565,180 Z"
            fill="#FDB813"
            opacity="0.92"
          />
        </svg>
      </div>
    </>
  );
}

export function AuthBackground() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-0 pointer-events-none bg-[#F7F6F2]" />
      }
    >
      <AuthBackgroundInner />
    </Suspense>
  );
}

function AuthBrandingInner() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const poleParam = searchParams.get('pole');

  const isReligion =
    poleParam === 'religion' || Boolean(nextParam?.startsWith('/religion'));

  return (
    <div className="hidden lg:flex w-full lg:w-[52%] flex-col items-center lg:self-start lg:pt-2 text-center select-none">
      {/* Logo Téranga S'cool */}
      <div className="relative w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 flex items-center justify-center">
        <Image
          src="/images/logo-teranga.jpeg"
          alt="Logo Téranga S'cool"
          width={220}
          height={220}
          priority
          className="w-full h-full object-contain mix-blend-multiply drop-shadow-[0_4px_12px_rgba(255,255,255,0.85)]"
        />
      </div>

      {/* Slogan affiché uniquement pour le Pôle École */}
      {!isReligion && (
        <>
          <h2 className="mt-1 text-[1.75rem] sm:text-4xl lg:text-[2.65rem] font-extrabold italic tracking-tight text-[#0B1E47] leading-[1.12]">
            Bien plus que{' '}
            <span className="relative inline-block">
              des cours
              <svg
                viewBox="0 0 220 18"
                fill="none"
                aria-hidden="true"
                className="w-full h-3.5 sm:h-4 -mt-1 pointer-events-none"
                preserveAspectRatio="none"
              >
                <path
                  d="M 4,13 C 62,4 150,3 216,11"
                  stroke="#FDB813"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h2>

          <p className="mt-2.5 sm:mt-3.5 text-base sm:text-lg lg:text-[1.2rem] font-bold italic text-[#0B1E47] leading-snug max-w-md">
            Un espace pour comprendre,
            <br className="hidden sm:inline" /> échanger et{' '}
            <span className="inline-block bg-[#FDB813] text-[#0B1E47] px-2.5 py-0.5 rounded-lg font-extrabold italic shadow-[0_2px_8px_rgba(253,184,19,0.35)]">
              réussir.
            </span>
          </p>
        </>
      )}
    </div>
  );
}

export function AuthBranding() {
  return (
    <Suspense
      fallback={
        <div className="hidden lg:flex w-full lg:w-[52%] flex-col items-center lg:self-start lg:pt-2 text-center select-none">
          <div className="relative w-36 h-36 sm:w-44 sm:h-44 lg:w-52 lg:h-52 flex items-center justify-center">
            <Image
              src="/images/logo-teranga.jpeg"
              alt="Logo Téranga S'cool"
              width={220}
              height={220}
              priority
              className="w-full h-full object-contain mix-blend-multiply drop-shadow-[0_4px_12px_rgba(255,255,255,0.85)]"
            />
          </div>
        </div>
      }
    >
      <AuthBrandingInner />
    </Suspense>
  );
}

export default AuthBackground;
