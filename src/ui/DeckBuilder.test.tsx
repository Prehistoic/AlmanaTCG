// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildIndex, type Card } from '../games/types';
import { emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { DeckBuilderInner } from './DeckBuilder';
import { DialogHost } from './dialog';

const cardsState: CardsState = { status: 'ready', cards: [], index: buildIndex([]) };

const luke: Card = {
  id: 'Luke',
  name: 'Luke',
  category: 'Unit',
  typeLine: 'Unit · Rebel',
  text: 'When played: draw a card.',
  imageUrl: '',
  attrs: {},
  subtypes: [],
  section: 'main',
};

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

describe('a card in the deck', () => {
  const startWithCard = () => {
    const cards = [luke];
    useStore.setState({
      route: { name: 'builder', game: 'swu', deckId: 'd1' },
      data: {
        ...emptyState(),
        owned: { swu: { Luke: { common: 2 } } },
        decks: [
          {
            id: 'd1',
            game: 'swu',
            name: 'Saved deck',
            groupId: null,
            ruleset: 'standard',
            sections: { main: { Luke: 2 } },
            updatedAt: 1,
          },
        ],
      },
    });
    render(
      <DeckBuilderInner
        gameId="swu"
        deckId="d1"
        cardsState={{ status: 'ready', cards, index: buildIndex(cards) }}
      />,
    );
    return document.querySelector<HTMLElement>('.deck-sections [data-card="Luke"]')!;
  };
  const qty = (tile: HTMLElement) => tile.querySelector('.qty')?.textContent;

  it('opens the card information on a left click, without adding a copy', () => {
    const tile = startWithCard();
    fireEvent.click(tile);
    const dialog = screen.getByRole('dialog', { name: 'Card information' });
    expect(dialog.textContent).toContain('Luke');
    expect(dialog.textContent).toContain('Unit · Rebel');
    expect(dialog.textContent).toContain('Owned: 2');
    expect(dialog.textContent).toContain('Limit 3');
    expect(dialog.textContent).toContain('When played: draw a card.');
    expect(qty(tile)).toBe('2');
  });

  it('removes a copy on a right click, without opening the dialog', () => {
    const tile = startWithCard();
    fireEvent.contextMenu(tile);
    expect(qty(tile)).toBe('1');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('searches for the card and closes the dialog with "Add copies"', async () => {
    const tile = startWithCard();
    const search = screen.getByPlaceholderText('Search cards…') as HTMLInputElement;
    fireEvent.change(search, { target: { value: 'something else' } });
    fireEvent.click(tile);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add copies' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(search.value).toBe('Luke');
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(document.querySelector('[data-index="0"] [data-card="Luke"]')).not.toBeNull();
    expect(qty(tile)).toBe('2');
  });

  it('closes with the Close button, a click outside the box or Escape', () => {
    const tile = startWithCard();
    fireEvent.click(tile);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(tile);
    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.mouseDown(document.querySelector('.modal-overlay')!);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(tile);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('the Riftbound deck sections', () => {
  it('shows the Legend and the Champion side by side, then the other sections', () => {
    useStore.setState({ route: { name: 'builder', game: 'riftbound', deckId: null } });
    render(<DeckBuilderInner gameId="riftbound" deckId={null} cardsState={cardsState} />);
    const pair = document.querySelector('.deck-pair')!;
    expect([...pair.children].map((c) => c.className)).toEqual([
      expect.stringContaining('sec-legend'),
      expect.stringContaining('sec-champion'),
    ]);
    const all = [...document.querySelectorAll('.deck-sections .drop')].map((d) =>
      [...d.classList].find((c) => c.startsWith('sec-')),
    );
    expect(all).toEqual([
      'sec-legend',
      'sec-champion',
      'sec-main',
      'sec-runes',
      'sec-battlefields',
      'sec-side',
    ]);
    expect(document.querySelectorAll('.deck-pair')).toHaveLength(1);
  });
});
