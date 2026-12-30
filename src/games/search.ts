import { compareText } from '../core/sort';
import type { Card } from './types';

type ActiveFilters = { name: string; value: string; only: boolean }[];

/** The filter that turns another one into "exactly these values, not combinations with others". */
export const onlyKey = (name: string): string => `${name}:only`;

const activeFilters = (filters: Record<string, string>): ActiveFilters =>
  Object.entries(filters)
    .filter(([name]) => !name.endsWith(':only'))
    .map(([name, raw]) => ({ name, value: raw.trim(), only: !!filters[onlyKey(name)] }))
    .filter(({ value }) => value !== '');

/** Separates the values of a card that has several ("Blue / Red"). */
export const MULTI = ' / ';

const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/**
 * The value matches when the card has any of its parts ("Red" matches "Blue / Red"), ignoring case;
 * with `only`, the card must have exactly those parts.
 */
function matchesAttr(attr: string | undefined, value: string, only: boolean): boolean {
  if (attr === undefined) return false;
  const have = attr.toLowerCase().split(MULTI);
  const wanted = value.toLowerCase().split(MULTI);
  if (!only) return wanted.some((part) => have.includes(part));
  return have.length === wanted.length && wanted.every((part) => have.includes(part));
}

const matchesActive = (card: Card, active: ActiveFilters): boolean =>
  active.every(({ name, value, only }) => {
    if (name === 'subtype') return card.subtypes.some((t) => same(t, value));
    if (name === 'subtypeText') {
      const needle = value.toLowerCase();
      return card.subtypes.some((t) => t.toLowerCase().includes(needle));
    }
    return matchesAttr(card.attrs[name], value, only);
  });

/**
 * A predicate for the non-empty filters: values match ignoring case, a multi-part value needs any
 * part on the card (exactly those parts when the filter's `:only` flag is set), `subtype` matches one of
 * the card's subtypes and `subtypeText` part of one.
 */
export function filterMatcher(filters: Record<string, string>): (card: Card) => boolean {
  const active = activeFilters(filters);
  return (card) => matchesActive(card, active);
}

/** True when at least one filter has a value. */
export function hasActiveFilters(filters: Record<string, string>): boolean {
  return activeFilters(filters).length > 0;
}

/** Lower case without accents, so "pokemon" finds "Pokémon". */
const fold = (text: string): string => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// Lower-cased name and text per card, computed once instead of on every keystroke.
const lowered = new WeakMap<Card, { name: string; text?: string }>();
function lowerCase(card: Card, withText: boolean) {
  let entry = lowered.get(card);
  if (!entry) {
    entry = { name: fold(card.variant ? `${card.name} ${card.variant}` : card.name) };
    lowered.set(card, entry);
  }
  if (withText) entry.text ??= fold(card.text);
  return entry;
}

// Cards in name order, built once per card list: a search then keeps that order within each rank
// instead of sorting every result list again on every keystroke.
const byNameOrder = new WeakMap<readonly Card[], Card[]>();
function inNameOrder(cards: readonly Card[]): readonly Card[] {
  let sorted = byNameOrder.get(cards);
  if (!sorted) {
    sorted = [...cards].sort(
      (a, b) => compareText(a.name, b.name) || compareText(a.variant ?? '', b.variant ?? ''),
    );
    byNameOrder.set(cards, sorted);
  }
  return sorted;
}

export function searchCards(
  cards: readonly Card[],
  q: string,
  inText: boolean,
  filters: Record<string, string>,
): Card[] {
  const tokens = fold(q).split(/\s+/).filter(Boolean);
  const active = activeFilters(filters);
  // Name prefix matches, then other name matches, then text matches; each in name order.
  const ranks: Card[][] = [[], [], []];
  for (const card of inNameOrder(cards)) {
    if (!matchesActive(card, active)) continue;
    let rank = 0;
    if (tokens.length) {
      const { name, text } = lowerCase(card, inText);
      if (tokens.every((t) => name.includes(t))) rank = name.startsWith(tokens[0]) ? 0 : 1;
      else if (inText && text !== undefined && tokens.every((t) => text.includes(t))) rank = 2;
      else continue;
    }
    ranks[rank].push(card);
  }
  return ranks[0].concat(ranks[1], ranks[2]);
}

/** The rows (in their order) whose card matches the search; all of them when the search is empty. */
export function searchRows<T extends { cardId: string }>(
  cards: readonly Card[],
  rows: readonly T[],
  q: string,
): T[] {
  if (!q.trim()) return [...rows];
  const found = new Set(searchCards(cards, q, false, {}).map((c) => c.id));
  return rows.filter((r) => found.has(r.cardId));
}

// Option lists depend only on the card list, so they are shared by every screen that shows them.
const optionCache = new WeakMap<readonly Card[], Map<string, unknown>>();
function cached<T>(cards: readonly Card[], key: string, compute: () => T): T {
  let perCards = optionCache.get(cards);
  if (!perCards) optionCache.set(cards, (perCards = new Map()));
  if (!perCards.has(key)) perCards.set(key, compute());
  return perCards.get(key) as T;
}

/** Keeps one spelling of each value, whatever its case, preferring one that is not all lower case. */
function addValue(found: Map<string, string>, value: string | undefined): void {
  if (!value) return;
  const key = value.toLowerCase();
  const have = found.get(key);
  if (have === undefined || (have === key && value !== key)) found.set(key, value);
}

export function filterOptions(cards: readonly Card[], keys: string[]): Record<string, string[]> {
  return cached(cards, `filters:${keys.join(',')}`, () => {
    const found: Record<string, Map<string, string>> = Object.fromEntries(
      keys.map((k) => [k, new Map<string, string>()]),
    );
    for (const c of cards) for (const k of keys) addValue(found[k], c.attrs[k]);
    return Object.fromEntries(keys.map((k) => [k, [...found[k].values()].sort(compareText)]));
  });
}

/** The subtypes of the cards of a category, or of all cards when the category is empty. */
export function subtypeOptions(cards: readonly Card[], category: string): string[] {
  return cached(cards, `subtypes:${category}`, () => {
    const found = new Map<string, string>();
    for (const c of cards) {
      if (category && !same(c.category, category)) continue;
      for (const t of c.subtypes) addValue(found, t);
    }
    return [...found.values()].sort(compareText);
  });
}
