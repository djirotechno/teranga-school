'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Calculator, Atom, Compass } from 'lucide-react';
import ScientificCalculator from './ScientificCalculator';
import PhysicsConstantsTab from './PhysicsConstantsTab';
import PeriodicTableTab from './PeriodicTableTab';

export interface ScienceToolboxDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type ToolboxTab = 'calculatrice' | 'constantes' | 'periodique';

export function ScienceToolboxDrawer({ isOpen, onClose }: ScienceToolboxDrawerProps) {
  const [activeTab, setActiveTab] = useState<ToolboxTab>('calculatrice');

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Boîte à outils Sciences"
    >
      <aside
        className="w-full max-w-[440px] h-full bg-[#FAF8F4] border-l border-stone-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#0F3833] text-white shrink-0">
          <div>
            <h2 className="text-sm font-extrabold tracking-tight leading-tight">
              Boîte à outils Sciences
            </h2>
            <p className="text-[11px] text-emerald-100/75 leading-tight">
              Maths · Physique · Chimie (Terminale S &amp; L)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la boîte à outils"
            className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Onglets */}
        <div className="grid grid-cols-3 gap-1.5 px-3 py-2 bg-[#F2ECE1] border-b border-stone-200/80 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('calculatrice')}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'calculatrice'
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'bg-white/80 text-stone-700 hover:bg-white'
            }`}
          >
            <Calculator className="w-3.5 h-3.5 shrink-0" />
            <span>Calculatrice</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('constantes')}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'constantes'
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'bg-white/80 text-stone-700 hover:bg-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>Constantes</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('periodique')}
            className={`h-9 inline-flex items-center justify-center gap-1.5 px-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'periodique'
                ? 'bg-[#0F3833] text-white shadow-xs'
                : 'bg-white/80 text-stone-700 hover:bg-white'
            }`}
          >
            <Atom className="w-3.5 h-3.5 shrink-0" />
            <span>Chimie</span>
          </button>
        </div>

        {/* Contenu */}
        <div className="flex-1 overflow-y-auto p-3">
          {activeTab === 'calculatrice' && <ScientificCalculator />}
          {activeTab === 'constantes' && <PhysicsConstantsTab />}
          {activeTab === 'periodique' && <PeriodicTableTab />}
        </div>
      </aside>
    </div>,
    document.body
  );
}

export default ScienceToolboxDrawer;
