import type { CSSProperties } from 'react';
import { games } from '../games/registry';
import { useStore } from '../store/store';
import { MenuBar } from './MenuBar';
import { TopBar } from './TopBar';

export function Home() {
  const navigate = useStore((s) => s.navigate);
  return (
    <div className="app">
      <TopBar>
        <b>Games</b>
        <div className="grow" />
        <MenuBar />
      </TopBar>
      <div className="content">
        <div className="page">
          <h1 style={{ marginBottom: 6 }}>AlmanaTCG</h1>
          <p className="muted" style={{ marginBottom: 24 }}>
            Choose a game to build decks, track your collection and plan purchases.
          </p>
          <div className="tiles">
            {games.map((g) => (
              <div
                key={g.id}
                className={`game-tile ${g.available ? '' : 'disabled'}`}
                style={
                  {
                    '--tile-image': `linear-gradient(to top, #000c 0%, #0000 55%), url(${g.image})`,
                  } as CSSProperties
                }
                onClick={() => g.available && navigate({ name: 'hub', game: g.id })}
              >
                {!g.available && <span className="soon">Coming soon</span>}
                <h2>{g.name}</h2>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
