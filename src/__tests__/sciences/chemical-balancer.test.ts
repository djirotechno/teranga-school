import { describe, it, expect } from 'vitest';
import {
  balanceChemicalEquation,
  verifyUserCoefficients,
  computeProgressTable,
} from '@/lib/sciences/chemical-balancer';

describe('chemical-balancer', () => {
  it('balances classic Bac S equations exactly', () => {
    const fe = balanceChemicalEquation('Fe + O2 -> Fe2O3');
    expect(fe.ok).toBe(true);
    if (fe.ok) {
      expect(fe.equation.reactantCoeffs).toEqual([4, 3]);
      expect(fe.equation.productCoeffs).toEqual([2]);
      expect(fe.equation.plainText).toBe('4Fe + 3O2 -> 2Fe2O3');
    }

    const propane = balanceChemicalEquation('C3H8 + O2 -> CO2 + H2O');
    expect(propane.ok).toBe(true);
    if (propane.ok) {
      expect(propane.equation.reactantCoeffs).toEqual([1, 5]);
      expect(propane.equation.productCoeffs).toEqual([3, 4]);
    }

    const complex = balanceChemicalEquation('Ca(OH)2 + H3PO4 -> Ca3(PO4)2 + H2O');
    expect(complex.ok).toBe(true);
    if (complex.ok) {
      expect(complex.equation.reactantCoeffs).toEqual([3, 2]);
      expect(complex.equation.productCoeffs).toEqual([1, 6]);
    }
  });

  it('verifies user coefficients element by element', () => {
    const fe = balanceChemicalEquation('Fe + O2 -> Fe2O3');
    expect(fe.ok).toBe(true);
    if (fe.ok) {
      const wrong = verifyUserCoefficients(fe.equation, [2, 3], [2]);
      expect(wrong.isBalanced).toBe(false);

      const right = verifyUserCoefficients(fe.equation, [4, 3], [2]);
      expect(right.isBalanced).toBe(true);
    }
  });

  it('computes xMax, limiting reactant and final moles in progress table', () => {
    const fe = balanceChemicalEquation('Fe + O2 -> Fe2O3');
    expect(fe.ok).toBe(true);
    if (fe.ok) {
      // 0.8 mol Fe (0.8/4 = 0.2) and 0.9 mol O2 (0.9/3 = 0.3) -> Fe is limiting, xMax = 0.2
      const table = computeProgressTable(fe.equation, [0.8, 0.9]);
      expect(table.xMax).toBeCloseTo(0.2, 4);
      expect(table.isStoichiometric).toBe(false);
      expect(table.limitingReactants).toEqual(['Fe']);
      expect(table.rows[0].finalMoles).toBe(0);
      expect(table.rows[1].finalMoles).toBeCloseTo(0.3, 4);
      expect(table.rows[2].finalMoles).toBeCloseTo(0.4, 4);

      // Stoichiometric mixture: 0.4 mol Fe and 0.3 mol O2
      const stoich = computeProgressTable(fe.equation, [0.4, 0.3]);
      expect(stoich.isStoichiometric).toBe(true);
      expect(stoich.xMax).toBeCloseTo(0.1, 4);
    }
  });

  it('rejects equations with mismatched elements', () => {
    const bad = balanceChemicalEquation('Fe + O2 -> CuO');
    expect(bad.ok).toBe(false);
  });
});
