import type { Card } from '../types';

const API = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const VERSION_API = 'https://db.ygoprodeck.com/api/v7/checkDBVer.php';
const EXTRA_FRAMES = new Set(['fusion', 'synchro', 'xyz', 'link']);

interface ApiCard {
  id: number;
  name: string;
  type: string;
  humanReadableCardType?: string;
  frameType: string;
  desc: string;
  race?: string;
  attribute?: string;
  level?: number;
  linkval?: number;
  card_images?: { id: number; image_url_small: string }[];
}

/** "Pendulum Tuner Effect Monster" -> [Pendulum, Tuner, Effect]; "Quick-Play Spell" -> [Quick-Play]. */
export function subtypesFromTypeLine(typeLine: string): string[] {
  return typeLine
    .replace(/\s+(Monster|Spell|Trap)(\s+Card)?$/i, '')
    .split(/\s+/)
    .filter((w) => w && !/^(Monster|Spell|Trap|Card)$/i.test(w));
}

export function toCard(c: ApiCard): Card | null {
  if (c.frameType === 'skill' || c.frameType === 'token') return null;
  const base = c.frameType.split('_')[0];
  const category = c.frameType === 'spell' ? 'Spell' : c.frameType === 'trap' ? 'Trap' : 'Monster';
  const images = c.card_images ?? [];
  const levelValue = c.level ?? c.linkval;
  const attrs: Record<string, string> = { category, race: c.race ?? '' };
  if (c.attribute) attrs.attribute = c.attribute;
  if (levelValue !== undefined) attrs.level = String(levelValue);
  const typeLine = c.humanReadableCardType ?? c.type;
  return {
    id: c.name,
    name: c.name,
    category,
    typeLine,
    text: c.desc,
    imageUrl:
      images[0]?.image_url_small ?? `https://images.ygoprodeck.com/images/cards_small/${c.id}.jpg`,
    attrs,
    externalIds: { passcode: images.length ? images.map((i) => i.id) : [c.id] },
    subtypes: subtypesFromTypeLine(typeLine),
    section: EXTRA_FRAMES.has(base) ? 'extra' : 'main',
  };
}

export async function checkYugiohVersion(): Promise<string> {
  const res = await fetch(VERSION_API);
  if (!res.ok) throw new Error(`YGOPRODeck version check responded ${res.status}`);
  const json = (await res.json()) as { database_version?: string }[];
  const version = json[0]?.database_version;
  if (!version) throw new Error('Unexpected YGOPRODeck version response');
  return version;
}

export async function syncYugioh(): Promise<{ cards: Card[]; version?: string }> {
  // The version request goes out first, in parallel: if the database changes mid-download we
  // re-sync on the next check.
  const versionRequest = checkYugiohVersion().catch(() => undefined);
  const res = await fetch(API);
  if (!res.ok) throw new Error(`YGOPRODeck responded ${res.status}`);
  const json = (await res.json()) as { data?: ApiCard[] };
  if (!Array.isArray(json.data)) throw new Error('Unexpected YGOPRODeck response');
  const version = await versionRequest;
  const cards: Card[] = [];
  for (const c of json.data) {
    const card = toCard(c);
    if (card) cards.push(card);
  }
  return { cards, version };
}
