import { isDesktop } from '../update/updater';
import { dialogs } from './dialog';

/** Replaces the characters that file systems do not accept in a file name. */
export const safeFileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'download';

/**
 * Saves text or bytes as a file and returns where it went (undefined when cancelled or failed).
 * The desktop app asks where to save, starting in the user's downloads folder; a browser
 * downloads the file the usual way.
 */
export async function download(
  filename: string,
  content: string | Uint8Array<ArrayBuffer>,
  mime = 'text/plain',
): Promise<string | undefined> {
  const name = safeFileName(filename);
  if (!isDesktop()) {
    downloadInBrowser(name, content, mime);
    return name;
  }
  try {
    const [{ save }, { writeTextFile, writeFile }, paths] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
      import('@tauri-apps/api/path'),
    ]);
    const path = await save({ defaultPath: await startPath(paths, name) });
    if (!path) return undefined;
    if (typeof content === 'string') await writeTextFile(path, content);
    else await writeFile(path, content);
    return path;
  } catch (e) {
    await dialogs.alert({
      title: 'Could not save the file',
      message: e instanceof Error ? e.message : String(e),
    });
    return undefined;
  }
}

/**
 * Where the save dialog opens: the downloads folder, else the home folder. Some systems (a Linux
 * without user directories configured) have no downloads folder and fail with "unknown path";
 * then the dialog just opens where the system decides.
 */
async function startPath(paths: typeof import('@tauri-apps/api/path'), name: string) {
  for (const dir of [paths.downloadDir, paths.homeDir]) {
    try {
      return await paths.join(await dir(), name);
    } catch {
      // try the next folder
    }
  }
  return name;
}

/** The blob lives a while after the click: a webview reads it asynchronously. */
function downloadInBrowser(name: string, content: string | Uint8Array<ArrayBuffer>, mime: string) {
  const type = typeof content === 'string' ? `${mime};charset=utf-8` : mime;
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
