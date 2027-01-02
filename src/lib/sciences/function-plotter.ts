import { create, all, type MathJsInstance } from 'mathjs';

export interface Point2D {
  x: number;
  y: number;
}

export interface CompiledRealFunction {
  ok: true;
  expression: string;
  evaluateAt: (x: number) => number | null;
}

export interface CompileError {
  ok: false;
  error: string;
}

export type CompileResult = CompiledRealFunction | CompileError;

const MAX_EXPR_LEN = 200;

const FORBIDDEN_PATTERNS = [
  /\bimport\b/i,
  /\bcreateUnit\b/i,
  /\bevaluate\b/i,
  /\bparse\b/i,
  /\bsimplify\b/i,
  /\bderivative\b/i,
  /\bresolve\b/i,
  /=/,
];

let mathInstance: MathJsInstance | null = null;

function getMath(): MathJsInstance {
  if (!mathInstance) {
    mathInstance = create(all, {
      number: 'number',
      precision: 14,
    });
  }
  return mathInstance;
}

/**
 * Compiles a real-valued function f(x) safely using mathjs.
 */
export function compileRealFunction(rawExpression: string): CompileResult {
  const trimmed = rawExpression.trim();
  if (!trimmed) {
    return { ok: false, error: 'Saisissez une expression en fonction de x (ex. x^2 - 2*x).' };
  }
  if (trimmed.length > MAX_EXPR_LEN) {
    return { ok: false, error: `Expression trop longue (max ${MAX_EXPR_LEN} caractères).` };
  }
  for (const pat of FORBIDDEN_PATTERNS) {
    if (pat.test(trimmed)) {
      return { ok: false, error: 'Expression non autorisée.' };
    }
  }

  const normalized = trimmed
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/\bln\(/g, 'log(');

  const math = getMath();
  try {
    const compiled = math.compile(normalized);

    const evaluateAt = (x: number): number | null => {
      try {
        const val = compiled.evaluate({
          x,
          log10: Math.log10,
        });
        if (typeof val === 'number' && Number.isFinite(val)) {
          return val;
        }
        return null;
      } catch {
        return null;
      }
    };

    // Quick smoke check on a few points to catch syntax/unknown symbol errors early
    const testPoints = [0, 1, -1, 2.5];
    let anyError = true;
    for (const p of testPoints) {
      if (evaluateAt(p) !== null) {
        anyError = false;
        break;
      }
    }
    // Even if all 4 points are outside domain (e.g. sqrt(x - 10)), compilation succeeded.
    // Still probe an explicit symbol error by calling compiled.evaluate once if needed.
    if (anyError) {
      try {
        compiled.evaluate({ x: 100, log10: Math.log10 });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('Undefined symbol')) {
          return {
            ok: false,
            error: 'Utilisez uniquement la variable x et les fonctions usuelles (sin, cos, ln, exp, sqrt).',
          };
        }
      }
    }

    return { ok: true, expression: trimmed, evaluateAt };
  } catch {
    return {
      ok: false,
      error: 'Syntaxe invalide. Exemples valides : x^2 - 3*x, ln(x), exp(-x), (x^2-1)/(x-2).',
    };
  }
}

/**
 * Samples a compiled function on [xMin, xMax] and splits polylines cleanly
 * across vertical asymptotes or domain gaps so no spurious vertical lines appear.
 */
export function sampleFunctionPolylines(
  fn: (x: number) => number | null,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  samples = 500
): Point2D[][] {
  if (xMax <= xMin || samples < 2) return [];

  const ySpan = Math.max(1e-6, yMax - yMin);
  const yLimitLow = yMin - ySpan * 2;
  const yLimitHigh = yMax + ySpan * 2;
  const jumpThreshold = ySpan * 1.5;

  const polylines: Point2D[][] = [];
  let current: Point2D[] = [];
  const step = (xMax - xMin) / samples;

  for (let i = 0; i <= samples; i += 1) {
    const x = xMin + i * step;
    const y = fn(x);

    if (y === null || y < yLimitLow || y > yLimitHigh) {
      if (current.length > 1) {
        polylines.push(current);
      }
      current = [];
      continue;
    }

    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (Math.abs(y - prev.y) > jumpThreshold) {
        if (current.length > 1) {
          polylines.push(current);
        }
        current = [{ x, y }];
        continue;
      }
    }

    current.push({ x, y });
  }

  if (current.length > 1) {
    polylines.push(current);
  }

  return polylines;
}

/**
 * Computes numerical derivative f'(x0) via central difference.
 */
export function numericalDerivative(
  fn: (x: number) => number | null,
  x0: number
): number | null {
  const h = 1e-5;
  const yPlus = fn(x0 + h);
  const yMinus = fn(x0 - h);
  if (yPlus === null || yMinus === null) return null;
  const slope = (yPlus - yMinus) / (2 * h);
  if (!Number.isFinite(slope)) return null;
  return Math.abs(slope) < 1e-10 ? 0 : slope;
}

/**
 * Computes definite integral \int_a^b f(x) dx using composite Simpson's rule.
 */
export function numericalIntegralSimpson(
  fn: (x: number) => number | null,
  a: number,
  b: number,
  intervals = 200
): number | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a === b) return 0;

  const n = intervals % 2 === 0 ? intervals : intervals + 1;
  const h = (b - a) / n;
  const fa = fn(a);
  const fb = fn(b);
  if (fa === null || fb === null) return null;

  let sum = fa + fb;
  for (let i = 1; i < n; i += 1) {
    const xi = a + i * h;
    const fxi = fn(xi);
    if (fxi === null) return null;
    sum += (i % 2 === 0 ? 2 : 4) * fxi;
  }

  const result = (h / 3) * sum;
  if (!Number.isFinite(result)) return null;
  return Math.abs(result) < 1e-10 ? 0 : result;
}

/**
 * Finds approximate real roots of f(x) = 0 in [xMin, xMax] using sign-change scan + bisection.
 */
export function findRootsInInterval(
  fn: (x: number) => number | null,
  xMin: number,
  xMax: number,
  steps = 400
): number[] {
  if (xMax <= xMin || steps < 2) return [];

  const roots: number[] = [];
  const dx = (xMax - xMin) / steps;

  const pushRoot = (r: number) => {
    const rounded = Math.abs(r) < 1e-7 ? 0 : r;
    if (!roots.some((existing) => Math.abs(existing - rounded) < 1e-3)) {
      roots.push(rounded);
    }
  };

  let prevX = xMin;
  let prevY = fn(prevX);

  for (let i = 1; i <= steps; i += 1) {
    const currX = xMin + i * dx;
    const currY = fn(currX);

    if (currY !== null && Math.abs(currY) < 1e-9) {
      pushRoot(currX);
    } else if (
      prevY !== null &&
      currY !== null &&
      prevY * currY < 0 &&
      Math.abs(currY - prevY) < 100
    ) {
      // Bisection refinement
      let lo = prevX;
      let hi = currX;
      let fLo = prevY;
      for (let iter = 0; iter < 30; iter += 1) {
        const mid = (lo + hi) / 2;
        const fMid = fn(mid);
        if (fMid === null) break;
        if (Math.abs(fMid) < 1e-10) {
          lo = mid;
          hi = mid;
          break;
        }
        if (fLo * fMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          fLo = fMid;
        }
      }
      const candidate = (lo + hi) / 2;
      const checkY = fn(candidate);
      if (checkY !== null && Math.abs(checkY) < 1e-2) {
        pushRoot(candidate);
      }
    }

    prevX = currX;
    prevY = currY;
  }

  return roots.slice(0, 12);
}

export function buildValueTable(
  fn: (x: number) => number | null,
  xStart: number,
  xEnd: number,
  step: number
): Array<{ x: number; y: number | null }> {
  if (!Number.isFinite(xStart) || !Number.isFinite(xEnd) || !Number.isFinite(step) || step <= 0) {
    return [];
  }
  const rows: Array<{ x: number; y: number | null }> = [];
  const maxRows = 41;
  let x = xStart;
  let count = 0;
  while (x <= xEnd + 1e-9 && count < maxRows) {
    const cleanX = Math.abs(x) < 1e-10 ? 0 : Math.round(x * 1e6) / 1e6;
    rows.push({ x: cleanX, y: fn(cleanX) });
    x += step;
    count += 1;
  }
  return rows;
}
