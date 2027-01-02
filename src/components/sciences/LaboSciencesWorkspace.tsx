'use client';

import React from 'react';
import Link from 'next/link';
import {
  FlaskConical,
  LineChart,
  Zap,
  Scale,
  HeartPulse,
  ArrowRight,
} from 'lucide-react';

export interface LaboSciencesWorkspaceProps {
  basePath?: '/labo' | '/enseignant/labo';
}

const LABO_CARDS = [
  {
    slug: 'maths',
    title: 'Mathématiques',
    badge: 'Terminale S1, S2 & L',
    description:
      'Traceur de fonctions multi-courbes, calcul de dérivée et tangente en x₀, intégrale sur [a, b], détection des zéros et tableau de valeurs.',
    highlights: ['Multi-courbes f, g, h', 'Tangente & Intégrale', 'Tableau de valeurs'],
    icon: LineChart,
    bg: '#E6F0FA',
    text: '#1D63B8',
    border: '#BBD6F5',
  },
  {
    slug: 'physique',
    title: 'Physique',
    badge: '6 TP Virtuels (PhET FR)',
    description:
      'Expérimentez en électricité (circuits CC/CA, dipôles RC/RLC), mécanique (projectile, pendule), optique géométrique et interférences d’ondes.',
    highlights: ['Circuits CC & CA', 'Mécanique & Pendule', 'Optique & Ondes'],
    icon: Zap,
    bg: '#FEF3E2',
    text: '#B86B1D',
    border: '#F7D7A8',
  },
  {
    slug: 'chimie',
    title: 'Chimie',
    badge: 'Outils + 4 TP Virtuels',
    description:
      'Équilibreur d’équations chimiques (mode auto & entraînement), tableau d’avancement interactif (x_max, réactif limitant) et TP virtuels pH & molarité.',
    highlights: ['Équilibreur exact', 'Tableau d’avancement', 'TP pH & Molarité'],
    icon: Scale,
    bg: '#EBF4EE',
    text: '#236B48',
    border: '#B9DEC5',
  },
  {
    slug: 'svt',
    title: 'SVT · Corps humain',
    badge: '4 Planches + 2 TP Virtuels',
    description:
      'Planches anatomiques interactives (systèmes nerveux, digestif, respiratoire, reproducteur), simulateurs physiologiques, cycle hormonal et mini-quiz.',
    highlights: ['4 planches annotées', 'Simulateurs & Cycle J1-J28', 'TP Neurone & Génétique'],
    icon: HeartPulse,
    bg: '#F0EDFA',
    text: '#6644B8',
    border: '#D4CCF2',
  },
] as const;

export function LaboSciencesWorkspace({ basePath = '/labo' }: LaboSciencesWorkspaceProps) {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Bannière d'en-tête */}
      <div className="rounded-3xl bg-[#0F3833] text-white p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#FDB813] text-[11px] font-bold uppercase tracking-wider">
            <FlaskConical className="w-3.5 h-3.5" />
            Labo Sciences · Téranga S&apos;cool
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Choisissez votre laboratoire par matière
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/80 max-w-2xl">
            Chaque discipline dispose de son espace dédié d&apos;outils interactifs, de planches
            anatomiques et de travaux pratiques virtuels pour préparer le Baccalauréat et le BFEM.
          </p>
        </div>
      </div>

      {/* Grille des 4 laboratoires par matière */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {LABO_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.slug}
              href={`${basePath}/${card.slug}`}
              className="group rounded-3xl bg-white border border-stone-200/80 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs hover:shadow-md hover:border-[#0F3833]/40 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: card.bg,
                      color: card.text,
                      borderColor: card.border,
                    }}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <span
                    className="px-3 py-1 rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: card.bg, color: card.text }}
                  >
                    {card.badge}
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-extrabold text-stone-900 group-hover:text-[#0F3833] transition-colors">
                    Labo {card.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                    {card.description}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {card.highlights.map((h) => (
                    <span
                      key={h}
                      className="px-2.5 py-1 rounded-xl bg-[#FAF8F4] border border-stone-200/80 text-[11px] font-semibold text-stone-700"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-stone-100 text-xs font-extrabold text-[#0F3833] group-hover:text-[#E75A24] transition-colors">
                <span>Ouvrir le laboratoire</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default LaboSciencesWorkspace;
