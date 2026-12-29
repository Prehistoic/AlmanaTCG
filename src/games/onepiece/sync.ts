/*
 * Card data source: the public JSON API of OPTCG Records (https://optcgrecords.com, source
 * https://github.com/BileulDevs/OPTCG-Records, MIT licence), an unofficial fan database.
 *
 * Terms (checked 2026-12): read-only, no key or sign-up, open CORS (`access-control-allow-origin:
 * *`) and 120 requests per minute per IP (`ratelimit-*` headers; documented in docs/api.md of the
 * repository). The card text and pictures come from Bandai's official card list
 * (en.onepiece-cardgame.com); ONE PIECE Card Game is a Bandai trademark and this app is
 * unofficial. A sync is about 34 requests, one per 100 cards, and its result is cached locally.
 *
 * Strategy: `GET /api/cards?variant=none&limit=100&page=N` lists the base prints only, one per card
 * number (about 3.3k). Alternate arts and reprints share the number of the card they reprint and
 * are not listed, as the game limits copies per card number. Leaders, Characters, Events and Stages
 * are kept; DON!! cards (a separate, fixed 10-card deck) and trophies are not deck material.
 * The version is the number of cards (`meta.total`) with a data revision, read with one tiny request.
 *
 * Pictures: the official card list (en.onepiece-cardgame.com) answers with
 * `cross-origin-resource-policy: same-site`, so a webview refuses to show its pictures in the app.
 * OPTCG Records serves the same pictures as WebP files named after the card number, without that
 * header; those come first, and the official PNG stays as a fallback. Rarity belongs to the print,
 * not to the card number, so the collection tracks quantities only.
 */
import type { Card } from '../types';
import { isNumber, isOptional, isRecord, isString, isStringArray } from '../guards';
import { MULTI } from '../search';

const API = 'https://optcgrecords.com/api/cards';
const PAGE_SIZE = 100;
/** Pages fetched at most, so that a faulty `meta.total` cannot loop forever. */
const MAX_PAGES = 100;
const PICTURES = 'https://optcgrecords.com/images/cards/en';
const CARD_NUMBER = /^[\w-]+$/;
const IMAGE_URL = /^https:\/\/[\w.-]+\/[\w./-]+\.(?:png|jpe?g|webp)$/i;
/** Card types that go in a deck. */
const DECK_TYPES = new Set(['Leader', 'Character', 'Event', 'Stage']);
export const LEADER_SECTION = 'leader';
export const MAIN_SECTION = 'main';
export const LEADER_TYPE = 'Leader';
export const DEFAULT_COPIES = 4;
/** Bump when the cards are built differently, so cached cards are downloaded again. */
const DATA_REVISION = 'r2';

export interface ApiCard {
  id: string;
  name: string;
  type: string;
  colors: string[];
  set?: string | null;
  cost?: number | null;
  life?: number | null;
  power?: number | null;
  counter?: number | null;
  attributes?: string[] | null;
  traits?: string[] | null;
  effectText?: string | null;
  trigger?: string | null;
  rarity?: string | null;
  imageUrl?: string | null;
}

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.id) &&
    v.id !== '' &&
    isString(v.name) &&
    v.name !== '' &&
    isString(v.type) &&
    isStringArray(v.colors) &&
    isOptional(v.set, isString) &&
    isOptional(v.cost, isNumber) &&
    isOptional(v.life, isNumber) &&
    isOptional(v.power, isNumber) &&
    isOptional(v.counter, isNumber) &&
    isOptional(v.attributes, isStringArray) &&
    isOptional(v.traits, isStringArray) &&
    isOptional(v.effectText, isString) &&
    isOptional(v.trigger, isString) &&
    isOptional(v.rarity, isString) &&
    isOptional(v.imageUrl, isString)
  );
}

const clean = (text: string | null | undefined): string =>
  (text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .trim();

/** The picture of a card number on OPTCG Records, or undefined for an unexpected number. */
export const pictureUrl = (id: string): string | undefined =>
  CARD_NUMBER.test(id) ? `${PICTURES}/${id}.webp` : undefined;

/** The card, or undefined for types that are not deck material. */
export function toCard(c: ApiCard): Card | undefined {
  if (!DECK_TYPES.has(c.type)) return undefined;
  const traits = c.traits ?? [];
  const attributes = c.attributes ?? [];
  const attrs: Record<string, string> = { category: c.type, color: c.colors.join(MULTI) };
  if (c.set) attrs.set = c.set;
  if (c.cost != null) attrs.cost = String(c.cost);
  if (c.power != null) attrs.power = String(c.power);
  if (attributes.length) attrs.attribute = attributes.join(MULTI);
  const stats = [
    c.type === LEADER_TYPE ? (c.life != null ? `${c.life} life` : '') : '',
    c.cost != null ? `Cost ${c.cost}` : '',
    c.power != null ? `${c.power} power` : '',
    c.counter != null ? `+${c.counter} counter` : '',
  ].filter(Boolean);
  const trigger = clean(c.trigger);
  const text = [clean(c.effectText), trigger && `[Trigger] ${trigger}`]
    .filter(Boolean)
    .join('\n\n');
  const official = c.imageUrl && IMAGE_URL.test(c.imageUrl) ? c.imageUrl : undefined;
  const [image = '', ...fallbacks] = [pictureUrl(c.id), official].filter(
    (url): url is string => url !== undefined,
  );
  return {
    id: c.id,
    name: c.name,
    category: c.type,
    typeLine: [c.id, c.type, c.colors.join('/'), ...stats, ...traits].join(' · '),
    text,
    imageUrl: image,
    // Only the official PNG: do not try a .jpg that does not exist.
    imageFallbacks: fallbacks,
    attrs,
    subtypes: traits,
    section: c.type === LEADER_TYPE ? LEADER_SECTION : MAIN_SECTION,
  };
}

/** Converts the API cards; a card number is kept once, and names shared by several numbers get the number. */
export function toCards(list: readonly ApiCard[]): Card[] {
  const seen = new Set<string>();
  const cards: Card[] = [];
  for (const c of list) {
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    const card = toCard(c);
    if (card) cards.push(card);
  }
  const perName = new Map<string, number>();
  for (const c of cards)
    perName.set(c.name.toLowerCase(), (perName.get(c.name.toLowerCase()) ?? 0) + 1);
  for (const c of cards) {
    if ((perName.get(c.name.toLowerCase()) ?? 0) > 1) {
      c.attrs.baseName = c.name;
      c.name = `${c.name} (${c.id})`;
    }
  }
  return cards;
}

type Fetch = (url: string) => Promise<Response>;

async function getJson(
  fetchFn: Fetch,
  page: number,
  limit: number,
): Promise<Record<string, unknown>> {
  const res = await fetchFn(`${API}?variant=none&limit=${limit}&page=${page}`);
  if (res.status === 429) throw new Error('OPTCG Records rate limit reached, try again later');
  if (!res.ok) throw new Error(`OPTCG Records responded ${res.status}`);
  const json: unknown = await res.json();
  if (!isRecord(json) || !Array.isArray(json.data) || !isRecord(json.meta)) {
    throw new Error('Unexpected OPTCG Records response');
  }
  return json;
}

const totalOf = (json: Record<string, unknown>): number => {
  const total = isRecord(json.meta) ? json.meta.total : undefined;
  if (!isNumber(total) || !Number.isInteger(total) || total < 0) {
    throw new Error('Unexpected OPTCG Records response');
  }
  return total;
};

export const versionOf = (total: number): string => `${DATA_REVISION}:${total}`;

export async function checkOnePieceVersionWith(fetchFn: Fetch): Promise<string> {
  return versionOf(totalOf(await getJson(fetchFn, 1, 1)));
}

export async function syncOnePieceWith(
  fetchFn: Fetch,
): Promise<{ cards: Card[]; version?: string }> {
  const raw: unknown[] = [];
  let total = Infinity;
  for (let page = 1; raw.length < total && page <= MAX_PAGES; page++) {
    const json = await getJson(fetchFn, page, PAGE_SIZE);
    total = totalOf(json);
    const data = json.data as unknown[];
    if (data.length === 0) break;
    raw.push(...data);
  }
  if (!raw.every(isApiCard)) throw new Error('Unexpected OPTCG Records card');
  const cards = toCards(raw);
  if (cards.length === 0) throw new Error('OPTCG Records returned no cards');
  return { cards, version: versionOf(total) };
}

export const syncOnePiece = () => syncOnePieceWith(fetch);
export const checkOnePieceVersion = () => checkOnePieceVersionWith(fetch);
