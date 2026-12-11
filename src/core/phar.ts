/**
 * PHP archives in PHP's own format: a stub of PHP code ending in
 * `__HALT_COMPILER();`, then a manifest of the files, then their contents.
 * Archives PHP writes as tar or zip are not read. A file is stored as it is or
 * deflated (gzip); a file stored as bzip2 cannot be read here and is listed
 * without contents.
 */
import { inflateRawSync } from 'node:zlib';

export interface PharEntry {
  /** The path inside the archive, with `/` between folders. */
  name: string;
  size: number;
  /** Where the stored bytes start in the archive, and how many there are. */
  offset: number;
  stored: number;
  compression: 'none' | 'gzip' | 'bzip2';
}

const GZIP = 0x1000;
const BZIP2 = 0x2000;
const HALT = '__HALT_COMPILER();';

/** The files of an archive, or undefined when the bytes are not a PHAR in PHP's own format or are cut short. */
export function pharEntries(bytes: Uint8Array): PharEntry[] | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The stub ends at `__HALT_COMPILER();`, which may be followed by ` ?>` and a line break.
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const halt = text.indexOf(HALT, 0, 'latin1');
  if (halt < 0) {
    return undefined;
  }
  let at = halt + HALT.length;
  const skip = (literal: string): void => {
    if (text.toString('latin1', at, at + literal.length) === literal) {
      at += literal.length;
    }
  };
  skip(' ');
  skip('?>');
  skip('\r');
  skip('\n');
  const u32 = (): number => {
    if (at + 4 > bytes.length) {
      throw new RangeError('cut short');
    }
    const value = view.getUint32(at, true);
    at += 4;
    return value;
  };
  // A length, and the field of that length passed over. (`at += u32()` would read `at` before u32 moves it.)
  const pass = (): void => {
    const length = u32();
    at += length;
  };
  const string = (length: number): string => {
    if (at + length > bytes.length) {
      throw new RangeError('cut short');
    }
    const value = text.toString('utf8', at, at + length);
    at += length;
    return value;
  };
  try {
    const manifestLength = u32();
    const end = at + manifestLength;
    const count = u32();
    at += 2 + 4; // the API version and the archive's flags
    pass(); // the alias
    pass(); // the archive's metadata
    if (end > bytes.length || count > manifestLength) {
      return undefined;
    }
    const entries: PharEntry[] = [];
    let offset = end;
    for (let n = 0; n < count; n++) {
      const name = string(u32());
      const size = u32();
      at += 4; // the time it was stored
      const stored = u32();
      at += 4; // the CRC32 of its contents
      const flags = u32();
      pass(); // its metadata
      entries.push({ name: name.replace(/^\/+/, ''), size, offset, stored, compression: flags & GZIP ? 'gzip' : flags & BZIP2 ? 'bzip2' : 'none' });
      offset += stored;
    }
    return at <= end && offset <= bytes.length ? entries : undefined;
  } catch {
    return undefined;
  }
}

/** The contents of a file of the archive, or undefined for a file stored as bzip2 or with a corrupted/oversized stream. */
export function pharContent(bytes: Uint8Array, entry: PharEntry): Uint8Array | undefined {
  const stored = bytes.subarray(entry.offset, entry.offset + entry.stored);
  if (entry.compression === 'none') {
    return stored;
  }
  if (entry.compression !== 'gzip') {
    return undefined;
  }
  try {
    return inflateRawSync(stored, { maxOutputLength: Math.min(Math.max(entry.size, 0) + 1024, 64 * 1024 * 1024) });
  } catch {
    return undefined;
  }
}
