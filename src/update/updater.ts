import { getKV } from '../storage/kv';
import { runUpdate } from './safety';

export interface AvailableUpdate {
  version: string;
  notes?: string;
  /** Backs up the data, installs the update and restarts. Throws, changing nothing, on failure. */
  install(): Promise<void>;
}

export const isDesktop = (): boolean => '__TAURI_INTERNALS__' in window;

/** Asks the update server (the signed manifest of the latest release) for a newer version. */
export async function checkForUpdate(): Promise<AvailableUpdate | undefined> {
  if (!isDesktop()) return undefined;
  const { check } = await import('@tauri-apps/plugin-updater');
  const update = await check();
  if (!update) return undefined;
  return {
    version: update.version,
    notes: update.body,
    install: () =>
      runUpdate({
        kv: getKV(),
        version: __APP_VERSION__,
        install: () => update.downloadAndInstall(),
        relaunch: async () => (await import('@tauri-apps/plugin-process')).relaunch(),
      }),
  };
}
