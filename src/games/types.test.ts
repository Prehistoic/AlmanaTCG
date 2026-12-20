import { describe, expect, it } from 'vitest';
import {
  cardLabel,
  fitToRuleset,
  hasRarities,
  NO_RARITY,
  rarityOrder,
  rulesFor,
  type GameModule,
} from './types';

const game = (rarities: { code: string }[]) => ({ rarities }) as unknown as GameModule;

describe('rarities of a game', () => {
  it('lists the codes of a game with rarities, lowest first', () => {
    const g = game([{ code: 'C' }, { code: 'R' }]);
    expect(hasRarities(g)).toBe(true);
    expect(rarityOrder(g)).toEqual(['C', 'R']);
  });
  it('has the single implicit rarity when rarity does not matter', () => {
    const g = game([]);
    expect(hasRarities(g)).toBe(false);
    expect(rarityOrder(g)).toEqual([NO_RARITY]);
  });
});

describe('rulesets', () => {
  const sec = (id: string, min = 0, max = 99) => ({ id, label: id, min, max });
  const game = {
    name: 'G',
    sections: [sec('main')],
    copyLimit: 3,
    rulesets: [
      { id: 'a', label: 'A', sections: [sec('main'), sec('side')], copyLimit: 4 },
      { id: 'b', label: 'B', sections: [sec('main')], copyLimit: 1 },
    ],
  } as unknown as GameModule;

  it('picks the chosen ruleset, else the first, else the game itself', () => {
    expect(rulesFor(game, 'b').copyLimit).toBe(1);
    expect(rulesFor(game, 'nope').id).toBe('a');
    expect(rulesFor(game, undefined).id).toBe('a');
    const plain = { ...game, rulesets: undefined } as unknown as GameModule;
    expect(rulesFor(plain, 'a')).toMatchObject({ copyLimit: 3, sections: plain.sections });
  });
  it('moves the cards of unknown sections into the first section', () => {
    const fitted = fitToRuleset({ main: { x: 1 }, side: { x: 2, y: 1 } }, rulesFor(game, 'b'));
    expect(fitted).toEqual({ main: { x: 3, y: 1 } });
  });
  it("sends cards to the ruleset's fallback section when it names one", () => {
    const rules = {
      ...rulesFor(game, 'a'),
      sections: [sec('commander'), sec('main')],
      fallbackSection: 'main',
    };
    const side = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`c${i}`, 1]));
    expect(Object.keys(fitToRuleset({ sideboard: side }, rules))).toEqual(['main']);
  });
  it('keeps sections the ruleset has', () => {
    const deck = { main: { x: 1 }, side: { y: 1 } };
    expect(fitToRuleset(deck, rulesFor(game, 'a'))).toEqual(deck);
  });
});

describe('rulesets', () => {
  const sec = (id: string, min = 0, max = 99) => ({ id, label: id, min, max });
  const game = {
    name: 'G',
    sections: [sec('main')],
    copyLimit: 3,
    rulesets: [
      { id: 'a', label: 'A', sections: [sec('main'), sec('side')], copyLimit: 4 },
      { id: 'b', label: 'B', sections: [sec('main')], copyLimit: 1 },
    ],
  } as unknown as GameModule;

  it('picks the chosen ruleset, else the first, else the game itself', () => {
    expect(rulesFor(game, 'b').copyLimit).toBe(1);
    expect(rulesFor(game, 'nope').id).toBe('a');
    expect(rulesFor(game, undefined).id).toBe('a');
    const plain = { ...game, rulesets: undefined } as unknown as GameModule;
    expect(rulesFor(plain, 'a')).toMatchObject({ copyLimit: 3, sections: plain.sections });
  });
  it('moves the cards of unknown sections into the first section', () => {
    const fitted = fitToRuleset({ main: { x: 1 }, side: { x: 2, y: 1 } }, rulesFor(game, 'b'));
    expect(fitted).toEqual({ main: { x: 3, y: 1 } });
  });
  it("sends cards to the ruleset's fallback section when it names one", () => {
    const rules = {
      ...rulesFor(game, 'a'),
      sections: [sec('commander'), sec('main')],
      fallbackSection: 'main',
    };
    const side = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`c${i}`, 1]));
    expect(Object.keys(fitToRuleset({ sideboard: side }, rules))).toEqual(['main']);
  });
  it('keeps sections the ruleset has', () => {
    const deck = { main: { x: 1 }, side: { y: 1 } };
    expect(fitToRuleset(deck, rulesFor(game, 'a'))).toEqual(deck);
  });
});

describe('cardLabel', () => {
  it('adds the variant to the name when there is one', () => {
    expect(cardLabel({ name: 'Pikachu' })).toBe('Pikachu');
    expect(cardLabel({ name: 'Pikachu', variant: 'SVI 189' })).toBe('Pikachu (SVI 189)');
  });
});
