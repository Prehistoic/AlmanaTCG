export type CardId = string;
export type RarityCode = string;
export type GroupId = string;

/** A deck reduced to what the calculator needs: copies per card (all sections summed). */
export interface DeckNeed {
  id: string;
  groupId: GroupId | null;
  cards: Readonly<Record<CardId, number>>;
}

/** Key of the decks that belong to no group in per-group counts. */
export const UNGROUPED = '__none';

export type BuildMode =
  | { kind: 'all' }
  | { kind: 'any'; n: number }
  /** `n` decks per group, unless `counts` (by group id, `UNGROUPED` for no group) overrides it; 0 skips a group. */
  | { kind: 'perGroup'; n: number; counts?: Readonly<Record<string, number>> };
