import { describe, expect, it } from 'vitest';
import { games } from './registry';
import { parseImport } from './import';
import { buildIndex, type Card } from './types';

const card = (name: string): Card => ({
  id: name,
  name,
  category: 'x',
  typeLine: '',
  text: '',
  imageUrl: '',
  attrs: {},
  subtypes: [],
  section: 'main',
});

describe('import examples', () => {
  const available = games.flatMap((g) => (g.available ? [g] : []));

  it('exist for every game', () => {
    for (const g of available) expect(g.importExample, g.id).toBeTruthy();
  });

  it('are in a format the game accepts: every card line is understood', () => {
    for (const g of available) {
      // Only the plain "3x Name" lines are checked; JSON or prose in the example is skipped.
      const lines = (g.importExample ?? '').split('\n').filter((l) => /^\d+x?\s+\S/.test(l));
      const names = lines.map((l) => l.replace(/^\d+x?\s+/, '').trim());
      const result = parseImport(g, buildIndex(names.map(card)), lines.join('\n'));
      expect(result.unknown, g.id).toEqual([]);
      const total = Object.values(result.sections).reduce(
        (n, s) => n + Object.values(s).reduce((a, b) => a + b, 0),
        0,
      );
      expect(total, g.id).toBe(lines.reduce((n, l) => n + Number(/^\d+/.exec(l)?.[0]), 0));
    }
  });
});
