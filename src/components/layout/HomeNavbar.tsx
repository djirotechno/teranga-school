'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Info,
  Layers,
  LogIn,
  Menu,
  Users,
  X,
} from 'lucide-react';

export default function HomeNavbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isHome = pathname === '/';
  const isAbout = pathname === '/a-propos';

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="relative z-20 w-full max-w-7xl mx-auto px-3 sm:px-6 pt-3 sm:pt-4">
      <nav
        aria-label="Navigation principale"
        className="bg-white/95 backdrop-blur-md rounded-2xl sm:rounded-[22px] px-3 sm:px-6 py-2.5 sm:py-3 shadow-[0_8px_30px_-12px_rgba(11,30,71,0.16)] border border-stone-200/80"
      >
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Logo & Slogan */}
          <Link
            href="/"
            onClick={closeMenu}
            className="flex items-center gap-2 sm:gap-3.5 min-w-0 shrink"
          >
            <div className="relative w-10 h-9 sm:w-14 sm:h-12 shrink-0 flex items-center justify-center">
              <Image
                src="/images/logo-teranga.jpeg"
                alt="Logo Téranga S'cool"
                width={64}
                height={56}
                priority
                className="w-full h-full object-contain mix-blend-multiply"
              />
            </div>
            <div className="hidden sm:block h-8 w-px bg-stone-200 shrink-0" />
            <div className="leading-tight min-w-0">
              <span className="block text-sm sm:text-lg font-extrabold tracking-tight text-[#0B1E47] truncate">
                Téranga S&apos;cool
              </span>
              <span className="hidden sm:block text-[11px] font-medium text-stone-500 truncate">
                Apprendre · Comprendre · Réussir
              </span>
            </div>
          </Link>

          {/* Liens centraux (desktop) */}
          <div className="hidden lg:flex items-center gap-1.5 xl:gap-2">
            <Link
              href="/"
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm transition-colors ${
                isHome
                  ? 'bg-[#FEF0C3] text-[#0B1E47] font-bold'
                  : 'font-semibold text-[#0B1E47]/85 hover:text-[#0B1E47] hover:bg-stone-100/80'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Accueil</span>
            </Link>
            <Link
              href="/#poles"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-[#0B1E47]/85 hover:text-[#0B1E47] hover:bg-stone-100/80 transition-colors"
            >
              <Layers className="w-4 h-4" />
              <span>Nos pôles</span>
            </Link>
            <Link
              href="/#poles"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-[#0B1E47]/85 hover:text-[#0B1E47] hover:bg-stone-100/80 transition-colors"
            >
              <Users className="w-4 h-4" />
              <span>Nos enseignants</span>
            </Link>
            <Link
              href="/a-propos"
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm transition-colors ${
                isAbout
                  ? 'bg-[#FEF0C3] text-[#0B1E47] font-bold'
                  : 'font-semibold text-[#0B1E47]/85 hover:text-[#0B1E47] hover:bg-stone-100/80'
              }`}
            >
              <Info className="w-4 h-4" />
              <span>À propos</span>
            </Link>
          </div>

          {/* Bouton Desktop (lg+) */}
          <div className="hidden lg:flex items-center shrink-0">
            <Link
              href="/connexion?next=/accueil"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B2358] hover:bg-[#081A42] text-white text-sm font-bold shadow-xs transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Se connecter</span>
            </Link>
          </div>

          {/* Actions Mobile / Tablette (< lg) */}
          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/connexion?next=/accueil"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#0B2358] hover:bg-[#081A42] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Se connecter</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-[#0B1E47] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Menu déroulant mobile (< lg) */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-3 pt-3 border-t border-stone-200/80 space-y-3">
            <div className="flex flex-col gap-1">
              <Link
                href="/"
                onClick={closeMenu}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                  isHome
                    ? 'bg-[#FEF0C3] text-[#0B1E47] font-bold'
                    : 'font-semibold text-[#0B1E47] hover:bg-stone-100/80'
                }`}
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>Accueil</span>
              </Link>
              <Link
                href="/#poles"
                onClick={closeMenu}
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#0B1E47] hover:bg-stone-100/80 transition-colors"
              >
                <Layers className="w-4 h-4 shrink-0" />
                <span>Nos pôles</span>
              </Link>
              <Link
                href="/#poles"
                onClick={closeMenu}
                className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#0B1E47] hover:bg-stone-100/80 transition-colors"
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>Nos enseignants</span>
              </Link>
              <Link
                href="/a-propos"
                onClick={closeMenu}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm transition-colors ${
                  isAbout
                    ? 'bg-[#FEF0C3] text-[#0B1E47] font-bold'
                    : 'font-semibold text-[#0B1E47] hover:bg-stone-100/80'
                }`}
              >
                <Info className="w-4 h-4 shrink-0" />
                <span>À propos</span>
              </Link>
            </div>

            <div className="pt-2 border-t border-stone-100">
              <Link
                href="/connexion?next=/accueil"
                onClick={closeMenu}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B2358] hover:bg-[#081A42] text-white text-sm font-bold shadow-xs transition-colors"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>Se connecter</span>
              </Link>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
