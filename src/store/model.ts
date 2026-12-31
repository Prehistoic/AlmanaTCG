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
  /** Per-group deck counts (by group id, `UNGROUPED` for no group) that override `n` in per-group mode. */
  groupCounts?: Record<string, number>;
}

/** Choices of the number of cards per page in the collection and the buy list. */
export const COLLECTION_PAGE_SIZES = [25, 50, 100, 200] as const;
export const DEFAULT_COLLECTION_PAGE_SIZE = 50;

/** Choices of the size of the row content in the lists, in percent. */
export const ROW_SCALES = [50, 75, 100, 125, 150] as const;
export const DEFAULT_ROW_SCALE = 100;

/** The screens that have their own display settings. */
export type ListScreen = 'collection' | 'buylist';

export interface Settings {
  /** Cards shown per page in the collection list. */
  collectionPageSize: number;
  /** Cards shown per page in the buy list. */
  buyListPageSize: number;
  /** Size of the row content in the collection, in percent (100 = default). */
  collectionRowScale: number;
  /** Size of the row content in the buy list, in percent (100 = default). */
  buyListRowScale: number;
}

/** The settings key of each screen's page size and row size. */
export const SETTING_KEYS = {
  collection: { pageSize: 'collectionPageSize', rowScale: 'collectionRowScale' },
  buylist: { pageSize: 'buyListPageSize', rowScale: 'buyListRowScale' },
} as const;

export const defaultSettings = (): Settings => ({
  collectionPageSize: DEFAULT_COLLECTION_PAGE_SIZE,
  buyListPageSize: DEFAULT_COLLECTION_PAGE_SIZE,
  collectionRowScale: DEFAULT_ROW_SCALE,
  buyListRowScale: DEFAULT_ROW_SCALE,
});

const cleanPageSize = (value: unknown): number =>
  COLLECTION_PAGE_SIZES.find((n) => n === value) ?? DEFAULT_COLLECTION_PAGE_SIZE;

/** An offered row size; anything else falls back to the default. */
export const cleanRowScale = (value: unknown): number =>
  ROW_SCALES.find((n) => n === value) ?? DEFAULT_ROW_SCALE;

/** Stored settings are not trusted: anything that is not an offered value falls back. */
export function cleanSettings(value: unknown): Settings {
  const stored = value as Partial<Record<keyof Settings, unknown>> | null | undefined;
  return {
    collectionPageSize: cleanPageSize(stored?.collectionPageSize),
    buyListPageSize: cleanPageSize(stored?.buyListPageSize),
    collectionRowScale: cleanRowScale(stored?.collectionRowScale),
    buyListRowScale: cleanRowScale(stored?.buyListRowScale),
  };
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
  settings: Settings;
}

export const emptyState = (): PersistedState => ({
  version: 1,
  groups: [],
  decks: [],
  owned: {},
  targets: {},
  scenarios: {},
  settings: defaultSettings(),
});

export const defaultScenario = (): Scenario => ({ mode: 'all', n: 2, disabledDeckIds: [] });

/** Keeps only the whole, non-negative counts (stored data is not trusted). */
function cleanCounts(counts: Record<string, number> | undefined): Record<string, number> {
  return Object.fromEntries(
    Object.entries(counts ?? {}).filter(([, n]) => Number.isInteger(n) && n >= 0),
  );
}

export function toBuildMode(s: Scenario): BuildMode {
  if (s.mode === 'all') return { kind: 'all' };
  const n = Math.max(1, Math.floor(s.n));
  if (s.mode === 'any') return { kind: 'any', n };
  return { kind: 'perGroup', n, counts: cleanCounts(s.groupCounts) };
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

/**
 * Moves a group into the slot of another group of the same game: it ends up where the target was,
 * and the groups in between shift by one. The list is returned unchanged when the move is not valid.
 */
export function moveGroup(groups: readonly Group[], id: string, targetId: string): Group[] {
  const moved = groups.find((g) => g.id === id);
  const target = groups.find((g) => g.id === targetId);
  if (!moved || !target || id === targetId || moved.game !== target.game) return [...groups];
  const without = groups.filter((g) => g.id !== id);
  const at = without.findIndex((g) => g.id === targetId);
  const after = groups.indexOf(moved) < groups.indexOf(target);
  without.splice(after ? at + 1 : at, 0, moved);
  return without;
}

/** Moves a group one place up (-1) or down (1) among the groups of its game. */
export function shiftGroup(groups: readonly Group[], id: string, step: -1 | 1): Group[] {
  const moved = groups.find((g) => g.id === id);
  if (!moved) return [...groups];
  const siblings = groups.filter((g) => g.game === moved.game);
  const neighbour = siblings[siblings.indexOf(moved) + step];
  return neighbour ? moveGroup(groups, id, neighbour.id) : [...groups];
}

/** Ids of the decks of a game in the order of the deck list: group by group, ungrouped last. */
export function deckOrder(groups: readonly Group[], decks: readonly Deck[]): string[] {
  const buckets = groupDecks(groups, decks);
  return (buckets.length ? buckets.flatMap((b) => b.decks) : decks).map((d) => d.id);
}

/** The deck before (-1) or after (1) the given one in `order`; undefined at the ends or if unknown. */
export function adjacentDeck(
  order: readonly string[],
  id: string,
  step: -1 | 1,
): string | undefined {
  const at = order.indexOf(id);
  return at < 0 ? undefined : order[at + step];
}
