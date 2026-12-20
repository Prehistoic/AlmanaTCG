import type { ReactNode } from 'react';
import { useStore } from '../store/store';

/** The bar shared by every screen: same height, spacing and style everywhere. */
export function TopBar({ children }: { children: ReactNode }) {
  return <div className="topbar">{children}</div>;
}

/** Back to the game picker; always on the right of the top bar of a game's screens. */
export function BackToGames() {
  const navigate = useStore((s) => s.navigate);
  return <button onClick={() => navigate({ name: 'home' })}>← Games</button>;
}
