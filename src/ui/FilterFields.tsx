import { useId, useMemo } from 'react';
import { Select } from './Select';
import { filterOptions, subtypeOptions } from '../games/search';
import type { Card, FilterDef, GameModule } from '../games/types';

const toSelectOptions = (values: string[]) => [
  { value: '', label: '(All)' },
  ...values.map((v) => ({ value: v, label: v })),
];

/** Separates the colours picked in a 'colors' filter, as on the cards ("Blue / Red"). */
const COLOR_SEPARATOR = ' / ';

const COLOR_SWATCHES: Record<string, string> = {
  white: '#f4f1e4',
  blue: '#3b82f6',
  black: '#1c1c22',
  red: '#e5484d',
  green: '#22a55b',
  yellow: '#f5c518',
  purple: '#a259e6',
  colorless: '#9ca3af',
};

const pickedColors = (value: string | undefined): string[] =>
  value ? value.split(COLOR_SEPARATOR).filter(Boolean) : [];

/** A row of colour buttons; a click picks or drops a colour, and at the limit the oldest pick goes. */
function ColorPicker({
  def,
  options,
  value,
  onChange,
}: {
  def: FilterDef;
  options: string[];
  value: string;
  onChange(value: string): void;
}) {
  const picked = pickedColors(value);
  const toggle = (color: string) => {
    if (picked.includes(color))
      return onChange(picked.filter((c) => c !== color).join(COLOR_SEPARATOR));
    const next = [...picked, color];
    const max = def.max ?? options.length;
    onChange(next.slice(Math.max(0, next.length - max)).join(COLOR_SEPARATOR));
  };
  return (
    <div className="color-picker" role="group" aria-label={def.label}>
      {options.map((color) => (
        <button
          key={color}
          type="button"
          className={`swatch ${picked.includes(color) ? 'on' : ''}`}
          style={{ background: COLOR_SWATCHES[color.toLowerCase()] ?? '#777' }}
          title={color}
          aria-label={color}
          aria-pressed={picked.includes(color)}
          onClick={() => toggle(color)}
        />
      ))}
    </div>
  );
}

/**
 * The game's card filters (the primary one is the category; the others stay disabled until it is
 * chosen, unless they are `independent`), plus the subcategory filter. Render inside a `.filters`
 * grid of twelve columns.
 */
export function FilterFields({
  game,
  cards,
  filters,
  onChange,
  compact,
}: {
  game: GameModule;
  cards: readonly Card[];
  filters: Record<string, string>;
  onChange(filters: Record<string, string>): void;
  /** Two filters per row, for narrow panels. */
  compact?: boolean;
}) {
  const listId = useId();
  const primary = game.filters.find((f) => f.primary)?.key;
  const primaryValue = primary ? (filters[primary] ?? '') : '';
  const subcategories = game.subcategories ?? 'select';
  const options = useMemo(
    () =>
      filterOptions(
        cards,
        game.filters.map((f) => f.key),
      ),
    [cards, game],
  );
  const valuesOf = (f: FilterDef): string[] => f.options ?? options[f.key] ?? [];
  const subtypes = useMemo(() => subtypeOptions(cards, primaryValue), [cards, primaryValue]);
  const span = (n: number) => ({ gridColumn: `span ${compact ? 6 : n}` });

  const change = (f: FilterDef, value: string) => {
    if (f.key !== primary) return onChange({ ...filters, [f.key]: value });
    // A new category drops the filters that only make sense inside the previous one.
    const kept = Object.fromEntries(
      game.filters.filter((o) => o.independent).map((o) => [o.key, filters[o.key] ?? '']),
    );
    onChange({ ...kept, [f.key]: value });
  };

  return (
    <>
      {game.filters.map((f) => {
        const gated = !!primary && f.key !== primary && !f.independent && !primaryValue;
        const width = f.span ?? (f.key === primary ? 6 : 4);
        return (
          <div key={f.key} style={{ display: 'contents' }}>
            <div className="field" style={span(width)}>
              <span>{f.label}</span>
              {f.kind === 'text' ? (
                <input
                  aria-label={f.label}
                  placeholder="any"
                  disabled={gated}
                  value={filters[f.key] ?? ''}
                  onChange={(e) => change(f, e.target.value)}
                />
              ) : f.kind === 'colors' ? (
                <ColorPicker
                  def={f}
                  options={valuesOf(f)}
                  value={filters[f.key] ?? ''}
                  onChange={(value) => change(f, value)}
                />
              ) : (
                <Select
                  ariaLabel={f.label}
                  value={filters[f.key] ?? ''}
                  disabled={gated}
                  onChange={(value) => change(f, value)}
                  options={toSelectOptions(valuesOf(f))}
                />
              )}
            </div>
            {f.key === primary && subcategories === 'select' && (
              <div className="field" style={span(6)}>
                <span>Subcategory</span>
                <Select
                  ariaLabel="Subcategory"
                  value={filters.subtype ?? ''}
                  disabled={!primaryValue}
                  onChange={(value) => onChange({ ...filters, subtype: value })}
                  options={toSelectOptions(primaryValue ? subtypes : [])}
                />
              </div>
            )}
            {f.key === primary && subcategories === 'search' && (
              <div className="field" style={span(3)}>
                <span>Subtype</span>
                <input
                  aria-label="Subtype"
                  placeholder="any"
                  list={listId}
                  value={filters.subtypeText ?? ''}
                  onChange={(e) => onChange({ ...filters, subtypeText: e.target.value })}
                />
                <datalist id={listId}>
                  {subtypes.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
