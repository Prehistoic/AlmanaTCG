// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { Card } from '../games/types';
import { CardImage } from './CardImage';

afterEach(cleanup);

const card: Card = {
  id: 'c',
  name: 'Battlefield',
  category: 'Battlefield',
  typeLine: '',
  text: '',
  imageUrl: 'https://example.invalid/card.png',
  attrs: {},
  subtypes: [],
  section: 'main',
};

function loaded(width: number, height: number, category = card.category): HTMLElement {
  render(<CardImage card={{ ...card, category }} className="thumb" />);
  const img = screen.getByAltText('Battlefield');
  Object.defineProperty(img, 'naturalWidth', { value: width });
  Object.defineProperty(img, 'naturalHeight', { value: height });
  fireEvent.load(img);
  return img;
}

describe('CardImage orientation', () => {
  it('marks a landscape picture so it is shown whole', () => {
    expect(loaded(680, 488).classList.contains('landscape')).toBe(true);
  });
  it('leaves a portrait picture as it is', () => {
    const img = loaded(488, 680);
    expect(img.classList.contains('landscape')).toBe(false);
    expect(img.classList.contains('thumb')).toBe(true);
  });
  it('turns a battlefield stored as a portrait picture, its art being sideways in it', () => {
    const img = loaded(744, 1039);
    expect(img.classList.contains('rotated')).toBe(true);
    expect(img.classList.contains('landscape')).toBe(false);
  });
  it('does not turn a landscape battlefield', () => {
    const img = loaded(1039, 744);
    expect(img.classList.contains('rotated')).toBe(false);
    expect(img.classList.contains('landscape')).toBe(true);
  });
  it('does not turn a portrait picture of another kind of card', () => {
    expect(loaded(744, 1039, 'Unit').classList.contains('rotated')).toBe(false);
  });
});
