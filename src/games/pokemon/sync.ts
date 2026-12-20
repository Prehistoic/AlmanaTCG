/*
 * Card data source: the community dataset pokemon-tcg-data
 * (https://github.com/PokemonTCG/pokemon-tcg-data), which also feeds the Pokémon TCG API
 * (https://pokemontcg.io), read from raw.githubusercontent.com on the master branch:
 * `sets/en.json` (all sets, about 80 kB) and `cards/en/<set id>.json` (one file per set).
 *
 * Why the dataset and not api.pokemontcg.io: the API v2 works without a key but is rate-limited,
 * and when this module was written it answered 502/500 for the first page of `/v2/cards`
 * (pageSize 250). The same data from GitHub's CDN has no key, no pagination and no rate limit
 * worth speaking of: 1 + 177 small requests for about 26 MB, once, then cached by the app.
 * No key is used anywhere in this code.
 *
 * Terms: the repository is MIT-licensed and the card images come from images.pokemontcg.io and
 * images.scrydex.com, which the dataset itself links to. Pokémon and its card art are trademarks
 * and copyrights of Nintendo, Creatures, GAME FREAK and The Pokémon Company; this app is
 * unofficial and not endorsed by them.
 *
 * Etiquette: `checkVersion` downloads only the sets file; a full sync runs at most four requests
 * at a time and only when the version changed.
 *
 * Cards: a deck is limited per card *name*, so the many printings of a card collapse to one entry
 * (the newest regular printing in a Standard-legal set, whose text and picture are the most
 * current; secret-rare art is not preferred). Entries are told apart only
 * when different kinds of card share a name (a Pokémon and a Trainer "Erika's Jigglypuff", a basic
 * and a special "Darkness Energy"): the less common one gets a suffix. Every printing stays
 * reachable by its set code and number (`externalIds.ptcgl`, e.g. "SVI 189"), which is how
 * Pokémon TCG Live deck lists name cards. Different Pokémon sharing a name (the many Pikachu)
 * collapse too: the list names them by set and number, but this app keeps one card per name.
 *
 * Pictures: every card has a PNG (`images.small`, the large one is kept as a fallback). PNG shows
 * in every webview, including WebKitGTK on Linux (no AVIF involved).
 */
import type { Card } from '../types';

const BASE = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master';
/** Requests running at the same time during a full sync. */
const CONCURRENCY = 4;
/** Pause before each request of a worker. */
const REQUEST_DELAY_MS = 50;
/** Bump when the cards are built differently, so cached cards are downloaded again. */
const DATA_REVISION = 'r1';

export const PTCGL_SCHEME = 'ptcgl';
/** Copies allowed of a basic Energy: as many as the deck has room for. */
export const UNLIMITED = 99;

export const CATEGORIES = ['Pokémon', 'Trainer', 'Energy'] as const;

export interface ApiSet {
  id: string;
  name: string;
  releaseDate: string;
  updatedAt: string;
  ptcgoCode?: string | null;
  /** Cards numbered up to this count are the regular ones; higher numbers are secret rares. */
  printedTotal?: number | null;
}

interface ApiAbility {
  name: string;
  text?: string | null;
  type?: string | null;
}

interface ApiAttack {
  name: string;
  cost?: string[] | null;
  damage?: string | null;
  text?: string | null;
}

export interface ApiCard {
  id: string;
  name: string;
  supertype: string;
  subtypes?: string[] | null;
  hp?: string | null;
  types?: string[] | null;
  rules?: string[] | null;
  abilities?: ApiAbility[] | null;
  attacks?: ApiAttack[] | null;
  number: string;
  regulationMark?: string | null;
  legalities?: Record<string, string> | null;
  images?: { small?: string | null; large?: string | null } | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number';
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
const isOptional = <T>(v: unknown, check: (x: unknown) => x is T): v is T | null | undefined =>
  v === undefined || v === null || check(v);
const isArrayOf =
  <T>(check: (x: unknown) => x is T) =>
  (v: unknown): v is T[] =>
    Array.isArray(v) && v.every(check);

const isAbility = (v: unknown): v is ApiAbility =>
  isRecord(v) && isString(v.name) && isOptional(v.text, isString) && isOptional(v.type, isString);
const isAttack = (v: unknown): v is ApiAttack =>
  isRecord(v) &&
  isString(v.name) &&
  isOptional(v.cost, isStringArray) &&
  isOptional(v.damage, isString) &&
  isOptional(v.text, isString);
const isStringRecord = (v: unknown): v is Record<string, string> =>
  isRecord(v) && Object.values(v).every(isString);

export function isApiSet(v: unknown): v is ApiSet {
  return (
    isRecord(v) &&
    isString(v.id) &&
    // The id becomes part of a URL path.
    /^[A-Za-z0-9_-]+$/.test(v.id) &&
    isString(v.name) &&
    isString(v.releaseDate) &&
    isString(v.updatedAt) &&
    isOptional(v.ptcgoCode, isString) &&
    isOptional(v.printedTotal, isNumber)
  );
}

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.id) &&
    isString(v.name) &&
    v.name !== '' &&
    isString(v.supertype) &&
    isString(v.number) &&
    isOptional(v.subtypes, isStringArray) &&
    isOptional(v.hp, isString) &&
    isOptional(v.types, isStringArray) &&
    isOptional(v.rules, isStringArray) &&
    isOptional(v.abilities, isArrayOf(isAbility)) &&
    isOptional(v.attacks, isArrayOf(isAttack)) &&
    isOptional(v.regulationMark, isString) &&
    isOptional(v.legalities, isStringRecord) &&
    isOptional(v.images, isRecord)
  );
}

/** A printing of a card in a set. */
export interface Printing {
  card: ApiCard;
  set: ApiSet;
}

/** The kind of a card, which tells apart cards sharing a name. Lower comes first and keeps the bare name. */
type Kind = 'Pokémon' | 'Basic Energy' | 'Trainer' | 'Special Energy';
const KINDS: readonly Kind[] = ['Pokémon', 'Basic Energy', 'Trainer', 'Special Energy'];

const kindOf = (c: ApiCard): Kind => {
  if (c.supertype === 'Pokémon') return 'Pokémon';
  if (c.supertype === 'Trainer') return 'Trainer';
  return c.subtypes?.includes('Basic') ? 'Basic Energy' : 'Special Energy';
};

/** "SVI 189": how Pokémon TCG Live names a printing. Leading zeros of the number do not count. */
export const ptcglKey = (code: string, number: string): string =>
  `${code.trim().toUpperCase()} ${number.trim().replace(/^0+(?=\d)/, '')}`;

/** Every set code and number spelling under which a printing may be listed. */
function printingKeys({ card, set }: Printing): string[] {
  if (!set.ptcgoCode) return [];
  const keys = [ptcglKey(set.ptcgoCode, card.number)];
  // Promos are numbered "SWSH230" in the data but listed as "PR-SW 230".
  const digits = /^[A-Za-z]+(\d+)$/.exec(card.number)?.[1];
  if (digits) keys.push(ptcglKey(set.ptcgoCode, digits));
  return keys;
}

const FORMATS = [
  ['standard', 'Standard'],
  ['expanded', 'Expanded'],
] as const;

/** Standard when any printing is legal in Standard, else Expanded, else Unlimited. */
function formatOf(printings: readonly Printing[]): string {
  for (const [key, label] of FORMATS) {
    if (printings.some((p) => p.card.legalities?.[key] === 'Legal')) return label;
  }
  return 'Unlimited';
}

function textOf(c: ApiCard): string {
  const lines: string[] = [];
  for (const a of c.abilities ?? []) {
    lines.push(`${a.type ?? 'Ability'}: ${a.name}${a.text ? ` - ${a.text}` : ''}`);
  }
  for (const a of c.attacks ?? []) {
    const cost = a.cost?.length ? ` [${a.cost.join(', ')}]` : '';
    lines.push(`${a.name}${a.damage ? ` ${a.damage}` : ''}${cost}${a.text ? `: ${a.text}` : ''}`);
  }
  lines.push(...(c.rules ?? []));
  return lines.join('\n');
}

function copyLimitOf(c: ApiCard, kind: Kind): number | undefined {
  if (kind === 'Basic Energy') return UNLIMITED;
  const subtypes = c.subtypes ?? [];
  // ACE SPEC and Prism Star cards: one copy of a card. Radiant: one in the whole deck.
  if (['ACE SPEC', 'Prism Star', 'Radiant'].some((s) => subtypes.includes(s))) return 1;
  return undefined;
}

/**
 * How well a printing represents its card: the regular printings (not the secret-rare full arts
 * and special illustrations numbered past the set's printed total) in a Standard-legal set first.
 */
function preference({ card, set }: Printing): number {
  const number = /^\d+$/.test(card.number) ? Number(card.number) : Infinity;
  const regular = set.printedTotal == null || number <= set.printedTotal;
  return (regular ? 0 : 2) + (card.legalities?.standard === 'Legal' ? 0 : 1);
}

/** Builds the card of a group of printings of one name, oldest first. */
function toCard(name: string, kind: Kind, printings: readonly Printing[]): Card {
  // Best first; the newest of equally good printings wins (the sort is stable).
  const preferred = [...printings].reverse().sort((a, b) => preference(a) - preference(b));
  const { card: c, set } = preferred[0];
  const subtypes = c.subtypes ?? [];
  const keys = new Set<string>();
  for (const p of preferred) for (const k of printingKeys(p)) keys.add(k);
  const attrs: Record<string, string> = {
    category: c.supertype,
    format: formatOf(printings),
    set: set.name,
  };
  const type = c.types?.[0];
  if (type) attrs.type = type;
  if (c.hp) attrs.hp = c.hp;
  if (c.regulationMark) attrs.regulation = c.regulationMark;
  // Any printing with a picture will do when the best one has none.
  const withImage =
    preferred.find((p) => p.card.images?.small || p.card.images?.large)?.card.images ?? {};
  const small = withImage.small ?? '';
  const large = withImage.large ?? '';
  const limit = copyLimitOf(c, kind);
  return {
    id: name,
    name,
    category: c.supertype,
    typeLine: [subtypes.join(' '), c.supertype, ...(c.types ?? []), c.hp ? `${c.hp} HP` : '']
      .filter(Boolean)
      .join(' · '),
    text: textOf(c),
    imageUrl: small || large,
    ...(small && large ? { imageFallbacks: [large] } : {}),
    attrs,
    ...(keys.size ? { externalIds: { [PTCGL_SCHEME]: [...keys] } } : {}),
    subtypes,
    section: 'main',
    ...(limit === undefined ? {} : { copyLimit: limit }),
  };
}

/**
 * Collapses printings (oldest first) into one card per name. Names shared by different kinds of
 * card keep the bare name for the first kind and get a " (kind)" suffix for the others.
 */
export function collapseCards(printings: readonly Printing[]): Card[] {
  const byName = new Map<string, Map<Kind, Printing[]>>();
  for (const p of printings) {
    if (!CATEGORIES.some((c) => c === p.card.supertype)) continue;
    const kinds = byName.get(p.card.name) ?? new Map<Kind, Printing[]>();
    const kind = kindOf(p.card);
    kinds.set(kind, [...(kinds.get(kind) ?? []), p]);
    byName.set(p.card.name, kinds);
  }
  const cards: Card[] = [];
  for (const [name, kinds] of byName) {
    const ordered = KINDS.filter((k) => kinds.has(k));
    ordered.forEach((kind, i) => {
      const group = kinds.get(kind) ?? [];
      cards.push(toCard(i === 0 ? name : `${name} (${kind})`, kind, group));
    });
  }
  return cards;
}

/** Orders printings by set release date (the date format sorts as text), keeping file order within a set. */
export const byRelease = (a: ApiSet, b: ApiSet): number =>
  a.releaseDate.localeCompare(b.releaseDate);

/** A cheap version string: the data revision, the number of sets and the newest update. */
export const versionOf = (sets: readonly ApiSet[]): string =>
  `${DATA_REVISION}:${sets.length}:${sets.reduce((latest, s) => (s.updatedAt > latest ? s.updatedAt : latest), '')}`;

type Fetch = (url: string) => Promise<Response>;

async function getJson(fetchFn: Fetch, path: string): Promise<unknown> {
  const res = await fetchFn(`${BASE}${path}`);
  if (!res.ok) throw new Error(`pokemon-tcg-data responded ${res.status} for ${path}`);
  return res.json();
}

async function getSets(fetchFn: Fetch): Promise<ApiSet[]> {
  const json = await getJson(fetchFn, '/sets/en.json');
  if (!Array.isArray(json) || !json.every(isApiSet)) {
    throw new Error('Unexpected pokemon-tcg-data sets response');
  }
  return json;
}

export async function checkPokemonVersion(): Promise<string> {
  return versionOf(await getSets(fetch));
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function syncPokemonWith(
  fetchFn: Fetch,
  delayMs: number,
  concurrency: number,
): Promise<{ cards: Card[]; version?: string }> {
  const sets = await getSets(fetchFn);
  // Oldest first (stable for equal dates), so the newest printing of a card comes last.
  const ordered = [...sets].sort(byRelease);
  const perSet: ApiCard[][] = new Array<ApiCard[]>(ordered.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < ordered.length; i = next++) {
      await sleep(delayMs);
      const json = await getJson(fetchFn, `/cards/en/${ordered[i].id}.json`);
      if (!Array.isArray(json) || !json.every(isApiCard)) {
        throw new Error(`Unexpected pokemon-tcg-data cards response for set ${ordered[i].id}`);
      }
      perSet[i] = json;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  const printings = ordered.flatMap((set, i) => perSet[i].map((card) => ({ card, set })));
  const cards = collapseCards(printings);
  if (cards.length === 0) throw new Error('pokemon-tcg-data returned no cards');
  return { cards, version: versionOf(sets) };
}

export const syncPokemon = () => syncPokemonWith(fetch, REQUEST_DELAY_MS, CONCURRENCY);
