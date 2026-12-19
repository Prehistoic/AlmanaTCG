import { useEffect } from 'react';
import { getGame } from '../games/registry';
import { useStore } from '../store/store';
import { useGameCards } from './common';
import { BuilderIcon, CartIcon, CollectionIcon, DecksIcon } from './icons';

export function Hub({ gameId }: { gameId: string }) {
  const game = getGame(gameId);
  const navigate = useStore((s) => s.navigate);
  const checkUpdate = useStore((s) => s.checkUpdate);
  const cards = useGameCards(gameId);
  const ready = cards.status === 'ready';
  useEffect(() => {
    if (ready) void checkUpdate(gameId);
  }, [ready, gameId, checkUpdate]);
  const dbStatus =
    cards.status === 'loading' || cards.status === 'syncing'
      ? 'Downloading the card database…'
      : cards.status === 'error'
        ? `Card database unavailable: ${cards.error ?? 'unknown error'}`
        : cards.syncedAt
          ? `Card database: ${cards.cards.length} cards, updated ${new Date(cards.syncedAt).toLocaleDateString()}`
          : '';
  const items = [
    {
      icon: <DecksIcon />,
      title: 'Decks',
      text: 'Browse and organise your decks',
      go: () => navigate({ name: 'decks', game: gameId }),
    },
    {
      icon: <BuilderIcon />,
      title: 'Deck builder',
      text: 'Create a new deck',
      go: () => navigate({ name: 'builder', game: gameId, deckId: null }),
    },
    {
      icon: <CollectionIcon />,
      title: 'Collection',
      text: 'Cards you own, with rarities',
      go: () => navigate({ name: 'collection', game: gameId }),
    },
    {
      icon: <CartIcon />,
      title: 'Buy list',
      text: 'What is missing for your decks',
      go: () => navigate({ name: 'buylist', game: gameId }),
    },
  ];
  return (
    <div className="app">
      <div className="content">
        <div className="page">
          <div className="row" style={{ marginBottom: 24 }}>
            <button onClick={() => navigate({ name: 'home' })}>← Games</button>
            <h1>{game.name}</h1>
            <span className="muted" style={{ marginLeft: 12 }}>
              {dbStatus}
            </span>
          </div>
          <div className="hub-grid">
            {items.map((i) => (
              <div key={i.title} className="hub-tile" onClick={i.go}>
                <span className="ico">{i.icon}</span>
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
