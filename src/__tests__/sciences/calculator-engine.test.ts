import { describe, it, expect } from 'vitest';
import { evaluateScientificExpression } from '@/lib/sciences/calculator-engine';

describe('evaluateScientificExpression', () => {
  it('evaluates basic arithmetic and French decimal/operator notation', () => {
    const res = evaluateScientificExpression('2,5 × 4 + 10 ÷ 2', 'deg');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.raw).toBe('15');
    }
  });

  it('evaluates trigonometry in DEG and RAD modes accurately', () => {
    const degSin = evaluateScientificExpression('sin(30)', 'deg');
    expect(degSin.ok).toBe(true);
    if (degSin.ok) {
      expect(Number(degSin.raw)).toBeCloseTo(0.5, 6);
    }

    const radCos = evaluateScientificExpression('cos(pi)', 'rad');
    expect(radCos.ok).toBe(true);
    if (radCos.ok) {
      expect(Number(radCos.raw)).toBeCloseTo(-1, 6);
    }
  });

  it('supports complex numbers for Terminale S', () => {
    const complex = evaluateScientificExpression('(2 + 3i) * (1 - i)', 'rad');
    expect(complex.ok).toBe(true);
    if (complex.ok) {
      expect(complex.raw).toBe('5 + i');
    }
  });

  it('blocks disallowed expressions and handles division by zero', () => {
    const blocked = evaluateScientificExpression('import("fs")', 'deg');
    expect(blocked.ok).toBe(false);

    const assign = evaluateScientificExpression('x = 5', 'deg');
    expect(assign.ok).toBe(false);

    const divZero = evaluateScientificExpression('10 / 0', 'deg');
    expect(divZero.ok).toBe(false);
  });
});
