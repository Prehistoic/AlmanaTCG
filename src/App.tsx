import { useEffect } from 'react';
import { useStore, type Route } from './store/store';
import { Home } from './ui/Home';
import { Hub } from './ui/Hub';
import { Decks } from './ui/Decks';
import { DeckBuilder } from './ui/DeckBuilder';
import { Collection } from './ui/Collection';
import { BuyList } from './ui/BuyList';
import { TitleBar, useMaximized } from './ui/TitleBar';
import { DialogHost, dialogs } from './ui/dialog';
import { useStartupUpdate } from './ui/updates';

export default function App() {
  const route = useStore((s) => s.route);
  const loaded = useStore((s) => s.loaded);
  const init = useStore((s) => s.init);
  const dataError = useStore((s) => s.dataError);
  const restored = useStore((s) => s.restoredFromBackup);
  useEffect(() => {
    void init();
  }, [init]);

  useStartupUpdate(loaded && !dataError);
  useEffect(() => {
    if (restored)
      void dialogs.alert({
        title: 'Your data was restored',
        message:
          'After the update, your saved data could not be read by this version, so the backup taken just before the update was put back. The unreadable data was kept aside.',
      });
  }, [restored]);

  const desktop = '__TAURI_INTERNALS__' in window;
  return desktop ? (
    <DesktopShell route={route} loaded={loaded} />
  ) : (
    <Shell route={route} loaded={loaded} maximized />
  );
}

function DesktopShell(props: { route: Route; loaded: boolean }) {
  const maximized = useMaximized();
  return <Shell {...props} maximized={maximized} desktop />;
}

function Shell({
  route,
  loaded,
  maximized,
  desktop = false,
}: {
  route: Route;
  loaded: boolean;
  maximized: boolean;
  desktop?: boolean;
}) {
  const dataError = useStore((s) => s.dataError);
  return (
    <div className={`shell ${desktop ? 'desktop' : ''} ${maximized ? 'maximized' : ''}`}>
      {desktop && <TitleBar maximized={maximized} />}
      <div className="shell-body">
        {!loaded ? (
          <div className="center">Loading…</div>
        ) : dataError ? (
          <div className="center">
            <h2>Your data was not opened</h2>
            <p className="error">{dataError}</p>
            <p className="muted">
              Nothing was changed or deleted. Close the app to keep it as it is.
            </p>
          </div>
        ) : (
          screen(route)
        )}
      </div>
      <DialogHost />
    </div>
  );
}

function screen(route: Route) {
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
