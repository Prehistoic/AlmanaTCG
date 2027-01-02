import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { validateRiftbound } from './rules';
import { checkRiftboundVersion, syncRiftbound } from './sync';

const sections: SectionDef[] = [
  { id: 'legend', label: 'Legend', min: 1, max: 1, singleRow: true, withNext: true },
  { id: 'champion', label: 'Champion', min: 1, max: 1, singleRow: true },
  // The Chosen Champion counts as one of the 40 cards of the main deck. There is no upper limit.
  { id: 'main', label: 'Main Deck', min: 39, max: 999 },
  { id: 'runes', label: 'Rune Deck', min: 12, max: 12 },
  { id: 'battlefields', label: 'Battlefields', min: 3, max: 3, singleRow: true },
  { id: 'side', label: 'Sideboard', min: 0, max: 10 },
];

/** The section headers of the text lists players share, written on export. */
const EXPORT_HEADERS: Record<string, string> = { main: 'MainDeck', runes: 'Runes' };

/** Other headers the import reads: some sites call the Rune Deck "Rune Pool". */
const IMPORT_ALIASES: Record<string, string[]> = { runes: ['Rune Pool'] };

export const riftbound: GameModule = {
  id: 'riftbound',
  name: 'Riftbound',
  image: '/games/riftbound.svg',
  available: true,
  sections,
  sideSection: 'side',
  // Per card name across the main deck and the sideboard; runes, battlefields and the Legend
  // carry their own limits.
  copyLimit: 3,
  validate: validateRiftbound,
  categoryOrder: ['Legend', 'Unit', 'Spell', 'Gear', 'Rune', 'Battlefield'],
  // No rarities: every card is collected by quantity only.
  rarities: [],
  defaultTarget: '',
  // One row: type, the domain buttons (a card has up to two domains), energy and might.
  subcategories: 'none',
  filters: [
    { key: 'category', label: 'Type', primary: true, span: 3 },
    {
      key: 'domain',
      label: 'Domain',
      kind: 'colors',
      max: 2,
      span: 5,
      independent: true,
      options: ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order', 'Colorless'],
    },
    { key: 'cost', label: 'Energy', kind: 'text', span: 2, independent: true },
    { key: 'might', label: 'Might', kind: 'text', span: 2, independent: true },
  ],
  formats: [createTextListFormat(sections, EXPORT_HEADERS, IMPORT_ALIASES)],
  importExample:
    'Legend:\n1 Vi, Piltover Enforcer\n\nChampion:\n1 Vi, Peacekeeper\n\nMainDeck:\n3 Rally\n\nBattlefields:\n1 Star Spring\n\nRunes:\n6 Fury Rune\n6 Order Rune',
  syncCards: syncRiftbound,
  checkVersion: checkRiftboundVersion,
};
