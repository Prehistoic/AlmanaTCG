import type { Group } from '../store/model';
import { Select } from './Select';

const NEW = '__new';

/** Group picker: "No group", the game's groups and optionally a "+ New group…" entry. */
export function GroupSelect({
  groups,
  value,
  onChange,
  onNew,
}: {
  groups: readonly Group[];
  value: string | null;
  onChange(groupId: string | null): void;
  /** When set, a "+ New group…" entry calls this instead of changing the value. */
  onNew?: () => void;
}) {
  return (
    <Select
      ariaLabel="Group"
      value={value ?? ''}
      onChange={(v) => (v === NEW ? onNew?.() : onChange(v || null))}
      options={[
        { value: '', label: 'No group' },
        ...groups.map((g) => ({ value: g.id, label: g.name })),
        ...(onNew ? [{ value: NEW, label: '+ New group…' }] : []),
      ]}
    />
  );
}
