import { afterEach, describe, expect, it, vi } from 'vitest';
import { download, safeFileName } from './download';

const desktop = vi.hoisted(() => ({
  save: vi.fn(),
  writeTextFile: vi.fn(),
  downloadDir: vi.fn(),
  join: vi.fn(),
  homeDir: vi.fn(),
  alert: vi.fn(),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: desktop.save }));
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: desktop.writeTextFile }));
vi.mock('@tauri-apps/api/path', () => ({
  downloadDir: desktop.downloadDir,
  homeDir: desktop.homeDir,
  join: desktop.join,
}));
vi.mock('./dialog', () => ({ dialogs: { alert: desktop.alert } }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('safeFileName', () => {
  it('replaces characters that are not allowed in file names', () => {
    expect(safeFileName('my/deck: v2?.ydk')).toBe('my_deck_ v2_.ydk');
    expect(safeFileName('  ')).toBe('download');
  });
});

describe('download in a browser', () => {
  it('attaches the link, clicks it, and revokes the blob only later so it can be read', async () => {
    vi.useFakeTimers();
    const events: string[] = [];
    const anchor = {
      href: '',
      download: '',
      click: () => events.push('click'),
      remove: () => events.push('remove'),
    };
    vi.stubGlobal('window', {});
    vi.stubGlobal('document', {
      createElement: () => anchor,
      body: { append: () => events.push('append') },
    });
    const revoke = vi.fn(() => events.push('revoke'));
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: revoke });

    await expect(download('a.csv', 'x', 'text/csv')).resolves.toBe('a.csv');

    expect(anchor).toMatchObject({ href: 'blob:x', download: 'a.csv' });
    expect(events).toEqual(['append', 'click', 'remove']);
    vi.runAllTimers();
    expect(events).toEqual(['append', 'click', 'remove', 'revoke']);
  });
});

describe('download in the desktop app', () => {
  const setup = () => {
    vi.stubGlobal('window', { __TAURI_INTERNALS__: {} });
    desktop.downloadDir.mockResolvedValue('/home/u/Downloads');
    desktop.join.mockImplementation(async (...p: string[]) => p.join('/'));
  };

  it('opens a save dialog in the downloads folder and writes the chosen file', async () => {
    setup();
    desktop.save.mockResolvedValue('/somewhere/else/t.csv');
    await expect(download('t.csv', 'a,b', 'text/csv')).resolves.toBe('/somewhere/else/t.csv');
    expect(desktop.save).toHaveBeenCalledWith(
      expect.objectContaining({ defaultPath: '/home/u/Downloads/t.csv' }),
    );
    expect(desktop.writeTextFile).toHaveBeenCalledWith('/somewhere/else/t.csv', 'a,b');
  });

  it('starts in the home folder when the system has no downloads folder (unknown path)', async () => {
    setup();
    desktop.downloadDir.mockRejectedValue('unknown path');
    desktop.homeDir.mockResolvedValue('/home/u');
    desktop.save.mockResolvedValue('/home/u/t.csv');
    await expect(download('t.csv', 'a')).resolves.toBe('/home/u/t.csv');
    expect(desktop.save).toHaveBeenCalledWith(
      expect.objectContaining({ defaultPath: '/home/u/t.csv' }),
    );
  });

  it('still opens the dialog with just the file name when no folder is known', async () => {
    setup();
    desktop.downloadDir.mockRejectedValue('unknown path');
    desktop.homeDir.mockRejectedValue('unknown path');
    desktop.save.mockResolvedValue('/tmp/t.csv');
    await expect(download('t.csv', 'a')).resolves.toBe('/tmp/t.csv');
    expect(desktop.save).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: 't.csv' }));
  });

  it('writes nothing when the dialog is cancelled', async () => {
    setup();
    desktop.save.mockResolvedValue(null);
    await expect(download('t.csv', 'a,b')).resolves.toBeUndefined();
    expect(desktop.writeTextFile).not.toHaveBeenCalled();
  });

  it('reports a failed write instead of failing silently', async () => {
    setup();
    desktop.save.mockResolvedValue('/ro/t.csv');
    desktop.writeTextFile.mockRejectedValue(new Error('read-only'));
    await expect(download('t.csv', 'a')).resolves.toBeUndefined();
    expect(desktop.alert).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('read-only') }),
    );
  });
});
