import { useMemo, useState } from 'react';
import { deckExportFiles } from '../core/deckExport';
import { zip } from '../core/zip';
import type { CardIndex, GameModule } from '../games/types';
import type { Deck, Group } from '../store/model';
import { CheckList } from './CollectionExportDialog';
import { Modal } from './dialog';
import { download } from './download';

/** Chooses the groups and the format of a deck export, then saves the decks as a ZIP file. */
export function DecksExportDialog({
  game,
  index,
  decks,
  groups,
  onClose,
}: {
  game: GameModule;
  index: CardIndex;
  decks: readonly Deck[];
  groups: readonly Group[];
  onClose(): void;
}) {
  const groupOptions = useMemo(() => groups.map((g) => ({ value: g.id, label: g.name })), [groups]);
  const [selected, setSelected] = useState(() => new Set(groups.map((g) => g.id)));
  const [formatId, setFormatId] = useState(game.formats[0]?.id ?? '');
  const format = game.formats.find((f) => f.id === formatId);

  const files = useMemo(
    () => (format ? deckExportFiles(decks, groups, selected, format, index) : []),
    [decks, groups, selected, format, index],
  );

  const submit = async () => {
    const saved = await download(`decks-${game.id}.zip`, zip(files), 'application/zip');
    if (saved) onClose();
  };

  return (
    <Modal title="Export decks to a ZIP file" onClose={onClose} width={440}>
      {groups.length > 0 && (
        <CheckList
          title="Groups"
          options={groupOptions}
          checked={selected}
          onChange={setSelected}
        />
      )}
      <label className="row">
        Format{' '}
        <select value={formatId} onChange={(e) => setFormatId(e.target.value)} aria-label="Format">
          {game.formats.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <span className="muted" role="status">
        {files.length} {files.length === 1 ? 'deck' : 'decks'} will be exported
      </span>
      <div className="modal-actions">
        <button onClick={onClose}>Cancel</button>
        <button className="primary" disabled={files.length === 0} onClick={() => void submit()}>
          Export
        </button>
      </div>
    </Modal>
  );
}
