import { describe, expect, it } from 'vitest';
import { hasRarities, NO_RARITY, rarityOrder, type GameModule } from './types';

const game = (rarities: { code: string }[]) => ({ rarities }) as unknown as GameModule;

describe('rarities of a game', () => {
  it('lists the codes of a game with rarities, lowest first', () => {
    const g = game([{ code: 'C' }, { code: 'R' }]);
    expect(hasRarities(g)).toBe(true);
    expect(rarityOrder(g)).toEqual(['C', 'R']);
  });
  it('has the single implicit rarity when rarity does not matter', () => {
    const g = game([]);
    expect(hasRarities(g)).toBe(false);
    expect(rarityOrder(g)).toEqual([NO_RARITY]);
  });
});
