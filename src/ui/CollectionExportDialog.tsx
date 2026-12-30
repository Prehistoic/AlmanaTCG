import { useMemo, useState } from 'react';
import { collectionExportRows, collectionToCsv, exportCategories } from '../core/collectionCsv';
import { hasRarities, type CardIndex, type GameModule } from '../games/types';
import { Modal } from './dialog';
import { download } from './download';

interface Option {
  value: string;
  label: string;
}

/** A titled list of checkboxes with "all" and "none" controls. */
export function CheckList({
  title,
  options,
  checked,
  onChange,
}: {
  title: string;
  options: readonly Option[];
  checked: ReadonlySet<string>;
  onChange(next: Set<string>): void;
}) {
  return (
    <fieldset className="export-list">
      <legend>{title}</legend>
      <div className="row">
        <button
          type="button"
          aria-label={`Select all ${title}`}
          onClick={() => onChange(new Set(options.map((o) => o.value)))}
        >
          All
        </button>
        <button
          type="button"
          aria-label={`Select none ${title}`}
          onClick={() => onChange(new Set())}
        >
          None
        </button>
      </div>
      {options.map((o) => (
        <label key={o.value} className="row">
          <input
            type="checkbox"
            checked={checked.has(o.value)}
            onChange={(e) => {
              const next = new Set(checked);
              if (e.target.checked) next.add(o.value);
              else next.delete(o.value);
              onChange(next);
            }}
          />{' '}
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Chooses which categories and rarities of the collection to export, then saves a CSV file. */
export function CollectionExportDialog({
  game,
  index,
  owned,
  targets,
  onClose,
}: {
  game: GameModule;
  index: CardIndex;
  owned: Record<string, Record<string, number>>;
  targets: Record<string, string>;
  onClose(): void;
}) {
  const withRarity = hasRarities(game);
  const categoryOptions = useMemo(
    () => exportCategories(game, index, owned).map((c) => ({ value: c, label: c || '(none)' })),
    [game, index, owned],
  );
  const rarityOptions = useMemo(
    () => game.rarities.map((r) => ({ value: r.code, label: `${r.code} – ${r.name}` })),
    [game],
  );
  const [categories, setCategories] = useState(() => new Set(categoryOptions.map((o) => o.value)));
  const [rarities, setRarities] = useState(() => new Set(rarityOptions.map((o) => o.value)));

  const rows = useMemo(
    () => collectionExportRows(game, index, owned, targets, { categories, rarities }),
    [game, index, owned, targets, categories, rarities],
  );

  const submit = async () => {
    const saved = await download(
      `collection-${game.id}.csv`,
      collectionToCsv(game, rows),
      'text/csv',
    );
    if (saved) onClose();
  };

  return (
    <Modal title="Export collection to CSV" onClose={onClose} width={440}>
      <CheckList
        title="Category"
        options={categoryOptions}
        checked={categories}
        onChange={setCategories}
      />
      {withRarity && (
        <CheckList
          title="Rarity"
          options={rarityOptions}
          checked={rarities}
          onChange={setRarities}
        />
      )}
      <span className="muted" role="status">
        {rows.length} {rows.length === 1 ? 'row' : 'rows'} will be exported
      </span>
      <div className="modal-actions">
        <button onClick={onClose}>Cancel</button>
        <button className="primary" disabled={rows.length === 0} onClick={() => void submit()}>
          Export
        </button>
      </div>
    </Modal>
  );
}
