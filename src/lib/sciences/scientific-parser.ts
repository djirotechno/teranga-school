export type ScientificSegment =
  | { type: 'text'; content: string }
  | { type: 'inline-math'; content: string }
  | { type: 'block-math'; content: string };

/**
 * Fast-path check to avoid parsing or invoking KaTeX on plain text.
 */
export function hasScientificMarkup(input: string): boolean {
  if (!input) return false;
  return input.includes('$') || input.includes('\\(') || input.includes('\\[');
}

/**
 * Parses a mixed text string containing LaTeX math / mhchem chemistry delimiters:
 * - Block math: `$$...$$` or `\[...\]`
 * - Inline math: `$...$` or `\(...\)`
 *
 * Designed to avoid false positives on currency amounts (e.g. `$ 100` or a lone `$`)
 * and respects escaped `\$` sequences.
 */
export function parseScientificText(input: string): ScientificSegment[] {
  if (!input) return [];
  if (!hasScientificMarkup(input)) {
    return [{ type: 'text', content: input }];
  }

  const segments: ScientificSegment[] = [];
  let textBuffer = '';
  let i = 0;
  const len = input.length;

  const flushText = () => {
    if (textBuffer.length > 0) {
      segments.push({ type: 'text', content: textBuffer });
      textBuffer = '';
    }
  };

  while (i < len) {
    // Escaped dollar sign `\$` -> literal `$`
    if (input[i] === '\\' && i + 1 < len && input[i + 1] === '$') {
      textBuffer += '$';
      i += 2;
      continue;
    }

    // Block math: `\[...\]`
    if (input[i] === '\\' && i + 1 < len && input[i + 1] === '[') {
      const end = input.indexOf('\\]', i + 2);
      if (end !== -1) {
        const expr = input.slice(i + 2, end).trim();
        if (expr.length > 0) {
          flushText();
          segments.push({ type: 'block-math', content: expr });
          i = end + 2;
          continue;
        }
      }
    }

    // Inline math: `\(...\)`
    if (input[i] === '\\' && i + 1 < len && input[i + 1] === '(') {
      const end = input.indexOf('\\)', i + 2);
      if (end !== -1) {
        const expr = input.slice(i + 2, end).trim();
        if (expr.length > 0) {
          flushText();
          segments.push({ type: 'inline-math', content: expr });
          i = end + 2;
          continue;
        }
      }
    }

    // Block math: `$$...$$`
    if (input[i] === '$' && i + 1 < len && input[i + 1] === '$') {
      const end = findClosingDoubleDollar(input, i + 2);
      if (end !== -1) {
        const expr = input.slice(i + 2, end).trim();
        if (expr.length > 0) {
          flushText();
          segments.push({ type: 'block-math', content: expr });
          i = end + 2;
          continue;
        }
      }
    }

    // Inline math: `$...$`
    if (input[i] === '$' && (i + 1 >= len || input[i + 1] !== '$')) {
      const nextChar = i + 1 < len ? input[i + 1] : '';
      // Avoid matching `$ 100` (space right after opening $)
      if (nextChar && nextChar !== ' ' && nextChar !== '\t' && nextChar !== '\n') {
        const end = findClosingSingleDollar(input, i + 1);
        if (end !== -1) {
          const prevChar = input[end - 1];
          // Avoid matching `100 $` (space right before closing $)
          if (prevChar !== ' ' && prevChar !== '\t' && prevChar !== '\n') {
            const expr = input.slice(i + 1, end);
            if (expr.length > 0) {
              flushText();
              segments.push({ type: 'inline-math', content: expr });
              i = end + 1;
              continue;
            }
          }
        }
      }
    }

    textBuffer += input[i];
    i += 1;
  }

  flushText();
  return segments;
}

function findClosingDoubleDollar(str: string, start: number): number {
  let i = start;
  while (i < str.length - 1) {
    if (str[i] === '\\' && str[i + 1] === '$') {
      i += 2;
      continue;
    }
    if (str[i] === '$' && str[i + 1] === '$') {
      return i;
    }
    i += 1;
  }
  return -1;
}

function findClosingSingleDollar(str: string, start: number): number {
  let i = start;
  while (i < str.length) {
    if (str[i] === '\n') {
      return -1; // Inline math does not span multiple lines
    }
    if (str[i] === '\\' && i + 1 < str.length && str[i + 1] === '$') {
      i += 2;
      continue;
    }
    if (str[i] === '$') {
      // Do not treat `$$` as a closing single `$`
      if (i + 1 < str.length && str[i + 1] === '$') {
        return -1;
      }
      return i;
    }
    i += 1;
  }
  return -1;
}
