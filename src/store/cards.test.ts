import { beforeEach, describe, expect, it, vi } from 'vitest';
import { yugioh } from '../games/yugioh';
import type { Card } from '../games/types';
import { setKV, type KV } from '../storage/kv';
import { useStore } from './store';

const card = (name: string): Card => ({
  id: name,
  name,
  category: 'Monster',
  typeLine: 'Effect Monster',
  text: '',
  imageUrl: '',
  attrs: {},
  passcodes: [1],
  subtypes: ['Effect'],
  section: 'main',
});

function memoryKV(initial: Record<string, unknown> = {}): KV {
  const data = new Map(Object.entries(initial));
  return {
    get: async <T>(k: string) => data.get(k) as T | undefined,
    set: async (k, v) => void data.set(k, v),
    del: async (k) => void data.delete(k),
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
});
