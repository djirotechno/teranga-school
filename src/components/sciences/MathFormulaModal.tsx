'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Check, Sparkles, FlaskConical, Sigma } from 'lucide-react';
import ScientificText from './ScientificText';

export interface MathFormulaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert: (formattedLatex: string) => void;
  initialLatex?: string;
}

interface QuickSnippet {
  label: string;
  preview: string;
  latex: string;
}

const MATH_SNIPPETS: QuickSnippet[] = [
  { label: 'Fraction', preview: 'a/b', latex: '\\frac{#0}{#?}' },
  { label: 'Racine', preview: '√x', latex: '\\sqrt{#0}' },
  { label: 'Puissance', preview: 'xⁿ', latex: '^{#0}' },
  { label: 'Indice', preview: 'uₙ', latex: '_{#0}' },
  { label: 'Intégrale', preview: '∫', latex: '\\int_{#0}^{#?} \\,dx' },
  { label: 'Limite', preview: 'lim', latex: '\\lim_{x \\to #0}' },
  { label: 'Vecteur', preview: 'v⃗', latex: '\\vec{#0}' },
  { label: 'Somme', preview: 'Σ', latex: '\\sum_{k=0}^{n}' },
  { label: 'Pi', preview: 'π', latex: '\\pi' },
  { label: 'Infini', preview: '∞', latex: '\\infty' },
  { label: '≤', preview: '≤', latex: '\\le' },
  { label: '≠', preview: '≠', latex: '\\neq' },
];

const CHEM_SNIPPETS: QuickSnippet[] = [
  { label: 'Formule chim.', preview: 'H₂O', latex: '\\ce{H2O}' },
  { label: 'Réaction →', preview: 'A → B', latex: '\\ce{A + B -> C + D}' },
  { label: 'Équilibre ⇌', preview: 'A ⇌ B', latex: '\\ce{AH + H2O <=> A- + H3O+}' },
  { label: 'Acide sulfurique', preview: 'H₂SO₄', latex: '\\ce{H2SO4}' },
  { label: 'Oxonium', preview: 'H₃O⁺', latex: '\\ce{H3O+}' },
  { label: 'Hydroxyde', preview: 'HO⁻', latex: '\\ce{HO-}' },
  { label: 'Flèche →', preview: '→', latex: '\\rightarrow' },
  { label: 'Équilibre', preview: '⇌', latex: '\\rightleftharpoons' },
];

interface MathfieldLike extends HTMLElement {
  value: string;
  executeCommand?: (cmd: unknown) => boolean;
  insert?: (latex: string, options?: Record<string, unknown>) => boolean;
  focus: () => void;
}

export function MathFormulaModal({
  isOpen,
  onClose,
  onInsert,
  initialLatex = '',
}: MathFormulaModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mathfieldRef = useRef<MathfieldLike | null>(null);
  const [latex, setLatex] = useState(initialLatex);
  const [displayMode, setDisplayMode] = useState<'inline' | 'block'>('inline');
  const [activeTab, setActiveTab] = useState<'maths' | 'chimie'>('maths');
  const [mfReady, setMfReady] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLatex(initialLatex);
  }, [isOpen, initialLatex]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    async function mountMathfield() {
      if (typeof window === 'undefined') return;
      try {
        const mathlive = await import('mathlive');
        if (cancelled || !containerRef.current) return;

        // Disable audio feedback sounds to avoid extra network/audio overhead on mobile
        if (mathlive.MathfieldElement) {
          mathlive.MathfieldElement.soundsDirectory = null;
        }

        containerRef.current.innerHTML = '';
        const mf = document.createElement('math-field') as MathfieldLike;
        mf.value = initialLatex;
        mf.style.width = '100%';
        mf.style.minHeight = '54px';
        mf.style.padding = '10px 14px';
        mf.style.fontSize = '1.15rem';
        mf.style.borderRadius = '14px';
        mf.style.border = '1px solid #D6CFC2';
        mf.style.backgroundColor = '#FFFFFF';
        mf.style.color = '#1F2937';
        mf.setAttribute('math-virtual-keyboard-policy', 'auto');

        const handleInput = () => {
          setLatex(mf.value || '');
        };
        mf.addEventListener('input', handleInput);

        containerRef.current.appendChild(mf);
        mathfieldRef.current = mf;
        setMfReady(true);

        setTimeout(() => {
          if (!cancelled) mf.focus();
        }, 50);
      } catch {
        setMfReady(false);
      }
    }

    mountMathfield();

    return () => {
      cancelled = true;
      mathfieldRef.current = null;
      setMfReady(false);
    };
  }, [isOpen, initialLatex]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleSnippet = (snippetLatex: string) => {
    const mf = mathfieldRef.current;
    if (mf && typeof mf.insert === 'function') {
      mf.focus();
      mf.insert(snippetLatex, { insertionMode: 'replaceSelection', selectionMode: 'placeholder' });
      setLatex(mf.value || '');
    } else {
      const clean = snippetLatex.replace(/#0|#\?/g, '');
      setLatex((prev) => `${prev}${clean}`);
    }
  };

  const handleRawChange = (val: string) => {
    setLatex(val);
    if (mathfieldRef.current && mathfieldRef.current.value !== val) {
      mathfieldRef.current.value = val;
    }
  };

  const handleConfirm = () => {
    const cleaned = latex.trim();
    if (!cleaned) return;
    const wrapped = displayMode === 'block' ? `\n$$${cleaned}$$\n` : `$${cleaned}$`;
    onInsert(wrapped);
    onClose();
  };

  const previewText = latex.trim()
    ? displayMode === 'block'
      ? `$$${latex.trim()}$$`
      : `$${latex.trim()}$`
    : '';

  const snippets = activeTab === 'maths' ? MATH_SNIPPETS : CHEM_SNIPPETS;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Insérer une formule scientifique"
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-[#FAF8F4] border border-stone-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-[#0F3833] text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center text-[#FDB813]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">Insérer une formule scientifique</h3>
              <p className="text-[11px] text-emerald-100/80">
                Cliquez sur les raccourcis ou utilisez le clavier tactile — sans connaître LaTeX
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Onglets raccourcis Maths / Chimie */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('maths')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'maths'
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-[#ECE5D8] text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Sigma className="w-3.5 h-3.5" />
              Maths &amp; Physique
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chimie')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'chimie'
                  ? 'bg-[#0F3833] text-white'
                  : 'bg-[#ECE5D8] text-stone-700 hover:bg-stone-200'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Chimie
            </button>
          </div>

          {/* Raccourcis rapides */}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            {snippets.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleSnippet(item.latex)}
                className="flex flex-col items-center justify-center min-h-[44px] px-2 py-1.5 rounded-xl bg-white border border-stone-200/80 hover:border-[#E75A24] hover:bg-[#FDF2EC] transition-colors cursor-pointer"
              >
                <span className="text-xs font-bold text-[#0F3833]">{item.preview}</span>
                <span className="text-[10px] text-stone-500 truncate max-w-full">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Zone de saisie MathLive */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-stone-700">
              Éditeur visuel {mfReady ? '' : '(chargement...)'}
            </label>
            <div ref={containerRef} className="w-full min-h-[54px]" />
          </div>

          {/* Champ LaTeX direct (synchronisé) */}
          <div className="space-y-1">
            <label htmlFor="raw-latex-input" className="text-[11px] font-medium text-stone-500">
              Code LaTeX (optionnel — synchronisé automatiquement)
            </label>
            <input
              id="raw-latex-input"
              type="text"
              value={latex}
              onChange={(e) => handleRawChange(e.target.value)}
              placeholder="Ex. \frac{x^2+1}{e^x} ou \ce{H2SO4 + 2NaOH -> Na2SO4 + 2H2O}"
              className="w-full px-3 py-2 text-xs font-mono rounded-xl bg-white border border-stone-200 text-stone-800 focus:outline-none focus:border-[#0F3833]"
            />
          </div>

          {/* Aperçu KaTeX en direct */}
          <div className="rounded-2xl bg-white border border-stone-200/80 p-3.5 min-h-[60px]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                Aperçu élève
              </span>
              <div className="flex items-center gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setDisplayMode('inline')}
                  className={`px-2 py-0.5 rounded-lg font-medium cursor-pointer ${
                    displayMode === 'inline'
                      ? 'bg-[#EBF4EE] text-[#236B48]'
                      : 'text-stone-500 hover:bg-stone-100'
                  }`}
                >
                  En ligne
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('block')}
                  className={`px-2 py-0.5 rounded-lg font-medium cursor-pointer ${
                    displayMode === 'block'
                      ? 'bg-[#EBF4EE] text-[#236B48]'
                      : 'text-stone-500 hover:bg-stone-100'
                  }`}
                >
                  Centré
                </button>
              </div>
            </div>
            {previewText ? (
              <div className="text-base text-stone-900 overflow-x-auto">
                <ScientificText text={previewText} as="div" />
              </div>
            ) : (
              <p className="text-xs text-stone-400 italic">
                Votre formule apparaîtra ici en temps réel...
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-[#F2ECE1] border-t border-stone-200/70">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!latex.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E75A24] hover:bg-[#D04D1B] text-white transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Insérer la formule
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default MathFormulaModal;
