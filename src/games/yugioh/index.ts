import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { checkYugiohVersion, subtypesFromTypeLine, syncYugioh } from './sync';
import { ydkFormat } from './ydk';
import { ydkeFormat } from './ydke';

const sections: SectionDef[] = [
  { id: 'main', label: 'Main', min: 40, max: 60 },
  { id: 'extra', label: 'Extra', min: 0, max: 15, singleRow: true },
  { id: 'side', label: 'Side', min: 0, max: 15, singleRow: true },
];

export const yugioh: GameModule = {
  id: 'yugioh',
  name: 'Yu-Gi-Oh!',
  image: '/games/yugioh.svg',
  available: true,
  sections,
  sideSection: 'side',
  copyLimit: 3,
  categoryOrder: ['Monster', 'Spell', 'Trap'],
  cardSchemaVersion: 3,
  enrich: (card) => ({
    ...card,
    subtypes: subtypesFromTypeLine(card.typeLine),
    // Caches from older versions stored the passcodes in a `passcodes` field.
    externalIds: card.externalIds ?? {
      passcode: (card as { passcodes?: number[] }).passcodes ?? [],
    },
  }),
  // Ordered from lowest to highest.
  rarities: [
    { code: 'C', name: 'Common', color: '#8b93a1' },
    { code: 'SFR', name: 'Shatterfoil Rare', color: '#7fd1c7' },
    { code: 'R', name: 'Rare', color: '#c0c7d1' },
    { code: 'PR', name: 'Platinum Rare', color: '#9fd8e6' },
    { code: 'SR', name: 'Super Rare', color: '#4aa3ff' },
    { code: 'GLR', name: 'Gold Rare', color: '#d4a017' },
    { code: 'UR', name: 'Ultra Rare', color: '#f2c94c' },
    { code: 'SCR', name: 'Secret Rare', color: '#c77dff' },
    { code: 'CR', name: "Collector's Rare", color: '#ffb36b' },
    { code: 'PLSR', name: 'Platinum Secret Rare', color: '#5fd6c4' },
    { code: 'QCSR', name: 'Quarter Century Secret Rare', color: '#ff5d73' },
    { code: 'STR', name: 'Starlight Rare', color: '#b8f2ff' },
    { code: 'UTR', name: 'Ultimate Rare', color: '#e08a1e' },
    { code: 'GR', name: 'Ghost Rare', color: '#d7dde8' },
    { code: 'GMR', name: 'Grand Master Rare', color: '#ff8fc0' },
  ],
  rarityRows: [
    ['C', 'R', 'SR', 'UR', 'SCR'],
    ['UTR', 'GR', 'SFR', 'PR', 'GLR'],
    ['CR', 'PLSR', 'QCSR', 'STR', 'GMR'],
  ],
  // Rarities that existed in earlier versions of the app.
  legacyRarities: { SP: 'C', PSCR: 'SCR' },
  defaultTarget: 'C',
  filters: [
    { key: 'category', label: 'Category', primary: true },
    { key: 'attribute', label: 'Attribute' },
    { key: 'race', label: 'Type' },
    { key: 'level', label: 'Level / Rank', kind: 'text' },
  ],
  formats: [ydkFormat, ydkeFormat, createTextListFormat(sections)],
  importExample:
    'Main:\n3x Ash Blossom & Joyous Spring\n2x Called by the Grave\nExtra:\n1x Accesscode Talker',
  syncCards: syncYugioh,
  checkVersion: checkYugiohVersion,
};
