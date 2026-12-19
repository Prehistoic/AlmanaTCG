import { currentMonitor, cursorPosition, getCurrentWindow } from '@tauri-apps/api/window';
import { useEffect, useState } from 'react';

const SNAP_EDGE_PX = 8;
const SNAP_SETTLE_MS = 250;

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

/**
 * Where the OS offers no edge snapping for borderless windows (Linux), maximize the window when a title bar drag
 * ends with the cursor against the top edge of its monitor. Only drags that start on the title bar are considered,
 * so restoring or moving the window by other means never re-maximizes it. Dragging a maximized window down still
 * restores it (handled by the window manager).
 */
function useSnapToTop(maximized: boolean) {
  useEffect(() => {
    if (maximized) return;
    const win = getCurrentWindow();
    let armed = false;
    let moved = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (e.button !== 0 || !target.closest('.titlebar') || target.closest('.titlebar-buttons')) return;
      armed = true;
      moved = false;
    };
    const settle = async () => {
      if (!armed || !moved) return;
      armed = false;
      moved = false;
      try {
        const [cursor, monitor] = await Promise.all([cursorPosition(), currentMonitor()]);
        if (monitor && cursor.y <= monitor.position.y + SNAP_EDGE_PX * monitor.scaleFactor) await win.maximize();
      } catch (e) {
        console.warn('Snap-to-top unavailable on this display server', e);
      }
    };
    const unlisten = win.onMoved(() => {
      if (!armed) return;
      moved = true;
      clearTimeout(timer);
      timer = setTimeout(() => void settle(), SNAP_SETTLE_MS);
    });
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      clearTimeout(timer);
      void unlisten.then((f) => f());
    };
  }, [maximized]);
}

const icon = { width: 10, height: 10, viewBox: '0 0 10 10', fill: 'none', stroke: 'currentColor', strokeWidth: 1, 'aria-hidden': true } as const;

/** Custom window bar (the native frame is disabled in the desktop shell). */
export function TitleBar({ maximized }: { maximized: boolean }) {
  const win = getCurrentWindow();
  useSnapToTop(maximized);
  return (
    <div className="titlebar" data-tauri-drag-region>
      <img className="titlebar-logo" src="/logo.svg" alt="" draggable={false} data-tauri-drag-region />
      <span className="titlebar-name" data-tauri-drag-region>AlmanaTCG</span>
      <div className="titlebar-buttons">
        <button title="Minimize" aria-label="Minimize" onClick={() => void win.minimize()}>
          <svg {...icon}><path d="M1 5.5h8" /></svg>
        </button>
        <button title={maximized ? 'Restore' : 'Maximize'} aria-label={maximized ? 'Restore' : 'Maximize'} onClick={() => void win.toggleMaximize()}>
          {maximized ? (
            <svg {...icon}><path d="M2.5 3.5h5v5h-5zM3.5 3.5v-1.5h5v5h-1.5" /></svg>
          ) : (
            <svg {...icon}><rect x="1.5" y="1.5" width="7" height="7" /></svg>
          )}
        </button>
        <button className="close" title="Close" aria-label="Close" onClick={() => void win.close()}>
          <svg {...icon}><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" /></svg>
        </button>
      </div>
    </div>
  );
}
