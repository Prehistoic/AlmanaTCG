import type { GameModule, SectionDef } from '../types';
import { marvelJsonFormat } from './json';
import { validateMarvelDeck } from './rules';
import { checkMarvelChampionsVersion, syncMarvelChampions } from './sync';
import { createMarvelTextFormat } from './text';

// The hero identity is a section of its own so that it is not counted in the 40-50 cards.
const sections: SectionDef[] = [
  { id: 'hero', label: 'Hero', min: 1, max: 1, singleRow: true },
  { id: 'main', label: 'Deck', min: 40, max: 50 },
];

export const marvelchampions: GameModule = {
  id: 'marvelchampions',
  name: 'Marvel Champions',
  image: '/games/marvelchampions.svg',
  available: true,
  sections,
  // Most cards allow 3 copies; the cards that differ carry their own `copyLimit`.
  copyLimit: 3,
  categoryOrder: ['Hero', 'Ally', 'Event', 'Resource', 'Support', 'Upgrade', 'Side Scheme'],
  // No rarities: every card is collected by quantity only.
  rarities: [],
  defaultTarget: '',
  filters: [
    { key: 'category', label: 'Type', primary: true },
    { key: 'aspect', label: 'Aspect' },
    { key: 'cost', label: 'Cost', kind: 'text' },
    { key: 'pack', label: 'Pack' },
  ],
  formats: [marvelJsonFormat, createMarvelTextFormat(sections)],
  importExample:
    '1x Spider-Man (01001a)\n3x Chase Them Down\n3x Relentless Assault\n\nor a MarvelCDB deck JSON or text export',
  validate: validateMarvelDeck,
  syncCards: syncMarvelChampions,
  checkVersion: checkMarvelChampionsVersion,
};
