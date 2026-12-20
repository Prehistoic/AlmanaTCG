import type { GameModule, SectionDef } from '../types';
import { validateDigimon } from './rules';
import {
  checkDigimonVersion,
  DEFAULT_COPIES,
  EGG_SECTION,
  MAIN_SECTION,
  syncDigimon,
} from './sync';
import { createDigimonTextFormat } from './text';

const TYPES = ['Digi-Egg', 'Digimon', 'Option', 'Tamer'];
const COLORS = ['Red', 'Blue', 'Yellow', 'Green', 'Black', 'Purple', 'White'];

// The Digi-Egg deck is separate from the 50 main cards.
const sections: SectionDef[] = [
  { id: EGG_SECTION, label: 'Digi-Egg', min: 0, max: 5, singleRow: true },
  { id: MAIN_SECTION, label: 'Main', min: 50, max: 50 },
];

export const digimon: GameModule = {
  id: 'digimon',
  name: 'Digimon Card Game',
  image: '/games/digimon.svg',
  available: true,
  sections,
  sideSection: EGG_SECTION,
  // 4 copies of a card number; the cards that allow 50 carry their own `copyLimit`.
  copyLimit: DEFAULT_COPIES,
  validate: validateDigimon,
  categoryOrder: ['Digi-Egg', 'Digimon', 'Tamer', 'Option'],
  // No rarities: every card is collected by quantity only.
  rarities: [],
  defaultTarget: '',
  // One row: type, the colour buttons (a card can have two colours), level and play cost.
  subcategories: 'none',
  filters: [
    { key: 'category', label: 'Type', primary: true, span: 3, options: TYPES },
    {
      key: 'color',
      label: 'Color',
      kind: 'colors',
      max: 2,
      span: 5,
      independent: true,
      options: COLORS,
    },
    { key: 'level', label: 'Level', kind: 'text', span: 2, independent: true },
    { key: 'cost', label: 'Play cost', kind: 'text', span: 2, independent: true },
  ],
  formats: [createDigimonTextFormat(sections)],
  importExample: '4 Yokomon BT1-001\n4 Agumon BT1-010\n3 Greymon BT1-015',
  syncCards: syncDigimon,
  checkVersion: checkDigimonVersion,
};
