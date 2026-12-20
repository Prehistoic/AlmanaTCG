import { useId, useMemo } from 'react';
import { Select } from './Select';
import { filterOptions, MULTI, onlyKey, subtypeOptions } from '../games/search';
import type { Card, FilterDef, GameModule } from '../games/types';

/** "(All)" then the values, with "Other" last whatever its alphabetical place. */
const toSelectOptions = (values: string[]) => [
  { value: '', label: '(All)' },
  ...[...values.filter((v) => v !== 'Other'), ...values.filter((v) => v === 'Other')].map((v) => ({
    value: v,
    label: v,
  })),
];

const COLOR_SWATCHES: Record<string, string> = {
  white: '#f4f1e4',
  blue: '#3b82f6',
  black: '#1c1c22',
  red: '#e5484d',
  green: '#22a55b',
  yellow: '#f5c518',
  purple: '#a259e6',
  colorless: '#9ca3af',
  // Riftbound domains
  fury: '#e0262b',
  body: '#f28c28',
  mind: '#3b82f6',
  calm: '#3dc56b',
  chaos: '#a259e6',
  order: '#f5c518',
  // Pokémon energy types
  // Star Wars: Unlimited aspects
  vigilance: '#3b82f6',
  command: '#22a55b',
  aggression: '#e0262b',
  cunning: '#f5c518',
  villainy: '#1c1c22',
  heroism: '#f4f1e4',
  grass: '#4caf50',
  fire: '#ef5350',
  water: '#42a5f5',
  lightning: '#fdd835',
  psychic: '#ab47bc',
  fighting: '#a1613a',
  darkness: '#2b2b33',
  metal: '#90a4ae',
  dragon: '#c9a227',
  fairy: '#f48fb1',
};

const pickedColors = (value: string | undefined): string[] =>
  value ? value.split(MULTI).filter(Boolean) : [];

/** A row of colour buttons; a click picks or drops a colour, and at the limit the oldest pick goes. */
function ColorPicker({
  def,
  options,
  value,
  only,
  onChange,
  onOnly,
}: {
  def: FilterDef;
  options: string[];
  value: string;
  only: boolean;
  onChange(value: string): void;
  onOnly(only: boolean): void;
}) {
  const picked = pickedColors(value);
  const toggle = (color: string) => {
    if (picked.includes(color)) return onChange(picked.filter((c) => c !== color).join(MULTI));
    const next = [...picked, color];
    const max = def.max ?? options.length;
    onChange(next.slice(Math.max(0, next.length - max)).join(MULTI));
  };
  return (
    <div className="color-picker" role="group" aria-label={def.label}>
      {options.map((color) => (
        <button
          key={color}
          type="button"
          className={`swatch ${picked.includes(color) ? 'on' : ''}`}
          style={{ backgroundColor: COLOR_SWATCHES[color.toLowerCase()] ?? '#777' }}
          title={color}
          aria-label={color}
          aria-pressed={picked.includes(color)}
          onClick={() => toggle(color)}
        />
      ))}
      {(def.max ?? options.length) > 1 && (
        <label
          className="only-toggle"
          title="Only cards of exactly the chosen colours, not combinations with others"
        >
          <input
            type="checkbox"
            checked={only}
            disabled={picked.length === 0}
            onChange={(e) => onOnly(e.target.checked)}
          />
          only
        </label>
      )}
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
  const valueLists = useMemo(() => {
    const found = filterOptions(
      cards,
      game.filters.map((filter) => filter.key),
    );
    return Object.fromEntries(
      game.filters.map((filter) => [filter.key, filter.options ?? found[filter.key] ?? []]),
    );
  }, [cards, game]);
  const selectOptions = useMemo(
    () => Object.fromEntries(Object.entries(valueLists).map(([k, v]) => [k, toSelectOptions(v)])),
    [valueLists],
  );
  const excluded = !!game.subcategoryExcludedFor?.some(
    (c) => c.toLowerCase() === primaryValue.toLowerCase(),
  );
  const subtypes = useMemo(
    () => (subcategories === 'none' ? [] : subtypeOptions(cards, primaryValue)),
    [cards, primaryValue, subcategories],
  );
  const subtypeSelectOptions = useMemo(
    () => toSelectOptions(primaryValue ? subtypes : []),
    [primaryValue, subtypes],
  );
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
                  options={valueLists[f.key]}
                  value={filters[f.key] ?? ''}
                  only={!!filters[onlyKey(f.key)]}
                  onChange={(value) => change(f, value)}
                  onOnly={(only) => onChange({ ...filters, [onlyKey(f.key)]: only ? '1' : '' })}
                />
              ) : (
                <Select
                  ariaLabel={f.label}
                  value={filters[f.key] ?? ''}
                  disabled={gated}
                  onChange={(value) => change(f, value)}
                  options={selectOptions[f.key]}
                />
              )}
            </div>
            {f.key === primary && subcategories === 'select' && (
              <div className="field" style={span(6)}>
                <span>Subcategory</span>
                <Select
                  ariaLabel="Subcategory"
                  value={filters.subtype ?? ''}
                  disabled={!primaryValue || excluded}
                  onChange={(value) => onChange({ ...filters, subtype: value })}
                  options={subtypeSelectOptions}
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
                  disabled={!primaryValue}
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
