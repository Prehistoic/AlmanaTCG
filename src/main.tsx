import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { setKV } from './storage/kv';

async function start() {
  // Inside the Tauri shell data lives in a SQLite file; in a plain browser it falls back to IndexedDB.
  if ('__TAURI_INTERNALS__' in window) {
    document.documentElement.classList.add('desktop');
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
