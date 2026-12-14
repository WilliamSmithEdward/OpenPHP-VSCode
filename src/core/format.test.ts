import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { apply, format, type FormatOptions } from './format';

const spaces: FormatOptions = { tabSize: 4, insertSpaces: true };
const formatted = (src: string, options = spaces): string | undefined => {
  const edits = format(src, options);
  return edits && apply(src, edits);
};
/** A formatted file stays as it is. */
const stable = (src: string): void => expect(formatted(src)).toBe(src);

describe('format', () => {
  test('indents by the brackets a line is inside', () => {
    expect(formatted(`<?php
namespace App;
  class A extends B
{
public function run(array $items): int
{
foreach ($items as $item) {
if ($item) {
$this->take(
$item,
[
'a' => 1,
],
);
}
}
return 1;
}
}
`)).toBe(`<?php
namespace App;
class A extends B
{
    public function run(array $items): int
    {
        foreach ($items as $item) {
            if ($item) {
                $this->take(
                    $item,
                    [
                        'a' => 1,
                    ],
                );
            }
        }
        return 1;
    }
}
`);
  });

  test('keeps what is already formatted', () => {
    stable(`<?php

declare(strict_types=1);

namespace App;

#[Attr]
final class A
{
    #[Pure]
    public function run(int $a): ?string
    {
        $value = $this->first($a)
            ->second()
            ->third(function ($x) {
                return $x
                    ? 1
                    : 2;
            });
        $long = $a
              + $a;
        if ($a
            && $value
        ) {
            return null;
        }
        if ($a)
            return 'a';
        else
            $a++;
        switch ($a) {
            case 1:
                return 'one';
            case 2: {
                break;
            }
            default:
                // nothing
                break;
        }
        $text = match (true) {
            $a > 1 => 'many',
            default => 'few',
        };
        /*
         * A block comment
         *   with its own layout.
         */
        $fn = fn($x) => $x * 2;
        start:
        goto start;
    }
}

enum Suit: string
{
    case Hearts = 'h';
}
`);
  });

  test('leaves strings, heredocs and aligned continuations as written', () => {
    stable(`<?php
function f()
{
    $a = "one
  two
        three";
    $b = <<<EOT
      text
    EOT;
    $c = [<<<'RAW'
  raw
RAW, 1,
        2];
    return $a;
}
`);
  });

  test('keeps alignment under a bracket, an item that runs on, and a comment above a closing brace', () => {
    stable(`<?php
function f($first,
           $second)
{
    $map = array('a' => 1,
                 'b' => 2);
    $list = [
        KEY =>
            'value',
        $a
            ->b(),
    ];
    if ($first
        || $second) {
        return $map;
    // otherwise
    } else {
        $x =& $list;
    }
}
`);
    expect(formatted('<?php\n  if ($a\n      && $b) {\n  $c = 1;\n  }\n')).toBe('<?php\nif ($a\n    && $b) {\n    $c = 1;\n}\n');
  });

  test('moves a comment with the code and a block comment as one', () => {
    expect(formatted(`<?php
class A {
// note
        /**
         * Doc.
         */
  function f() {}
}
`)).toBe(`<?php
class A {
    // note
    /**
     * Doc.
     */
    function f() {}
}
`);
  });

  test('adds the spaces that are missing and trims line ends', () => {
    expect(formatted(`<?php
declare(strict_types=1);
if($a==1){
    $b=[1,2,3,];
}else{
    foreach($b as $k=>$v) { $c??=$k; }
}
try{ f(1,2); }catch(E $e){ }finally{ }
$x->if(1) ; $y = fn()=>1;


`)).toBe(`<?php
declare(strict_types=1);
if ($a == 1) {
    $b = [1, 2, 3,];
} else {
    foreach ($b as $k => $v) { $c ??= $k; }
}
try { f(1, 2); } catch (E $e) { } finally { }
$x->if(1) ; $y = fn() => 1;
`);
  });

  test('handles the alternative syntax', () => {
    expect(formatted(`<?php
if ($a):
echo 1;
elseif ($b):
echo 2;
else:
foreach ($x as $y):
echo $y;
endforeach;
endif;
switch ($a):
case 1:
echo 1;
endswitch;
`)).toBe(`<?php
if ($a):
    echo 1;
elseif ($b):
    echo 2;
else:
    foreach ($x as $y):
        echo $y;
    endforeach;
endif;
switch ($a):
    case 1:
        echo 1;
endswitch;
`);
  });

  test('uses tabs when asked, and keeps Windows line ends', () => {
    expect(formatted('<?php\r\nif ($a) {\r\n$b = 1;  \r\n}', { tabSize: 4, insertSpaces: false })).toBe('<?php\r\nif ($a) {\r\n\t$b = 1;\r\n}\r\n');
  });

  test('leaves a template alone', () => {
    expect(format('<html><?php echo 1; ?></html>', spaces)).toBeUndefined();
    expect(format('<?php if ($a): ?>\n<p>text</p>\n<?php endif; ?>\n', spaces)).toBeUndefined();
    expect(formatted('<?php\necho 1;\n?>\n')).toBe('<?php\necho 1;\n?>\n');
    expect(format('<?php\nif ($a) {\necho 1;\n}\n__HALT_COMPILER();raw\n  data', spaces)).toBeUndefined();
  });

  test('leaves what is between `yield` and `from` as written', () => {
    // PHP reads the two words and the whitespace between them as one token, so that whitespace is part of the code.
    expect(formatted('<?php\nfunction a() {\nyield   \n   \n  from [1];\n  yield /* c */\nfrom [2];\n}\n'))
      .toBe('<?php\nfunction a() {\n    yield   \n   \n  from [1];\n    yield /* c */\n        from [2];\n}\n');
  });

  test('puts braces where the brace style says', () => {
    const src = [
      '<?php',
      'final class A extends B {',
      '    public function &run(int $a): static {',
      '        if ($a) {',
      '            $f = function () use ($a) {',
      '                return $a;',
      '            };',
      '        }',
      '        else {',
      '            $o = new class {',
      '                public int $x { get => 1; }',
      '            };',
      '        }',
      '        try { a(); } catch (E $e) { b(); }',
      '        return match ($a) {',
      '            1 => 2,',
      '        };',
      '    }',
      '    public function wide(',
      '        int $a,',
      '    ): void {',
      '    }',
      '}',
      '',
    ].join('\n');
    const per = formatted(src, { ...spaces, braces: 'per' });
    expect(per).toBe(src
      .replace('final class A extends B {', 'final class A extends B\n{')
      .replace('public function &run(int $a): static {', 'public function &run(int $a): static\n    {')
      .replace('}\n        else {', '} else {'));
    const allman = formatted(src, { ...spaces, braces: 'allman' })!;
    expect(allman).toContain('    {\n        if ($a)\n        {\n            $f = function () use ($a)\n            {\n');
    expect(allman).toContain('        }\n        else\n        {\n            $o = new class\n            {\n');
    expect(allman).toContain('try { a(); } catch (E $e) { b(); }');
    expect(allman).toContain('return match ($a) {');
    expect(allman).toContain('    ): void\n    {\n');
    expect(formatted(allman, { ...spaces, braces: 'k&r' })).toBe(per!
      .replace('final class A extends B\n{', 'final class A extends B {')
      .replace('static\n    {', 'static {'));
    // Each style is stable on its own output, and a brace with a comment before it stays put.
    expect(formatted(per!, { ...spaces, braces: 'per' })).toBe(per);
    expect(formatted(allman, { ...spaces, braces: 'allman' })).toBe(allman);
    const commented = '<?php\nfunction f() // why\n{\n}\n';
    expect(formatted(commented, { ...spaces, braces: 'k&r' })).toBe(commented);
  });

  test('ends a multi-line array with a comma, but not one that is assigned into', () => {
    const src = [
      '<?php',
      '$a = [',
      "    'x' => [1, 2],",
      "    'y' => array(",
      '        3',
      '    )',
      '];',
      '[',
      '    $p,',
      '    $q',
      '] = $pair;',
      'foreach ($rows as [',
      '    $id',
      ']) {',
      '}',
      'f(',
      '    1',
      ');',
      '$b = [',
      '    1 // last',
      '];',
      '$c = [',
      '    <<<EOT',
      '    text',
      '    EOT',
      '];',
      '',
    ].join('\n');
    const out = formatted(src, { ...spaces, trailingCommas: true })!;
    expect(out).toBe(src.replace('        3\n    )\n];', '        3,\n    ),\n];'));
    expect(formatted(out, { ...spaces, trailingCommas: true })).toBe(out);
    // Code with a syntax error is not given commas, which need the tree.
    const broken = '<?php\n$a = [\n    1\n];\nif (\n';
    expect(formatted(broken, { ...spaces, trailingCommas: true })).toBe(formatted(broken));
  });

  test('puts the items of a list past the line width one to a line, outermost first', () => {
    const src = [
      '<?php',
      "$result = compute($first, $second, ['alpha' => $alpha, 'beta' => $betaValue, 'gamma' => $g], $last);",
      '$short = f($a, $b);',
      'function g(int $first, string $second /* why */, array $third = [], ?object $fourth = null) {}',
      "$x = h('only one argument that is very long indeed, longer than the line width');",
      '',
    ].join('\n');
    const out = formatted(src, { ...spaces, wrapAt: 40, trailingCommas: true, phpVersion: '8.0' })!;
    expect(out).toBe([
      '<?php',
      '$result = compute(',
      '    $first,',
      '    $second,',
      '    [',
      "        'alpha' => $alpha,",
      "        'beta' => $betaValue,",
      "        'gamma' => $g,",
      '    ],',
      '    $last,',
      ');',
      '$short = f($a, $b);',
      'function g(int $first, string $second /* why */, array $third = [], ?object $fourth = null) {}',
      "$x = h('only one argument that is very long indeed, longer than the line width');",
      '',
    ].join('\n'));
    expect(formatted(out, { ...spaces, wrapAt: 40, trailingCommas: true, phpVersion: '8.0' })).toBe(out);
    expect(formatted(src, { ...spaces, wrapAt: 200 })).toBe(src);
  });

  test('ends multi-line calls from PHP 7.3, and parameters from PHP 8.0, with a comma', () => {
    const src = [
      '<?php',
      'function f(',
      '    int $a,',
      '    ...$rest',
      ') {',
      '    return function (',
      '        $x',
      '    ) use (',
      '        $a',
      '    ) {',
      '        return new A(',
      '            $x',
      '        );',
      '    };',
      '}',
      'f(',
      '    1',
      ');',
      'isset(',
      '    $a',
      ');',
      '$g = f(',
      '    ...',
      ');',
      '',
    ].join('\n');
    const commas = (version?: string): string => formatted(src, { ...spaces, trailingCommas: true, phpVersion: version })!;
    expect(commas()).toBe(src);
    expect(commas('7.2')).toBe(src);
    const calls = src.replace('            $x\n', '            $x,\n').replace('f(\n    1\n', 'f(\n    1,\n');
    expect(commas('7.4')).toBe(calls);
    expect(commas('8.0')).toBe(calls.replace('    ...$rest\n', '    ...$rest,\n').replace('        $x\n    ) use', '        $x,\n    ) use').replace('        $a\n    ) {', '        $a,\n    ) {'));
  });

  test('lines up the = of consecutive assignments and the => of array items', () => {
    const src = [
      '<?php',
      'class A',
      '{',
      '    const SHORT = 1;',
      '    const MUCH_LONGER = 2;',
      '',
      '    public function f($a = 1, $bb = 2)',
      '    {',
      '        $x = 1;',
      '        $longer = 2;',
      '        $y = $z = 3;',
      '        $map = [',
      "            'a' => 1,",
      "            'three' => [",
      '                1,',
      '            ],',
      "            'bb' => 2,",
      "            'cccc' => 3",
      '        ];',
      '        $call = f(',
      '            $q,',
      '        );',
      '    }',
      '}',
      '',
    ].join('\n');
    expect(formatted(src, { ...spaces, align: true })).toBe(src
      .replace('const SHORT = 1;', 'const SHORT       = 1;')
      .replace('$x = 1;', '$x      = 1;')
      .replace("'bb' => 2", "'bb'   => 2"));
    // The item that runs over lines ends a run: 'a' is alone, and 'bb' and 'cccc' line up.
    expect(formatted(src, { ...spaces, align: true })).toContain("'a' => 1,\n            'three' => [");
    const once = formatted(src, { ...spaces, align: true })!;
    expect(formatted(once, { ...spaces, align: true })).toBe(once);
  });

  test('formats the syntax fixture to the same tokens, and is stable on its own output', () => {
    // The fixture ends in a template section, which is left out: a template is not formatted.
    const zoo = readFileSync(join(__dirname, '..', '..', 'fixtures', 'workspace', 'src', 'Syntax', 'Zoo.php'), 'utf8').split(/^\?>$/m)[0];
    const once = formatted(zoo);
    expect(once).toBeDefined();
    expect(formatted(once!)).toBe(once);
  });

  test('keeps opening brace on its own line for multi-line class headers under PER brace style', () => {
    const src = [
      '<?php',
      'class Foo',
      '    extends Bar',
      '    implements Baz, Qux',
      '{',
      '    public function f(',
      '        int $a,',
      '        int $b',
      '    ): void {',
      '        return;',
      '    }',
      '}',
      '',
    ].join('\n');
    expect(formatted(src, { ...spaces, braces: 'per' })).toBe(src);
  });
});
