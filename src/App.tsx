import { useEffect } from 'react';
import { useStore } from './store/store';
import { Home } from './ui/Home';
import { Hub } from './ui/Hub';
import { Decks } from './ui/Decks';
import { DeckBuilder } from './ui/DeckBuilder';
import { Collection } from './ui/Collection';
import { BuyList } from './ui/BuyList';

export default function App() {
  const route = useStore((s) => s.route);
  const loaded = useStore((s) => s.loaded);
  const init = useStore((s) => s.init);
  useEffect(() => {
    void init();
  }, [init]);

  if (!loaded) return <div className="center">Loading…</div>;
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'hub':
      return <Hub gameId={route.game} />;
    case 'decks':
      return <Decks gameId={route.game} />;
    case 'builder':
      return <DeckBuilder key={route.deckId ?? 'new'} gameId={route.game} deckId={route.deckId} />;
    case 'collection':
      return <Collection gameId={route.game} />;
    case 'buylist':
      return <BuyList gameId={route.game} />;
  }
}
