// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COLOR_PAIRS, contrastRatio, readColorTokens, relativeLuminance } from './contrast';

// Read the file itself: Vitest replaces CSS imports with empty strings.
const baseCss = readFileSync(new URL('./base.css', import.meta.url), 'utf8');
const tokens = readColorTokens(baseCss);

function color(name: string): string {
  const value = tokens.get(name);
  if (!value) {
    throw new Error(`base.css has no colour token --${name}`);
  }
  return value;
}

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000000')).toBe(0);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    // #767676 on white is the well-known 4.54:1 grey.
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#1f5ea8', '#ffffff')).toBe(contrastRatio('#ffffff', '#1f5ea8'));
  });
});

describe('design token contrast (WCAG AA)', () => {
  // The ratio is in each test name, so `npx vitest run --reporter=verbose` lists them.
  it.each(
    COLOR_PAIRS.map((pair) => {
      const foreground = color(pair.foreground);
      const background = color(pair.background);
      const ratio = contrastRatio(foreground, background);
      return { ...pair, fg: foreground, bg: background, ratio: ratio.toFixed(2) };
    }),
  )('$use: $fg on $bg is $ratio:1 (needs $minimum:1)', ({ fg, bg, minimum }) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(minimum);
  });
});
