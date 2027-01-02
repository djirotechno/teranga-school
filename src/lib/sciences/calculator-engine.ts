import { create, all, type MathJsInstance } from 'mathjs';

export type AngleMode = 'deg' | 'rad';

export type CalculatorResult =
  | { ok: true; formatted: string; raw: string }
  | { ok: false; error: string };

const MAX_EXPRESSION_LENGTH = 200;

const FORBIDDEN_PATTERNS = [
  /\bimport\b/i,
  /\bcreateUnit\b/i,
  /\bevaluate\b/i,
  /\bparse\b/i,
  /\bsimplify\b/i,
  /\bderivative\b/i,
  /\bresolve\b/i,
  /=/, // Prevent variable assignments or function definitions
];

let mathInstance: MathJsInstance | null = null;

function getMathInstance(): MathJsInstance {
  if (!mathInstance) {
    mathInstance = create(all, {
      number: 'number',
      precision: 14,
    });
  }
  return mathInstance;
}

/**
 * Evaluates a scientific math expression safely using mathjs with DEG or RAD trig mode.
 */
export function evaluateScientificExpression(
  rawInput: string,
  angleMode: AngleMode = 'deg'
): CalculatorResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Entrez une expression à calculer.' };
  }

  if (trimmed.length > MAX_EXPRESSION_LENGTH) {
    return {
      ok: false,
      error: `Expression trop longue (maximum ${MAX_EXPRESSION_LENGTH} caractères).`,
    };
  }

  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { ok: false, error: 'Expression non autorisée dans la calculatrice.' };
    }
  }

  // Normalize user-friendly French/typographic symbols
  const normalized = trimmed
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/\bln\(/g, 'log(');

  const math = getMathInstance();
  const degToRad = Math.PI / 180;
  const radToDeg = 180 / Math.PI;

  const scope: Record<string, unknown> =
    angleMode === 'deg'
      ? {
          sin: (x: number) => Math.sin(x * degToRad),
          cos: (x: number) => Math.cos(x * degToRad),
          tan: (x: number) => {
            const mod = Math.abs(((x % 180) + 180) % 180);
            if (Math.abs(mod - 90) < 1e-9) {
              throw new Error('Tangente non définie pour cet angle.');
            }
            return Math.tan(x * degToRad);
          },
          asin: (x: number) => Math.asin(x) * radToDeg,
          acos: (x: number) => Math.acos(x) * radToDeg,
          atan: (x: number) => Math.atan(x) * radToDeg,
          log10: (x: number) => Math.log10(x),
        }
      : {
          log10: (x: number) => Math.log10(x),
        };

  try {
    const result = math.evaluate(normalized, scope);

    if (typeof result === 'function' || result === undefined || result === null) {
      return { ok: false, error: 'Expression incomplète ou invalide.' };
    }

    if (typeof result === 'number') {
      if (!Number.isFinite(result)) {
        return { ok: false, error: 'Résultat infini ou division par zéro.' };
      }
      const cleaned = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
      const raw = String(cleaned);
      return {
        ok: true,
        raw,
        formatted: raw.replace('.', ','),
      };
    }

    // Complex number or matrix/unit output from mathjs
    const formatted = math.format(result, { precision: 10 });
    return {
      ok: true,
      raw: formatted,
      formatted: formatted.replace(/\./g, ','),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('Tangente non définie')) {
      return { ok: false, error: msg };
    }
    return { ok: false, error: 'Syntaxe invalide. Vérifiez vos parenthèses et opérateurs.' };
  }
}
