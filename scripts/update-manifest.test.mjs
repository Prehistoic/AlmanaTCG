import { describe, expect, it } from 'vitest';
import { buildManifest } from './update-manifest.mjs';

const files = [
  { name: 'AlmanaTCG_0.2.7_x64-setup.exe', signature: 'SIG-WIN' },
  { name: 'AlmanaTCG_0.2.7_amd64.AppImage', signature: 'SIG-LINUX' },
];

describe('buildManifest', () => {
  it('maps the updatable bundles to their platforms with signature and release URL', () => {
    const m = buildManifest({
      version: '0.2.7',
      repo: 'Prehistoic/AlmanaTCG',
      files,
      date: new Date('2026-12-20T10:00:00Z'),
    });
    expect(m).toEqual({
      version: '0.2.7',
      notes: '',
      pub_date: '2026-12-20T10:00:00.000Z',
      platforms: {
        'windows-x86_64': {
          signature: 'SIG-WIN',
          url: 'https://github.com/Prehistoic/AlmanaTCG/releases/download/v0.2.7/AlmanaTCG_0.2.7_x64-setup.exe',
        },
        'linux-x86_64': {
          signature: 'SIG-LINUX',
          url: 'https://github.com/Prehistoic/AlmanaTCG/releases/download/v0.2.7/AlmanaTCG_0.2.7_amd64.AppImage',
        },
      },
    });
  });

  it('fails when a platform bundle is missing, so a broken manifest is never published', () => {
    expect(() =>
      buildManifest({ version: '0.2.7', repo: 'a/b', files: files.slice(0, 1) }),
    ).toThrow(/linux-x86_64/);
  });

  it('fails on an empty signature', () => {
    expect(() =>
      buildManifest({
        version: '0.2.7',
        repo: 'a/b',
        files: [{ ...files[0], signature: ' ' }, files[1]],
      }),
    ).toThrow(/signature/i);
  });
});
