/**
 * Card data for Flesh and Blood comes from the community dataset "the-fab-cube/flesh-and-blood-cards"
 * (https://github.com/the-fab-cube/flesh-and-blood-cards), file `json/english/card.json`:
 *
 * - one raw.githubusercontent.com download of about 23 MB (4,965 cards, one entry per name and
 *   pitch) per sync, from the commit that last changed that file, so the data and its version
 *   always match;
 * - the "database version" is the SHA of that commit, read with one small api.github.com call
 *   (`GET /repos/.../commits?path=...&per_page=1`, unauthenticated, 60 requests per hour per IP).
 *   If that call fails during a sync we fall back to the `develop` branch without a version.
 *
 * Terms (checked December 2026): the repository has no licence file; its README says "feel free to
 * clone or fork the repo and generally use it for whatever projects you like" and lists community
 * projects that use it. Both hosts answer with `access-control-allow-origin: *`. The card text and
 * art belong to Legend Story Studios. Pictures are not copied: each card links to the large
 * `.webp` that the dataset gives (served from Legend Story Studios' public S3 bucket), which
 * WebKitGTK can decode; a few other printings are kept as fallbacks. Cards of the Classic
 * Constructed pool all have at least one picture (checked on the full dataset); cards without
 * one show their name.
 *
 * The payload is untrusted: every field is checked before use, malformed entries are skipped and
 * nothing is evaluated. Card identity is the name plus the pitch colour ("Wounded Bull (red)"),
 * because each pitch variant has its own copy limit; cards without a pitch use their bare name.
 *
 * Which cards are kept: every card except tokens, events, macros, demi-heroes and placeholders.
 * Legality is not read (banlists are not tracked), so adult and young heroes are both kept; a hero
 * gets `heroAge` "Young" or "Adult" and the format of the deck decides which one can be chosen.
 */
import type { Card } from '../types';

const REPO = 'https://raw.githubusercontent.com/the-fab-cube/flesh-and-blood-cards';
const CARD_PATH = 'json/english/card.json';
const COMMITS_API = `https://api.github.com/repos/the-fab-cube/flesh-and-blood-cards/commits?sha=develop&per_page=1&path=${CARD_PATH}`;

export const CLASSES = new Set([
  'Adjudicator',
  'Assassin',
  'Bard',
  'Brute',
  'Guardian',
  'Illusionist',
  'Mechanologist',
  'Merchant',
  'Necromancer',
  'Ninja',
  'Pirate',
  'Pit-Fighter',
  'Ranger',
  'Runeblade',
  'Shapeshifter',
  'Thief',
  'Warrior',
  'Wizard',
]);
export const TALENTS = new Set([
  'Chaos',
  'Draconic',
  'Earth',
  'Elemental',
  'Ice',
  'Light',
  'Lightning',
  'Mystic',
  'Revered',
  'Reviled',
  'Royal',
  'Shadow',
]);
const EXCLUDED_TYPES = new Set(['Token', 'Event', 'Macro', 'Demi-Hero', 'Placeholder Card']);
const PITCH_NAMES: Record<string, string> = { '1': 'red', '2': 'yellow', '3': 'blue' };
const SYMBOLS: Record<string, string> = {
  p: 'power',
  d: 'defense',
  r: 'resource',
  i: 'intellect',
  h: 'life',
  a: 'arcane',
  t: 'tap',
  u: 'untap',
};

interface ApiPrinting {
  foiling: string;
  imageUrl: string;
}

/** The fields of a dataset card that we read. */
export interface ApiCard {
  name: string;
  pitch: string;
  cost: string;
  power: string;
  defense: string;
  types: string[];
  keywords: string[];
  text: string;
  printings: ApiPrinting[];
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const IMAGE_URL = /^https:\/\/[\w.-]+\/[\w./-]+\.(?:webp|png|jpe?g)$/i;

/** Narrows an untrusted JSON value to the card fields we use, or null when it is unusable. */
export function parseApiCard(raw: unknown): ApiCard | null {
  if (!isRecord(raw)) return null;
  const name = str(raw.name).trim();
  const types = strings(raw.types);
  if (!name || types.length === 0) return null;
  const printings = (Array.isArray(raw.printings) ? raw.printings : []).flatMap((p) => {
    const url = isRecord(p) ? str(p.image_url) : '';
    return isRecord(p) && IMAGE_URL.test(url) ? [{ foiling: str(p.foiling), imageUrl: url }] : [];
  });
  return {
    name,
    pitch: str(raw.pitch),
    cost: str(raw.cost),
    power: str(raw.power),
    defense: str(raw.defense),
    types,
    keywords: strings(raw.card_keywords),
    text: str(raw.functional_text_plain) || str(raw.functional_text),
    printings,
  };
}

/** "Wounded Bull" + pitch 1 -> "Wounded Bull (red)"; cards without a pitch keep their name. */
export const cardName = (name: string, pitch: string): string =>
  PITCH_NAMES[pitch] ? `${name} (${PITCH_NAMES[pitch]})` : name;

/** Replaces the dataset's `{p}`-style symbols by words. */
export const plainText = (text: string): string =>
  text.replace(/\{(\w)\}/g, (m, key: string) => SYMBOLS[key] ?? m).trim();

/** Standard (non-foil) pictures first, then the others, without duplicates. */
function pictures(printings: ApiPrinting[]): string[] {
  const sorted = [...printings].sort(
    (a, b) => Number(b.foiling === 'S') - Number(a.foiling === 'S'),
  );
  return [...new Set(sorted.map((p) => p.imageUrl))].slice(0, 3);
}

const CATEGORY_ORDER: [string, (types: string[]) => boolean][] = [
  ['Hero', (t) => t.includes('Hero')],
  ['Weapon', (t) => t.includes('Weapon')],
  ['Equipment', (t) => t.includes('Equipment')],
  ['Attack Reaction', (t) => t.includes('Attack Reaction')],
  ['Defense Reaction', (t) => t.includes('Defense Reaction')],
  ['Instant', (t) => t.includes('Instant')],
  ['Attack Action', (t) => t.includes('Action') && t.includes('Attack')],
  ['Action', (t) => t.includes('Action')],
  ['Resource', (t) => t.includes('Resource')],
  ['Block', (t) => t.includes('Block')],
];
export const categoryOf = (types: string[]): string =>
  CATEGORY_ORDER.find(([, test]) => test(types))?.[0] ?? 'Other';

export const sectionOf = (category: string): string =>
  category === 'Hero'
    ? 'hero'
    : category === 'Weapon' || category === 'Equipment'
      ? 'arena'
      : 'main';

export function toCard(c: ApiCard): Card {
  const category = categoryOf(c.types);
  const classes = c.types.filter((t) => CLASSES.has(t));
  const talents = c.types.filter((t) => TALENTS.has(t));
  const generic = c.types.includes('Generic');
  const name = cardName(c.name, c.pitch);
  const attrs: Record<string, string> = {
    category,
    class: classes[0] ?? (generic ? 'Generic' : ''),
    // Every class and talent of the card, for the hero match in the deck rules.
    lineage: [...classes, ...talents].join(','),
  };
  if (category === 'Hero') attrs.heroAge = c.types.includes('Young') ? 'Young' : 'Adult';
  if (talents[0]) attrs.talent = talents[0];
  if (PITCH_NAMES[c.pitch]) attrs.pitch = PITCH_NAMES[c.pitch];
  if (c.cost) attrs.cost = c.cost;
  if (c.power) attrs.power = c.power;
  if (c.defense) attrs.defense = c.defense;
  const specialization = c.keywords
    .map((k) => /^(.+) Specialization$/.exec(k)?.[1])
    .find((k) => k !== undefined);
  if (specialization) attrs.specialization = specialization;
  const [image = '', ...fallbacks] = pictures(c.printings);
  const subtypes = c.types.filter((t) => !CLASSES.has(t) && !TALENTS.has(t) && t !== 'Generic');
  return {
    id: name,
    name,
    category,
    typeLine: c.types.join(' · '),
    text: plainText(c.text),
    imageUrl: image,
    ...(fallbacks.length ? { imageFallbacks: fallbacks } : {}),
    attrs,
    subtypes,
    section: sectionOf(category),
    ...(c.keywords.includes('Legendary') ? { copyLimit: 1 } : {}),
  };
}

/** Builds the cards from the dataset; throws when it is not a list of cards. */
export function parseCards(json: unknown): Card[] {
  if (!Array.isArray(json)) throw new Error('Unexpected Flesh and Blood card data');
  const cards = json.flatMap((raw) => {
    const c = parseApiCard(raw);
    return c && !c.types.some((t) => EXCLUDED_TYPES.has(t)) ? [toCard(c)] : [];
  });
  if (cards.length === 0) throw new Error('The Flesh and Blood data holds no cards');
  return cards;
}

/** The commit SHA from a GitHub commits response, shortened. */
export function versionFromCommits(json: unknown): string {
  const sha = Array.isArray(json) && isRecord(json[0]) ? json[0].sha : undefined;
  if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) {
    throw new Error('Unexpected GitHub commits response');
  }
  return sha;
}

async function getJson(url: string, what: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${what} responded ${res.status}`);
  return res.json();
}

export async function checkFabVersion(): Promise<string> {
  return `${versionFromCommits(await getJson(COMMITS_API, 'GitHub commits'))}+${DATA_REVISION}`;
}

// Appended to the dataset version: bump it when the kept cards change, so cached data is fetched again.
const DATA_REVISION = 2;

export async function syncFab(): Promise<{ cards: Card[]; version?: string }> {
  // The data is read at the commit that gives the version, so the two always agree. When the
  // GitHub API is unavailable (rate limit) the branch is read instead, without a version.
  const version = await checkFabVersion().catch(() => undefined);
  const sha = version?.split('+')[0];
  const data = await getJson(`${REPO}/${sha ?? 'develop'}/${CARD_PATH}`, 'Card data');
  return { cards: parseCards(data), ...(version ? { version } : {}) };
}
