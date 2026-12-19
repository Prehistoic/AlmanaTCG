import { createTextListFormat } from '../textlist';
import type { GameModule, SectionDef } from '../types';
import { checkYugiohVersion, subtypesFromTypeLine, syncYugioh } from './sync';
import { ydkFormat } from './ydk';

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
  copyLimit: 3,
  enrich: (card) => ({ ...card, subtypes: subtypesFromTypeLine(card.typeLine) }),
  rarities: [
    { code: 'C', name: 'Common', color: '#8b93a1' },
    { code: 'SP', name: 'Short Print', color: '#a3acb9' },
    { code: 'R', name: 'Rare', color: '#c0c7d1' },
    { code: 'SR', name: 'Super Rare', color: '#4aa3ff' },
    { code: 'UR', name: 'Ultra Rare', color: '#f2c94c' },
    { code: 'UTR', name: 'Ultimate Rare', color: '#e08a1e' },
    { code: 'GR', name: 'Ghost Rare', color: '#d7dde8' },
    { code: 'GLR', name: 'Gold Rare', color: '#d4a017' },
    { code: 'PR', name: 'Platinum Rare', color: '#9fd8e6' },
    { code: 'SCR', name: 'Secret Rare', color: '#c77dff' },
    { code: 'PSCR', name: 'Prismatic Secret Rare', color: '#ff7ad9' },
    { code: 'PLSR', name: 'Platinum Secret Rare', color: '#7be0d0' },
    { code: 'QCSR', name: 'Quarter Century Secret Rare', color: '#ff5d73' },
    { code: 'STR', name: 'Starlight Rare', color: '#b8f2ff' },
    { code: 'CR', name: "Collector's Rare", color: '#ffb36b' },
  ],
  defaultTarget: 'C',
  filters: [
    { key: 'category', label: 'Category' },
    { key: 'attribute', label: 'Attribute' },
    { key: 'race', label: 'Type' },
    { key: 'level', label: 'Level / Rank', kind: 'text' },
  ],
  formats: [ydkFormat, createTextListFormat(sections)],
  syncCards: syncYugioh,
  checkVersion: checkYugiohVersion,
};
