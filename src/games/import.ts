import type { CardIndex, DeckFormat, DeckSections, GameModule, ImportResult } from './types';

/** Picks the import format from the file extension, falling back to sniffing the content. */
export function pickFormat(game: GameModule, text: string, filename?: string): DeckFormat {
  const ext = filename?.split('.').pop()?.toLowerCase();
  const byExt = game.formats.find((f) => f.extension === ext);
  if (byExt) return byExt;
  return (
    game.formats.find((f) => f.detect?.(text)) ??
    game.formats.find((f) => !f.detect) ??
    game.formats[0]
  );
}

/** Adds `qty` copies of a card to a section of an import result. */
export function addCopies(sections: DeckSections, section: string, cardId: string, qty: number) {
  sections[section] ??= {};
  sections[section][cardId] = (sections[section][cardId] ?? 0) + qty;
}

export function parseImport(
  game: GameModule,
  index: CardIndex,
  text: string,
  filename?: string,
): ImportResult {
  return pickFormat(game, text, filename).import(text, index);
}
