import { createTextListFormat } from '../textlist';
import type { GameModule, Ruleset, SectionDef } from '../types';
import { fabraryFormat } from './fabrary';
import { CONSTRUCTED, SILVER_AGE, validateFabDeck, validateFabFormat } from './rules';
import { checkFabVersion, syncFab } from './sync';

// Constructed: 1 adult hero, at least 60 deck cards, and at most 80 deck + arena cards (checked in
// `validate`; the sections bound each part by the pool size).
const sections: SectionDef[] = [
  { id: 'hero', label: 'Hero', min: 1, max: 1, singleRow: true },
  { id: 'main', label: 'Deck', min: 60, max: CONSTRUCTED.poolLimit },
  { id: 'arena', label: 'Equipment & weapons', min: 0, max: CONSTRUCTED.poolLimit },
];

// Silver Age: 1 young hero, exactly 40 deck cards, at most 55 deck + arena cards, 2 copies of a card.
const silverAgeSections: SectionDef[] = [
  { id: 'hero', label: 'Hero', min: 1, max: 1, singleRow: true },
  { id: 'main', label: 'Deck', min: 40, max: 40 },
  { id: 'arena', label: 'Equipment & weapons', min: 0, max: SILVER_AGE.poolLimit },
];

// The first ruleset is the default one, so decks saved before formats existed stay Constructed.
const rulesets: Ruleset[] = [
  {
    id: 'constructed',
    label: CONSTRUCTED.name,
    sections,
    copyLimit: 3,
    validate: validateFabDeck,
  },
  {
    id: 'silver-age',
    label: SILVER_AGE.name,
    sections: silverAgeSections,
    // Two copies of each card name and pitch; Legendary cards keep their own limit of one.
    copyLimit: 2,
    validate: validateFabFormat(SILVER_AGE),
    detect: (text) => /^\s*format\s*:\s*silver age/im.test(text),
  },
];

export const fab: GameModule = {
  id: 'fab',
  name: 'Flesh and Blood',
  image: '/games/fab.svg',
  available: true,
  sections,
  rulesets,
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
  ],
  formats: [fabraryFormat, createTextListFormat(sections)],
  importExample:
    'Hero: Dorinthea Ironsong\n1x Dawnblade\n3x Wounded Bull (red)\n3x Sigil of Solace (blue)',
  validate: validateFabDeck,
  syncCards: syncFab,
  checkVersion: checkFabVersion,
};
