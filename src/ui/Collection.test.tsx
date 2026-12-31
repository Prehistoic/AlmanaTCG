// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGame } from '../games/registry';
import { buildIndex, type Card } from '../games/types';
import { defaultSettings, emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { CollectionInner, OwnedRow } from './Collection';
import { DialogHost } from './dialog';
import { download } from './download';

vi.mock('./download', () => ({ download: vi.fn(() => Promise.resolve('saved.csv')) }));
// Changing the collection schedules a save a second later: keep it away from the real IndexedDB.
vi.mock('../storage/kv', () => ({
  getKV: () => ({ get: async () => undefined, set: async () => {}, remove: async () => {} }),
}));

const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView;

afterEach(() => {
  cleanup();
  scrollIntoView.mockClear();
});

const game = getGame('swu');

function row(props: { highlighted?: boolean; revealKey?: number }) {
  return (
    <table>
      <tbody>
        <OwnedRow
          game={game}
          order={game.rarities.map((r) => r.code)}
          id="a"
          card={undefined}
          label="Card A"
          byRarity={{ C: 1 }}
          total={1}
          target="C"
          highlighted={props.highlighted ?? false}
          revealKey={props.revealKey ?? 0}
          onChanged={() => {}}
          onPick={() => {}}
        />
      </tbody>
    </table>
  );
}

describe('OwnedRow', () => {
  it('is highlighted when it is the row changed last', () => {
    const { container } = render(row({ highlighted: true }));
    expect(container.querySelector('tr.last-changed')).not.toBeNull();
    expect(render(row({})).container.querySelector('tr.last-changed')).toBeNull();
  });

  it('scrolls into view when a reveal is requested, not otherwise', () => {
    const { rerender } = render(row({ highlighted: true }));
    expect(scrollIntoView).not.toHaveBeenCalled();
    rerender(row({ highlighted: true, revealKey: 1 }));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    rerender(row({ highlighted: true, revealKey: 2 }));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    rerender(row({ highlighted: true, revealKey: 2 }));
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });
});

describe('CollectionInner pages', () => {
  const names = Array.from({ length: 60 }, (_, i) => `Card ${String(i).padStart(2, '0')}`);
  const cards: Card[] = names.map((name) => ({
    id: name,
    name,
    category: '',
    typeLine: '',
    text: '',
    imageUrl: '',
    attrs: {},
    subtypes: [],
    section: 'main',
  }));
  const cardsState: CardsState = { status: 'ready', cards, index: buildIndex(cards) };

  function start(owned: string[]) {
    useStore.setState({
      data: {
        ...emptyState(),
        settings: { ...defaultSettings(), collectionPageSize: 25 },
        owned: { swu: Object.fromEntries(owned.map((n) => [n, { C: 1 }])) },
      },
    });
    render(<CollectionInner gameId="swu" cardsState={cardsState} />);
  }

  afterEach(() => useStore.setState({ data: emptyState() }));

  const listed = () => [...document.querySelectorAll('.card-link')].map((e) => e.textContent);

  it('shows only one page of the owned cards', () => {
    start(names.slice(0, 30));
    expect(listed()).toEqual(names.slice(0, 25));
    fireEvent.click(screen.getByLabelText('Next page'));
    expect(listed()).toEqual(names.slice(25, 30));
  });

  it('goes to the page of a card just added, highlights it and scrolls to it', () => {
    start([...names.slice(0, 25), ...names.slice(40, 50)]);
    expect(listed()).not.toContain('Card 30');
    fireEvent.change(screen.getByPlaceholderText('Search a card…'), {
      target: { value: 'Card 30' },
    });
    fireEvent.click(screen.getByText(/^\+1/));
    expect(listed()).toContain('Card 30');
    const highlighted = document.querySelector('tr.last-changed');
    expect(highlighted?.textContent).toContain('Card 30');
    expect(scrollIntoView).toHaveBeenCalled();
  });
  it('opens on the page of the card requested from the buy list, once', () => {
    useStore.setState({ collectionRequest: { game: 'swu', cardId: 'Card 30' } });
    start([...names.slice(0, 25), ...names.slice(40, 50), 'Card 30']);
    expect(listed()).toContain('Card 30');
    expect(document.querySelector('tr.last-changed')?.textContent).toContain('Card 30');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(useStore.getState().collectionRequest).toBeNull();
    cleanup();
    render(<CollectionInner gameId="swu" cardsState={cardsState} />);
    expect(document.querySelector('tr.last-changed')).toBeNull();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('fills the add search with the card requested from the buy list when not owned', () => {
    useStore.setState({ collectionRequest: { game: 'swu', cardId: 'Card 30' } });
    start(names.slice(0, 5));
    expect((screen.getByPlaceholderText('Search a card…') as HTMLInputElement).value).toBe(
      'Card 30',
    );
    expect(useStore.getState().collectionRequest).toBeNull();
    cleanup();
    render(<CollectionInner gameId="swu" cardsState={cardsState} />);
    expect((screen.getByPlaceholderText('Search a card…') as HTMLInputElement).value).toBe('');
  });

  it('ignores a request made for another game', () => {
    useStore.setState({ collectionRequest: { game: 'fab', cardId: 'Card 30' } });
    start(names.slice(0, 5));
    expect((screen.getByPlaceholderText('Search a card…') as HTMLInputElement).value).toBe('');
  });

  it('scrolls the add results back to the top when the search changes, not on +1', () => {
    start([]);
    const search = screen.getByPlaceholderText('Search a card…');
    fireEvent.change(search, { target: { value: 'Card' } });
    const results = document.querySelector('.add-results') as HTMLElement;
    results.scrollTop = 120;
    fireEvent.click(screen.getAllByText(/^\+1/)[0]!);
    expect(results.scrollTop).toBe(120);
    fireEvent.change(search, { target: { value: 'Card 1' } });
    expect(results.scrollTop).toBe(0);
  });
});

describe('CollectionInner delete collection', () => {
  const cardsState: CardsState = { status: 'ready', cards: [], index: buildIndex([]) };

  function start(owned: Record<string, Record<string, Record<string, number>>>) {
    useStore.setState({
      data: {
        ...emptyState(),
        owned,
        targets: { swu: { a: 'C' }, ptcg: { x: 'C' } },
      },
    });
    render(
      <>
        <CollectionInner gameId="swu" cardsState={cardsState} />
        <DialogHost />
      </>,
    );
  }

  afterEach(() => useStore.setState({ data: emptyState() }));

  const owned = { swu: { a: { C: 2 }, b: { R: 1 } }, ptcg: { x: { C: 1 } } };

  it('is disabled when the collection is empty', () => {
    start({ ptcg: { x: { C: 1 } } });
    expect(screen.getByRole('button', { name: 'Delete collection' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it('asks first, naming the game, the cards and the copies', () => {
    start(owned);
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain(game.name);
    expect(dialog.textContent).toContain('2 cards');
    expect(dialog.textContent).toContain('3 copies');
    expect(dialog.textContent).toContain('cannot be undone');
    expect(useStore.getState().data.owned.swu).toEqual(owned.swu);
  });

  it('deletes only the collection of the current game when confirmed', async () => {
    start(owned);
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(useStore.getState().data.owned.swu).toEqual({}));
    expect(useStore.getState().data.targets.swu).toEqual({});
    expect(useStore.getState().data.owned.ptcg).toEqual(owned.ptcg);
    expect(useStore.getState().data.targets.ptcg).toEqual({ x: 'C' });
  });

  it('keeps the collection when cancelled', async () => {
    start(owned);
    fireEvent.click(screen.getByRole('button', { name: 'Delete collection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(useStore.getState().data.owned.swu).toEqual(owned.swu);
    expect(useStore.getState().data.targets.swu).toEqual({ a: 'C' });
  });
});

describe('CollectionInner export CSV', () => {
  const make = (name: string, category: string): Card => ({
    id: name,
    name,
    category,
    typeLine: '',
    text: '',
    imageUrl: '',
    attrs: {},
    subtypes: [],
    section: 'main',
  });
  const cards = [make('Luke', 'Unit'), make('Vader', 'Unit'), make('Force Push', 'Event')];
  const cardsState: CardsState = { status: 'ready', cards, index: buildIndex(cards) };

  const swuOwned = {
    Luke: { C: 2, R: 1 },
    Vader: { R: 1 },
    'Force Push': { C: 1 },
  };

  function start(
    gameId = 'swu',
    owned: Record<string, Record<string, number>> = swuOwned,
    targets: Record<string, string> = { Luke: 'R' },
  ) {
    useStore.setState({
      data: { ...emptyState(), owned: { [gameId]: owned }, targets: { [gameId]: targets } },
    });
    render(<CollectionInner gameId={gameId} cardsState={cardsState} />);
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV…' }));
  }

  const dialog = () => screen.getByRole('dialog');
  const exportButton = () => screen.getByRole('button', { name: 'Export' });

  afterEach(() => {
    useStore.setState({ data: emptyState() });
    vi.mocked(download).mockClear();
  });

  it('opens a dialog with everything checked and the number of rows', () => {
    start();
    const boxes = [...dialog().querySelectorAll<HTMLInputElement>('input[type=checkbox]')];
    expect(boxes.length).toBeGreaterThan(2);
    expect(boxes.every((b) => b.checked)).toBe(true);
    expect(dialog().textContent).toContain('Category');
    expect(dialog().textContent).toContain('Rarity');
    expect(dialog().textContent).toContain('4 rows will be exported');
  });

  it('updates the count with the checked categories and rarities', () => {
    start();
    fireEvent.click(screen.getByLabelText('Event'));
    expect(dialog().textContent).toContain('3 rows will be exported');
    fireEvent.click(screen.getByLabelText(/^C – /));
    expect(dialog().textContent).toContain('2 rows will be exported');
  });

  it('selects all or none of a list and disables the export when nothing matches', () => {
    start();
    fireEvent.click(screen.getByRole('button', { name: 'Select none Category' }));
    expect(dialog().textContent).toContain('0 rows will be exported');
    expect(exportButton().hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Select all Category' }));
    expect(exportButton().hasAttribute('disabled')).toBe(false);
  });

  it('downloads the csv of the selection and ignores the filters of the screen', async () => {
    start();
    fireEvent.click(screen.getByLabelText('Event'));
    fireEvent.click(exportButton());
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(download).toHaveBeenCalledWith(
      'collection-swu.csv',
      'Card,Rarity,Quantity,Target\nLuke,C,2,R\nLuke,R,1,R\nVader,R,1,\n',
      'text/csv',
    );
  });

  it('exports the whole collection even when the screen is filtered', async () => {
    start();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.change(screen.getByPlaceholderText('Name contains…'), { target: { value: 'Luke' } });
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV…' }));
    expect(dialog().textContent).toContain('4 rows will be exported');
  });

  it('hides the Rarity list for a game without rarities', () => {
    start('pokemon', { Luke: { '': 2 }, Vader: { '': 1 }, 'Force Push': { '': 1 } }, {});
    expect(dialog().textContent).not.toContain('Rarity');
    expect(dialog().textContent).toContain('3 rows will be exported');
  });
});
