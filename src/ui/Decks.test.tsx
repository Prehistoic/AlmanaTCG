// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildIndex } from '../games/types';
import { emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { Decks } from './Decks';

vi.mock('./common', () => ({
  GameShell: ({ children }: { children(cards: CardsState): ReactNode }) =>
    children({ status: 'ready', cards: [], index: buildIndex([]) }),
}));

afterEach(() => {
  cleanup();
  useStore.setState({ data: emptyState() });
});

describe('Decks export', () => {
  it('opens the export dialog from the Export… button next to Import…', () => {
    render(<Decks gameId="yugioh" />);
    const buttons = screen.getAllByRole('button').map((b) => b.textContent);
    expect(buttons.indexOf('Export…')).toBe(buttons.indexOf('Import…') + 1);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Export…' }));
    expect(screen.getByRole('dialog', { name: 'Export decks to a ZIP file' })).toBeTruthy();
  });
});
