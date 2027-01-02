'use client';

import React, { useMemo, useState } from 'react';
import { Copy, Check, ArrowRightLeft, Search } from 'lucide-react';
import {
  PHYSICS_CONSTANTS,
  UNIT_CATEGORIES,
  convertUnit,
  formatScienceNumber,
  type UnitCategoryId,
} from '@/lib/sciences/physics-constants';

export function PhysicsConstantsTab() {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Unit converter state
  const [catId, setCatId] = useState<UnitCategoryId>('energie');
  const currentCategory = useMemo(
    () => UNIT_CATEGORIES.find((c) => c.id === catId) ?? UNIT_CATEGORIES[0],
    [catId]
  );
  const [fromUnit, setFromUnit] = useState('eV');
  const [toUnit, setToUnit] = useState('J');
  const [inputVal, setInputVal] = useState('1');

  const handleCategoryChange = (nextCat: UnitCategoryId) => {
    setCatId(nextCat);
    const found = UNIT_CATEGORIES.find((c) => c.id === nextCat);
    if (found && found.units.length >= 2) {
      setFromUnit(found.units[0].id);
      setToUnit(found.units[1].id);
    }
  };

  const convertedOutput = useMemo(() => {
    const parsed = Number(inputVal.replace(',', '.'));
    if (!inputVal.trim() || !Number.isFinite(parsed)) return '—';
    const res = convertUnit(catId, parsed, fromUnit, toUnit);
    if (res === null) return '—';
    return formatScienceNumber(res);
  }, [catId, inputVal, fromUnit, toUnit]);

  const filteredConstants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return PHYSICS_CONSTANTS;
    return PHYSICS_CONSTANTS.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q) ||
        c.unit.toLowerCase().includes(q)
    );
  }, [search]);

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="space-y-4">
      {/* Convertisseur rapide d'unités SI */}
      <div className="rounded-2xl bg-white border border-stone-200/80 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#0F3833] inline-flex items-center gap-1.5">
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#E75A24]" />
            Convertisseur d&apos;unités SI
          </h4>
        </div>

        <div className="flex flex-wrap gap-1">
          {UNIT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryChange(cat.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                catId === cat.id
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-[#ECE5D8] text-stone-700 hover:bg-stone-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <input
              type="text"
              inputMode="decimal"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Valeur"
              aria-label="Valeur à convertir"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F4] border border-stone-200 text-sm font-mono font-bold text-stone-900 focus:outline-none focus:border-[#0F3833]"
            />
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value)}
              aria-label="Unité de départ"
              className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-700 focus:outline-none focus:border-[#0F3833]"
            >
              {currentCategory.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="w-full px-3 py-2 rounded-xl bg-[#EBF4EE] border border-[#C6E2CF] text-sm font-mono font-extrabold text-[#236B48] truncate">
              = {convertedOutput}
            </div>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value)}
              aria-label="Unité d'arrivée"
              className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-700 focus:outline-none focus:border-[#0F3833]"
            >
              {currentCategory.units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Constantes physiques du Bac S */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher une constante (ex. Planck, g, Avogadro...)"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#0F3833]"
          />
        </div>

        <div className="space-y-1.5">
          {filteredConstants.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-white border border-stone-200/80 hover:border-[#0F3833]/30 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FEF3E2] text-[#B86B1D] font-extrabold text-sm flex items-center justify-center shrink-0">
                  {c.symbol}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-stone-900 truncate">{c.name}</p>
                  <p className="text-xs font-mono text-[#0F3833] font-semibold">
                    {c.value} <span className="text-stone-500 font-normal">{c.unit}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(c.id, String(c.numericValue))}
                title="Copier la valeur numérique"
                className="p-2 rounded-xl bg-[#FAF8F4] hover:bg-[#ECE5D8] text-stone-600 transition-colors shrink-0 cursor-pointer"
              >
                {copiedId === c.id ? (
                  <Check className="w-4 h-4 text-[#236B48]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default PhysicsConstantsTab;
