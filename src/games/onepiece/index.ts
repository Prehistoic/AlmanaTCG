import type { GameModule, SectionDef } from '../types';
import { validateOnePiece } from './rules';
import {
  checkOnePieceVersion,
  DEFAULT_COPIES,
  LEADER_SECTION,
  MAIN_SECTION,
  syncOnePiece,
} from './sync';
import { createOnePieceTextFormat } from './text';

const TYPES = ['Leader', 'Character', 'Event', 'Stage'];
const COLORS = ['Red', 'Green', 'Blue', 'Purple', 'Black', 'Yellow'];

// One Leader, and a main deck of exactly 50 cards (the DON!! deck is always 10 cards: not tracked).
const sections: SectionDef[] = [
  { id: LEADER_SECTION, label: 'Leader', min: 1, max: 1, singleRow: true },
  { id: MAIN_SECTION, label: 'Main deck', min: 50, max: 50 },
];

export const onepiece: GameModule = {
  id: 'onepiece',
  name: 'One Piece Card Game',
  image: '/games/onepiece.svg',
  available: true,
  sections,
  // 4 copies of a card number.
  copyLimit: DEFAULT_COPIES,
  validate: validateOnePiece,
  categoryOrder: TYPES,
  // Rarity belongs to the print (alternate arts share a card number): quantities only.
  rarities: [],
  defaultTarget: '',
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
    { key: 'cost', label: 'Cost', kind: 'text', span: 2, independent: true },
    { key: 'power', label: 'Power', kind: 'text', span: 2, independent: true },
  ],
  formats: [createOnePieceTextFormat(sections)],
  importExample: '1xOP01-001\n4xOP01-006\n4xOP01-016',
  syncCards: syncOnePiece,
  checkVersion: checkOnePieceVersion,
};
