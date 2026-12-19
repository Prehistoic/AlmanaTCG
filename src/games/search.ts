import type { Card } from './types';

export function searchCards(
  cards: readonly Card[],
  q: string,
  inText: boolean,
  filters: Record<string, string>,
): Card[] {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const active = Object.entries(filters)
    .map(([k, v]) => [k, v.trim()] as const)
    .filter(([, v]) => v);
  const matched: { card: Card; rank: number }[] = [];
  for (const card of cards) {
    if (
      active.some(([k, v]) => (k === 'subtype' ? !card.subtypes.includes(v) : card.attrs[k] !== v))
    )
      continue;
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
