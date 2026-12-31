// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildIndex, type Card } from '../games/types';
import { defaultSettings, emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { BuyListInner } from './BuyList';
import { download } from './download';

vi.mock('./download', () => ({ download: vi.fn() }));

afterEach(() => {
  cleanup();
  useStore.setState({ collectionRequest: null, route: { name: 'home' } });
  useStore.setState({ data: emptyState() });
  vi.mocked(download).mockClear();
});

const card = (id: string, name: string): Card => ({
  id,
  name,
  category: '',
  typeLine: '',
  text: '',
  imageUrl: '',
  attrs: {},
  subtypes: [],
  section: 'main',
});
const cards = [card('a', 'Card A'), card('b', 'Card B')];
const cardsState: CardsState = { status: 'ready', cards, index: buildIndex(cards) };

function start(gameId: string, owned: Record<string, Record<string, number>>, need: number) {
  useStore.setState({
    data: {
      ...emptyState(),
      owned: { [gameId]: owned },
      decks: [
        {
          id: 'd',
          game: gameId,
          name: 'Deck',
          groupId: null,
          sections: { main: { a: need } },
          updatedAt: 0,
        },
      ],
    },
  });
  render(<BuyListInner gameId={gameId} cardsState={cardsState} />);
  fireEvent.click(screen.getByText('Surplus'));
}

describe('Buy list surplus tab', () => {
  it('shows the sellable copies per rarity, lowest rarities first', () => {
    start('swu', { a: { L: 6, C: 3, U: 1 }, b: { C: 1 } }, 6);
    const rows = [...document.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain('Card A');
    expect(rows[0]!.querySelectorAll('.rar')).toHaveLength(2);
    expect(rows[0]!.textContent).toMatch(/C ×3.*U ×1/);
    expect(rows[1]!.textContent).toContain('Card B');
  });

  it('does not list a card without a surplus', () => {
    start('swu', { a: { C: 2 } }, 2);
    expect(screen.getByText('Nothing in this list.')).not.toBeNull();
  });

  it('shows only the count for a game without rarities', () => {
    start('fab', { a: { '': 10 } }, 6);
    expect(document.querySelectorAll('.rar')).toHaveLength(0);
    expect(document.querySelector('tbody tr')!.textContent).toContain('Card A6104');
    expect(screen.getByText('4').tagName).toBe('B');
  });

  it('exports the surplus rows as a csv named after the tab', () => {
    start('swu', { a: { L: 6, C: 4 } }, 6);
    fireEvent.click(screen.getByText('Export CSV'));
    expect(download).toHaveBeenCalledWith(
      'buy-list-surplus.csv',
      '"Card","Need","Owned","Surplus","Sellable by rarity"\n"Card A","6","10","4","C: 4"\n',
      'text/csv',
    );
  });
});

describe('Buy list card name tooltip', () => {
  it('lists the decks one per line, as text', () => {
    useStore.setState({
      data: {
        ...emptyState(),
        decks: ['<b>One</b>', 'Two'].map((name, i) => ({
          id: `d${i}`,
          game: 'fab',
          name,
          groupId: null,
          sections: { main: { a: 1 } },
          updatedAt: 0,
        })),
      },
    });
    render(<BuyListInner gameId="fab" cardsState={cardsState} />);
    const tt = document.querySelector('.tt')!;
    expect([...tt.children].map((el) => el.textContent)).toEqual([
      'Used in:',
      '- <b>One</b>',
      '- Two',
    ]);
    expect(tt.querySelector('b')).toBeNull();
  });
});

describe('Buy list below target column', () => {
  const below = (owned: Record<string, Record<string, number>>, tab: string) => {
    useStore.setState({
      data: {
        ...emptyState(),
        owned: { swu: owned },
        targets: { swu: { a: 'R' } },
        decks: [
          {
            id: 'd',
            game: 'swu',
            name: 'Deck',
            groupId: null,
            sections: { main: { a: 3 } },
            updatedAt: 0,
          },
        ],
      },
    });
    render(<BuyListInner gameId="swu" cardsState={cardsState} />);
    fireEvent.click(screen.getByRole('button', { name: tab }));
    return [...document.querySelectorAll('tbody tr:first-child td')].at(-2)!;
  };

  it('shows a rarity badge and count per rarity, in rarity order', () => {
    const cell = below({ a: { U: 1, C: 2 } }, 'Upgrade');
    expect(cell.querySelectorAll('.rar')).toHaveLength(2);
    expect(cell.textContent).toMatch(/C ×2.*U ×1/);
    expect(cell.querySelector('.tip')).toBeNull();
  });

  it('shows a dash when nothing is below the target', () => {
    const cell = below({ a: { R: 1 } }, 'Missing');
    expect(cell.textContent).toBe('–');
  });
});

describe('Buy list pagination', () => {
  const many = Array.from({ length: 30 }, (_, i) =>
    card(`c${i}`, `Card ${String(i).padStart(2, '0')}`),
  );
  const manyState: CardsState = { status: 'ready', cards: many, index: buildIndex(many) };
  const start = (pageSize: number) => {
    useStore.setState({
      data: {
        ...emptyState(),
        settings: { ...defaultSettings(), buyListPageSize: pageSize },
        decks: [
          {
            id: 'd',
            game: 'fab',
            name: 'Deck',
            groupId: null,
            sections: { main: Object.fromEntries(many.map((c) => [c.id, 1])) },
            updatedAt: 0,
          },
        ],
      },
    });
    render(<BuyListInner gameId="fab" cardsState={manyState} />);
  };
  const names = () => [...document.querySelectorAll('tbody tr')].map((tr) => tr.textContent);

  it('shows one page of rows with a pager', () => {
    start(25);
    expect(names()).toHaveLength(25);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(names()).toHaveLength(5);
    expect(names()[0]).toContain('Card 25');
  });

  it('shares the page size with the settings and goes back to the first page', () => {
    start(25);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    act(() => useStore.getState().setPageSize('buylist', 50));
    expect(names()).toHaveLength(30);
    expect(screen.queryByRole('navigation', { name: 'Result pages' })).toBeNull();
  });

  it('goes back to the first page when the search changes', () => {
    start(25);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.change(screen.getByLabelText('Search this list'), { target: { value: 'Card' } });
    expect(names()[0]).toContain('Card 00');
  });

  it('exports every row of the tab, not only the page', () => {
    start(25);
    fireEvent.click(screen.getByText('Export CSV'));
    const csv = vi.mocked(download).mock.calls[0]![1] as string;
    expect(csv.trim().split('\n')).toHaveLength(31);
  });
});

describe('Buy list open in collection button', () => {
  it.each(['Missing', 'Surplus'])('opens the card in the collection from the %s tab', (tab) => {
    useStore.setState({
      data: {
        ...emptyState(),
        owned: { fab: { a: { '': 3 } } },
        decks: [
          {
            id: 'd',
            game: 'fab',
            name: 'Deck',
            groupId: null,
            sections: { main: { a: tab === 'Missing' ? 5 : 1 } },
            updatedAt: 0,
          },
        ],
      },
    });
    render(<BuyListInner gameId="fab" cardsState={cardsState} />);
    fireEvent.click(screen.getByRole('button', { name: tab }));
    fireEvent.click(screen.getByRole('button', { name: 'Open Card A in the collection' }));
    expect(useStore.getState().route).toEqual({ name: 'collection', game: 'fab' });
    expect(useStore.getState().collectionRequest).toEqual({ game: 'fab', cardId: 'a' });
  });
});

describe('Buy list settings', () => {
  it('sets its own page size and row size, applied to the table', () => {
    useStore.setState({ data: emptyState() });
    render(<BuyListInner gameId="fab" cardsState={cardsState} />);
    fireEvent.click(screen.getByLabelText('Row size'));
    fireEvent.click(screen.getByText('150%'));
    const { settings } = useStore.getState().data;
    expect(settings.buyListRowScale).toBe(150);
    expect(settings.collectionRowScale).toBe(100);
    fireEvent.click(screen.getByLabelText('Cards per page'));
    fireEvent.click(screen.getByText('100'));
    expect(useStore.getState().data.settings.buyListPageSize).toBe(100);
    expect(useStore.getState().data.settings.collectionPageSize).toBe(50);
  });

  it('puts the settings box last in the left column', () => {
    render(<BuyListInner gameId="fab" cardsState={cardsState} />);
    const boxes = document.querySelector('.split')!.firstElementChild!.children;
    expect(boxes[boxes.length - 1]!.classList.contains('settings-box')).toBe(true);
  });
});
