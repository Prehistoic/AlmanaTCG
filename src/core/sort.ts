const collator = new Intl.Collator(undefined, { numeric: true });

/** Locale-aware, numeric-aware text comparison shared by every sorted list. */
export const compareText = (a: string, b: string): number => collator.compare(a, b);
