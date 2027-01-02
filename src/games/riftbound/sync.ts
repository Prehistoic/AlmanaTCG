/*
 * Card data source: RiftHunt (https://rifthunt.com), REST API at https://api.rifthunt.com
 * (documented at https://rifthunt.com/api/). It replaces Riftcodex, which stopped at the Vendetta
 * set and no longer lists new cards.
 *
 * Terms (checked 2027-01): free for any use, no key or account. Card names, text and pictures belong
 * to Riot Games; RiftHunt is a fan project, and this app is likewise unofficial and not endorsed by
 * Riot Games. It asks for bursts under about 10 requests per second and at most one bulk download
 * a day; this app downloads the bulk file only when the user syncs. The API is community run, so
 * every payload is validated here and anything unexpected fails the sync instead of corrupting
 * the cache.
 *
 * Requests: `GET /bulk/cards` returns every printing in one file (about 300 KB compressed); the
 * version check is `GET /bulk-data` (one small request) and gives the same numbers.
 *
 * Printings: the file lists every printing as its own record, flagged with `variant` ("base",
 * "alternate", "overnumbered", "signature", "showcase") and with a parenthesised suffix on the name
 * ("(Alternate Art)", "(Metal)", ...), and the same name again in each set a card was reprinted in.
 * The game identifies a card by its name without the suffix, so the printings collapse to one card,
 * preferring the base printing. Tokens cannot go in a deck and are skipped.
 *
 * Pictures: `imgUrl` is usually a PNG of about 1.4 MB on Riot's CDN (cmsassets.rgpub.io, a Sanity
 * asset host). Sanity's public image pipeline converts it on the fly, so the picture asked for is a
 * 400 px wide JPEG (about 40 KB; WebKitGTK on Linux shows it) and the original is the fallback.
 * Other hosts (a few printings have a TCGplayer picture) are used as they are.
 */
import type { Card } from '../types';
import { isRecord, isString, isNumber, isStringArray, isOptional } from '../guards';

const API = 'https://api.rifthunt.com';
/** Separates the domains of a dual-domain card in `attrs.domain`. */
export const DOMAIN_SEPARATOR = ' / ';
/** Width of the JPEG pictures, in pixels. */
const IMAGE_WIDTH = 400;

interface ApiCard {
  name: string;
  type: string;
  supertype?: string | null;
  variant?: string | null;
  domains?: string[] | null;
  energy?: number | null;
  might?: number | null;
  text?: string | null;
  setName?: string | null;
  tags?: string[] | null;
  imgUrl?: string | null;
}

interface BulkCards {
  cards: ApiCard[];
  sets: unknown[];
}

const isOptionalString = (v: unknown): boolean => isOptional(v, isString);
const isOptionalNumber = (v: unknown): boolean => isOptional(v, isNumber);

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.name) &&
    v.name !== '' &&
    isString(v.type) &&
    v.type !== '' &&
    isOptionalString(v.supertype) &&
    isOptionalString(v.variant) &&
    isOptional(v.domains, isStringArray) &&
    isOptionalNumber(v.energy) &&
    isOptionalNumber(v.might) &&
    isOptionalString(v.text) &&
    isOptionalString(v.setName) &&
    isOptional(v.tags, isStringArray) &&
    isOptionalString(v.imgUrl)
  );
}

function isBulkCards(v: unknown): v is BulkCards {
  return isRecord(v) && Array.isArray(v.sets) && Array.isArray(v.cards) && v.cards.every(isApiCard);
}

/** The entry of `/bulk-data` for the bulk file of all cards, with its counts. */
interface BulkIndex {
  type: 'all_cards';
  card_count: number;
  set_count: number;
}

const isAllCards = (v: unknown): v is BulkIndex =>
  isRecord(v) && v.type === 'all_cards' && isNumber(v.card_count) && isNumber(v.set_count);

/** Suffix the file appends to the name of a printing: "(Alternate Art)", "(Metal)", ... */
const VARIANT_SUFFIX = /\s*\([^()]*\)$/;

/** The name of the card a printing belongs to. */
export const baseName = (name: string): string => name.replace(VARIANT_SUFFIX, '');

const isVariant = (c: ApiCard): boolean => c.variant !== 'base';

/** The 400 px JPEG made from a picture on Riot's CDN, or undefined when it is not a PNG there. */
export function jpegUrl(png: string): string | undefined {
  const m = /^(https:\/\/cmsassets\.rgpub\.io\/[^?]+\.png)(\?.*)?$/.exec(png);
  return m ? `${m[1]}?w=${IMAGE_WIDTH}&fm=jpg&q=80` : undefined;
}

/** Turns the `:rb_*:` symbols of the rules text into readable ones: `:rb_energy_2:` into "(2)". */
export function readableText(text: string): string {
  return text.replace(/:rb_([a-z0-9_]+):/g, (_, code: string) => {
    const energy = /^energy_(\d+)$/.exec(code);
    if (energy) return `(${energy[1]})`;
    if (code === 'rune_rainbow') return '(Any)';
    const rune = /^rune_(\w+)$/.exec(code);
    const word = rune ? rune[1] : code;
    return `(${word.charAt(0).toUpperCase()}${word.slice(1)})`;
  });
}

const SECTION_BY_TYPE: Record<string, string> = {
  Legend: 'legend',
  Rune: 'runes',
  Battlefield: 'battlefields',
};

/** Copies of one card allowed in a deck, where it differs from the game's 3. */
const COPY_LIMIT_BY_TYPE: Record<string, number> = { Legend: 1, Rune: 12, Battlefield: 1 };

export function toCard(c: ApiCard): Card | null {
  const { type, supertype } = c;
  if (supertype === 'Token') return null;
  const domains = c.domains ?? [];
  const attrs: Record<string, string> = { category: type };
  if (domains.length) attrs.domain = domains.join(DOMAIN_SEPARATOR);
  if (supertype) attrs.supertype = supertype;
  if (c.energy != null) attrs.cost = String(c.energy);
  if (c.might != null) attrs.might = String(c.might);
  if (c.setName) attrs.set = c.setName;
  const original = c.imgUrl ?? '';
  const jpeg = original ? jpegUrl(original) : undefined;
  const limit = COPY_LIMIT_BY_TYPE[type];
  return {
    id: baseName(c.name),
    name: baseName(c.name),
    category: type,
    typeLine: [supertype, type].filter(Boolean).join(' '),
    text: readableText(c.text ?? ''),
    imageUrl: jpeg ?? original,
    ...(jpeg && original ? { imageFallbacks: [original] } : {}),
    attrs,
    subtypes: c.tags ?? [],
    section: SECTION_BY_TYPE[type] ?? 'main',
    ...(limit ? { copyLimit: limit } : {}),
  };
}

/** Converts printings into cards, one per name, taken from the base printing when there is one. */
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
  if (!res.ok) throw new Error(`RiftHunt responded ${res.status} for ${path}`);
  return res.json();
}

/**
 * A cheap version string: the data revision, the number of sets and the number of printings.
 * Bump DATA_REVISION when the cards are built differently.
 */
const DATA_REVISION = 'r2';
export const versionOf = (sets: number, printings: number): string =>
  `${DATA_REVISION}:${sets}:${printings}`;

export async function checkRiftboundVersionWith(fetchFn: Fetch): Promise<string> {
  const json = await getJson(fetchFn, '/bulk-data');
  const all = isRecord(json) && Array.isArray(json.data) ? json.data.find(isAllCards) : undefined;
  if (!all) throw new Error('Unexpected RiftHunt bulk-data response');
  return versionOf(all.set_count, all.card_count);
}

export const checkRiftboundVersion = () => checkRiftboundVersionWith(fetch);

export async function syncRiftboundWith(
  fetchFn: Fetch,
): Promise<{ cards: Card[]; version?: string }> {
  const json = await getJson(fetchFn, '/bulk/cards');
  if (!isBulkCards(json)) throw new Error('Unexpected RiftHunt cards response');
  const cards = collapseCards(json.cards);
  if (cards.length === 0) throw new Error('RiftHunt returned no cards');
  return { cards, version: versionOf(json.sets.length, json.cards.length) };
}

export const syncRiftbound = () => syncRiftboundWith(fetch);
