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

/** Each word sets two bits: its hash, and the hash with its halves swapped. */
const second = (hash: number): number => (hash >>> 16) | (hash << 16);

export function wordFilter(src: string): Uint32Array {
  let size = 256;
  while (size < src.length) {
    size <<= 1;
  }
  const bits = new Uint32Array(size >>> 5);
  const mask = size - 1;
  let hash = FNV_OFFSET;
  let inWord = false;
  for (let i = 0; i <= src.length; i++) {
    const code = i < src.length ? wordCode(src.charCodeAt(i), inWord) : 0;
    if (code !== 0) {
      hash = Math.imul(hash ^ code, FNV_PRIME);
      inWord = true;
    } else if (inWord) {
      const other = second(hash);
      bits[(hash & mask) >>> 5] |= 1 << (hash & 31);
      bits[(other & mask) >>> 5] |= 1 << (other & 31);
      hash = FNV_OFFSET;
      inWord = false;
    }
  }
  return bits;
}

/** Whether the file the filter was made from may hold `word`, in any case. False means it does not. */
export function mayMention(filter: Uint32Array, word: string): boolean {
  const mask = filter.length * 32 - 1;
  const hash = hashOf(word);
  const other = second(hash);
  return (filter[(hash & mask) >>> 5] & (1 << (hash & 31))) !== 0 && (filter[(other & mask) >>> 5] & (1 << (other & 31))) !== 0;
}
