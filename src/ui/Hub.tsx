import { getGame } from '../games/registry';
import { useStore } from '../store/store';

export function Hub({ gameId }: { gameId: string }) {
  const game = getGame(gameId);
  const navigate = useStore((s) => s.navigate);
  const items = [
    { ico: '🗂', title: 'Decks', text: 'Browse and organise your decks', go: () => navigate({ name: 'decks', game: gameId }) },
    { ico: '🛠', title: 'Deck builder', text: 'Create a new deck', go: () => navigate({ name: 'builder', game: gameId, deckId: null }) },
    { ico: '📚', title: 'Collection', text: 'Cards you own, with rarities', go: () => navigate({ name: 'collection', game: gameId }) },
    { ico: '🛒', title: 'Buy list', text: 'What is missing for your decks', go: () => navigate({ name: 'buylist', game: gameId }) },
  ];
  return (
    <div className="app">
      <div className="content">
        <div className="page">
          <div className="row" style={{ marginBottom: 24 }}>
            <button onClick={() => navigate({ name: 'home' })}>← Games</button>
            <h1>{game.name}</h1>
          </div>
          <div className="tiles">
            {items.map((i) => (
              <div key={i.title} className="hub-tile" onClick={i.go}>
                <span className="ico">{i.ico}</span>
                <h3>{i.title}</h3>
                <span className="muted">{i.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
