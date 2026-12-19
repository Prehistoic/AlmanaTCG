import { games } from '../games/registry';
import type { GameModule } from '../games/types';
import type { PersistedState } from './model';

function fixRarity(game: GameModule, code: string): string {
  const mapped = game.legacyRarities?.[code] ?? code;
  return game.rarities.some((r) => r.code === mapped) ? mapped : game.defaultTarget;
}

/**
 * Brings saved rarity codes in line with the current rarity list of each game: renamed codes are
 * mapped, unknown ones fall back to the game's lowest rarity, so no owned copy is lost.
 */
export function migrateRarities(data: PersistedState): PersistedState {
  const owned: PersistedState['owned'] = {};
  const targets: PersistedState['targets'] = {};
  const lastRarity: PersistedState['lastRarity'] = {};

  for (const [gameId, cards] of Object.entries(data.owned)) {
    const game = games.find((g) => g.id === gameId);
    if (!game || game.rarities.length === 0) {
      owned[gameId] = cards;
      continue;
    }
    owned[gameId] = {};
    for (const [cardId, byRarity] of Object.entries(cards)) {
      const merged: Record<string, number> = {};
      for (const [code, qty] of Object.entries(byRarity)) {
        const fixed = fixRarity(game, code);
        merged[fixed] = (merged[fixed] ?? 0) + qty;
      }
      owned[gameId][cardId] = merged;
    }
  }
  for (const [gameId, byCard] of Object.entries(data.targets)) {
    const game = games.find((g) => g.id === gameId);
    targets[gameId] = Object.fromEntries(
      Object.entries(byCard).map(([cardId, code]) => [cardId, game ? fixRarity(game, code) : code]),
    );
  }
  for (const [gameId, code] of Object.entries(data.lastRarity)) {
    const game = games.find((g) => g.id === gameId);
    lastRarity[gameId] = game ? fixRarity(game, code) : code;
  }
  return { ...data, owned, targets, lastRarity };
}
