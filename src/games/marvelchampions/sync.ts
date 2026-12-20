/**
 * Card data for Marvel Champions: The Card Game comes from the MarvelCDB public API
 * (https://marvelcdb.com/api/doc):
 *
 * - `GET /api/public/cards/` returns every card (about 3 MB, one request per sync).
 * - `GET /api/public/packs/` is a small list used as the cheap "database version".
 *
 * Terms and etiquette, as far as they are published (checked December 2026): the API is public and
 * answers with `access-control-allow-origin: *` and `cache-control: max-age=600`; no rate limit,
 * licence or hot-linking policy is documented. The "About" page says the information and artwork
 * are copyrighted by Fantasy Flight Games and that the site is not affiliated with them. We
 * therefore make one bulk request per manual or version-triggered sync (never per card), send no
 * credentials, load card images from marvelcdb.com at the path the API itself gives
 * (`imagesrc`) instead of copying them, and credit MarvelCDB as the source.
 *
 * The payload is untrusted: every field is checked before use, malformed entries are skipped and
 * nothing is evaluated. Text is stripped of markup because the app renders it as plain text.
 *
 * Which cards are kept: the player cards one builds a deck with (hero identity, ally, event,
 * resource, support, upgrade, player side scheme) from the core, hero and aspect sets. Encounter
 * cards, modular/leader/villain sets, special hero sets and campaign cards are left out, and the
 * alter-ego side of an identity is folded into the hero card (its code stays resolvable).
 *
 * Card identity: `id` is the MarvelCDB `code` of the original printing. Reprints (cards whose
 * `duplicate_of_code` is set, e.g. the Gamma/Wave 2 reissues) are merged into the original, and
 * their codes are kept in `externalIds.marvelcdb`, so decks and imports by any code resolve to the
 * same card. Different cards that merely share a name (an ally named like a hero, the four
 * "Wakanda Forever!" variants) stay separate and get a distinct display name.
 */
import type { Card } from '../types';

const ORIGIN = 'https://marvelcdb.com';
const CARDS_API = `${ORIGIN}/api/public/cards/`;
const PACKS_API = `${ORIGIN}/api/public/packs/`;
export const SCHEME = 'marvelcdb';

const CATEGORIES: Record<string, string> = {
  hero: 'Hero',
  ally: 'Ally',
  event: 'Event',
  resource: 'Resource',
  support: 'Support',
  upgrade: 'Upgrade',
  player_side_scheme: 'Side Scheme',
};
/** Card sets that hold encounter or special cards rather than deck-building material. */
const EXCLUDED_SET_TYPES = new Set(['modular', 'leader', 'villain', 'hero_special']);
const EXCLUDED_FACTIONS = new Set(['campaign']);

/** The fields of a MarvelCDB card that we read. */
interface ApiCard {
  code: string;
  name: string;
  type_code: string;
  faction_code: string;
  subname?: string;
  pack_name?: string;
  card_set_code?: string;
  card_set_type_name_code?: string;
  duplicate_of_code?: string;
  linked_to_code?: string;
  text?: string;
  real_text?: string;
  cost?: number;
  deck_limit?: number;
  quantity?: number;
  traits?: string;
  imagesrc?: string;
  deck_options?: unknown[];
  deck_requirements?: unknown[];
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const int = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : undefined;
const list = (v: unknown): unknown[] | undefined => (Array.isArray(v) ? v : undefined);

/** Narrows an untrusted JSON value to the card fields we use, or null when it is unusable. */
export function parseApiCard(raw: unknown): ApiCard | null {
  if (!isRecord(raw)) return null;
  const code = str(raw.code);
  const name = str(raw.name);
  const type = str(raw.type_code);
  const faction = str(raw.faction_code);
  if (!code || !name || !type || !faction) return null;
  return {
    code,
    name,
    type_code: type,
    faction_code: faction,
    subname: str(raw.subname),
    pack_name: str(raw.pack_name),
    card_set_code: str(raw.card_set_code),
    card_set_type_name_code: str(raw.card_set_type_name_code),
    duplicate_of_code: str(raw.duplicate_of_code),
    linked_to_code: str(raw.linked_to_code),
    text: str(raw.real_text) ?? str(raw.text),
    cost: int(raw.cost),
    deck_limit: int(raw.deck_limit),
    quantity: int(raw.quantity),
    traits: str(raw.traits),
    imagesrc: str(raw.imagesrc),
    deck_options: list(raw.deck_options),
    deck_requirements: list(raw.deck_requirements),
  };
}

/** Markup and entities removed from card text. */
export function plainText(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

/** "Avenger. Gamma." -> [Avenger, Gamma]. */
export function parseTraits(traits: string | undefined): string[] {
  return (traits ?? '')
    .split('.')
    .map((t) => t.trim())
    .filter(Boolean);
}

const capitalise = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Only paths under the card image bundle are trusted; anything else falls back to the code. */
function imageUrl(code: string, imagesrc: string | undefined): string {
  const path =
    imagesrc && /^\/bundles\/cards\/[\w.-]+$/.test(imagesrc)
      ? imagesrc
      : `/bundles/cards/${code}.png`;
  return ORIGIN + path;
}

const isPlayerCard = (c: ApiCard): boolean =>
  c.type_code in CATEGORIES &&
  !EXCLUDED_FACTIONS.has(c.faction_code) &&
  !EXCLUDED_SET_TYPES.has(c.card_set_type_name_code ?? '');

/** A card of the hero's own signature set (not the identity), which every deck of that hero holds. */
const isSignature = (c: ApiCard): boolean =>
  c.card_set_type_name_code === 'hero' && c.faction_code === 'hero' && c.type_code !== 'hero';

function toCard(c: ApiCard, codes: string[]): Card {
  const aspect = capitalise(c.faction_code);
  const attrs: Record<string, string> = { category: CATEGORIES[c.type_code], aspect };
  if (c.cost !== undefined) attrs.cost = String(c.cost);
  if (c.pack_name) attrs.pack = c.pack_name;
  if (c.card_set_code) attrs.set = c.card_set_code;
  if (isSignature(c)) attrs.signature = String(c.quantity ?? 1);
  if (c.type_code === 'hero') {
    // Heroes that may take several aspects, or extra cards beyond their aspect, are not checked.
    const aspects = c.deck_requirements
      ?.map((r) => (isRecord(r) ? int(r.aspects) : undefined))
      .find((n) => n !== undefined);
    if (aspects !== undefined) attrs.aspects = String(aspects);
    if (c.deck_options?.length) attrs.options = 'yes';
  }
  const traits = parseTraits(c.traits);
  return {
    id: c.code,
    name: c.name,
    category: CATEGORIES[c.type_code],
    typeLine: [CATEGORIES[c.type_code], aspect, ...(c.subname ? [c.subname] : [])].join(' · '),
    text: plainText(c.text ?? ''),
    imageUrl: imageUrl(c.code, c.imagesrc),
    attrs,
    externalIds: { [SCHEME]: codes },
    subtypes: traits,
    section: c.type_code === 'hero' ? 'hero' : 'main',
    ...(c.deck_limit !== undefined && c.deck_limit > 0 ? { copyLimit: c.deck_limit } : {}),
  };
}

/**
 * Makes card names unique, as the text list resolves cards by name: a card that shares its name
 * gets its type ("Hero"), then its subname, then its code appended in brackets.
 */
function disambiguate(cards: Card[], subnames: Map<string, string>): void {
  const groups = new Map<string, Card[]>();
  for (const card of cards) {
    const key = card.name.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), card]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const heroes = group.filter((c) => c.category === 'Hero').length;
    const subCount = new Map<string, number>();
    for (const c of group) {
      const sub = subnames.get(c.id);
      if (sub) subCount.set(sub, (subCount.get(sub) ?? 0) + 1);
    }
    for (const c of group) {
      const sub = subnames.get(c.id);
      if (c.category === 'Hero' && heroes === 1) c.name += ' (Hero)';
      else if (sub && subCount.get(sub) === 1) c.name += ` (${sub})`;
      else c.name += ` (${c.id})`;
    }
  }
}

/** Builds the cards from a MarvelCDB card list; throws when it is not a list of cards. */
export function parseCards(json: unknown): Card[] {
  if (!Array.isArray(json)) throw new Error('Unexpected MarvelCDB response');
  const all = json.flatMap((raw) => {
    const c = parseApiCard(raw);
    return c ? [c] : [];
  });
  if (all.length === 0) throw new Error('MarvelCDB returned no cards');
  const byCode = new Map(all.map((c) => [c.code, c]));
  const originals = all.filter(
    (c) => isPlayerCard(c) && !(c.duplicate_of_code && byCode.has(c.duplicate_of_code)),
  );
  const codes = new Map(originals.map((c) => [c.code, [c.code]]));
  // Reprints stay resolvable by their own code, and so does the alter-ego side of a hero.
  for (const c of all) {
    const owner = codes.get(c.duplicate_of_code ?? '');
    if (owner && !owner.includes(c.code)) owner.push(c.code);
  }
  for (const c of originals) {
    if (c.type_code === 'hero' && c.linked_to_code) codes.get(c.code)?.push(c.linked_to_code);
  }
  const cards = originals.map((c) => toCard(c, codes.get(c.code) ?? [c.code]));
  disambiguate(cards, new Map(originals.flatMap((c) => (c.subname ? [[c.code, c.subname]] : []))));
  return cards;
}

/** Packs and their known card counts: changes whenever a pack or a card is added. */
export function versionFromPacks(json: unknown): string {
  if (!Array.isArray(json) || json.length === 0) throw new Error('Unexpected MarvelCDB packs');
  let known = 0;
  for (const pack of json) {
    if (!isRecord(pack)) throw new Error('Unexpected MarvelCDB pack');
    known += int(pack.known) ?? 0;
  }
  return `${json.length}.${known}`;
}

async function getJson(url: string, what: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`MarvelCDB ${what} responded ${res.status}`);
  return res.json();
}

export async function checkMarvelChampionsVersion(): Promise<string> {
  return versionFromPacks(await getJson(PACKS_API, 'packs'));
}

export async function syncMarvelChampions(): Promise<{ cards: Card[]; version?: string }> {
  // As for Yu-Gi-Oh!, the version goes out first: if the data changes mid-download the next check
  // simply syncs again.
  const versionRequest = checkMarvelChampionsVersion().catch(() => undefined);
  const cards = parseCards(await getJson(CARDS_API, 'cards'));
  return { cards, version: await versionRequest };
}
