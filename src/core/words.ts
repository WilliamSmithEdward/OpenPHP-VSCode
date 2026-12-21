/**
 * A Bloom filter of the words in a file, so a search for a name can skip the
 * files that cannot mention it without reading them. It costs a bit per
 * character of source, and it errs only towards "may mention".
 */

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

/** The code a character has in a word, or 0 when it is not part of one. Letters fold to lower case; a digit continues a word. */
function wordCode(code: number, inWord: boolean): number {
  if (code >= 65 && code <= 90) {
    return code | 32;
  }
  return (code >= 97 && code <= 122) || code === 95 || code >= 128 || (inWord && code >= 48 && code <= 57) ? code : 0;
}

function hashOf(word: string): number {
  let hash = FNV_OFFSET;
  for (let i = 0; i < word.length; i++) {
    hash = Math.imul(hash ^ (wordCode(word.charCodeAt(i), true) || word.charCodeAt(i)), FNV_PRIME);
  }
  return hash;
}

/** Each word sets three bits from its FNV-1a hash so false positives stay low on large workspaces. */
const second = (hash: number): number => (hash >>> 16) | (hash << 16);
const third = (hash: number, other: number): number => Math.imul(hash ^ (other >>> 5), FNV_PRIME);

export function wordFilter(src: string): Uint32Array {
  return wordFilterAndLines(src, false).words;
}

/**
 * Computes a file's word Bloom filter and line-start offsets in a single pass over `src`,
 * halving string scans during workspace indexing.
 */
export function wordFilterAndLines(src: string, collectLines = true): { words: Uint32Array; lines: Int32Array } {
  let size = 256;
  const target = src.length * 2;
  while (size < target) {
    size <<= 1;
  }
  const bits = new Uint32Array(size >>> 5);
  const mask = size - 1;
  const starts: number[] = collectLines ? [0] : [];
  let hash = FNV_OFFSET;
  let inWord = false;
  for (let i = 0; i <= src.length; i++) {
    const ch = i < src.length ? src.charCodeAt(i) : 0;
    if (collectLines && ch === 10) {
      starts.push(i + 1);
    }
    const code = ch !== 0 ? wordCode(ch, inWord) : 0;
    if (code !== 0) {
      hash = Math.imul(hash ^ code, FNV_PRIME);
      inWord = true;
    } else if (inWord) {
      const other = second(hash);
      const extra = third(hash, other);
      bits[(hash & mask) >>> 5] |= 1 << (hash & 31);
      bits[(other & mask) >>> 5] |= 1 << (other & 31);
      bits[(extra & mask) >>> 5] |= 1 << (extra & 31);
      hash = FNV_OFFSET;
      inWord = false;
    }
  }
  return { words: bits, lines: Int32Array.from(starts) };
}

/** The three hash positions a word probes in a filter, computed once per searched word. */
export function wordHashes(word: string): readonly [number, number, number] {
  const hash = hashOf(word);
  const other = second(hash);
  return [hash, other, third(hash, other)];
}

/** Whether the filter holds all three bits of a precomputed `wordHashes` triple. */
export function mayMentionHash(filter: Uint32Array, hashes: readonly [number, number, number]): boolean {
  const mask = filter.length * 32 - 1;
  const [hash, other, extra] = hashes;
  return (filter[(hash & mask) >>> 5] & (1 << (hash & 31))) !== 0
    && (filter[(other & mask) >>> 5] & (1 << (other & 31))) !== 0
    && (filter[(extra & mask) >>> 5] & (1 << (extra & 31))) !== 0;
}

/** Whether the file the filter was made from may hold `word`, in any case. False means it does not. */
export function mayMention(filter: Uint32Array, word: string): boolean {
  return mayMentionHash(filter, wordHashes(word));
}

/** Offset of the start of each 0-based line in `src`. */
export function lineStartsOf(src: string): Int32Array {
  const starts: number[] = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  return Int32Array.from(starts);
}

/** 0-based line index containing `offset`, found by binary search over `starts`. */
export function lineAtOffset(starts: ArrayLike<number>, offset: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (starts[mid] <= offset) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }
  return low;
}
