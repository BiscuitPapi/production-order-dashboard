// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// jsdom has no layout, so these check the rules themselves. Rendered sizes were
// measured in Chrome at 320, 375, 768 and 1280px (see docs/accessibility.md).
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const baseCss = read('./base.css');
const formSfc = read('../components/CreateOrderForm.vue');

/** The declarations of the first rule whose selector list is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match?.[1]) {
    throw new Error(`No rule for "${selector}"`);
  }
  return match[1];
}

describe('base styles', () => {
  it('keeps the browser base size (16px by default)', () => {
    expect(rule(baseCss, 'html')).toMatch(/font-size:\s*100%/);
    expect(rule(baseCss, 'body')).toMatch(/font-size:\s*var\(--text-md\)/);
    expect(baseCss).toMatch(/--text-md:\s*1rem;/);
  });

  it('draws a visible focus ring on every focusable element', () => {
    expect(rule(baseCss, ':focus-visible')).toMatch(/outline:\s*var\(--focus-ring\)/);
    expect(baseCss).toMatch(/--focus-ring:\s*3px solid var\(--color-focus\);/);
  });

  it('keeps the ring on inputs while any inner part has focus (date picker button)', () => {
    expect(rule(baseCss, 'input:focus-within')).toMatch(/outline:\s*var\(--focus-ring\)/);
  });
});

describe('touch targets', () => {
  it('sets the control height to 44px', () => {
    expect(baseCss).toMatch(/--control-height:\s*44px;/);
  });

  it('makes every button at least 44 by 44', () => {
    const btn = rule(baseCss, '.btn');
    expect(btn).toMatch(/min-height:\s*var\(--control-height\)/);
    expect(btn).toMatch(/min-width:\s*var\(--control-height\)/);
  });

  it('makes form inputs at least 44px high', () => {
    expect(rule(formSfc, 'input')).toMatch(/min-height:\s*var\(--control-height\)/);
  });
});

describe('reduced motion', () => {
  it('turns off transitions and animations when the user asks', () => {
    const block = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(baseCss)?.[1];
    expect(block).toBeDefined();
    expect(block).toMatch(/transition-duration:\s*0\.01ms !important/);
    expect(block).toMatch(/animation-duration:\s*0\.01ms !important/);
    expect(block).toMatch(/scroll-behavior:\s*auto !important/);
    // The 1px press nudge on buttons is motion too.
    expect(block).toMatch(/\.btn:active\s*\{\s*transform:\s*none;/);
  });
});
