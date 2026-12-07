import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { mayMention, mayMentionHash, wordFilter, wordFilterAndLines, wordHashes } from './words';

describe('word filter', () => {
  test('never misses a word the source holds, whatever its case', () => {
    const src = readFileSync(join(__dirname, '../../fixtures/workspace/src/Syntax/Zoo.php'), 'utf8');
    const filter = wordFilter(src);
    for (const word of src.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []) {
      expect(mayMention(filter, word), word).toBe(true);
      expect(mayMention(filter, word.toUpperCase()), word).toBe(true);
      expect(mayMentionHash(filter, wordHashes(word)), word).toBe(true);
    }
  });

  test('rules out most words the source does not hold', () => {
    const filter = wordFilter('<?php\nfunction greet(string $name): string { return "Hello, $name"; }\n');
    const absent = Array.from({ length: 1000 }, (_, n) => `missing${n}`);
    expect(absent.filter((word) => mayMention(filter, word)).length).toBeLessThan(20);
    expect(mayMention(filter, 'GREET')).toBe(true);
    expect(mayMention(filter, 'name')).toBe(true);
  });

  test('wordFilterAndLines matches wordFilter and newline offsets in one pass', () => {
    const src = readFileSync(join(__dirname, '../../fixtures/workspace/src/Syntax/Zoo.php'), 'utf8');
    const expectedLines: number[] = [0];
    for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
      expectedLines.push(i + 1);
    }
    const { words, lines } = wordFilterAndLines(src);
    expect(words).toEqual(wordFilter(src));
    expect(Array.from(lines)).toEqual(expectedLines);
  });
});
