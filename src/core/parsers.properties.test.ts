// Properties of the readers that take text and bytes OpenPHP does not control:
// the PHP lexer, parser and formatter, PHP's doc comments, Blade templates,
// ide.json files, Xdebug's DBGp packets and profiles, PHP archives, and the
// reports of a project's own tools. The unit tests run each a hundred times;
// the Fuzz workflow sets OPENPHP_PROPERTY_RUNS to run them far longer. A
// failure prints the smallest input that breaks the property, which becomes an
// example in that reader's own tests with the fix.
import fc from 'fast-check';
import { expect, test } from 'vitest';
import { bladeSymbols, viewReferences } from './blade';
import { parseXml } from './dbgp';
import { apply, format } from './format';
import { readIdeJson } from './idejson';
import { lex } from './lexer';
import { parse } from './parser';
import { pharContent, pharEntries } from './phar';
import { parseDoc } from './phpdoc';
import { parseProfile } from './profile';
import { diffEdits, phpcsReport, phpstanReport, psalmReport, rewriteEdits } from './tools';

const numRuns = Number(process.env.OPENPHP_PROPERTY_RUNS ?? 100);
// A long run is given the time it needs; the default keeps the unit tests quick.
const timeout = Math.max(5000, numRuns * 20);

/** Pieces of PHP, mixed with any text, so most inputs reach deep into the grammar rather than stopping at the first character. */
const PIECES = [
  '<?php ', '<?= ', '?>', '<?', '{', '}', '(', ')', '[', ']', '"', "'", '`', '$a', '$', '->', '?->', '::', '\\', ';', ',', ' ', '\n', '\r\n', '\t',
  '/*', '*/', '/**', '//', '#', '#[', '<<<EOT\n', '<<<\'EOT\'\n', '\nEOT', 'EOT;', '{$', '${', 'function', 'fn', 'class', 'enum', 'interface', 'trait',
  'namespace', 'use', 'if', 'elseif', 'else', 'endif', 'while', 'foreach', 'as', 'switch', 'case', 'match', 'default', 'return', 'yield', 'new', 'static',
  'abstract', 'readonly', 'public', 'private', 'const', 'list', 'array', 'clone', 'goto', 'label:', 'declare', 'echo', 'print', 'exit', 'isset',
  '=>', '=', '==', '===', '??', '??=', '?', ':', '...', '&', '|', '@', '!', '+', '-', '*', '**', '/', '%', '.', '<', '>', '<=>', '++', '--',
  '0', '1', '0x1F', '1_000', '1.5e3', 'A', 'B\\C', 'int', 'string', '?int', 'int|null', 'true', 'null', '@param int $a', '@return', '@var',
];
const php = fc.oneof(
  fc.array(fc.oneof(fc.constantFrom(...PIECES), fc.string({ maxLength: 4 })), { maxLength: 60 }).map((parts) => parts.join('')),
  fc.array(fc.constantFrom(...PIECES), { maxLength: 60 }).map((parts) => '<?php\n' + parts.join(' ')),
  fc.string({ maxLength: 200 }),
);
const text = fc.oneof(fc.string({ maxLength: 300 }), php);

const run = (property: fc.IProperty<[string]> | fc.IAsyncProperty<[string]>): void => {
  fc.assert(property as fc.IProperty<[string]>, { numRuns });
};

test('the lexer does not throw, and gives tokens in order, inside the text, each its own slice of it', () => {
  run(fc.property(php, (src) => {
    let last = 0;
    for (const token of lex(src)) {
      expect(token.start).toBeGreaterThanOrEqual(last);
      expect(token.end).toBeGreaterThanOrEqual(token.start);
      expect(token.end).toBeLessThanOrEqual(src.length);
      expect(token.text).toBe(src.slice(token.start, token.end));
      last = token.end;
    }
  }));
}, timeout);

test('the parser does not throw, and puts every syntax error inside the text', () => {
  run(fc.property(php, (src) => {
    for (const error of parse(src).errors) {
      expect(error.start).toBeGreaterThanOrEqual(0);
      expect(error.end).toBeLessThanOrEqual(src.length);
    }
  }));
}, timeout);

test("the formatter does not throw, and what it gives back lexes to the same tokens", () => {
  // The lexer gives no tokens for white space, so the texts of its tokens are what formatting must keep.
  const significant = (src: string): string[] => lex(src).map((token) => token.text);
  run(fc.property(php, (src) => {
    for (const options of [{ tabSize: 4, insertSpaces: true }, { tabSize: 2, insertSpaces: false, braces: 'allman' as const, align: true }]) {
      const edits = format(src, options);
      if (edits) {
        expect(significant(apply(src, edits))).toEqual(significant(src));
      }
    }
  }));
}, timeout * 4);

test("doc comments, Blade templates and ide.json files are read without throwing", () => {
  run(fc.property(text, (src) => {
    parseDoc(`/** ${src} */`);
    parseDoc(src);
    bladeSymbols(src);
    viewReferences(src);
    readIdeJson(src);
  }));
}, timeout);

test("Xdebug's packets are read or refused as malformed, and its profiles are read, without any other error", () => {
  const xml = fc.oneof(text, fc.array(fc.constantFrom('<', '>', '/', '?xml', 'response', ' a="1"', '=', '"', '&amp;', '&#x41;', '<![CDATA[', ']]>', 'x', ' '), { maxLength: 40 })
    .map((parts) => parts.join('')));
  run(fc.property(xml, (src) => {
    try {
      parseXml(src);
    } catch (error) {
      expect(String(error)).toMatch(/^Error: Malformed XML/);
    }
    parseProfile(src);
  }));
}, timeout);

test('a PHP archive is read or refused without throwing, and no entry reaches outside the bytes', () => {
  fc.assert(fc.property(fc.uint8Array({ maxLength: 400 }), (bytes) => {
    for (const entry of pharEntries(bytes) ?? []) {
      pharContent(bytes, entry);
    }
  }), { numRuns });
}, timeout);

test("a tool's report, and a fixer's output, are read without throwing, and edits stay inside the text", () => {
  run(fc.property(text, text, (output, src) => {
    phpstanReport(output);
    psalmReport(output);
    phpcsReport(output);
    for (const edits of [diffEdits(output, src), rewriteEdits(src, output)]) {
      for (const edit of edits ?? []) {
        expect(edit.start).toBeGreaterThanOrEqual(0);
        expect(edit.end).toBeLessThanOrEqual(src.length);
        expect(edit.start).toBeLessThanOrEqual(edit.end);
      }
    }
  }) as unknown as fc.IProperty<[string]>);
}, timeout);
