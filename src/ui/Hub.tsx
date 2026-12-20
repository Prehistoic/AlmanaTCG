import { useEffect } from 'react';
import { getGame } from '../games/registry';
import { useStore } from '../store/store';
import { dbStatusText, SCREENS, useGameCards } from './common';
import { BackToGames, TopBar } from './TopBar';

export function Hub({ gameId }: { gameId: string }) {
  const game = getGame(gameId);
  const navigate = useStore((s) => s.navigate);
  const checkUpdate = useStore((s) => s.checkUpdate);
  const cards = useGameCards(gameId);
  const ready = cards.status === 'ready';
  useEffect(() => {
    if (ready) void checkUpdate(gameId);
  }, [ready, gameId, checkUpdate]);
  return (
    <div className="app">
      <TopBar>
        <BackToGames />
      </TopBar>
      <div className="content">
        <div className="page">
          <div className="row" style={{ marginBottom: 24 }}>
            <h1>{game.name}</h1>
            <span className="muted" style={{ marginLeft: 12 }}>
              {dbStatusText(cards)}
            </span>
          </div>
          <div className="hub-grid">
            {SCREENS.map((screen) => (
              <div
                key={screen.name}
                className="hub-tile"
                onClick={() => navigate(screen.route(gameId))}
              >
                <span className="ico">{screen.icon}</span>
                <h3>{screen.label}</h3>
                <span className="muted">{screen.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
