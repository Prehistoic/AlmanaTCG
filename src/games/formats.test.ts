import { describe, expect, it } from 'vitest';
import { buildIndex, type Card } from './types';
import { ydkFormat } from './yugioh/ydk';
import { ydkeFormat } from './yugioh/ydke';
import { toCard } from './yugioh/sync';
import { yugioh } from './yugioh';

const mk = (name: string, passcodes: number[], section = 'main'): Card => ({
  id: name,
  name,
  category: 'Monster',
  typeLine: '',
  text: '',
  imageUrl: '',
  attrs: {},
  externalIds: { passcode: passcodes },
  subtypes: [],
  section,
});
const index = buildIndex([mk('Ash', [1, 11]), mk('Dragon', [2], 'extra'), mk('Side Card', [3])]);

describe('ydk', () => {
  const text = '#created by x\n#main\n1\n1\n11\n#extra\n2\n!side\n3\n999\n';
  it('imports sections and reports unknown passcodes', () => {
    const r = ydkFormat.import(text, index);
    expect(r.sections).toEqual({
      main: { Ash: 3 },
      extra: { Dragon: 1 },
      side: { 'Side Card': 1 },
    });
    expect(r.unknown).toEqual(['Unknown passcode 999']);
  });
  it('round-trips quantities', () => {
    const first = ydkFormat.import(text, index).sections;
    const again = ydkFormat.import(ydkFormat.export(first, index), index).sections;
    expect(again).toEqual(first);
  });
  it('flags ids before any section marker', () => {
    expect(ydkFormat.import('1\n', index).unknown).toEqual(['1']);
  });
});

describe('text list', () => {
  const fmt = yugioh.formats.find((f) => f.id === 'text')!;
  it('parses quantities, headers and unknown cards', () => {
    const r = fmt.import('Main Deck:\n3x Ash\n2 ash\nExtra:\nDragon\nNope', index);
    expect(r.sections).toEqual({ main: { Ash: 5 }, extra: { Dragon: 1 } });
    expect(r.unknown).toEqual(['Nope']);
  });
  it('round-trips', () => {
    const s = { main: { Ash: 2 }, extra: { Dragon: 1 } };
    expect(fmt.import(fmt.export(s, index), index).sections).toEqual(s);
  });
});

describe('toCard', () => {
  it('maps extra deck monsters, banlist limits and skips skills', () => {
    const c = toCard({
      id: 5,
      name: 'X',
      type: 'XYZ Monster',
      frameType: 'xyz_pendulum',
      desc: '',
      level: 4,
    })!;
    expect(c).toMatchObject({
      section: 'extra',
      category: 'Monster',
      externalIds: { passcode: [5] },
    });
    expect(c.attrs.level).toBe('4');
    expect(
      toCard({ id: 1, name: 'S', type: 'Skill Card', frameType: 'skill', desc: '' }),
    ).toBeNull();
  });
});

describe('ydke', () => {
  it('imports the sections of a link and reports unknown passcodes', () => {
    // main: 1, 1, 11; extra: 2; side: 3, 999
    const enc = (codes: number[]) => {
      const b = new DataView(new ArrayBuffer(codes.length * 4));
      codes.forEach((c, i) => b.setUint32(i * 4, c, true));
      return btoa(String.fromCharCode(...new Uint8Array(b.buffer)));
    };
    const link = `ydke://${enc([1, 1, 11])}!${enc([2])}!${enc([3, 999])}!`;
    const r = ydkeFormat.import(link, index);
    expect(r.sections).toEqual({
      main: { Ash: 3 },
      extra: { Dragon: 1 },
      side: { 'Side Card': 1 },
    });
    expect(r.unknown).toEqual(['Unknown passcode 999']);
  });
  it('round-trips through export', () => {
    const deck = { main: { Ash: 2 }, extra: { Dragon: 1 }, side: {} };
    const out = ydkeFormat.export(deck, index);
    expect(out.startsWith('ydke://')).toBe(true);
    expect(ydkeFormat.import(out, index).sections).toEqual({
      main: { Ash: 2 },
      extra: { Dragon: 1 },
    });
  });
  it('rejects text that is not a link', () => {
    expect(ydkeFormat.import('hello', index).unknown).toEqual(['hello']);
  });
});

describe('yugioh enrich', () => {
  it('moves passcodes of old cached cards into externalIds', () => {
    const old = { ...mk('Old', []), externalIds: undefined, passcodes: [7, 8] } as unknown as Card;
    expect(yugioh.enrich?.(old).externalIds).toEqual({ passcode: [7, 8] });
  });
});
