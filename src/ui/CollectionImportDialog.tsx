import { useRef, useState } from 'react';
import {
  collectionTemplateCsv,
  MAX_CSV_BYTES,
  parseCollectionCsv,
  type CsvRowError,
} from '../core/collectionCsv';
import type { Card, CardIndex, GameModule } from '../games/types';
import { useStore } from '../store/store';
import { Modal } from './dialog';
import { download } from './download';

interface Outcome {
  imported: number;
  copies: number;
  errors: CsvRowError[];
}

/** Imports owned cards from a CSV. The dialog stays open: failures are listed in it. */
export function CollectionImportDialog({
  game,
  cards,
  index,
  onClose,
}: {
  game: GameModule;
  cards: readonly Card[];
  index: CardIndex;
  onClose(): void;
}) {
  const [text, setText] = useState('');
  const [filename, setFilename] = useState<string | undefined>();
  const [fileError, setFileError] = useState('');
  const [outcome, setOutcome] = useState<Outcome | undefined>();
  const [over, setOver] = useState(false);
  const [savedTo, setSavedTo] = useState<string | undefined>();
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFile = async (file: File) => {
    setOutcome(undefined);
    if (file.size > MAX_CSV_BYTES) {
      setFileError('The file is too large to import.');
      return;
    }
    setText(await file.text());
    setFilename(file.name);
    setFileError('');
  };

  const submit = () => {
    try {
      const { entries, errors } = parseCollectionCsv(text, game, index);
      useStore.getState().addOwnedEntries(game.id, entries);
      setOutcome({
        imported: entries.length,
        copies: entries.reduce((n, e) => n + e.qty, 0),
        errors,
      });
      setFileError('');
      // Imported rows are cleared so importing twice cannot add them twice.
      setText('');
      setFilename(undefined);
    } catch (e) {
      setOutcome(undefined);
      setFileError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Modal title="Import collection from CSV" onClose={onClose} width={440}>
      <a
        href="#template"
        onClick={(e) => {
          e.preventDefault();
          void download(
            'collection-template.csv',
            collectionTemplateCsv(game, cards),
            'text/csv',
          ).then(setSavedTo);
        }}
      >
        Download the CSV template
      </a>
      {savedTo && <span className="hint">Template saved to {savedTo}</span>}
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
          rows={5}
          placeholder="Paste CSV content, or drop a .csv file"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFilename(undefined);
            setFileError('');
            setOutcome(undefined);
          }}
        />
      </div>
      {filename && <span className="hint">Loaded {filename}</span>}
      {fileError && <span className="error">{fileError}</span>}
      {outcome && (
        <div className="import-result" role="status">
          <span className={outcome.imported ? 'badge-ok' : 'muted'}>
            {outcome.imported} cards imported ({outcome.copies} copies)
          </span>
          {outcome.errors.length > 0 && (
            <>
              <span className="error">{outcome.errors.length} failed to load:</span>
              <ul className="import-errors">
                {outcome.errors.map((e) => (
                  <li key={e.row} className="error">
                    <b>{e.card}</b> – {e.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <div className="modal-actions">
        <button onClick={() => fileRef.current?.click()}>Open file…</button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadFile(f);
            e.target.value = '';
          }}
        />
        <div className="grow" />
        <button onClick={onClose}>{outcome ? 'Close' : 'Cancel'}</button>
        <button className="primary" disabled={!text.trim()} onClick={submit}>
          Import
        </button>
      </div>
    </Modal>
  );
}
