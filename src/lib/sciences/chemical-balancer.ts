import { ELEMENTS_BY_SYMBOL } from './elements-data';

export interface ParsedSpecies {
  formula: string;
  atoms: Record<string, number>;
}

export interface ParsedEquation {
  reactants: ParsedSpecies[];
  products: ParsedSpecies[];
  elements: string[];
}

export interface BalancedEquation extends ParsedEquation {
  reactantCoeffs: number[];
  productCoeffs: number[];
  mhchem: string;
  plainText: string;
}

export type BalanceResult =
  | { ok: true; equation: BalancedEquation }
  | { ok: false; error: string };

export interface AtomConservationCheck {
  element: string;
  leftCount: number;
  rightCount: number;
  balanced: boolean;
}

export interface ProgressSpeciesRow {
  formula: string;
  role: 'reactant' | 'product';
  coeff: number;
  initialMoles: number;
  finalMoles: number;
  isLimiting: boolean;
}

export interface ProgressTableResult {
  xMax: number;
  isStoichiometric: boolean;
  limitingReactants: string[];
  rows: ProgressSpeciesRow[];
}

// ---------------------------------------------------------------------------
// 1. Parsing chemical species & equations
// ---------------------------------------------------------------------------

function parseSpeciesAtoms(rawFormula: string): { ok: true; atoms: Record<string, number> } | { ok: false; error: string } {
  const cleaned = rawFormula.replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: false, error: 'Espèce chimique vide dans l’équation.' };
  }

  // Strip optional leading coefficient if user typed one (e.g. "2H2O")
  const formula = cleaned.replace(/^\d+/, '');
  if (!formula) {
    return { ok: false, error: `Formule invalide : « ${rawFormula} ».` };
  }

  const parsed = parseGroup(formula, 0);
  if (!parsed.ok) return parsed;
  if (parsed.nextIndex !== formula.length) {
    return { ok: false, error: `Caractère inattendu dans « ${formula} ».` };
  }
  if (Object.keys(parsed.atoms).length === 0) {
    return { ok: false, error: `Aucun atome détecté dans « ${formula} ».` };
  }
  return { ok: true, atoms: parsed.atoms };
}

type GroupResult =
  | { ok: true; atoms: Record<string, number>; nextIndex: number }
  | { ok: false; error: string };

function parseGroup(str: string, start: number, expectedClose?: string): GroupResult {
  const atoms: Record<string, number> = {};
  let i = start;

  while (i < str.length) {
    const ch = str[i];
    if (expectedClose && ch === expectedClose) {
      return { ok: true, atoms, nextIndex: i + 1 };
    }
    if (ch === ')' || ch === ']') {
      return { ok: false, error: `Parenthèse fermante « ${ch} » inattendue dans « ${str} ».` };
    }
    if (ch === '(' || ch === '[') {
      const closeChar = ch === '(' ? ')' : ']';
      const inner = parseGroup(str, i + 1, closeChar);
      if (!inner.ok) return inner;
      i = inner.nextIndex;
      const { multiplier, nextIndex } = readMultiplier(str, i);
      i = nextIndex;
      for (const [el, cnt] of Object.entries(inner.atoms)) {
        atoms[el] = (atoms[el] ?? 0) + cnt * multiplier;
      }
      continue;
    }
    if (ch >= 'A' && ch <= 'Z') {
      let symbol = ch;
      if (i + 1 < str.length && str[i + 1] >= 'a' && str[i + 1] <= 'z') {
        symbol += str[i + 1];
        i += 2;
      } else {
        i += 1;
      }
      if (!ELEMENTS_BY_SYMBOL[symbol]) {
        return { ok: false, error: `Symbole chimique inconnu : « ${symbol} ».` };
      }
      const { multiplier, nextIndex } = readMultiplier(str, i);
      i = nextIndex;
      atoms[symbol] = (atoms[symbol] ?? 0) + multiplier;
      continue;
    }
    return { ok: false, error: `Caractère non pris en charge « ${ch} » dans « ${str} ».` };
  }

  if (expectedClose) {
    return { ok: false, error: `Parenthèse « ${expectedClose} » manquante dans « ${str} ».` };
  }
  return { ok: true, atoms, nextIndex: i };
}

function readMultiplier(str: string, start: number): { multiplier: number; nextIndex: number } {
  let i = start;
  while (i < str.length && str[i] >= '0' && str[i] <= '9') {
    i += 1;
  }
  if (i === start) return { multiplier: 1, nextIndex: start };
  const val = parseInt(str.slice(start, i), 10);
  return { multiplier: val > 0 ? val : 1, nextIndex: i };
}

export function parseChemicalEquation(
  rawInput: string
): { ok: true; equation: ParsedEquation } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Saisissez une équation chimique (ex. Fe + O2 -> Fe2O3).' };
  }

  const sides = trimmed.split(/\s*(?:<=>|->|=>|→|⇌|=)\s*/);
  if (sides.length !== 2 || !sides[0] || !sides[1]) {
    return {
      ok: false,
      error: 'Séparez les réactifs et les produits par « -> » (ex. Fe + O2 -> Fe2O3).',
    };
  }

  const parseSide = (sideStr: string): { ok: true; list: ParsedSpecies[] } | { ok: false; error: string } => {
    const tokens = sideStr.split(/\s*\+\s*/).filter(Boolean);
    if (tokens.length === 0) {
      return { ok: false, error: 'Un côté de l’équation est vide.' };
    }
    const list: ParsedSpecies[] = [];
    for (const tok of tokens) {
      const cleanFormula = tok.replace(/\s+/g, '').replace(/^\d+/, '');
      const res = parseSpeciesAtoms(cleanFormula);
      if (!res.ok) return res;
      list.push({ formula: cleanFormula, atoms: res.atoms });
    }
    return { ok: true, list };
  };

  const left = parseSide(sides[0]);
  if (!left.ok) return left;
  const right = parseSide(sides[1]);
  if (!right.ok) return right;

  const leftElements = new Set<string>();
  const rightElements = new Set<string>();
  left.list.forEach((s) => Object.keys(s.atoms).forEach((el) => leftElements.add(el)));
  right.list.forEach((s) => Object.keys(s.atoms).forEach((el) => rightElements.add(el)));

  for (const el of leftElements) {
    if (!rightElements.has(el)) {
      return {
        ok: false,
        error: `L'élément « ${el} » est présent dans les réactifs mais absent des produits.`,
      };
    }
  }
  for (const el of rightElements) {
    if (!leftElements.has(el)) {
      return {
        ok: false,
        error: `L'élément « ${el} » est présent dans les produits mais absent des réactifs.`,
      };
    }
  }

  return {
    ok: true,
    equation: {
      reactants: left.list,
      products: right.list,
      elements: Array.from(leftElements),
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Exact Rational Arithmetic (BigInt) + Gauss-Jordan Nullspace Solver
// ---------------------------------------------------------------------------

interface Rational {
  n: bigint;
  d: bigint;
}

const ZERO = BigInt(0);
const ONE = BigInt(1);
const NEG_ONE = BigInt(-1);

function absBig(a: bigint): bigint {
  return a < ZERO ? -a : a;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== ZERO) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === ZERO ? ONE : x;
}

function lcmBig(a: bigint, b: bigint): bigint {
  if (a === ZERO || b === ZERO) return ZERO;
  return absBig((a / gcdBig(a, b)) * b);
}

function makeRat(n: bigint, d: bigint = ONE): Rational {
  if (n === ZERO) return { n: ZERO, d: ONE };
  const sign = d < ZERO ? NEG_ONE : ONE;
  const g = gcdBig(n, d);
  return { n: (sign * n) / g, d: (sign * d) / g };
}

function subRat(a: Rational, b: Rational): Rational {
  return makeRat(a.n * b.d - b.n * a.d, a.d * b.d);
}

function mulRat(a: Rational, b: Rational): Rational {
  return makeRat(a.n * b.n, a.d * b.d);
}

function divRat(a: Rational, b: Rational): Rational {
  return makeRat(a.n * b.d, a.d * b.n);
}

/**
 * Balances a chemical equation using exact Gauss-Jordan elimination over Q (BigInt).
 */
export function balanceChemicalEquation(rawInput: string): BalanceResult {
  const parsed = parseChemicalEquation(rawInput);
  if (!parsed.ok) return parsed;

  const { reactants, products, elements } = parsed.equation;
  const numReactants = reactants.length;
  const numSpecies = numReactants + products.length;
  const numRows = elements.length;

  // Build matrix M (numRows x numSpecies): +atoms for reactants, -atoms for products
  const matrix: Rational[][] = elements.map((el) => {
    const row: Rational[] = [];
    for (const r of reactants) {
      row.push(makeRat(BigInt(r.atoms[el] ?? 0)));
    }
    for (const p of products) {
      row.push(makeRat(BigInt(-(p.atoms[el] ?? 0))));
    }
    return row;
  });

  // Gauss-Jordan RREF
  const pivotCols: number[] = [];
  let pivotRow = 0;

  for (let col = 0; col < numSpecies && pivotRow < numRows; col += 1) {
    let sel = -1;
    for (let r = pivotRow; r < numRows; r += 1) {
      if (matrix[r][col].n !== ZERO) {
        sel = r;
        break;
      }
    }
    if (sel === -1) continue;

    // Swap rows
    if (sel !== pivotRow) {
      const tmp = matrix[sel];
      matrix[sel] = matrix[pivotRow];
      matrix[pivotRow] = tmp;
    }

    // Normalize pivot row
    const pivotVal = matrix[pivotRow][col];
    for (let c = col; c < numSpecies; c += 1) {
      matrix[pivotRow][c] = divRat(matrix[pivotRow][c], pivotVal);
    }

    // Eliminate other rows
    for (let r = 0; r < numRows; r += 1) {
      if (r === pivotRow) continue;
      const factor = matrix[r][col];
      if (factor.n === ZERO) continue;
      for (let c = col; c < numSpecies; c += 1) {
        matrix[r][c] = subRat(matrix[r][c], mulRat(factor, matrix[pivotRow][c]));
      }
    }

    pivotCols.push(col);
    pivotRow += 1;
  }

  const pivotSet = new Set(pivotCols);
  const freeCols: number[] = [];
  for (let c = 0; c < numSpecies; c += 1) {
    if (!pivotSet.has(c)) freeCols.push(c);
  }

  if (freeCols.length === 0) {
    return {
      ok: false,
      error: "Impossible d'équilibrer cette équation (aucune solution non triviale).",
    };
  }

  if (freeCols.length > 1) {
    return {
      ok: false,
      error: 'Équation sous-déterminée (plusieurs réactions indépendantes combinées).',
    };
  }

  // Construct nullspace vector by setting the single free variable to 1
  const freeCol = freeCols[0];
  const solution: Rational[] = Array.from({ length: numSpecies }, () => makeRat(ZERO));
  solution[freeCol] = makeRat(ONE);

  for (let r = 0; r < pivotCols.length; r += 1) {
    const pCol = pivotCols[r];
    solution[pCol] = makeRat(-matrix[r][freeCol].n, matrix[r][freeCol].d);
  }

  // Scale to smallest positive integers
  let commonDenom = ONE;
  for (const val of solution) {
    commonDenom = lcmBig(commonDenom, val.d);
  }

  let intCoeffs = solution.map((val) => (val.n * commonDenom) / val.d);
  if (intCoeffs.every((c) => c < ZERO)) {
    intCoeffs = intCoeffs.map((c) => -c);
  }

  if (intCoeffs.some((c) => c <= ZERO)) {
    return {
      ok: false,
      error: "Impossible d'équilibrer avec des coefficients strictement positifs.",
    };
  }

  let overallGcd = intCoeffs[0];
  for (let i = 1; i < intCoeffs.length; i += 1) {
    overallGcd = gcdBig(overallGcd, intCoeffs[i]);
  }
  const finalCoeffs = intCoeffs.map((c) => Number(c / overallGcd));

  const reactantCoeffs = finalCoeffs.slice(0, numReactants);
  const productCoeffs = finalCoeffs.slice(numReactants);

  const formatSide = (species: ParsedSpecies[], coeffs: number[]) =>
    species
      .map((s, idx) => (coeffs[idx] === 1 ? s.formula : `${coeffs[idx]}${s.formula}`))
      .join(' + ');

  const leftStr = formatSide(reactants, reactantCoeffs);
  const rightStr = formatSide(products, productCoeffs);

  return {
    ok: true,
    equation: {
      reactants,
      products,
      elements,
      reactantCoeffs,
      productCoeffs,
      plainText: `${leftStr} -> ${rightStr}`,
      mhchem: `$\\ce{${leftStr} -> ${rightStr}}$`,
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Training verification & Tableau d'avancement (Bac S)
// ---------------------------------------------------------------------------

export function verifyUserCoefficients(
  equation: ParsedEquation,
  reactantCoeffs: number[],
  productCoeffs: number[]
): { isBalanced: boolean; checks: AtomConservationCheck[] } {
  const checks: AtomConservationCheck[] = equation.elements.map((el) => {
    let leftCount = 0;
    equation.reactants.forEach((r, idx) => {
      leftCount += (r.atoms[el] ?? 0) * Math.max(0, reactantCoeffs[idx] || 0);
    });
    let rightCount = 0;
    equation.products.forEach((p, idx) => {
      rightCount += (p.atoms[el] ?? 0) * Math.max(0, productCoeffs[idx] || 0);
    });
    return {
      element: el,
      leftCount,
      rightCount,
      balanced: leftCount > 0 && leftCount === rightCount,
    };
  });

  const allPositive =
    reactantCoeffs.every((c) => Number.isInteger(c) && c > 0) &&
    productCoeffs.every((c) => Number.isInteger(c) && c > 0);

  return {
    isBalanced: allPositive && checks.every((c) => c.balanced),
    checks,
  };
}

export function computeProgressTable(
  equation: BalancedEquation,
  initialReactantMoles: number[],
  initialProductMoles: number[] = []
): ProgressTableResult {
  const ratios = equation.reactants.map((_, idx) => {
    const n0 = Math.max(0, initialReactantMoles[idx] || 0);
    const coeff = equation.reactantCoeffs[idx];
    return n0 / coeff;
  });

  const xMax = ratios.length > 0 ? Math.min(...ratios) : 0;
  const tol = 1e-9;

  const limitingIndices = ratios
    .map((r, idx) => (Math.abs(r - xMax) <= tol ? idx : -1))
    .filter((idx) => idx !== -1);

  const isStoichiometric =
    equation.reactants.length > 1 && limitingIndices.length === equation.reactants.length;

  const rows: ProgressSpeciesRow[] = [
    ...equation.reactants.map((r, idx) => {
      const n0 = Math.max(0, initialReactantMoles[idx] || 0);
      const coeff = equation.reactantCoeffs[idx];
      const nFinal = Math.max(0, n0 - coeff * xMax);
      return {
        formula: r.formula,
        role: 'reactant' as const,
        coeff,
        initialMoles: n0,
        finalMoles: Math.abs(nFinal) < 1e-9 ? 0 : Math.round(nFinal * 10000) / 10000,
        isLimiting: limitingIndices.includes(idx),
      };
    }),
    ...equation.products.map((p, idx) => {
      const n0 = Math.max(0, initialProductMoles[idx] || 0);
      const coeff = equation.productCoeffs[idx];
      const nFinal = n0 + coeff * xMax;
      return {
        formula: p.formula,
        role: 'product' as const,
        coeff,
        initialMoles: n0,
        finalMoles: Math.round(nFinal * 10000) / 10000,
        isLimiting: false,
      };
    }),
  ];

  return {
    xMax: Math.round(xMax * 10000) / 10000,
    isStoichiometric,
    limitingReactants: limitingIndices.map((idx) => equation.reactants[idx].formula),
    rows,
  };
}
