import { describe, expect, it } from 'vitest';
import { pageButtons, pageCountOf, pageOfIndex } from './pagination';

describe('pageButtons', () => {
  it('lists every page when there are few', () => {
    expect(pageButtons(0, 1)).toEqual([0]);
    expect(pageButtons(3, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('keeps the first and last pages and the ones around the current page', () => {
    expect(pageButtons(10, 30)).toEqual([0, null, 9, 10, 11, null, 29]);
  });
  it('shows the first five pages near the start and the last five near the end', () => {
    expect(pageButtons(0, 30)).toEqual([0, 1, 2, 3, 4, null, 29]);
    expect(pageButtons(29, 30)).toEqual([0, null, 25, 26, 27, 28, 29]);
  });
  it('shows a page instead of a gap that hides only that page', () => {
    expect(pageButtons(3, 8)).toEqual([0, 1, 2, 3, 4, null, 7]);
    expect(pageButtons(4, 12)).toEqual([0, null, 3, 4, 5, null, 11]);
  });
});

describe('pageCountOf and pageOfIndex', () => {
  it('counts at least one page and rounds up', () => {
    expect(pageCountOf(0, 50)).toBe(1);
    expect(pageCountOf(50, 50)).toBe(1);
    expect(pageCountOf(51, 50)).toBe(2);
  });
  it('finds the page of a row', () => {
    expect(pageOfIndex(0, 50)).toBe(0);
    expect(pageOfIndex(49, 50)).toBe(0);
    expect(pageOfIndex(50, 50)).toBe(1);
    expect(pageOfIndex(120, 25)).toBe(4);
  });
});
