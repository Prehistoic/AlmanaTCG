// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Openable } from './Openable';

afterEach(cleanup);

function setup() {
  const onOpen = vi.fn();
  const onEdit = vi.fn();
  render(
    <Openable onOpen={onOpen} aria-label="deck">
      <b>Name</b>
      <button onClick={onEdit}>Edit</button>
      <select aria-label="group">
        <option>none</option>
      </select>
    </Openable>,
  );
  return { onOpen, onEdit, tile: screen.getByLabelText('deck') };
}

describe('Openable', () => {
  it('opens when the block is clicked', () => {
    const { onOpen } = setup();
    fireEvent.click(screen.getByText('Name'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('does not open when one of its controls is clicked', () => {
    const { onOpen, onEdit } = setup();
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.click(screen.getByLabelText('group'));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens with Enter or Space when focused, but not from a control', () => {
    const { onOpen, tile } = setup();
    fireEvent.keyDown(tile, { key: 'Enter' });
    fireEvent.keyDown(tile, { key: ' ' });
    expect(onOpen).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(screen.getByText('Edit'), { key: 'Enter' });
    fireEvent.keyDown(tile, { key: 'a' });
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it('can be focused with the keyboard', () => {
    expect(setup().tile.tabIndex).toBe(0);
  });
});
