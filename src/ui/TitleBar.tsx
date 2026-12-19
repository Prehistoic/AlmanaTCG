import { getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect, useState } from 'react';

/** Tracks whether the desktop window is maximized (also reacts to OS-driven changes). */
export function useMaximized(): boolean {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    const win = getCurrentWindow();
    let alive = true;
    const refresh = () => void win.isMaximized().then((m) => alive && setMaximized(m));
    refresh();
    const unlisten = win.onResized(refresh);
    return () => {
      alive = false;
      void unlisten.then((f) => f());
    };
  }, []);
  return maximized;
}

const icon = {
  width: 10,
  height: 10,
  viewBox: '0 0 10 10',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1,
  'aria-hidden': true,
} as const;

/** Custom window bar (the native frame is disabled in the desktop shell). */
export function TitleBar({ maximized }: { maximized: boolean }) {
  const win = getCurrentWindow();
  return (
    <div className="titlebar" data-tauri-drag-region>
      <img
        className="titlebar-logo"
        src="/logo.svg"
        alt=""
        draggable={false}
        data-tauri-drag-region
      />
      <span className="titlebar-name" data-tauri-drag-region>
        AlmanaTCG
      </span>
      <div className="titlebar-buttons">
        <button title="Minimize" aria-label="Minimize" onClick={() => void win.minimize()}>
          <svg {...icon}>
            <path d="M1 5.5h8" />
          </svg>
        </button>
        <button
          title={maximized ? 'Restore' : 'Maximize'}
          aria-label={maximized ? 'Restore' : 'Maximize'}
          onClick={() => void win.toggleMaximize()}
        >
          {maximized ? (
            <svg {...icon}>
              <path d="M2.5 3.5h5v5h-5zM3.5 3.5v-1.5h5v5h-1.5" />
            </svg>
          ) : (
            <svg {...icon}>
              <rect x="1.5" y="1.5" width="7" height="7" />
            </svg>
          )}
        </button>
        <button className="close" title="Close" aria-label="Close" onClick={() => void win.close()}>
          <svg {...icon}>
            <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
