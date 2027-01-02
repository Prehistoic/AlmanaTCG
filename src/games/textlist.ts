import { addCopies } from './import';
import type { CardIndex, DeckFormat, DeckSections, SectionDef } from './types';

const LINE = /^(\d+)\s*x?\s+(.+)$/i;

/** A header without its punctuation, spaces and case: "Main Deck:" and "MainDeck" are the same. */
const squash = (text: string): string => text.replace(/[:#!\s]/g, '').toLowerCase();

/**
 * Plain "3x Card Name" lists with optional "Main Deck:" style section headers. `headers` gives the
 * header written on export for a section, when it differs from the label of the section, and
 * `aliases` gives other headers that the import reads as that section.
 */
export function createTextListFormat(
  sections: SectionDef[],
  headers: Record<string, string> = {},
  aliases: Record<string, string[]> = {},
): DeckFormat {
  const headerToSection = (line: string): string | null => {
    const cleaned = squash(line);
    for (const s of sections) {
      const label = squash(s.label);
      if (cleaned === label || cleaned === s.id || cleaned === `${label}deck`) return s.id;
      if (aliases[s.id]?.some((alias) => squash(alias) === cleaned)) return s.id;
    }
    return null;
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
        if (!line) continue;
        const header = headerToSection(line);
        if (header) {
          current = header;
          continue;
        }
        const m = LINE.exec(line);
        const qty = m ? Number(m[1]) : 1;
        const name = (m ? m[2] : line).trim();
        const card = index.byName.get(name.toLowerCase());
        if (!card) {
          unknown.push(line);
          continue;
        }
        addCopies(result, current ?? card.section, card.id, qty);
      }
      return { sections: result, unknown };
    },
    export(deck: DeckSections, index: CardIndex) {
      const out: string[] = [];
      for (const s of sections) {
        const entries = Object.entries(deck[s.id] ?? {}).filter(([, q]) => q > 0);
        if (!entries.length) continue;
        out.push(`${headers[s.id] ?? s.label}:`);
        for (const [id, qty] of entries) out.push(`${qty}x ${index.byId.get(id)?.name ?? id}`);
        out.push('');
      }
      return out.join('\n');
    },
  };
}
