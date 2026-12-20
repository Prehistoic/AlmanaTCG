/** The same URL with the other of the .png / .jpg extensions, or undefined for other formats. */
export function alternateImageUrl(url: string): string | undefined {
  const m = /^(.*)\.(png|jpg)(\?.*)?$/.exec(url);
  if (!m) return undefined;
  return `${m[1]}.${m[2] === 'png' ? 'jpg' : 'png'}${m[3] ?? ''}`;
}

/**
 * The pictures to try for a card, in order: its own URL, then the fallbacks its game gives, or
 * else the other .png / .jpg extension.
 */
export function imageCandidates(card: { imageUrl: string; imageFallbacks?: string[] }): string[] {
  const other = alternateImageUrl(card.imageUrl);
  const rest = card.imageFallbacks ?? (other ? [other] : []);
  return [card.imageUrl, ...rest].filter((url, i, all) => url !== '' && all.indexOf(url) === i);
}
