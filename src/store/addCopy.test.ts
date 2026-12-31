import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../storage/kv', () => ({
  getKV: () => ({ get: async () => undefined, set: async () => {}, remove: async () => {} }),
}));

import { emptyState } from './model';
import { useStore } from './store';

const state = () => useStore.getState().data;

beforeEach(() => {
  useStore.setState({ data: emptyState(), dataError: undefined });
});

describe('addCopy', () => {
  it('makes the rarity of the first copy the target of the card', () => {
    useStore.getState().addCopy('swu', 'a', 'R');
    expect(state().owned.swu?.a).toEqual({ R: 1 });
    expect(state().targets.swu?.a).toBe('R');
  });

  it('keeps the target when more copies or other rarities are added', () => {
    const { addCopy } = useStore.getState();
    addCopy('swu', 'a', 'R');
    addCopy('swu', 'a', 'R');
    addCopy('swu', 'a', 'C');
    expect(state().owned.swu?.a).toEqual({ R: 2, C: 1 });
    expect(state().targets.swu?.a).toBe('R');
  });

  it('keeps a target the card already has', () => {
    const { setTarget, addCopy } = useStore.getState();
    setTarget('swu', 'a', 'L');
    addCopy('swu', 'a', 'R');
    expect(state().targets.swu?.a).toBe('L');
  });

  it('sets no target for a game without rarities', () => {
    useStore.getState().addCopy('lorcana', 'a', '');
    expect(state().owned.lorcana?.a).toEqual({ '': 1 });
    expect(state().targets.lorcana).toBeUndefined();
  });
});

describe('setPageSize', () => {
  it('stores an offered size for one screen only and ignores any other', () => {
    useStore.getState().setPageSize('buylist', 100);
    expect(state().settings.buyListPageSize).toBe(100);
    expect(state().settings.collectionPageSize).toBe(50);
    useStore.getState().setPageSize('buylist', 13);
    expect(state().settings.buyListPageSize).toBe(50);
  });
});

describe('setRowScale', () => {
  it('stores an offered size for one screen only and ignores any other', () => {
    useStore.getState().setRowScale('collection', 150);
    expect(state().settings.collectionRowScale).toBe(150);
    expect(state().settings.buyListRowScale).toBe(100);
    useStore.getState().setRowScale('collection', 50);
    expect(state().settings.collectionRowScale).toBe(50);
    useStore.getState().setRowScale('collection', 200);
    expect(state().settings.collectionRowScale).toBe(100);
  });
});

describe('removing the last copy', () => {
  it('removes the target too, so the next copy sets a new one', () => {
    const { addCopy, setOwned } = useStore.getState();
    addCopy('swu', 'a', 'R');
    setOwned('swu', 'a', 'R', 0);
    expect(state().owned.swu?.a).toBeUndefined();
    expect(state().targets.swu?.a).toBeUndefined();
    addCopy('swu', 'a', 'C');
    expect(state().targets.swu?.a).toBe('C');
  });

  it('keeps the target while another rarity of the card is still owned', () => {
    const { addCopy, setOwned } = useStore.getState();
    addCopy('swu', 'a', 'R');
    addCopy('swu', 'a', 'C');
    setOwned('swu', 'a', 'C', 0);
    expect(state().targets.swu?.a).toBe('R');
  });
});
