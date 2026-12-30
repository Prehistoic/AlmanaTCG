// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildIndex } from '../games/types';
import { emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { DeckBuilderInner } from './DeckBuilder';
import { DialogHost } from './dialog';

const cardsState: CardsState = { status: 'ready', cards: [], index: buildIndex([]) };

function start(deckId: string | null) {
  useStore.setState({
    route: { name: 'builder', game: 'swu', deckId },
    data: {
      ...emptyState(),
      decks: [
        {
          id: 'd1',
          game: 'swu',
          name: 'Saved deck',
          groupId: null,
          ruleset: 'standard',
          sections: {},
          updatedAt: 1,
        },
      ],
    },
  });
  render(
    <>
      <DeckBuilderInner gameId="swu" deckId={deckId} cardsState={cardsState} />
      <DialogHost />
    </>,
  );
}

const nameBox = () => screen.getByLabelText('Deck name') as HTMLInputElement;
const newDeck = () => screen.getByRole('button', { name: 'New deck' });
const type = (value: string) => fireEvent.change(nameBox(), { target: { value } });

beforeEach(() => useStore.setState({ route: { name: 'home' } }));
afterEach(() => {
  cleanup();
  useStore.setState({ data: emptyState(), route: { name: 'home' } });
});

describe('DeckBuilder "New deck" button', () => {
  it('is shown to the left of Save', () => {
    start('d1');
    const save = screen.getByRole('button', { name: 'Saved' });
    expect(newDeck().compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens an empty deck at once without unsaved changes', () => {
    start('d1');
    fireEvent.click(newDeck());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useStore.getState().route).toEqual({ name: 'builder', game: 'swu', deckId: null });
  });

  it('asks first with unsaved changes and opens the empty deck once confirmed', async () => {
    start('d1');
    type('Edited');
    fireEvent.click(newDeck());
    expect(screen.getByRole('dialog').textContent).toContain('Unsaved changes');
    expect(useStore.getState().route).toEqual({ name: 'builder', game: 'swu', deckId: 'd1' });
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    await waitFor(() =>
      expect(useStore.getState().route).toEqual({ name: 'builder', game: 'swu', deckId: null }),
    );
  });

  it('keeps the current deck when cancelled', async () => {
    start('d1');
    type('Edited');
    fireEvent.click(newDeck());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().route).toEqual({ name: 'builder', game: 'swu', deckId: 'd1' });
    expect(nameBox().value).toBe('Edited');
  });

  it('empties the builder when already on a new deck', async () => {
    start(null);
    type('Draft');
    fireEvent.click(newDeck());
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    await waitFor(() => expect(nameBox().value).toBe(''));
  });
});
