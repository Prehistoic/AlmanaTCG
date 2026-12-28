import { describe, expect, it } from 'vitest';
import { games } from './registry';

describe('game list', () => {
  it('shows the games that are not available yet after the ones that are', () => {
    const flags = games.map((g) => g.available);
    expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)));
    expect(flags.at(-1)).toBe(false);
  });

  it('labels every deck format with its data format name only', () => {
    for (const game of games) {
      if (!game.available) continue;
      for (const format of game.formats) expect(format.label).not.toContain('(copy)');
    }
  });
});
