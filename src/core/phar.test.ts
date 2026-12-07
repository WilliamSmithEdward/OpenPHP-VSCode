import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { pharContent, pharEntries } from './phar';

// Written by PHP: scripts/phar-fixture.php.
const sample = new Uint8Array(readFileSync(join(__dirname, '..', '..', 'fixtures', 'phar', 'sample.phar')));

test('lists the files of an archive and reads them, stored or deflated', () => {
  const entries = pharEntries(sample)!;
  expect(entries.map((entry) => [entry.name, entry.compression, entry.size])).toEqual([['src/Plain.php', 'none', 42], ['src/Packed.php', 'gzip', 77]]);
  const text = (name: string): string => Buffer.from(pharContent(sample, entries.find((entry) => entry.name === name)!)!).toString('utf8');
  expect(text('src/Plain.php')).toBe('<?php\n\nnamespace Sample;\n\nclass Plain\n{\n}\n');
  expect(text('src/Packed.php')).toContain("function packed(): string");
  expect(text('src/Packed.php')).toHaveLength(77);
});

test('says nothing of what it cannot read', () => {
  // A file stored as bzip2 is listed, without contents.
  expect(pharContent(sample, { ...pharEntries(sample)![0], compression: 'bzip2' })).toBeUndefined();
  expect(pharEntries(new TextEncoder().encode('<?php echo 1;'))).toBeUndefined();
  expect(pharEntries(sample.subarray(0, 60))).toBeUndefined();
  // Cut into the files' contents, not only the signature at the end.
  expect(pharEntries(sample.subarray(0, sample.length - 100))).toBeUndefined();
});
