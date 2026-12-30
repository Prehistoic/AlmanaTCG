import type { CardIndex, DeckFormat } from '../games/types';
import type { Deck, Group } from '../store/model';
import type { ZipFile } from './zip';

const MAX_NAME = 100;
// eslint-disable-next-line no-control-regex -- control characters are exactly what is removed
const UNSAFE = /[\\/:*?"<>|\u0000-\u001f\u007f]/g;
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/**
 * A name usable as a file or directory name on any system: no separators, reserved or control
 * characters, no dot-only name, no trailing dot or space, no Windows device name, bounded length.
 */
export function safeEntryName(name: string, fallback: string): string {
  const cleaned = name.replace(UNSAFE, '_').trim();
  if (/^\.+$/.test(cleaned)) return '_';
  const bounded = cleaned.slice(0, MAX_NAME).replace(/[. ]+$/, '');
  if (!bounded) return fallback;
  return DEVICE.test(bounded.split('.')[0] ?? '') ? `_${bounded}` : bounded;
}

/** Hands out names that differ from the ones given before, ignoring case. */
function uniqueNamer(suffix = '') {
  const used = new Set<string>();
  return (base: string): string => {
    let name = base;
    for (let n = 2; used.has(`${name}${suffix}`.toLowerCase()); n++) name = `${base} (${n})`;
    used.add(`${name}${suffix}`.toLowerCase());
    return name;
  };
}

/**
 * The files of a deck export: one per deck, in the given format. Decks of a selected group go in
 * a directory named after the group; decks without a group are always exported, at the root.
 * Names are made safe and unique within their directory.
 */
export function deckExportFiles(
  decks: readonly Deck[],
  groups: readonly Group[],
  selectedGroupIds: ReadonlySet<string>,
  format: DeckFormat,
  index: CardIndex,
): ZipFile[] {
  const ext = `.${format.extension}`;
  const files: ZipFile[] = [];
  const add = (dir: string, namer: (base: string) => string, deck: Deck) => {
    files.push({
      name: `${dir}${namer(safeEntryName(deck.name, 'deck'))}${ext}`,
      content: format.export(deck.sections, index),
    });
  };

  const rootNamer = uniqueNamer(ext);
  for (const deck of decks) if (!deck.groupId) add('', rootNamer, deck);

  const dirNamer = uniqueNamer();
  for (const group of groups) {
    if (!selectedGroupIds.has(group.id)) continue;
    const dir = `${dirNamer(safeEntryName(group.name, 'group'))}/`;
    const namer = uniqueNamer(ext);
    for (const deck of decks) if (deck.groupId === group.id) add(dir, namer, deck);
  }
  return files;
}
