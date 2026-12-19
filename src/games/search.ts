import { compareText } from '../core/sort';
import type { Card } from './types';

type ActiveFilters = [name: string, value: string][];

const activeFilters = (filters: Record<string, string>): ActiveFilters =>
  Object.entries(filters)
    .map(([name, raw]): [string, string] => [name, raw.trim()])
    .filter(([, value]) => value !== '');

const matchesActive = (card: Card, active: ActiveFilters): boolean =>
  active.every(([name, value]) =>
    name === 'subtype' ? card.subtypes.includes(value) : card.attrs[name] === value,
  );

/** A predicate for the non-empty filters (select filters match exactly, subtype by membership). */
export function filterMatcher(filters: Record<string, string>): (card: Card) => boolean {
  const active = activeFilters(filters);
  return (card) => matchesActive(card, active);
}

/** True when at least one filter has a value. */
export function hasActiveFilters(filters: Record<string, string>): boolean {
  return activeFilters(filters).length > 0;
}

// Lower-cased name and text per card, computed once instead of on every keystroke.
const lowered = new WeakMap<Card, { name: string; text?: string }>();
function lowerCase(card: Card, withText: boolean) {
  let entry = lowered.get(card);
  if (!entry) {
    entry = { name: card.name.toLowerCase() };
    lowered.set(card, entry);
  }
  if (withText) entry.text ??= card.text.toLowerCase();
  return entry;
}

export function searchCards(
  cards: readonly Card[],
  q: string,
  inText: boolean,
  filters: Record<string, string>,
): Card[] {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const active = activeFilters(filters);
  const matched: { card: Card; rank: number }[] = [];
  for (const card of cards) {
    if (!matchesActive(card, active)) continue;
    let rank = 0;
    if (tokens.length) {
      const { name, text } = lowerCase(card, inText);
      if (tokens.every((t) => name.includes(t))) rank = name.startsWith(tokens[0]) ? 0 : 1;
      else if (inText && text !== undefined && tokens.every((t) => text.includes(t))) rank = 2;
      else continue;
    }
    matched.push({ card, rank });
  }
  return matched
    .sort((a, b) => a.rank - b.rank || compareText(a.card.name, b.card.name))
    .map((m) => m.card);
}

// Option lists depend only on the card list, so they are shared by every screen that shows them.
const optionCache = new WeakMap<readonly Card[], Map<string, unknown>>();
function cached<T>(cards: readonly Card[], key: string, compute: () => T): T {
  let perCards = optionCache.get(cards);
  if (!perCards) optionCache.set(cards, (perCards = new Map()));
  if (!perCards.has(key)) perCards.set(key, compute());
  return perCards.get(key) as T;
}

export function filterOptions(cards: readonly Card[], keys: string[]): Record<string, string[]> {
  return cached(cards, `filters:${keys.join(',')}`, () => {
    const sets: Record<string, Set<string>> = Object.fromEntries(
      keys.map((k) => [k, new Set<string>()]),
    );
    for (const c of cards) for (const k of keys) if (c.attrs[k]) sets[k].add(c.attrs[k]);
    return Object.fromEntries(keys.map((k) => [k, [...sets[k]].sort(compareText)]));
  });
}

export function subtypeOptions(cards: readonly Card[], category: string): string[] {
  return cached(cards, `subtypes:${category}`, () => {
    const set = new Set<string>();
    for (const c of cards) if (c.category === category) for (const t of c.subtypes) set.add(t);
    return [...set].sort(compareText);
  });
}
