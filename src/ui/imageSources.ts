/** True for a picture wider than it is tall: a card printed sideways (battlefield, base, plane...). */
export const isLandscape = (width: number, height: number): boolean => width > height && height > 0;

/**
 * True for a Riftbound battlefield whose picture is stored upright (portrait) with the card drawn
 * sideways in it, as some sets' files are; it has to be turned a quarter turn to read. The other
 * battlefields are stored as landscape pictures (see `isLandscape`).
 */
export const isSidewaysBattlefield = (category: string, width: number, height: number): boolean =>
  category === 'Battlefield' && height > width && width > 0;

/** The same URL with the other of the .png / .jpg extensions, or undefined for other formats. */
export function alternateImageUrl(url: string): string | undefined {
  const m = /^(.*)\.(png|jpg)(\?.*)?$/.exec(url);
  if (!m) return undefined;
  return `${m[1]}.${m[2] === 'png' ? 'jpg' : 'png'}${m[3] ?? ''}`;
}

// Smaller versions of the pictures that some sources can resize: lists show cards about 100 px
// wide, so the full size is only worth loading for the preview.
const THUMBNAILS: [RegExp, string][] = [
  // Scryfall: normal (about 84 KB) -> small (about 12 KB)
  [/^(https:\/\/cards\.scryfall\.io\/)normal\//, '$1small/'],
  // Riot's CDN, as built by the Riftbound module: w=400 -> w=240 (62 KB -> 25 KB)
  [/^(https:\/\/cmsassets\.rgpub\.io\/[^?]+\.png\?w=)400(&)/, '$1240$2'],
];

/** The small version of a card picture when the source has one, else the URL itself. */
export function thumbnailUrl(url: string): string {
  for (const [pattern, replacement] of THUMBNAILS) {
    if (pattern.test(url)) return url.replace(pattern, replacement);
  }
  return url;
}

/**
 * The pictures to try for a card, in order: its own URL (the small version unless `full`), then
 * the fallbacks its game gives, or else the other .png / .jpg extension.
 */
export function imageCandidates(
  card: { imageUrl: string; imageFallbacks?: string[] },
  full = true,
): string[] {
  const other = alternateImageUrl(card.imageUrl);
  const rest = card.imageFallbacks ?? (other ? [other] : []);
  if (!card.imageUrl) return [];
  const small = full ? card.imageUrl : thumbnailUrl(card.imageUrl);
  return small === card.imageUrl ? [card.imageUrl, ...rest] : [small, card.imageUrl, ...rest];
}
