export type CardId = string;
export type RarityCode = string;
export type GroupId = string;

/** A deck reduced to what the calculator needs: copies per card (all sections summed). */
export interface DeckNeed {
  id: string;
  groupId: GroupId | null;
  cards: Readonly<Record<CardId, number>>;
}

export type BuildMode =
  | { kind: 'all' }
  | { kind: 'any'; n: number }
  | { kind: 'perGroup'; n: number };
