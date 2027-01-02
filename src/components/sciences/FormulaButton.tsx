'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Sigma } from 'lucide-react';

const MathFormulaModal = dynamic(() => import('./MathFormulaModal'), {
  ssr: false,
});

interface FormulaButtonProps {
  onInsert: (formattedLatex: string) => void;
  label?: string;
  size?: 'xs' | 'sm';
  className?: string;
}

/**
 * Compact `fx` button that lazily loads MathFormulaModal (MathLive) only when clicked.
 */
export function FormulaButton({
  onInsert,
  label = 'Formule',
  size = 'xs',
  className = '',
}: FormulaButtonProps) {
  const [open, setOpen] = useState(false);

  const sizeClasses =
    size === 'sm'
      ? 'px-2.5 py-1.5 text-xs gap-1.5 rounded-xl'
      : 'px-2 py-1 text-[11px] gap-1 rounded-lg';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Insérer une formule mathématique ou chimique"
        className={`inline-flex items-center font-semibold bg-[#E6F0FA] text-[#1D63B8] hover:bg-[#D5E6F8] border border-[#C6DDF5] transition-colors cursor-pointer shrink-0 ${sizeClasses} ${className}`}
      >
        <Sigma className="w-3.5 h-3.5" />
        <span>{label}</span>
      </button>

      {open && (
        <MathFormulaModal
          isOpen={open}
          onClose={() => setOpen(false)}
          onInsert={onInsert}
        />
      )}
    </>
  );
}

export default FormulaButton;
