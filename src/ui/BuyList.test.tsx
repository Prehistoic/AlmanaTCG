// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildIndex, type Card } from '../games/types';
import { emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { BuyListInner } from './BuyList';
import { download } from './download';

vi.mock('./download', () => ({ download: vi.fn() }));

afterEach(() => {
  cleanup();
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
    return [...document.querySelectorAll('tbody tr:first-child td')].at(-1)!;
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
