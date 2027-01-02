import { ELEMENTS_BY_SYMBOL } from './elements-data';

export interface MolarMassAtomEntry {
  symbol: string;
  name: string;
  count: number;
  atomicMass: number;
  subtotal: number;
}

export type MolarMassResult =
  | {
      ok: true;
      formula: string;
      molarMass: number;
      breakdown: MolarMassAtomEntry[];
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Parses a chemical formula (supporting nested parentheses/brackets and hydrates
 * such as `CuSO4·5H2O` or `CuSO4.5H2O`) and computes its molar mass in g/mol.
 */
export function calculateMolarMass(rawFormula: string): MolarMassResult {
  const cleaned = rawFormula.replace(/\s+/g, '');
  if (!cleaned) {
    return { ok: false, error: 'Saisissez une formule chimique (ex. H2SO4, Ca(OH)2).' };
  }

  // Split hydrate / adduct segments separated by ·, •, ., or *
  const parts = cleaned.split(/[·•.*]/);
  const totalCounts = new Map<string, number>();

  for (const part of parts) {
    if (!part) {
      return { ok: false, error: 'Séparateur d’hydrate incomplet (ex. CuSO4·5H2O).' };
    }

    let idx = 0;
    let leadingMultiplier = 1;
    const leadMatch = part.match(/^(\d+)/);
    if (leadMatch) {
      leadingMultiplier = parseInt(leadMatch[1], 10);
      idx = leadMatch[1].length;
      if (leadingMultiplier <= 0) {
        return { ok: false, error: 'Le coefficient doit être supérieur à 0.' };
      }
    }

    const subFormula = part.slice(idx);
    if (!subFormula) {
      return { ok: false, error: `Formule incomplète après le coefficient « ${leadingMultiplier} ».` };
    }

    const parsed = parseGroup(subFormula, 0);
    if (!parsed.ok) {
      return parsed;
    }
    if (parsed.nextIndex !== subFormula.length) {
      return {
        ok: false,
        error: `Caractère inattendu « ${subFormula[parsed.nextIndex]} » dans « ${part} ».`,
      };
    }

    for (const [symbol, count] of parsed.counts.entries()) {
      totalCounts.set(symbol, (totalCounts.get(symbol) ?? 0) + count * leadingMultiplier);
    }
  }

  if (totalCounts.size === 0) {
    return { ok: false, error: 'Aucun élément chimique détecté.' };
  }

  const breakdown: MolarMassAtomEntry[] = [];
  let molarMass = 0;

  for (const [symbol, count] of totalCounts.entries()) {
    const el = ELEMENTS_BY_SYMBOL[symbol];
    const subtotal = el.atomicMass * count;
    molarMass += subtotal;
    breakdown.push({
      symbol: el.symbol,
      name: el.name,
      count,
      atomicMass: el.atomicMass,
      subtotal,
    });
  }

  return {
    ok: true,
    formula: cleaned,
    molarMass: Math.round(molarMass * 1000) / 1000,
    breakdown,
  };
}

type GroupParseResult =
  | { ok: true; counts: Map<string, number>; nextIndex: number }
  | { ok: false; error: string };

const MATCHING_CLOSE: Record<string, string> = {
  '(': ')',
  '[': ']',
};

function parseGroup(str: string, startIndex: number, expectedClose?: string): GroupParseResult {
  const counts = new Map<string, number>();
  let i = startIndex;

  while (i < str.length) {
    const ch = str[i];

    if (expectedClose && ch === expectedClose) {
      return { ok: true, counts, nextIndex: i + 1 };
    }

    if (ch === ')' || ch === ']') {
      return { ok: false, error: `Parenthèse fermante « ${ch} » sans ouverture correspondante.` };
    }

    if (ch === '(' || ch === '[') {
      const closeChar = MATCHING_CLOSE[ch];
      const inner = parseGroup(str, i + 1, closeChar);
      if (!inner.ok) return inner;
      i = inner.nextIndex;

      const { multiplier, nextIndex } = readNumber(str, i);
      i = nextIndex;

      for (const [sym, cnt] of inner.counts.entries()) {
        counts.set(sym, (counts.get(sym) ?? 0) + cnt * multiplier);
      }
      continue;
    }

    // Element symbol: Uppercase letter followed by optional lowercase letter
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

      const { multiplier, nextIndex } = readNumber(str, i);
      i = nextIndex;

      counts.set(symbol, (counts.get(symbol) ?? 0) + multiplier);
      continue;
    }

    return { ok: false, error: `Caractère invalide « ${ch} » dans la formule.` };
  }

  if (expectedClose) {
    return { ok: false, error: `Parenthèse « ${expectedClose} » manquante.` };
  }

  return { ok: true, counts, nextIndex: i };
}

function readNumber(str: string, startIndex: number): { multiplier: number; nextIndex: number } {
  let i = startIndex;
  while (i < str.length && str[i] >= '0' && str[i] <= '9') {
    i += 1;
  }
  if (i === startIndex) {
    return { multiplier: 1, nextIndex: startIndex };
  }
  const num = parseInt(str.slice(startIndex, i), 10);
  return { multiplier: num > 0 ? num : 1, nextIndex: i };
}
