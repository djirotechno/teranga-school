'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { FlaskConical } from 'lucide-react';

const ScienceToolboxDrawer = dynamic(() => import('./ScienceToolboxDrawer'), {
  ssr: false,
});

/**
 * TopBar trigger button that lazily loads ScienceToolboxDrawer (mathjs + 118 elements)
 * only on first user click.
 */
export function ScienceToolboxButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Ouvrir la Boîte à outils Sciences (Calculatrice, Constantes, Tableau périodique)"
        aria-label="Ouvrir la Boîte à outils Sciences"
        className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-[#EBF4EE] hover:bg-[#DCECE1] text-[#0F3833] border border-[#C6E2CF] text-xs font-bold transition-colors cursor-pointer"
      >
        <FlaskConical className="w-4 h-4 text-[#E75A24] shrink-0" />
        <span className="hidden sm:inline">Outils Sciences</span>
      </button>

      {open && <ScienceToolboxDrawer isOpen={open} onClose={() => setOpen(false)} />}
    </>
  );
}

export default ScienceToolboxButton;
