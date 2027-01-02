import { describe, it, expect } from 'vitest';
import { calculateMolarMass } from '@/lib/sciences/molar-mass';

describe('calculateMolarMass', () => {
  it('computes simple formulas like H2O and H2SO4', () => {
    const water = calculateMolarMass('H2O');
    expect(water.ok).toBe(true);
    if (water.ok) {
      expect(water.molarMass).toBeCloseTo(18.015, 2);
      expect(water.breakdown).toHaveLength(2);
    }

    const acid = calculateMolarMass('H2SO4');
    expect(acid.ok).toBe(true);
    if (acid.ok) {
      expect(acid.molarMass).toBeCloseTo(98.072, 2);
    }
  });

  it('supports parentheses and nested brackets', () => {
    const caoh2 = calculateMolarMass('Ca(OH)2');
    expect(caoh2.ok).toBe(true);
    if (caoh2.ok) {
      expect(caoh2.molarMass).toBeCloseTo(74.092, 2);
    }

    const fe2so43 = calculateMolarMass('Fe2(SO4)3');
    expect(fe2so43.ok).toBe(true);
    if (fe2so43.ok) {
      expect(fe2so43.molarMass).toBeCloseTo(399.858, 1);
    }

    const complex = calculateMolarMass('K4[Fe(CN)6]');
    expect(complex.ok).toBe(true);
    if (complex.ok) {
      expect(complex.molarMass).toBeCloseTo(368.345, 1);
    }
  });

  it('supports hydrates with · or . separator', () => {
    const hydrate = calculateMolarMass('CuSO4·5H2O');
    expect(hydrate.ok).toBe(true);
    if (hydrate.ok) {
      expect(hydrate.molarMass).toBeCloseTo(249.68, 1);
    }
  });

  it('rejects unknown symbols and unbalanced parentheses with clear errors', () => {
    const unknown = calculateMolarMass('Xy2O');
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error).toContain('Xy');
    }

    const unclosed = calculateMolarMass('Ca(OH2');
    expect(unclosed.ok).toBe(false);
  });
});
