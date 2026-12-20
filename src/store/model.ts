import type { DeckSections } from '../games/types';
import type { BuildMode } from '../core/types';

export interface Group {
  id: string;
  game: string;
  name: string;
}

export interface Deck {
  id: string;
  game: string;
  name: string;
  groupId: string | null;
  /** Card shown as the deck picture; the first card of the main section when unset. */
  coverId?: string;
  /** How the deck is built (a `Ruleset` id); the game's first ruleset when unset. */
  ruleset?: string;
  sections: DeckSections;
  updatedAt: number;
}

export interface Scenario {
  mode: BuildMode['kind'];
  n: number;
  /** Decks switched off for the buy list (new decks are enabled by default). */
  disabledDeckIds: string[];
}

export interface PersistedState {
  version: 1;
  groups: Group[];
  decks: Deck[];
  /** game -> card id -> rarity -> qty */
  owned: Record<string, Record<string, Record<string, number>>>;
  /** game -> card id -> target rarity */
  targets: Record<string, Record<string, string>>;
  scenarios: Record<string, Scenario>;
}

export const emptyState = (): PersistedState => ({
  version: 1,
  groups: [],
  decks: [],
  owned: {},
  targets: {},
  scenarios: {},
});

export const defaultScenario = (): Scenario => ({ mode: 'all', n: 2, disabledDeckIds: [] });

export function toBuildMode(s: Scenario): BuildMode {
  return s.mode === 'all' ? { kind: 'all' } : { kind: s.mode, n: Math.max(1, Math.floor(s.n)) };
}

export function isPersistedState(value: unknown): value is PersistedState {
  const v = value as Partial<PersistedState> | null;
  return (
    !!v &&
    v.version === 1 &&
    Array.isArray(v.groups) &&
    Array.isArray(v.decks) &&
    typeof v.owned === 'object' &&
    typeof v.targets === 'object' &&
    typeof v.scenarios === 'object'
  );
}

/** The items (decks, groups) that belong to one game. */
export const forGame = <T extends { game: string }>(items: readonly T[], game: string): T[] =>
  items.filter((i) => i.game === game);

export interface DeckBucket {
  /** Null for decks that belong to no group. */
  group: Group | null;
  decks: Deck[];
}

/** Decks split by group, with an ungrouped bucket last. Empty when the game has no groups. */
export function groupDecks(groups: readonly Group[], decks: readonly Deck[]): DeckBucket[] {
  if (!groups.length) return [];
  return [
    ...groups.map((group) => ({ group, decks: decks.filter((d) => d.groupId === group.id) })),
    { group: null, decks: decks.filter((d) => !d.groupId) },
  ];
}
