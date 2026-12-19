import type { GameModule } from './types';
import { yugioh } from './yugioh';

function comingSoon(id: string, name: string, image: string): GameModule {
  return {
    id,
    name,
    image,
    available: false,
    sections: [],
    copyLimit: 3,
    rarities: [],
    defaultTarget: '',
    filters: [],
    formats: [],
  };
}

export const games: GameModule[] = [
  yugioh,
  comingSoon('mtg', 'Magic: The Gathering', '/games/mtg.svg'),
  comingSoon('digimon', 'Digimon Card Game', '/games/digimon.svg'),
  comingSoon('swu', 'Star Wars: Unlimited', '/games/swu.svg'),
  comingSoon('vanguard', 'Cardfight!! Vanguard', '/games/vanguard.svg'),
  comingSoon('fab', 'Flesh and Blood', '/games/fab.svg'),
  comingSoon('riftbound', 'Riftbound', '/games/riftbound.svg'),
  comingSoon('pokemon', 'Pokémon TCG', '/games/pokemon.svg'),
];

export function getGame(id: string): GameModule {
  const game = games.find((g) => g.id === id);
  if (!game) throw new Error(`Unknown game: ${id}`);
  return game;
}
