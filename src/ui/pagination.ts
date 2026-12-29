/** The page buttons to show: first, last, and the pages around the current one, with gaps as null. */
export function pageButtons(current: number, count: number): (number | null)[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  const wanted = new Set([0, count - 1, current - 1, current, current + 1]);
  if (current < 3) for (let i = 0; i < 5; i++) wanted.add(i);
  if (current > count - 4) for (let i = count - 5; i < count; i++) wanted.add(i);
  const pages = [...wanted].filter((p) => p >= 0 && p < count).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  pages.forEach((p, i) => {
    const gap = i > 0 ? p - pages[i - 1] : 0;
    if (gap === 2) out.push(p - 1);
    else if (gap > 2) out.push(null);
    out.push(p);
  });
  return out;
}

/** The number of pages for `total` items (at least one, so an empty list still has a page 0). */
export const pageCountOf = (total: number, size: number): number =>
  Math.max(1, Math.ceil(total / size));

/** The page (from 0) that holds the item at `index`. */
export const pageOfIndex = (index: number, size: number): number => Math.floor(index / size);
