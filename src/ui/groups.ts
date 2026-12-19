import { useStore } from '../store/store';
import { dialogs } from './dialog';

/** Asks for a name and creates the group; resolves to its id, or undefined when cancelled. */
export async function promptNewGroup(gameId: string): Promise<string | undefined> {
  const name = await dialogs.prompt({ title: 'New group', label: 'Group name' });
  return name ? useStore.getState().addGroup(gameId, name) : undefined;
}
