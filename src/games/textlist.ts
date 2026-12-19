import type { CardIndex, DeckFormat, DeckSections, SectionDef } from './types';

const LINE = /^(\d+)\s*x?\s+(.+)$/i;

/** Plain "3x Card Name" lists with optional "Main Deck:" style section headers. */
export function createTextListFormat(sections: SectionDef[]): DeckFormat {
  const headerToSection = (line: string): string | null => {
    const cleaned = line.replace(/[:#!]/g, '').trim().toLowerCase();
    for (const s of sections) {
      const label = s.label.toLowerCase();
      if (cleaned === label || cleaned === s.id || cleaned === `${label} deck`) return s.id;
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
        const section = current ?? card.section;
        result[section] ??= {};
        result[section][card.id] = (result[section][card.id] ?? 0) + qty;
      }
      return { sections: result, unknown };
    },
    export(deck: DeckSections, index: CardIndex) {
      const out: string[] = [];
      for (const s of sections) {
        const entries = Object.entries(deck[s.id] ?? {}).filter(([, q]) => q > 0);
        if (!entries.length) continue;
        out.push(`${s.label}:`);
        for (const [id, qty] of entries) out.push(`${qty}x ${index.byId.get(id)?.name ?? id}`);
        out.push('');
      }
      return out.join('\n');
    },
  };
}
