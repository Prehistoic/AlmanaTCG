import { describe, expect, it } from 'vitest';
import { buildIndex, type DeckFormat, type DeckSections } from '../games/types';
import type { Deck, Group } from '../store/model';
import { deckExportFiles, safeEntryName } from './deckExport';

const format: DeckFormat = {
  id: 'txt',
  label: 'Text',
  extension: 'txt',
  import: () => ({ sections: {}, unknown: [] }),
  export: (sections: DeckSections) => JSON.stringify(sections),
};
const index = buildIndex([]);
const group = (id: string, name: string): Group => ({ id, game: 'g', name });
const deck = (id: string, name: string, groupId: string | null = null): Deck => ({
  id,
  game: 'g',
  name,
  groupId,
  sections: { main: { [id]: 1 } },
  updatedAt: 0,
});
const names = (files: { name: string }[]) => files.map((f) => f.name);

describe('safeEntryName', () => {
  it('replaces separators, reserved and control characters', () => {
    expect(safeEntryName('a/b\\c:d*e?f"g<h>i|j\u0001k', 'x')).toBe('a_b_c_d_e_f_g_h_i_j_k');
  });

  it('neutralises dot names, trailing dots and spaces', () => {
    expect(safeEntryName('..', 'x')).toBe('_');
    expect(safeEntryName('.', 'x')).toBe('_');
    expect(safeEntryName('  deck. . ', 'x')).toBe('deck');
    expect(safeEntryName('../../etc', 'x')).toBe('.._.._etc');
  });

  it('falls back when nothing is left and avoids Windows device names', () => {
    expect(safeEntryName('   ', 'deck')).toBe('deck');
    expect(safeEntryName('', 'deck')).toBe('deck');
    expect(safeEntryName('CON', 'x')).toBe('_CON');
    expect(safeEntryName('nul.txt', 'x')).toBe('_nul.txt');
  });

  it('limits the length', () => {
    expect(safeEntryName('a'.repeat(300), 'x')).toHaveLength(100);
  });
});

describe('deckExportFiles', () => {
  const groups = [group('g1', 'Aggro'), group('g2', 'Control')];

  it('puts grouped decks in a directory and ungrouped decks at the root', () => {
    const files = deckExportFiles(
      [deck('a', 'Alpha', 'g1'), deck('b', 'Beta'), deck('c', 'Gamma', 'g2')],
      groups,
      new Set(['g1', 'g2']),
      format,
      index,
    );
    expect(names(files).sort()).toEqual(['Aggro/Alpha.txt', 'Beta.txt', 'Control/Gamma.txt']);
    expect(files.find((f) => f.name === 'Beta.txt')?.content).toBe('{"main":{"b":1}}');
  });

  it('exports only the selected groups and always the ungrouped decks', () => {
    const files = deckExportFiles(
      [deck('a', 'Alpha', 'g1'), deck('b', 'Beta'), deck('c', 'Gamma', 'g2')],
      groups,
      new Set(['g2']),
      format,
      index,
    );
    expect(names(files).sort()).toEqual(['Beta.txt', 'Control/Gamma.txt']);
    expect(deckExportFiles([deck('a', 'Alpha', 'g1')], groups, new Set(), format, index)).toEqual(
      [],
    );
  });

  it('skips decks of an unknown group rather than exporting them under it', () => {
    const files = deckExportFiles(
      [deck('a', 'Alpha', 'gone')],
      groups,
      new Set(['gone']),
      format,
      index,
    );
    expect(files).toEqual([]);
  });

  it('sanitises group and deck names', () => {
    const files = deckExportFiles(
      [deck('a', '../evil/deck?', 'g1'), deck('b', 'x')],
      [group('g1', 'a/b')],
      new Set(['g1']),
      format,
      index,
    );
    expect(names(files).sort()).toEqual(['a_b/.._evil_deck_.txt', 'x.txt']);
  });

  it('keeps duplicate names apart within a directory, ignoring case', () => {
    const files = deckExportFiles(
      [deck('a', 'Deck'), deck('b', 'deck'), deck('c', 'Deck'), deck('d', 'Deck', 'g1')],
      groups,
      new Set(['g1']),
      format,
      index,
    );
    expect(names(files).sort()).toEqual([
      'Aggro/Deck.txt',
      'Deck (3).txt',
      'Deck.txt',
      'deck (2).txt',
    ]);
  });

  it('keeps groups with the same name in separate directories', () => {
    const files = deckExportFiles(
      [deck('a', 'A', 'g1'), deck('b', 'B', 'g2')],
      [group('g1', 'Same'), group('g2', 'same')],
      new Set(['g1', 'g2']),
      format,
      index,
    );
    expect(names(files).sort()).toEqual(['Same/A.txt', 'same (2)/B.txt']);
  });

  it('does not let a numbered name collide with a real one', () => {
    const files = deckExportFiles(
      [deck('a', 'Deck'), deck('b', 'Deck'), deck('c', 'Deck (2)')],
      groups,
      new Set(),
      format,
      index,
    );
    expect(new Set(names(files)).size).toBe(3);
  });

  it('gives a deck with an empty name a default one', () => {
    expect(names(deckExportFiles([deck('a', ' ')], groups, new Set(), format, index))).toEqual([
      'deck.txt',
    ]);
  });
});
