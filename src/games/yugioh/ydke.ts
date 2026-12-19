import { addCopies } from '../import';
import { externalKey, type CardIndex, type DeckFormat, type DeckSections } from '../types';

const SCHEME = 'passcode';
const PREFIX = 'ydke://';
/** Order of the three `!`-separated parts of a YDKE link. */
const PARTS = ['main', 'extra', 'side'] as const;

/** Base64 of little-endian 32-bit passcodes. */
function encode(codes: number[]): string {
  const bytes = new Uint8Array(codes.length * 4);
  const view = new DataView(bytes.buffer);
  codes.forEach((code, i) => view.setUint32(i * 4, code, true));
  return btoa(String.fromCharCode(...bytes));
}

function decode(part: string): number[] {
  const binary = atob(part);
  if (binary.length % 4 !== 0) throw new RangeError('Invalid YDKE data');
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Array.from({ length: bytes.length / 4 }, (_, i) => view.getUint32(i * 4, true));
}

/** The `ydke://main!extra!side!` link used by YGOPRODeck, Master Duel tools and simulators. */
export const ydkeFormat: DeckFormat = {
  id: 'ydke',
  label: 'YDKE (copy)',
  extension: 'ydke',
  clipboard: true,
  detect: (text) => text.trim().toLowerCase().startsWith(PREFIX),
  import(text: string, index: CardIndex) {
    const sections: DeckSections = {};
    const unknown: string[] = [];
    const trimmed = text.trim();
    if (!trimmed.toLowerCase().startsWith(PREFIX)) {
      return { sections, unknown: [trimmed] };
    }
    const parts = trimmed.slice(PREFIX.length).split('!');
    PARTS.forEach((section, i) => {
      let codes: number[];
      try {
        codes = decode(parts[i] ?? '');
      } catch {
        unknown.push(`Invalid ${section} data`);
        return;
      }
      for (const code of codes) {
        const card = index.byExternalId.get(externalKey(SCHEME, code));
        if (card) addCopies(sections, section, card.id, 1);
        else unknown.push(`Unknown passcode ${code}`);
      }
    });
    return { sections, unknown };
  },
  export(deck: DeckSections, index: CardIndex) {
    const encoded = PARTS.map((section) => {
      const codes: number[] = [];
      for (const [id, qty] of Object.entries(deck[section] ?? {})) {
        const code = index.byId.get(id)?.externalIds?.[SCHEME]?.[0];
        if (code !== undefined) for (let i = 0; i < qty; i++) codes.push(code);
      }
      return encode(codes);
    });
    return `${PREFIX}${encoded.join('!')}!`;
  },
};
