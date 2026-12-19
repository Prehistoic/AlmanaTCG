import type { Card } from '../types';

const API = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const EXTRA_FRAMES = new Set(['fusion', 'synchro', 'xyz', 'link']);
const LIMITS: Record<string, number> = { Forbidden: 0, Limited: 1, 'Semi-Limited': 2 };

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
  banlist_info?: { ban_tcg?: string };
  card_images?: { id: number; image_url_small: string }[];
}

export function toCard(c: ApiCard): Card | null {
  if (c.frameType === 'skill' || c.frameType === 'token') return null;
  const base = c.frameType.split('_')[0];
  const category = c.frameType === 'spell' ? 'Spell' : c.frameType === 'trap' ? 'Trap' : 'Monster';
  const images = c.card_images ?? [];
  const ban = c.banlist_info?.ban_tcg ?? 'Unlimited';
  const levelValue = c.level ?? c.linkval;
  const attrs: Record<string, string> = { category, race: c.race ?? '', ban };
  if (c.attribute) attrs.attribute = c.attribute;
  if (levelValue !== undefined) attrs.level = String(levelValue);
  return {
    id: c.name,
    name: c.name,
    category,
    typeLine: c.humanReadableCardType ?? c.type,
    text: c.desc,
    imageUrl: images[0]?.image_url_small ?? `https://images.ygoprodeck.com/images/cards_small/${c.id}.jpg`,
    attrs,
    passcodes: images.length ? images.map((i) => i.id) : [c.id],
    limit: LIMITS[ban] ?? 3,
    section: EXTRA_FRAMES.has(base) ? 'extra' : 'main',
  };
}

export async function syncYugioh(): Promise<Card[]> {
  const res = await fetch(API);
  if (!res.ok) throw new Error(`YGOPRODeck responded ${res.status}`);
  const json = (await res.json()) as { data?: ApiCard[] };
  if (!Array.isArray(json.data)) throw new Error('Unexpected YGOPRODeck response');
  const cards: Card[] = [];
  for (const c of json.data) {
    const card = toCard(c);
    if (card) cards.push(card);
  }
  return cards;
}
