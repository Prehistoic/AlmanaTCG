import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { validateRiftbound } from './rules';
import { checkRiftboundVersion, syncRiftbound } from './sync';

const sections: SectionDef[] = [
  { id: 'legend', label: 'Legend', min: 1, max: 1, singleRow: true },
  // The Chosen Champion is one of the main deck cards. There is no upper limit on the size.
  { id: 'main', label: 'Main Deck', min: 40, max: 999 },
  { id: 'runes', label: 'Rune Deck', min: 12, max: 12 },
  { id: 'battlefields', label: 'Battlefields', min: 3, max: 3, singleRow: true },
  { id: 'side', label: 'Sideboard', min: 0, max: 8 },
];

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
  formats: [createTextListFormat(sections)],
  importExample:
    'Legend:\n1 Vi - Piltover Enforcer\n\nMain Deck:\n3 Vi - Peacekeeper\n\nRune Deck:\n6 Fury Rune\n6 Order Rune',
  syncCards: syncRiftbound,
  checkVersion: checkRiftboundVersion,
};
