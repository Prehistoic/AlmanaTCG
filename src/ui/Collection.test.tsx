// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGame } from '../games/registry';
import { buildIndex, type Card } from '../games/types';
import { emptyState } from '../store/model';
import { useStore, type CardsState } from '../store/store';
import { CollectionInner, OwnedRow } from './Collection';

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
        settings: { collectionPageSize: 25 },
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
});
