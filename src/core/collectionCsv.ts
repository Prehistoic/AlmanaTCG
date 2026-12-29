import {
  hasRarities,
  rarityOrder,
  type Card,
  type CardIndex,
  type GameModule,
} from '../games/types';

export const MAX_CSV_BYTES = 2_000_000;
const MAX_QTY = 9999;

/** One validated row: add `qty` copies of `cardId` in `rarity`, and set its target if given. */
export interface OwnedEntry {
  cardId: string;
  rarity: string;
  qty: number;
  target?: string;
}

export interface CsvRowError {
  /** 1-based data row (the header is not counted). */
  row: number;
  card: string;
  reason: string;
}

export interface CollectionCsvResult {
  entries: OwnedEntry[];
  errors: CsvRowError[];
}

/** Splits CSV text into rows of cells: quotes, doubled quotes, CRLF and a BOM are handled. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    cell = '';
    if (row.some((c) => c.trim() !== '')) rows.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const ch = src.charAt(i);
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src.charAt(i + 1) === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') endRow();
    else if (ch !== '\r') cell += ch;
  }
  endRow();
  return rows;
}

const norm = (v: string) => v.trim().toLowerCase();

/**
 * Validates a collection CSV (columns Card, Rarity, Quantity, Target; all but Card are optional).
 * Bad rows are reported and skipped; a file that cannot be read at all throws an Error.
 */
export function parseCollectionCsv(
  text: string,
  game: GameModule,
  index: CardIndex,
): CollectionCsvResult {
  if (text.length > MAX_CSV_BYTES) throw new Error('The file is too large to import.');
  const rows = parseCsv(text);
  const [header, ...body] = rows;
  if (!header) throw new Error('The file is empty.');
  const col = (name: string) => header.findIndex((h) => norm(h) === name);
  const cardCol = col('card');
  if (cardCol < 0) throw new Error('The header must contain a "Card" column.');
  // Rarity only matters to some games: elsewhere the column is ignored.
  const withRarity = hasRarities(game);
  const rarityCol = withRarity ? col('rarity') : -1;
  const qtyCol = col('quantity');
  const targetCol = withRarity ? col('target') : -1;

  const defaultRarity = rarityOrder(game)[0] ?? '';
  const rarityByKey = new Map<string, string>();
  for (const r of game.rarities) {
    rarityByKey.set(norm(r.code), r.code);
    rarityByKey.set(norm(r.name), r.code);
  }
  for (const [old, current] of Object.entries(game.legacyRarities ?? {}))
    rarityByKey.set(norm(old), current);

  const entries: OwnedEntry[] = [];
  const errors: CsvRowError[] = [];
  body.forEach((cells, i) => {
    const row = i + 1;
    const name = (cells[cardCol] ?? '').trim();
    const fail = (reason: string) => errors.push({ row, card: name || `(row ${row})`, reason });
    if (!name) return fail('Card name is missing');
    const card = index.byName.get(norm(name));
    if (!card) return fail('Card not recognised');

    const rarityText = rarityCol < 0 ? '' : (cells[rarityCol] ?? '').trim();
    const rarity = rarityText ? rarityByKey.get(norm(rarityText)) : defaultRarity;
    if (rarity === undefined) return fail(`Rarity "${rarityText}" not recognised`);

    const targetText = targetCol < 0 ? '' : (cells[targetCol] ?? '').trim();
    const target = targetText ? rarityByKey.get(norm(targetText)) : undefined;
    if (targetText && target === undefined) return fail(`Target "${targetText}" not recognised`);

    const qtyText = qtyCol < 0 ? '' : (cells[qtyCol] ?? '').trim();
    const qty = qtyText ? Number(qtyText) : 1;
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY)
      return fail(`Quantity "${qtyText}" must be a whole number from 1 to ${MAX_QTY}`);

    entries.push({ cardId: card.id, rarity, qty, ...(target ? { target } : {}) });
  });
  return { entries, errors };
}

const esc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** A correctly formatted CSV: the header and one example row. */
export function collectionTemplateCsv(game: GameModule, cards: readonly Card[]): string {
  const withRarity = hasRarities(game);
  const lines = [withRarity ? 'Card,Rarity,Quantity,Target' : 'Card,Quantity'];
  const example = cards.find((c) => /^[\p{L}\p{N}]/u.test(c.name)) ?? cards[0];
  if (example)
    lines.push(
      [
        esc(example.name),
        ...(withRarity ? [esc(rarityOrder(game)[0] ?? ''), '1', ''] : ['1']),
      ].join(','),
    );
  return lines.join('\n') + '\n';
}

type Owned = Record<string, Record<string, number>>;

/** Returns `owned` with the entries added to the existing quantities (nothing is overwritten). */
export function addOwned(owned: Owned, entries: readonly OwnedEntry[]): Owned {
  const next: Owned = { ...owned };
  for (const { cardId, rarity, qty } of entries) {
    const byRarity = { ...(next[cardId] ?? {}) };
    byRarity[rarity] = (byRarity[rarity] ?? 0) + qty;
    next[cardId] = byRarity;
  }
  return next;
}

/** Returns `targets` with the target rarity of every entry that has one (the last one wins). */
export function applyTargets(
  targets: Record<string, string>,
  entries: readonly OwnedEntry[],
): Record<string, string> {
  const next = { ...targets };
  for (const { cardId, target } of entries) if (target) next[cardId] = target;
  return next;
}
