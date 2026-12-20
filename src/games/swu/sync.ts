/*
 * Card data source: SWU API (https://api.swuapi.com, documented at https://api.swuapi.com/docs,
 * checked 2026-12). It replaces SWU-DB's API (api.swu-db.com), which sends no
 * `Access-Control-Allow-Origin` header, so the browser engine of the app blocked every request.
 * SWU API answers every response with `Access-Control-Allow-Origin: *`.
 *
 * Terms: no key and no sign-up are needed for the card endpoints, and the site publishes no
 * licence or terms of use; the only limit it states is 2000 requests per minute (the
 * `RateLimit` response header). Star Wars: Unlimited is a trademark of Fantasy Flight Games /
 * Lucasfilm; this app is unofficial and credits SWU API as the source. We make about 25 requests
 * per sync, never one per card, send no credentials and load the pictures from the card CDN at the
 * URL the API gives.
 *
 * Strategy: `GET /sets` (cheap, used as the version), then `GET /cards?limit=500&since=<epoch>`
 * followed by `&after=<next_cursor>` until a page has no `next_cursor`. `since` makes the API
 * order the pages by uuid; without it the first page comes in display order and the cursor skips
 * most of the catalogue. The API has no filter for the printing, so the roughly 11,000 records
 * (every foil, hyperspace, showcase and promo printing, about 27 MB in all) are downloaded and
 * reduced to a few fields as each page arrives.
 *
 * Printings: only `variant_type` "Standard" printings become cards. The same card appears in
 * several sets (reprints): printings with the same name and subtitle collapse to one entry, the
 * oldest printing, as the game identifies a card by its title. Every other printing links to its
 * standard printing (`variant_of_uuid`), and its collector number resolves to the card too, so a
 * SWUDB deck that names a hyperspace card still imports. Which rarity a printing has does not
 * matter to a deck; it is chosen in the collection. Tokens are not part of a deck and are skipped.
 *
 * Every payload is untrusted: fields are checked before use, unusable entries are skipped and
 * anything unexpected fails the sync instead of corrupting the cache.
 *
 * Pictures: PNG files on the Star Wars: Unlimited CDN (WebKitGTK decodes them; a plain <img>
 * needs no CORS header). The API has no TCGplayer id, so there is no JPEG fallback.
 */
import type { Card } from '../types';
import { isRecord, isString, isNumber, isStringArray, isOptional } from '../guards';

const API = 'https://api.swuapi.com';
const PAGE_SIZE = 500;
/** A first page ordered by uuid, so that the cursors cover the whole catalogue. */
const FROM_THE_START = '1970-01-01T00:00:00Z';
/** The catalogue is about 22 pages; this stops a cursor that never ends. */
const MAX_PAGES = 100;
/** Separates the aspects of a card in `attrs.aspect`. */
export const ASPECT_SEPARATOR = ' / ';
export const SCHEME = 'swudb';
/** The card types that go in a deck; tokens are left out. */
const DECK_TYPES = new Set(['Leader', 'Base', 'Unit', 'Event', 'Upgrade']);
const STANDARD = 'Standard';
/** Sets in release order; reprints keep the earliest one. The API gives no release dates. */
const SET_ORDER = ['SOR', 'SHD', 'TWI', 'JTL', 'LOF', 'SEC', 'LAW', 'ASH', 'HMW', 'IC27'];

interface ApiSet {
  /** Null for the weekly play sets. */
  total_cards: number | null;
}

interface ApiCard {
  uuid: string;
  collector_number: string;
  set_code: string;
  name: string;
  subtitle?: string | null;
  type: string;
  variant_type: string;
  variant_of_uuid?: string | null;
  aspects?: string[] | null;
  traits?: string[] | null;
  arena?: string | null;
  cost?: number | null;
  power?: number | null;
  hp?: number | null;
  front_text?: string | null;
  back_text?: string | null;
  epic_action?: string | null;
  front_image_url?: string | null;
}

const isNonEmptyString = (v: unknown): v is string => isString(v) && v.trim() !== '';

export function isApiSet(v: unknown): v is ApiSet {
  return isRecord(v) && isOptional(v.total_cards, isNumber);
}

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isNonEmptyString(v.uuid) &&
    isNonEmptyString(v.collector_number) &&
    isNonEmptyString(v.set_code) &&
    isNonEmptyString(v.name) &&
    isString(v.type) &&
    isString(v.variant_type) &&
    isOptional(v.subtitle, isString) &&
    isOptional(v.variant_of_uuid, isString) &&
    isOptional(v.aspects, isStringArray) &&
    isOptional(v.traits, isStringArray) &&
    isOptional(v.arena, isString) &&
    isOptional(v.cost, isNumber) &&
    isOptional(v.power, isNumber) &&
    isOptional(v.hp, isNumber) &&
    isOptional(v.front_text, isString) &&
    isOptional(v.back_text, isString) &&
    isOptional(v.epic_action, isString) &&
    isOptional(v.front_image_url, isString)
  );
}

/** Keeps the fields used here: the records also hold art metadata and rulings, a lot of text. */
const slim = (c: ApiCard): ApiCard => ({
  uuid: c.uuid,
  collector_number: c.collector_number,
  set_code: c.set_code,
  name: c.name,
  subtitle: c.subtitle,
  type: c.type,
  variant_type: c.variant_type,
  variant_of_uuid: c.variant_of_uuid,
  aspects: c.aspects,
  traits: c.traits,
  arena: c.arena,
  cost: c.cost,
  power: c.power,
  hp: c.hp,
  front_text: c.front_text,
  back_text: c.back_text,
  epic_action: c.epic_action,
  front_image_url: c.front_image_url,
});

/** The id the SWUDB deck format uses for a printing: "SOR_010" (the collector number). */
export const printingId = (c: Pick<ApiCard, 'collector_number'>): string => c.collector_number;

/** The game identifies a card by its title: name and subtitle ("Luke Skywalker | Faithful Friend"). */
export const cardKey = (name: string, subtitle?: string | null): string =>
  subtitle?.trim() ? `${name.trim()} | ${subtitle.trim()}` : name.trim();

/** Only pictures on the Star Wars: Unlimited CDNs are trusted. */
const isCdnImage = (url: string): boolean =>
  /^https:\/\/(cdn\.starwarsunlimited\.com|cdn\.svc\.asmodee\.net)\/[\w./%-]+$/.test(url);

const SECTIONS: Record<string, string> = { Leader: 'leader', Base: 'base' };

export function toCard(c: ApiCard): Card | null {
  if (!DECK_TYPES.has(c.type)) return null;
  const aspects = c.aspects ?? [];
  const key = cardKey(c.name, c.subtitle);
  const attrs: Record<string, string> = { category: c.type, set: c.set_code };
  if (aspects.length) attrs.aspect = aspects.join(ASPECT_SEPARATOR);
  if (isNumber(c.cost)) attrs.cost = String(c.cost);
  const text = [c.front_text, c.epic_action, c.back_text ? `Back: ${c.back_text}` : '']
    .filter((t): t is string => !!t?.trim())
    .join('\n');
  const stats = isNumber(c.power) && isNumber(c.hp) ? `${c.power}/${c.hp}` : '';
  return {
    id: key,
    name: key,
    category: c.type,
    typeLine: [c.type, ...aspects, c.arena, stats].filter(Boolean).join(' · '),
    text,
    imageUrl: c.front_image_url && isCdnImage(c.front_image_url) ? c.front_image_url : '',
    attrs,
    externalIds: { [SCHEME]: [printingId(c)] },
    subtypes: c.traits ?? [],
    section: SECTIONS[c.type] ?? 'main',
  };
}

const setRank = (code: string): number => {
  const i = SET_ORDER.indexOf(code);
  return i < 0 ? SET_ORDER.length : i;
};

/**
 * Converts printings into cards. Only standard printings make cards, the oldest of a title first
 * (the main sets in release order, then the others by code, then by number); the collector
 * numbers of the other printings stay resolvable through the standard printing they link to.
 */
export function collapseCards(printings: readonly ApiCard[]): Card[] {
  const standard = printings
    .filter((p) => p.variant_type === STANDARD)
    .sort(
      (a, b) =>
        setRank(a.set_code) - setRank(b.set_code) ||
        a.set_code.localeCompare(b.set_code) ||
        a.collector_number.localeCompare(b.collector_number, 'en', { numeric: true }),
    );
  // Different cards can share a title (an event and an upgrade): the type then tells them apart.
  const typesByKey = new Map<string, Set<string>>();
  for (const p of standard) {
    if (!DECK_TYPES.has(p.type)) continue; // tokens do not rename the card that shares their title
    const key = cardKey(p.name, p.subtitle);
    typesByKey.set(key, (typesByKey.get(key) ?? new Set()).add(p.type));
  }
  const byId = new Map<string, Card>();
  const byUuid = new Map<string, Card>();
  for (const printing of standard) {
    const card = toCard(printing);
    if (!card) continue;
    if ((typesByKey.get(card.id)?.size ?? 0) > 1)
      card.id = card.name = `${card.id} (${card.category})`;
    const first = byId.get(card.id);
    if (!first) byId.set(card.id, card);
    else {
      first.externalIds?.[SCHEME]?.push(printingId(printing));
      // A first printing may lack a picture that a later one has.
      if (!first.imageUrl && card.imageUrl) first.imageUrl = card.imageUrl;
    }
    byUuid.set(printing.uuid, first ?? card);
  }
  // Hyperspace, showcase and promo printings have numbers of their own. A number that a standard
  // printing already uses stays with that card.
  const taken = new Set(standard.map(printingId));
  for (const p of printings) {
    const base = p.variant_of_uuid ? byUuid.get(p.variant_of_uuid) : undefined;
    const ids = base?.externalIds?.[SCHEME];
    if (p.variant_type !== STANDARD && ids && !taken.has(printingId(p))) {
      taken.add(printingId(p));
      ids.push(printingId(p));
    }
  }
  return [...byId.values()];
}

type Fetch = (url: string) => Promise<Response>;

async function getJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const res = await fetchFn(`${API}${path}`);
  if (!res.ok) throw new Error(`SWU API responded ${res.status} for ${path}`);
  return res.json();
}

async function getSets(fetchFn: Fetch): Promise<ApiSet[]> {
  const json = await getJson(fetchFn, '/sets');
  if (!isRecord(json) || !Array.isArray(json.sets) || json.sets.length === 0) {
    throw new Error('Unexpected SWU API sets response');
  }
  if (!json.sets.every(isApiSet)) throw new Error('Unexpected SWU API sets response');
  return json.sets;
}

/** One page of cards: `{ cards: [...], pagination: { next_cursor } }`. */
export function parsePage(json: unknown): { cards: ApiCard[]; next: string | null } {
  if (!isRecord(json) || !Array.isArray(json.cards) || !isRecord(json.pagination)) {
    throw new Error('Unexpected SWU API response');
  }
  const next = json.pagination.next_cursor;
  if (next !== undefined && next !== null && !isNonEmptyString(next)) {
    throw new Error('Unexpected SWU API cursor');
  }
  return { cards: json.cards.filter(isApiCard).map(slim), next: next ?? null };
}

/**
 * A cheap version string: the data revision, the number of sets and the total number of cards
 * they hold. Bump DATA_REVISION when the cards are built differently, so cached cards are
 * downloaded again.
 */
const DATA_REVISION = 'r2';
export const versionOf = (sets: readonly ApiSet[]): string =>
  `${DATA_REVISION}:${sets.length}:${sets.reduce((n, s) => n + (s.total_cards ?? 0), 0)}`;

export async function checkSwuVersion(): Promise<string> {
  return versionOf(await getSets(fetch));
}

export async function syncSwuWith(fetchFn: Fetch): Promise<{ cards: Card[]; version?: string }> {
  const sets = await getSets(fetchFn);
  const printings: ApiCard[] = [];
  let after: string | null = null;
  let finished = false;
  for (let page = 0; page < MAX_PAGES && !finished; page++) {
    const cursor = after ? `&after=${encodeURIComponent(after)}` : '';
    const json = await getJson(
      fetchFn,
      `/cards?limit=${PAGE_SIZE}&since=${FROM_THE_START}${cursor}`,
    );
    const { cards, next } = parsePage(json);
    printings.push(...cards);
    // The last page has no cursor; a cursor that repeats would never end.
    if (next && next === after) throw new Error('SWU API repeated a cursor');
    finished = !next;
    after = next;
  }
  if (!finished) throw new Error('SWU API returned too many pages');
  const cards = collapseCards(printings);
  if (cards.length === 0) throw new Error('SWU API returned no cards');
  return { cards, version: versionOf(sets) };
}

export const syncSwu = () => syncSwuWith(fetch);
