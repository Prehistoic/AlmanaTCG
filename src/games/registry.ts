import type { GameModule } from './types';
import { yugioh } from './yugioh';

function comingSoon(id: string, name: string, tagline: string, artwork: string, glyph: string): GameModule {
  return {
    id,
    name,
    tagline,
    artwork,
    glyph,
    available: false,
    sections: [],
    rarities: [],
    defaultTarget: '',
    filters: [],
    formats: [],
  };
}

export const games: GameModule[] = [
  yugioh,
  comingSoon('mtg', 'Magic: The Gathering', 'Planeswalkers', 'linear-gradient(135deg, #1c6b5a, #0b1f2a)', '✦'),
  comingSoon('digimon', 'Digimon Card Game', 'Digital monsters', 'linear-gradient(135deg, #1b7be0, #0a1a40)', '◈'),
  comingSoon('swu', 'Star Wars: Unlimited', 'Galaxy at war', 'linear-gradient(135deg, #c8352b, #12121f)', '★'),
  comingSoon('vanguard', 'Cardfight!! Vanguard', 'Ride!', 'linear-gradient(135deg, #7a3cd1, #1a0f33)', '⚔'),
];

export function getGame(id: string): GameModule {
  const game = games.find((g) => g.id === id);
  if (!game) throw new Error(`Unknown game: ${id}`);
  return game;
}
