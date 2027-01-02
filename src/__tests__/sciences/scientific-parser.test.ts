import { describe, it, expect } from 'vitest';
import {
  hasScientificMarkup,
  parseScientificText,
} from '@/lib/sciences/scientific-parser';

describe('scientific-parser', () => {
  it('returns plain text fast-path when no delimiters are present', () => {
    const text = 'Bonjour, calculez la dérivée de la fonction pour 1 500 FCFA.';
    expect(hasScientificMarkup(text)).toBe(false);
    expect(parseScientificText(text)).toEqual([{ type: 'text', content: text }]);
  });

  it('parses inline $...$ math and mhchem chemistry expressions', () => {
    const input = 'Soit $f(x) = x^2 + 1$ et $\\ce{H2SO4 + 2NaOH -> Na2SO4 + 2H2O}$.';
    expect(parseScientificText(input)).toEqual([
      { type: 'text', content: 'Soit ' },
      { type: 'inline-math', content: 'f(x) = x^2 + 1' },
      { type: 'text', content: ' et ' },
      { type: 'inline-math', content: '\\ce{H2SO4 + 2NaOH -> Na2SO4 + 2H2O}' },
      { type: 'text', content: '.' },
    ]);
  });

  it('parses block $$...$$ and \\[...\\] expressions', () => {
    const input = 'Intégrale :\n$$\\int_0^1 e^x dx = e - 1$$\nFin.';
    expect(parseScientificText(input)).toEqual([
      { type: 'text', content: 'Intégrale :\n' },
      { type: 'block-math', content: '\\int_0^1 e^x dx = e - 1' },
      { type: 'text', content: '\nFin.' },
    ]);

    const bracketInput = 'Formule : \\[E = mc^2\\]';
    expect(parseScientificText(bracketInput)).toEqual([
      { type: 'text', content: 'Formule : ' },
      { type: 'block-math', content: 'E = mc^2' },
    ]);
  });

  it('parses \\(...\\) inline expressions', () => {
    const input = 'Angle \\(\\theta = \\frac{\\pi}{3}\\) radians.';
    expect(parseScientificText(input)).toEqual([
      { type: 'text', content: 'Angle ' },
      { type: 'inline-math', content: '\\theta = \\frac{\\pi}{3}' },
      { type: 'text', content: ' radians.' },
    ]);
  });

  it('avoids false positives on currency signs and escaped dollars', () => {
    expect(parseScientificText('Le prix est $ 100 ou 200 $ environ.')).toEqual([
      { type: 'text', content: 'Le prix est $ 100 ou 200 $ environ.' },
    ]);

    expect(parseScientificText('Coût : \\$10 et formule $x+1$.')).toEqual([
      { type: 'text', content: 'Coût : $10 et formule ' },
      { type: 'inline-math', content: 'x+1' },
      { type: 'text', content: '.' },
    ]);
  });
});
