export interface Card {
  /** Stable identity within a game (the card name). */
  id: string;
  name: string;
  /** Short category used for filtering/display, e.g. Monster / Spell / Trap. */
  category: string;
  /** Human readable type line. */
  typeLine: string;
  text: string;
  imageUrl: string;
  /** Filterable string attributes (keys match FilterDef.key). */
  attrs: Record<string, string>;
  /** Alternative numeric ids used by import/export formats (YGO passcodes). */
  passcodes: number[];
  /** Finer classification within the category (e.g. Fusion, Quick-Play). */
  subtypes: string[];
  /** Deck section this card goes to by default. */
  section: string;
}

export interface RarityDef {
  code: string;
  name: string;
  color: string;
}

export interface SectionDef {
  id: string;
  label: string;
  min: number;
  max: number;
  /** Show the cards on one row, overlapping them when they do not fit. */
  singleRow?: boolean;
}

export interface FilterDef {
  key: string;
  label: string;
  /** 'select' (default) lists the values found in the card database; 'text' is typed freely. */
  kind?: 'select' | 'text';
}

/** Deck contents: section id -> card id -> quantity. */
export type DeckSections = Record<string, Record<string, number>>;

export interface CardIndex {
  byId: Map<string, Card>;
  byName: Map<string, Card>;
  byPasscode: Map<number, Card>;
}

export interface ImportResult {
  sections: DeckSections;
  /** Human readable descriptions of entries that could not be matched. */
  unknown: string[];
}

export interface DeckFormat {
  id: string;
  label: string;
  extension: string;
  import(text: string, index: CardIndex): ImportResult;
  export(sections: DeckSections, index: CardIndex): string;
}

export interface GameModule {
  id: string;
  name: string;
  /** Artwork shown on the home tile (served from /public). */
  image: string;
  available: boolean;
  sections: SectionDef[];
  /** Max copies of one card in a deck. */
  copyLimit: number;
  /** Recomputes derived fields on cards cached by an older version. */
  enrich?: (card: Card) => Card;
  /** Ordered from lowest to highest. */
  rarities: RarityDef[];
  /** How the rarity pickers are laid out, row by row (codes from `rarities`). */
  rarityRows?: string[][];
  /** Old rarity code -> current one, applied to saved data. */
  legacyRarities?: Record<string, string>;
  defaultTarget: string;
  filters: FilterDef[];
  formats: DeckFormat[];
  /** Downloads the full card list. Absent for games not implemented yet. */
  syncCards?: () => Promise<{ cards: Card[]; version?: string }>;
  /** Cheap call returning the current remote database version, to detect updates. */
  checkVersion?: () => Promise<string>;
}

export function buildIndex(cards: readonly Card[]): CardIndex {
  const byId = new Map<string, Card>();
  const byName = new Map<string, Card>();
  const byPasscode = new Map<number, Card>();
  for (const card of cards) {
    byId.set(card.id, card);
    byName.set(card.name.toLowerCase(), card);
    for (const code of card.passcodes) byPasscode.set(code, card);
  }
  return { byId, byName, byPasscode };
}
