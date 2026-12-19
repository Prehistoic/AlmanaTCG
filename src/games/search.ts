import type { Card } from './types';

/** True when the card satisfies every non-empty filter (select filters match exactly, subtype by membership). */
export function matchesFilters(card: Card, filters: Record<string, string>): boolean {
  return Object.entries(filters).every(([name, raw]) => {
    const value = raw.trim();
    if (!value) return true;
    return name === 'subtype' ? card.subtypes.includes(value) : card.attrs[name] === value;
  });
}

export function searchCards(
  cards: readonly Card[],
  q: string,
  inText: boolean,
  filters: Record<string, string>,
): Card[] {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const matched: { card: Card; rank: number }[] = [];
  for (const card of cards) {
    if (!matchesFilters(card, filters)) continue;
    let rank = 0;
    if (tokens.length) {
      const name = card.name.toLowerCase();
      if (tokens.every((t) => name.includes(t))) rank = name.startsWith(tokens[0]) ? 0 : 1;
      else if (inText && tokens.every((t) => card.text.toLowerCase().includes(t))) rank = 2;
      else continue;
    }
    matched.push({ card, rank });
  }
  return matched
    .sort((a, b) => a.rank - b.rank || a.card.name.localeCompare(b.card.name))
    .map((m) => m.card);
}

export function filterOptions(cards: readonly Card[], keys: string[]): Record<string, string[]> {
  const sets: Record<string, Set<string>> = Object.fromEntries(
    keys.map((k) => [k, new Set<string>()]),
  );
  for (const c of cards) for (const k of keys) if (c.attrs[k]) sets[k].add(c.attrs[k]);
  const collator = new Intl.Collator(undefined, { numeric: true });
  return Object.fromEntries(keys.map((k) => [k, [...sets[k]].sort(collator.compare)]));
}

export function subtypeOptions(cards: readonly Card[], category: string): string[] {
  const set = new Set<string>();
  for (const c of cards) if (c.category === category) for (const t of c.subtypes) set.add(t);
  return [...set].sort((a, b) => a.localeCompare(b));
}
