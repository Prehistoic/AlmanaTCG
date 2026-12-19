import { useEffect, type ReactNode } from 'react';
import { getGame } from '../games/registry';
import { rarityDef, type Card, type GameModule } from '../games/types';
import { BuilderIcon, CartIcon, CollectionIcon, DecksIcon } from './icons';
import { emptyCards, useStore, type CardsState, type Route } from '../store/store';

const EMPTY_CARDS = emptyCards();

export function RarityBadge({ game, code }: { game: GameModule; code: string }) {
  const def = rarityDef(game, code);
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
  return state ?? EMPTY_CARDS;
}

/** The four screens of a game: used by the hub tiles and the top bar tabs. */
export const SCREENS: {
  name: Route['name'];
  label: string;
  text: string;
  icon: ReactNode;
  route(game: string): Route;
}[] = [
  {
    name: 'decks',
    label: 'Decks',
    text: 'Browse and organise your decks',
    icon: <DecksIcon />,
    route: (game) => ({ name: 'decks', game }),
  },
  {
    name: 'builder',
    label: 'Deck builder',
    text: 'Create a new deck',
    icon: <BuilderIcon />,
    route: (game) => ({ name: 'builder', game, deckId: null }),
  },
  {
    name: 'collection',
    label: 'Collection',
    text: 'Cards you own, with rarities',
    icon: <CollectionIcon />,
    route: (game) => ({ name: 'collection', game }),
  },
  {
    name: 'buylist',
    label: 'Buy List',
    text: 'What is missing for your decks',
    icon: <CartIcon />,
    route: (game) => ({ name: 'buylist', game }),
  },
];

/** One line describing the state of a game's card database. */
export function dbStatusText(cards: CardsState): string {
  if (cards.status === 'loading' || cards.status === 'syncing')
    return 'Downloading the card database…';
  if (cards.status === 'error')
    return `Card database unavailable: ${cards.error ?? 'unknown error'}`;
  if (cards.syncedAt)
    return `Card database: ${cards.cards.length} cards, updated ${new Date(cards.syncedAt).toLocaleDateString()}`;
  return '';
}

/** Page chrome for game screens; also gates on the card database being available. */
export function GameShell({
  gameId,
  active,
  children,
}: {
  gameId: string;
  active: Route['name'];
  children: (cards: CardsState) => ReactNode;
}) {
  const game = getGame(gameId);
  const navigate = useStore((s) => s.navigate);
  const syncCards = useStore((s) => s.syncCards);
  const loadCards = useStore((s) => s.loadCards);
  const cards = useGameCards(gameId);
  const busy = cards.status === 'loading' || cards.status === 'syncing';
  const blocked = cards.cards.length === 0;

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
          {SCREENS.map((t) => (
            <button
              key={t.name}
              className={`tab ${active === t.name ? 'active' : ''}`}
              onClick={() => navigate(t.route(gameId))}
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
