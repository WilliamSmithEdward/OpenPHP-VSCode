import { expect, test } from 'vitest';
import type { Edit } from './actions';
import { diffEdits, fixerEdits, phpcsReport, phpstanReport, psalmReport, rewriteEdits } from './tools';

/** The text the edits make of src. */
const apply = (src: string, edits: Edit[]): string =>
  [...edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), src);

// What PHPStan 2.3.7 printed for src/Bad.php at level 9, and for a file with a syntax error.
const BAD = '{"totals":{"errors":0,"file_errors":3},"files":{"/app/src/Bad.php":{"errors":3,"messages":['
  + '{"message":"Method App\\\\Bad::size() should return int but returns string.","line":8,"ignorable":true,"identifier":"return.type"},'
  + '{"message":"Call to an undefined method App\\\\Bad::missing().","line":13,"ignorable":true,"identifier":"method.notFound"},'
  + '{"message":"Parameter #1 $string of function strlen expects string, int given.","line":14,"ignorable":true,"identifier":"argument.type"}]}},"errors":[]}';

test('reads the problems PHPStan reports, by file as PHPStan saw it', () => {
  const report = phpstanReport(BAD);
  expect(report?.general).toEqual([]);
  expect(report?.problems).toEqual([
    { file: '/app/src/Bad.php', line: 8, message: 'Method App\\Bad::size() should return int but returns string.', severity: 'error', identifier: 'return.type' },
    { file: '/app/src/Bad.php', line: 13, message: 'Call to an undefined method App\\Bad::missing().', severity: 'error', identifier: 'method.notFound' },
    { file: '/app/src/Bad.php', line: 14, message: 'Parameter #1 $string of function strlen expects string, int given.', severity: 'error', identifier: 'argument.type' },
  ]);
});

test("reads PHPStan's report after what a bootstrap printed, its tips without colour tags, and its general errors", () => {
  const output = 'Deprecated: something\n{"totals":{"errors":1,"file_errors":1},"files":{"C:\\\\p\\\\a.php":{"errors":1,"messages":['
    + '{"message":"Access to an undefined property.","line":3,"tip":"Learn more: <fg=cyan>https://phpstan.org</>"},{"message":"No line."}]}},'
    + '"errors":["Internal error: out of memory"]}';
  const report = phpstanReport(output);
  expect(report?.problems.map((problem) => [problem.file, problem.line, problem.message])).toEqual([
    ['C:\\p\\a.php', 3, 'Access to an undefined property.\nLearn more: https://phpstan.org'],
    ['C:\\p\\a.php', 0, 'No line.'],
  ]);
  expect(report?.general).toEqual(['Internal error: out of memory']);
});

test("says nothing of output that is not PHPStan's report", () => {
  expect(phpstanReport('Path /app/src/Nope.php does not exist')).toBeUndefined();
  expect(phpstanReport('')).toBeUndefined();
  expect(phpstanReport('{"files":[]}')).toBeUndefined();
  // PHPStan 1.x serializes an empty files list as `[]` alongside `totals`; clean runs must clear diagnostics.
  expect(phpstanReport('{"totals":{"errors":0,"file_errors":0},"files":[],"errors":[]}')).toEqual({ problems: [], general: [] });
  expect(phpstanReport('{"totals":{"errors":0,"file_errors":0},"files":{},"errors":[]}')).toEqual({ problems: [], general: [] });
});

test("reads Psalm's issues, two of them from what Psalm 7.23 printed for src/Bad.php, and an issue below the error level", () => {
  const output = JSON.stringify([
    { link: 'https://psalm.dev/011', severity: 'error', line_from: 6, line_to: 6, type: 'InvalidReturnType', message: "The declared return type 'int' for App\\Bad::size is incorrect, got ''big''", file_name: 'src/Bad.php', file_path: '/app/src/Bad.php', column_from: 29, column_to: 32 },
    { link: 'https://psalm.dev/022', severity: 'error', line_from: 13, line_to: 13, type: 'UndefinedMethod', message: 'Method App\\Bad::missing does not exist', file_name: 'src/Bad.php', file_path: '/app/src/Bad.php', column_from: 16, column_to: 23 },
    { severity: 'info', line_from: 3, type: 'MissingReturnType', message: 'Method has no return type', file_path: '/app/src/Bad.php' },
  ]);
  expect(psalmReport(output)?.problems).toEqual([
    { file: '/app/src/Bad.php', line: 6, column: 29, message: "The declared return type 'int' for App\\Bad::size is incorrect, got ''big''", severity: 'error', identifier: 'InvalidReturnType' },
    { file: '/app/src/Bad.php', line: 13, column: 16, message: 'Method App\\Bad::missing does not exist', severity: 'error', identifier: 'UndefinedMethod' },
    { file: '/app/src/Bad.php', line: 3, column: undefined, message: 'Method has no return type', severity: 'information', identifier: 'MissingReturnType' },
  ]);
  expect(psalmReport('[]')?.problems).toEqual([]);
  expect(psalmReport('Deprecated: something\n[]\n')?.problems).toEqual([]);
  expect(psalmReport('Could not locate a config XML file')).toBeUndefined();
});

test("reads PHP_CodeSniffer's errors and warnings, as phpcs 4.0.4 printed them for src/Bad.php", () => {
  const output = '{"totals":{"errors":2,"warnings":1,"fixable":2},"files":{"\\/app\\/src\\/Bad.php":{"errors":2,"warnings":1,"messages":['
    + '{"message":"Header blocks must be separated by a single blank line","source":"PSR12.Files.FileHeader.SpacingAfterTagBlock","severity":5,"fixable":true,"type":"ERROR","line":1,"column":1},'
    + '{"message":"Space after opening parenthesis of function call prohibited","source":"PSR2.Methods.FunctionCallSignature.SpaceAfterOpenBracket","severity":5,"fixable":true,"type":"ERROR","line":14,"column":15},'
    + '{"message":"Line exceeds 120 characters","source":"Generic.Files.LineLength.TooLong","severity":5,"fixable":false,"type":"WARNING","line":20,"column":121}]}}}';
  expect(phpcsReport(output)?.problems.map((problem) => [problem.line, problem.column, problem.severity, problem.identifier])).toEqual([
    [1, 1, 'error', 'PSR12.Files.FileHeader.SpacingAfterTagBlock'],
    [14, 15, 'error', 'PSR2.Methods.FunctionCallSignature.SpaceAfterOpenBracket'],
    [20, 121, 'warning', 'Generic.Files.LineLength.TooLong'],
  ]);
  expect(phpcsReport('ERROR: the "Nope" coding standard is not installed.')).toBeUndefined();
});

test('makes the text phpcbf wrote back into one edit of the part that changed', () => {
  const src = '<?php\nnamespace App;\necho  strlen( 5 ) ;\n';
  const fixed = '<?php\n\nnamespace App;\necho  strlen(5) ;\n';
  const edits = rewriteEdits(src, fixed)!;
  expect(edits).toHaveLength(1);
  expect(apply(src, edits)).toBe(fixed);
  expect(rewriteEdits(src, src)).toEqual([]);
  expect(rewriteEdits(src, '')).toBeUndefined();
  expect(apply('aa', rewriteEdits('aa', 'aaa')!)).toBe('aaa');
  expect(apply('aaa', rewriteEdits('aaa', 'a')!)).toBe('a');
});

// What PHP CS Fixer 3.95.32 printed for src/Bad.php read from stdin with no configuration.
const SRC = '<?php\nnamespace App;\n\nclass Bad\n{\n    public function size(): int\n    {\n        return "big";\n    }\n\n'
  + '    public function call(): void\n    {\n        $this->missing();\n        echo  strlen( 5 ) ;\n    }\n}\n';
const FIXED = JSON.stringify({
  about: 'PHP CS Fixer 3.95.32',
  files: [{
    name: 'php://stdin',
    diff: '--- php://stdin\n+++ php://stdin\n@@ -1,4 +1,5 @@\n <?php\n+\n namespace App;\n \n class Bad\n@@ -11,6 +12,6 @@\n'
      + '     public function call(): void\n     {\n         $this->missing();\n-        echo  strlen( 5 ) ;\n+        echo  strlen(5) ;\n     }\n }\n',
  }],
  time: { total: 0.003 },
  memory: 19.578,
});

test("makes PHP CS Fixer's diff into edits that give the text it fixed", () => {
  const edits = fixerEdits(FIXED, SRC);
  expect(edits).toHaveLength(2);
  expect(apply(SRC, edits!)).toBe(SRC.replace('<?php\n', '<?php\n\n').replace('strlen( 5 )', 'strlen(5)'));
});

test('gives no edits when PHP CS Fixer changes nothing, and none for output it did not write or a diff of another text', () => {
  expect(fixerEdits('{"about":"PHP CS Fixer","files":[],"time":{"total":0}}', SRC)).toEqual([]);
  expect(fixerEdits('Fatal error', SRC)).toBeUndefined();
  expect(fixerEdits(FIXED, SRC.replace('strlen( 5 )', 'strlen( 6 )'))).toBeUndefined();
});

test('applies a diff to text with CRLF line ends, and to a last line with no line break', () => {
  const crlf = '<?php\r\necho  1;\r\n';
  const edits = diffEdits('@@ -1,2 +1,2 @@\n <?php\r\n-echo  1;\r\n+echo 1;\r\n', crlf);
  expect(apply(crlf, edits!)).toBe('<?php\r\necho 1;\r\n');
  const open = '<?php\necho  1;';
  const added = diffEdits('@@ -1,2 +1,2 @@\n <?php\n-echo  1;\n\\ No newline at end of file\n+echo 1;\n', open);
  expect(apply(open, added!)).toBe('<?php\necho 1;\n');
  const kept = diffEdits('@@ -1,2 +1,2 @@\n <?php\n-echo  1;\n+echo 1;\n\\ No newline at end of file\n', '<?php\necho  1;\n');
  expect(apply('<?php\necho  1;\n', kept!)).toBe('<?php\necho 1;');
});

test('inserts lines a hunk only adds, and refuses a diff whose line breaks do not match the text', () => {
  const src = 'a\nb\n';
  expect(apply(src, diffEdits('@@ -1,0 +2,1 @@\n+x\n', src)!)).toBe('a\nx\nb\n');
  expect(apply(src, diffEdits('@@ -2,0 +3,1 @@\n+c\n', src)!)).toBe('a\nb\nc\n');
  // The diff says b ends the file without a line break, which it does not.
  expect(diffEdits('@@ -2 +2 @@\n-b\n\\ No newline at end of file\n+B\n', src)).toBeUndefined();
  // The diff says b has a line break, which it does not.
  expect(diffEdits('@@ -2 +2 @@\n-b\n+B\n', 'a\nb')).toBeUndefined();
  expect(diffEdits('@@ -3 +3 @@\n-c\n+C\n', src)).toBeUndefined();
});
