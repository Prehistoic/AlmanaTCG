import type { CSSProperties } from 'react';
import {
  COLLECTION_PAGE_SIZES,
  ROW_SCALE_MAX,
  ROW_SCALE_MIN,
  ROW_SCALE_STEP,
} from '../store/model';
import { useStore } from '../store/store';
import { Select } from './Select';

/** The display settings shared by the Collection and the Buy list. */
export function SettingsBox() {
  const pageSize = useStore((s) => s.data.settings.collectionPageSize);
  const rowScale = useStore((s) => s.data.settings.rowScale);
  const { setCollectionPageSize, setRowScale } = useStore.getState();
  return (
    <div className="box settings-box">
      <h3>Settings</h3>
      <label className="field">
        <span>Cards per page</span>
        <Select
          value={String(pageSize)}
          onChange={(v) => setCollectionPageSize(Number(v))}
          ariaLabel="Cards per page"
          options={COLLECTION_PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
        />
      </label>
      <label className="field">
        <span>Row size: {rowScale}%</span>
        <input
          type="range"
          aria-label="Row size"
          min={ROW_SCALE_MIN}
          max={ROW_SCALE_MAX}
          step={ROW_SCALE_STEP}
          value={rowScale}
          onChange={(e) => setRowScale(e.target.valueAsNumber)}
          onDoubleClick={() => setRowScale(ROW_SCALE_MIN)}
        />
      </label>
    </div>
  );
}

/** Props for the list tables: the class and the CSS variable that scale the row content. */
export function useRowScaleProps(): { className: string; style: CSSProperties } {
  const percent = useStore((s) => s.data.settings.rowScale);
  return {
    className: 'rows-scaled',
    // React accepts custom properties at run time, but its style type does not list them.
    style: { '--row-scale': percent / 100 } as CSSProperties,
  };
}
