'use client';

import React, { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';
import ScienceToolboxButton from '../sciences/ScienceToolboxButton';
import PwaInstallButton from '../pwa/PwaInstallButton';
import Logo from '../ui/Logo';
import ProfileDropdown from './ProfileDropdown';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';
import { getHomePathForRole } from '@/types/user';

interface TopBarProps {
  onToggleSidebar?: () => void;
  userName?: string;
  userInitials?: string;
  userRole?: string;
  userEmail?: string;
  compact?: boolean;
  showScienceTools?: boolean;
}

export function TopBar({
  onToggleSidebar,
  userName = 'Chargement...',
  userInitials = 'TS',
  userRole = 'Élève',
  userEmail = '',
  compact = false,
  showScienceTools = true,
}: TopBarProps) {
  const { profile, initials, roleLabel } = useCurrentProfile();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const displayName = profile?.full_name ?? userName;
  const displayInitials = profile ? initials : userInitials;
  const displayRole = profile ? roleLabel : userRole;
  const displayEmail = profile?.email ?? profile?.phone ?? userEmail;

  return (
    <header className="sticky top-0 z-30 bg-[#F8F5EE]/95 backdrop-blur-sm border-b border-[#EAE3D6]/70">
      <div className="flex items-center justify-between gap-2 sm:gap-4 py-2.5 sm:py-3 px-3 sm:px-6">
        {/* Mobile sidebar toggle button + Mobile Brand Logo */}
        <div className="flex items-center gap-2 lg:hidden shrink-0 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Ouvrir le menu"
            className="p-2 -ml-1.5 text-stone-700 hover:text-stone-900 rounded-xl hover:bg-stone-200/50 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Logo
            size="xs"
            textVariant="dark"
            href={getHomePathForRole(profile?.role, profile?.pole)}
          />
        </div>

        {/* Central Global Search Bar (tablette & desktop) */}
        <div className="hidden md:block flex-1 max-w-2xl">
          <GlobalSearch />
        </div>

        {/* Right icons: Mobile Search Toggle + Notification Bell + User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-3.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((prev) => !prev)}
            aria-label={mobileSearchOpen ? 'Fermer la recherche' : 'Rechercher'}
            aria-expanded={mobileSearchOpen}
            className="md:hidden p-2 text-stone-700 hover:text-stone-900 rounded-full hover:bg-stone-200/50 transition-colors cursor-pointer"
          >
            {mobileSearchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>

          <PwaInstallButton variant="topbar" />

          {showScienceTools && <ScienceToolboxButton />}

          <NotificationBell />

          {/* Profile Dropdown */}
          <ProfileDropdown
            userName={displayName}
            userInitials={displayInitials}
            userEmail={displayEmail}
            userRole={displayRole}
            role={profile?.role}
            compact={compact}
          />
        </div>
      </div>

      {/* Mobile full-width search bar */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 animate-in fade-in slide-in-from-top-1 duration-150">
          <GlobalSearch className="max-w-none" />
        </div>
      )}
    </header>
  );
}

export default TopBar;
