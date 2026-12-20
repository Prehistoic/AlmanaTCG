/*
 * Card data source: Scryfall (https://scryfall.com), https://api.scryfall.com and the bulk files on
 * https://data.scryfall.io.
 *
 * Terms (https://scryfall.com/docs/api, checked 2026-12): free to use without a key. Requests must
 * send an `Accept` header (and a descriptive `User-Agent`, which webviews do not let a page set:
 * the app's own is sent instead) and wait 50-100 ms between requests to api.scryfall.com (about
 * 10 per second at most; excess requests get HTTP 429 and repeated abuse a ban). Scryfall data may
 * be used freely for this kind of tool, but it may not be paywalled or repackaged, and the card
 * images may not be cropped or altered. Magic: The Gathering is a trademark of Wizards of the
 * Coast; this app is unofficial and not endorsed by Wizards or Scryfall.
 *
 * Strategy: `GET /bulk-data` (cheap, used as the version) lists the daily bulk files. The
 * "oracle_cards" file has exactly one entry per card name (one printing each), as a gzipped
 * JSON-lines file of about 25 MB (210 MB unpacked). It is streamed through a decompressor and
 * parsed line by line, keeping only the few fields the app needs, so memory use stays small. A
 * webview without DecompressionStream falls back to paging through `/cards/search` (about 200
 * requests, 100 ms apart).
 *
 * Cards: tokens, emblems, art cards, Vanguard, Planechase and Archenemy cards, and the "host" and
 * "augment" cards of the Unstable joke sets cannot be put in a deck and are skipped. Paper,
 * Magic Online and Arena-only (Alchemy) cards are all kept. Multi-faced cards are named
 * "Front // Back", as on Scryfall and in Arena exports; their front name is an external id so
 * that lists naming only the front face still match.
 *
 * Pictures: every card has a "normal" JPEG (a multi-faced card, the front face), so the cards
 * show on WebKitGTK as well; the "small" JPEG is the fallback. The cards.scryfall.io CDN has no
 * rate limit documented for images.
 */
import type { Card } from '../types';
import { categoryOf, colorLabel, copyLimitOf, subtypesOf } from './rules';

const API = 'https://api.scryfall.com';
/** Pause between requests to api.scryfall.com, as the API documentation asks. */
const REQUEST_DELAY_MS = 100;
const HEADERS = { Accept: 'application/json;q=0.9,*/*;q=0.8' };
/** Name of the external id scheme holding the lower-cased front-face name of a multi-faced card. */
export const FACE_SCHEME = 'face';
/** Layouts of things that are not cards a deck can contain. */
const SKIPPED_LAYOUTS = new Set([
  'art_series',
  'token',
  'double_faced_token',
  'emblem',
  'vanguard',
  'scheme',
  'planar',
  'host',
  'augment',
]);
/** Bump when the cards are built differently, so cached cards are downloaded again. */
const DATA_REVISION = 'r1';

interface ApiImages {
  small?: string;
  normal?: string;
}

interface ApiFace {
  oracle_text?: string;
  colors?: string[];
  image_uris?: ApiImages;
}

export interface ApiCard {
  name: string;
  layout: string;
  type_line: string;
  cmc?: number;
  oracle_text?: string;
  colors?: string[];
  image_uris?: ApiImages;
  card_faces?: ApiFace[];
}

interface ApiBulkFile {
  type: string;
  updated_at: string;
  jsonl_download_uri?: string;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number';
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');
const isOptional = <T>(v: unknown, check: (x: unknown) => x is T): v is T | undefined =>
  v === undefined || check(v);
const isImages = (v: unknown): v is ApiImages =>
  isRecord(v) && isOptional(v.small, isString) && isOptional(v.normal, isString);
const isFace = (v: unknown): v is ApiFace =>
  isRecord(v) &&
  isOptional(v.oracle_text, isString) &&
  isOptional(v.colors, isStringArray) &&
  isOptional(v.image_uris, isImages);
const isFaces = (v: unknown): v is ApiFace[] => Array.isArray(v) && v.every(isFace);

export function isApiCard(v: unknown): v is ApiCard {
  return (
    isRecord(v) &&
    isString(v.name) &&
    v.name !== '' &&
    isString(v.layout) &&
    isString(v.type_line) &&
    isOptional(v.cmc, isNumber) &&
    isOptional(v.oracle_text, isString) &&
    isOptional(v.colors, isStringArray) &&
    isOptional(v.image_uris, isImages) &&
    isOptional(v.card_faces, isFaces)
  );
}

function isBulkFile(v: unknown): v is ApiBulkFile {
  return (
    isRecord(v) &&
    isString(v.type) &&
    isString(v.updated_at) &&
    isOptional(v.jsonl_download_uri, isString)
  );
}

/** Converts a Scryfall card, or returns null for the things a deck cannot contain. */
export function toCard(c: ApiCard): Card | null {
  if (SKIPPED_LAYOUTS.has(c.layout) || c.type_line === 'Card') return null;
  const faces = c.card_faces ?? [];
  const category = categoryOf(c.type_line);
  const text = c.oracle_text ?? faces.map((f) => f.oracle_text ?? '').join('\n//\n');
  const images = c.image_uris ?? faces[0]?.image_uris;
  const small = images?.small ?? '';
  const normal = images?.normal ?? small;
  const front = c.name.split(' // ')[0];
  const copyLimit = copyLimitOf(c.type_line, text);
  return {
    id: c.name,
    name: c.name,
    category,
    typeLine: c.type_line,
    text,
    imageUrl: normal,
    ...(small && small !== normal ? { imageFallbacks: [small] } : {}),
    attrs: {
      category,
      color: colorLabel(c.colors ?? faces[0]?.colors ?? []),
      cost: String(Math.floor(c.cmc ?? 0)),
    },
    ...(front !== c.name ? { externalIds: { [FACE_SCHEME]: [front.toLowerCase()] } } : {}),
    subtypes: subtypesOf(c.type_line),
    section: 'main',
    ...(copyLimit !== undefined ? { copyLimit } : {}),
  };
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

async function getJson(fetchFn: Fetch, url: string): Promise<unknown> {
  const res = await fetchFn(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Scryfall responded ${res.status} for ${url}`);
  return res.json();
}

async function getOracleFile(fetchFn: Fetch): Promise<ApiBulkFile> {
  const json = await getJson(fetchFn, `${API}/bulk-data`);
  if (!isRecord(json) || !Array.isArray(json.data) || !json.data.every(isBulkFile)) {
    throw new Error('Unexpected Scryfall bulk-data response');
  }
  const file = json.data.find((f) => f.type === 'oracle_cards');
  if (!file) throw new Error('Scryfall lists no oracle_cards bulk file');
  return file;
}

export const versionOf = (file: ApiBulkFile): string => `${DATA_REVISION}:${file.updated_at}`;

export async function checkMtgVersion(): Promise<string> {
  return versionOf(await getOracleFile(fetch));
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Adds the card to the map unless there is one of that name already or it is not deckable. */
function collect(cards: Map<string, Card>, value: unknown, where: string) {
  if (!isApiCard(value)) throw new Error(`Unexpected Scryfall card in ${where}`);
  const card = toCard(value);
  if (card && !cards.has(card.id)) cards.set(card.id, card);
}

/** Streams a gzipped JSON-lines body, handing each line to `onLine` without holding the file. */
async function readGzipLines(
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
  onLine: (line: string) => void,
) {
  const reader = body
    .pipeThrough(new DecompressionStream('gzip'))
    .pipeThrough(new TextDecoderStream())
    .getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (rest + value).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) if (line.trim()) onLine(line);
  }
  if (rest.trim()) onLine(rest);
}

function parseLine(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch (e) {
    throw new Error('Unreadable line in the Scryfall bulk file', { cause: e });
  }
}

async function syncFromBulk(fetchFn: Fetch, url: string): Promise<Card[]> {
  const res = await fetchFn(url, { headers: { Accept: HEADERS.Accept } });
  if (!res.ok || !res.body) throw new Error(`Scryfall responded ${res.status} for the bulk file`);
  const cards = new Map<string, Card>();
  await readGzipLines(res.body, (line) => collect(cards, parseLine(line), 'the bulk file'));
  return [...cards.values()];
}

/** The slower route: one card per name through the search API, 175 cards a page. */
async function syncFromSearch(fetchFn: Fetch, delayMs: number): Promise<Card[]> {
  const query = encodeURIComponent('game:paper or game:mtgo or game:arena');
  let url: string | undefined = `${API}/cards/search?q=${query}&unique=cards&order=name`;
  const cards = new Map<string, Card>();
  while (url) {
    const json = await getJson(fetchFn, url);
    if (!isRecord(json) || !Array.isArray(json.data)) {
      throw new Error('Unexpected Scryfall search response');
    }
    for (const value of json.data) collect(cards, value, 'a search page');
    url = json.has_more === true && isString(json.next_page) ? json.next_page : undefined;
    if (url) await sleep(delayMs);
  }
  return [...cards.values()];
}

export async function syncMtgWith(
  fetchFn: Fetch,
  delayMs: number,
): Promise<{ cards: Card[]; version?: string }> {
  const file = await getOracleFile(fetchFn);
  const canStream =
    typeof DecompressionStream !== 'undefined' && typeof TextDecoderStream !== 'undefined';
  await sleep(delayMs);
  const cards =
    canStream && file.jsonl_download_uri
      ? await syncFromBulk(fetchFn, file.jsonl_download_uri)
      : await syncFromSearch(fetchFn, delayMs);
  if (cards.length === 0) throw new Error('Scryfall returned no cards');
  return { cards, version: versionOf(file) };
}

export const syncMtg = () => syncMtgWith(fetch, REQUEST_DELAY_MS);
