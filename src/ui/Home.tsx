import { useRef } from 'react';
import { games } from '../games/registry';
import { emptyState, isPersistedState } from '../store/model';
import { useStore } from '../store/store';
import { download } from './download';

export function Home() {
  const navigate = useStore((s) => s.navigate);
  const data = useStore((s) => s.data);
  const replaceAll = useStore((s) => s.replaceAll);
  const fileRef = useRef<HTMLInputElement>(null);

  const restore = async (file: File) => {
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isPersistedState(parsed)) throw new Error('Not an AlmanaTCG backup');
      if (confirm('Replace ALL current decks and collection with this backup?')) replaceAll({ ...emptyState(), ...parsed });
    } catch (e) {
      alert(`Could not restore backup: ${e instanceof Error ? e.message : e}`);
    }
  };

  return (
    <div className="app">
      <div className="content">
        <div className="page">
          <h1 style={{ marginBottom: 6 }}>AlmanaTCG</h1>
          <p className="muted" style={{ marginBottom: 24 }}>Choose a game to build decks, track your collection and plan purchases.</p>
          <div className="tiles">
            {games.map((g) => (
              <div
                key={g.id}
                className={`game-tile ${g.available ? '' : 'disabled'}`}
                style={{ background: g.artwork }}
                onClick={() => g.available && navigate({ name: 'hub', game: g.id })}
              >
                <span className="glyph">{g.glyph}</span>
                {!g.available && <span className="soon">Coming soon</span>}
                <h2>{g.name}</h2>
                <span>{g.tagline}</span>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 32 }}>
            <button onClick={() => download('almanatcg-backup.json', JSON.stringify(data, null, 2), 'application/json')}>
              Export backup
            </button>
            <button onClick={() => fileRef.current?.click()}>Restore backup…</button>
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
          </div>
        </div>
      </div>
    </div>
  );
}
