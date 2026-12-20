import { addCopies } from '../import';
import { createTextListFormat } from '../textlist';
import type { Card, CardIndex, DeckFormat, DeckSections, SectionDef } from '../types';

/*
 * MarvelCDB's "Text" export:
 *
 *     Deck name
 *
 *     Hero name
 *     Packs: From Core Set to SP//dr
 *
 *     Upgrades
 *     2x Cosmic Flight (Core Set)
 *
 * The deck name and hero come before the "Packs:" line, the section headers are the plural card
 * types, and every card carries the pack it is from in brackets.
 */

const PACKS_LINE = /^packs?:/i;
const CARD_LINE = /^(\d+)\s*x\s+(.+)$/i;
const PACK_SUFFIX = /^(.+?)\s*\(([^()]+)\)$/;

const HEADER_CATEGORY: Record<string, string> = {
  upgrades: 'Upgrade',
  events: 'Event',
  supports: 'Support',
  allies: 'Ally',
  resources: 'Resource',
  'player side schemes': 'Side Scheme',
};

const lines = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

/** Whether the text is MarvelCDB's export: a "Packs:" line sits before the first card line. */
export function isMarvelCdbText(text: string): boolean {
  for (const line of lines(text)) {
    if (PACKS_LINE.test(line)) return true;
    if (CARD_LINE.test(line)) return false;
  }
  return false;
}

/** Cards by printed name: "Hulk (01050)" and "Hulk (Bruce Banner)" are both filed under "hulk". */
type NameIndex = Map<string, Card[]>;

function nameIndex(index: CardIndex): NameIndex {
  const byBase: NameIndex = new Map();
  for (const card of index.byId.values()) {
    const m = PACK_SUFFIX.exec(card.name);
    for (const key of new Set([card.name, m?.[1]].flatMap((n) => (n ? [n.toLowerCase()] : [])))) {
      byBase.set(key, [...(byBase.get(key) ?? []), card]);
    }
  }
  return byBase;
}

/**
 * Finds a card from "Name" or "Name (Pack)". Cards that share a name carry a bracketed
 * disambiguation in our index (see `disambiguate`), so the bracket is tried as a pack, and the
 * header's card type and the pack narrow down the cards that share the printed name. The variants
 * of one signature card (the four "Wakanda Forever!") share name, set and pack: each line takes
 * the next one not yet in the deck.
 */
function findCard(
  name: string,
  category: string | undefined,
  index: CardIndex,
  names: NameIndex,
  result: DeckSections,
): Card | undefined {
  const exact = index.byName.get(name.toLowerCase());
  if (exact) return exact;
  const m = PACK_SUFFIX.exec(name);
  if (!m) return undefined;
  const sameName = names.get(m[1].toLowerCase()) ?? [];
  const ofType = category ? sameName.filter((c) => c.category === category) : sameName;
  const candidates = ofType.length ? ofType : sameName;
  if (candidates.length === 1) return candidates[0];
  const pack = m[2].toLowerCase();
  const inPack = candidates.filter((c) => c.attrs.pack?.toLowerCase() === pack);
  if (inPack.length === 1) return inPack[0];
  // Variants of one signature card; with no card in the pack there is no set and no match.
  const set = inPack[0]?.attrs.set;
  if (set && inPack.every((c) => c.attrs.set === set)) {
    return inPack.find((c) => !result[c.section]?.[c.id]);
  }
  return undefined;
}

/**
 * Heroes may share a name (two Spider-Men): the one whose signature set is in the deck wins.
 * Forms of one hero (Ant-Man, Wasp, Ironheart) share their set and cannot be told apart by the
 * text: the first is taken, which changes no deck rule.
 */
function findHero(
  name: string,
  index: CardIndex,
  names: NameIndex,
  result: DeckSections,
): Card | undefined {
  const heroes = (names.get(name.toLowerCase()) ?? []).filter((c) => c.category === 'Hero');
  if (heroes.length < 2) return heroes[0];
  const sets = new Set(Object.keys(result.main ?? {}).map((id) => index.byId.get(id)?.attrs.set));
  const match = heroes.filter((h) => sets.has(h.attrs.set));
  return match.length > 0 && match.every((h) => h.attrs.set === match[0].attrs.set)
    ? match[0]
    : undefined;
}

function importMarvelCdbText(text: string, index: CardIndex) {
  const result: DeckSections = {};
  const unknown: string[] = [];
  const all = lines(text);
  const packs = all.findIndex((l) => PACKS_LINE.test(l));
  const names = nameIndex(index);
  let category: string | undefined;
  for (const line of all.slice(packs + 1)) {
    const m = CARD_LINE.exec(line);
    if (!m) {
      // A section header such as "Upgrades"; a type we do not know just stops narrowing.
      category = HEADER_CATEGORY[line.toLowerCase()];
      continue;
    }
    const card = findCard(m[2].trim(), category, index, names, result);
    if (card) addCopies(result, card.section, card.id, Number(m[1]));
    else unknown.push(line);
  }
  // The hero is the line above "Packs:" (the deck name above it is not needed). It is resolved
  // last because the cards tell which hero of a shared name it is.
  const heroName = all[packs - 1];
  if (heroName) {
    const hero = findHero(heroName, index, names, result);
    if (hero) addCopies(result, hero.section, hero.id, 1);
    else unknown.unshift(heroName);
  }
  return { sections: result, unknown };
}

/** The plain text list, which also reads MarvelCDB's text export. */
export function createMarvelTextFormat(sections: SectionDef[]): DeckFormat {
  const plain = createTextListFormat(sections);
  return {
    ...plain,
    import: (text, index) =>
      isMarvelCdbText(text) ? importMarvelCdbText(text, index) : plain.import(text, index),
  };
}
