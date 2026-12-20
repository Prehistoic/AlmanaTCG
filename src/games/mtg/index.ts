import { addCopies } from '../import';
import type { CardIndex, DeckFormat, DeckSections, GameModule, SectionDef } from '../types';
import { externalKey } from '../types';
import { CATEGORIES } from './rules';
import { checkMtgVersion, FACE_SCHEME, syncMtg } from './sync';

// A constructed deck has at least 60 cards and no upper limit; the sideboard holds at most 15.
const sections: SectionDef[] = [
  { id: 'main', label: 'Main', min: 60, max: 999 },
  { id: 'sideboard', label: 'Sideboard', min: 0, max: 15 },
];

const HEADERS: Record<string, string> = {
  deck: 'main',
  main: 'main',
  maindeck: 'main',
  mainboard: 'main',
  commander: 'main',
  companion: 'sideboard',
  sideboard: 'sideboard',
};
// "4 Lightning Bolt", "4x Lightning Bolt (M10) 146", "SB: 2 Negate", "1 Wear // Tear (DGM) 135".
const LINE = /^(?:SB:\s*)?(\d+)\s*x?\s+(.+?)(?:\s+\([A-Za-z0-9]{2,6}\)(?:\s+\S+)?)?(?:\s+\*F\*)?$/i;
/** A main deck of this size or more is followed by the sideboard after a blank line (MTGO). */
const MIN_MAIN = 60;

function arenaImport(text: string, index: CardIndex) {
  const result: DeckSections = {};
  const unknown: string[] = [];
  let section: string | null = null;
  let mainCount = 0;
  let afterBlank = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      afterBlank = true;
      continue;
    }
    const header = HEADERS[line.replace(/[:#!]/g, '').trim().toLowerCase()];
    if (header) {
      section = header;
      afterBlank = false;
      continue;
    }
    if (afterBlank && section === null && mainCount >= MIN_MAIN) section = 'sideboard';
    afterBlank = false;
    const m = LINE.exec(line);
    const qty = m ? Number(m[1]) : 1;
    const name = (m ? m[2] : line.replace(/^SB:\s*/i, '')).replace(/[‘’]/g, "'").trim();
    const key = name.toLowerCase();
    const card = index.byName.get(key) ?? index.byExternalId.get(externalKey(FACE_SCHEME, key));
    if (!card) {
      unknown.push(line);
      continue;
    }
    const target = /^SB:/i.test(line) ? 'sideboard' : (section ?? card.section);
    if (target === 'main') mainCount += qty;
    addCopies(result, target, card.id, qty);
  }
  return { sections: result, unknown };
}

function arenaExport(deck: DeckSections, index: CardIndex): string {
  const blocks: string[] = [];
  for (const [id, label] of [
    ['main', 'Deck'],
    ['sideboard', 'Sideboard'],
  ]) {
    const entries = Object.entries(deck[id] ?? {}).filter(([, q]) => q > 0);
    if (!entries.length) continue;
    blocks.push(
      [label, ...entries.map(([c, q]) => `${q} ${index.byId.get(c)?.name ?? c}`)].join('\n'),
    );
  }
  return blocks.join('\n\n') + '\n';
}

const arenaFormat: DeckFormat = {
  id: 'arena',
  label: 'MTG Arena / MTGO text',
  extension: 'txt',
  import: arenaImport,
  export: arenaExport,
};

export const mtg: GameModule = {
  id: 'mtg',
  name: 'Magic: The Gathering',
  image: '/games/mtg.svg',
  available: true,
  sections,
  sideSection: 'sideboard',
  // Four copies of a card by name across the deck and sideboard; basic lands and a few cards
  // that say otherwise carry their own `copyLimit`.
  copyLimit: 4,
  categoryOrder: [...CATEGORIES.filter((c) => c !== 'Land'), 'Land'],
  // Rarity depends on the printing, not the card: collections count copies of a card only.
  rarities: [],
  defaultTarget: '',
  filters: [
    { key: 'category', label: 'Type', primary: true },
    { key: 'color', label: 'Color' },
    { key: 'cost', label: 'Mana value', kind: 'text' },
  ],
  formats: [arenaFormat],
  importExample:
    '4 Lightning Bolt\n4 Monastery Swiftspear\n20 Mountain\n\nSideboard\n2 Smash to Smithereens',
  syncCards: syncMtg,
  checkVersion: checkMtgVersion,
};
