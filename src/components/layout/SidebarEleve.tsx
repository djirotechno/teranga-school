'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Layers,
  BookOpen,
  Moon,
  MessageCircle,
  BarChart2,
  FlaskConical,
  MessageSquareHeart,
  X
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import Logo from '../ui/Logo';
import FeedbackModal from '@/components/metier/FeedbackModal';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { getUserPole } from '@/types/user';

interface SidebarEleveProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function SidebarEleve({ isOpen = false, onClose }: SidebarEleveProps) {
  const pathname = usePathname();
  const { profile, initials } = useCurrentProfile();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const isReligionPole =
    profile?.pole === 'religion' || getUserPole(profile?.preferences) === 'religion';

  const navItems = isReligionPole
    ? [
        {
          label: 'Accueil Religion',
          href: '/religion',
          icon: Moon,
          exact: true,
        },
        {
          label: 'Bibliothèque',
          href: '/religion/bibliotheque',
          icon: BookOpen,
        },
        {
          label: 'Messages',
          href: '/messages',
          icon: MessageCircle,
        },
      ]
    : [
        {
          label: 'Accueil',
          href: '/accueil',
          icon: Home,
          exact: true,
        },
        {
          label: 'Cours',
          href: '/matieres',
          icon: Layers,
        },
        {
          label: 'Bibliothèque',
          href: '/bibliotheque',
          icon: BookOpen,
        },
        {
          label: 'Messages',
          href: '/messages',
          icon: MessageCircle,
        },
        {
          label: 'Exercices et suivi',
          href: '/mon-suivi',
          icon: BarChart2,
        },
        {
          label: 'Labo Sciences',
          href: '/labo',
          icon: FlaskConical,
        },
      ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed lg:sticky top-0 h-[100dvh] z-50 flex flex-col justify-between w-64 max-w-[82vw] bg-[#0F3833] text-white p-5 transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } shrink-0 select-none overflow-y-auto`}
      >
        <div className="flex flex-col gap-8">
          {/* Top Logo & Brand */}
          <div className="flex items-center justify-between">
            <Logo
              size="md"
              textVariant="light"
              subtitle={isReligionPole ? 'Espace Religion' : 'Espace Élève'}
              href={isReligionPole ? '/religion' : '/accueil'}
              priority
            />

            {/* Mobile close button */}
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 text-white/70 hover:text-white rounded-lg hover:bg-white/10"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.exact
                  ? pathname === item.href || pathname === '/'
                  : pathname?.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-medium transition-all duration-150 ${isActive
                    ? 'bg-[#E75A24] text-white shadow-md'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                >
                  <div className="flex items-center gap-3.5">
                    <Icon className="w-5 h-5 shrink-0" strokeWidth={2} />
                    <span>{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card at Bottom */}
        <div className="pt-4 border-t border-white/10 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onClose?.();
              setFeedbackOpen(true);
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white/90 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <MessageSquareHeart className="w-4 h-4 text-[#FDB813] shrink-0" />
            <span>Donner mon avis</span>
          </button>

          <Link
            href="/compte"
            onClick={onClose}
            className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#14443F] hover:bg-[#184F49] transition-colors cursor-pointer group"
            title="Accéder à mon profil"
          >
            <Avatar initials={initials} size="md" variant="green" />
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-semibold text-white truncate group-hover:text-[#E75A24] transition-colors">
                {profile?.full_name ?? 'Mon espace'}
              </span>
              <span className="text-xs text-[#9DCAC2] font-medium">
                {profile?.niveau ? `Élève · ${profile.niveau}${profile.serie ? ` ${profile.serie}` : ''}` : 'Élève · Profil & Paramètres'}
              </span>
            </div>
          </Link>
        </div>
      </aside>

      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
      />
    </>
  );
}

export default SidebarEleve;

