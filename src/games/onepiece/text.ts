import { addCopies } from '../import';
import type { CardIndex, DeckFormat, DeckSections, SectionDef } from '../types';

const LINE = /^(\d+)\s*x?\s*(.+)$/i;
/** A card number such as OP01-001, ST10-003, EB01-021, PRB01-001 or P-012, bare or in brackets. */
const NUMBER = /(?:^|[\s([])([A-Z]{1,3}\d{0,2}-\d{3})(?=$|[\s)\]])/i;

/**
 * Plain deck lists: "4xOP01-006" (the usual one-line-per-card export of deck sites and simulators),
 * "4 Otama OP01-006" or "4 Otama". A card is found by its number first, then by its name. A
 * Leader goes to the Leader section and the others to the main deck, whatever headers say.
 */
export function createOnePieceTextFormat(sections: SectionDef[]): DeckFormat {
  const find = (rest: string, index: CardIndex) => {
    const number = NUMBER.exec(rest)?.[1].toUpperCase();
    const byNumber = number ? index.byId.get(number) : undefined;
    if (byNumber) return byNumber;
    const whole = index.byName.get(rest.toLowerCase());
    if (whole) return whole;
    const name = rest
      .replace(NUMBER, '')
      .replace(/\(\s*\)|\[\s*\]/g, '')
      .trim()
      .toLowerCase();
    return index.byName.get(name);
  };

  return {
    id: 'text',
    label: 'Text list',
    extension: 'txt',
    import(text: string, index: CardIndex) {
      const result: DeckSections = {};
      const unknown: string[] = [];
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || /^(\/\/|#)/.test(line)) continue;
        const m = LINE.exec(line);
        const card = m ? find(m[2], index) : undefined;
        if (!m || !card) {
          unknown.push(line);
          continue;
        }
        addCopies(result, card.section, card.id, Number(m[1]));
      }
      return { sections: result, unknown };
    },
    export(deck: DeckSections) {
      return sections
        .flatMap((s) => Object.entries(deck[s.id] ?? {}).filter(([, q]) => q > 0))
        .map(([id, qty]) => `${qty}x${id}`)
        .join('\n');
    },
  };
}
