import { addCopies } from '../import';
import { externalKey, type CardIndex, type DeckFormat, type DeckSections } from '../types';
import { isRecord } from '../guards';
import { SCHEME } from './sync';

const firstId = (id: string, index: CardIndex): string =>
  String(index.byId.get(id)?.externalIds?.[SCHEME]?.[0] ?? id);

interface Entry {
  id: string;
  count: number;
}

const entry = (id: string, index: CardIndex, qty: number): Entry => ({
  id: firstId(id, index),
  count: qty,
});

const entries = (section: Record<string, number> | undefined, index: CardIndex): Entry[] =>
  Object.entries(section ?? {})
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => entry(id, index, qty));

/**
 * The SWUDB deck JSON: `leader` and `base` ({ id, count }), `deck` and `sideboard` (lists of
 * those), ids like "SOR_010" (set and number). Any printing's id resolves to the card. The
 * `secondLeader` of Twin Suns decks is not supported.
 */
export const swuJsonFormat: DeckFormat = {
  id: 'swudb',
  label: 'SWUDB JSON',
  extension: 'json',
  detect: (text) => text.trimStart().startsWith('{'),
  import(text: string, index: CardIndex) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return { sections: {}, unknown: ['Not valid JSON'] };
    }
    if (!isRecord(data) || !('deck' in data || 'leader' in data || 'base' in data)) {
      return { sections: {}, unknown: ['No "deck" in the deck JSON'] };
    }
    const sections: DeckSections = {};
    const unknown: string[] = [];
    const place = (raw: unknown, section: string | undefined) => {
      if (raw === undefined || raw === null) return;
      if (!isRecord(raw) || typeof raw.id !== 'string') {
        unknown.push('Invalid card entry');
        return;
      }
      const count = raw.count ?? 1;
      if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) {
        unknown.push(`Invalid quantity for ${raw.id}`);
        return;
      }
      const card = index.byExternalId.get(externalKey(SCHEME, raw.id));
      if (!card) unknown.push(`Unknown card id ${raw.id}`);
      else addCopies(sections, section ?? card.section, card.id, count);
    };
    const each = (list: unknown, section: string | undefined) => {
      if (list === undefined || list === null) return;
      if (!Array.isArray(list)) unknown.push('Invalid card list');
      else for (const item of list) place(item, section);
    };
    place(data.leader, 'leader');
    place(data.base, 'base');
    each(data.deck, 'main');
    each(data.sideboard, 'side');
    return { sections, unknown };
  },
  export(deck: DeckSections, index: CardIndex) {
    const [leader] = entries(deck.leader, index);
    const [base] = entries(deck.base, index);
    return (
      JSON.stringify(
        {
          metadata: { name: 'Deck', author: '' },
          leader: leader ?? null,
          secondLeader: null,
          base: base ?? null,
          deck: entries(deck.main, index),
          sideboard: entries(deck.side, index),
        },
        null,
        2,
      ) + '\n'
    );
  },
};
