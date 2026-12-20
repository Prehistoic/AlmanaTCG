import { useRef, useState } from 'react';
import { loadState } from '../store/migrate';
import { useStore } from '../store/store';
import { confirmDanger, dialogs, Modal } from './dialog';
import { download } from './download';
import { Dropdown } from './Dropdown';
import { openExternal } from './external';
import { checkNow } from './updates';

export const REPO_URL = 'https://github.com/Prehistoic/AlmanaTCG';

export function MenuBar() {
  const data = useStore((s) => s.data);
  const update = useStore((s) => s.update);
  const fileRef = useRef<HTMLInputElement>(null);
  const [about, setAbout] = useState(false);
  const [updateStatus, setUpdateStatus] = useState('');

  const restore = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const restored = loadState(parsed);
      if (!restored) throw new Error('This file is not an AlmanaTCG backup.');
      const ok = await confirmDanger(
        'Restore backup',
        'This replaces all current decks, groups and collection with the content of the backup.',
        'Replace everything',
      );
      if (ok) update(() => restored);
    } catch (e) {
      await dialogs.alert({
        title: 'Could not restore backup',
        message: e instanceof Error ? e.message : String(e),
      });
    }
  };

  return (
    <>
      <Dropdown label="Backup ▾">
        {(close) => (
          <>
            <button
              onClick={() => {
                close();
                void download(
                  'almanatcg-backup.json',
                  JSON.stringify(data, null, 2),
                  'application/json',
                );
              }}
            >
              Export backup
            </button>
            <button
              onClick={() => {
                close();
                fileRef.current?.click();
              }}
            >
              Restore backup…
            </button>
          </>
        )}
      </Dropdown>
      <button onClick={() => setAbout(true)}>About</button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void restore(f);
          e.target.value = '';
        }}
      />
      {about && (
        <Modal title="About AlmanaTCG" onClose={() => setAbout(false)} width={440}>
          <p className="modal-message">
            Build decks for several trading card games, track the cards you own and see what you
            still need to buy.
          </p>
          <div className="about-grid">
            <span className="muted">Version</span>
            <span>{__APP_VERSION__}</span>
            <span className="muted">Repository</span>
            <a
              href={REPO_URL}
              onClick={(e) => {
                e.preventDefault();
                void openExternal(REPO_URL);
              }}
            >
              {REPO_URL.replace('https://', '')}
            </a>
            <span className="muted">Card data</span>
            <span>YGOPRODeck (Yu-Gi-Oh!), Lorcast (Lorcana), MarvelCDB (Marvel Champions)</span>
          </div>
          {updateStatus && <p className="hint">{updateStatus}</p>}
          <div className="modal-actions">
            <button onClick={() => void checkNow().then(setUpdateStatus)}>Check for updates</button>
            <div className="grow" />
            <button className="primary" onClick={() => setAbout(false)}>
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
