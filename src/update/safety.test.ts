import { describe, expect, it, vi } from 'vitest';
import type { KV } from '../storage/kv';
import { emptyState, type PersistedState } from '../store/model';
import {
  BACKUP_KEY,
  backupBeforeUpdate,
  clearBackup,
  restoreAfterFailedUpdate,
  runUpdate,
} from './safety';

function memoryKV(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial));
  const kv: KV = {
    get: async <T>(k: string) => data.get(k) as T | undefined,
    set: async (k, v) => void data.set(k, v),
    remove: async (k) => void data.delete(k),
  };
  return { kv, data };
}

const state = (name: string): PersistedState => ({
  ...emptyState(),
  groups: [{ id: 'g', game: 'yugioh', name }],
});

describe('backupBeforeUpdate', () => {
  it('stores a copy of the saved state with the version it came from', async () => {
    const { kv, data } = memoryKV({ state: state('mine') });
    await backupBeforeUpdate(kv, '0.2.1');
    expect(data.get(BACKUP_KEY)).toMatchObject({ fromVersion: '0.2.1', state: state('mine') });
  });

  it('writes nothing when there is no saved state yet', async () => {
    const { kv, data } = memoryKV();
    await backupBeforeUpdate(kv, '0.2.1');
    expect(data.has(BACKUP_KEY)).toBe(false);
  });
});

describe('restoreAfterFailedUpdate', () => {
  it('restores the backup when the saved state is unreadable and keeps the failed data aside', async () => {
    const failed = { version: 99, groups: 'broken' };
    const { kv, data } = memoryKV({
      state: failed,
      [BACKUP_KEY]: { fromVersion: '0.2.1', createdAt: 1, state: state('mine') },
    });
    const restored = await restoreAfterFailedUpdate(kv);
    expect(restored).toEqual(state('mine'));
    expect(data.get('state')).toEqual(state('mine'));
    expect(data.get('state:failed-update')).toEqual(failed);
  });

  it('does nothing without a backup, or when the backup is itself unreadable', async () => {
    const failed = { version: 99 };
    const none = memoryKV({ state: failed });
    expect(await restoreAfterFailedUpdate(none.kv)).toBeUndefined();
    expect(none.data.get('state')).toEqual(failed);

    const bad = memoryKV({ state: failed, [BACKUP_KEY]: { state: { version: 98 } } });
    expect(await restoreAfterFailedUpdate(bad.kv)).toBeUndefined();
    expect(bad.data.get('state')).toEqual(failed);
  });
});

describe('clearBackup', () => {
  it('removes the backup once the app has started', async () => {
    const { kv, data } = memoryKV({ [BACKUP_KEY]: { state: state('x') } });
    await clearBackup(kv);
    expect(data.has(BACKUP_KEY)).toBe(false);
  });
});

describe('runUpdate', () => {
  it('backs up, then downloads and installs, then restarts', async () => {
    const { kv, data } = memoryKV({ state: state('mine') });
    const order: string[] = [];
    await runUpdate({
      kv,
      version: '0.2.1',
      install: async () =>
        void order.push(data.has(BACKUP_KEY) ? 'install-after-backup' : 'install'),
      relaunch: async () => void order.push('relaunch'),
    });
    expect(order).toEqual(['install-after-backup', 'relaunch']);
    expect(data.has(BACKUP_KEY)).toBe(true); // kept until the new version starts
  });

  it('does not install when the backup fails', async () => {
    const { kv } = memoryKV({ state: state('mine') });
    kv.set = async () => {
      throw new Error('disk full');
    };
    const install = vi.fn();
    await expect(runUpdate({ kv, version: '0.2.1', install, relaunch: vi.fn() })).rejects.toThrow(
      /back up/i,
    );
    expect(install).not.toHaveBeenCalled();
  });

  it('keeps data and backup, and does not restart, when the install fails (bad signature, offline)', async () => {
    const { kv, data } = memoryKV({ state: state('mine') });
    const relaunch = vi.fn();
    await expect(
      runUpdate({
        kv,
        version: '0.2.1',
        install: async () => {
          throw new Error('signature verification failed');
        },
        relaunch,
      }),
    ).rejects.toThrow(/signature/);
    expect(relaunch).not.toHaveBeenCalled();
    expect(data.get('state')).toEqual(state('mine'));
  });
});
