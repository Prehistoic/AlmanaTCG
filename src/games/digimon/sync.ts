/*
 * Card data source: the Digimon Card Game API of digimoncard.io, https://digimoncard.io/api-public.
 *
 * Terms (checked 2026-12): the API is public and needs no key. The documentation page sits behind
 * a Cloudflare challenge, so only what the API itself reports could be verified: responses carry
 * `x-ratelimit-limit: 15` (15 requests per window), and plain `.php` URLs redirect to the extension
 * less ones used here. The data comes from a fan database; Digimon and its cards are Bandai
 * trademarks and this app is unofficial. Please keep to the rate limit and cache what is
 * downloaded.
 *
 * Strategy: one request, `GET /api-public/search?series=Digimon Card Game&sort=name`, returns every
 * card (about 4.7k entries, 4.6 MB) without paging. `GET /api-public/getAllCards` lists only the
 * names and card numbers (about 200 KB), which is cheap enough to be the version: the number of
 * cards and a checksum of their numbers change whenever a set is added.
 *
 * Identity: the game limits copies per card number, and different cards share names (every
 * reprint of Agumon has its own number), so the card number is the id. Names shared by several
 * numbers get the number appended in brackets so that they stay distinguishable in lists.
 * Parallel and alternate art printings share the card number of the card they reprint and are
 * not listed separately by the API.
 *
 * Pictures: the API has no image field. The official card list of Bandai
 * (world.digimoncard.com/images/cardlist/card/<number>.png) serves a PNG per card number without
 * any workaround; a sample of 60 numbers found a picture for all of them except the BD cards
 * (promotional "Digimon Card Game" bonus cards, 404) and one starter card, so those BD cards are
 * left without a picture. images.digimoncard.io answers 403 to plain requests and is not used.
 */
import type { Card } from '../types';

const API = 'https://digimoncard.io/api-public';
const SERIES = 'Digimon Card Game';
const IMAGES = 'https://world.digimoncard.com/images/cardlist/card';
/** Cards of these sets have no picture on the official card list. */
const NO_PICTURE = /^BD/;
export const EGG_SECTION = 'egg';
export const MAIN_SECTION = 'main';
export const EGG_TYPE = 'Digi-Egg';
export const COLOR_SEPARATOR = ' / ';
/** The default copy limit of a card number. */
export const DEFAULT_COPIES = 4;

interface ApiCard {
  id: string;
  name: string;
  type: string;
  level?: number | null;
  play_cost?: number | null;
  color?: string | null;
  color2?: string | null;
  digi_type?: string | null;
  digi_type2?: string | null;
  digi_type3?: string | null;
  digi_type4?: string | null;
  digi_type5?: string | null;
  form?: string | null;
  attribute?: string | null;
  dp?: number | null;
  main_effect?: string | null;
  source_effect?: string | null;
  date_added?: string | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number';
const isOptional = <T>(v: unknown, check: (x: unknown) => x is T): v is T | null | undefined =>
  v === undefined || v === null || check(v);

const OPTIONAL_STRINGS = [
  'color',
  'color2',
  'digi_type',
  'digi_type2',
  'digi_type3',
  'digi_type4',
  'digi_type5',
  'form',
  'attribute',
  'main_effect',
  'source_effect',
  'date_added',
] as const;

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.id) &&
    v.id !== '' &&
    isString(v.name) &&
    v.name !== '' &&
    isString(v.type) &&
    v.type !== '' &&
    isOptional(v.level, isNumber) &&
    isOptional(v.play_cost, isNumber) &&
    isOptional(v.dp, isNumber) &&
    OPTIONAL_STRINGS.every((key) => isOptional(v[key], isString))
  );
}

const clean = (text: string | null | undefined): string =>
  (text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();

/** The copy limit written in a card's rules ("You can include up to 50 copies ..."), if any. */
export function copyLimitOf(text: string): number | undefined {
  const m = /you can include up to (\d+) copies/i.exec(text);
  return m ? Number(m[1]) : undefined;
}

/** Card numbers a card shares its copy limit with ("no more than 4 total copies of this and [P-009]"). */
export function sharedNumbersOf(text: string): string[] {
  const m = /total copies of this and ([^.\n]*)/i.exec(text);
  return m ? [...m[1].matchAll(/\[([^\]]+)\]/g)].map((x) => x[1].trim()) : [];
}

export function toCard(c: ApiCard): Card {
  const colors = [c.color, c.color2].filter((x): x is string => !!x);
  const traits = [c.digi_type, c.digi_type2, c.digi_type3, c.digi_type4, c.digi_type5].filter(
    (x): x is string => !!x && x !== 'NO DATA',
  );
  const effect = clean(c.main_effect);
  const source = clean(c.source_effect);
  const text = [effect, source && `[Digivolution Source] ${source}`].filter(Boolean).join('\n\n');
  const attrs: Record<string, string> = {
    category: c.type,
    baseName: c.name,
    color: colors.join(COLOR_SEPARATOR),
  };
  if (c.level != null) attrs.level = String(c.level);
  if (c.play_cost != null) attrs.cost = String(c.play_cost);
  const shared = sharedNumbersOf(effect);
  if (shared.length) attrs.shares = shared.join(',');
  const limit = copyLimitOf(effect);
  const stats = [
    c.level != null ? `Lv.${c.level}` : '',
    c.form ?? '',
    c.attribute ?? '',
    c.dp != null ? `${c.dp} DP` : '',
  ].filter(Boolean);
  return {
    id: c.id,
    name: c.name,
    category: c.type,
    typeLine: [c.id, c.type, ...stats, ...traits].join(' · '),
    text,
    imageUrl: NO_PICTURE.test(c.id) ? '' : `${IMAGES}/${encodeURIComponent(c.id)}.png`,
    // The official list has only PNGs: do not try a .jpg that does not exist.
    imageFallbacks: [],
    attrs,
    subtypes: traits,
    section: c.type === EGG_TYPE ? EGG_SECTION : MAIN_SECTION,
    ...(limit !== undefined && limit !== DEFAULT_COPIES ? { copyLimit: limit } : {}),
  };
}

/** Converts the API cards, oldest first, and disambiguates the names several numbers share. */
export function toCards(list: readonly ApiCard[]): Card[] {
  const ordered = [...list].sort(
    (a, b) => (a.date_added ?? '').localeCompare(b.date_added ?? '') || a.id.localeCompare(b.id),
  );
  const seen = new Set<string>();
  const cards: Card[] = [];
  for (const c of ordered) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    cards.push(toCard(c));
  }
  const perName = new Map<string, number>();
  for (const c of cards) {
    const key = c.name.toLowerCase();
    perName.set(key, (perName.get(key) ?? 0) + 1);
  }
  for (const c of cards) {
    if ((perName.get(c.name.toLowerCase()) ?? 0) > 1) c.name = `${c.name} (${c.id})`;
  }
  return cards;
}

/**
 * A cheap version: the data revision, the number of cards and a checksum of their numbers.
 * Bump DATA_REVISION when the cards are built differently, so cached cards are downloaded again.
 */
const DATA_REVISION = 'r1';
export function versionOf(numbers: readonly string[]): string {
  let hash = 5381;
  for (const n of [...numbers].sort()) {
    for (let i = 0; i < n.length; i++) hash = ((hash * 33) ^ n.charCodeAt(i)) >>> 0;
  }
  return `${DATA_REVISION}:${numbers.length}:${hash.toString(36)}`;
}

type Fetch = (url: string) => Promise<Response>;

async function getJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const url = `${API}/${path}?series=${encodeURIComponent(SERIES)}&sort=name`;
  const res = await fetchFn(url);
  if (res.status === 429) throw new Error('digimoncard.io rate limit reached, try again later');
  if (!res.ok) throw new Error(`digimoncard.io responded ${res.status} for ${path}`);
  return res.json();
}

export async function checkDigimonVersionWith(fetchFn: Fetch): Promise<string> {
  const json = await getJson(fetchFn, 'getAllCards');
  if (!Array.isArray(json)) throw new Error('Unexpected digimoncard.io card list');
  const numbers = new Set<string>();
  for (const entry of json) {
    if (!isRecord(entry) || !isString(entry.cardnumber)) {
      throw new Error('Unexpected digimoncard.io card list');
    }
    numbers.add(entry.cardnumber);
  }
  return versionOf([...numbers]);
}

export async function syncDigimonWith(
  fetchFn: Fetch,
): Promise<{ cards: Card[]; version?: string }> {
  const json = await getJson(fetchFn, 'search');
  if (!Array.isArray(json) || !json.every(isApiCard)) {
    throw new Error('Unexpected digimoncard.io card response');
  }
  const cards = toCards(json);
  if (cards.length === 0) throw new Error('digimoncard.io returned no cards');
  return { cards, version: versionOf(cards.map((c) => c.id)) };
}

export const syncDigimon = () => syncDigimonWith(fetch);
export const checkDigimonVersion = () => checkDigimonVersionWith(fetch);
