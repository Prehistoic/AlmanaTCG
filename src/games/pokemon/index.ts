import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { ptcglFormat } from './ptcgl';
import { validatePokemonDeck } from './rules';
import { checkPokemonVersion, syncPokemon } from './sync';

// A deck is exactly 60 cards.
const sections: SectionDef[] = [{ id: 'main', label: 'Main', min: 60, max: 60 }];

export const pokemon: GameModule = {
  id: 'pokemon',
  name: 'Pokémon TCG',
  image: '/games/pokemon.svg',
  available: true,
  sections,
  // Four copies of a card by name; basic Energy, ACE SPEC, Prism Star and Radiant cards carry
  // their own limit.
  copyLimit: 4,
  validate: validatePokemonDeck,
  categoryOrder: ['Pokémon', 'Trainer', 'Energy'],
  // Rarity does not matter for playing; every card is collected by quantity only.
  rarities: [],
  defaultTarget: '',
  filters: [
    { key: 'category', label: 'Type', primary: true },
    { key: 'type', label: 'Energy type' },
    { key: 'hp', label: 'HP', kind: 'text' },
    { key: 'format', label: 'Format' },
    { key: 'regulation', label: 'Regulation' },
    { key: 'set', label: 'Set' },
  ],
  formats: [
    ptcglFormat,
    { ...createTextListFormat(sections), id: 'plain', label: 'Plain text', extension: 'txt' },
  ],
  importExample:
    "4 Professor's Research SVI 189\n4 Charmander OBF 26\n2 Charizard ex OBF 125\n10 Fire Energy",
  syncCards: syncPokemon,
  checkVersion: checkPokemonVersion,
};
