// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Select } from './Select';

afterEach(cleanup);

const options = [
  { value: 'C', label: 'C' },
  { value: 'R', label: 'R' },
];

function setup(onChange = vi.fn()) {
  const { container } = render(
    <div data-testid="clipping-box" style={{ overflow: 'auto' }}>
      <Select value="C" options={options} onChange={onChange} ariaLabel="Target rarity" />
    </div>,
  );
  return { container, onChange };
}

describe('Select', () => {
  it('draws its list on the page body, outside any clipping ancestor', () => {
    setup();
    fireEvent.click(screen.getByLabelText('Target rarity'));
    const list = screen.getByRole('menu');
    expect(list.parentElement).toBe(document.body);
    expect(screen.getByTestId('clipping-box').contains(list)).toBe(false);
  });

  it('picks an option and closes the list', () => {
    const { onChange } = setup();
    fireEvent.click(screen.getByLabelText('Target rarity'));
    fireEvent.click(screen.getByText('R'));
    expect(onChange).toHaveBeenCalledWith('R');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes when the page scrolls under it', () => {
    setup();
    fireEvent.click(screen.getByLabelText('Target rarity'));
    fireEvent.scroll(screen.getByTestId('clipping-box'));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
