import { useMemo } from 'react';
import { filterOptions, subtypeOptions } from '../games/search';
import type { Card, GameModule } from '../games/types';

/**
 * The game's card filters (the first one is the category; the others stay disabled until it is chosen),
 * plus a subcategory select. Render inside a `.filters` grid.
 */
export function FilterFields({
  game,
  cards,
  filters,
  onChange,
}: {
  game: GameModule;
  cards: readonly Card[];
  filters: Record<string, string>;
  onChange(filters: Record<string, string>): void;
}) {
  const options = useMemo(
    () =>
      filterOptions(
        cards,
        game.filters.map((f) => f.key),
      ),
    [cards, game],
  );
  const subtypes = useMemo(
    () => (filters.category ? subtypeOptions(cards, filters.category) : []),
    [cards, filters.category],
  );
  const first = game.filters[0]?.key;

  return (
    <>
      {game.filters.map((f, i) => {
        const gated = i > 0 && !filters[first ?? ''];
        const change = (value: string) =>
          onChange(i === 0 ? { [f.key]: value } : { ...filters, [f.key]: value });
        return (
          <div key={f.key} style={{ display: 'contents' }}>
            <label className={`field ${i === 0 ? 'span3' : 'span2'}`}>
              <span>{f.label}</span>
              {f.kind === 'text' ? (
                <input
                  aria-label={f.label}
                  placeholder="any"
                  disabled={gated}
                  value={filters[f.key] ?? ''}
                  onChange={(e) => change(e.target.value)}
                />
              ) : (
                <select
                  aria-label={f.label}
                  value={filters[f.key] ?? ''}
                  disabled={gated}
                  onChange={(e) => change(e.target.value)}
                >
                  <option value="">(All)</option>
                  {(options[f.key] ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              )}
            </label>
            {i === 0 && (
              <label className="field span3">
                <span>Subcategory</span>
                <select
                  aria-label="Subcategory"
                  value={filters.subtype ?? ''}
                  disabled={!filters[first ?? '']}
                  onChange={(e) => onChange({ ...filters, subtype: e.target.value })}
                >
                  <option value="">(All)</option>
                  {subtypes.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        );
      })}
    </>
  );
}
