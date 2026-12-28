import { describe, expect, it } from 'vitest';
import { cargoVersion, versionProblems } from './check-version.mjs';

const same = { 'package.json': '1.1.0', 'tauri.conf.json': '1.1.0', 'Cargo.toml': '1.1.0' };

describe('cargoVersion', () => {
  it('reads the version of the package table, not of a dependency', () => {
    const toml =
      '[package]\nname = "a"\nversion = "1.2.3"\n\n[dependencies]\nserde = { version = "1.0" }\n';
    expect(cargoVersion(toml)).toBe('1.2.3');
  });
  it('is undefined without a package version', () => {
    expect(cargoVersion('[dependencies]\nversion = "9.9.9"\n')).toBeUndefined();
  });
});

describe('versionProblems', () => {
  it('accepts matching manifests and a matching release branch', () => {
    expect(versionProblems({ versions: same })).toEqual([]);
    expect(versionProblems({ versions: same, branch: 'release/1.1.0' })).toEqual([]);
  });
  it('ignores branches that are not release branches', () => {
    expect(versionProblems({ versions: same, branch: 'feature/x' })).toEqual([]);
  });
  it('reports manifests that disagree', () => {
    const problems = versionProblems({ versions: { ...same, 'Cargo.toml': '1.0.0' } });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('disagree');
  });
  it('reports a release branch that does not match the manifests', () => {
    const problems = versionProblems({ versions: same, branch: 'release/1.2.0' });
    expect(problems[0]).toContain('release/1.2.0');
  });
  it('reports a missing or malformed version', () => {
    expect(versionProblems({ versions: { ...same, 'Cargo.toml': undefined } }).join()).toContain(
      'no version',
    );
    expect(versionProblems({ versions: { a: '1.0', b: '1.0' } }).join()).toContain(
      'major.minor.patch',
    );
  });
});
