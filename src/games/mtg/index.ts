import { addCopies } from '../import';
import type {
  CardIndex,
  DeckFormat,
  DeckSections,
  GameModule,
  Ruleset,
  SectionDef,
} from '../types';
import { externalKey } from '../types';
import { CATEGORIES, COLOR_NAMES, COMMANDER_SECTION, validateCommander } from './rules';
import { checkMtgVersion, FACE_SCHEME, syncMtg } from './sync';

// A constructed deck has at least 60 cards and no upper limit; the sideboard holds at most 15.
const sections: SectionDef[] = [
  { id: 'main', label: 'Main', min: 60, max: 999 },
  { id: 'sideboard', label: 'Sideboard', min: 0, max: 15 },
];

// Commander: one commander (two with partners) and 98 or 99 other cards, each name once. There
// is no sideboard.
const commanderSections: SectionDef[] = [
  { id: COMMANDER_SECTION, label: 'Commander', min: 1, max: 2, singleRow: true },
  { id: 'main', label: 'Main', min: 98, max: 99 },
];

const rulesets: Ruleset[] = [
  {
    id: 'constructed',
    label: 'Constructed (60 cards)',
    sections,
    sideSection: 'sideboard',
    // Four copies of a card by name across the deck and sideboard; basic lands and a few cards
    // that say otherwise carry their own `copyLimit`.
    copyLimit: 4,
  },
  {
    id: 'commander',
    label: 'Commander',
    sections: commanderSections,
    sideSection: COMMANDER_SECTION,
    copyLimit: 1,
    fallbackSection: 'main',
    validate: validateCommander,
    // Lists that put the commander in the sideboard (MTGO) or have no sideboard here.
    adapt: (deck) => {
      const out = { ...deck };
      const side = out.sideboard;
      const size = Object.values(side ?? {}).reduce((n, q) => n + q, 0);
      if (!out[COMMANDER_SECTION] && side && size > 0 && size <= 2) {
        out[COMMANDER_SECTION] = side;
        delete out.sideboard;
      }
      return out;
    },
    detect: (text) => /^\s*commander\s*:?\s*$/im.test(text),
  },
];

const HEADERS: Record<string, string> = {
  deck: 'main',
  main: 'main',
  maindeck: 'main',
  mainboard: 'main',
  commander: COMMANDER_SECTION,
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
    [COMMANDER_SECTION, 'Commander'],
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
  copyLimit: 4,
  rulesets,
  categoryOrder: [...CATEGORIES.filter((c) => c !== 'Land'), 'Land'],
  // Rarity depends on the printing, not the card: collections count copies of a card only.
  rarities: [],
  defaultTarget: '',
  // One row: type, subtype (typed, with suggestions), mana value and the colour buttons.
  subcategories: 'search',
  filters: [
    { key: 'category', label: 'Type', primary: true, span: 3, options: [...CATEGORIES] },
    { key: 'cost', label: 'Mana value', kind: 'text', span: 2, independent: true },
    {
      key: 'color',
      label: 'Color',
      kind: 'colors',
      span: 4,
      independent: true,
      options: [...Object.values(COLOR_NAMES), 'Colorless'],
    },
  ],
  formats: [arenaFormat],
  importExample:
    '4 Lightning Bolt\n4 Monastery Swiftspear\n20 Mountain\n\nSideboard\n2 Smash to Smithereens',
  syncCards: syncMtg,
  checkVersion: checkMtgVersion,
};
