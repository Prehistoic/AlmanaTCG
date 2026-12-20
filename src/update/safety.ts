import type { KV } from '../storage/kv';
import { readSavedState } from '../store/migrate';
import type { PersistedState } from '../store/model';

export const STATE_KEY = 'state';
export const BACKUP_KEY = 'update-backup';
const FAILED_KEY = 'state:failed-update';

interface UpdateBackup {
  /** App version the backup was taken from. */
  fromVersion: string;
  createdAt: number;
  state: unknown;
}

/** Copies the saved state aside before an update is installed. Throws if the copy cannot be made. */
export async function backupBeforeUpdate(kv: KV, fromVersion: string): Promise<void> {
  const state = await kv.get<unknown>(STATE_KEY);
  if (state === undefined) return;
  const backup: UpdateBackup = { fromVersion, createdAt: Date.now(), state };
  await kv.set(BACKUP_KEY, backup);
}

/** Drops the backup: called once the app has started and read its data successfully. */
export const clearBackup = (kv: KV): Promise<void> => kv.remove(BACKUP_KEY);

/**
 * When the saved state cannot be read right after an update, puts the pre-update backup back
 * (the unreadable data is kept under another key, never deleted). Returns the restored state,
 * or undefined when there is no usable backup.
 */
export async function restoreAfterFailedUpdate(kv: KV): Promise<PersistedState | undefined> {
  const backup = await kv.get<UpdateBackup>(BACKUP_KEY);
  if (!backup) return undefined;
  const result = readSavedState(backup.state);
  if (!result.ok) return undefined;
  const failed = await kv.get<unknown>(STATE_KEY);
  if (failed !== undefined) await kv.set(FAILED_KEY, failed);
  await kv.set(STATE_KEY, backup.state);
  return result.data;
}

/**
 * Installs an update safely: back up the data first (no backup, no install), then install and
 * restart. A failed install leaves the data and the backup in place and throws.
 */
export async function runUpdate(opts: {
  kv: KV;
  version: string;
  install(): Promise<void>;
  relaunch(): Promise<void>;
}): Promise<void> {
  try {
    await backupBeforeUpdate(opts.kv, opts.version);
  } catch (e) {
    throw new Error(
      `Could not back up your data, so the update was not installed: ${e instanceof Error ? e.message : String(e)}`,
      { cause: e },
    );
  }
  await opts.install();
  await opts.relaunch();
}
