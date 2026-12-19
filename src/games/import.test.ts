import { describe, expect, it } from 'vitest';
import { pickFormat } from './import';
import { yugioh } from './yugioh';

describe('pickFormat', () => {
  it('uses the file extension first', () => {
    expect(pickFormat(yugioh, '3x Ash', 'deck.ydk').id).toBe('ydk');
    expect(pickFormat(yugioh, '#main\n1', 'deck.txt').id).toBe('text');
  });
  it('detects YDKE links', () => {
    expect(pickFormat(yugioh, 'ydke://AAAA!!!').id).toBe('ydke');
  });
  it('sniffs YDK markers in pasted text', () => {
    expect(pickFormat(yugioh, '#created by me\n#main\n123\n').id).toBe('ydk');
    expect(pickFormat(yugioh, '3x Ash Blossom & Joyous Spring').id).toBe('text');
  });
});
