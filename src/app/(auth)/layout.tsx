import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import AuthBackground, { AuthBranding } from '@/components/layout/AuthBackground';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#F7F6F2] flex flex-col">
      <AuthBackground />

      {/* Contenu principal : Branding à gauche (desktop) + Carte flottante blanche à droite */}
      <main className="relative z-20 flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-8 lg:px-14 py-6 sm:py-10 flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-8 lg:gap-12">
        <AuthBranding />

        {/* Zone droite : Carte blanche flottante pour les formulaires */}
        <div className="w-full max-w-[440px] lg:w-[440px] shrink-0 lg:mr-4 my-auto">
          <div className="relative bg-white/95 backdrop-blur-sm rounded-[28px] sm:rounded-[32px] shadow-[0_20px_60px_-15px_rgba(11,30,71,0.22)] border border-white/90 px-6 py-7 sm:px-9 sm:py-9">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-400 hover:text-[#0B1E47] transition-colors mb-3"
              title="Retour à l'accueil"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Accueil</span>
            </Link>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
