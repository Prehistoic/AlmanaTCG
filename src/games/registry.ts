import type { ComingSoonGame, GameModule } from './types';
import { lorcana } from './lorcana';
import { marvelchampions } from './marvelchampions';
import { yugioh } from './yugioh';

const comingSoon = (id: string, name: string, image: string): ComingSoonGame => ({
  id,
  name,
  image,
  available: false,
});

export const games: (GameModule | ComingSoonGame)[] = [
  yugioh,
  lorcana,
  marvelchampions,
  comingSoon('mtg', 'Magic: The Gathering', '/games/mtg.svg'),
  comingSoon('digimon', 'Digimon Card Game', '/games/digimon.svg'),
  comingSoon('swu', 'Star Wars: Unlimited', '/games/swu.svg'),
  comingSoon('vanguard', 'Cardfight!! Vanguard', '/games/vanguard.svg'),
  comingSoon('fab', 'Flesh and Blood', '/games/fab.svg'),
  comingSoon('riftbound', 'Riftbound', '/games/riftbound.svg'),
  comingSoon('pokemon', 'Pokémon TCG', '/games/pokemon.svg'),
];

/** The implemented game with this id, if any. */
export function findGame(id: string): GameModule | undefined {
  const game = games.find((g) => g.id === id);
  return game?.available ? game : undefined;
}

export function getGame(id: string): GameModule {
  const game = findGame(id);
  if (!game) throw new Error(`Unknown game: ${id}`);
  return game;
}
