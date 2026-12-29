// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGame } from '../games/registry';
import { OwnedRow } from './Collection';

const scrollIntoView = vi.fn();
Element.prototype.scrollIntoView = scrollIntoView;

afterEach(() => {
  cleanup();
  scrollIntoView.mockClear();
});

const game = getGame('swu');

function row(props: { highlighted?: boolean; revealKey?: number }) {
  const element = (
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
  return element;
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
