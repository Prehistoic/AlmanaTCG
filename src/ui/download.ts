import { isDesktop } from '../update/updater';
import { dialogs } from './dialog';

/** Replaces the characters that file systems do not accept in a file name. */
export const safeFileName = (name: string): string =>
  name.replace(/[\\/:*?"<>|]/g, '_').trim() || 'download';

/**
 * Saves text as a file and returns where it went (undefined when cancelled or failed).
 * The desktop app asks where to save, starting in the user's downloads folder; a browser
 * downloads the file the usual way.
 */
export async function download(
  filename: string,
  content: string,
  mime = 'text/plain',
): Promise<string | undefined> {
  const name = safeFileName(filename);
  if (!isDesktop()) {
    downloadInBrowser(name, content, mime);
    return name;
  }
  try {
    const [{ save }, { writeTextFile }, { downloadDir, join }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
      import('@tauri-apps/api/path'),
    ]);
    const path = await save({ defaultPath: await join(await downloadDir(), name) });
    if (!path) return undefined;
    await writeTextFile(path, content);
    return path;
  } catch (e) {
    await dialogs.alert({
      title: 'Could not save the file',
      message: e instanceof Error ? e.message : String(e),
    });
    return undefined;
  }
}

/** The blob lives a while after the click: a webview reads it asynchronously. */
function downloadInBrowser(name: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
