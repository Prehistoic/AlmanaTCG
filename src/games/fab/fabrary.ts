import { addCopies } from '../import';
import type { CardIndex, DeckFormat, DeckSections } from '../types';

const LINE = /^(\d+)\s*x?\s+(.+)$/i;
const PITCH_DIGITS: Record<string, string> = { '1': 'red', '2': 'yellow', '3': 'blue' };
/** Metadata lines that carry no card. */
const META = /^(name|format|author|description|notes?)\s*:/i;
/** Section headers, optionally followed by a card after a colon ("Weapons: Dawnblade"). */
const HEADER =
  /^(arena cards|deck cards|weapons?|equipment|sideboard|inventory|deck)\s*(?::\s*(.*))?$/i;

const SECTION_ORDER = [
  ['hero', 'Hero'],
  ['arena', 'Arena cards'],
  ['main', 'Deck cards'],
] as const;

/** Finds a card by name, also accepting "(1)" / "(Red)" pitch notations. */
function findCard(name: string, index: CardIndex) {
  const lower = name.toLowerCase();
  const direct = index.byName.get(lower);
  if (direct) return direct;
  const pitch = /^(.*?)\s*\((\d|red|yellow|blue)\)$/.exec(lower);
  if (!pitch) return undefined;
  return index.byName.get(`${pitch[1]} (${PITCH_DIGITS[pitch[2]] ?? pitch[2]})`);
}

/**
 * FaBrary / fabdb style text lists: an optional `Hero: Name` line, headers such as "Arena cards"
 * and "Deck cards", and "3x Wounded Bull (red)" lines. Cards go to their own section whatever the
 * header says, as the pools are fully determined by the card type.
 */
export const fabraryFormat: DeckFormat = {
  id: 'fabrary',
  label: 'FaBrary text list',
  extension: 'txt',
  detect: (text) => /^\s*(hero|deck cards|arena cards)\s*:?/im.test(text),
  import(text: string, index: CardIndex) {
    const result: DeckSections = {};
    const unknown: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const heroName = /^hero\s*:\s*(.+)$/i.exec(line)?.[1].trim();
      if (!heroName && META.test(line)) continue;
      const header = heroName || LINE.test(line) ? null : HEADER.exec(line);
      if (header) {
        const rest = header[2]?.trim();
        if (!rest) continue;
        const card = findCard(rest, index);
        if (card) addCopies(result, card.section, card.id, 1);
        else unknown.push(line);
        continue;
      }
      const m = heroName ? null : LINE.exec(line);
      const qty = m ? Number(m[1]) : 1;
      const name = heroName ?? (m ? m[2] : line).trim();
      const card = findCard(name, index);
      if (!card) {
        unknown.push(line);
        continue;
      }
      addCopies(result, card.section, card.id, qty);
    }
    return { sections: result, unknown };
  },
  export(deck: DeckSections, index: CardIndex) {
    const out: string[] = [];
    const nameOf = (id: string) => index.byId.get(id)?.name ?? id;
    const hero = Object.keys(deck.hero ?? {}).find((id) => (deck.hero[id] ?? 0) > 0);
    if (hero) out.push(`Hero: ${nameOf(hero)}`, '');
    for (const [id, label] of SECTION_ORDER) {
      if (id === 'hero') continue;
      const entries = Object.entries(deck[id] ?? {}).filter(([, q]) => q > 0);
      if (!entries.length) continue;
      out.push(label, ...entries.map(([card, qty]) => `${qty}x ${nameOf(card)}`), '');
    }
    return out.join('\n');
  },
};
