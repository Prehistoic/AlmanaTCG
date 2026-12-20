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
  /** Other pictures to try, in order, when `imageUrl` cannot be loaded. */
  imageFallbacks?: string[];
  /** Filterable string attributes (keys match FilterDef.key). */
  attrs: Record<string, string>;
  /** Alternative ids used by import/export formats, per scheme (e.g. Yu-Gi-Oh! `passcode`). */
  externalIds?: Record<string, (number | string)[]>;
  /** Finer classification within the category (e.g. Fusion, Quick-Play). */
  subtypes: string[];
  /** Deck section this card goes to by default. */
  section: string;
  /** Max copies of this card in a deck, overriding the game's `copyLimit`. */
  copyLimit?: number;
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
  /** The category filter: the others stay disabled until it is chosen, and subcategories follow it. */
  primary?: boolean;
  /** 'select' (default) lists the values found in the card database; 'text' is typed freely. */
  kind?: 'select' | 'text';
}

/** Deck contents: section id -> card id -> quantity. */
export type DeckSections = Record<string, Record<string, number>>;

export interface CardIndex {
  byId: Map<string, Card>;
  byName: Map<string, Card>;
  /** Cards by external id; build keys with `externalKey`. */
  byExternalId: Map<string, Card>;
}

export const externalKey = (scheme: string, id: number | string): string => `${scheme}:${id}`;

export interface ImportResult {
  sections: DeckSections;
  /** Human readable descriptions of entries that could not be matched. */
  unknown: string[];
}

export interface DeckFormat {
  id: string;
  label: string;
  extension: string;
  /** Exported by copying to the clipboard instead of saving a file. */
  clipboard?: boolean;
  /** True when pasted text looks like this format (formats without it are the fallback). */
  detect?(text: string): boolean;
  import(text: string, index: CardIndex): ImportResult;
  export(sections: DeckSections, index: CardIndex): string;
}

export interface GameModule {
  id: string;
  name: string;
  /** Artwork shown on the home tile (served from /public). */
  image: string;
  available: true;
  sections: SectionDef[];
  /** Section that shift-click adds to. */
  sideSection?: string;
  /** Max copies of one card in a deck. */
  copyLimit: number;
  /** Game-specific deck rules the generic checks cannot express; returns one message per broken rule. */
  validate?: (sections: DeckSections, index: CardIndex) => string[];
  /** Card categories in display order. */
  categoryOrder?: string[];
  /** Bump when `enrich` changes; cached cards with another version are enriched on load. */
  cardSchemaVersion?: number;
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
  /** A few lines of a deck list this game's import accepts; shown as the import box placeholder. */
  importExample?: string;
  /** Downloads the full card list. Absent for games not implemented yet. */
  syncCards?: () => Promise<{ cards: Card[]; version?: string }>;
  /** Cheap call returning the current remote database version, to detect updates. */
  checkVersion?: () => Promise<string>;
}

export function buildIndex(cards: readonly Card[]): CardIndex {
  const byId = new Map<string, Card>();
  const byName = new Map<string, Card>();
  const byExternalId = new Map<string, Card>();
  for (const card of cards) {
    byId.set(card.id, card);
    byName.set(card.name.toLowerCase(), card);
    for (const [scheme, ids] of Object.entries(card.externalIds ?? {})) {
      for (const id of ids) byExternalId.set(externalKey(scheme, id), card);
    }
  }
  return { byId, byName, byExternalId };
}

/** A game that is announced but not implemented yet. */
export interface ComingSoonGame {
  id: string;
  name: string;
  image: string;
  available: false;
}

export const rarityDef = (game: GameModule, code: string): RarityDef | undefined =>
  game.rarities.find((r) => r.code === code);

/** Whether rarity matters in this game: a game declares `rarities: []` when it does not. */
export const hasRarities = (game: GameModule): boolean => game.rarities.length > 0;

/** The one implicit rarity of a game without rarities: copies are only counted per card. */
export const NO_RARITY = '';

/** Rarity codes from lowest to highest; a game without rarities has the single code NO_RARITY. */
export const rarityOrder = (game: GameModule): string[] =>
  hasRarities(game) ? game.rarities.map((r) => r.code) : [NO_RARITY];
