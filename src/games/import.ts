import type { CardIndex, DeckFormat, GameModule, ImportResult } from './types';

/** Picks the import format from the file extension, falling back to sniffing the content. */
export function pickFormat(game: GameModule, text: string, filename?: string): DeckFormat {
  const ext = filename?.split('.').pop()?.toLowerCase();
  const byExt = game.formats.find((f) => f.extension === ext);
  if (byExt) return byExt;
  const looksLikeYdk = /^(#main|#extra|!side)\s*$/im.test(text);
  return (
    (looksLikeYdk && game.formats.find((f) => f.id === 'ydk')) ||
    game.formats[game.formats.length - 1]
  );
}

export function parseImport(
  game: GameModule,
  index: CardIndex,
  text: string,
  filename?: string,
): ImportResult {
  return pickFormat(game, text, filename).import(text, index);
}
