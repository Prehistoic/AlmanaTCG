/*
 * Card data source: Riftcodex (https://riftcodex.com), REST API at https://api.riftcodex.com
 * (OpenAPI document at /openapi.json, version 0.2.0 when checked).
 *
 * Terms (checked 2026-12): free to use without a key or account. Riftcodex publishes no terms of
 * use or rate limits for the API; its only contact is support@riftcodex.com. It is a fan project:
 * Riftbound and the card art are Riot Games' property, and this app is likewise unofficial and not
 * endorsed by Riot Games. The API is community run and versioned 0.x, so every payload is validated
 * here and anything unexpected fails the sync instead of corrupting the cache.
 *
 * Etiquette: `GET /cards?size=100&page=n` (100 is the maximum page size) is about 15 requests for
 * the ~1450 printings. Each page takes about three seconds, so after the first page they are
 * fetched CONCURRENCY at a time, with a short pause between batches, and the result is cached.
 * The version check is `GET /sets` (one small request).
 *
 * Printings: the API lists every printing as its own record, with a suffix on the name for the
 * variants ("(Alternate Art)", "(Overnumbered)", "(Signature)", "(Metal)", ...) and the same
 * name again in each set a card was reprinted in. The game identifies a card by its name, so the
 * printings collapse to one card, preferring the plain printing. Tokens cannot go in a deck and
 * are skipped.
 *
 * Pictures: every record has a PNG of about 1.4 MB on Riot's CDN (cmsassets.rgpub.io, a Sanity
 * asset host). Sanity's public image pipeline converts it on the fly, so the picture asked for is a
 * 400 px wide JPEG (about 40 KB; WebKitGTK on Linux shows it) and the original PNG is the fallback.
 */
import type { Card } from '../types';
import { isRecord, isString, isNumber, isStringArray, isOptional, sleep } from '../guards';

const API = 'https://api.riftcodex.com';
const PAGE_SIZE = 100;
/** Pause between requests; the API documents no limit. */
const REQUEST_DELAY_MS = 100;
/** Pages fetched at the same time. */
const CONCURRENCY = 4;
/** Separates the domains of a dual-domain card in `attrs.domain`. */
export const DOMAIN_SEPARATOR = ' / ';
/** Width of the JPEG pictures, in pixels. */
const IMAGE_WIDTH = 400;

interface ApiCard {
  name: string;
  classification: {
    type: string;
    supertype?: string | null;
    rarity?: string | null;
    domain?: string[] | null;
  };
  attributes?: { energy?: number | null; might?: number | null; power?: number | null } | null;
  text?: { plain?: string | null } | null;
  set?: { set_id?: string; label?: string } | null;
  media?: { image_url?: string | null } | null;
  tags?: string[] | null;
  metadata?: {
    alternate_art?: boolean | null;
    overnumbered?: boolean | null;
    signature?: boolean | null;
  } | null;
}

interface ApiSet {
  set_id: string;
  card_count: number;
  published_on?: string | null;
}

interface ApiPage<T> {
  items: T[];
  pages: number;
}

const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean';
const fieldsAre = (v: unknown, checks: Record<string, (x: unknown) => boolean>): boolean =>
  isRecord(v) && Object.entries(checks).every(([key, check]) => check(v[key]));

const optional =
  (check: (x: unknown) => boolean) =>
  (x: unknown): boolean =>
    x === undefined || x === null || check(x);

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.name) &&
    v.name !== '' &&
    fieldsAre(v.classification, {
      type: (x) => isString(x) && x !== '',
      supertype: optional(isString),
      rarity: optional(isString),
      domain: optional(isStringArray),
    }) &&
    isOptional(v.attributes, isRecord) &&
    (v.attributes == null ||
      fieldsAre(v.attributes, {
        energy: optional(isNumber),
        might: optional(isNumber),
        power: optional(isNumber),
      })) &&
    (v.text == null || fieldsAre(v.text, { plain: optional(isString) })) &&
    (v.set == null ||
      fieldsAre(v.set, { set_id: optional(isString), label: optional(isString) })) &&
    (v.media == null || fieldsAre(v.media, { image_url: optional(isString) })) &&
    isOptional(v.tags, isStringArray) &&
    (v.metadata == null ||
      fieldsAre(v.metadata, {
        alternate_art: optional(isBoolean),
        overnumbered: optional(isBoolean),
        signature: optional(isBoolean),
      }))
  );
}

function isApiSet(v: unknown): v is ApiSet {
  return (
    isRecord(v) &&
    isString(v.set_id) &&
    isNumber(v.card_count) &&
    isOptional(v.published_on, isString)
  );
}

function isPage<T>(v: unknown, check: (x: unknown) => x is T): v is ApiPage<T> {
  return isRecord(v) && Array.isArray(v.items) && v.items.every(check) && isNumber(v.pages);
}

/** Variant suffixes the API appends to the name of a printing. */
const VARIANT_SUFFIX =
  /\s*\((Alternate Art|Overnumbered|Signature|Metal|Starter|Ultimate|Launch Exclusive|GG EZ)\)$/;

/** The name of the card a printing belongs to. */
export const baseName = (name: string): string => name.replace(VARIANT_SUFFIX, '');

const isVariant = (c: ApiCard): boolean => VARIANT_SUFFIX.test(c.name);

/** The 400 px JPEG made from a picture on Riot's CDN, or undefined when it is not a PNG there. */
export function jpegUrl(png: string): string | undefined {
  const m = /^(https:\/\/cmsassets\.rgpub\.io\/[^?]+\.png)(\?.*)?$/.exec(png);
  return m ? `${m[1]}?w=${IMAGE_WIDTH}&fm=jpg&q=80` : undefined;
}

const SECTION_BY_TYPE: Record<string, string> = {
  Legend: 'legend',
  Rune: 'runes',
  Battlefield: 'battlefields',
};

/** Copies of one card allowed in a deck, where it differs from the game's 3. */
const COPY_LIMIT_BY_TYPE: Record<string, number> = { Legend: 1, Rune: 12, Battlefield: 1 };

export function toCard(c: ApiCard): Card | null {
  const { type, supertype } = c.classification;
  if (supertype === 'Token') return null;
  const domains = c.classification.domain ?? [];
  const attrs: Record<string, string> = { category: type };
  if (domains.length) attrs.domain = domains.join(DOMAIN_SEPARATOR);
  if (supertype) attrs.supertype = supertype;
  if (c.attributes?.energy != null) attrs.cost = String(c.attributes.energy);
  if (c.attributes?.might != null) attrs.might = String(c.attributes.might);
  if (c.set?.label) attrs.set = c.set.label;
  const png = c.media?.image_url ?? '';
  const jpeg = png ? jpegUrl(png) : undefined;
  const limit = COPY_LIMIT_BY_TYPE[type];
  return {
    id: baseName(c.name),
    name: baseName(c.name),
    category: type,
    typeLine: [supertype, type].filter(Boolean).join(' '),
    text: c.text?.plain ?? '',
    imageUrl: jpeg ?? png,
    ...(jpeg && png ? { imageFallbacks: [png] } : {}),
    attrs,
    subtypes: c.tags ?? [],
    section: SECTION_BY_TYPE[type] ?? 'main',
    ...(limit ? { copyLimit: limit } : {}),
  };
}

/** Converts printings into cards, one per name, taken from the plain printing when there is one. */
export function collapseCards(printings: readonly ApiCard[]): Card[] {
  const best = new Map<string, ApiCard>();
  for (const printing of printings) {
    const key = baseName(printing.name);
    const have = best.get(key);
    if (!have || (isVariant(have) && !isVariant(printing))) best.set(key, printing);
  }
  return [...best.values()].flatMap((p) => toCard(p) ?? []);
}

type Fetch = (url: string) => Promise<Response>;

async function getJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const res = await fetchFn(`${API}${path}`);
  if (!res.ok) throw new Error(`Riftcodex responded ${res.status} for ${path}`);
  return res.json();
}

async function getSets(fetchFn: Fetch): Promise<ApiSet[]> {
  const json = await getJson(fetchFn, '/sets');
  if (!isPage(json, isApiSet)) throw new Error('Unexpected Riftcodex sets response');
  return json.items;
}

/**
 * A cheap version string: the data revision, the number of sets, the number of printings and the
 * latest release date. Bump DATA_REVISION when the cards are built differently.
 */
const DATA_REVISION = 'r1';
export const versionOf = (sets: readonly ApiSet[]): string =>
  `${DATA_REVISION}:${sets.length}:${sets.reduce((n, s) => n + s.card_count, 0)}:${sets.reduce((latest, s) => ((s.published_on ?? '') > latest ? (s.published_on ?? '') : latest), '')}`;

export async function checkRiftboundVersion(): Promise<string> {
  return versionOf(await getSets(fetch));
}

export async function syncRiftboundWith(
  fetchFn: Fetch,
  delayMs: number,
): Promise<{ cards: Card[]; version?: string }> {
  const sets = await getSets(fetchFn);
  const fetchPage = async (page: number): Promise<{ items: ApiCard[]; pages: number }> => {
    const json = await getJson(fetchFn, `/cards?size=${PAGE_SIZE}&page=${page}`);
    if (!isPage(json, isApiCard))
      throw new Error(`Unexpected Riftcodex cards response, page ${page}`);
    return json;
  };
  // The API takes about three seconds per page, so after the first page (which tells how many
  // there are) the others are fetched a few at a time, in order.
  const first = await fetchPage(1);
  const rest: ApiCard[][] = [];
  for (let from = 2; from <= first.pages; from += CONCURRENCY) {
    await sleep(delayMs);
    const batch = Array.from({ length: Math.min(CONCURRENCY, first.pages - from + 1) }, (_, i) =>
      fetchPage(from + i),
    );
    rest.push(...(await Promise.all(batch)).map((p) => p.items));
  }
  const printings = [...first.items, ...rest.flat()];
  const cards = collapseCards(printings);
  if (cards.length === 0) throw new Error('Riftcodex returned no cards');
  return { cards, version: versionOf(sets) };
}

export const syncRiftbound = () => syncRiftboundWith(fetch, REQUEST_DELAY_MS);
