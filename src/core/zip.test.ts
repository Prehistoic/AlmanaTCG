import { crc32 as nodeCrc32 } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { crc32, zip } from './zip';

const enc = new TextEncoder();
const dec = new TextDecoder();

interface Entry {
  name: string;
  data: Uint8Array;
}

/** A minimal reader written from the ZIP specification: walks the central directory. */
function unzip(bytes: Uint8Array): Entry[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  expect(v.getUint32(end, true)).toBe(0x06054b50);
  const count = v.getUint16(end + 10, true);
  expect(v.getUint16(end + 8, true)).toBe(count);
  let p = v.getUint32(end + 16, true);
  expect(p + v.getUint32(end + 12, true)).toBe(end);
  const out: Entry[] = [];
  for (let i = 0; i < count; i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const flags = v.getUint16(p + 8, true);
    expect(flags & 0x0800).toBe(0x0800); // UTF-8 names
    expect(v.getUint16(p + 10, true)).toBe(0); // stored
    const crc = v.getUint32(p + 16, true);
    const size = v.getUint32(p + 24, true);
    expect(v.getUint32(p + 20, true)).toBe(size);
    const nameLen = v.getUint16(p + 28, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    expect(dec.decode(bytes.subarray(local + 30, local + 30 + nameLen))).toBe(name);
    expect(v.getUint32(local + 14, true)).toBe(crc);
    expect(v.getUint32(local + 22, true)).toBe(size);
    const start = local + 30 + nameLen + v.getUint16(local + 28, true);
    const data = bytes.subarray(start, start + size);
    expect(crc32(data)).toBe(crc);
    out.push({ name, data });
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(enc.encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('agrees with node on arbitrary bytes', () => {
    const data = Uint8Array.from({ length: 1000 }, (_, i) => (i * 37 + 11) % 256);
    expect(crc32(data)).toBe(nodeCrc32(data));
  });
});

describe('zip', () => {
  it('round-trips files, directories and UTF-8 names', () => {
    const files = [
      { name: 'a.txt', content: 'hello' },
      { name: 'Groupe é/deck ✓.txt', content: 'x\ny\n' },
      { name: 'empty.txt', content: '' },
    ];
    const entries = unzip(zip(files));
    expect(entries.map((e) => e.name)).toEqual(files.map((f) => f.name));
    expect(entries.map((e) => dec.decode(e.data))).toEqual(files.map((f) => f.content));
  });

  it('writes a valid empty archive', () => {
    const bytes = zip([]);
    expect(bytes.length).toBe(22);
    expect(unzip(bytes)).toEqual([]);
  });
});
