/** The same URL with the other of the .png / .jpg extensions, or undefined for other formats. */
export function alternateImageUrl(url: string): string | undefined {
  const m = /^(.*)\.(png|jpg)(\?.*)?$/.exec(url);
  if (!m) return undefined;
  return `${m[1]}.${m[2] === 'png' ? 'jpg' : 'png'}${m[3] ?? ''}`;
}
