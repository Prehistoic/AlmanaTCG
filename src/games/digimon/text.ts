import { addCopies } from '../import';
import type { Card, CardIndex, DeckFormat, DeckSections, SectionDef } from '../types';

const LINE = /^(\d+)\s*x?\s+(.+)$/i;
/** A card number such as BT1-010, EX12-033, P-021 or ST1-03, bare or in brackets. */
const NUMBER = /(?:^|[\s([])([A-Z]{1,3}\d{0,2}-\d{2,3})(?=$|[\s)\]])/;

/**
 * Plain "4 Agumon BT1-010" lists, as exported by deck sites ("Exported from ..." and comment lines
 * are ignored; "// Digi-Egg Deck" style lines switch the section). A card is found by its number
 * first, then by its name; a name several card numbers share gives the oldest card of that name.
 */
export function createDigimonTextFormat(sections: SectionDef[]): DeckFormat {
  const headerToSection = (line: string): string | null => {
    const cleaned = line
      .replace(/^(\/\/|#)/, '')
      .replace(/[:!]/g, '')
      .trim()
      .toLowerCase();
    for (const s of sections) {
      const label = s.label.toLowerCase();
      if (cleaned === label || cleaned === s.id || cleaned === `${label} deck`) return s.id;
    }
    return null;
  };

  // The oldest card of each plain name, built once per card index.
  const baseNames = new WeakMap<CardIndex, Map<string, Card>>();
  const byBaseName = (index: CardIndex): Map<string, Card> => {
    let map = baseNames.get(index);
    if (!map) {
      map = new Map();
      for (const card of index.byId.values()) {
        const key = (card.attrs.baseName ?? card.name).toLowerCase();
        if (!map.has(key)) map.set(key, card);
      }
      baseNames.set(index, map);
    }
    return map;
  };

  const find = (rest: string, index: CardIndex) => {
    const whole = index.byName.get(rest.toLowerCase());
    if (whole) return whole;
    const number = NUMBER.exec(rest)?.[1];
    const byNumber = number ? index.byId.get(number) : undefined;
    if (byNumber) return byNumber;
    const name = rest
      .replace(NUMBER, '')
      .replace(/\(\s*\)|\[\s*\]/g, '')
      .trim()
      .toLowerCase();
    const exact = index.byName.get(name);
    if (exact) return exact;
    return byBaseName(index).get(name);
  };

  return {
    id: 'text',
    label: 'Text list',
    extension: 'txt',
    import(text: string, index: CardIndex) {
      const result: DeckSections = {};
      const unknown: string[] = [];
      let current: string | null = null;
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || /^exported from/i.test(line)) continue;
        const header = headerToSection(line);
        if (header) {
          current = header;
          continue;
        }
        if (/^(\/\/|#)/.test(line)) continue;
        const m = LINE.exec(line);
        const card = m ? find(m[2], index) : undefined;
        if (!m || !card) {
          unknown.push(line);
          continue;
        }
        addCopies(result, current ?? card.section, card.id, Number(m[1]));
      }
      return { sections: result, unknown };
    },
    export(deck: DeckSections, index: CardIndex) {
      const out: string[] = [];
      for (const s of sections) {
        const entries = Object.entries(deck[s.id] ?? {}).filter(([, q]) => q > 0);
        if (!entries.length) continue;
        out.push(`// ${s.label} Deck`);
        for (const [id, qty] of entries) {
          const card = index.byId.get(id);
          out.push(`${qty} ${card?.attrs.baseName ?? card?.name ?? id} ${id}`);
        }
        out.push('');
      }
      return out.join('\n');
    },
  };
}
