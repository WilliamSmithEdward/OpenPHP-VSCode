import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { parse } from './parser';
import { lowestVersion, newerSyntax, versionNumber } from './versions';

const root = join(__dirname, '..', '..');

describe('PHP versions', () => {
  test('agrees with PHP on the first version that accepts each snippet', () => {
    // Each line of fixtures/versions/since.txt is a version and a snippet. `php -l` in that version
    // accepted the snippet and in every version after it, and refused it in the version before.
    // 7.4 reads `#[` as a comment and accepts what follows, so a snippet is asked about at the version before its own.
    const versions = ['7.4', '8.0', '8.1', '8.2', '8.3', '8.4', '8.5'];
    const lines = readFileSync(join(root, 'fixtures/versions/since.txt'), 'utf8').replace(/\r/g, '').split('\n').filter((line) => line !== '');
    for (const line of lines) {
      const since = line.slice(0, line.indexOf(' '));
      const src = `<?php\n${line.slice(since.length + 1)}\n`;
      const { program, errors } = parse(src);
      expect(errors, src).toEqual([]);
      expect(newerSyntax(program, src, since), src).toEqual([]);
      if (since !== '7.4') {
        const found = newerSyntax(program, src, versions[versions.indexOf(since) - 1]).map((item) => item.since);
        expect(found.sort((a, b) => versionNumber(b) - versionNumber(a))[0], src).toBe(since);
      }
    }
    // To 7.4 the rest of a line after `#[` is a comment; the next line is code again.
    const src = '<?php\n#[A(b: 1, c: new B(d: 2))] function f() {}\nf(a: 1);\nclass C { function __construct(\n#[A] public $p) {} }\n';
    expect(newerSyntax(parse(src).program, src, '7.4').map((item) => src.slice(item.start, item.end))).toEqual(['a: 1']);
  });

  test('reads the lowest version a composer.json constraint allows', () => {
    const cases: Record<string, string | undefined> = {
      '^8.1': '8.1', '>=8.2': '8.2', '~8.3.0': '8.3', '8.1.*': '8.1', '^7.4 || ^8.0': '7.4', '>=8.0 <8.4': '8.0', '>= 8.1.2': '8.1', '8': '8.0', '<9': undefined, '*': undefined,
    };
    for (const [constraint, version] of Object.entries(cases)) {
      expect(lowestVersion(constraint), constraint).toBe(version);
    }
  });
});
