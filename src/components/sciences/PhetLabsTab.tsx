'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Atom,
  Zap,
  HeartPulse,
  Maximize2,
  ExternalLink,
  ArrowLeft,
  CheckCircle2,
  Search,
} from 'lucide-react';
import {
  PHET_SIMULATIONS,
  getPhetSimUrl,
  type PhetSimulation,
} from '@/lib/sciences/phet-catalog';

export interface PhetLabsTabProps {
  lockedDiscipline?: 'physique' | 'chimie' | 'svt';
}

export function PhetLabsTab({ lockedDiscipline }: PhetLabsTabProps = {}) {
  const [disciplineFilter, setDisciplineFilter] = useState<'all' | 'physique' | 'chimie' | 'svt'>(
    lockedDiscipline ?? 'all'
  );
  const [search, setSearch] = useState('');
  const [activeSim, setActiveSim] = useState<PhetSimulation | null>(null);
  const iframeContainerRef = useRef<HTMLDivElement | null>(null);

  const effectiveDiscipline = lockedDiscipline ?? disciplineFilter;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PHET_SIMULATIONS.filter((sim) => {
      if (effectiveDiscipline !== 'all' && sim.discipline !== effectiveDiscipline) return false;
      if (!q) return true;
      return (
        sim.title.toLowerCase().includes(q) ||
        sim.chapitre.toLowerCase().includes(q) ||
        sim.description.toLowerCase().includes(q)
      );
    });
  }, [effectiveDiscipline, search]);

  const handleFullscreen = () => {
    const el = iframeContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  };

  if (activeSim) {
    const simUrl = getPhetSimUrl(activeSim.slug);
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveSim(null)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour au catalogue TP
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleFullscreen}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-bold cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Plein écran
            </button>
            <a
              href={simUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF8F4] hover:bg-[#ECE5D8] border border-stone-200 text-xs font-bold text-stone-700"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Nouvel onglet
            </a>
          </div>
        </div>

        {/* Lecteur PhET HTML5 */}
        <div
          ref={iframeContainerRef}
          className="rounded-3xl overflow-hidden border border-stone-200 bg-black shadow-sm aspect-[16/10] w-full min-h-[420px]"
        >
          <iframe
            src={simUrl}
            title={activeSim.title}
            className="w-full h-full border-0"
            allowFullScreen
            loading="lazy"
          />
        </div>

        {/* Fiche d'expérimentation guidée */}
        <div className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-[#0F3833]">{activeSim.title}</h3>
              <p className="text-xs text-stone-500">
                {activeSim.chapitre} · {activeSim.niveau}
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold ${
                activeSim.discipline === 'physique'
                  ? 'bg-[#FEF3E2] text-[#B86B1D]'
                  : activeSim.discipline === 'svt'
                  ? 'bg-[#F0EDFA] text-[#6644B8]'
                  : 'bg-[#EBF4EE] text-[#236B48]'
              }`}
            >
              {activeSim.discipline === 'physique'
                ? 'Physique'
                : activeSim.discipline === 'svt'
                ? 'SVT'
                : 'Chimie'}
            </span>
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
              Manipulations conseillées pour réviser :
            </p>
            <ul className="space-y-1.5">
              {activeSim.guidedSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-stone-700">
                  <CheckCircle2 className="w-4 h-4 text-[#236B48] shrink-0 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
            Simulation interactive fournie par PhET Interactive Simulations, University of Colorado
            Boulder (licence CC-BY 4.0).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!lockedDiscipline ? (
          <div className="flex items-center flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDisciplineFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                disciplineFilter === 'all'
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              Tous ({PHET_SIMULATIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setDisciplineFilter('physique')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                disciplineFilter === 'physique'
                  ? 'bg-[#B86B1D] text-white'
                  : 'bg-[#FEF3E2] text-[#B86B1D] hover:opacity-90'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Physique (6)
            </button>
            <button
              type="button"
              onClick={() => setDisciplineFilter('chimie')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                disciplineFilter === 'chimie'
                  ? 'bg-[#236B48] text-white'
                  : 'bg-[#EBF4EE] text-[#236B48] hover:opacity-90'
              }`}
            >
              <Atom className="w-3.5 h-3.5" />
              Chimie (4)
            </button>
            <button
              type="button"
              onClick={() => setDisciplineFilter('svt')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                disciplineFilter === 'svt'
                  ? 'bg-[#6644B8] text-white'
                  : 'bg-[#F0EDFA] text-[#6644B8] hover:opacity-90'
              }`}
            >
              <HeartPulse className="w-3.5 h-3.5" />
              SVT (2)
            </button>
          </div>
        ) : (
          <p className="text-xs font-bold text-stone-600">
            {filtered.length} simulation{filtered.length > 1 ? 's' : ''} interactive
            {filtered.length > 1 ? 's' : ''} disponible{filtered.length > 1 ? 's' : ''}
          </p>
        )}

        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un TP (circuit, pH, optique...)"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0F3833]"
          />
        </div>
      </div>

      {/* Grille des TP */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((sim) => {
          const isPhys = sim.discipline === 'physique';
          const isSvt = sim.discipline === 'svt';
          return (
            <div
              key={sim.slug}
              className="rounded-3xl bg-white border border-stone-200/80 p-4 sm:p-5 flex flex-col justify-between gap-3.5 shadow-xs hover:border-[#0F3833]/40 transition-all"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl text-[11px] font-bold ${
                      isPhys
                        ? 'bg-[#FEF3E2] text-[#B86B1D]'
                        : isSvt
                        ? 'bg-[#F0EDFA] text-[#6644B8]'
                        : 'bg-[#EBF4EE] text-[#236B48]'
                    }`}
                  >
                    {isPhys ? (
                      <Zap className="w-3 h-3" />
                    ) : isSvt ? (
                      <HeartPulse className="w-3 h-3" />
                    ) : (
                      <Atom className="w-3 h-3" />
                    )}
                    {isPhys ? 'Physique' : isSvt ? 'SVT' : 'Chimie'}
                  </span>
                  <span className="text-[11px] font-medium text-stone-400">{sim.niveau}</span>
                </div>

                <h3 className="text-sm sm:text-base font-extrabold text-stone-900 leading-snug">
                  {sim.title}
                </h3>
                <p className="text-[11px] font-semibold text-[#0F3833]">{sim.chapitre}</p>
                <p className="text-xs text-stone-600 leading-relaxed">{sim.description}</p>
              </div>

              <button
                type="button"
                onClick={() => setActiveSim(sim)}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#0F3833] hover:bg-[#184540] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Lancer le TP virtuel
              </button>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-stone-400 text-center pt-1">
        Simulations HTML5 en français — PhET Interactive Simulations, University of Colorado
        Boulder (CC-BY 4.0).
      </p>
    </div>
  );
}

export default PhetLabsTab;
