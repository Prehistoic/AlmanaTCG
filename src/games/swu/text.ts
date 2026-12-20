import { addCopies } from '../import';
import type { CardIndex, DeckFormat, DeckSections, SectionDef } from '../types';

const LINE = /^(\d+)\s*x?\s+(.+)$/i;

/** Section headers as SWUDB, Melee and others write them ("Leader", "Deck:", "Sideboard (10)"). */
const HEADERS: Record<string, string> = {
  leader: 'leader',
  leaders: 'leader',
  base: 'base',
  bases: 'base',
  deck: 'main',
  main: 'main',
  maindeck: 'main',
  sideboard: 'side',
  side: 'side',
};

const headerOf = (line: string): string | undefined =>
  HEADERS[
    line
      .replace(/\(.*?\)/g, '')
      .replace(/[^a-z]/gi, '')
      .toLowerCase()
  ];

/** Cards by their title without the subtitle, for lists that only give the name ("3 Vanquish"). */
function namesOnly(index: CardIndex): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const card of index.byId.values()) {
    const bare = card.name.split(' | ')[0].toLowerCase();
    const ids = map.get(bare);
    if (ids) ids.push(card.id);
    else map.set(bare, [card.id]);
  }
  return map;
}

/**
 * "3x Card Name | Subtitle" lists, as SWUDB and Melee write them, optionally under "Leader",
 * "Base", "Deck" and "Sideboard" headers. A title without subtitle resolves when only one card
 * has that name; without headers each card goes to its default section.
 */
export function createSwuTextFormat(sections: SectionDef[]): DeckFormat {
  const labels = new Map(sections.map((s) => [s.id, s.label]));
  return {
    id: 'text',
    label: 'Text list',
    extension: 'txt',
    import(text: string, index: CardIndex) {
      const result: DeckSections = {};
      const unknown: string[] = [];
      const bare = namesOnly(index);
      let current: string | undefined;
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        const header = headerOf(line);
        if (header) {
          current = header;
          continue;
        }
        const m = LINE.exec(line);
        const qty = m ? Number(m[1]) : 1;
        const name = (m ? m[2] : line)
          .replace(/\s*\|\s*/, ' | ')
          .trim()
          .toLowerCase();
        const ids = bare.get(name);
        const card =
          index.byName.get(name) ?? (ids?.length === 1 ? index.byId.get(ids[0]) : undefined);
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
        out.push(`${labels.get(s.id)}:`);
        for (const [id, qty] of entries) out.push(`${qty}x ${index.byId.get(id)?.name ?? id}`);
        out.push('');
      }
      return out.join('\n');
    },
  };
}
