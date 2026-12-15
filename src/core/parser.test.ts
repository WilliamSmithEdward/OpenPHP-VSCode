import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { pathAt, walk, type Node } from './ast';
import { parse } from './parser';

const root = join(__dirname, '..', '..');

/** A readable error list: the message with the line it points at. */
function errorsOf(src: string): string[] {
  return parse(src).errors.map((error) => `${error.message} at line ${src.slice(0, error.start).split('\n').length}`);
}

function kinds(src: string): string[] {
  const out: string[] = [];
  walk(parse(src).program, (node) => void out.push(node.kind));
  return out;
}

describe('parser', () => {
  test('accepts every construct in the syntax fixture', () => {
    expect(errorsOf(readFileSync(join(root, 'fixtures/workspace/src/Syntax/Zoo.php'), 'utf8'))).toEqual([]);
  });

  test('accepts the bundled stubs', () => {
    // PHP reports `clone`, `exit` and `die` as functions, so the stubs declare what no file of PHP may. They declare
    // the constructs written like functions too, to hold the manual's words for them.
    const builtin = /^'(clone|exit|die|array|list|isset|unset|empty|echo|print|eval|include|include_once|require|require_once|__halt_compiler)' is a reserved word/;
    for (const file of readdirSync(join(root, 'stubs'))) {
      expect(errorsOf(readFileSync(join(root, 'stubs', file), 'utf8')).filter((error) => !builtin.test(error)), file).toEqual([]);
    }
  });

  test('reports what PHP calls a syntax error', () => {
    const wrong = [
      '$a = 1__0;', '$a = 100_;', '$a = 089;', '$a = 0x_1;',
      "echo <<<E\n  a\n    E;", "echo <<<E\n\ta\n    E;", 'echo <<<E\n a', 'echo "abc;', '/* never closed',
      'echo "\\u{zz}";', 'echo "\\u{110000}";', 'echo "$a[\'k\']";', 'echo "{$a{0}}";',
      'function exit() {}', 'class static {}', 'const return = 1;', 'use A as static;', 'goto die;', 'die: echo 1;', 'echo foreach;',
      'readonly interface A {}', 'final enum A {}', 'trait A extends B {}', 'interface A implements B {}', 'class A extends B, C {}', 'class A: int {}',
      'new A->b;', 'new A[0];', 'new A::C;', 'new (A)->b;', '$a = (void) f();', 'for (;(void) f(););', '$a = (real) $b;',
      'f(list($a));', 'function f(): ?A|B {}', 'function f(function $a) {}', 'class A { public ?static $x; }', 'class A { private (set) int $x; }',
      'function f() { const X = 1; }', 'function f() { use A; }', 'use A\\{};', 'use A\\{\\B};', 'use const A\\{function b};',
      'namespace namespace\\A;', 'function f() { global $a->b; }', 'A::X = 1;', '$a = &A::X;', 'new A() = 1;', 'unset(new A());', '$"a";',
    ];
    for (const src of wrong) {
      expect(errorsOf(`<?php\n${src}\n`), src).not.toEqual([]);
    }
    const right = [
      '$a = 1_000.5_0 + 0x1F + 0b1_1 + 0o17 + 017 + 08.5 + 1e1_0 + .5;',
      "echo <<<E\n    a\n\n      {$b[\n0]}\n    E;", 'echo "\\u{1F600} \\u{$a} \\\\u{zz}";', "echo '\\u{zz}';", 'echo "$a[k] {$a[\'k\']}";',
      'function readonly() {}', 'class enum {}', 'namespace A\\exit\\B;', 'class A { function exit() {} const static = 1; use T { f as exit; } }',
      'f(exit: 1); goto enum; enum: echo A::FOREACH, exit, die;', 'enum A: int implements B {}', 'interface A extends B, C {}',
      'new A()->b; new class {}->b(); new A::$b->c; new $a->b; new $a[0]; new static;',
      '(void) f(); for ((void) f(), (void) g(); (void) f(), $a; (void) f());',
      'list($a, list($b)) = $c; list("k" => list($a)) = $c; foreach ($a as list($b, $c)) {} foreach ($a as $k => list($b)) {}',
      'function f(?A $a, A|B|null $b, (A&B)|null $c, ?array ...$d): ?A {}', 'class A { const static X = 1; function f(): ?static {} }', 'class A { private(set) int $x; public static ?int $y; }',
      'namespace A { const X = 1; use B; } ', 'declare(strict_types=1, ticks=1);', 'function f() { global $a, $$b, ${"c"}; }',
      '$a = &$b; $a = &f(); $a = &A::$b; [$a, $b] = $c; A::$b = 1; $a->b = 1; $a[] = 1; unset($a, $a[0], $a->b);',
    ];
    for (const src of right) {
      expect(errorsOf(`<?php\n${src}\n`), src).toEqual([]);
    }
  });

  test('binds operators the way PHP does', () => {
    const shape = (src: string): string => {
      const show = (node: Node): string => {
        switch (node.kind) {
          case 'Binary': return `(${show(node.left)} ${node.op} ${show(node.right)})`;
          case 'Unary': return `(${node.op} ${node.operand ? show(node.operand) : ''})`;
          case 'Assign': return `(${show(node.target)} ${node.op} ${show(node.value)})`;
          case 'Ternary': return `(${show(node.cond)} ? ${node.then ? show(node.then) : ''} : ${show(node.else)})`;
          default: return src.slice(node.start, node.end);
        }
      };
      const statement = parse(src).program.body[1];
      return statement.kind === 'Simple' ? show(statement.exprs[0]) : statement.kind;
    };
    expect(shape('<?php 1 + 2 * 3;')).toBe('(1 + (2 * 3))');
    expect(shape('<?php 2 ** 3 ** 4;')).toBe('(2 ** (3 ** 4))');
    expect(shape('<?php -$a ** 2;')).toBe('(- ($a ** 2))');
    expect(shape('<?php !$a instanceof B;')).toBe('(! ($a instanceof B))');
    expect(shape('<?php $a . $b + 1;')).toBe('($a . ($b + 1))');
    expect(shape('<?php $a && $b = 1;')).toBe('($a && ($b = 1))');
    expect(shape('<?php $a = $b ?? $c ?? 1;')).toBe('($a = ($b ?? ($c ?? 1)))');
    expect(shape('<?php $a = $b ? 1 : 2;')).toBe('($a = ($b ? 1 : 2))');
    expect(shape('<?php $a or $b and $c;')).toBe('($a or ($b and $c))');
  });

  test('records what a name stands for', () => {
    const names: string[] = [];
    walk(parse('<?php new Foo(bar(BAZ), Qux::ONE); try {} catch (Err $e) {}').program, (node) => {
      if (node.kind === 'Name') {
        names.push(`${node.name}:${node.as}`);
      }
    });
    expect(names).toEqual(['Foo:class', 'bar:function', 'BAZ:const', 'Qux:class', 'Err:class']);
  });

  test('keeps a tree and reports the error when code is unfinished', () => {
    const src = '<?php\n$user->\n$next = 1;\nfunction f( {\n';
    const { program, errors } = parse(src);
    expect(errors.length).toBeGreaterThan(0);
    const arrow = src.indexOf('->') + 2;
    expect(pathAt(program, arrow).some((node) => node.kind === 'Member' && node.opEnd === arrow)).toBe(true);
    expect(kinds(src)).toContain('Function');
  });

  // Each of these was first found by changing one token of a valid file, and PHP gave the verdict.
  test('agrees with PHP about code that is one token away from valid', () => {
    const wrong = [
      '$a = 1', 'function f() { return 1 }', 'echo;', 'echo 1,;', 'return 1, 2;', 'break 1, 2;', 'for (;; $i++,) {}', '<?= ?>',
      // `A::{$b}` is a constant named by an expression, and no more a place than `A::B` is.
      'A::{$b} = 1;', 'A::{\'B\'} = 1;', 'A::{$b}++;', '++A::{$b};', '$x = &A::{$b};', 'foreach ($a as A::{$b}) {}', 'unset(A::{$b});', 'A::{$b} .= 1;', '$x = [&A::{$b}];',
      '5++;', '++5;', 'A::B++;', '++A;', '($a)++;', '++($a);', '$a++ ++;', 'f()++;', '++$a->b();', '$a++ = 1;', '++$a = 1;', '$a++->b;', '$a++[0];',
      // `&` in an array takes a place and nothing more.
      '$x = [&$a ?? 1];', '$x = [&$a => 1];', '$x = [&$a + 1];', '$x = [1 => &$a . "b", 2];', '[&$a + 1] = $c;', '$x = array(&$a ?? 1);', 'list(&$a ?? 1) = $b;',
      'f(&$a);', '$a = $b + &$c;', '$a = & &$b;', '$a = &($b);', '$a = &new A;', '$a = &$b = 1;', '[$a] = &$b;', '$a = [&f()];', '$a = [&1];', 'echo ...$a;', '$a = ...$b;',
      'new "x";', 'new 1;', 'new [1];', 'new __CLASS__;', 'new A(...);', '$a = 1[0];', '$a = 1.5->x;', '$a = 1(2);', '__DIR__();', '$a = __CLASS__::X;',
      "$a = <<<A\nx\nA[0];", "$a = <<<A\nx\nA->b;", "$a = <<<A\nx\nA(1);",
      'f(int);', 'f( string );', '$a(int);', 'new A(int);', '$a = function () {}();', '$a = function () {}->x;', '$a = match (1) { 1 => 2 }->x;', '$a = match (1) { => 2 };',
      'array($a) = $b;', '[$a] += $b;', '$a = [1, , 2];', '$a = [, 1];', 'f(1, ...);', 'f(a: 1, 2);', 'f(a: 1, ...$b);', 'f(...$a, 2);',
      '$a == $b == $c;', '$a < $b > $c;', '$a <=> $b <=> $c;',
      'foreach ($a as 1) {}', 'foreach ($a as f()) {}', 'foreach ($a as A::B) {}', 'foreach ($a as ($b)) {}', 'foreach ($a as array($b)) {}', 'foreach ($a as [$b] => $c) {}',
      'namespace;', 'function f();', 'function f(): int;', 'goto 1;', 'goto $a;', 'goto a\\b;', 'goto;', '__halt_compiler()', '__halt_compiler;',
      'try {} catch (static $e) {}', 'try {} catch (self $e) {}', 'class A extends self {}', 'class A implements parent {}', 'class A implements interface {}',
      'class A { $x; }', 'class A { int $x; }', 'class A { public var $x; }', 'class A { public $x, ; }', 'static $a, ;', 'class A { function f(); }', 'class A { case X; }',
      'abstract class A { abstract function f() {} }', 'interface A { function f() {} }',
      'unset();', 'isset();', 'empty();', 'eval();', 'unset($a + 1);', 'unset(f());', '$f = function () use () {};', '$a->b\\c;', '$a::\\b;',
      // What PHP's compiler refuses in a file that its grammar accepts.
      'class A { public public $x; }', 'class A { public private $x; }', 'class A { private(set) protected(set) int $x; }', 'class A { static static $x; }',
      'final final class A {}', 'class A { function __construct(public public $x) {} }', 'try {}', 'function f() { try {} }',
      'f() = 1;', '$a->b() = 1;', 'A::b() += 1;', '"x"->y = 1;', 'X["k"] = 1;', 'X->y = 1;', '[1][0] = 2;', 'A::B[0] = 1;', 'X->y++;', '++X[0];', '$x = &X[0];',
      'unset(X[0]);', 'foreach ($a as X[0]) {}', '[1] = $a;', '[$a, 1] = $b;', '["k" => "v"] = $a;', '[f()] = $a;', '[] = $a;', 'list() = $a;', '[$a, []] = $b;', '[array($a)] = $b;',
      'foreach ($a as []) {}', 'foreach ($a as [1]) {}',
      'switch ($a) { case 0: echo 1;', 'switch ($a): case 0: echo 1;', 'foreach ($a as &$k => $v) {}',
      '$a = unset($b);', 'f(unset($a));', 'unset($a) + 1;', 'for (unset($a);;) {}',
      '#[] class T {}', 'function f() { global A; }', 'f(A\\B: 1);', 'isset(...$a);', '$x = A:: #[ b ]\nc;',
      'function f(X|(AB) $v) {}', 'function f((A&B) $v) {}', 'function f(A&B|C $v) {}', 'function f(X|(A|B) $v) {}', 'function f(X|((A&B)) $v) {}',
      '$a = array(int);', 'if (int) {}', 'f(void);', 'function f(int) {}', 'switch (int) {}',
      '$t = "$r[]";', '$t = "$r[ 1]";', '$t = "$r[-a]";', '$t = "$r[1.5]";', '$t = "$r[1e5]";', '$t = "$r[a-b]";', '$t = "$r[$a[1]]";',
    ];
    for (const src of wrong) {
      expect(errorsOf(`<?php\n${src}\n`), src).not.toEqual([]);
    }
    const right = [
      'function f() { return ?><?php } while (1) { break ?><?php }', 'echo 1 ?>', 'for ($i = 0, $j = 1; ; $i++, $j--) {} for (;;) {}',
      'f(A::{$b}); A::{$b}(); $x = A::{$b}::C; $x = A::{$b}[0]; A::{$b}::$c = 1; A::${\'b\'} = 1; $x = clone A::{$b}; echo static::{$b};',
      '++$a->b; ++$a[0]; ++A::$b; $a::$b++; ++$$a; ++$a->b()->c; static::$x++; $a = ++$b ** 2; $c = $d++ + ++$e;',
      'f(...$a); $x = [...$a, &$b]; $y = array(&$a, "k" => &$b); foreach ($a as $k => &$v) {} $f = fn &($x) => $x;',
      '$a = &$b ? 1 : 2; $c = &$d ?? $e; $f = &$g->h(); $i = &A::j(); if ($k = &$l) {} $m = $n = &$o;',
      'function g() { yield & $a; $x = yield; yield -1; yield $k => $v; $y = yield * 2; }',
      'new class {}; new (f()); new $a->b; new $a["x"]; new A::$b; new self; new parent; new A(...$a); new A(a: 1);',
      '$a = null[0]; $b = __DIR__[0]; $c = __FUNCTION__->x; $d = "strlen"("x"); $e = [1, 2][0]; $f = "abc"->x;',
      "f(int: 1); f(\nint\n); $a = (int) $b; $c = ( int ) $b; $d = (\tstring\t) $b;",
      '$a = (function () {})(); $b = (fn () => 1)(); f(function () {}, fn () => 1); $c = fn () => fn () => 1;',
      '[$a, , $b] = $c; [, $a] = $c; list(, $x) = $c; [[, $a], $b] = $c; foreach ($a as [, $b]) {} $d = [1, 2, ];',
      'f(...); $o->m(...); f(1, ...$a, b: 2); f(...$a, ...$b); $a = clone($x); $b = clone(...$c);',
      '$r = $a == $b ? 1 : 2; $s = $a < $b == $c > $d; $t = ($a == $b) == $c; $u = $a ?: $b ?: $c; $v = $a ? 1 : ($b ? 2 : 3);',
      'foreach ($a as [$x, $y]) {} foreach ($a as list($x)) {} foreach ($a as $o->p) {} foreach ($a as A::$x) {} foreach ($a as $b[0]) {}',
      'namespace A; goto end; end: function &ref() {}', 'namespace { echo 1; }', "f();\n__halt_compiler();\nthis is \"not php", '__halt_compiler() ?>',
      'declare(ticks=1) f();', 'declare(ticks=1) if ($a) {} else {}', 'declare(ticks=1): f(); enddeclare;',
      'try {} catch (A|B $e) {} catch (\\C) {}', 'class A { var $x; public $y, $z; static $s; readonly int $r; }',
      'abstract class A { abstract function f(); function g() {} } interface I { function f(); } trait T { abstract function f(); }',
      'enum E { case A; const C = self::A; function f() {} }', 'interface I { public int $y { get; set; } }',
      '$a = isset($b, $c) && !empty($d) || eval("1"); exit(); unset($a[0], $a->b, A::$c, $$d); $f = function () use (&$a, $b) {};',
      '$a->class; $a->list; $a->function(); A::new(); $a::static; A::class;', '$a = match (1) { 1, 2, => 2, default => 3 };',
      'class A { protected private(set) int $y; public(set) int $z; public static final function f() {} function __construct(public readonly int $x) {} }',
      'final readonly class A {} abstract readonly class C {}', 'try {} finally {}', 'try { try {} finally {} } catch (E) {}',
      'function f() { yield 1; } $g = function () { yield; }; $h = fn () => yield 1; class A { function m() { yield from []; } public $p { get { yield 1; } } }',
      '$a->b()->c = 1; $a->b()[0] = 1; (f())->x = 1; A::$b[0] = 1; $a::$b[1][2] = 3; static::$x["k"] = 1; ($a)[0] = 1;',
      '[$a->b, $c[0], A::$d, $$e, [$f, [$g]]] = $j; [$a[], $b[]] = $c; [&$a, [&$b]] = $c; foreach ($a as [$b, [$c]]) {}',
      '$a[] = 1; $a[] += 1; $a[][] = 2; $a[]["k"] = 3; $a[]->b = 4; $b = $a[] = 5; $a[] = $b[] = 6; f($a[]); new A($a[]); $x = &$a[];',
      'function &f() { return $r[]; }',
      'function f(X|(A&B) $v): (A&B)|null {} function g(A&B &$v, A|B &...$w) {} #[A, ] class T {}',
      '$x = $a-> #[ b\nc; $y = $a?-> #[ b ]\nc; f(a: 1, class: 2); function h() { global $a, $$b, ${"c"}; } $x = (int)(float) $a; $y = [(int) $a];',
      'switch ($a): case 0: echo 1; endswitch; switch ($a) { } unset($a); if ($x) unset($a); else unset($b); $f = function () { unset($a); };',
      'foreach ($a as $k => &$v) {} $t = "$r[1]$r[a]$r[$b]$r[-1]$r[0x1F]$r[0b11]$r[017]$r[1_000] $r->a[1.5] $r [] {$r[1.5]}";',
    ];
    for (const src of right) {
      expect(errorsOf(`<?php\n${src}\n`), src).toEqual([]);
    }
  });

  test('takes `<?php` for a tag only before white space', () => {
    expect(kinds('<p><?php($a) ?></p>')).toEqual(['Program', 'Simple']);
    expect(errorsOf('<p><?php($a) ?></p>')).toEqual([]);
    expect(errorsOf('<?php')).toEqual([]);
    expect(kinds('<?php\techo 1;')).toContain('Literal');
  });

  test('ends a property name where a string does', () => {
    const names: string[] = [];
    walk(parse('<?php echo "$this->prop\\n $a->b\\\\c";').program, (node) => {
      if (node.kind === 'Ident') {
        names.push(node.name);
      }
    });
    expect(names).toEqual(['prop', 'b']);
  });

  test('reports a missing semicolon where it belongs', () => {
    expect(errorsOf('<?php\n$a = 1\n$b = 2;')).toEqual(["Expected ';' at line 2"]);
    expect(errorsOf('<?php\n$a = 1\n')).toEqual(["Expected ';' at line 2"]);
  });

  test('keeps an error at the end of the file inside the text', () => {
    // Found by the parser properties: the end of the file has no width, and its error once ended past the text.
    const src = '<?php\n<?php ';
    const errors = parse(src).errors;
    expect(errors.some((error) => error.message === 'Unexpected end of file')).toBe(true);
    expect(errors.every((error) => error.end <= src.length)).toBe(true);
  });

  test('finds variables inside interpolated strings', () => {
    const found: string[] = [];
    walk(parse('<?php $s = "a $one {$two->three()} \\$no"; $t = \'$four\';').program, (node) => {
      if (node.kind === 'Variable') {
        found.push(node.name);
      }
    });
    expect(found).toEqual(['$s', '$one', '$two', '$t']);
  });

  test('ends a heredoc at its label, not at the label inside an interpolation', () => {
    const src = '<?php\n$a = <<<EOT\n  {$o->f(\nEOT\n)} EOT stays\n  EOT;\n$b = b"x" . b\'y\' . b<<<X\nz\nX;\n$after = 1;';
    expect(errorsOf(src)).toEqual([]);
    expect(kinds(src).filter((kind) => kind === 'Assign')).toHaveLength(3);
  });

  test('gives up quietly on code nested deeper than a walker could follow', () => {
    const chain = `<?php $a = ${'('.repeat(100)}1${')'.repeat(100)}${' . $b'.repeat(1000)};`;
    let count = 0;
    walk(parse(chain).program, () => void count++);
    expect(count).toBeGreaterThan(2000);
    for (const src of [`<?php $a = ${'['.repeat(5000)}`, `<?php $a = 1${' . 1'.repeat(50000)};`, `<?php ${'if (1) '.repeat(20000)};`]) {
      expect(parse(src)).toMatchObject({ errors: [], program: { body: [] } });
    }
  });

  test('says where PHP surely runs out of parser stack, and nowhere short of it', () => {
    // `php -l` gave each verdict: the first of each pair is accepted, the second refused with "memory exhausted".
    const nest = (blocks: number, inner: number, open: string, close: string): string =>
      `<?php ${'{'.repeat(blocks)}${open.repeat(inner)}${open === '(' ? '1' : ''}${close.repeat(inner)}${inner ? ';' : ''}${'}'.repeat(blocks)}`;
    const refused = (src: string): boolean => parse(src).errors.some((error) => error.message.startsWith("PHP's parser runs out of memory"));
    for (const [blocks, inner, open, close] of [[0, 9995, '(', ')'], [0, 9995, '[', ']'], [4998, 0, '', ''], [4997, 1, '(', ')'], [4000, 1995, '(', ')']] as const) {
      expect(refused(nest(blocks, inner, open, close))).toBe(false);
      expect(refused(nest(inner ? blocks : blocks + 1, inner ? inner + 1 : 0, open, close))).toBe(true);
    }
  });

  test('reads past a run of prefix operators of any length', () => {
    // PHP accepts the first and refuses the other two; the run alone used to end the analysis.
    const run = '~!-+@'.repeat(1000);
    expect(parse(`<?php $a = [${run}$b instanceof C, 1];`).errors).toEqual([]);
    expect(parse(`<?php $a = [${run}$b, 1;`).errors).not.toEqual([]);
    expect(parse(`<?php $a = ${run.slice(0, 500)}else ${run}$b;`).errors).not.toEqual([]);
    expect(parse(`<?php $a = ${'-'.repeat(1)}$b + ${'!'.repeat(200)}$c = 1;`).errors).toEqual([]);
  });

  test('gives up quietly on a chain of elseifs or of strings within strings that is too long to follow', () => {
    const chain = (links: number): string => `<?php if ($a) {} ${'elseif ($a) {} '.repeat(links)}`;
    expect(kinds(chain(200)).filter((kind) => kind === 'If')).toHaveLength(201);
    expect(parse(chain(50000))).toMatchObject({ errors: [], program: { body: [] } });
    expect(parse(`<?php $a = <<<EOT\n${'{$a[".'.repeat(20000)}\nEOT;\n`).program.kind).toBe('Program');
    expect(parse(`<?php $a = "${'{$a["'.repeat(20000)}`).program.kind).toBe('Program');
    expect(parse(`<?php ${'$'.repeat(20000)}a;`).program.kind).toBe('Program');
  });

  test('finds the node at an offset in a list of any length', () => {
    const src = `<?php ${Array.from({ length: 500 }, (_, n) => `f${n}($a${n});`).join(' ')}`;
    const { program } = parse(src);
    for (const n of [0, 1, 31, 32, 250, 498, 499]) {
      const path = pathAt(program, src.indexOf(`$a${n})`) + 1);
      expect(path.map((node) => node.kind)).toEqual(['Program', 'Simple', 'Call', 'Arg', 'Variable']);
      expect((path[4] as { name?: string }).name).toBe(`$a${n}`);
    }
    // At the end of one statement, before the next: the statement that ends there.
    expect(pathAt(program, src.indexOf('f40(') - 1).map((node) => node.kind)).toEqual(['Program', 'Simple']);
  });

  test('never loops on arbitrary input', () => {
    for (const src of ['<?php }}}} ))) ]]]', '<?php class { function', '<?php $a = [1, 2', '<?php match', '<?php use A\\{', '<?php #[', '<?php new']) {
      expect(parse(src).program.kind).toBe('Program');
    }
  });
});
