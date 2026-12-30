import { describe, expect, test } from 'vitest';
import { check } from './checks';
import { compileErrors } from './compile';
import { format } from './format';
import { Index } from './index';
import { folds, selections, todos } from './ranges';
import { openDoc, Service } from './service';
import type { Sym } from './symbols';

function indexOf(src: string): Index {
  const index = new Index();
  index.set(openDoc('file:///a.php', `<?php\n${src}`).info);
  return index;
}
const names = (index: Index, fqn: string): string[] => index.hierarchy(fqn).map((sym) => sym.name);

describe('hierarchy', () => {
  test('is the class, then its traits, parents and interfaces, each depth first and once', () => {
    const index = indexOf(`
interface Shape {}
interface Named extends Shape {}
trait Inner {}
trait Outer { use Inner; }
class Base implements Shape {}
class Mid extends Base implements Named { use Outer; }
class Leaf extends Mid {}`);
    expect(names(index, 'Leaf')).toEqual(['Leaf', 'Mid', 'Outer', 'Inner', 'Base', 'Shape', 'Named']);
    expect(names(index, 'Missing')).toEqual([]);
  });

  test('visits a cycle once and still ends', () => {
    const index = indexOf('class A extends B {} class B extends C {} class C extends A {} class D extends D {}');
    expect(names(index, 'A')).toEqual(['A', 'B', 'C']);
    expect(names(index, 'C')).toEqual(['C', 'A', 'B']);
    expect(names(index, 'D')).toEqual(['D']);
    expect(index.complete('A')).toBe(true);
  });

  test('is complete only when everything above is indexed', () => {
    const index = indexOf('class Base extends Elsewhere {} class Leaf extends Base {} class Alone {} class Whole extends Alone {}');
    expect(index.complete('Leaf')).toBe(false);
    expect(index.complete('Whole')).toBe(true);
    expect(index.complete('Missing')).toBe(false);
  });

  test('demands an implementation below an interface or an abstract method', () => {
    const index = indexOf(`
interface Shape {}
abstract class Drawn { abstract function draw(); }
class Plain {}
class Child extends Plain {}
class Square extends Child implements Shape {}
class Circle extends Drawn {}`);
    expect(['Plain', 'Child', 'Square', 'Circle', 'Shape'].map((name) => index.demands(name))).toEqual([false, false, true, true, true]);
  });

  test('forgets what it worked out when a file changes', () => {
    const index = indexOf('class Leaf extends Base {}');
    expect(index.complete('Leaf')).toBe(false);
    index.set(openDoc('file:///b.php', '<?php class Base { function hello() {} }').info);
    expect(index.complete('Leaf')).toBe(true);
    expect(index.member('Leaf', ['method'], 'HELLO')?.name).toBe('hello');
    index.delete('file:///b.php');
    expect(names(index, 'Leaf')).toEqual(['Leaf']);
    expect(index.member('Leaf', ['method'], 'hello')).toBeUndefined();
  });

  test('keeps cached hierarchies and updates offsets when an edit stays inside a body', () => {
    const index = indexOf('class Base { function hello() { return 1; } }\nclass Leaf extends Base { function world() { return 2; } }');
    const cached = index.members('Leaf');
    const beforeWorld = index.member('Leaf', ['method'], 'world')!.nameStart;
    const edited = '<?php\nclass Base { function hello() { $x = 123456; return $x; } }\nclass Leaf extends Base { function world() { return 2; } }';
    expect(index.set(openDoc('file:///a.php', edited).info)).toBe(false);
    // Same cached array reference proves memberCache was preserved across the body-only edit.
    expect(index.members('Leaf')).toBe(cached);
    const afterWorld = index.member('Leaf', ['method'], 'world')!.nameStart;
    expect(afterWorld).toBeGreaterThan(beforeWorld);
    expect(edited.slice(afterWorld, afterWorld + 5)).toBe('world');
    expect(index.files.get('file:///a.php')!.byStart.get(afterWorld)?.name).toBe('world');
    // Adding a declaration invalidates the cache as before.
    expect(index.set(openDoc('file:///a.php', `${edited.slice(0, -1)} function added() {} }`).info)).toBe(true);
    expect(index.members('Leaf')).not.toBe(cached);
    expect(index.member('Leaf', ['method'], 'added')?.name).toBe('added');
  });

  test('buckets declarations by initial letter for completion', () => {
    const index = indexOf('class Alpha {} class acorn {} class Beta {} function apply() {}');
    const classesA: string[] = [];
    index.eachInitial('class', 'a'.charCodeAt(0), (sym) => { classesA.push(sym.name); });
    expect(classesA).toEqual(['Alpha', 'acorn']);
    const funcsA: string[] = [];
    index.eachInitial('function', 'a'.charCodeAt(0), (sym) => { funcsA.push(sym.name); });
    expect(funcsA).toEqual(['apply']);
  });

  test('buckets declarations by top-level namespace for qualified completion', () => {
    const index = indexOf('namespace Acme\\Sub; class One {} namespace Other; class Two {}');
    const acme: string[] = [];
    index.eachRoot('class', 'acme', (sym) => { acme.push(sym.fqn); });
    expect(acme).toEqual(['Acme\\Sub\\One']);
    const other: string[] = [];
    index.eachRoot('class', 'other', (sym) => { other.push(sym.fqn); });
    expect(other).toEqual(['Other\\Two']);
  });

  test('ranks workspace symbol search by exact, prefix, substring and subsequence', () => {
    const index = new Index();
    index.set(openDoc('file:///a.php', '<?php\nnamespace App;\nclass User {}\nclass UserService { function save() {} }\nclass SuperUser {}\nclass U_S_E_R {}').info);
    expect(index.search('User', 10).map((sym) => sym.name)).toEqual(['User', 'UserService', 'SuperUser', 'U_S_E_R']);
    expect(index.search('App\\UserService::save', 10).map((sym) => sym.fqn)).toEqual(['App\\UserService::save']);
    expect(index.search('User', 2).map((sym) => sym.name)).toEqual(['User', 'UserService']);
    expect(index.search('', 2)).toHaveLength(2);
  });
});

/**
 * Files a generator could write, each far larger than the corpus holds. All of
 * them take well under half a second; a walk that is quadratic in the file's
 * length takes minutes, so a generous limit still catches one.
 */
describe('a generated file', () => {
  const LIMIT_MS = 5000;
  const many = (count: number, each: (n: number) => string): string => Array.from({ length: count }, (_, n) => each(n)).join(' ');
  const cases: Record<string, string> = {
    'a long run of statements': '$a = $b + 1; '.repeat(100000),
    'a long chain of else-ifs': `if ($a) {} ${'elseif ($a) {} '.repeat(50000)}`,
    'strings nested in strings': `$a = ${'"{$a["'.repeat(5000)}`,
    'a class of many methods': `class Big { ${many(20000, (n) => `function m${n}(int $a) { return $this->m${(n * 7) % 20000}(1); }`)} }`,
    'a long chain of classes': `class C0 {} ${many(5000, (n) => `class C${n + 1} extends C${n} { function f${n}() {} }`)} (new C5000)->f1();`,
    'a long chain of overrides': `class D0 { function f() {} } ${many(5000, (n) => `class D${n + 1} extends D${n} { function f() {} }`)}`,
    'one variable assigned many times': `function f() { ${'$v = $v + 1; if ($v instanceof Foo) { $v->x(); } '.repeat(20000)} }`,
    'many calls': `function foo(int $a) {} ${'foo($a); strlen("x"); '.repeat(50000)}`,
    'many closures passed to calls': `class U {} /** @param callable(U, int): void $f */ function each(callable $f) {} ${'each(fn($u, $n) => $u); '.repeat(30000)}`,
    'a long array': `class Foo {} $a = [${"'k' => new Foo(), ".repeat(100000)}];`,
    'many functions, labels and loops': `${many(20000, (n) => `function g${n}($a) { l${n}: while ($a) { break; } goto l${n}; }`)} ${many(20000, (n) => `g${n}($a);`)}`,
    'a class of many members': `class Wide { ${many(20000, (n) => `const K${n} = ${n}; public int $p${n} = ${n};`)} } class Wider extends Wide { ${many(20000, (n) => `public int $p${n} = 1;`)} }`,
  };
  for (const [name, body] of Object.entries(cases)) {
    test(`${name} is answered in time`, () => {
      const src = `<?php ${body}`;
      const start = performance.now();
      const doc = openDoc('file:///big.php', src);
      const index = new Index();
      index.set(doc.info);
      const service = new Service(index);
      check(service, doc, { undefinedNames: true, phpVersion: '7.4' });
      expect(compileErrors(doc.program, doc.src)).toEqual([]);
      service.hover(doc, Math.floor(src.length / 2));
      service.complete(doc, src.length - 2);
      format(src, { tabSize: 4, insertSpaces: true });
      service.inlayHints(doc, { start: 0, end: src.length }, { names: 'all', variables: true, returns: true });
      service.semanticTokens(doc, { start: 0, end: src.length }, () => false);
      folds(doc);
      todos(src, ['TODO', 'FIXME']);
      service.seeReferences(doc);
      selections(doc, Math.floor(src.length / 2));
      service.inlineValues(doc, 0, src.length - 2);
      service.dependencies(doc, doc.program);
      // What the code lenses of the file count before any is shown.
      const declared = (syms: Sym[]): Sym[] => syms.flatMap((sym) => [sym, ...declared(sym.members ?? [])]);
      declared(doc.info.symbols).forEach((sym) => [service.implemented(sym), service.base(sym)]);
      expect(performance.now() - start).toBeLessThan(LIMIT_MS);
    });
  }
});

test('editing a .phpstorm.meta.php file updates Index.metaTable and Index.hasMeta', () => {
  const index = new Index();
  expect(index.hasMeta).toBe(false);
  const uri = 'file:///workspace/.phpstorm.meta.php';
  const v1 = openDoc(uri, "<?php\nnamespace PHPSTORM_META {\n    override(\\Container::get(0), map(['a' => \\Alpha::class]));\n}\n");
  expect(index.set(v1.info)).toBe(true);
  expect(index.hasMeta).toBe(true);
  expect(index.metaOverrides('Container::get')).toHaveLength(1);
  const v2 = openDoc(uri, "<?php\nnamespace PHPSTORM_META {\n    override(\\Container::get(0), map(['a' => \\Alpha::class, 'b' => \\Beta::class]));\n}\n");
  expect(index.set(v2.info)).toBe(true);
  const rules = index.metaOverrides('Container::get');
  expect(rules).toHaveLength(1);
  expect(Object.keys(rules[0].map ?? {})).toEqual(['a', 'b']);
});

test('Index.search ranks project symbols ahead of vendor/ and scores CamelCase acronyms above substrings', () => {
  const index = new Index();
  index.set(openDoc('file:///ws/vendor/pkg/UserRepository.php', '<?php namespace Vendor; class UserRepository {}').info);
  index.set(openDoc('file:///ws/src/UserRepository.php', '<?php namespace App; class UserRepository {}').info);
  index.set(openDoc('file:///ws/src/UrlHelper.php', '<?php namespace App; class UrlHelper {}').info);
  const exact = index.search('UserRepository', 10);
  expect(exact[0].uri).toContain('/src/');
  expect(exact[1].uri).toContain('/vendor/');
  const acronym = index.search('UR', 10);
  expect(acronym.slice(0, 2).map((s) => s.name)).toEqual(['UrlHelper', 'UserRepository']);
});

test('Index.countSymbols separates workspace declarations from stubs and revision tracks structural edits', () => {
  const index = new Index();
  const stub = 'file:///ext/stubs/core.php';
  const app = 'file:///ws/src/App.php';
  const poly = 'file:///ws/vendor/polyfill.php';
  const r0 = index.revision;
  index.set(openDoc(stub, '<?php class DateTime {} function str_contains(string $h, string $n): bool {} const PHP_EOL = "\\n";').info);
  const r1 = index.revision;
  expect(r1).toBeGreaterThan(r0);
  expect(index.symbolCount).toBe(3);
  expect(index.countSymbols((uri) => uri !== stub)).toBe(0);
  expect(index.countSymbols((uri) => uri === stub)).toBe(3);

  index.set(openDoc(app, '<?php namespace App; class Widget { public function run(): int { return 1; } }').info);
  const r2 = index.revision;
  expect(r2).toBeGreaterThan(r1);
  expect(index.countSymbols((uri) => uri !== stub)).toBe(1);

  // Body-only edit does not bump revision.
  expect(index.set(openDoc(app, '<?php namespace App; class Widget { public function run(): int { return 2; } }').info)).toBe(false);
  expect(index.revision).toBe(r2);

  // A workspace polyfill of a built-in stub symbol counts as a workspace symbol without duplicating the stub count.
  index.set(openDoc(poly, '<?php function str_contains(string $h, string $n): bool { return true; }').info);
  expect(index.countSymbols((uri) => uri !== stub)).toBe(2);
  expect(index.countSymbols((uri) => uri === stub)).toBe(3);

  index.delete(app);
  expect(index.revision).toBeGreaterThan(r2);
  expect(index.countSymbols((uri) => uri !== stub)).toBe(1);
});
