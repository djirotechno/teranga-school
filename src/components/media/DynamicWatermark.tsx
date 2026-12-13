'use client';

import React, { useEffect, useState } from 'react';
import { useCurrentProfile } from '@/hooks/useCurrentProfile';

interface DynamicWatermarkProps {
  /** 'dark' sur fond vidéo sombre, 'light' sur fond document clair */
  theme?: 'dark' | 'light';
  /** Intervalle de déplacement en ms (défaut : 12s) */
  intervalMs?: number;
}

const POSITIONS = [
  'top-[12%] left-[8%]',
  'top-[16%] right-[8%]',
  'top-[44%] left-[18%]',
  'top-[48%] right-[14%]',
  'bottom-[20%] left-[10%]',
  'bottom-[22%] right-[10%]',
];

export function DynamicWatermark({
  theme = 'dark',
  intervalMs = 12000,
}: DynamicWatermarkProps) {
  const { profile } = useCurrentProfile();
  const [posIndex, setPosIndex] = useState(0);

  useEffect(() => {
    setPosIndex(Math.floor(Math.random() * POSITIONS.length));
    const timer = setInterval(() => {
      setPosIndex((prev) => (prev + 1 + Math.floor(Math.random() * 2)) % POSITIONS.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  if (!profile) return null;

  const shortId = profile.id.slice(-6).toUpperCase();
  const contact = profile.phone || profile.email || '';
  const label = [profile.full_name, contact, `#${shortId}`]
    .filter(Boolean)
    .join(' · ');

  const colorClasses =
    theme === 'dark'
      ? 'text-white/35 bg-black/20 border-white/10'
      : 'text-stone-700/35 bg-white/40 border-stone-300/30';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-20 overflow-hidden"
    >
      <div
        className={`absolute transition-all duration-700 ease-in-out px-2.5 py-1 rounded-lg border backdrop-blur-[1px] text-[10px] sm:text-xs font-mono font-semibold tracking-wide whitespace-nowrap -rotate-3 ${POSITIONS[posIndex]} ${colorClasses}`}
      >
        Téranga S&apos;cool · {label}
      </div>
    </div>
  );
}

export default DynamicWatermark;
