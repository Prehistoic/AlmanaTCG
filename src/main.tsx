import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { setKV } from './storage/kv';

// No browser context menu (Inspect, Reload...) in the app; text fields keep theirs for copy and paste.
window.addEventListener('contextmenu', (e) => {
  const target = e.target;
  const editable = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
  if (!editable) e.preventDefault();
});

async function start() {
  // Inside the Tauri shell data lives in a SQLite file; in a plain browser it falls back to IndexedDB.
  if ('__TAURI_INTERNALS__' in window) {
    document.documentElement.classList.add('desktop');
    // WebKitGTK renders a transparent window slowly, so on Linux the window is opaque and square.
    if (navigator.userAgent.includes('Linux')) document.documentElement.classList.add('linux');
    const { SqliteKV } = await import('./storage/sqlite');
    setKV(new SqliteKV());
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
