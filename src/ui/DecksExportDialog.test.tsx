// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGame } from '../games/registry';
import { buildIndex } from '../games/types';
import type { Deck, Group } from '../store/model';
import { DecksExportDialog } from './DecksExportDialog';
import { download } from './download';

vi.mock('./download', () => ({ download: vi.fn(() => Promise.resolve('saved.zip')) }));

afterEach(() => {
  cleanup();
  vi.mocked(download).mockClear();
});

const game = getGame('yugioh');
const index = buildIndex([]);
const groups: Group[] = [
  { id: 'g1', game: 'yugioh', name: 'Aggro' },
  { id: 'g2', game: 'yugioh', name: 'Control' },
];
const deck = (id: string, name: string, groupId: string | null): Deck => ({
  id,
  game: 'yugioh',
  name,
  groupId,
  sections: {},
  updatedAt: 0,
});
const decks = [deck('a', 'Alpha', 'g1'), deck('b', 'Beta', null), deck('c', 'Gamma', 'g2')];

function start(g: Group[] = groups, d: Deck[] = decks) {
  const onClose = vi.fn();
  render(<DecksExportDialog game={game} index={index} decks={d} groups={g} onClose={onClose} />);
  return onClose;
}
const exportButton = () => screen.getByRole('button', { name: 'Export' });
const status = () => screen.getByRole('status').textContent;

describe('DecksExportDialog', () => {
  it('lists the groups, all checked, and the formats of the game', () => {
    start();
    const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(boxes.map((b) => b.checked)).toEqual([true, true]);
    expect(screen.getByLabelText('Aggro')).toBeTruthy();
    const options = [...screen.getByLabelText<HTMLSelectElement>('Format').options];
    expect(options.map((o) => o.value)).toEqual(game.formats.map((f) => f.id));
    expect(status()).toBe('3 decks will be exported');
  });

  it('does not show the group choice when the game has no groups', () => {
    start([], [deck('b', 'Beta', null)]);
    expect(screen.queryAllByRole('checkbox')).toEqual([]);
    expect(status()).toBe('1 deck will be exported');
  });

  it('counts only the checked groups plus the ungrouped decks', () => {
    start();
    fireEvent.click(screen.getByLabelText('Aggro'));
    expect(status()).toBe('2 decks will be exported');
    fireEvent.click(screen.getByRole('button', { name: 'Select none Groups' }));
    expect(status()).toBe('1 deck will be exported');
    fireEvent.click(screen.getByRole('button', { name: 'Select all Groups' }));
    expect(status()).toBe('3 decks will be exported');
  });

  it('disables the export when nothing would be exported', () => {
    start(groups, [deck('a', 'Alpha', 'g1')]);
    expect(exportButton().hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Select none Groups' }));
    expect(status()).toBe('0 decks will be exported');
    expect(exportButton().hasAttribute('disabled')).toBe(true);
  });

  it('downloads a zip laid out by group in the chosen format and closes', async () => {
    const onClose = start();
    const second = game.formats[1] ?? game.formats[0];
    if (!second) throw new Error('the game has no format');
    fireEvent.change(screen.getByLabelText('Format'), { target: { value: second.id } });
    fireEvent.click(screen.getByLabelText('Control'));
    fireEvent.click(exportButton());
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const [name, bytes, mime] = vi.mocked(download).mock.calls[0] as [string, Uint8Array, string];
    expect(name).toBe('decks-yugioh.zip');
    expect(mime).toBe('application/zip');
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain(`Aggro/Alpha.${second.extension}`);
    expect(text).toContain(`Beta.${second.extension}`);
    expect(text).not.toContain('Gamma');
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('stays open when the save is cancelled', async () => {
    vi.mocked(download).mockResolvedValueOnce(undefined);
    const onClose = start();
    fireEvent.click(exportButton());
    await waitFor(() => expect(download).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
  });
});
