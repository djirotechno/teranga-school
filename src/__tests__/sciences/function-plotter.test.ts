import { describe, it, expect } from 'vitest';
import {
  compileRealFunction,
  sampleFunctionPolylines,
  numericalDerivative,
  numericalIntegralSimpson,
  findRootsInInterval,
  buildValueTable,
} from '@/lib/sciences/function-plotter';

describe('function-plotter', () => {
  it('compiles and evaluates standard Terminale functions', () => {
    const fn = compileRealFunction('x^2 - 2*x + 1');
    expect(fn.ok).toBe(true);
    if (fn.ok) {
      expect(fn.evaluateAt(1)).toBeCloseTo(0, 6);
      expect(fn.evaluateAt(3)).toBeCloseTo(4, 6);
    }

    const lnFn = compileRealFunction('ln(x)');
    expect(lnFn.ok).toBe(true);
    if (lnFn.ok) {
      expect(lnFn.evaluateAt(1)).toBeCloseTo(0, 6);
      expect(lnFn.evaluateAt(-1)).toBeNull();
    }
  });

  it('splits polylines cleanly across vertical asymptotes (1/x)', () => {
    const fn = compileRealFunction('1/x');
    expect(fn.ok).toBe(true);
    if (fn.ok) {
      const lines = sampleFunctionPolylines(fn.evaluateAt, -5, 5, -5, 5, 200);
      expect(lines.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('computes numerical derivative and Simpson definite integral accurately', () => {
    const fn = compileRealFunction('x^2');
    expect(fn.ok).toBe(true);
    if (fn.ok) {
      expect(numericalDerivative(fn.evaluateAt, 3)).toBeCloseTo(6, 4);
      expect(numericalIntegralSimpson(fn.evaluateAt, 0, 1, 200)).toBeCloseTo(1 / 3, 5);
    }
  });

  it('finds real roots and generates value tables', () => {
    const fn = compileRealFunction('x^2 - 4');
    expect(fn.ok).toBe(true);
    if (fn.ok) {
      const roots = findRootsInInterval(fn.evaluateAt, -5, 5, 400);
      expect(roots).toHaveLength(2);
      expect(roots[0]).toBeCloseTo(-2, 3);
      expect(roots[1]).toBeCloseTo(2, 3);

      const table = buildValueTable(fn.evaluateAt, -2, 2, 1);
      expect(table).toHaveLength(5);
      expect(table[2]).toEqual({ x: 0, y: -4 });
    }
  });
});
