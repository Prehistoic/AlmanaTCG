import { getCurrentWindow } from '@tauri-apps/api/window';

/** Custom window bar (the native frame is disabled in the desktop shell). */
export function TitleBar() {
  const win = getCurrentWindow();
  return (
    <div className="titlebar" data-tauri-drag-region onDoubleClick={() => void win.toggleMaximize()}>
      <img className="titlebar-logo" src="/logo.svg" alt="" data-tauri-drag-region />
      <span className="titlebar-name" data-tauri-drag-region>AlmanaTCG</span>
      <div className="titlebar-buttons">
        <button title="Minimize" aria-label="Minimize" onClick={() => void win.minimize()}>&#8211;</button>
        <button title="Maximize / restore" aria-label="Maximize" onClick={() => void win.toggleMaximize()}>&#9633;</button>
        <button className="close" title="Close" aria-label="Close" onClick={() => void win.close()}>&#10005;</button>
      </div>
    </div>
  );
}
