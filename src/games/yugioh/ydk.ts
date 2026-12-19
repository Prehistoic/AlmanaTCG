import { addCopies } from '../import';
import { externalKey, type CardIndex, type DeckFormat, type DeckSections } from '../types';

const SCHEME = 'passcode';

const MARKERS: Record<string, string> = { '#main': 'main', '#extra': 'extra', '!side': 'side' };

export const ydkFormat: DeckFormat = {
  id: 'ydk',
  label: 'YDK',
  extension: 'ydk',
  detect: (text) => /^(#main|#extra|!side)\s*$/im.test(text),
  import(text: string, index: CardIndex) {
    const sections: DeckSections = {};
    const unknown: string[] = [];
    let current: string | null = null;
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim().toLowerCase();
      if (!line) continue;
      if (line in MARKERS) {
        current = MARKERS[line];
        continue;
      }
      if (line.startsWith('#') || line.startsWith('!')) continue; // comments / unknown markers
      const code = Number(line);
      if (!Number.isInteger(code) || current === null) {
        unknown.push(raw.trim());
        continue;
      }
      const card = index.byExternalId.get(externalKey(SCHEME, code));
      if (!card) {
        unknown.push(`Unknown passcode ${code}`);
        continue;
      }
      addCopies(sections, current, card.id, 1);
    }
    return { sections, unknown };
  },
  export(deck: DeckSections, index: CardIndex) {
    const lines = ['#created by AlmanaTCG'];
    const emit = (marker: string, section: string) => {
      lines.push(marker);
      for (const [id, qty] of Object.entries(deck[section] ?? {})) {
        const code = index.byId.get(id)?.externalIds?.[SCHEME]?.[0];
        if (code === undefined) continue;
        for (let i = 0; i < qty; i++) lines.push(String(code));
      }
    };
    emit('#main', 'main');
    emit('#extra', 'extra');
    emit('!side', 'side');
    return lines.join('\n') + '\n';
  },
};
