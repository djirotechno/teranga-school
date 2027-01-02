'use client';

import React, { useEffect, useState } from 'react';
import { Copy, Check, Delete, RotateCcw, Clock } from 'lucide-react';
import { evaluateScientificExpression, type AngleMode } from '@/lib/sciences/calculator-engine';

interface CalcHistoryItem {
  expression: string;
  result: string;
  angleMode: AngleMode;
}

const HISTORY_STORAGE_KEY = 'teranga_science_calc_history_v1';

const SCI_KEYS: Array<{ label: string; insert: string; title?: string }> = [
  { label: 'sin', insert: 'sin(' },
  { label: 'cos', insert: 'cos(' },
  { label: 'tan', insert: 'tan(' },
  { label: 'ln', insert: 'ln(' },
  { label: 'log', insert: 'log10(' },
  { label: 'eˣ', insert: 'exp(' },
  { label: '√', insert: 'sqrt(' },
  { label: 'x²', insert: '^2' },
  { label: 'xʸ', insert: '^' },
  { label: 'π', insert: 'pi' },
  { label: 'e', insert: 'e' },
  { label: 'i', insert: 'i', title: 'Unité imaginaire (complexes)' },
  { label: '(', insert: '(' },
  { label: ')', insert: ')' },
  { label: 'n!', insert: '!' },
];

const NUM_KEYS: Array<{ label: string; insert?: string; action?: 'clear' | 'backspace' | 'eval'; variant?: 'num' | 'op' | 'accent' | 'danger' }> = [
  { label: '7', insert: '7', variant: 'num' },
  { label: '8', insert: '8', variant: 'num' },
  { label: '9', insert: '9', variant: 'num' },
  { label: '÷', insert: '÷', variant: 'op' },
  { label: '4', insert: '4', variant: 'num' },
  { label: '5', insert: '5', variant: 'num' },
  { label: '6', insert: '6', variant: 'num' },
  { label: '×', insert: '×', variant: 'op' },
  { label: '1', insert: '1', variant: 'num' },
  { label: '2', insert: '2', variant: 'num' },
  { label: '3', insert: '3', variant: 'num' },
  { label: '−', insert: '-', variant: 'op' },
  { label: '0', insert: '0', variant: 'num' },
  { label: ',', insert: ',', variant: 'num' },
  { label: '×10ˣ', insert: '*10^', variant: 'op' },
  { label: '+', insert: '+', variant: 'op' },
];

export function ScientificCalculator() {
  const [expression, setExpression] = useState('');
  const [angleMode, setAngleMode] = useState<AngleMode>('deg');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 10));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistHistory = (next: CalcHistoryItem[]) => {
    setHistory(next);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const handleEvaluate = () => {
    if (!expression.trim()) return;
    const res = evaluateScientificExpression(expression, angleMode);
    if (!res.ok) {
      setError(res.error);
      setResult(null);
      return;
    }
    setError(null);
    setResult(res.formatted);
    const nextHistory = [
      { expression: expression.trim(), result: res.formatted, angleMode },
      ...history.filter((h) => h.expression !== expression.trim()),
    ].slice(0, 10);
    persistHistory(nextHistory);
  };

  const appendToken = (token: string) => {
    setError(null);
    setExpression((prev) => prev + token);
  };

  const handleClear = () => {
    setExpression('');
    setResult(null);
    setError(null);
  };

  const handleBackspace = () => {
    setError(null);
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleCopyResult = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="space-y-2">
      {/* Écran calculatrice */}
      <div className="rounded-2xl bg-[#0F3833] text-white p-3 space-y-1.5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="inline-flex rounded-xl bg-white/10 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setAngleMode('deg')}
              className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
                angleMode === 'deg' ? 'bg-[#E75A24] text-white' : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              DEG
            </button>
            <button
              type="button"
              onClick={() => setAngleMode('rad')}
              className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
                angleMode === 'rad' ? 'bg-[#E75A24] text-white' : 'text-emerald-100/80 hover:text-white'
              }`}
            >
              RAD
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {result && (
              <button
                type="button"
                onClick={handleCopyResult}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold transition-colors cursor-pointer"
                title="Copier le résultat"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Tout effacer"
              aria-label="Tout effacer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={expression}
          onChange={(e) => {
            setError(null);
            setExpression(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleEvaluate();
            }
          }}
          placeholder="Ex. sin(30) + sqrt(16) ou (2+3i)*(1-i)"
          aria-label="Expression mathématique"
          className="w-full bg-white/10 rounded-xl px-2.5 py-1.5 text-right font-mono text-xs sm:text-sm text-white placeholder:text-emerald-100/45 focus:outline-none focus:ring-2 focus:ring-[#E75A24]/60"
        />

        <div className="min-h-[26px] flex items-center justify-end">
          {error ? (
            <span className="text-[11px] text-amber-300 font-medium">{error}</span>
          ) : result !== null ? (
            <span className="text-lg font-extrabold font-mono tracking-tight text-[#FDB813] break-all">
              = {result}
            </span>
          ) : (
            <span className="text-lg font-extrabold font-mono tracking-tight text-emerald-100/30">
              0
            </span>
          )}
        </div>
      </div>

      {/* Fonctions scientifiques */}
      <div className="grid grid-cols-5 gap-1">
        {SCI_KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            title={key.title ?? key.label}
            onClick={() => appendToken(key.insert)}
            className="h-8 rounded-lg bg-[#ECE5D8] hover:bg-[#E1D7C6] text-[#0F3833] text-xs font-bold transition-colors cursor-pointer"
          >
            {key.label}
          </button>
        ))}
      </div>

      {/* Pavé numérique + opérateurs */}
      <div className="grid grid-cols-4 gap-1.5">
        {NUM_KEYS.map((key) => (
          <button
            key={key.label}
            type="button"
            onClick={() => key.insert && appendToken(key.insert)}
            className={`h-10 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              key.variant === 'op'
                ? 'bg-[#FBECE2] hover:bg-[#F5DBC9] text-[#C85A2B]'
                : 'bg-white hover:bg-stone-100 text-stone-900 border border-stone-200/80'
            }`}
          >
            {key.label}
          </button>
        ))}
      </div>

      {/* Barre Effacer / Calculer */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={handleBackspace}
          className="h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-200/80 hover:bg-stone-300/80 text-stone-800 text-xs font-bold transition-colors cursor-pointer"
        >
          <Delete className="w-4 h-4" />
          Effacer
        </button>
        <button
          type="button"
          onClick={handleEvaluate}
          className="col-span-2 h-10 rounded-xl bg-[#E75A24] hover:bg-[#D04D1B] text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
        >
          = Calculer
        </button>
      </div>

      {/* Historique récent */}
      {history.length > 0 && (
        <div className="pt-1.5 border-t border-stone-200/80 space-y-1">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-stone-500">
              <Clock className="w-3 h-3" />
              Historique
            </span>
            <button
              type="button"
              onClick={() => persistHistory([])}
              className="text-[10px] text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              Vider
            </button>
          </div>
          <div className="space-y-1 max-h-24 overflow-y-auto pr-0.5">
            {history.map((item, idx) => (
              <button
                key={`${item.expression}-${idx}`}
                type="button"
                onClick={() => {
                  setExpression(item.expression);
                  setAngleMode(item.angleMode);
                  setResult(item.result);
                  setError(null);
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200/70 hover:border-[#0F3833]/40 text-left transition-colors cursor-pointer"
              >
                <span className="text-xs font-mono text-stone-600 truncate">{item.expression}</span>
                <span className="text-xs font-mono font-bold text-[#0F3833] shrink-0">
                  = {item.result}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default ScientificCalculator;
