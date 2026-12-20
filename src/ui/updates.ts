import { useEffect } from 'react';
import { checkForUpdate, isDesktop, type AvailableUpdate } from '../update/updater';
import { dialogs } from './dialog';

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Asks whether to install an update; a failure is shown and leaves the data untouched. */
export async function offerUpdate(update: AvailableUpdate): Promise<void> {
  const ok = await dialogs.confirm({
    title: 'Update available',
    message: `AlmanaTCG ${update.version} is available. Your data is backed up first and the app restarts afterwards.${update.notes ? `\n\n${update.notes}` : ''}`,
    confirmLabel: 'Install and restart',
  });
  if (!ok) return;
  try {
    await update.install();
  } catch (e) {
    await dialogs.alert({
      title: 'Update failed',
      message: `${errorText(e)}\n\nYour data was not changed. You can try again from About.`,
    });
  }
}

/** Manual check (About dialog): returns a short status line, and offers the update if any. */
export async function checkNow(): Promise<string> {
  if (!isDesktop()) return 'Updates are only available in the desktop app.';
  try {
    const update = await checkForUpdate();
    if (!update) return 'You are up to date.';
    void offerUpdate(update);
    return `Version ${update.version} is available.`;
  } catch (e) {
    return `Could not check for updates: ${errorText(e)}`;
  }
}

/** Checks once at startup. Being offline is not an error worth interrupting for: it is only logged. */
export function useStartupUpdate(ready: boolean): void {
  useEffect(() => {
    if (!ready || !isDesktop()) return;
    void checkForUpdate()
      .then((update) => update && offerUpdate(update))
      .catch((e) => console.warn('Update check failed', e));
  }, [ready]);
}
