'use client';

import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/contrib/mhchem';
import { hasScientificMarkup, parseScientificText } from '@/lib/sciences/scientific-parser';

interface ScientificTextProps {
  text: string | null | undefined;
  className?: string;
  as?: 'span' | 'div' | 'p';
}

function renderLatexToHtml(expression: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expression, {
      displayMode,
      trust: false,
      throwOnError: false,
      strict: 'ignore',
      maxSize: 20,
      maxExpand: 100,
    });
  } catch {
    return expression;
  }
}

/**
 * Renders plain text mixed with inline (`$...$`, `\(...\)`) and display (`$$...$$`, `\[...\]`)
 * math and chemistry (`\ce{...}`) expressions safely using KaTeX + mhchem.
 *
 * Plain text segments are always rendered as React text nodes (anti-XSS).
 */
export function ScientificText({ text, className, as = 'span' }: ScientificTextProps) {
  const safeText = text ?? '';

  const rendered = useMemo(() => {
    if (!hasScientificMarkup(safeText)) {
      return null;
    }

    const segments = parseScientificText(safeText);
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
      }

      const html = renderLatexToHtml(seg.content, seg.type === 'block-math');
      if (seg.type === 'block-math') {
        return (
          <span
            key={idx}
            className="block my-2 overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      }

      return (
        <span
          key={idx}
          className="inline-block align-baseline"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    });
  }, [safeText]);

  const Wrapper = as;

  if (!rendered) {
    return <Wrapper className={className}>{safeText}</Wrapper>;
  }

  return <Wrapper className={className}>{rendered}</Wrapper>;
}

export default ScientificText;
