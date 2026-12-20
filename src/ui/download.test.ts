import { afterEach, describe, expect, it, vi } from 'vitest';
import { download } from './download';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('download', () => {
  it('attaches the link, clicks it, and revokes the blob only later so the webview can read it', () => {
    vi.useFakeTimers();
    const events: string[] = [];
    const anchor = {
      href: '',
      download: '',
      click: () => events.push('click'),
      remove: () => events.push('remove'),
    };
    vi.stubGlobal('document', {
      createElement: () => anchor,
      body: { append: () => events.push('append') },
    });
    const revoke = vi.fn(() => events.push('revoke'));
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: revoke });

    download('a.csv', 'x', 'text/csv');

    expect(anchor).toMatchObject({ href: 'blob:x', download: 'a.csv' });
    expect(events).toEqual(['append', 'click', 'remove']);
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(events).toEqual(['append', 'click', 'remove', 'revoke']);
  });
});
