import { findGame } from '../games/registry';
import type { GameModule } from '../games/types';
import { cleanSettings, emptyState, isPersistedState, type PersistedState } from './model';

/** Storage key of the persisted state. */
export const STATE_KEY = 'state';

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

  for (const [gameId, cards] of Object.entries(data.owned)) {
    const game = findGame(gameId);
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
    const game = findGame(gameId);
    targets[gameId] = Object.fromEntries(
      Object.entries(byCard).map(([cardId, code]) => [cardId, game ? fixRarity(game, code) : code]),
    );
  }
  return { ...data, owned, targets };
}

/**
 * Removes what a removed card left behind: quantities of 0 or less, cards without any quantity and
 * targets of cards that are not owned. Decks, groups and settings are not touched.
 */
export function cleanCollection(data: PersistedState): PersistedState {
  const owned: PersistedState['owned'] = {};
  const targets: PersistedState['targets'] = {};

  for (const [gameId, cards] of Object.entries(data.owned)) {
    owned[gameId] = {};
    for (const [cardId, byRarity] of Object.entries(cards)) {
      const kept = Object.fromEntries(Object.entries(byRarity).filter(([, qty]) => qty > 0));
      if (Object.keys(kept).length > 0) owned[gameId][cardId] = kept;
    }
  }
  for (const [gameId, byCard] of Object.entries(data.targets)) {
    targets[gameId] = Object.fromEntries(
      Object.entries(byCard).filter(([cardId]) => owned[gameId]?.[cardId]),
    );
  }
  return { ...data, owned, targets };
}

/** Validates stored or imported data, fills fields added since it was saved and migrates rarities. */
export function loadState(raw: unknown): PersistedState | undefined {
  return isPersistedState(raw)
    ? cleanCollection(
        migrateRarities({ ...emptyState(), ...raw, settings: cleanSettings(raw.settings) }),
      )
    : undefined;
}

export type SavedStateResult = { ok: true; data: PersistedState } | { ok: false; reason: string };

/**
 * Reads the state found in storage. Nothing stored is a fresh start; stored data that cannot be
 * read (for example written by a newer version) is reported so that it is never overwritten.
 */
export function readSavedState(raw: unknown): SavedStateResult {
  if (raw === undefined || raw === null) return { ok: true, data: emptyState() };
  const data = loadState(raw);
  if (data) return { ok: true, data };
  const version = (raw as { version?: unknown }).version;
  if (typeof version === 'number' && version > emptyState().version)
    return {
      ok: false,
      reason: `Your saved data was written by a newer version of AlmanaTCG (data version ${version}). Update the app to open it.`,
    };
  return { ok: false, reason: 'Your saved data is not readable by this version of AlmanaTCG.' };
}
