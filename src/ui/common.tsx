import { useEffect, type ReactNode } from 'react';
import { getGame } from '../games/registry';
import type { Card, GameModule } from '../games/types';
import { useStore, type CardsState, type Route } from '../store/store';

export function RarityBadge({ game, code }: { game: GameModule; code: string }) {
  const def = game.rarities.find((r) => r.code === code);
  return (
    <span className="rar" style={{ background: def?.color ?? '#888' }} title={def?.name ?? code}>
      {code}
    </span>
  );
}

export function CardThumb({ card, className = 'thumb' }: { card?: Card; className?: string }) {
  if (!card) return <div className={className} />;
  return <img className={className} src={card.imageUrl} alt={card.name} loading="lazy" />;
}

export function useGameCards(gameId: string): CardsState {
  const loadCards = useStore((s) => s.loadCards);
  const state = useStore((s) => s.cards[gameId]);
  useEffect(() => {
    void loadCards(gameId);
  }, [gameId, loadCards]);
  return (
    state ?? {
      status: 'idle',
      cards: [],
      index: { byId: new Map(), byName: new Map(), byPasscode: new Map() },
    }
  );
}

const TABS: { label: string; make: (g: string) => Route; name: Route['name'] }[] = [
  { label: 'Decks', make: (g) => ({ name: 'decks', game: g }), name: 'decks' },
  {
    label: 'Deck builder',
    make: (g) => ({ name: 'builder', game: g, deckId: null }),
    name: 'builder',
  },
  { label: 'Collection', make: (g) => ({ name: 'collection', game: g }), name: 'collection' },
  { label: 'Buy list', make: (g) => ({ name: 'buylist', game: g }), name: 'buylist' },
];

/** Page chrome for game screens; also gates on the card database being available. */
export function GameShell({
  gameId,
  active,
  children,
  needsCards = true,
}: {
  gameId: string;
  active: Route['name'];
  children: (cards: CardsState) => ReactNode;
  needsCards?: boolean;
}) {
  const game = getGame(gameId);
  const navigate = useStore((s) => s.navigate);
  const syncCards = useStore((s) => s.syncCards);
  const loadCards = useStore((s) => s.loadCards);
  const cards = useGameCards(gameId);
  const busy = cards.status === 'loading' || cards.status === 'syncing';
  const blocked = needsCards && cards.cards.length === 0;

  return (
    <div className="app">
      <div className="topbar">
        <span className="brand" onClick={() => navigate({ name: 'home' })}>
          Home
        </span>
        <span className="muted">›</span>
        <b style={{ cursor: 'pointer' }} onClick={() => navigate({ name: 'hub', game: gameId })}>
          {game.name}
        </b>
        <div className="tabs">
          {TABS.map((t) => (
            <button
              key={t.label}
              className={`tab ${active === t.name ? 'active' : ''}`}
              onClick={() => navigate(t.make(gameId))}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="grow" />
        <span className="muted">
          {busy
            ? 'Syncing card database…'
            : cards.syncedAt
              ? `Cards: ${cards.cards.length} · ${new Date(cards.syncedAt).toLocaleDateString()}`
              : ''}
        </span>
        <button disabled={busy} onClick={() => void syncCards(gameId)}>
          Update cards
        </button>
      </div>
      <div className="content">
        {blocked ? (
          <div className="center">
            {busy ? (
              <>
                <h2>Downloading card database…</h2>
                <p className="muted">
                  One-time download (about 20 MB). It is cached locally afterwards.
                </p>
              </>
            ) : (
              <>
                <h2>Card database unavailable</h2>
                {cards.error && <p className="error">{cards.error}</p>}
                <button
                  className="primary"
                  onClick={() =>
                    void (cards.status === 'error' ? loadCards(gameId) : syncCards(gameId))
                  }
                >
                  Retry
                </button>
              </>
            )}
          </div>
        ) : (
          children(cards)
        )}
      </div>
    </div>
  );
}
