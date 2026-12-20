import { useMemo, useRef, useState } from 'react';
import { parseImport } from '../games/import';
import type { CardIndex, GameModule, ImportResult } from '../games/types';
import { forGame } from '../store/model';
import { useStore } from '../store/store';
import { Modal } from './dialog';
import { GroupSelect } from './GroupSelect';

export interface ImportChoice {
  name: string;
  groupId: string | null;
}

/** Compact import dialog: paste a deck list or load a file (also accepts a dropped file). */
export function ImportDialog({
  game,
  index,
  defaultName = '',
  defaultGroupId = null,
  onClose,
  onImport,
}: {
  game: GameModule;
  index: CardIndex;
  defaultName?: string;
  defaultGroupId?: string | null;
  onClose(): void;
  onImport(result: ImportResult, choice: ImportChoice): void;
}) {
  const allGroups = useStore((s) => s.data.groups);
  const groups = useMemo(() => forGame(allGroups, game.id), [allGroups, game.id]);
  const [name, setName] = useState(defaultName);
  const [nameEdited, setNameEdited] = useState(false);
  const [groupId, setGroupId] = useState<string | null>(defaultGroupId);
  const [text, setText] = useState('');
  const [filename, setFilename] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const formatNames = game.formats.map((f) => f.label.replace(' (copy)', '')).join(', ');

  const loadFile = async (file: File) => {
    setText(await file.text());
    setFilename(file.name);
    if (!nameEdited) setName(file.name.replace(/\.[^.]+$/, ''));
    setError('');
  };

  const submit = () => {
    const result = parseImport(game, index, text, filename);
    if (!Object.keys(result.sections).length) {
      setError(`No cards could be recognised. Check the format (${formatNames}).`);
      return;
    }
    onImport(result, { name: name.trim(), groupId });
  };

  return (
    <Modal title="Import deck" onClose={onClose} width={380}>
      <div
        className={`drop-zone ${over ? 'over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files[0];
          if (f) void loadFile(f);
        }}
      >
        <textarea
          rows={6}
          placeholder={`Paste a deck list, or drop a file.${game.importExample ? `\n\nExample:\n${game.importExample}` : ''}`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFilename(undefined);
            setError('');
          }}
        />
      </div>
      {filename && <span className="hint">Loaded {filename}</span>}
      {error && <span className="error">{error}</span>}
      <label className="field">
        <span>Deck name</span>
        <input
          value={name}
          placeholder="Imported deck"
          onChange={(e) => {
            setName(e.target.value);
            setNameEdited(true);
          }}
        />
      </label>
      <div className="field">
        <span>Group</span>
        <GroupSelect groups={groups} value={groupId} onChange={setGroupId} />
      </div>
      <div className="modal-actions">
        <button onClick={() => fileRef.current?.click()}>Open file…</button>
        <input
          ref={fileRef}
          type="file"
          accept={game.formats.map((f) => `.${f.extension}`).join(',')}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadFile(f);
            e.target.value = '';
          }}
        />
        <div className="grow" />
        <button onClick={onClose}>Cancel</button>
        <button className="primary" disabled={!text.trim()} onClick={submit}>
          Import
        </button>
      </div>
    </Modal>
  );
}
