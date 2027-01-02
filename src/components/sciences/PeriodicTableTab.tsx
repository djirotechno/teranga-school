'use client';

import React, { useMemo, useState } from 'react';
import { FlaskConical, Search, Copy, Check } from 'lucide-react';
import {
  ELEMENTS,
  ELEMENT_CATEGORIES,
  type ChemicalElement,
  type ElementCategory,
} from '@/lib/sciences/elements-data';
import { calculateMolarMass } from '@/lib/sciences/molar-mass';

const SAMPLE_FORMULAS = ['H2SO4', 'Ca(OH)2', 'C6H12O6', 'CuSO4·5H2O'];

export function PeriodicTableTab() {
  const [formula, setFormula] = useState('H2SO4');
  const [copiedMass, setCopiedMass] = useState(false);

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ElementCategory | 'all'>('all');
  const [selected, setSelected] = useState<ChemicalElement>(ELEMENTS[5]); // Carbone par défaut

  const molarResult = useMemo(() => {
    if (!formula.trim()) return null;
    return calculateMolarMass(formula);
  }, [formula]);

  const filteredElements = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ELEMENTS.filter((el) => {
      if (categoryFilter !== 'all' && el.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        el.name.toLowerCase().includes(q) ||
        el.symbol.toLowerCase().includes(q) ||
        String(el.z) === q
      );
    });
  }, [query, categoryFilter]);

  const handleCopyMass = async () => {
    if (!molarResult || !molarResult.ok) return;
    try {
      await navigator.clipboard.writeText(String(molarResult.molarMass).replace('.', ','));
      setCopiedMass(true);
      setTimeout(() => setCopiedMass(false), 1600);
    } catch {
      // Ignore clipboard errors
    }
  };

  const selectedCatStyle = ELEMENT_CATEGORIES[selected.category];

  return (
    <div className="space-y-4">
      {/* Calculateur de masse molaire */}
      <div className="rounded-2xl bg-white border border-stone-200/80 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#0F3833] inline-flex items-center gap-1.5">
            <FlaskConical className="w-3.5 h-3.5 text-[#E75A24]" />
            Calculateur de masse molaire
          </h4>
        </div>

        <input
          type="text"
          value={formula}
          onChange={(e) => setFormula(e.target.value)}
          placeholder="Ex. H2SO4, Ca(OH)2, CuSO4·5H2O"
          aria-label="Formule chimique"
          className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-stone-200 text-sm font-mono font-bold text-stone-900 focus:outline-none focus:border-[#0F3833]"
        />

        <div className="flex flex-wrap gap-1">
          {SAMPLE_FORMULAS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setFormula(sample)}
              className="px-2 py-0.5 rounded-lg bg-[#ECE5D8] hover:bg-stone-200 text-[11px] font-mono text-stone-700 cursor-pointer"
            >
              {sample}
            </button>
          ))}
        </div>

        {molarResult && molarResult.ok ? (
          <div className="rounded-xl bg-[#EBF4EE] border border-[#C6E2CF] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] text-[#236B48] font-semibold">
                  M({molarResult.formula})
                </span>
                <p className="text-lg font-extrabold font-mono text-[#0F3833]">
                  {molarResult.molarMass.toFixed(2).replace('.', ',')} g·mol⁻¹
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyMass}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white text-xs font-semibold text-[#0F3833] border border-[#C6E2CF] hover:bg-stone-50 cursor-pointer"
              >
                {copiedMass ? <Check className="w-3.5 h-3.5 text-[#236B48]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedMass ? 'Copié' : 'Copier'}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {molarResult.breakdown.map((b) => (
                <span
                  key={b.symbol}
                  className="text-[11px] px-2 py-0.5 rounded-lg bg-white/80 text-stone-700 font-mono"
                >
                  {b.count}×{b.symbol} ({b.subtotal.toFixed(2).replace('.', ',')})
                </span>
              ))}
            </div>
          </div>
        ) : molarResult && !molarResult.ok ? (
          <p className="text-xs text-[#C85A2B] font-medium px-1">{molarResult.error}</p>
        ) : null}
      </div>

      {/* Fiche de l'élément sélectionné */}
      <div
        className="rounded-2xl p-3.5 border space-y-2"
        style={{
          backgroundColor: selectedCatStyle.bg,
          borderColor: selectedCatStyle.border,
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-14 h-14 rounded-2xl bg-white/90 border flex flex-col items-center justify-center shrink-0"
              style={{ borderColor: selectedCatStyle.border }}
            >
              <span className="text-[10px] font-bold text-stone-500 leading-none">
                Z = {selected.z}
              </span>
              <span
                className="text-xl font-extrabold leading-tight"
                style={{ color: selectedCatStyle.text }}
              >
                {selected.symbol}
              </span>
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-stone-900">{selected.name}</h4>
              <span
                className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-lg bg-white/70 mt-0.5"
                style={{ color: selectedCatStyle.text }}
              >
                {selectedCatStyle.label}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-semibold text-stone-500 uppercase">Masse molaire</span>
            <p className="text-sm font-extrabold font-mono text-stone-900">
              {String(selected.atomicMass).replace('.', ',')} g/mol
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
          <div className="rounded-xl bg-white/75 px-2.5 py-1.5">
            <span className="text-stone-500 block">Configuration</span>
            <span className="font-mono font-bold text-stone-800">{selected.electronConfig}</span>
          </div>
          <div className="rounded-xl bg-white/75 px-2.5 py-1.5">
            <span className="text-stone-500 block">Période / Grp</span>
            <span className="font-bold text-stone-800">
              P{selected.period} · G{selected.group}
            </span>
          </div>
          <div className="rounded-xl bg-white/75 px-2.5 py-1.5">
            <span className="text-stone-500 block">Électronég.</span>
            <span className="font-bold text-stone-800">
              {selected.electronegativity !== null
                ? String(selected.electronegativity).replace('.', ',')
                : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Recherche + Filtre famille */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom, symbole ou Z (ex. Fer, Fe, 26)"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0F3833]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as ElementCategory | 'all')}
          aria-label="Filtrer par famille"
          className="px-2.5 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-700 focus:outline-none focus:border-[#0F3833]"
        >
          <option value="all">Toutes les familles (118)</option>
          {(Object.keys(ELEMENT_CATEGORIES) as ElementCategory[]).map((cat) => (
            <option key={cat} value={cat}>
              {ELEMENT_CATEGORIES[cat].label}
            </option>
          ))}
        </select>
      </div>

      {/* Grille des éléments */}
      <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5 max-h-64 overflow-y-auto pr-0.5">
        {filteredElements.map((el) => {
          const style = ELEMENT_CATEGORIES[el.category];
          const isSelected = el.z === selected.z;
          return (
            <button
              key={el.z}
              type="button"
              onClick={() => setSelected(el)}
              title={`${el.z} — ${el.name} (${el.atomicMass} g/mol)`}
              className={`flex flex-col items-center justify-center p-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                isSelected ? 'ring-2 ring-[#E75A24] scale-[1.03]' : 'hover:opacity-90'
              }`}
              style={{
                backgroundColor: style.bg,
                borderColor: style.border,
              }}
            >
              <span className="text-[9px] font-bold text-stone-500 leading-none">{el.z}</span>
              <span className="text-sm font-extrabold leading-tight" style={{ color: style.text }}>
                {el.symbol}
              </span>
              <span className="text-[9px] text-stone-600 truncate w-full">{el.name}</span>
            </button>
          );
        })}
        {filteredElements.length === 0 && (
          <p className="col-span-full text-center text-xs text-stone-400 py-4">
            Aucun élément trouvé pour « {query} ».
          </p>
        )}
      </div>
    </div>
  );
}

export default PeriodicTableTab;
