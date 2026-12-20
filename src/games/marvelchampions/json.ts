import { addCopies } from '../import';
import { externalKey, type CardIndex, type DeckFormat, type DeckSections } from '../types';
import { SCHEME } from './sync';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const firstCode = (id: string, index: CardIndex): string =>
  String(index.byId.get(id)?.externalIds?.[SCHEME]?.[0] ?? id);

/** The most used aspect of the main deck, recorded in the export like MarvelCDB does. */
function mainAspect(deck: DeckSections, index: CardIndex): string | undefined {
  const counts = new Map<string, number>();
  for (const [id, qty] of Object.entries(deck.main ?? {})) {
    const aspect = index.byId.get(id)?.attrs.aspect;
    if (aspect && !['Basic', 'Hero'].includes(aspect))
      counts.set(aspect, (counts.get(aspect) ?? 0) + qty);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return top?.toLowerCase();
}

/**
 * MarvelCDB's deck JSON (the `/api/public/deck/` and `/decklist/` payloads): `hero_code` and
 * `slots` mapping card codes to quantities. Codes of any printing resolve to the card.
 */
export const marvelJsonFormat: DeckFormat = {
  id: 'marvelcdb',
  label: 'MarvelCDB JSON',
  extension: 'json',
  detect: (text) => text.trimStart().startsWith('{'),
  import(text: string, index: CardIndex) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return { sections: {}, unknown: ['Not valid JSON'] };
    }
    // The payload may be a single deck or a one-element list, as the decklist endpoints return.
    const deck = Array.isArray(data) ? data[0] : data;
    if (!isRecord(deck) || !isRecord(deck.slots)) {
      return { sections: {}, unknown: ['No "slots" in the deck JSON'] };
    }
    const sections: DeckSections = {};
    const unknown: string[] = [];
    const place = (code: string, qty: number) => {
      const card = index.byExternalId.get(externalKey(SCHEME, code));
      if (!card) unknown.push(`Unknown card code ${code}`);
      else addCopies(sections, card.section, card.id, qty);
    };
    if (typeof deck.hero_code === 'string') place(deck.hero_code, 1);
    for (const [code, qty] of Object.entries(deck.slots)) {
      if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1) {
        unknown.push(`Invalid quantity for ${code}`);
      } else place(code, qty);
    }
    return { sections, unknown };
  },
  export(deck: DeckSections, index: CardIndex) {
    const hero = Object.keys(deck.hero ?? {})[0];
    const slots: Record<string, number> = {};
    for (const [id, qty] of Object.entries(deck.main ?? {})) {
      if (qty > 0) slots[firstCode(id, index)] = qty;
    }
    const aspect = mainAspect(deck, index);
    return (
      JSON.stringify(
        {
          ...(hero ? { hero_code: firstCode(hero, index) } : {}),
          slots,
          ...(aspect ? { meta: JSON.stringify({ aspect }) } : {}),
        },
        null,
        2,
      ) + '\n'
    );
  },
};
