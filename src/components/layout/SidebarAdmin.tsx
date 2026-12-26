'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Home,
  User,
  CreditCard,
  BookOpen,
  ShieldCheck,
  Ticket,
  Star,
  X,
} from 'lucide-react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { hasAdminPermission, isSuperAdmin } from '@/lib/admin-permissions';
import type { AdminModule } from '@/types/user';

interface SidebarAdminProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function SidebarAdmin({ isOpen = false, onClose }: SidebarAdminProps) {
  const pathname = usePathname();
  const { profile, initials } = useCurrentProfile();
  const superAdmin = isSuperAdmin(profile?.role, profile?.admin_permissions);

  const allNavItems: {
    label: string;
    href: string;
    icon: typeof Home;
    exact?: boolean;
    module?: AdminModule;
  }[] = [
    {
      label: 'Tableau de bord',
      href: '/admin',
      icon: Home,
      exact: true,
    },
    {
      label: 'Utilisateurs',
      href: '/admin/utilisateurs',
      icon: User,
      module: 'utilisateurs',
    },
    {
      label: 'Abonnements',
      href: '/admin/abonnements',
      icon: CreditCard,
      module: 'abonnements',
    },
    {
      label: 'Parrainage',
      href: '/admin/parrainage',
      icon: Ticket,
      module: 'abonnements',
    },
    {
      label: 'Contenus',
      href: '/admin/contenus',
      icon: BookOpen,
      module: 'contenus',
    },
    {
      label: 'Modération',
      href: '/admin/moderation',
      icon: ShieldCheck,
      module: 'moderation',
    },
    {
      label: 'Avis élèves',
      href: '/admin/avis',
      icon: Star,
      module: 'moderation',
    },
  ];

  const navItems = allNavItems.filter(
    (item) =>
      !item.module ||
      !profile ||
      hasAdminPermission(profile.role, profile.admin_permissions, item.module, 'read')
  );

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      <aside
        className={`fixed lg:sticky top-0 h-[100dvh] z-50 flex flex-col justify-between w-64 max-w-[82vw] bg-[#0F3833] text-white p-5 transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } shrink-0 select-none overflow-y-auto`}
      >
        <div className="flex flex-col gap-8">
          {/* Brand Logo */}
          <div className="flex items-center justify-between">
            <Link
              href="/admin"
              className="flex items-center gap-3 group transition-transform"
            >
              <div className="relative w-11 h-11 bg-white flex items-center justify-center rounded-xl shadow-xs overflow-hidden p-0.5 border border-stone-200/50 group-hover:scale-105 transition-transform shrink-0">
                <Image
                  src="/images/logo-teranga.jpeg"
                  alt="Téranga S'cool"
                  width={44}
                  height={44}
                  className="w-full h-full object-contain"
                  priority
                />
              </div>
              <div className="flex flex-col leading-tight select-none">
                <span className="font-extrabold text-white text-lg tracking-tight">
                  Téranga
                </span>
                <span className="font-extrabold text-white text-lg tracking-tight">
                  S&apos;cool
                </span>
              </div>
            </Link>

            {/* Mobile close button */}
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 text-white/70 hover:text-white rounded-lg hover:bg-white/10"
              aria-label="Fermer le menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation links */}
          <nav className="flex flex-col gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname?.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`flex items-center gap-3.5 px-3.5 py-3 rounded-2xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-[#E75A24] text-white shadow-xs font-semibold'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={isActive ? 2.2 : 1.8}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card at Bottom */}
        <div className="pt-4">
          <Link
            href="/admin/compte"
            onClick={onClose}
            className={`flex items-center gap-3 p-3 rounded-2xl transition-colors ${
              pathname === '/admin/compte'
                ? 'bg-[#E75A24] text-white'
                : 'bg-[#133F39] hover:bg-[#184B44]'
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-[#D6EADB] text-[#14443F] font-bold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-semibold text-white truncate">
                {profile?.full_name ?? 'Admin'}
              </span>
              <span
                className={`text-xs font-medium ${
                  pathname === '/admin/compte' ? 'text-white/85' : 'text-[#9DCAC2]'
                }`}
              >
                {superAdmin ? 'Super Admin · Compte' : 'Admin · Compte'}
              </span>
            </div>
          </Link>
        </div>
      </aside>
    </>
  );
}

export default SidebarAdmin;
