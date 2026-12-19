import { useMemo } from 'react';
import { Select } from './Select';
import { filterOptions, subtypeOptions } from '../games/search';
import type { Card, GameModule } from '../games/types';

/**
 * The game's card filters (the primary one is the category; the others stay disabled until it is chosen),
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
  const primary = game.filters.find((f) => f.primary)?.key;
  const primaryValue = primary ? (filters[primary] ?? '') : '';
  const options = useMemo(
    () =>
      filterOptions(
        cards,
        game.filters.map((f) => f.key),
      ),
    [cards, game],
  );
  const subtypes = useMemo(
    () => (primaryValue ? subtypeOptions(cards, primaryValue) : []),
    [cards, primaryValue],
  );

  return (
    <>
      {game.filters.map((f) => {
        const gated = !!primary && f.key !== primary && !primaryValue;
        const change = (value: string) =>
          onChange(f.key === primary ? { [f.key]: value } : { ...filters, [f.key]: value });
        return (
          <div key={f.key} style={{ display: 'contents' }}>
            <div className={`field ${f.key === primary ? 'span3' : 'span2'}`}>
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
                <Select
                  ariaLabel={f.label}
                  value={filters[f.key] ?? ''}
                  disabled={gated}
                  onChange={change}
                  options={[
                    { value: '', label: '(All)' },
                    ...(options[f.key] ?? []).map((o) => ({ value: o, label: o })),
                  ]}
                />
              )}
            </div>
            {f.key === primary && (
              <div className="field span3">
                <span>Subcategory</span>
                <Select
                  ariaLabel="Subcategory"
                  value={filters.subtype ?? ''}
                  disabled={!primaryValue}
                  onChange={(value) => onChange({ ...filters, subtype: value })}
                  options={[
                    { value: '', label: '(All)' },
                    ...subtypes.map((o) => ({ value: o, label: o })),
                  ]}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
