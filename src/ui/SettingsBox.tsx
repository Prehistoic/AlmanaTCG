import { COLLECTION_PAGE_SIZES } from '../store/model';
import { useStore } from '../store/store';
import { Select } from './Select';

/** The display settings shared by the Collection and the Buy list. */
export function SettingsBox() {
  const pageSize = useStore((s) => s.data.settings.collectionPageSize);
  const { setCollectionPageSize } = useStore.getState();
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
    </div>
  );
}
