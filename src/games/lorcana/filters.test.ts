import { describe, expect, it } from 'vitest';
import { lorcana } from './index';

describe('Lorcana filters', () => {
  const kinds = Object.fromEntries(lorcana.filters.map(({ key, kind }) => [key, kind]));

  it('has a free-text cost filter', () => {
    expect(kinds.cost).toBe('text');
  });

  it('has no set filter', () => {
    expect('set' in kinds).toBe(false);
  });
});
