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
 * Cards: every printing is its own card, so a card name appears once per set it was printed in.
 * `id` is the dataset's printing id ("sv1-189"), `name` the plain card name and `variant` the
 * code Pokémon TCG Live shows for it ("SVI 189"). A deck is limited per card *name* across all
 * printings, which is what `limitKey` expresses: the lower-cased name, with a " (kind)" suffix
 * when different kinds of card share a name (a Pokémon and a Trainer "Erika's Jigglypuff", a
 * basic and a special "Darkness Energy"), the less common kinds getting the suffix. Every
 * printing is reachable by its set code and number (`externalIds.ptcgl`), which is how Pokémon
 * TCG Live deck lists name cards; a list that gives only a name gets the representative printing
 * of that name (see `preference`: the newest regular printing in a Standard-legal set, whose text
 * and picture are the most current; secret-rare art is not preferred).
 *
 * Pictures: every card has a PNG (`images.small`, the large one is kept as a fallback). PNG shows
 * in every webview, including WebKitGTK on Linux (no AVIF involved).
 */
import type { Card } from '../types';
import { isRecord, isString, isNumber, isStringArray, isOptional, sleep } from '../guards';

const BASE = 'https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master';
/** Requests running at the same time during a full sync. */
const CONCURRENCY = 4;
/** Pause before each request of a worker. */
const REQUEST_DELAY_MS = 50;
/** Bump when the cards are built differently, so cached cards are downloaded again. */
const DATA_REVISION = 'r2';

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
 * How well a printing represents its card name, lower is better: the regular printings (not the
 * secret-rare full arts and special illustrations numbered past the set's printed total) in a
 * Standard-legal set first.
 */
function preference({ card, set }: Printing): number {
  const number = /^\d+$/.test(card.number) ? Number(card.number) : Infinity;
  const regular = set.printedTotal == null || number <= set.printedTotal;
  return (regular ? 0 : 2) + (card.legalities?.standard === 'Legal' ? 0 : 1);
}

/** The preference of a printing, as stored on its card (`attrs.pref`); a card without one ranks best. */
export const preferenceOf = (card: Card): number => Number(card.attrs.pref ?? 0);

/** How a card name is compared: case and surrounding spaces do not matter. */
export const nameKey = (name: string): string => name.trim().toLowerCase();

/** The " (kind)" a limit key may end with, naming a less common kind of card of that name. */
const KIND_SUFFIX = /^(.*) \((.+)\)$/;

/** The kind written after a name in a list, or '' for the first kind of the name. */
export function kindSuffix(card: Card): string {
  if (!card.limitKey) return '';
  const kind = KINDS.find((k) => k.toLowerCase() === KIND_SUFFIX.exec(card.limitKey ?? '')?.[2]);
  return kind ? ` (${kind})` : '';
}

/** A card with the kind that tells it apart from the cards sharing its name. */
interface Entry {
  card: Card;
  kind: Kind;
}

/** The card of one printing; the limit key is added once all kinds of its name are known. */
function toEntry(p: Printing): Entry | undefined {
  const { card: c, set } = p;
  if (!CATEGORIES.some((s) => s === c.supertype)) return undefined;
  const kind = kindOf(c);
  const subtypes = c.subtypes ?? [];
  const keys = printingKeys(p);
  const attrs: Record<string, string> = { category: c.supertype, pref: String(preference(p)) };
  const type = c.types?.[0];
  if (type) attrs.type = type;
  const small = c.images?.small ?? '';
  const large = c.images?.large ?? '';
  const limit = copyLimitOf(c, kind);
  return {
    kind,
    card: {
      id: c.id,
      name: c.name,
      variant: `${set.ptcgoCode || set.id.toUpperCase()} ${c.number}`,
      category: c.supertype,
      typeLine: [subtypes.join(' '), c.supertype, ...(c.types ?? []), c.hp ? `${c.hp} HP` : '']
        .filter(Boolean)
        .join(' · '),
      text: textOf(c),
      imageUrl: small || large,
      ...(small && large ? { imageFallbacks: [large] } : {}),
      attrs,
      ...(keys.length ? { externalIds: { [PTCGL_SCHEME]: keys } } : {}),
      subtypes,
      section: 'main',
      ...(limit === undefined ? {} : { copyLimit: limit }),
    },
  };
}

/**
 * Gives each card its limit key: the name, with a " (kind)" suffix for all but the first kind of
 * card that has that name.
 */
function withLimitKeys(entries: readonly Entry[]): Card[] {
  const kindsOf = new Map<string, Set<Kind>>();
  for (const { card, kind } of entries) {
    const kinds = kindsOf.get(nameKey(card.name)) ?? new Set<Kind>();
    kinds.add(kind);
    kindsOf.set(nameKey(card.name), kinds);
  }
  return entries.map(({ card, kind }) => {
    const first = KINDS.find((k) => kindsOf.get(nameKey(card.name))?.has(k));
    const key = nameKey(card.name);
    return { ...card, limitKey: kind === first ? key : `${key} (${kind.toLowerCase()})` };
  });
}

/** One card per printing (oldest first), skipping other kinds of card than Pokémon, Trainer and Energy. */
export function printingCards(printings: readonly Printing[]): Card[] {
  return withLimitKeys(printings.flatMap((p) => toEntry(p) ?? []));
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

export async function syncPokemonWith(
  fetchFn: Fetch,
  delayMs: number,
  concurrency: number,
): Promise<{ cards: Card[]; version?: string }> {
  const sets = await getSets(fetchFn);
  // Oldest first (stable for equal dates), so the newest printing of a card comes last.
  const ordered = [...sets].sort(byRelease);
  // Each set becomes cards right away, so the downloaded JSON can be freed before the next set.
  const perSet: Entry[][] = new Array<Entry[]>(ordered.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < ordered.length; i = next++) {
      await sleep(delayMs);
      const json = await getJson(fetchFn, `/cards/en/${ordered[i].id}.json`);
      if (!Array.isArray(json) || !json.every(isApiCard)) {
        throw new Error(`Unexpected pokemon-tcg-data cards response for set ${ordered[i].id}`);
      }
      perSet[i] = json.flatMap((card) => toEntry({ card, set: ordered[i] }) ?? []);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  const cards = withLimitKeys(perSet.flat());
  if (cards.length === 0) throw new Error('pokemon-tcg-data returned no cards');
  return { cards, version: versionOf(sets) };
}

export const syncPokemon = () => syncPokemonWith(fetch, REQUEST_DELAY_MS, CONCURRENCY);
