import { beforeEach, describe, expect, it, vi } from 'vitest';
import { yugioh } from '../games/yugioh';
import type { Card } from '../games/types';
import { setKV, type KV } from '../storage/kv';
import { emptyState } from './model';
import { flushSave, useStore } from './store';

const card = (name: string): Card => ({
  id: name,
  name,
  category: 'Monster',
  typeLine: 'Effect Monster',
  text: '',
  imageUrl: '',
  attrs: {},
  externalIds: { passcode: [1] },
  subtypes: ['Effect'],
  section: 'main',
});

function memoryKV(initial: Record<string, unknown> = {}): KV {
  const data = new Map(Object.entries(initial));
  return {
    get: async <T>(k: string) => data.get(k) as T | undefined,
    set: async (k, v) => void data.set(k, v),
  };
}

describe('card database sync', () => {
  beforeEach(() => {
    useStore.setState({ cards: {} });
    vi.restoreAllMocks();
  });

  it('downloads on first open and stores the version', async () => {
    const kv = memoryKV();
    setKV(kv);
    const sync = vi
      .spyOn(yugioh, 'syncCards')
      .mockResolvedValue({ cards: [card('A')], version: '1' });
    vi.spyOn(yugioh, 'checkVersion').mockResolvedValue('1');
    await useStore.getState().loadCards('yugioh');
    expect(sync).toHaveBeenCalledTimes(1);
    expect(useStore.getState().cards.yugioh).toMatchObject({ status: 'ready', version: '1' });
    expect(await kv.get('cards:yugioh')).toMatchObject({ version: '1' });
  });

  it('uses the cache and only re-downloads when the remote version changed', async () => {
    // The update check is throttled per session; move the clock past the interval.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60 * 1000 });
    setKV(memoryKV({ 'cards:yugioh': { cards: [card('A')], syncedAt: 1, version: '1' } }));
    const sync = vi
      .spyOn(yugioh, 'syncCards')
      .mockResolvedValue({ cards: [card('A'), card('B')], version: '2' });
    vi.spyOn(yugioh, 'checkVersion').mockResolvedValue('2');
    await useStore.getState().loadCards('yugioh');
    await vi.waitFor(() => expect(sync).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(useStore.getState().cards.yugioh.cards).toHaveLength(2));
    expect(useStore.getState().cards.yugioh.version).toBe('2');
    vi.useRealTimers();
  });

  it('re-derives cached cards written by an older card schema and stores the new version', async () => {
    const kv = memoryKV({
      'cards:yugioh': {
        cards: [{ ...card('A'), subtypes: [], typeLine: 'Fusion Effect Monster' }],
        syncedAt: 1,
      },
    });
    setKV(kv);
    vi.spyOn(yugioh, 'checkVersion').mockResolvedValue('1');
    await useStore.getState().loadCards('yugioh');
    expect(useStore.getState().cards.yugioh.cards[0].subtypes).toEqual(['Fusion', 'Effect']);
    await vi.waitFor(async () =>
      expect(await kv.get('cards:yugioh')).toMatchObject({
        schemaVersion: yugioh.cardSchemaVersion,
      }),
    );
  });
});

describe('saving', () => {
  it('writes pending changes immediately when flushed', async () => {
    const kv = memoryKV();
    setKV(kv);
    useStore.getState().update((d) => ({ ...d, groups: [{ id: 'g', game: 'yugioh', name: 'G' }] }));
    expect(await kv.get('state')).toBeUndefined();
    await flushSave();
    expect(await kv.get('state')).toMatchObject({ groups: [{ id: 'g' }] });
  });
});

describe('unreadable saved data', () => {
  const newer = { version: 2, decks: [{ id: 'precious' }] };

  it('is reported and never overwritten', async () => {
    const kv = memoryKV({ state: newer });
    setKV(kv);
    useStore.setState({ loaded: false, dataError: undefined, data: emptyState() });
    await useStore.getState().init();
    expect(useStore.getState().dataError).toMatch(/newer version/i);
    useStore.getState().update((d) => ({ ...d, groups: [{ id: 'g', game: 'yugioh', name: 'G' }] }));
    await flushSave();
    expect(await kv.get('state')).toEqual(newer);
    expect(useStore.getState().data.groups).toEqual([]);
  });

  it('is not reported when nothing is stored', async () => {
    setKV(memoryKV());
    useStore.setState({ loaded: false, dataError: undefined });
    await useStore.getState().init();
    expect(useStore.getState()).toMatchObject({ loaded: true, dataError: undefined });
  });
});
