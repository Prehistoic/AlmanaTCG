import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { validateLorcana } from './rules';
import { checkLorcanaVersion, syncLorcana } from './sync';

// A constructed deck has at least 60 cards and no upper limit.
const sections: SectionDef[] = [{ id: 'main', label: 'Main', min: 60, max: 999 }];

export const lorcana: GameModule = {
  id: 'lorcana',
  name: 'Disney Lorcana',
  image: '/games/lorcana.svg',
  available: true,
  sections,
  copyLimit: 4,
  validate: validateLorcana,
  categoryOrder: ['Character', 'Action', 'Item', 'Location'],
  // Lorcana cards have no rarity handling in this app.
  rarities: [],
  defaultTarget: '',
  filters: [
    { key: 'category', label: 'Type', primary: true },
    { key: 'ink', label: 'Ink' },
    { key: 'cost', label: 'Cost', kind: 'text' },
    { key: 'inkwell', label: 'Inkwell' },
  ],
  // "4 Elsa - Snow Queen" lines, as exported by Dreamborn, Inkable and similar tools.
  formats: [createTextListFormat(sections)],
  importExample: '4 Elsa - Snow Queen\n3 Mickey Mouse - Brave Little Tailor\n2 Be Our Guest',
  syncCards: syncLorcana,
  checkVersion: checkLorcanaVersion,
};
