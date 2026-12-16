'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Moon,
  BookOpen,
  HeartHandshake,
  Sparkles,
  Clock,
  ArrowRight,
  Mic,
  Library,
} from 'lucide-react';

type ReligionCategory = 'tous' | 'islam' | 'christianisme' | 'ethique';

interface ReligionModule {
  id: string;
  title: string;
  category: Exclude<ReligionCategory, 'tous'>;
  categoryLabel: string;
  description: string;
  themes: string[];
  badgeStyle: string;
  iconBg: string;
  iconColor: string;
}

const RELIGION_MODULES: ReligionModule[] = [
  {
    id: 'education-islamique',
    title: 'Éducation islamique',
    category: 'islam',
    categoryLabel: 'Islam',
    description:
      'Fondements, histoire prophétique, compréhension des textes et repères spirituels adaptés aux lycéens.',
    themes: ['Piliers & pratiques', 'Histoire & repères', 'Éthique au quotidien'],
    badgeStyle: 'bg-[#EBF4EE] text-[#236B48] border-[#D9EADB]',
    iconBg: 'bg-[#EBF4EE]',
    iconColor: 'text-[#236B48]',
  },
  {
    id: 'education-chretienne',
    title: 'Éducation chrétienne',
    category: 'christianisme',
    categoryLabel: 'Christianisme',
    description:
      'Découverte des textes bibliques, vie communautaire, sens de l’engagement et repères spirituels.',
    themes: ['Textes & paraboles', 'Histoire & foi', 'Service & fraternité'],
    badgeStyle: 'bg-[#E6F0FA] text-[#1D63B8] border-[#D0E2F7]',
    iconBg: 'bg-[#E6F0FA]',
    iconColor: 'text-[#1D63B8]',
  },
  {
    id: 'valeurs-teranga',
    title: 'Valeurs, Éthique & Vivre-ensemble',
    category: 'ethique',
    categoryLabel: 'Vivre-ensemble',
    description:
      'Dialogue interreligieux, respect mutuel, civisme et esprit de Téranga au Sénégal et en Afrique de l’Ouest.',
    themes: ['Dialogue & tolérance', 'Respect & solidarité', 'Citoyenneté'],
    badgeStyle: 'bg-[#FBECE2] text-[#C85A2B] border-[#F4DACB]',
    iconBg: 'bg-[#FBECE2]',
    iconColor: 'text-[#C85A2B]',
  },
];

const FILTERS: { id: ReligionCategory; label: string }[] = [
  { id: 'tous', label: 'Tous les parcours' },
  { id: 'islam', label: 'Islam' },
  { id: 'christianisme', label: 'Christianisme' },
  { id: 'ethique', label: 'Valeurs & Vivre-ensemble' },
];

export default function ReligionPage() {
  const [activeFilter, setActiveFilter] = useState<ReligionCategory>('tous');

  const filteredModules =
    activeFilter === 'tous'
      ? RELIGION_MODULES
      : RELIGION_MODULES.filter((m) => m.category === activeFilter);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0F3833] text-white p-6 sm:p-8 shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#9DCAC2] text-xs font-semibold">
              <Moon className="w-3.5 h-3.5" />
              <span>Espace Religion &amp; Valeurs</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Éducation religieuse &amp; vivre-ensemble
            </h1>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed">
              Un espace dédié à la compréhension des repères religieux, aux textes
              fondamentaux et aux valeurs de paix, de respect et de Téranga.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/bibliotheque"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <Library className="w-4 h-4" />
              <span>Bibliothèque</span>
            </Link>
            <Link
              href="/forum"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors"
            >
              <Mic className="w-4 h-4" />
              <span>Poser une question</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((filter) => {
          const isSelected = activeFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setActiveFilter(filter.id)}
              className={`px-4 py-2 rounded-2xl text-sm font-medium transition-all ${
                isSelected
                  ? 'bg-[#0F3833] text-white shadow-xs'
                  : 'bg-white text-stone-700 border border-stone-200/80 hover:border-stone-300 hover:bg-stone-50'
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {/* Grille des parcours */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {filteredModules.map((mod) => (
          <article
            key={mod.id}
            className="flex flex-col justify-between bg-white rounded-3xl p-6 border border-stone-200/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-md transition-shadow"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center ${mod.iconBg} ${mod.iconColor}`}
                >
                  {mod.category === 'islam' ? (
                    <Moon className="w-5 h-5" />
                  ) : mod.category === 'christianisme' ? (
                    <BookOpen className="w-5 h-5" />
                  ) : (
                    <HeartHandshake className="w-5 h-5" />
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${mod.badgeStyle}`}
                >
                  {mod.categoryLabel}
                </span>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-stone-900">{mod.title}</h2>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {mod.description}
                </p>
              </div>

              <ul className="space-y-2 pt-1">
                {mod.themes.map((theme) => (
                  <li
                    key={theme}
                    className="flex items-center gap-2 text-xs font-medium text-stone-700"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#E75A24] shrink-0" />
                    <span>{theme}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <Clock className="w-3.5 h-3.5" />
                Contenus en préparation
              </span>
              <Link
                href="/forum"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E75A24] hover:text-[#D04D1B] transition-colors"
              >
                <span>Échanger</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
