import { describe, expect, test } from 'vitest';
import { folds, includes, selections, todos } from './ranges';
import { openDoc } from './service';

/** Each fold as `first-last` lines, with its kind. */
function foldLines(src: string): string[] {
  const line = (offset: number): number => src.slice(0, offset).split('\n').length;
  return folds(openDoc('file:///a.php', src)).filter((fold) => line(fold.end) > line(fold.start))
    .map((fold) => `${line(fold.start)}-${line(fold.end)}${fold.kind ? ` ${fold.kind}` : ''}`)
    .sort((a, b) => parseInt(a) - parseInt(b) || a.localeCompare(b));
}

describe('todo words', () => {
  test('are found in comments of each kind, in upper case, and nowhere else', () => {
    const src = `<p>TODO in HTML</p><?php
// TODO: one
# FIXME two
/* HACK three */ $todo = "TODO in a string"; echo 'XXX';
/** @todo lower case, BUGGY is another word, BUG: last */
$a = 1; // XXX`;
    const found = (words: string[]): string[] => todos(src, words).map((span) => src.slice(span.start, span.end));
    expect(found(['TODO', 'FIXME', 'HACK', 'XXX', 'BUG'])).toEqual(['TODO:', 'FIXME', 'HACK', 'BUG:', 'XXX']);
    expect(found([])).toEqual([]);
    expect(found(['a|b', 'NOTE'])).toEqual([]);
  });
});

describe('folding', () => {
  test('brackets fold to the line before the one that closes them', () => {
    const src = '<?php\nclass A {\n    function f() {\n        return [\n            1,\n        ];\n    }\n}\n$x = f(1, 2);\n';
    expect(foldLines(src)).toEqual(['2-7', '3-6', '4-5']);
  });

  test('comments, imports, strings and regions', () => {
    const src = [
      '<?php', 'use A\\B;', 'use A\\C;', '/**', ' * Doc.', ' */', '// one', '// two', '', '// alone', '#region Setup',
      '$a = <<<EOT', 'text', 'more', 'EOT;', '#endregion', '$b = 1; // trailing', '// next',
    ].join('\n');
    expect(foldLines(src)).toEqual(['2-3 imports', '4-6 comment', '7-8 comment', '11-16 region', '12-14']);
  });

  test('a brace on a line of its own folds with the line above it', () => {
    const src = '<?php\nclass A\n{\n    function f()\n    {\n        return 1;\n    }\n}\n\n{\n    $a = 1;\n}\n';
    expect(foldLines(src)).toEqual(['2-7', '4-6', '10-11']);
  });

  test('a bracket in a string or a comment is not counted', () => {
    expect(foldLines('<?php\n$a = "{";\n// (\nif ($a) {\n    $b = 1;\n}\n')).toEqual(['4-5']);
  });

  test('alternative colon-syntax control structures fold', () => {
    expect(foldLines('<?php\nif ($a):\n    echo 1;\nendif;\nforeach ($b as $c):\n    echo $c;\nendforeach;\n')).toEqual(['2-3', '5-6']);
  });
});

describe('selection', () => {
  test('grows from the name to the statement and the function', () => {
    const src = '<?php function f() { return g($a + 1); }';
    const spans = selections(openDoc('file:///a.php', src), src.indexOf('$a') + 1).map((span) => src.slice(span.start, span.end));
    expect(spans).toEqual(['$a', '$a + 1', '$a + 1', 'g($a + 1)', 'return g($a + 1);', 'function f() { return g($a + 1); }', src].filter((text, n, all) => all.indexOf(text) === n));
  });

  test('expands to inner string contents before surrounding quotes', () => {
    const src = "<?php $s = 'hello world';";
    const spans = selections(openDoc('file:///s.php', src), src.indexOf('world')).map((span) => src.slice(span.start, span.end));
    expect(spans[0]).toBe('hello world');
    expect(spans[1]).toBe("'hello world'");
  });
});

describe('include links', () => {
  test('a path from the file\'s own folder is a link, and a path PHP looks up is not', () => {
    const src = "<?php require __DIR__ . '/lib/a.php'; include_once dirname(__FILE__) . \"/b.php\"; require 'c.php'; require __DIR__ . \"/$x.php\"; require $root . '/d.php';";
    expect(includes(openDoc('file:///a.php', src)).map((link) => `${link.path} ${src.slice(link.span.start, link.span.end)}`)).toEqual(['/lib/a.php /lib/a.php', '/b.php /b.php']);
  });

  test('dirname(__DIR__) and dirname(__DIR__, 2) resolve to parent folders', () => {
    const src = "<?php require dirname(__DIR__) . '/vendor/autoload.php'; require dirname(__DIR__, 2) . '/bootstrap.php';";
    expect(includes(openDoc('file:///a.php', src)).map((link) => link.path)).toEqual(['../vendor/autoload.php', '../../bootstrap.php']);
  });
});
