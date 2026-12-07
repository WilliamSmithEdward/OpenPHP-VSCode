import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { compile, compileErrors, type Taken } from './compile';
import { parse } from './parser';

const root = join(__dirname, '..', '..');
const BUILTINS: Record<string, Taken[]> = {
  strlen: [{ byRef: false, variadic: false }],
  array_push: [{ byRef: true, variadic: false }, { byRef: false, variadic: true }],
};

/** What the compiler pass reports for code that parses, as messages. */
function refused(src: string): string[] {
  const { program, errors } = parse(src);
  expect(errors, src).toEqual([]);
  return compileErrors(program, src, (name) => BUILTINS[name]).map((error) => error.message);
}

// Each snippet below was given to `php -l`, which refused the first list and accepted the second.
describe('compiler rules', () => {
  test('reports what PHP refuses in code that parses', () => {
    const wrong = [
      // `yield` outside a function, where PHP compiles it.
      'yield 1;', '$a = yield;', 'if (1) { yield 1; }', '$f = fn () => 1; yield 2;', '$x = true ? 1 : yield;', '$x = true && yield;',
      // `[]` names a new item, so it cannot be read.
      '$t = $r[];', '$t = $r[] + 1;', '$t = 1 . $r[];', '$a[] == $b;', 'echo $a[];', '$a[];', '$t = $r[] ?? 1;', 'unset($a[]);',
      '$t = -$r[];', '$t = !$r[];', '$t = (int) $r[];', '$t = $r[] ? 1 : 2;', '$t = $c ? $r[] : 2;', 'print $r[];', '$t = clone $r[];', 'throw $r[];',
      'strlen($a[]);', 'function f($x) { } function g() { f($a[]); }',
      'function f() { return 1 && $a[]; }', 'function f() { return $x && $a[]; }', 'function f() { return 0 ? $a[] : 1; }', 'function f() { if (0) { return $a[]; } }',
      // `?->` reads.
      '$a?->b = 1;', '$a?->b++;', 'unset($a?->b);', '$x = &$a?->b;', 'foreach ($a as $b?->c) {}', '$a?->b ??= 1;', 'function &f() { return $a?->b; }',
      // Classes and their members.
      'abstract final class A {}', 'class A { public parent $x; }', 'interface I { const parent X = 1; }',
      'class A { function __unserialize(string $a) {} }', 'class A { function __toString() { return; } }',
      'class A { function __construct(public private(set) $p) {} }',
      'class A { public mixed $x; } class B extends A { public $x; }', 'class A { public $x; } class B extends A { public mixed $x; }',
      'class A { public int $x; } class B extends A { public Foo $x; }',
      'abstract class P { abstract public mixed $x { get; set; } } class C extends P { public $x; }',
      'class C { #[\\Override] function g() {} }', 'class P { function f() {} } class C extends P { #[\\Override] function g() {} }',
      'class C { public string $p { set(int $value) {} } }', 'class C { public string $p { set($value) {} } }',
      'class A { public int $b { set {} } } class B extends A { public Foo $b { set {} } }',
      'class P { public $a { get => 1; } } class C extends P { public $b { get => parent::$a::get(); } }',
      'class P { public $a { get => 1; } } class C extends P { function f() { return parent::$a::get(); } }',
      'function f(A|(A&B) $v) {}', 'function f(X|(A&B)|(B&A) $v) {}',
      // A method takes every call the one it overrides takes, and returns nothing that one does not.
      'class P { function f($a) {} } class C extends P { function f() {} }', 'class P { function f() {} } class C extends P { function f($a) {} }',
      'class P { function f($a = 1) {} } class C extends P { function f($a) {} }', 'class P { function f(&$a) {} } class C extends P { function f($a) {} }',
      'class P { function f(...$a) {} } class C extends P { function f($a) {} }', 'class P { function f(int ...$a) {} } class C extends P { function f(string ...$b) {} }',
      'class P { function f($a) {} } class C extends P { function f(int $a) {} }', 'class P { function f(?int $a) {} } class C extends P { function f(int $a) {} }',
      'class P { function f(int $a = null) {} } class C extends P { function f(int $a = 1) {} }', 'class P { function f(iterable $a) {} } class C extends P { function f(array $a) {} }',
      'class P { function f(Foo $a) {} } class C extends P { function f(int $a) {} }', 'class P { function f(callable $a) {} } class C extends P { function f(Closure $a) {} }',
      'class P { function f(Foo&Bar $a) {} } class C extends P { function f(int $a) {} }', 'class P { function f(self $a) {} } class C extends P { function f(int $a) {} }',
      'class P { function f(): int {} } class C extends P { function f() {} }', 'class P { function f(): int {} } class C extends P { function f(): ?int {} }',
      'class P { function f(): mixed {} } class C extends P { function f(): void {} }', 'class P { function f(): void {} } class C extends P { function f(): int {} }',
      'class P { function f(): never {} } class C extends P { function f(): int {} }', 'class P { function f(): array {} } class C extends P { function f(): iterable {} }',
      'class P { function f(): string {} } class C extends P { function f(): Stringable {} }', 'class P { function f(): static {} } class C extends P { function f(): int {} }',
      'class P { function &f() {} } class C extends P { function f() {} }', 'class P { function f($a) {} } class M extends P { } class C extends M { function f() {} }',
      'abstract class P { abstract function __construct($a); } class C extends P { function __construct() {} }',
      'abstract class A { abstract function __construct(int $x); } class B extends A { function __construct(int|string $x) {} } class C extends B { function __construct(string $x) {} }',
      // `#[\Override]` is for a method or a property that overrides one.
      'class C { #[\\Override] public $p; }', 'class P { private $p; } class C extends P { #[\\Override] public $p; }', 'class C { function __construct(#[\\Override] public $p) {} }',
      'class C { function __construct(#[\\Override] $p) {} }', 'class C { #[\\Override] const X = 1; }', 'class C { public $p { #[\\Override] get => 1; } }',
      '#[\\Override] function f() {}', '#[\\Override] class C {}', 'use Override as O; class C { #[O] function g() {} }', 'interface I { #[\\Override] public $p { get; } }',
      '$f = #[\\Override] function () {};', 'enum E { #[\\Override] case A; }', '#[\\Override] const X = 1;', 'class C { #[A($x)] public $p; }', 'class C { function f(#[A(f())] $p) {} }',
      // Nothing jumps into a `finally` block or out of one.
      'function f() { try { } finally { goto a; } a: }', 'function f() { try { } finally { a: } goto a; }', 'function f() { try { } finally { try { } finally { goto a; } a: } }',
      'function f() { while (1) { try { } finally { continue; } } }',
      // `$this` is PHP's to set, and `isset` asks about a place.
      'class A { function f() { $this = 1; } }', 'class A { function f() { unset($this); } }', 'class A { function f() { foreach ($x as $this) {} } }',
      'class A { function f() { [$this] = $x; } }', 'class A { function f() { global $this; } }', 'class A { function f() { static $this; } }',
      'isset(-$a);', 'isset(f());', 'isset(A::B);', 'isset([true]);',
      // Values PHP works out as it compiles.
      '$x = new (array(1));', '$x = new (1.5);', '$x = new (null);', 'function f(string $x = 1 - 2 - 3) {}',
      '$x = match (1) { default => 2, default => 3 };', '[...$a] = $b;',
    ];
    for (const src of wrong) {
      expect(refused(`<?php\n${src}\n`), src).not.toEqual([]);
    }
  });

  test('says nothing about what PHP accepts', () => {
    const right = [
      '$a[] = 1; $a[][] = 2; $b = $a[] = 5; f($a[]); new A($a[]); $x = &$a[]; array_push($a[], 1); strlen(...[$a]);',
      // PHP works out each item of an array before compiling it, and drops the side of a `?:` it knows it will not take.
      '$x = [true ? 1 : yield];', '$x = ["t" ? [$a, $b] = K : yield $b];', '$x = false && yield;', '$x = [1 ?? yield];', '$x = [(true ? 1 : yield)[0]];', '$x = [PHP_EOL ? 1 : yield];',
      // PHP does not compile what `false &&` and `true ||` skip, and learns what a function takes after compiling it.
      'function f() { return 0 && $a[]; }', 'function f() { return true or $a[]; }', 'function f() { return 0 && (1 || $a[]); }',
      'function f($x) { f($a[]); }', 'function g() { f($a[]); } function f($x) { }',
      'f($a?->b);', 'foreach ($a?->b as &$c) {}', '$a[$b?->c] = 1;', 'isset($a?->b);',
      'trait T { public parent $x; }', 'class A extends B { public parent $x; }',
      'class A { function __unserialize(array $a) {} }', 'class A { function __set($a, $b): never {} }',
      'class A { public iterable $x; } class B extends A { public array|Traversable $x; }',
      'class A { public ?Foo $x; } class B extends A { public Foo|null $x; }',
      'abstract class P { abstract public int $x { get; set; } } class C extends P { public int $x; }',
      "isset('a'[0], f()->a, $a?->b, A::$b, ($c));",
      'class P { function f() {} } class C extends P { #[\\Override] function f() {} }', 'namespace N; class C { #[Override] function g() {} }',
      'abstract class G { abstract function __construct(); } class P extends G { function __construct() {} } class C extends P { #[\\Override] function __construct() {} }',
      'class C { public string $p { set(string|int $value) {} } }', 'class A { public Foo $b { set {} } } class B extends A { public ?Foo $b { set {} } }',
      'class A { function f() { $this->a = 1; $this[0] = 2; $x = &$this; $this += 1; unset($this->a); } }',
      'class P { public $a { get => 1; } } class C extends P { public $a { get => parent::$a::get(); } function f() { return (parent::$a)::get(); } }',
      'class P { function f() {} } class C extends P { function f($a = 1, ...$b) {} }', 'class P { function f($a, $b) {} } class C extends P { function f(...$a) {} }',
      'class P { function f(int $a) {} } class C extends P { function f($a) {} }', 'class P { function f(int $a) {} } class C extends P { function f(?int $a) {} }',
      'class P { function f(?int $a) {} } class C extends P { function f(int $a = null) {} }', 'class P { function f(Foo $a) {} } class C extends P { function f(Bar $a) {} }',
      'class P { function f(Closure $a) {} } class C extends P { function f(callable $a) {} }', 'class P { function f(array $a) {} } class C extends P { function f(iterable $a) {} }',
      'class P { function f(): int|string {} } class C extends P { function f(): int {} }', 'class P { function f(): void {} } class C extends P { function f(): never {} }',
      'class P { function f(): iterable {} } class C extends P { function f(): Generator {} }', 'class P { function f(): bool {} } class C extends P { function f(): false {} }',
      'class P { function f() {} } class C extends P { function &f() {} }', 'class P { private function f($a) {} } class C extends P { function f() {} }',
      'class P { function __construct($a) {} } class C extends P { function __construct() {} }', 'class P { function __toString(): string {} } class C extends P { function __toString() {} }',
      'class C extends P { function f() {} } class P { function f($a) {} }', 'class P { function f($a) {} } interface I {} class C extends P implements I { function f() {} }',
      'class X {} abstract class A { abstract function __construct(X $x); } class B extends A { function __construct(object $x) {} } class C extends B { function __construct(Y $x) {} }',
      'class P { public $p; } class C extends P { #[\\Override] public $p; }', 'class P { public $p; } class C extends P { function __construct(#[\\Override] public $p) {} }',
      'class P { public $p { set { $this->p = 1; } } } class C extends P { public $p { #[\\Override] get => 2; } }', 'trait T { #[\\Override] public $p; }',
      '#[\\DelayedTargetValidation] #[\\Override] class C {}', 'namespace N; class C { #[namespace\\Override] function g() {} }', 'class C { #[A(1 + 2)] public $p; }',
      'function f() { try { } finally { goto a; a: } }', 'function f() { try { goto a; } finally { } a: }', 'function f() { try { } finally { while (1) { break; } } }',
      'function f() { try { a: } finally { } goto a; }',
      '$x = new (array($a));', "$x = new ('a' . 'b');", '$x = new (A);', 'function f(int $x = 1 - 2 - 3) {}',
      '$x = match (1) { default => 2, 1 => 3 };', 'declare(strict_types=0x1);',
    ];
    for (const src of right) {
      expect(refused(`<?php\n${src}\n`), src).toEqual([]);
    }
  });

  test('finds what a class inherits however far above it was declared', () => {
    // PHP gave the same verdicts on each of these at every depth.
    const chain = (depth: number, top: string, bottom: string): string =>
      `<?php\nclass C0 { ${top} }\n${Array.from({ length: depth }, (_, n) => `class C${n + 1} extends C${n} { function g${n}() {} }`).join('\n')}\nclass Last extends C${depth} { ${bottom} }\n`;
    for (const depth of [1, 2, 3, 6, 7, 8, 37, 100, 1000]) {
      const wrong = [
        ['final function f() {}', 'function f() {}'], ['function f() {}', '#[\\Override] function h() {}'], ['private function f() {}', '#[\\Override] function f() {}'],
        ['public int $x;', 'public string $x;'], ['static function f() {}', 'function f() {}'],
      ];
      const right = [
        ['final function f() {}', 'function h() {}'], ['function f() {}', '#[\\Override] function f() {}'], ['', `#[\\Override] function g${Math.floor(depth / 2)}() {}`],
        ['public int $x;', 'public int $x;'],
      ];
      wrong.forEach(([top, bottom]) => expect(refused(chain(depth, top, bottom)), `${depth}: ${top} / ${bottom}`).toHaveLength(1));
      right.forEach(([top, bottom]) => expect(refused(chain(depth, top, bottom)), `${depth}: ${top} / ${bottom}`).toEqual([]));
    }
  });

  test('agrees with PHP on the snippets it was asked about', () => {
    // fixtures/compile holds snippets `php -l` refused and snippets it accepted, a line of --- between them.
    // PHP knows its own classes as it compiles, and the compiler is told of those the snippets name.
    // Each with what it inherits from, as the stubs say in the editor.
    const natives = new Map(Object.entries({
      countable: [], closure: [], stringable: [], traversable: [], arrayaccess: [], unitenum: [], datetimeinterface: [], throwable: ['stringable'],
      exception: ['throwable'], iterator: ['traversable'], iteratoraggregate: ['traversable'], generator: ['iterator'], datetime: ['datetimeinterface'],
    } as Record<string, string[]>));
    const below = (name: string, of: string): boolean => name === of || (natives.get(name) ?? []).some((parent) => below(parent, of));
    const native = (name: string, of?: string): boolean => natives.has(name) && (of === undefined || below(name, of));
    const verdict = (snippet: string): boolean => {
      const src = `<?php\n${snippet}\n`;
      const { program, errors } = parse(src);
      expect(errors, snippet).toEqual([]);
      return compileErrors(program, src, undefined, undefined, native).length === 0;
    };
    const cases = (file: string): string[] => readFileSync(join(root, 'fixtures/compile', file), 'utf8').replace(/\r/g, '').split('\n---\n').map((snippet) => snippet.replace(/\n$/, ''));
    cases('refused.txt').forEach((snippet) => expect(verdict(snippet), snippet).toBe(false));
    cases('accepted.txt').forEach((snippet) => expect(verdict(snippet), snippet).toBe(true));
  });

  test('warns of ${...} in a string, as PHP does, only where PHP compiles it', () => {
    // `php -l` prints one deprecation for each `${` here but the one right of `false &&`.
    const src = '<?php function f() { $a = 1; $b = [1]; $n = "a"; return "${a} ${b[0]} ${$n}" . (false && "${a}") . (PHP_EOL || "${a}"); }';
    const { program } = parse(src);
    expect(compile(program, src, undefined, (name) => (name === 'PHP_EOL' ? '"\\n"' : undefined)).deprecations.map((item) => [src.slice(item.start, item.end), item.message])).toEqual([
      ['a', 'Using ${var} in strings is deprecated, use {$var} instead'],
      ['b', 'Using ${var} in strings is deprecated, use {$var} instead'],
      ['${$n}', 'Using ${expr} (variable variables) in strings is deprecated, use {${expr}} instead'],
    ]);
  });

  test('accepts the syntax zoo', () => {
    expect(refused(readFileSync(join(root, 'fixtures/workspace/src/Syntax/Zoo.php'), 'utf8'))).toEqual([]);
  });
});
