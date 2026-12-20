import type { GameModule, SectionDef } from '../types';
import { plainFormat, ptcglFormat } from './ptcgl';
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
  // Four copies of a card name across all its printings (`limitKey`); basic Energy, ACE SPEC, Prism Star and Radiant cards carry
  // their own limit.
  copyLimit: 4,
  validate: validatePokemonDeck,
  categoryOrder: ['Pokémon', 'Trainer', 'Energy'],
  // Rarity does not matter for playing; every card is collected by quantity only.
  rarities: [],
  defaultTarget: '',
  // Every printing is a card of its own, so the list is narrowed by type and by what is on the card.
  subcategories: 'none',
  filters: [
    { key: 'category', label: 'Type', primary: true, span: 6 },
    {
      key: 'type',
      label: 'Energy type',
      kind: 'colors',
      max: 1,
      independent: true,
      span: 6,
      options: [
        'Grass',
        'Fire',
        'Water',
        'Lightning',
        'Psychic',
        'Fighting',
        'Darkness',
        'Metal',
        'Dragon',
        'Fairy',
        'Colorless',
      ],
    },
  ],
  formats: [ptcglFormat, plainFormat(sections)],
  importExample:
    "4 Professor's Research SVI 189\n4 Charmander OBF 26\n2 Charizard ex OBF 125\n10 Fire Energy",
  syncCards: syncPokemon,
  checkVersion: checkPokemonVersion,
};
