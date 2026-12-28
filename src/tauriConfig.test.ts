import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('tauri window', () => {
  // With Tauri's own drag-and-drop handler on (its default), Windows' WebView2 never delivers
  // DOM drag events: cards cannot be dragged in the deck builder and files cannot be dropped
  // on the import dialogs. Linux's WebKitGTK is not affected, which is why it went unnoticed.
  it('leaves drag and drop to the page', () => {
    const conf = JSON.parse(readFileSync(join(__dirname, '../src-tauri/tauri.conf.json'), 'utf8'));
    expect(conf.app.windows.length).toBeGreaterThan(0);
    for (const w of conf.app.windows) expect(w.dragDropEnabled).toBe(false);
  });
});
