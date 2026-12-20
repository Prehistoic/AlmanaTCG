const collator = new Intl.Collator(undefined, { numeric: true });

/** Locale-aware, numeric-aware text comparison shared by every sorted list. */
export const compareText = (a: string, b: string): number => collator.compare(a, b);

/** Sorts cards in place by category order, then by name. */
export function sortCards<T extends { category: string; name: string; variant?: string }>(
  cards: T[],
  categoryOrder: readonly string[] = [],
): T[] {
  return cards.sort(
    (a, b) =>
      categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category) ||
      compareText(a.name, b.name) ||
      compareText(a.variant ?? '', b.variant ?? ''),
  );
}
