import type { CSSProperties } from 'react';
import { COLLECTION_PAGE_SIZES, ROW_SCALES, SETTING_KEYS, type ListScreen } from '../store/model';
import { useStore } from '../store/store';
import { Select } from './Select';

/** The page size of a list screen. */
export const usePageSize = (screen: ListScreen): number =>
  useStore((s) => s.data.settings[SETTING_KEYS[screen].pageSize]);

const useRowScale = (screen: ListScreen): number =>
  useStore((s) => s.data.settings[SETTING_KEYS[screen].rowScale]);

/** The display settings of one list screen; each screen keeps its own values. */
export function SettingsBox({ screen }: { screen: ListScreen }) {
  const pageSize = usePageSize(screen);
  const rowScale = useRowScale(screen);
  const { setPageSize, setRowScale } = useStore.getState();
  return (
    <div className="box settings-box">
      <h3>Settings</h3>
      <label className="field">
        <span>Cards per page</span>
        <Select
          value={String(pageSize)}
          onChange={(v) => setPageSize(screen, Number(v))}
          ariaLabel="Cards per page"
          options={COLLECTION_PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))}
        />
      </label>
      <label className="field">
        <span>Row size</span>
        <Select
          value={String(rowScale)}
          onChange={(v) => setRowScale(screen, Number(v))}
          ariaLabel="Row size"
          options={ROW_SCALES.map((n) => ({ value: String(n), label: `${n}%` }))}
        />
      </label>
    </div>
  );
}

/** The CSS variable that scales the row content of a list table (class `rows-scaled`). */
export function useRowScaleStyle(screen: ListScreen): CSSProperties {
  const percent = useRowScale(screen);
  // React accepts custom properties at run time, but its style type does not list them.
  return { '--row-scale': percent / 100 } as CSSProperties;
}
