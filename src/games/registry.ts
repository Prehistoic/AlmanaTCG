import type { ComingSoonGame, GameModule } from './types';
import { digimon } from './digimon';
import { fab } from './fab';
import { lorcana } from './lorcana';
import { marvelchampions } from './marvelchampions';
import { mtg } from './mtg';
import { pokemon } from './pokemon';
import { riftbound } from './riftbound';
import { swu } from './swu';
import { onepiece } from './onepiece';
import { yugioh } from './yugioh';

const comingSoon = (id: string, name: string, image: string): ComingSoonGame => ({
  id,
  name,
  image,
  available: false,
});

const all: (GameModule | ComingSoonGame)[] = [
  yugioh,
  lorcana,
  marvelchampions,
  mtg,
  digimon,
  swu,
  // The picture is pre-blurred (an SVG filter, drawn once) instead of blurred live by the browser.
  comingSoon('vanguard', 'Cardfight!! Vanguard', '/games/vanguard-soon.svg'),
  fab,
  riftbound,
  pokemon,
  onepiece,
];

/** The games shown on the home screen: the ones that are implemented first, coming soon ones last. */
export const games: (GameModule | ComingSoonGame)[] = [
  ...all.filter((g) => g.available),
  ...all.filter((g) => !g.available),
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
