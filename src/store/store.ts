import { create } from 'zustand';
import { addOwned, applyTargets, type OwnedEntry } from '../core/collectionCsv';
import { getKV } from '../storage/kv';
import { getGame } from '../games/registry';
import { readSavedState, STATE_KEY } from './migrate';
import { clearBackup, restoreAfterFailedUpdate } from '../update/safety';
import { buildIndex, type Card, type CardIndex } from '../games/types';
import {
  cleanSettings,
  SETTING_KEYS,
  defaultScenario,
  emptyState,
  moveGroup,
  shiftGroup,
  type Deck,
  type ListScreen,
  type PersistedState,
  type Scenario,
} from './model';

export type Route =
  | { name: 'home' }
  | { name: 'hub'; game: string }
  | { name: 'decks'; game: string }
  | { name: 'builder'; game: string; deckId: string | null }
  | { name: 'collection'; game: string }
  | { name: 'buylist'; game: string };

export type CardsStatus = 'idle' | 'loading' | 'syncing' | 'ready' | 'error';
export interface CardsState {
  status: CardsStatus;
  cards: Card[];
  index: CardIndex;
  syncedAt?: number;
  version?: string;
  error?: string;
}

interface StoredCards {
  cards: Card[];
  syncedAt: number;
  version?: string;
  schemaVersion?: number;
}

const CHECK_INTERVAL_MS = 10 * 60 * 1000;
const lastChecked = new Map<string, number>();
const cardsKey = (game: string) => `cards:${game}`;
export const emptyCards = (): CardsState => ({ status: 'idle', cards: [], index: buildIndex([]) });
export const newId = () => crypto.randomUUID();

interface AppStore {
  route: Route;
  loaded: boolean;
  /** Set when the saved data cannot be read; the data is then left untouched and never saved over. */
  dataError?: string;
  /** The saved data was unreadable after an update and the pre-update backup was put back. */
  restoredFromBackup: boolean;
  data: PersistedState;
  cards: Record<string, CardsState>;
  navigate(route: Route): void;
  /** A card the Collection should show when it opens (set by `openInCollection`, taken once). */
  collectionRequest: { game: string; cardId: string } | null;
  /** Opens the Collection of the game on this card: its row if owned, else the add search. */
  openInCollection(game: string, cardId: string): void;
  /** Takes the pending request for the game, so it is applied only once. */
  takeCollectionRequest(game: string): string | null;
  init(): Promise<void>;
  loadCards(game: string): Promise<void>;
  syncCards(game: string): Promise<void>;
  /** Downloads again only if the remote database version changed (throttled). */
  checkUpdate(game: string): Promise<void>;
  update(mutator: (draft: PersistedState) => PersistedState): void;
  saveDeck(deck: Deck): void;
  deleteDeck(id: string): void;
  addGroup(game: string, name: string): string;
  renameGroup(id: string, name: string): void;
  deleteGroup(id: string): void;
  /** Puts a group in the slot of another group of the same game. */
  moveGroup(id: string, targetId: string): void;
  /** Moves a group one place up (-1) or down (1) among the groups of its game. */
  shiftGroup(id: string, step: -1 | 1): void;
  setOwned(game: string, cardId: string, rarity: string, qty: number): void;
  /**
   * Adds one copy of a card. A card owned for the first time, with no target of its own yet,
   * gets the rarity of that copy as its target (in games that have rarities).
   */
  addCopy(game: string, cardId: string, rarity: string): void;
  /** Adds the entries to the owned quantities of a game (existing quantities are kept) and sets the targets they give. */
  addOwnedEntries(game: string, entries: readonly OwnedEntry[]): void;
  /** Removes every owned entry and every target of a game; other games are not touched. */
  clearCollection(game: string): void;
  setTarget(game: string, cardId: string, rarity: string): void;
  setScenario(game: string, patch: Partial<Scenario>): void;
  setPageSize(screen: ListScreen, size: number): void;
  setRowScale(screen: ListScreen, percent: number): void;
}

const SAVE_DELAY_MS = 1000;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let unsaved: PersistedState | undefined;

/** Writes pending changes now (also called when the window is hidden or closed). */
export function flushSave(): Promise<void> {
  clearTimeout(saveTimer);
  const data = unsaved;
  unsaved = undefined;
  if (!data) return Promise.resolve();
  return getKV()
    .set(STATE_KEY, data)
    .catch((e) => console.error('Failed to persist state', e));
}

function scheduleSave(data: PersistedState) {
  unsaved = data;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushSave(), SAVE_DELAY_MS);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => void flushSave());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushSave();
  });
}

export const useStore = create<AppStore>((set, get) => ({
  route: { name: 'home' },
  loaded: false,
  restoredFromBackup: false,
  data: emptyState(),
  cards: {},

  navigate: (route) => set({ route }),
  collectionRequest: null,
  openInCollection: (game, cardId) =>
    set({ route: { name: 'collection', game }, collectionRequest: { game, cardId } }),
  takeCollectionRequest(game) {
    const request = get().collectionRequest;
    if (!request) return null;
    set({ collectionRequest: null });
    return request.game === game ? request.cardId : null;
  },

  async init() {
    const kv = getKV();
    let result = readSavedState(await kv.get<unknown>(STATE_KEY));
    let restoredFromBackup = false;
    if (!result.ok) {
      const data = await restoreAfterFailedUpdate(kv);
      if (data) {
        result = { ok: true, data };
        restoredFromBackup = true;
      }
    }
    if (!result.ok) return set({ dataError: result.reason, loaded: true });
    // The app started and read its data: the pre-update backup is no longer needed.
    await clearBackup(kv).catch((e) => console.warn('Could not remove the update backup', e));
    set({ data: result.data, loaded: true, restoredFromBackup });
  },

  async loadCards(game) {
    const current = get().cards[game];
    if (current && current.status !== 'idle' && current.status !== 'error') return;
    set((s) => ({ cards: { ...s.cards, [game]: { ...emptyCards(), status: 'loading' } } }));
    try {
      const stored = await getKV().get<StoredCards>(cardsKey(game));
      if (stored) {
        const { enrich, cardSchemaVersion } = getGame(game);
        if (enrich && stored.schemaVersion !== cardSchemaVersion) {
          stored.cards = stored.cards.map(enrich);
          stored.schemaVersion = cardSchemaVersion;
          void getKV()
            .set(cardsKey(game), stored)
            .catch((e) => console.warn(`Could not update the cached ${game} cards`, e));
        }
        set((s) => ({
          cards: {
            ...s.cards,
            [game]: {
              status: 'ready',
              cards: stored.cards,
              index: buildIndex(stored.cards),
              syncedAt: stored.syncedAt,
              version: stored.version,
            },
          },
        }));
        void get().checkUpdate(game);
      } else {
        set((s) => ({ cards: { ...s.cards, [game]: emptyCards() } }));
        await get().syncCards(game);
      }
    } catch (e) {
      set((s) => ({
        cards: { ...s.cards, [game]: { ...emptyCards(), status: 'error', error: String(e) } },
      }));
    }
  },

  async syncCards(game) {
    const source = getGame(game).syncCards;
    if (!source) return;
    const previous = get().cards[game] ?? emptyCards();
    set((s) => ({
      cards: { ...s.cards, [game]: { ...previous, status: 'syncing', error: undefined } },
    }));
    try {
      const { cards, version } = await source();
      const syncedAt = Date.now();
      await getKV().set(cardsKey(game), {
        cards,
        syncedAt,
        version,
        schemaVersion: getGame(game).cardSchemaVersion,
      } satisfies StoredCards);
      lastChecked.set(game, Date.now());
      set((s) => ({
        cards: {
          ...s.cards,
          [game]: { status: 'ready', cards, index: buildIndex(cards), syncedAt, version },
        },
      }));
    } catch (e) {
      set((s) => ({
        cards: {
          ...s.cards,
          [game]: {
            ...previous,
            status: previous.cards.length ? 'ready' : 'error',
            error: String(e),
          },
        },
      }));
    }
  },

  async checkUpdate(game) {
    const check = getGame(game).checkVersion;
    const current = get().cards[game];
    if (!check || !current || current.status !== 'ready') return;
    const last = lastChecked.get(game);
    if (last !== undefined && Date.now() - last < CHECK_INTERVAL_MS) return;
    lastChecked.set(game, Date.now());
    try {
      const remote = await check();
      if (remote !== current.version) await get().syncCards(game);
    } catch (e) {
      console.warn(`Card database update check failed for ${game}`, e);
    }
  },

  update(mutator) {
    if (get().dataError) return;
    const data = mutator(get().data);
    set({ data });
    scheduleSave(data);
  },

  saveDeck(deck) {
    get().update((d) => {
      const saved = { ...deck, updatedAt: Date.now() };
      const exists = d.decks.some((x) => x.id === deck.id);
      return {
        ...d,
        decks: exists ? d.decks.map((x) => (x.id === deck.id ? saved : x)) : [...d.decks, saved],
      };
    });
  },

  deleteDeck(id) {
    get().update((d) => ({
      ...d,
      decks: d.decks.filter((x) => x.id !== id),
      scenarios: Object.fromEntries(
        Object.entries(d.scenarios).map(([g, s]) => [
          g,
          { ...s, disabledDeckIds: s.disabledDeckIds.filter((x) => x !== id) },
        ]),
      ),
    }));
  },

  addGroup(game, name) {
    const id = newId();
    get().update((d) => ({ ...d, groups: [...d.groups, { id, game, name }] }));
    return id;
  },

  renameGroup(id, name) {
    get().update((d) => ({
      ...d,
      groups: d.groups.map((g) => (g.id === id ? { ...g, name } : g)),
    }));
  },

  deleteGroup(id) {
    get().update((d) => ({
      ...d,
      groups: d.groups.filter((g) => g.id !== id),
      decks: d.decks.map((x) => (x.groupId === id ? { ...x, groupId: null } : x)),
    }));
  },

  moveGroup(id, targetId) {
    get().update((d) => ({ ...d, groups: moveGroup(d.groups, id, targetId) }));
  },

  shiftGroup(id, step) {
    get().update((d) => ({ ...d, groups: shiftGroup(d.groups, id, step) }));
  },

  setOwned(game, cardId, rarity, qty) {
    get().update((d) => {
      const gameOwned = { ...(d.owned[game] ?? {}) };
      const card = { ...(gameOwned[cardId] ?? {}) };
      if (qty <= 0) delete card[rarity];
      else card[rarity] = qty;
      const gone = Object.keys(card).length === 0;
      if (gone) delete gameOwned[cardId];
      else gameOwned[cardId] = card;
      const owned = { ...d.owned, [game]: gameOwned };
      if (!gone || !d.targets[game]?.[cardId]) return { ...d, owned };
      const gameTargets = { ...d.targets[game] };
      delete gameTargets[cardId];
      return { ...d, owned, targets: { ...d.targets, [game]: gameTargets } };
    });
  },

  addCopy(game, cardId, rarity) {
    const { data, setOwned, setTarget } = get();
    const copies = data.owned[game]?.[cardId];
    if (!copies && rarity && !data.targets[game]?.[cardId]) setTarget(game, cardId, rarity);
    setOwned(game, cardId, rarity, (copies?.[rarity] ?? 0) + 1);
  },

  addOwnedEntries(game, entries) {
    get().update((d) => ({
      ...d,
      owned: { ...d.owned, [game]: addOwned(d.owned[game] ?? {}, entries) },
      targets: { ...d.targets, [game]: applyTargets(d.targets[game] ?? {}, entries) },
    }));
  },

  clearCollection(game) {
    get().update((d) => ({
      ...d,
      owned: { ...d.owned, [game]: {} },
      targets: { ...d.targets, [game]: {} },
    }));
  },

  setTarget(game, cardId, rarity) {
    get().update((d) => ({
      ...d,
      targets: { ...d.targets, [game]: { ...(d.targets[game] ?? {}), [cardId]: rarity } },
    }));
  },

  setPageSize(screen, size) {
    get().update((d) => ({
      ...d,
      settings: cleanSettings({ ...d.settings, [SETTING_KEYS[screen].pageSize]: size }),
    }));
  },

  setRowScale(screen, percent) {
    get().update((d) => ({
      ...d,
      settings: cleanSettings({ ...d.settings, [SETTING_KEYS[screen].rowScale]: percent }),
    }));
  },

  setScenario(game, patch) {
    get().update((d) => ({
      ...d,
      scenarios: {
        ...d.scenarios,
        [game]: { ...selectScenario(d, game), ...patch },
      },
    }));
  },
}));

const DEFAULT_SCENARIO = defaultScenario();

/** The scenario of a game; the default one is a shared constant so selectors stay stable. */
export function selectScenario(data: PersistedState, game: string): Scenario {
  return data.scenarios[game] ?? DEFAULT_SCENARIO;
}
