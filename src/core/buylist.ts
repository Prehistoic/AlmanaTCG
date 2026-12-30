import { compareText } from './sort';
import { computeNeeds } from './needs';
import { computeCardStatus, computeSurplus } from './rarity';
import type { BuildMode, CardId, DeckNeed, RarityCode } from './types';

export interface BuyRow {
  cardId: CardId;
  need: number;
  owned: number;
  missing: number;
  target: RarityCode;
  belowTarget: number;
  belowTargetDetail: Record<RarityCode, number>;
  usedIn: string[];
}

export interface BuyListInput {
  decks: readonly (DeckNeed & { name: string })[];
  mode: BuildMode;
  owned: Readonly<Record<CardId, Record<RarityCode, number>>>;
  targets: Readonly<Record<CardId, RarityCode>>;
  rarityOrder: readonly RarityCode[];
  defaultTarget: RarityCode;
}

export function computeBuyList(input: BuyListInput): BuyRow[] {
  const needs = computeNeeds(input.decks, input.mode);
  const usedIn = new Map<CardId, string[]>();
  for (const deck of input.decks) {
    for (const [card, qty] of Object.entries(deck.cards)) {
      if (qty <= 0) continue;
      const names = usedIn.get(card);
      if (names) names.push(deck.name);
      else usedIn.set(card, [deck.name]);
    }
  }
  const rows: BuyRow[] = [];
  for (const [cardId, need] of needs) {
    const target = input.targets[cardId] ?? input.defaultTarget;
    const status = computeCardStatus(need, input.owned[cardId] ?? {}, target, input.rarityOrder);
    rows.push({
      cardId,
      need,
      owned: status.owned,
      missing: status.missing,
      target,
      belowTarget: status.belowTarget,
      belowTargetDetail: status.belowTargetDetail,
      usedIn: usedIn.get(cardId) ?? [],
    });
  }
  return rows.sort((a, b) => compareText(a.cardId, b.cardId));
}

export function summarize(rows: readonly BuyRow[]) {
  return {
    neededCopies: rows.reduce((n, r) => n + r.need, 0),
    missingCopies: rows.reduce((n, r) => n + r.missing, 0),
    missingCards: rows.filter((r) => r.missing > 0).length,
    upgradeCopies: rows.reduce((n, r) => n + r.belowTarget, 0),
    upgradeCards: rows.filter((r) => r.belowTarget > 0).length,
  };
}

export type BuyTab = 'missing' | 'upgrade' | 'complete' | 'surplus';

/** The rows a tab shows (the surplus tab has its own rows, see computeSurplusList): missing copies, copies below the target rarity, or neither. */
export function rowsOfTab(rows: readonly BuyRow[], tab: Exclude<BuyTab, 'surplus'>): BuyRow[] {
  return rows.filter((r) =>
    tab === 'missing'
      ? r.missing > 0
      : tab === 'upgrade'
        ? r.belowTarget > 0
        : r.missing === 0 && r.belowTarget === 0,
  );
}

export function buyListCsvName(tab: BuyTab): string {
  return `buy-list-${tab}.csv`;
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** CSV of the buy list; without rarities the target and below-target columns are left out. */
export function toCsv(rows: readonly BuyRow[], withRarity = true): string {
  const header = withRarity
    ? ['Card', 'Need', 'Owned', 'Missing', 'Target rarity', 'Below target', 'Used in']
    : ['Card', 'Need', 'Owned', 'Missing', 'Used in'];
  const lines = [header.map(csvCell).join(',')];
  for (const r of rows) {
    const cells = withRarity
      ? [r.cardId, r.need, r.owned, r.missing, r.target, r.belowTarget, r.usedIn.join('; ')]
      : [r.cardId, r.need, r.owned, r.missing, r.usedIn.join('; ')];
    lines.push(cells.map(csvCell).join(','));
  }
  return lines.join('\n') + '\n';
}

export interface SurplusRow {
  cardId: CardId;
  need: number;
  owned: number;
  surplus: number;
  /** The sellable copies per rarity. */
  byRarity: Record<RarityCode, number>;
}

/** The owned cards with copies beyond what the planned decks need (a card in no deck needs 0). */
export function computeSurplusList(input: BuyListInput): SurplusRow[] {
  const needs = computeNeeds(input.decks, input.mode);
  const rows: SurplusRow[] = [];
  for (const [cardId, byRarity] of Object.entries(input.owned)) {
    const need = needs.get(cardId) ?? 0;
    const sellable = computeSurplus(need, byRarity, input.rarityOrder);
    if (sellable.surplus <= 0) continue;
    const owned = Object.values(byRarity).reduce((n, qty) => n + qty, 0);
    rows.push({ cardId, need, owned, surplus: sellable.surplus, byRarity: sellable.byRarity });
  }
  return rows.sort((a, b) => compareText(a.cardId, b.cardId));
}

/** CSV of the surplus list; with rarities the sellable copies per rarity are listed, lowest first. */
export function surplusToCsv(
  rows: readonly SurplusRow[],
  rarityOrder: readonly RarityCode[],
  withRarity = true,
): string {
  const header = [
    'Card',
    'Need',
    'Owned',
    'Surplus',
    ...(withRarity ? ['Sellable by rarity'] : []),
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const r of rows) {
    const cells: (string | number)[] = [r.cardId, r.need, r.owned, r.surplus];
    if (withRarity) {
      cells.push(
        rarityOrder
          .filter((c) => r.byRarity[c])
          .map((c) => `${c}: ${r.byRarity[c]}`)
          .join('; '),
      );
    }
    lines.push(cells.map(csvCell).join(','));
  }
  return lines.join('\n') + '\n';
}
