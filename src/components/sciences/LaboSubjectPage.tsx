'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  LineChart,
  Zap,
  Scale,
  HeartPulse,
  Loader2,
  Atom,
} from 'lucide-react';

export type LaboSubjectSlug = 'maths' | 'physique' | 'chimie' | 'svt';

export interface LaboSubjectPageProps {
  subject: LaboSubjectSlug;
  basePath?: '/labo' | '/enseignant/labo';
}

const LabLoader = () => (
  <div className="rounded-3xl bg-white border border-stone-200/80 p-10 flex items-center justify-center gap-2 text-sm text-stone-500">
    <Loader2 className="w-4 h-4 animate-spin text-[#E75A24]" />
    <span>Chargement du laboratoire...</span>
  </div>
);

const FunctionPlotterTab = dynamic(() => import('./FunctionPlotterTab'), {
  ssr: false,
  loading: LabLoader,
});

const ChemicalBalancerTab = dynamic(() => import('./ChemicalBalancerTab'), {
  ssr: false,
  loading: LabLoader,
});

const SvtSystemsTab = dynamic(() => import('./SvtSystemsTab'), {
  ssr: false,
  loading: LabLoader,
});

const PhetLabsTab = dynamic(() => import('./PhetLabsTab'), {
  ssr: false,
  loading: LabLoader,
});

const SUBJECT_META: Record<
  LaboSubjectSlug,
  {
    title: string;
    subtitle: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeBg: string;
    badgeText: string;
  }
> = {
  maths: {
    title: 'Labo Mathématiques',
    subtitle: 'Traceur de fonctions, tangentes, intégrales, zéros et tableau de valeurs',
    shortLabel: 'Maths',
    icon: LineChart,
    badgeBg: '#E6F0FA',
    badgeText: '#1D63B8',
  },
  physique: {
    title: 'Labo Physique',
    subtitle: 'Travaux pratiques virtuels : Électricité (CC/CA), Mécanique, Optique & Ondes',
    shortLabel: 'Physique',
    icon: Zap,
    badgeBg: '#FEF3E2',
    badgeText: '#B86B1D',
  },
  chimie: {
    title: 'Labo Chimie',
    subtitle: 'Équilibreur d’équations, tableau d’avancement Bac S et TP virtuels de chimie',
    shortLabel: 'Chimie',
    icon: Scale,
    badgeBg: '#EBF4EE',
    badgeText: '#236B48',
  },
  svt: {
    title: 'Labo SVT',
    subtitle: 'Planches anatomiques interactives (4 systèmes du corps humain) et TP virtuels SVT',
    shortLabel: 'SVT',
    icon: HeartPulse,
    badgeBg: '#F0EDFA',
    badgeText: '#6644B8',
  },
};

const NAV_ORDER: LaboSubjectSlug[] = ['maths', 'physique', 'chimie', 'svt'];

export function LaboSubjectPage({ subject, basePath = '/labo' }: LaboSubjectPageProps) {
  const meta = SUBJECT_META[subject];
  const Icon = meta.icon;

  // Sub-tabs for subjects combining custom tools + PhET simulations
  const [chimieSubTab, setChimieSubTab] = useState<'outils' | 'phet'>('outils');
  const [svtSubTab, setSvtSubTab] = useState<'corps' | 'phet'>('corps');

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Barre supérieure : retour + switch rapide entre matières */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href={basePath}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-stone-200/80 text-xs font-bold text-stone-700 hover:bg-stone-50 hover:text-[#0F3833] transition-colors self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Tous les labos
        </Link>

        <nav
          aria-label="Changer de laboratoire"
          className="flex items-center flex-wrap gap-1.5"
        >
          {NAV_ORDER.map((slug) => {
            const item = SUBJECT_META[slug];
            const NavIcon = item.icon;
            const isActive = slug === subject;
            return (
              <Link
                key={slug}
                href={`${basePath}/${slug}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  isActive
                    ? 'bg-[#0F3833] text-white border-[#0F3833]'
                    : 'bg-white text-stone-700 border-stone-200/80 hover:border-[#0F3833]/40'
                }`}
              >
                <NavIcon className="w-3.5 h-3.5" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* En-tête de la matière */}
      <div className="rounded-3xl bg-[#0F3833] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3.5">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: meta.badgeBg, color: meta.badgeText }}
          >
            <Icon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">{meta.title}</h1>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-0.5">{meta.subtitle}</p>
          </div>
        </div>

        {/* Sous-onglets pour Chimie */}
        {subject === 'chimie' && (
          <div className="inline-flex rounded-xl bg-white/10 p-1 text-xs font-bold self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChimieSubTab('outils')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                chimieSubTab === 'outils'
                  ? 'bg-[#E75A24] text-white'
                  : 'text-emerald-100/85 hover:text-white'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              Équilibreur &amp; Avancement
            </button>
            <button
              type="button"
              onClick={() => setChimieSubTab('phet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                chimieSubTab === 'phet'
                  ? 'bg-[#E75A24] text-white'
                  : 'text-emerald-100/85 hover:text-white'
              }`}
            >
              <Atom className="w-3.5 h-3.5" />
              TP Virtuels (4)
            </button>
          </div>
        )}

        {/* Sous-onglets pour SVT */}
        {subject === 'svt' && (
          <div className="inline-flex rounded-xl bg-white/10 p-1 text-xs font-bold self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setSvtSubTab('corps')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                svtSubTab === 'corps'
                  ? 'bg-[#E75A24] text-white'
                  : 'text-emerald-100/85 hover:text-white'
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5" />
              Planches &amp; Simulateurs
            </button>
            <button
              type="button"
              onClick={() => setSvtSubTab('phet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                svtSubTab === 'phet'
                  ? 'bg-[#E75A24] text-white'
                  : 'text-emerald-100/85 hover:text-white'
              }`}
            >
              <Atom className="w-3.5 h-3.5" />
              TP Virtuels (2)
            </button>
          </div>
        )}
      </div>

      {/* Contenu du laboratoire */}
      <div>
        {subject === 'maths' && <FunctionPlotterTab />}
        {subject === 'physique' && <PhetLabsTab lockedDiscipline="physique" />}
        {subject === 'chimie' &&
          (chimieSubTab === 'outils' ? (
            <ChemicalBalancerTab />
          ) : (
            <PhetLabsTab lockedDiscipline="chimie" />
          ))}
        {subject === 'svt' &&
          (svtSubTab === 'corps' ? (
            <SvtSystemsTab />
          ) : (
            <PhetLabsTab lockedDiscipline="svt" />
          ))}
      </div>
    </div>
  );
}

export default LaboSubjectPage;
