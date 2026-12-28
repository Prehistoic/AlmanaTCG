import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

/** Colour value of a custom property, or of a declaration, as 0-255 channels. */
function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance. */
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

function declared(selector: string, property: string): string {
  const block = new RegExp(`${selector.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  const value = new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`).exec(block ?? '')?.[1];
  if (!value) throw new Error(`${selector} has no ${property}`);
  const variable = /^var\((--[\w-]+)\)$/.exec(value.trim())?.[1];
  return variable ? declared(':root', variable) : value.trim();
}

describe('deck image button', () => {
  it('has readable text in both states (WCAG AA, 4.5:1)', () => {
    expect(
      contrast(declared('button.deck-image', 'background'), declared('button.deck-image', 'color')),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(
        declared('button.deck-image.active', 'background'),
        declared('button.deck-image.active', 'color'),
      ),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
