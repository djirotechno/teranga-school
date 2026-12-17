'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import SidebarEnseignant from '@/components/layout/SidebarEnseignant';
import TopBar from '@/components/layout/TopBar';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';

export default function EnseignantLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { profile } = useCurrentProfile();
  const isAdmin = profile?.role === 'admin';

  return (
    <div className="min-h-screen w-full flex bg-[#F8F5EE] text-stone-900">
      <SidebarEnseignant
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {isAdmin && (
          <div className="bg-[#0F3833] text-white px-4 py-2 flex items-center justify-between gap-3 text-xs border-b border-white/10">
            <div className="flex items-center gap-2 font-medium text-emerald-100">
              <ShieldCheck className="w-4 h-4 text-[#E75A24] shrink-0" />
              <span>Mode aperçu Administrateur — Vue Espace Enseignant</span>
            </div>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour Admin</span>
            </Link>
          </div>
        )}
        <TopBar
          onToggleSidebar={() => setIsSidebarOpen(true)}
          userName="M. Diop"
          userInitials="MD"
          userRole="Enseignant · Français"
          userEmail="m.diop@terangaschool.sn"
          compact={true}
        />
        <main className="flex-1 p-4 sm:p-6 md:p-8 lg:p-10 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
