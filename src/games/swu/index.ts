import type { GameModule, SectionDef } from '../types';
import { swuJsonFormat } from './json';
import { validateSwuDeck } from './rules';
import { checkSwuVersion, syncSwu } from './sync';
import { createSwuTextFormat } from './text';

// The leader and the base are sections of their own, outside the 50 cards of the deck.
const sections: SectionDef[] = [
  { id: 'leader', label: 'Leader', min: 1, max: 1, singleRow: true },
  { id: 'base', label: 'Base', min: 1, max: 1, singleRow: true },
  // A deck has at least 50 cards and no upper limit.
  { id: 'main', label: 'Deck', min: 50, max: 999 },
  { id: 'side', label: 'Sideboard', min: 0, max: 10, singleRow: true },
];

export const swu: GameModule = {
  id: 'swu',
  name: 'Star Wars: Unlimited',
  image: '/games/swu.svg',
  available: true,
  sections,
  sideSection: 'side',
  copyLimit: 3,
  validate: validateSwuDeck,
  categoryOrder: ['Leader', 'Base', 'Unit', 'Event', 'Upgrade'],
  // Ordered from lowest to highest.
  rarities: [
    { code: 'C', name: 'Common', color: '#8b93a1' },
    { code: 'U', name: 'Uncommon', color: '#7fd1c7' },
    { code: 'R', name: 'Rare', color: '#d4a017' },
    { code: 'L', name: 'Legendary', color: '#4aa3ff' },
    { code: 'S', name: 'Special', color: '#c77dff' },
  ],
  rarityRows: [['C', 'U', 'R', 'L', 'S']],
  defaultTarget: 'C',
  // Bases have no subcategory to filter on.
  subcategoryExcludedFor: ['Base'],
  // Two full rows: type and subcategory, then the aspect buttons (a card has up to two) and cost.
  filters: [
    { key: 'category', label: 'Type', primary: true },
    {
      key: 'aspect',
      label: 'Aspect',
      kind: 'colors',
      max: 2,
      span: 8,
      independent: true,
      options: ['Vigilance', 'Command', 'Aggression', 'Cunning', 'Villainy', 'Heroism'],
    },
    { key: 'cost', label: 'Cost', kind: 'text', span: 4, independent: true },
  ],
  formats: [swuJsonFormat, createSwuTextFormat(sections)],
  importExample:
    "Leader:\n1x Luke Skywalker | Faithful Friend\nBase:\n1x Administrator's Tower | Cloud City\nDeck:\n3x Vanquish\n3x Rebel Pathfinder\n\nor a SWUDB deck JSON",
  syncCards: syncSwu,
  checkVersion: checkSwuVersion,
};
