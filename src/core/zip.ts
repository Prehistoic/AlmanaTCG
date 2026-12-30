const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** The CRC-32 (IEEE) checksum of some bytes, as stored in a ZIP file. */
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of data) c = (CRC_TABLE[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipFile {
  /** Path inside the archive, with `/` as separator. */
  name: string;
  content: string;
}

const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
/** Bit 11 of the general purpose flags: names are UTF-8. */
const UTF8 = 0x0800;
/** Version needed to extract: 1.0 (stored entries). */
const VERSION = 10;

/**
 * Builds a ZIP archive holding the files uncompressed ("stored"), with UTF-8 names. Enough for
 * small text files; limited to the classic format (under 4 GiB and 65535 entries).
 */
export function zip(files: readonly ZipFile[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const entries = files.map((f) => ({
    name: encoder.encode(f.name),
    data: encoder.encode(f.content),
  }));
  const total =
    END_SIZE +
    entries.reduce((n, e) => n + LOCAL_SIZE + CENTRAL_SIZE + 2 * e.name.length + e.data.length, 0);
  if (entries.length > 0xffff || total > 0xffffffff) throw new RangeError('Archive too large');

  const out = new Uint8Array(total);
  const v = new DataView(out.buffer);
  let at = 0;
  const offsets: number[] = [];
  const crcs: number[] = [];

  for (const e of entries) {
    const crc = crc32(e.data);
    offsets.push(at);
    crcs.push(crc);
    v.setUint32(at, 0x04034b50, true);
    v.setUint16(at + 4, VERSION, true);
    v.setUint16(at + 6, UTF8, true);
    // 8: method 0 (stored); 10/12: time and date left at zero
    v.setUint32(at + 14, crc, true);
    v.setUint32(at + 18, e.data.length, true);
    v.setUint32(at + 22, e.data.length, true);
    v.setUint16(at + 26, e.name.length, true);
    out.set(e.name, at + LOCAL_SIZE);
    out.set(e.data, at + LOCAL_SIZE + e.name.length);
    at += LOCAL_SIZE + e.name.length + e.data.length;
  }

  const centralStart = at;
  entries.forEach((e, i) => {
    v.setUint32(at, 0x02014b50, true);
    v.setUint16(at + 4, VERSION, true);
    v.setUint16(at + 6, VERSION, true);
    v.setUint16(at + 8, UTF8, true);
    v.setUint32(at + 16, crcs[i] as number, true);
    v.setUint32(at + 20, e.data.length, true);
    v.setUint32(at + 24, e.data.length, true);
    v.setUint16(at + 28, e.name.length, true);
    v.setUint32(at + 42, offsets[i] as number, true);
    out.set(e.name, at + CENTRAL_SIZE);
    at += CENTRAL_SIZE + e.name.length;
  });

  v.setUint32(at, 0x06054b50, true);
  v.setUint16(at + 8, entries.length, true);
  v.setUint16(at + 10, entries.length, true);
  v.setUint32(at + 12, at - centralStart, true);
  v.setUint32(at + 16, centralStart, true);
  return out;
}
