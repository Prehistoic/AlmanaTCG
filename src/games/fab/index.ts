import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { fabraryFormat } from './fabrary';
import { validateFabDeck } from './rules';
import { checkFabVersion, syncFab } from './sync';

// Classic Constructed: 1 hero, at least 60 deck cards, and at most 80 deck + arena cards (checked
// in `validate`; the sections bound each part by the pool size).
const sections: SectionDef[] = [
  { id: 'hero', label: 'Hero', min: 1, max: 1, singleRow: true },
  { id: 'main', label: 'Deck', min: 60, max: 80 },
  { id: 'arena', label: 'Equipment & weapons', min: 0, max: 80 },
];

export const fab: GameModule = {
  id: 'fab',
  name: 'Flesh and Blood',
  image: '/games/fab.svg',
  available: true,
  sections,
  // Three copies of each card name and pitch (every card id carries its pitch); Legendary cards
  // carry their own limit of one.
  copyLimit: 3,
  categoryOrder: [
    'Hero',
    'Weapon',
    'Equipment',
    'Attack Action',
    'Action',
    'Attack Reaction',
    'Defense Reaction',
    'Instant',
    'Resource',
    'Block',
    'Other',
  ],
  rarities: [],
  defaultTarget: '',
  filters: [
    { key: 'category', label: 'Type', primary: true },
    { key: 'class', label: 'Class' },
    { key: 'talent', label: 'Talent' },
    { key: 'pitch', label: 'Pitch' },
    { key: 'cost', label: 'Cost', kind: 'text' },
    { key: 'power', label: 'Power', kind: 'text' },
    { key: 'defense', label: 'Defense', kind: 'text' },
    { key: 'legality', label: 'Legality' },
  ],
  formats: [fabraryFormat, createTextListFormat(sections)],
  importExample:
    'Hero: Dorinthea Ironsong\n1x Dawnblade\n3x Wounded Bull (red)\n3x Sigil of Solace (blue)',
  validate: validateFabDeck,
  syncCards: syncFab,
  checkVersion: checkFabVersion,
};
