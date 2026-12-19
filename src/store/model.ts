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
  lastRarity: Record<string, string>;
}

export const emptyState = (): PersistedState => ({
  version: 1,
  groups: [],
  decks: [],
  owned: {},
  targets: {},
  scenarios: {},
  lastRarity: {},
});

export const defaultScenario = (): Scenario => ({ mode: 'all', n: 2, disabledDeckIds: [] });

export function toBuildMode(s: Scenario): BuildMode {
  return s.mode === 'all' ? { kind: 'all' } : { kind: s.mode, n: Math.max(1, Math.floor(s.n)) };
}

export function deckCardTotals(deck: Deck): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const section of Object.values(deck.sections)) {
    for (const [card, qty] of Object.entries(section)) totals[card] = (totals[card] ?? 0) + qty;
  }
  return totals;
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
    typeof v.scenarios === 'object' &&
    typeof v.lastRarity === 'object'
  );
}
