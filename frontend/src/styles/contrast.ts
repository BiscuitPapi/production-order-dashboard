/**
 * WCAG 2.2 contrast ratio, plus the colour pairs the design uses.
 * contrast.test.ts checks every pair against the colours in base.css.
 */

/** Relative luminance of a #rrggbb colour (WCAG 2.2 definition). */
export function relativeLuminance(hex: string): number {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) {
    throw new Error(`Expected a #rrggbb colour, got "${hex}"`);
  }
  const [r, g, b] = match.slice(1).map((part) => {
    const channel = parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (lighter + 0.05) / (darker + 0.05);
}

/** Reads `--name: #rrggbb;` custom properties from a stylesheet. */
export function readColorTokens(css: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const match of css.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    const [, name, value] = match as unknown as [string, string, string];
    tokens.set(name, value.toLowerCase());
  }
  return tokens;
}

/** Normal text needs 4.5:1. UI boundaries, graphics and the focus ring need 3:1. */
export const TEXT = 4.5;
export const NON_TEXT = 3;

export interface ColorPair {
  use: string;
  foreground: string;
  background: string;
  minimum: number;
}

/** Every foreground/background pair the UI draws, by token name. */
export const COLOR_PAIRS: readonly ColorPair[] = [
  { use: 'Body text on panel', foreground: 'color-text', background: 'color-surface', minimum: TEXT },
  { use: 'Body text on page', foreground: 'color-text', background: 'color-bg', minimum: TEXT },
  { use: 'Body text on hovered row', foreground: 'color-text', background: 'color-row-hover', minimum: TEXT },
  { use: 'Muted text on panel', foreground: 'color-text-muted', background: 'color-surface', minimum: TEXT },
  { use: 'Muted text on page', foreground: 'color-text-muted', background: 'color-bg', minimum: TEXT },
  { use: 'Table header text', foreground: 'color-text-muted', background: 'color-surface-sunken', minimum: TEXT },
  { use: 'App bar title', foreground: 'color-on-shell', background: 'color-shell', minimum: TEXT },
  { use: 'App bar sign-in text and button', foreground: 'color-on-shell', background: 'color-shell', minimum: TEXT },
  { use: 'App bar button text (hover)', foreground: 'color-on-shell', background: 'color-shell-hover', minimum: TEXT },
  { use: 'App bar button border', foreground: 'color-on-shell', background: 'color-shell', minimum: NON_TEXT },
  { use: 'Focus ring on app bar', foreground: 'color-focus-on-shell', background: 'color-shell', minimum: NON_TEXT },
  { use: 'Focus ring on app bar button (hover)', foreground: 'color-focus-on-shell', background: 'color-shell-hover', minimum: NON_TEXT },
  { use: 'Primary button text', foreground: 'color-on-accent', background: 'color-accent', minimum: TEXT },
  { use: 'Primary button text (hover)', foreground: 'color-on-accent', background: 'color-accent-strong', minimum: TEXT },
  { use: 'Secondary button text and links', foreground: 'color-accent', background: 'color-surface', minimum: TEXT },
  { use: 'Secondary button text (hover)', foreground: 'color-accent-strong', background: 'color-accent-tint', minimum: TEXT },
  { use: 'Disabled button text', foreground: 'color-disabled-text', background: 'color-disabled-bg', minimum: TEXT },
  { use: 'Input and secondary button border', foreground: 'color-border-control', background: 'color-surface', minimum: NON_TEXT },
  { use: 'Error alert text', foreground: 'color-danger-text', background: 'color-danger-bg', minimum: TEXT },
  { use: 'Field error text', foreground: 'color-danger-text', background: 'color-surface', minimum: TEXT },
  { use: 'Invalid input border', foreground: 'color-danger-border', background: 'color-surface', minimum: NON_TEXT },
  { use: 'Error alert border', foreground: 'color-danger-border', background: 'color-danger-bg', minimum: NON_TEXT },
  { use: 'Pending badge text', foreground: 'status-pending-text', background: 'status-pending-bg', minimum: TEXT },
  { use: 'Pending badge mark and border', foreground: 'status-pending-mark', background: 'status-pending-bg', minimum: NON_TEXT },
  { use: 'In Progress badge text', foreground: 'status-progress-text', background: 'status-progress-bg', minimum: TEXT },
  { use: 'In Progress badge mark and border', foreground: 'status-progress-mark', background: 'status-progress-bg', minimum: NON_TEXT },
  { use: 'Completed badge text', foreground: 'status-completed-text', background: 'status-completed-bg', minimum: TEXT },
  { use: 'Completed badge mark and border', foreground: 'status-completed-mark', background: 'status-completed-bg', minimum: NON_TEXT },
  { use: 'High priority text', foreground: 'priority-high-text', background: 'priority-high-bg', minimum: TEXT },
  { use: 'Medium priority text', foreground: 'priority-medium-text', background: 'priority-medium-bg', minimum: TEXT },
  { use: 'Medium priority border', foreground: 'priority-medium-border', background: 'color-surface', minimum: NON_TEXT },
  { use: 'Low priority text on panel', foreground: 'priority-low-text', background: 'color-surface', minimum: TEXT },
  { use: 'Low priority text on hovered row', foreground: 'priority-low-text', background: 'color-row-hover', minimum: TEXT },
  { use: 'High priority badge edge on panel', foreground: 'priority-high-bg', background: 'color-surface', minimum: NON_TEXT },
  { use: 'Focus ring on panel', foreground: 'color-focus', background: 'color-surface', minimum: NON_TEXT },
  { use: 'Focus ring on page', foreground: 'color-focus', background: 'color-bg', minimum: NON_TEXT },
  { use: 'Focus ring on table header', foreground: 'color-focus', background: 'color-surface-sunken', minimum: NON_TEXT },
  { use: 'Focus ring in error alert', foreground: 'color-focus', background: 'color-danger-bg', minimum: NON_TEXT },
];
