import { addCopies } from '../import';
import {
  externalKey,
  type Card,
  type CardIndex,
  type DeckFormat,
  type DeckSections,
  type SectionDef,
} from '../types';
import { CATEGORIES, PTCGL_SCHEME, kindSuffix, nameKey, preferenceOf, ptcglKey } from './sync';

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

// Cards by name, built once per card index (an index is replaced when the cards change).
const byNameCache = new WeakMap<CardIndex, Map<string, Card>>();

/**
 * The card standing for each name: the printing that represents it best (see `preferenceOf`), the
 * newest one among equals, since cards come oldest first. `index.byName` is not used: it keeps
 * whichever printing comes last.
 */
function representatives(index: CardIndex): Map<string, Card> {
  let found = byNameCache.get(index);
  if (!found) {
    found = new Map();
    for (const card of index.byId.values()) {
      const key = card.limitKey ?? nameKey(card.name);
      const have = found.get(key);
      if (!have || preferenceOf(card) <= preferenceOf(have)) found.set(key, card);
    }
    byNameCache.set(index, found);
  }
  return found;
}

function findByName(name: string, index: CardIndex): Card | undefined {
  const spelled = spellEnergy(name).trim().toLowerCase();
  const byName = representatives(index);
  // Older basic Energy cards are named "Fire Energy" without "Basic".
  return byName.get(spelled) ?? byName.get(spelled.replace(/^basic /, ''));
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
        .sort(
          (a, b) =>
            a.card.name.localeCompare(b.card.name) ||
            (a.card.variant ?? '').localeCompare(b.card.variant ?? ''),
        );
      if (!group.length) continue;
      out.push(`${category}: ${group.reduce((n, e) => n + e.qty, 0)}`);
      for (const { card, qty } of group) out.push(exportLine(qty, card));
      out.push('');
    }
    out.push(`Total Cards: ${entries.reduce((n, e) => n + e.qty, 0)}`, '');
    return out.join('\n');
  },
};

/** The name a card has in a plain list: its name, with the kind when other cards share it. */
const listName = (card: Card): string => `${card.name}${kindSuffix(card)}`;

/**
 * "4x Card Name" lists. A name stands for the representative printing of the card, so printings
 * of one name are merged on export and the list reads back as the same cards by name.
 */
export const plainFormat = (sections: SectionDef[]): DeckFormat => ({
  id: 'plain',
  label: 'Plain text',
  extension: 'txt',
  import: ptcglFormat.import,
  export(deck: DeckSections, index: CardIndex) {
    const out: string[] = [];
    for (const s of sections) {
      const counts = new Map<string, number>();
      for (const [id, qty] of Object.entries(deck[s.id] ?? {})) {
        if (qty <= 0) continue;
        const card = index.byId.get(id);
        const name = card ? listName(card) : id;
        counts.set(name, (counts.get(name) ?? 0) + qty);
      }
      if (!counts.size) continue;
      out.push(`${s.label}:`);
      for (const [name, qty] of counts) out.push(`${qty}x ${name}`);
      out.push('');
    }
    return out.join('\n');
  },
});
