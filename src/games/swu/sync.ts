/*
 * Card data source: SWU-DB (https://swu-db.com), API at https://api.swu-db.com, documented at
 * https://www.swu-db.com/api (checked 2026-12).
 *
 * Terms: the API needs no key and no sign-up, and the site publishes no licence, rate limit or
 * hot-linking policy for it (the API answers 200 to plain GET requests). Star Wars: Unlimited is
 * a trademark of Fantasy Flight Games / Lucasfilm; this app is unofficial and credits SWU-DB as
 * the source. We therefore make a handful of requests per sync, never one per card, pause between
 * them, send no credentials and load card pictures from SWU-DB's CDN at the URL the API gives.
 *
 * Strategy: `GET /sets` (cheap, used as the version and for release dates), then one
 * `GET /cards/search?q=r:<rarity>` per rarity (five requests). A search lists the base printing
 * of every card (no foil, hyperspace or showcase siblings) in one unpaginated response, about
 * 1.7 MB in all. The same card appears in several sets (reprints): printings with the same name
 * and subtitle collapse to one entry, the oldest printing, as the game identifies a card by its
 * title. Which rarity a printing has does not matter to a deck; it is chosen in the collection.
 * Tokens are not part of a deck and are skipped, and so are promo-only cards, which the search
 * does not list.
 *
 * Every payload is untrusted: fields are checked before use, unusable entries are skipped and
 * anything unexpected fails the sync instead of corrupting the cache.
 *
 * Pictures: SWU-DB serves PNG (which WebKitGTK decodes), checked for a sample of cards. TCGplayer's
 * JPEG, found by the card's TCGplayer id, is the fallback; TCGplayer publishes no hotlinking terms
 * for that CDN.
 */
import type { Card } from '../types';

const API = 'https://api.swu-db.com';
const TCGPLAYER_IMAGES = 'https://product-images.tcgplayer.com/fit-in/437x610';
/** Pause between requests to the API. */
const REQUEST_DELAY_MS = 250;
/** One search per rarity lists every card once. */
const RARITY_CODES = ['c', 'u', 'r', 'l', 's'];
/** Separates the aspects of a card in `attrs.aspect`. */
export const ASPECT_SEPARATOR = ' / ';
export const SCHEME = 'swudb';
/** The card types that go in a deck; tokens are left out. */
const DECK_TYPES = new Set(['Leader', 'Base', 'Unit', 'Event', 'Upgrade']);

interface ApiSet {
  setId: string;
  fullName: string;
  numberCards: number;
  releaseDate?: string;
}

interface ApiCard {
  Set: string;
  Number: string;
  Name: string;
  Subtitle?: string;
  Type: string;
  Aspects?: string[];
  Traits?: string[];
  Arenas?: string[];
  Cost?: string;
  Power?: string;
  HP?: string;
  FrontText?: string;
  BackText?: string;
  EpicAction?: string;
  Rarity: string;
  FrontArt?: string;
  tcgplayerId?: string;
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
const isOptional = <T>(v: unknown, check: (x: unknown) => x is T): v is T | null | undefined =>
  v === undefined || v === null || check(v);

export function isApiSet(v: unknown): v is ApiSet {
  return (
    isRecord(v) &&
    isString(v.setId) &&
    v.setId !== '' &&
    isString(v.fullName) &&
    typeof v.numberCards === 'number' &&
    isOptional(v.releaseDate, isString)
  );
}

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.Set) &&
    v.Set !== '' &&
    isString(v.Number) &&
    v.Number !== '' &&
    isString(v.Name) &&
    v.Name.trim() !== '' &&
    isString(v.Type) &&
    isString(v.Rarity) &&
    isOptional(v.Subtitle, isString) &&
    isOptional(v.Aspects, isStringArray) &&
    isOptional(v.Traits, isStringArray) &&
    isOptional(v.Arenas, isStringArray) &&
    isOptional(v.Cost, isString) &&
    isOptional(v.Power, isString) &&
    isOptional(v.HP, isString) &&
    isOptional(v.FrontText, isString) &&
    isOptional(v.BackText, isString) &&
    isOptional(v.EpicAction, isString) &&
    isOptional(v.FrontArt, isString) &&
    isOptional(v.tcgplayerId, isString)
  );
}

/** The id the SWUDB deck format uses for a printing: "SOR_010". */
export const printingId = (c: Pick<ApiCard, 'Set' | 'Number'>): string => `${c.Set}_${c.Number}`;

/** The game identifies a card by its title: name and subtitle ("Luke Skywalker | Faithful Friend"). */
export const cardKey = (name: string, subtitle?: string | null): string =>
  subtitle?.trim() ? `${name.trim()} | ${subtitle.trim()}` : name.trim();

/** Only pictures on the SWU-DB CDN are trusted. */
const isCdnImage = (url: string): boolean =>
  /^https:\/\/cdn\.swu-db\.com\/images\/cards\/[\w./-]+$/.test(url);

const SECTIONS: Record<string, string> = { Leader: 'leader', Base: 'base' };

export function toCard(c: ApiCard): Card | null {
  if (!DECK_TYPES.has(c.Type)) return null;
  const aspects = c.Aspects ?? [];
  const traits = (c.Traits ?? []).map((t) => t.charAt(0) + t.slice(1).toLowerCase());
  const key = cardKey(c.Name, c.Subtitle);
  const attrs: Record<string, string> = { category: c.Type, set: c.Set };
  if (aspects.length) attrs.aspect = aspects.join(ASPECT_SEPARATOR);
  if (c.Cost) attrs.cost = c.Cost;
  const text = [c.FrontText, c.EpicAction, c.BackText ? `Back: ${c.BackText}` : '']
    .filter((t): t is string => !!t?.trim())
    .join('\n');
  const art = c.FrontArt && isCdnImage(c.FrontArt) ? c.FrontArt : '';
  const jpeg =
    c.tcgplayerId && /^\d+$/.test(c.tcgplayerId) ? `${TCGPLAYER_IMAGES}/${c.tcgplayerId}.jpg` : '';
  const stats = c.Power && c.HP ? `${c.Power}/${c.HP}` : '';
  return {
    id: key,
    name: key,
    category: c.Type,
    typeLine: [c.Type, ...aspects, ...(c.Arenas ?? []), stats].filter(Boolean).join(' · '),
    text,
    imageUrl: art || jpeg,
    ...(art && jpeg ? { imageFallbacks: [jpeg] } : {}),
    attrs,
    externalIds: { [SCHEME]: [printingId(c)] },
    subtypes: traits,
    section: SECTIONS[c.Type] ?? 'main',
  };
}

/** "3/8/24" -> "2024-03-08", so that dates compare as text. */
export function isoDate(date: string | undefined): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2})$/.exec(date ?? '');
  return m ? `20${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
}

/**
 * Converts printings into cards. The oldest printing of a card wins (sets without a release date
 * come first, then by set and number); the ids of the other printings stay resolvable.
 */
export function collapseCards(printings: readonly ApiCard[], sets: readonly ApiSet[]): Card[] {
  const released = new Map(sets.map((s) => [s.setId, isoDate(s.releaseDate)]));
  const ordered = [...printings].sort(
    (a, b) =>
      (released.get(a.Set) ?? '').localeCompare(released.get(b.Set) ?? '') ||
      a.Set.localeCompare(b.Set) ||
      a.Number.localeCompare(b.Number, 'en', { numeric: true }),
  );
  // Different cards can share a title (an event and an upgrade): the type then tells them apart.
  const typesByKey = new Map<string, Set<string>>();
  for (const p of ordered) {
    const key = cardKey(p.Name, p.Subtitle);
    typesByKey.set(key, (typesByKey.get(key) ?? new Set()).add(p.Type));
  }
  const byId = new Map<string, Card>();
  for (const printing of ordered) {
    const card = toCard(printing);
    if (!card) continue;
    if ((typesByKey.get(card.id)?.size ?? 0) > 1)
      card.id = card.name = `${card.id} (${card.category})`;
    const first = byId.get(card.id);
    if (!first) byId.set(card.id, card);
    else {
      first.externalIds?.[SCHEME]?.push(printingId(printing));
      // A first printing may lack a picture that a later one has.
      if (!first.imageUrl && card.imageUrl) {
        first.imageUrl = card.imageUrl;
        first.imageFallbacks = card.imageFallbacks;
      }
    }
  }
  return [...byId.values()];
}

type Fetch = (url: string) => Promise<Response>;

async function getJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const res = await fetchFn(`${API}${path}`);
  if (!res.ok) throw new Error(`SWU-DB responded ${res.status} for ${path}`);
  return res.json();
}

async function getSets(fetchFn: Fetch): Promise<ApiSet[]> {
  const json = await getJson(fetchFn, '/sets');
  if (!Array.isArray(json) || json.length === 0 || !json.every(isApiSet)) {
    throw new Error('Unexpected SWU-DB sets response');
  }
  return json;
}

/** Cards listed by a search: `{ total_cards, data: [...] }`. */
export function parseSearch(json: unknown): ApiCard[] {
  if (!isRecord(json) || !Array.isArray(json.data)) throw new Error('Unexpected SWU-DB response');
  return json.data.filter(isApiCard);
}

/**
 * A cheap version string: the data revision, the number of sets and the total number of cards
 * they hold. Bump DATA_REVISION when the cards are built differently, so cached cards are
 * downloaded again.
 */
const DATA_REVISION = 'r1';
export const versionOf = (sets: readonly ApiSet[]): string =>
  `${DATA_REVISION}:${sets.length}:${sets.reduce((n, s) => n + s.numberCards, 0)}`;

export async function checkSwuVersion(): Promise<string> {
  return versionOf(await getSets(fetch));
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function syncSwuWith(
  fetchFn: Fetch,
  delayMs: number,
): Promise<{ cards: Card[]; version?: string }> {
  const sets = await getSets(fetchFn);
  const printings: ApiCard[] = [];
  for (const rarity of RARITY_CODES) {
    await sleep(delayMs);
    printings.push(...parseSearch(await getJson(fetchFn, `/cards/search?q=r:${rarity}`)));
  }
  const cards = collapseCards(printings, sets);
  if (cards.length === 0) throw new Error('SWU-DB returned no cards');
  return { cards, version: versionOf(sets) };
}

export const syncSwu = () => syncSwuWith(fetch, REQUEST_DELAY_MS);
