import { addCopies } from '../import';
import {
  externalKey,
  type Card,
  type CardIndex,
  type DeckFormat,
  type DeckSections,
} from '../types';
import { CATEGORIES, PTCGL_SCHEME, ptcglKey } from './sync';

/** "Pokémon: 12", "Trainer: 36", "Energy: 12" lines. */
const HEADER = /^(pok[eé]mon|trainers?|energy|main|main deck|deck)\s*:?\s*\d*$/i;
const TOTAL = /^total cards\s*:/i;
const LINE = /^(\d+)\s*x?\s+(.+)$/i;
/** "<name> <set code> <number>", the end of a line of the Pokémon TCG Live export. */
const WITH_SET = /^(.+?)\s+([A-Za-z][A-Za-z0-9-]{1,7})\s+([A-Za-z]*\d+[a-z]?)$/;

const ENERGY_SYMBOLS: Record<string, string> = {
  G: 'Grass',
  R: 'Fire',
  W: 'Water',
  L: 'Lightning',
  P: 'Psychic',
  F: 'Fighting',
  D: 'Darkness',
  M: 'Metal',
  Y: 'Fairy',
  N: 'Dragon',
};
const SYMBOL_OF = Object.fromEntries(Object.entries(ENERGY_SYMBOLS).map(([k, v]) => [v, k]));

/** "Basic {R} Energy" -> "Basic Fire Energy". */
const spellEnergy = (name: string): string =>
  name.replace(/\{(\w)\}/g, (all, symbol: string) => ENERGY_SYMBOLS[symbol] ?? all);

/** "Basic Fire Energy" -> "Basic {R} Energy", as Pokémon TCG Live writes it. */
const symbolEnergy = (name: string): string =>
  name.replace(/^Basic (\w+) Energy$/, (all, type: string) =>
    SYMBOL_OF[type] ? `Basic {${SYMBOL_OF[type]}} Energy` : all,
  );

function findByName(name: string, index: CardIndex): Card | undefined {
  const spelled = spellEnergy(name).toLowerCase();
  // Older basic Energy cards are named "Fire Energy" without "Basic".
  return index.byName.get(spelled) ?? index.byName.get(spelled.replace(/^basic /, ''));
}

/** Matches a line by set code and number first, then by the whole text, then by the name before the set. */
function findCard(text: string, index: CardIndex): Card | undefined {
  const m = WITH_SET.exec(text);
  if (m) {
    const bySet = index.byExternalId.get(externalKey(PTCGL_SCHEME, ptcglKey(m[2], m[3])));
    if (bySet) return bySet;
  }
  return findByName(text, index) ?? (m ? findByName(m[1], index) : undefined);
}

function exportLine(qty: number, card: Card): string {
  const key = card.externalIds?.[PTCGL_SCHEME]?.[0];
  return `${qty} ${symbolEnergy(card.name)}${key ? ` ${key}` : ''}`;
}

/** The Pokémon TCG Live text export; plain "4 Card Name" lists are read as well. */
export const ptcglFormat: DeckFormat = {
  id: 'ptcgl',
  label: 'Pokémon TCG Live (copy)',
  extension: 'txt',
  clipboard: true,
  import(text: string, index: CardIndex) {
    const result: DeckSections = {};
    const unknown: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || HEADER.test(line) || TOTAL.test(line)) continue;
      const m = LINE.exec(line);
      const card = findCard((m ? m[2] : line).trim(), index);
      if (!card) {
        unknown.push(line);
        continue;
      }
      addCopies(result, card.section, card.id, m ? Number(m[1]) : 1);
    }
    return { sections: result, unknown };
  },
  export(deck: DeckSections, index: CardIndex) {
    const entries = Object.values(deck).flatMap((section) =>
      Object.entries(section).flatMap(([id, qty]) => {
        const card = index.byId.get(id);
        return card && qty > 0 ? [{ card, qty }] : [];
      }),
    );
    const out: string[] = [];
    for (const category of CATEGORIES) {
      const group = entries
        .filter((e) => e.card.category === category)
        .sort((a, b) => a.card.name.localeCompare(b.card.name));
      if (!group.length) continue;
      out.push(`${category}: ${group.reduce((n, e) => n + e.qty, 0)}`);
      for (const { card, qty } of group) out.push(exportLine(qty, card));
      out.push('');
    }
    out.push(`Total Cards: ${entries.reduce((n, e) => n + e.qty, 0)}`, '');
    return out.join('\n');
  },
};
