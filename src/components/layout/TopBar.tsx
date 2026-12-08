'use client';

import React from 'react';
import { Menu } from 'lucide-react';
import GlobalSearch from './GlobalSearch';
import NotificationBell from './NotificationBell';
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
}

export function TopBar({
  onToggleSidebar,
  userName = 'Chargement...',
  userInitials = 'TS',
  userRole = 'Élève',
  userEmail = '',
  compact = false,
}: TopBarProps) {
  const { profile, initials, roleLabel } = useCurrentProfile();

  const displayName = profile?.full_name ?? userName;
  const displayInitials = profile ? initials : userInitials;
  const displayRole = profile ? roleLabel : userRole;
  const displayEmail = profile?.email ?? profile?.phone ?? userEmail;

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 py-3 px-4 sm:px-6 bg-[#F8F5EE]/95 backdrop-blur-sm border-b border-[#EAE3D6]/70">
      {/* Mobile sidebar toggle button + Mobile Brand Logo */}
      <div className="flex items-center gap-2 lg:hidden shrink-0">
        <button
          onClick={onToggleSidebar}
          aria-label="Ouvrir le menu"
          className="p-2 -ml-2 text-stone-700 hover:text-stone-900 rounded-lg hover:bg-stone-200/50 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
        <Logo size="xs" textVariant="dark" href={getHomePathForRole(profile?.role)} />
      </div>

      {/* Central Global Search Bar */}
      <div className="flex-1 max-w-2xl">
        <GlobalSearch />
      </div>

      {/* Right icons: Interactive Notification Bell + User Avatar */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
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
    </header>
  );
}

export default TopBar;
