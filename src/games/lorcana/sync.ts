/*
 * Card data source: Lorcast (https://lorcast.com), API v0 at https://api.lorcast.com/v0.
 *
 * Terms (https://lorcast.com/docs/api, checked 2026-12): free to use without a key. Lorcast uses
 * Disney Lorcana TCG trademarks and copyrights under Ravensburger's Community Code Policy, may not
 * be charged for, and is not endorsed by Disney or Ravensburger; this app is likewise unofficial.
 * The API is a beta ("subject to breaking changes", announced on their Discord/changelog), so every
 * payload is validated here and anything unexpected fails the sync instead of corrupting the cache.
 *
 * Etiquette: wait 50-100 ms between requests to api.lorcast.com (about 10 per second at most;
 * excess requests get HTTP 429 and may lead to a ban) and cache what is downloaded. Gameplay data
 * changes rarely, so one download per week or after a set release is enough. Card images live on
 * *.lorcast.io, which has no rate limit.
 *
 * Strategy: `GET /sets` (cheap, used as the version), then `GET /sets/{code}/cards` once per set,
 * oldest first, so one request per set instead of paging through the whole card search.
 * The same card appears in many printings (reprints, promos, other sets): they share a name and
 * version, which is how the game identifies a card, so they collapse to one entry (the oldest
 * printing). Cards without an ink (Illumineer's Quest cards) cannot go in a deck and are skipped.
 *
 * Pictures: Lorcast only serves AVIF, which WebKitGTK (Linux) cannot show, so the JPEG from
 * TCGplayer's image CDN (by the card's TCGplayer id, which Lorcast provides) comes first and the
 * AVIF is the fallback. TCGplayer publishes no hotlinking terms for that CDN.
 */
import type { Card } from '../types';

const API = 'https://api.lorcast.com/v0';
const TCGPLAYER_IMAGES = 'https://product-images.tcgplayer.com/fit-in/437x610';
/** Pause between requests to api.lorcast.com, as the API documentation asks. */
const REQUEST_DELAY_MS = 100;
/** Separates the inks of a dual-ink card in `attrs.ink`. */
export const INK_SEPARATOR = ' / ';

interface ApiSet {
  code: string;
  name: string;
  released_at: string;
}

interface ApiCard {
  name: string;
  version?: string | null;
  type: string[];
  ink?: string | null;
  inks?: string[] | null;
  cost?: number | null;
  inkwell?: boolean | null;
  text?: string | null;
  classifications?: string[] | null;
  image_uris?: { digital?: { small?: string; normal?: string } } | null;
  set?: { name?: string } | null;
  tcgplayer_id?: number | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');
const isOptional = <T>(v: unknown, check: (x: unknown) => x is T): v is T | null | undefined =>
  v === undefined || v === null || check(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number';
const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';

function isApiSet(v: unknown): v is ApiSet {
  return (
    isRecord(v) && isString(v.code) && isString(v.name) && isString(v.released_at) && v.code !== ''
  );
}

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.name) &&
    v.name !== '' &&
    isStringArray(v.type) &&
    v.type.length > 0 &&
    isOptional(v.version, isString) &&
    isOptional(v.ink, isString) &&
    isOptional(v.inks, isStringArray) &&
    isOptional(v.cost, isNumber) &&
    isOptional(v.inkwell, isBoolean) &&
    isOptional(v.text, isString) &&
    isOptional(v.classifications, isStringArray) &&
    isOptional(v.image_uris, isRecord) &&
    isOptional(v.set, isRecord) &&
    isOptional(v.tcgplayer_id, isNumber)
  );
}

/** The game identifies a card by name and version ("Elsa - Snow Queen"); items and actions often have no version. */
export const cardKey = (name: string, version?: string | null): string =>
  version ? `${name} - ${version}` : name;

export function toCard(c: ApiCard): Card | null {
  const inks = c.inks?.length ? c.inks : c.ink ? [c.ink] : [];
  if (inks.length === 0) return null;
  const [category, ...typeRest] = c.type;
  const subtypes = [...typeRest, ...(c.classifications ?? [])];
  const key = cardKey(c.name, c.version);
  const attrs: Record<string, string> = {
    category,
    ink: inks.join(INK_SEPARATOR),
    inkwell: c.inkwell ? 'Inkable' : 'Uninkable',
  };
  if (c.cost !== undefined && c.cost !== null) attrs.cost = String(c.cost);
  if (c.set?.name) attrs.set = c.set.name;
  const lorcast = c.image_uris?.digital?.small ?? c.image_uris?.digital?.normal ?? '';
  // Lorcast only serves AVIF, which some webviews (WebKitGTK on Linux) cannot decode: the JPEG
  // from TCGplayer's image CDN, identified by the card's TCGplayer id, shows everywhere.
  const jpeg = c.tcgplayer_id ? `${TCGPLAYER_IMAGES}/${c.tcgplayer_id}.jpg` : '';
  return {
    id: key,
    name: key,
    category,
    typeLine: [c.type.join(' - '), ...(c.classifications ?? [])].join(' · '),
    text: c.text ?? '',
    imageUrl: jpeg || lorcast,
    ...(jpeg && lorcast ? { imageFallbacks: [lorcast] } : {}),
    attrs,
    subtypes,
    section: 'main',
  };
}

/** Converts printings (oldest first) into cards, keeping the first printing of each card. */
export function collapseCards(printings: readonly ApiCard[]): Card[] {
  const byId = new Map<string, Card>();
  for (const printing of printings) {
    const card = toCard(printing);
    if (!card) continue;
    const first = byId.get(card.id);
    if (!first) byId.set(card.id, card);
    // A promo or first printing may lack a JPEG that a later printing of the same card has.
    else if (!first.imageFallbacks && card.imageFallbacks) {
      first.imageUrl = card.imageUrl;
      first.imageFallbacks = card.imageFallbacks;
    }
  }
  return [...byId.values()];
}

type Fetch = (url: string) => Promise<Response>;

async function getJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const res = await fetchFn(`${API}${path}`);
  if (!res.ok) throw new Error(`Lorcast responded ${res.status} for ${path}`);
  return res.json();
}

async function getSets(fetchFn: Fetch): Promise<ApiSet[]> {
  const json = await getJson(fetchFn, '/sets');
  if (!isRecord(json) || !Array.isArray(json.results) || !json.results.every(isApiSet)) {
    throw new Error('Unexpected Lorcast sets response');
  }
  return json.results;
}

/**
 * A cheap version string: the data revision, the number of sets and the latest release date.
 * Bump DATA_REVISION when the cards are built differently, so cached cards are downloaded again.
 */
const DATA_REVISION = 'r2';
export const versionOf = (sets: readonly ApiSet[]): string =>
  `${DATA_REVISION}:${sets.length}:${sets.reduce((latest, s) => (s.released_at > latest ? s.released_at : latest), '')}`;

export async function checkLorcanaVersion(): Promise<string> {
  return versionOf(await getSets(fetch));
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function syncLorcanaWith(
  fetchFn: Fetch,
  delayMs: number,
): Promise<{ cards: Card[]; version?: string }> {
  const sets = await getSets(fetchFn);
  // Oldest first (stable for equal dates) so the first printing of a card wins.
  const ordered = [...sets].sort((a, b) => a.released_at.localeCompare(b.released_at));
  const printings: ApiCard[] = [];
  for (const set of ordered) {
    await sleep(delayMs);
    const json = await getJson(fetchFn, `/sets/${encodeURIComponent(set.code)}/cards`);
    if (!Array.isArray(json) || !json.every(isApiCard)) {
      throw new Error(`Unexpected Lorcast cards response for set ${set.code}`);
    }
    printings.push(...json);
  }
  const cards = collapseCards(printings);
  if (cards.length === 0) throw new Error('Lorcast returned no cards');
  return { cards, version: versionOf(sets) };
}

export const syncLorcana = () => syncLorcanaWith(fetch, REQUEST_DELAY_MS);
