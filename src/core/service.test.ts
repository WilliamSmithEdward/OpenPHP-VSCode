import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, test } from 'vitest';
import { Index } from './index';
import { indexDoc, manualPage, openDoc, Service, type Doc } from './service';
import { fieldNames, readIdeJson } from './idejson';

const USER = `<?php
namespace App\\Model;

/**
 * A person who can sign in.
 * @property-read string $initials
 * @method static User guest()
 */
class User extends Person implements \\Countable
{
    use Greets;
    public const ADMIN = 'admin';
    public static int $count = 0;
    private array $secrets = [];
    /** @var Role[] */
    public array $roles = [];

    public function __construct(public readonly string $name, protected ?User $manager = null) {}

    /** The name shown in the header. */
    public function getName(): string { return $this->name; }
    public function getManager(): ?User { return $this->manager; }
    /** @return $this */
    public function rename(string $name, bool $notify = false): static { return $this; }
    public static function create(string $name): self { return new self($name); }
    private function hidden(): void {}
    public function count(): int { return 0; }
}
class Person { public int $age = 0; protected function legalName(): string { return ''; } }
trait Greets { public function greet(string $greeting = 'Hello'): string { return $greeting; } }
class Role { public string $title = ''; }
enum Status: string { case Active = 'a'; case Banned = 'b'; public function label(): string { return ''; } }
function find_user(int $id): ?User { return null; }
const DEFAULT_ROLE = 'member';
`;

const stubs = join(__dirname, '..', '..', 'stubs');
let index: Index;
let service: Service;

/** Adds a file to the project. A `|` in the source marks an offset and is removed. */
function file(uri: string, marked: string): { doc: Doc; at: number } {
  const at = marked.indexOf('|');
  const doc = openDoc(uri, at < 0 ? marked : marked.slice(0, at) + marked.slice(at + 1));
  index.set(doc.info);
  return { doc, at };
}

const labels = (marked: string): string[] => {
  const { doc, at } = file('test.php', marked);
  return service.complete(doc, at).map((item) => item.label);
};

const hover = (marked: string): string | undefined => {
  const { doc, at } = file('test.php', marked);
  return service.hover(doc, at)?.code;
};

/** The type worked out for what is at the caret, as written in full and without leading backslashes. */
const typeAt = (marked: string): string | undefined => {
  const { doc, at } = file('test.php', marked);
  return service.resolveAt(doc, at)?.type?.replace(/(^|[^\w\\])\\/g, '$1');
};

beforeEach(() => {
  index = new Index();
  service = new Service(index);
  for (const name of readdirSync(stubs)) {
    file(`stubs/${name}`, readFileSync(join(stubs, name), 'utf8'));
  }
  file('User.php', USER);
});

describe('completion', () => {
  test('names the parameters a call has yet to be given, where an argument starts', () => {
    const head = '<?php\nnamespace App\\Model;\n';
    expect(labels(`${head}find_user(|);`)).toEqual(['id:']);
    expect(labels(`${head}new User(|);`)).toEqual(['name:', 'manager:']);
    // What was passed is left out: by position, and by name.
    expect(labels(`${head}new User('Ann', |);`)).toEqual(['manager:']);
    expect(labels(`${head}new User(manager: null, |);`)).toEqual(['name:']);
    expect(labels(`${head}function f(User $u) { $u->rename('x', |); }`)).toEqual(['notify:']);
    expect(labels(`${head}User::create(|);`)).toEqual(['name:']);
    // With a word typed, the names are offered among everything else the word could be.
    const typed = labels(`${head}new User('Ann', ma|);`);
    expect(typed).toContain('manager:');
    expect(typed).not.toContain('name:');
    const { doc, at } = file('test.php', `${head}find_user(|);`);
    expect(service.complete(doc, at)[0]).toMatchObject({ insert: 'id: ', detail: 'int $id' });
    // PHP 7 passes no argument by name.
    expect(service.complete(doc, at, '7.4')).toEqual([]);
    expect(service.complete(doc, at, '8.0')).toHaveLength(1);
  });

  test('names no parameter inside an argument, after a spread, or for a call it cannot resolve', () => {
    const head = '<?php\nnamespace App\\Model;\n';
    expect(labels(`${head}find_user([|]);`)).toEqual([]);
    expect(labels(`${head}find_user(1 + i|);`)).not.toContain('id:');
    expect(labels(`${head}find_user(...$all, |);`)).toEqual([]);
    expect(labels(`${head}nowhere(|);`)).toEqual([]);
    // Every parameter is given already.
    expect(labels(`${head}find_user(1, |);`)).toEqual([]);
    // A variadic parameter takes any name, so it has none to offer.
    expect(labels(`${head}function all(int ...$ids) {}\nall(|);`)).toEqual([]);
  });

  test('offers the keys of an array shape inside the brackets', () => {
    const head = '<?php\nnamespace App\\Model;\n/** @return array{id: int, user: User, \'full name\'?: string} */\nfunction row(): array { return []; }\n$row = row();\n';
    expect(labels(`${head}$row['|'];`)).toEqual(['id', 'user', 'full name']);
    expect(labels(`${head}$row["u|"];`)).toEqual(['id', 'user', 'full name']);
    const { doc, at } = file('test.php', `${head}$row['|'];`);
    expect(service.complete(doc, at)[1]).toMatchObject({ label: 'user', detail: '\\App\\Model\\User' });
    // A list's entries have no names, and an array that is no shape has no keys to give.
    expect(labels(`${head}/** @var list{int, string} $pair */\n$pair = [];\n$pair['|'];`)).toEqual([]);
    expect(labels(`${head}/** @var User[] $users */\n$users = [];\n$users['|'];`)).toEqual([]);
  });

  test('offers what a class inherits after `function`, as its signature', () => {
    const { doc, at } = file('Kid.php', `<?php
namespace App\\Kid;
use App\\Model\\User;
abstract class Base {
    abstract protected function make(User $user, int $n = 1, ?array &$out = null): ?User;
    public function done(): void {}
    final public function locked() {}
    private function hidden() {}
    public function odd($x = self::X) {}
}
class Kid extends Base implements \\Countable {
    public function done(): void {}
    protected function ma|
}
`);
    const items = service.complete(doc, at);
    expect(items.map((item) => item.label).sort()).toEqual(['make']);
    expect(items[0].insert).toBe('make(User $user, int $n = 1, ?array &$out = null): ?User');
    // An abstract method has no body to call, so the body starts empty.
    expect(items[0].body).toBe('');
    // A protected method cannot override a public one.
    expect(service.complete(doc, at - 2).map((item) => item.insert)).toEqual(['make(User $user, int $n = 1, ?array &$out = null): ?User']);
    index.delete('Kid.php');
  });

  test('links a function or class to PHP\'s manual, and a method to its class', () => {
    const { doc } = file('Manual.php', '<?php namespace Random; class Randomizer { const N = 1; function getInt() {} } function f() {}');
    const [cls, fn] = doc.info.symbols;
    const lookup = (name: string): string => `https://www.php.net/manual-lookup.php?pattern=${name}&scope=quickref`;
    expect([cls, cls.members![1], fn].map(manualPage)).toEqual([lookup('Random%5CRandomizer'), lookup('Random%5CRandomizer'), lookup('Random%5Cf')]);
    expect(manualPage(cls.members![0])).toBeUndefined();
    index.delete('Manual.php');
  });

  test('offers only what PHP lets the method being written override', () => {
    const offered = (head: string): string[] => {
      const { doc, at } = file('Over.php', `<?php
trait T { public function same(self $other) {} public function plain() {} }
class Base {
    use T { plain as final; }
    public function &items(): array { return []; }
    public static function make() {}
    public function run() {}
}
class Kid extends Base {
    ${head}|
}
`);
      const out = service.complete(doc, at).map((item) => item.insert!);
      index.delete('Over.php');
      return out.sort();
    };
    // `self` in a trait names the class that uses it; `as final` makes `plain` final.
    expect(offered('public function ')).toEqual(['&items(): array', 'run()']);
    expect(offered('public function &')).toEqual(['items(): array', 'run()']);
    expect(offered('public static function ')).toEqual(['make()']);
    expect(offered('protected function ')).toEqual([]);
  });

  test('writes the body of an override as a call to the parent', () => {
    const bodies = (head: string): Record<string, string | undefined> => {
      const { doc, at } = file('Body.php', `<?php
trait T { public function fromTrait() {} }
class Base {
    use T;
    public function __construct(int $a) {}
    public function items(array ...$rest): array { return []; }
    public function stop(): void {}
    public static function make() {}
}
${head.includes('interface') ? 'interface Kid' : 'class Kid extends Base'} {
    ${head}|
}
`);
      const out = Object.fromEntries(service.complete(doc, at).map((item) => [item.label, item.body]));
      index.delete('Body.php');
      return out;
    };
    expect(bodies('public function ')).toEqual({
      __construct: 'parent::__construct($a);', items: 'return parent::items(...$rest);', stop: 'parent::stop();', fromTrait: '',
    });
    expect(bodies('public static function ')).toEqual({ make: 'return parent::make();' });
    expect(bodies('abstract public function ')).toEqual({ __construct: undefined, items: undefined, stop: undefined, fromTrait: undefined });
  });

  test('offers doc comment tags, and after @throws only what can be thrown', () => {
    expect(labels('<?php\n/**\n * @th|\n */\nfunction f() {}')).toEqual(['@throws']);
    const thrown = labels('<?php\n/**\n * @throws Runtime|\n */\nfunction f() {}');
    expect(thrown).toContain('RuntimeException');
    expect(labels('<?php\n/**\n * @throws Array|\n */\nfunction f() {}')).not.toContain('ArrayObject');
  });

  test('offers the function\'s variables, by name, inside the strings compact() takes', () => {
    expect(labels("<?php function f($id) { $name = 1; return compact('n|'); }")).toEqual(['id', 'name']);
    expect(labels("<?php function f($id) { $name = 1; return compact('id', ['|']); }")).toEqual(['id', 'name']);
    expect(labels("<?php function f($id) { $name = 1; return strtoupper('n|'); }")).not.toContain('name');
  });

  test('offers the members of a new object, inherited and documented ones included', () => {
    const found = labels('<?php use App\\Model\\User; $u = new User("a"); $u->|');
    expect(found).toEqual(expect.arrayContaining(['getName', 'name', 'roles', 'greet', 'age', 'initials', 'count']));
    expect(found).not.toContain('hidden');
    expect(found).not.toContain('secrets');
    expect(found).not.toContain('legalName');
    expect(found).not.toContain('ADMIN');
    expect(found).not.toContain('__construct');
  });

  test('offers a constructor only through parent, self or static', () => {
    expect(labels('<?php class Child extends App\\Model\\User { function __construct() { parent::| } }')).toContain('__construct');
  });

  test('offers private and protected members inside the class', () => {
    const { doc } = file('User.php', USER);
    const found = service.complete(doc, USER.indexOf('$this->name') + '$this->'.length).map((item) => item.label);
    expect(found).toEqual(expect.arrayContaining(['hidden', 'secrets', 'legalName', 'manager']));
  });

  test('follows a chain of calls, a nullable return and a fluent $this', () => {
    expect(labels('<?php namespace App\\Model; find_user(1)?->getManager()->rename("x")->get|')).toContain('getManager');
  });

  test('offers static members, constants and cases after ::', () => {
    expect(labels('<?php App\\Model\\User::|')).toEqual(expect.arrayContaining(['class', 'ADMIN', '$count', 'create', 'guest']));
    expect(labels('<?php App\\Model\\User::|')).not.toContain('getName');
    expect(labels('<?php \\App\\Model\\Status::|')).toEqual(expect.arrayContaining(['Active', 'Banned']));
    expect(labels('<?php \\App\\Model\\Status::Active->|')).toEqual(expect.arrayContaining(['label', 'name', 'value']));
  });

  test('types a parameter, a foreach value, a catch variable and a @var comment', () => {
    expect(labels('<?php use App\\Model\\User; function f(User $u) { $u->| }')).toContain('getName');
    expect(labels('<?php use App\\Model\\User; function f(User $u) { foreach ($u->roles as $role) { $role->| } }')).toEqual(['title']);
    expect(labels('<?php try {} catch (\\RuntimeException $e) { $e->| }')).toContain('getMessage');
    expect(labels('<?php /** @var \\App\\Model\\Role $r */ $r = make(); $r->|')).toEqual(['title']);
    expect(labels('<?php $list = [new \\App\\Model\\Role()]; $list[0]->|')).toEqual(['title']);
  });

  test('sees a closure\'s captured variables and an arrow function\'s outer ones', () => {
    expect(labels('<?php $r = new \\App\\Model\\Role(); $f = function () use ($r) { $r->| };')).toEqual(['title']);
    expect(labels('<?php $r = new \\App\\Model\\Role(); $f = fn() => $r->|;')).toEqual(['title']);
  });

  test('offers the variables in scope', () => {
    const found = labels('<?php function f(int $first) { $second = 1; $|; $later = 2; }');
    expect(found).toEqual(expect.arrayContaining(['$first', '$second', '$_GET']));
    expect(found).not.toContain('$later');
  });

  test('says of a variable what its hover says, when the editor asks', () => {
    const { doc, at } = file('test.php', '<?php class A { function f(int $first) { $second = new App\\Model\\User("a"); $third = $_GET; $|; } }');
    const details = new Map(service.complete(doc, at).map((item) => [item.label, item.detailOf?.()]));
    expect(details.get('$first')).toBe('(parameter) int $first');
    expect(details.get('$second')).toBe('(local variable) User $second');
    expect(details.get('$this')).toBe('(local variable) A $this');
    // A superglobal is no variable of the function.
    expect(details.get('$_GET')).toBeUndefined();
  });

  test('offers classes, functions, constants and keywords by name', () => {
    expect(labels('<?php namespace App\\Model; $x = find|')).toContain('find_user');
    expect(labels('<?php strrep|')).toContain('str_replace');
    expect(labels('<?php DEF|')).toContain('DEFAULT_ROLE');
    expect(labels('<?php forea|')).toContain('foreach');
    // After `new` only classes are offered: `usleep` and `usort` match the letters and are left out.
    expect(labels('<?php new Use|')).toEqual(['UriComparisonMode', 'User']);
    expect(labels('<?php function na|')).toEqual([]);
  });

  test('imports a class from another namespace, and uses the full name where it cannot', () => {
    const complete = (marked: string) => {
      const { doc, at } = file('test.php', marked);
      return service.complete(doc, at).find((item) => item.label === 'User')!;
    };
    const imported = complete('<?php\nnamespace App\\Http;\n\nuse App\\Model\\Role;\n\nnew Use|');
    expect(imported.importEdit).toEqual({ offset: '<?php\nnamespace App\\Http;\n\nuse App\\Model\\Role;'.length, text: '\nuse App\\Model\\User;' });
    expect(complete('<?php\nnamespace App\\Http;\nnew Use|').importEdit?.text).toBe('\n\nuse App\\Model\\User;');
    expect(complete('<?php namespace App\\Model; new Use|').importEdit).toBeUndefined();
    expect(complete('<?php namespace App\\Http; use Other\\User; new Use|').insert).toBe('\\App\\Model\\User');
  });
});

describe('hover', () => {
  test('describes what is under the caret', () => {
    // As Visual Studio's Quick Info: the type first, each class by its own name, the member by its class.
    expect(hover('<?php App\\Model\\find_|user(1);')).toBe('?User App\\Model\\find_user(int $id)');
    expect(hover('<?php new App\\Model\\Us|er("a");')).toBe('class App\\Model\\User');
    expect(hover('<?php $u = new App\\Model\\User("a"); $u->getNa|me();')).toBe('string User::getName()');
    expect(hover('<?php $u = new App\\Model\\User("a"); $u->rena|me("b");')).toBe('static User::rename(string $name, bool $notify = false)');
    expect(hover('<?php $u = new App\\Model\\User("a"); $u->ro|les;')).toBe('(property) Role[] User::$roles');
    expect(hover('<?php $u = new App\\Model\\User("a"); $u->na|me;')).toBe('(property) readonly string User::$name');
    expect(hover('<?php App\\Model\\User::AD|MIN;')).toBe("(constant) string User::ADMIN = 'admin'");
    expect(hover('<?php App\\Model\\Status::Act|ive;')).toBe("Status::Active = 'a'");
    expect(hover('<?php $|u = App\\Model\\User::create("a");')).toBe('(local variable) User $u');
    expect(hover('<?php function f(int $n) { return $|n; }')).toBe('(parameter) int $n');
    expect(hover('<?php str|len("a");')).toBe('int strlen(string $string)');
    expect(hover('<?php namespace X; echo PHP_|EOL;')).toBe('(constant) string PHP_EOL = "\\x0a"');
    // The braces of `A::{$name}` hold an expression, where `A::$name` is a static property.
    expect(hover('<?php $name = "ADMIN"; echo App\\Model\\User::{$na|me};')).toBe('(local variable) string $name');
  });

  test('says nothing about what it cannot resolve', () => {
    expect(hover('<?php $unknown->thi|ng();')).toBeUndefined();
    expect(hover('<?php Missing::CON|ST;')).toBeUndefined();
  });
});

describe('navigation', () => {
  test('resolves a name to its declaration', () => {
    const { doc, at } = file('test.php', '<?php use App\\Model\\User; User::cre|ate("a");');
    const [sym] = service.resolveAt(doc, at)!.syms;
    expect(sym.fqn).toBe('App\\Model\\User::create');
    expect(USER.slice(sym.nameStart, sym.nameEnd)).toBe('create');
  });

  test('finds every reference to a method, and not another class\'s method of the same name', () => {
    const { doc, at } = file('test.php', `<?php
use App\\Model\\User;
$u = new User('a');
$u->getNa|me();
echo $u->getManager()?->getName();
$other->getName();
`);
    const target = service.resolveAt(doc, at)!;
    expect(service.references(doc, target).map((span) => doc.src.slice(span.start - 2, span.end))).toEqual(['->getName', '->getName']);
    const declaring = index.files.get('User.php')!;
    expect(service.references(openDoc('User.php', USER), target)).toHaveLength(1);
    expect(declaring.symbols[0].members!.some((member) => member.name === 'getName')).toBe(true);
  });

  test('finds a method named in an array callable, and nothing in a pair of plain values', () => {
    const { doc, at } = file('test.php', `<?php
use App\\Model\\User;
$u = new User('a');
$u->getNa|me();
array_map([$u, 'getName'], []);
usort($list, [User::class, "getName"]);
$data = ['getName', 'getName'];
$keyed = [$u, 'name' => 'getName'];
$nope = [$u, 'getNameX'];
$mixed = [$other, 'getName'];
`);
    const target = service.resolveAt(doc, at)!;
    const spans = service.references(doc, target);
    expect(spans.map((span) => doc.src.slice(span.start - 1, span.end + 1))).toEqual(['>getName(', "'getName'", '"getName"']);
    // The string itself resolves: hover and Go to Definition work from it.
    expect(service.resolveAt(doc, doc.src.indexOf("'getName'") + 3)?.syms[0]?.fqn).toBe('App\\Model\\User::getName');
    expect(service.resolveAt(doc, doc.src.indexOf("['getName'") + 3)).toBeUndefined();
  });

  test("finds a method named in a 'Class::method' string, with the class written in full", () => {
    const { doc, at } = file('test.php', `<?php
use App\\Model\\User;
User::getNa|me();
call_user_func('App\\\\Model\\\\User::getName');
call_user_func('\\App\\Model\\User::getName');
call_user_func("App\\\\Model\\\\User::getName");
$short = 'User::getName';
$escape = "App\\Model\\User::getName";
$missing = 'App\\Model\\User::getNameX';
`);
    const spans = service.references(doc, service.resolveAt(doc, at)!);
    expect(spans.map((span) => doc.src.slice(span.start - 2, span.end + 1))).toEqual(['::getName(', "::getName'", "::getName'", '::getName"']);
    expect(service.resolveAt(doc, doc.src.indexOf("getName');") + 2)?.syms[0]?.fqn).toBe('App\\Model\\User::getName');
    // A short name is not resolved by the use statement, and a lone backslash in double quotes may be an escape.
    expect(service.resolveAt(doc, doc.src.indexOf("User::getName';") + 8)).toBeUndefined();
    expect(service.resolveAt(doc, doc.src.indexOf('User::getName";') + 8)).toBeUndefined();
  });

  test('finds a method an attribute names: a data provider, a dependency, an external one, an event listener', () => {
    file('Cases.php', '<?php\nnamespace App\\Tests;\nclass Cases { public static function all(): array { return []; } }');
    const { doc, at } = file('test.php', `<?php
namespace App\\Tests;
use PHPUnit\\Framework\\Attributes\\DataProvider;
use PHPUnit\\Framework\\Attributes\\DataProviderExternal;
use PHPUnit\\Framework\\Attributes\\Depends;
use Symfony\\Component\\EventDispatcher\\Attribute\\AsEventListener;
use Other\\Attr;
class SumTest {
    public static function pro|vider(): array { return []; }
    #[DataProvider('provider')]
    public function testSum(): void {}
    #[Depends(methodName: 'testSum')]
    #[DataProviderExternal(Cases::class, 'all')]
    public function testMore(): void {}
    #[AsEventListener('kernel.request', 'provider')]
    #[Attr('provider')]
    #[DataProvider('missing')]
    public function onRequest(): void {}
}
`);
    const spans = service.references(doc, service.resolveAt(doc, at)!);
    expect(spans.map((span) => doc.src.slice(span.start - 1, span.end + 1))).toEqual([' provider(', "'provider'", "'provider'"]);
    const resolved = (text: string, skip = 0) => service.resolveAt(doc, doc.src.indexOf(text) + skip)?.syms[0]?.fqn;
    expect(resolved("'testSum'", 2)).toBe('App\\Tests\\SumTest::testSum');
    expect(resolved("'all'", 2)).toBe('App\\Tests\\Cases::all');
    expect(resolved("'kernel.request'", 2)).toBeUndefined();
    expect(resolved("'missing'", 2)).toBeUndefined();
  });

  test('finds a class by its short name only where it means that class', () => {
    const { doc, at } = file('test.php', '<?php\nuse App\\Model\\User;\nuse Other\\Thing as Person;\nnew Us|er("a");\nUser::create("b");\nfunction f(?User $u): User {}\nnew Person();');
    const spans = service.references(doc, service.resolveAt(doc, at)!);
    expect(spans.map((span) => doc.src.slice(span.start, span.end))).toEqual(['User', 'User', 'User', 'User', 'User']);
  });

  test('keeps a variable\'s references inside its own function', () => {
    const { doc, at } = file('test.php', '<?php function a() { $x = 1; return $|x + $x; } function b() { $x = 2; }');
    expect(service.references(doc, service.resolveAt(doc, at)!)).toHaveLength(3);
  });

  test('finds a variable written as ${name} in a string, by its bare name', () => {
    const { doc, at } = file('test.php', '<?php function a() { $x = [1]; return "${x} ${x[0]} {$|x[0]}"; }');
    const spans = service.references(doc, service.resolveAt(doc, at)!);
    expect(spans.map((span) => doc.src.slice(span.start, span.end))).toEqual(['$x', 'x', 'x', '$x']);
  });

  test('treats a promoted constructor parameter as the property it declares', () => {
    const { doc, at } = file('test.php', '<?php $u = new App\\Model\\User("a"); echo $u->na|me;');
    const target = service.resolveAt(doc, at)!;
    expect(target.syms[0].kind).toBe('property');
    expect(service.references(openDoc('User.php', USER), target).map((span) => USER.slice(span.start, span.end))).toEqual(['$name', 'name']);
  });

  test('marks the places a value is stored, apart from the places it is read', () => {
    const marks = (source: string): string => {
      const { doc, at } = file('test.php', source);
      return service.references(doc, service.resolveAt(doc, at)!).map((span) => (span.write ? 'w' : 'r')).join('');
    };
    expect(marks('<?php function f($|x) { $x = 1; $x += 2; $x++; --$x; echo $x; g($x); }')).toBe('wwwwwrr');
    expect(marks('<?php function f() { $|a[0] = 1; [$a, $b] = [1, 2]; list(, $a) = $c; $b = $a; $a->p = 1; $b[$a] = 1; }')).toBe('wwwrrr');
    expect(marks('<?php function f($c) { foreach ($c as $k => $|v) { echo $v; } static $v; global $v; try {} catch (E $v) {} }')).toBe('wrwww');
    expect(marks('<?php class A { public $|p; function f() { $this->p = 1; $this->p[] = 2; return $this->p; } }')).toBe('wwwr');
  });
});

describe('dependencies and dependants', () => {
  const SHOP = `<?php
namespace App\\Shop;
use App\\Model\\User;
use App\\Model\\Role;
use function App\\Model\\unused;
class Cart extends Basket implements \\Countable {
    public function owner(): User { return new User('a'); }
    public function count(): int { return strlen(self::class) + LIMIT; }
    public function again(): static { return find_user(1) ?? $this; }
}
class Basket {}
function total(Cart $cart): int { return $cart->count(); }
$cart = new Cart();
const LIMIT = 5;
`;

  // `find_user` is declared in App\Model, so from App\Shop it names nothing and is left out.
  test('lists what a class names, once each, and not its imports or itself', () => {
    const { doc } = file('Shop.php', SHOP);
    const cart = service.declarationAt(doc, doc.src.indexOf('count('))!;
    expect(cart.name).toBe('Cart');
    expect(service.dependencies(doc, cart, cart).map((sym) => sym.fqn)).toEqual(
      ['App\\Shop\\Basket', 'Countable', 'App\\Model\\User', 'strlen', 'App\\Shop\\LIMIT']);
  });

  test('lists what needs a class: the declarations and the file code that name it', () => {
    const { doc } = file('Shop.php', SHOP);
    const target = service.resolveAt(doc, doc.src.indexOf('Cart extends'))!;
    expect(service.dependants(doc, target).map((dep) => dep.from?.name ?? '(file)')).toEqual(['total', '(file)']);
    const user = service.resolveAt(doc, doc.src.indexOf('User {'))!;
    // The import does not count; the method's class does.
    expect(service.dependants(doc, user).map((dep) => dep.from?.name)).toEqual(['Cart']);
    // In its own file, User names itself, which does not count, and find_user() returns one.
    expect(service.dependants(openDoc('User.php', USER), user).map((dep) => dep.from?.name)).toEqual(['find_user']);
  });
});

describe('workspace symbol search', () => {
  test('finds members and abbreviations, best matches first', () => {
    const stub = (uri: string): boolean => uri.startsWith('stubs/');
    const names = (query: string): string[] => index.search(query, 50, stub).map((sym) => sym.fqn);
    expect(names('getna')).toEqual(['App\\Model\\User::getName', 'App\\Model\\User::getManager']);
    expect(names('gM')).toContain('App\\Model\\User::getManager');
    expect(names('User::cr').slice(0, 2)).toEqual(['App\\Model\\User::create', 'App\\Model\\User::secrets']);
    expect(names('model\\rol').slice(0, 3)).toEqual(['App\\Model\\Role', 'App\\Model\\Role::title', 'App\\Model\\User::roles']);
    expect(names('role')[0]).toBe('App\\Model\\Role');
    expect(index.search('role', 50, (uri) => stub(uri) || uri === 'User.php')).toEqual([]);
  });
});

describe('traits', () => {
  const TRAITS = `<?php
trait Hello { public function say(string $to): string { return ''; } private function quiet(): int { return 1; } }
trait Bye { public function say(): int { return 0; } public static function make(): self { return new self; } }
class Talker { use Hello, Bye { Hello::say insteadof Bye; Bye::say as protected farewell; quiet as public; make as build; } }
`;
  test('applies insteadof, an alias and a changed visibility', () => {
    file('traits.php', TRAITS);
    expect(hover('<?php (new Talker)->sa|y("x");')).toBe('string Hello::say(string $to)');
    expect(hover('<?php (new Talker)->qui|et();')).toBe('int Talker::quiet()');
    expect(hover('<?php Talker::bui|ld();')).toBe('Bye Talker::build()');
    const outside = labels('<?php (new Talker)->|');
    expect(outside).toEqual(expect.arrayContaining(['say', 'quiet']));
    expect(outside).not.toContain('farewell');
    expect(labels('<?php class Loud extends Talker { function f() { $this->| } }')).toContain('farewell');
  });

  test('goes from an alias to the rule that declares it', () => {
    const { doc } = file('traits.php', TRAITS);
    const { doc: user, at } = file('test.php', '<?php Talker::bui|ld();');
    const [sym] = service.resolveAt(user, at)!.syms;
    expect(doc.src.slice(sym.nameStart, sym.nameEnd)).toBe('build');
    expect(service.resolveAt(doc, sym.nameStart)?.syms[0].fqn).toBe('Talker::build');
  });
});

describe('@mixin', () => {
  test('a class answers to the public members of the class its @mixin names, and a cycle of mixins ends', () => {
    file('mixin.php', `<?php
namespace Db;
class Builder { public function where(string $column): static { return $this; } protected function hidden(): void {} }
/** @mixin Builder<Model> */
class Model { public function save(): bool { return true; } public function __call($name, $args) {} }
/** @mixin \\Db\\Loop */
class Ring {}
/** @mixin Ring */
class Loop { public function spin(): int { return 1; } }
`);
    expect(hover('<?php (new \\Db\\Model)->whe|re("id");')).toBe('static Builder::where(string $column)');
    const offered = labels('<?php (new \\Db\\Model)->|');
    expect(offered).toEqual(expect.arrayContaining(['save', 'where']));
    expect(offered).not.toContain('hidden');
    expect(labels('<?php (new \\Db\\Ring)->|')).toContain('spin');
    expect(labels('<?php (new \\Db\\Loop)->|')).toContain('spin');
  });
});

describe('Eloquent', () => {
  test("a model has its table's columns as properties, typed by its casts, as the migrations leave them", () => {
    file('vendor/Model.php', '<?php namespace Illuminate\\Database\\Eloquent; abstract class Model {}');
    file('app/Enums.php', '<?php namespace App; enum Plan: string { case Free = "free"; } class Money {}');
    const created = `<?php
use Illuminate\\Support\\Facades\\Schema;
return new class { public function up(): void {
  Schema::create('users', function ($table) {
    $table->id();
    $table->string('name');
    $table->string('nickname')->nullable();
    $table->boolean('admin');
    $table->string('plan');
    $table->string('price');
    $table->string('legacy');
    $table->timestamps();
    $table->foreignIdFor(Team::class);
  });
  Schema::create('categories', fn ($table) => $table->string('title'));
} };`;
    file('database/migrations/2024_01_01_create_users.php', created);
    file('database/migrations/2024_02_01_change_users.php', `<?php
use Illuminate\\Support\\Facades\\Schema;
return new class { public function up(): void {
  Schema::table('users', function ($table) { $table->dropColumn(['legacy']); $table->renameColumn('nickname', 'alias'); });
} };`);
    file('app/User.php', `<?php
namespace App;
use Illuminate\\Database\\Eloquent\\Model;
class User extends Model {
  protected $casts = ['admin' => 'boolean', 'plan' => Plan::class, 'price' => Money::class];
}
class Category extends Model {}
class Tag extends Model { protected $table = 'categories'; protected function casts(): array { return ['title' => 'integer']; } }
class Plain {}
`);
    const offered = labels('<?php (new \\App\\User)->|');
    expect(offered).toEqual(expect.arrayContaining(['id', 'name', 'alias', 'admin', 'plan', 'price', 'created_at', 'updated_at', 'team_id']));
    expect(offered).not.toContain('legacy');
    expect(offered).not.toContain('nickname');
    expect(labels('<?php (new \\App\\Category)->|')).toContain('title');
    expect(labels('<?php (new \\App\\Tag)->|')).toContain('title');
    expect(labels('<?php (new \\App\\Plain)->|')).not.toContain('title');
    const typeOf = (name: string): string | undefined => index.member('App\\User', ['property'], name)?.type;
    expect(typeOf('name')).toBe('string');
    expect(typeOf('alias')).toBe(undefined);
    expect(typeOf('admin')).toBe('bool');
    expect(typeOf('plan')).toBe('\\App\\Plan');
    expect(typeOf('price')).toBe(undefined);
    expect(typeOf('created_at')).toBe('\\Illuminate\\Support\\Carbon|null');
    expect(index.member('App\\Tag', ['property'], 'title')?.type).toBe('int');
    expect(hover('<?php (new \\App\\User)->nick|name; (new \\App\\User)->ad|min;')).toBe(undefined);
    expect(hover('<?php (new \\App\\User)->ad|min;')).toBe('(property) bool User::$admin');
    // Go to Definition lands on the column's name in the migration.
    const { doc, at } = file('test.php', '<?php (new \\App\\User)->na|me;');
    const target = service.resolveAt(doc, at)?.syms[0];
    expect(target?.uri).toBe('database/migrations/2024_01_01_create_users.php');
    expect(created.slice(target!.start, target!.end)).toBe('name');
  });
});

describe('Laravel facades', () => {
  test("a facade has the public methods of the class its accessor names, called statically", () => {
    file('app/Billing.php', `<?php
namespace App;
class Billing {
  /** Charges the customer. */
  public function charge(int $cents): bool { return true; }
  protected function secret(): void {}
  public string $currency = 'eur';
}
`);
    file('app/Facades.php', `<?php
namespace App\\Facades;
use App\\Billing;
class Facade { public static function __callStatic($name, $args) {} }
class Pay extends Facade { protected static function getFacadeAccessor() { return Billing::class; } }
class Keyed extends Facade { protected static function getFacadeAccessor() { return 'billing'; } }
`);
    const offered = labels('<?php \\App\\Facades\\Pay::|');
    expect(offered).toContain('charge');
    expect(offered).not.toContain('secret');
    expect(offered).not.toContain('currency');
    expect(labels('<?php \\App\\Facades\\Keyed::|')).not.toContain('charge');
    expect(hover('<?php \\App\\Facades\\Pay::cha|rge(1);')).toBe('bool Billing::charge(int $cents)');
    const { doc, at } = file('test.php', '<?php \\App\\Facades\\Pay::cha|rge(1);');
    const target = service.resolveAt(doc, at)!;
    expect(target.syms[0]?.fqn).toBe('App\\Billing::charge');
    // A call through the facade is a reference to the method behind it.
    const calls = openDoc('calls.php', '<?php \\App\\Facades\\Pay::charge(1); (new \\App\\Billing)->charge(2);');
    expect(service.references(calls, target)).toHaveLength(2);
  });
});

describe('Laravel container', () => {
  test("app(), resolve() and make() give what a name is bound to, and a facade keyed by it the bound class's methods", () => {
    file('app/Billing.php', '<?php namespace App; class Billing { public function charge(int $cents): bool { return true; } } class Ledger { public function total(): int { return 0; } }');
    file('app/Providers/AppServiceProvider.php', `<?php
namespace App\\Providers;
use App\\Billing;
use App\\Ledger;
class AppServiceProvider {
  public function register(): void {
    $this->app->singleton('billing', fn ($app) => new Billing());
    $this->app->bind('ledger', Ledger::class);
    $this->app->bind('twice', Billing::class);
    app()->bind('twice', Ledger::class);
    $this->app->bind('computed', function () { $x = 1; return new Billing(); });
  }
}
`);
    file('app/Facades/Pay.php', `<?php
namespace App\\Facades;
class Pay extends Facade { protected static function getFacadeAccessor() { return 'billing'; } }
`);
    expect(labels("<?php app('billing')->|")).toContain('charge');
    expect(labels("<?php resolve('ledger')->|")).toContain('total');
    expect(labels("<?php app()->make('ledger')->|")).toContain('total');
    expect(labels("<?php \\App::make('billing')->|")).toContain('charge');
    expect(labels("<?php app('twice')->|")).not.toContain('charge');
    expect(labels("<?php app('computed')->|")).not.toContain('charge');
    expect(labels("<?php app('unbound')->|")).not.toContain('charge');
    expect(labels('<?php \\App\\Facades\\Pay::|')).toContain('charge');
    expect(index.bound('billing')).toBe('App\\Billing');
    expect(index.keys('binding', 'billing').map(({ uri, use }) => [uri, use.declares])).toEqual([
      ['app/Providers/AppServiceProvider.php', true], ['app/Facades/Pay.php', false],
    ]);
  });
});

describe('CodeIgniter', () => {
  test('a class has the models and libraries it and its parents load, as properties of their classes', () => {
    file('system/libraries.php', '<?php class CI_Email { public function send(): bool { return true; } } class CI_Session { public function userdata($key) {} }');
    file('application/libraries/MY_Session.php', '<?php class MY_Session extends CI_Session { public function flash(): void {} }');
    file('application/models/User_model.php', '<?php class User_model { public function find(int $id): array { return []; } }');
    const controller = `<?php
class MY_Controller {
  public function __construct() { $this->load->library('session'); }
}
class Users extends MY_Controller {
  public function __construct() {
    parent::__construct();
    $this->load->model('admin/user_model');
    $this->load->model('User_model', 'people');
    $this->load->library('email', ['protocol' => 'smtp'], 'mailer');
    $this->load->library('unknown');
    $this->load->model($dynamic);
    $this->load->model(['user_model' => 'accounts']);
    $this->load->library(['user_agent', 'email' => 'post']);
  }
  public function index() {}
}
`;
    file('application/controllers/Users.php', controller);
    const typeOf = (name: string): string | undefined => index.member('Users', ['property'], name)?.type;
    expect(typeOf('user_model')).toBe('\\User_model');
    expect(typeOf('people')).toBe('\\User_model');
    expect(typeOf('mailer')).toBe('\\CI_Email');
    expect(typeOf('session')).toBe('\\MY_Session');
    expect(typeOf('accounts')).toBe('\\User_model');
    expect(typeOf('post')).toBe('\\CI_Email');
    expect(index.member('Users', ['property'], 'agent')).toBeDefined();
    expect(index.member('Users', ['property'], 'unknown')?.type).toBe(undefined);
    expect(index.member('Users', ['property'], 'email')).toBe(undefined);
    expect(labels('<?php function show(Users $users) { $users->user_model->| }')).toContain('find');
    expect(labels('<?php (new Users)->session->|')).toEqual(expect.arrayContaining(['flash', 'userdata']));
    const loaded = index.member('Users', ['property'], 'user_model')!;
    expect(controller.slice(loaded.start, loaded.end)).toBe('admin/user_model');
  });
});

describe('string arguments', () => {
  test('says what a string being typed is passed to, and as which parameter', () => {
    file('acme.php', `<?php
namespace Acme;
class Widget { public function __construct(string $label = '', string $size = '') {} }
class Button extends Widget {}
class Db { public static function connection(string $name) {} public function table(string $name, string $as = '') {} }
function db(string $name) {}
`);
    const at = (marked: string) => {
      const { doc, at: offset } = file('test.php', marked);
      return service.stringArgument(doc, offset);
    };
    expect(at("<?php \\Acme\\Db::connection('my|sql');")).toEqual({
      start: 28, typed: 'my', position: 1, parameter: 'name', method: 'connection', classes: ['Acme\\Db'], parents: [],
    });
    expect(at("<?php (new \\Acme\\Db)->table('a', 'b|');")).toMatchObject({ position: 2, parameter: 'as', method: 'table', classes: ['Acme\\Db'] });
    expect(at("<?php new \\Acme\\Button(size: 'l|');")).toMatchObject({ position: 1, parameter: 'size', constructs: true, classes: ['Acme\\Button'], parents: ['Acme\\Widget'] });
    expect(at("<?php \\Acme\\db('|');")).toMatchObject({ function: 'Acme\\db', typed: '' });
    expect(at("<?php use function Acme\\db; db('x|');")).toMatchObject({ function: 'Acme\\db', typed: 'x' });
    expect(at("<?php \\Acme\\db(\"a$b|\");")).toBe(undefined);
    expect(at("<?php \\Acme\\db('a')|;")).toBe(undefined);
    expect(at("<?php $x = 'a|';")).toBe(undefined);
  });

  test('says where a string in an array argument is: key or value, and under which key', () => {
    const at = (marked: string) => {
      const { doc, at: offset } = file('test.php', marked);
      return service.stringArgument(doc, offset)?.array;
    };
    expect(at("<?php \\Acme\\db(['a|']);")).toEqual({ depth: 1, key: false, keyed: false, under: undefined });
    expect(at("<?php \\Acme\\db(['a|' => 1]);")).toEqual({ depth: 1, key: true, keyed: true, under: undefined });
    expect(at("<?php \\Acme\\db(['rule' => 'r|']);")).toEqual({ depth: 1, key: false, keyed: true, under: 'rule' });
    expect(at("<?php \\Acme\\db(['name' => ['req|']]);")).toEqual({ depth: 2, key: false, keyed: false, under: 'name' });
    expect(at("<?php \\Acme\\db([['k|' => 1]]);")).toEqual({ depth: 2, key: true, keyed: true, under: undefined });
    expect(at("<?php \\Acme\\db([[['x|']]]);")).toBe(undefined);
  });

  test("says when a string is what a method returns, and the method's class", () => {
    file('base.php', '<?php namespace Acme; class Request {}');
    const at = (marked: string) => {
      const { doc, at: offset } = file('test.php', marked);
      return service.stringArgument(doc, offset);
    };
    expect(at("<?php namespace App; class Page extends \\Acme\\Request { function view() { return 'ho|'; } }")).toEqual({
      start: 82, typed: 'ho', position: 0, method: 'view', returned: true, array: undefined, classes: ['App\\Page'], parents: ['Acme\\Request'],
    });
    expect(at("<?php class R { function rules() { return ['name' => ['req|']]; } }")).toMatchObject({ method: 'rules', returned: true, array: { depth: 2, under: 'name' } });
    expect(at("<?php function view() { return 'ho|'; }")).toBe(undefined);
    expect(at("<?php class R { function f() { return fn() => 'x|'; } }")).toBe(undefined);
  });
});

describe('ide.json fields', () => {
  test("lists a class's properties by visibility, its own or with those it inherits, and a model's relations", () => {
    const at = { start: 0, typed: '', position: 1, method: 'only', classes: ['App\\Model\\User'], parents: [] };
    const names = (options: Record<string, unknown>, complete = 'classFields') => {
      const [entry] = readIdeJson(JSON.stringify({ completions: [{ complete, options, condition: [{ methodNames: ['only'], classNames: ['User'] }] }] })).completions;
      return entry ? fieldNames(index, entry, at).map((sym) => sym.name.replace(/^\$/, '')).sort() : [];
    };
    expect(names({})).toEqual(['initials', 'name', 'roles']);
    expect(names({ deep: true })).toEqual(['age', 'initials', 'name', 'roles']);
    expect(names({ fieldsFilter: { modifier: ['private', 'protected'] } })).toEqual(['manager', 'secrets']);
    expect(names({ fetchClass: '\\App\\Model\\Role' })).toEqual(['title']);
    expect(names({ fetchClass: 'containingClassField:repo' })).toEqual([]);
    file('post.php', `<?php
namespace App\\Model;
use Illuminate\\Database\\Eloquent\\Relations\\BelongsTo;
class Post extends \\Illuminate\\Database\\Eloquent\\Model {
    public string $title = '';
    public function author(): BelongsTo { return $this->belongsTo(User::class); }
    public function summary(): string { return ''; }
}`);
    const post = { ...at, classes: ['App\\Model\\Post'] };
    const model = (complete: string) => {
      const [entry] = readIdeJson(JSON.stringify({ completions: [{ complete: 'eloquentFields', options: { eloquentFields: { complete } }, condition: [{ methodNames: ['only'], classNames: ['Post'] }] }] })).completions;
      return entry ? fieldNames(index, entry, post).map((sym) => sym.name).sort() : undefined;
    };
    expect(model('relations')).toEqual(['author']);
    expect(model('fields')).toContain('title');
    expect(model('fields')).not.toContain('author');
    expect(model('fieldsAndRelations')).toEqual(expect.arrayContaining(['author', 'title']));
    // Deep relations are not read: nothing, rather than a list that leaves them out.
    expect(model('deepRelations')).toBe(undefined);
  });
});

describe('literals', () => {
  test('hover with their type and value, as var_dump prints them', () => {
    // Each expected text is what PHP 8.5's var_dump printed for the same literal.
    const cases: [string, string][] = [
      ['1.0', 'float(1)'], ['0.1', 'float(0.1)'], ['1e14', 'float(100000000000000)'], ['1e16', 'float(10000000000000000)'],
      ['1e20', 'float(1.0E+20)'], ['1.5e25', 'float(1.5E+25)'], ['0.0001', 'float(0.0001)'], ['0.00001', 'float(1.0E-5)'],
      ['123456789012345678.0', 'float(1.2345678901234568E+17)'], ['2.5e-5', 'float(2.5E-5)'], ['12345.678', 'float(12345.678)'],
      ['0x1F', 'int(31)'], ['0b101', 'int(5)'], ['1_000', 'int(1000)'], ['0o17', 'int(15)'], ['017', 'int(15)'],
      ['9223372036854775807', 'int(9223372036854775807)'], ['9223372036854775808', 'float(9.223372036854776E+18)'],
      ["'héllo'", 'string(6) "héllo"'], ['"a\\tb"', 'string(3) "a\tb"'], ['true', 'bool(true)'], ['null', 'NULL'],
    ];
    // As Visual Studio shows `2`: the type, what it holds, and here the value.
    const literal = (marked: string): { code?: string; value?: string } => {
      const { doc, at } = file('test.php', marked);
      const found = service.hover(doc, at);
      return { code: found?.code, value: /Value: `+ (.*) `+$/s.exec(found?.docs?.summary ?? '')?.[1] };
    };
    for (const [written, dump] of cases) {
      expect(literal(`<?php $x = |${written};`), written).toEqual({ code: dump.replace(/\(.*$/s, '').replace('NULL', 'null'), value: dump });
    }
    expect(literal('<?php $x = |0x1F;').code).toBe('int');
    expect(service.hover(file('test.php', '<?php $x = |2;').doc, 11)?.docs?.summary).toBe('A whole number, from PHP_INT_MIN to PHP_INT_MAX.\n\nValue: ` int(2) `');
    expect(hover('<?php $x = "a$|b";')).toBe('(local variable) $b');
    expect(literal('<?php $x = "|a{$b}";')).toEqual({ code: 'string', value: undefined });
    expect(literal('<?php $x = "|\\xff";').value).toBe('string(1)');
    expect(literal('<?php $x = "|a\\nb";').value).toBe('string(3)');
    expect(literal(`<?php $x = '|${'a'.repeat(300)}';`).value).toBe(`string(300) "${'a'.repeat(200)}..."`);
  });
});

describe('Blade', () => {
  test('completes, hovers and helps with signatures in an echo, a directive and a @php block', () => {
    file('user.php', USER);
    const blade = (marked: string): { doc: Doc; at: number } => file('resources/views/user.blade.php', marked);
    const typed = "@php\n/** @var \\App\\Model\\User $user */\n@endphp\n";
    let { doc, at } = blade(`${typed}<h1>{{ $user->getN| }}</h1>`);
    expect(service.complete(doc, at).map((item) => item.label)).toContain('getName');
    ({ doc, at } = blade(`${typed}@foreach ($user->roles as $role)\n<p>{{ $role->ti| }}</p>\n@endforeach`));
    expect(service.complete(doc, at).map((item) => item.label)).toContain('title');
    ({ doc, at } = blade(`${typed}@if ($user->getNa|me() === 'a')\n@endif`));
    expect(service.hover(doc, at)?.code).toBe('string User::getName()');
    ({ doc, at } = blade(`${typed}{!! $user->rename('x', |) !!}`));
    expect(service.signature(doc, at)).toMatchObject({ active: 1 });
    // Between the Blade, in the HTML, there is no PHP to complete.
    ({ doc, at } = blade(`${typed}<p class="|"></p>`));
    expect(doc.src.slice(at - 10, at + 5).trim()).toBe('');
  });
});

describe('index', () => {
  test('survives a file that declares a name twice being replaced and removed', () => {
    file('twice.php', '<?php class Twice {} class Twice {} function twice() {} function twice() {}');
    file('other.php', '<?php class Twice {}');
    expect(index.lookup('class', 'Twice')).toHaveLength(3);
    file('twice.php', '<?php class Twice {}');
    expect(index.lookup('class', 'Twice')).toHaveLength(2);
    index.delete('twice.php');
    index.delete('twice.php');
    expect(index.lookup('class', 'Twice').map((sym) => sym.uri)).toEqual(['other.php']);
    expect(index.lookup('function', 'twice')).toEqual([]);
  });
});

describe('instanceof', () => {
  const HEAD = '<?php namespace App\\Model; function f(mixed $x, Person $p) { ';

  test('narrows inside the branch it guards, and not after it', () => {
    expect(typeAt(`${HEAD}if ($x instanceof User) { $|x; } }`)).toBe('App\\Model\\User');
    expect(typeAt(`${HEAD}if ($p instanceof User) { } $|p; }`)).toBe('App\\Model\\Person');
    expect(typeAt(`${HEAD}if ($p instanceof User) { } else { $|p; } }`)).toBe('App\\Model\\Person');
    expect(typeAt(`${HEAD}if ($x instanceof User && $p instanceof Role) { $|p; } }`)).toBe('App\\Model\\Role');
    expect(typeAt(`${HEAD}if ($x instanceof User or $p instanceof Role) { $|p; } }`)).toBe('App\\Model\\Person');
  });

  test('narrows the rest of a condition and a ternary', () => {
    expect(labels(`${HEAD}return $x instanceof User && $x->getN|; }`)).toContain('getName');
    expect(labels(`${HEAD}return $x instanceof User ? $x->getN| : null; }`)).toContain('getName');
    expect(labels(`${HEAD}return !$x instanceof User or $x->getN|; }`)).toContain('getName');
    expect(labels(`${HEAD}return $x instanceof User ? null : $x->getN|; }`)).toEqual([]);
  });

  test('narrows after a guard that leaves', () => {
    expect(typeAt(`${HEAD}if (!$x instanceof User) { return; } $|x; }`)).toBe('App\\Model\\User');
    expect(typeAt(`${HEAD}if (!($x instanceof User)) { throw new \\Exception(); } $|x; }`)).toBe('App\\Model\\User');
    expect(typeAt(`${HEAD}if (!$x instanceof User) { echo 1; } $|x; }`)).toBe('mixed');
  });

  test('an is_*() test and a null test narrow the same way', () => {
    const head = '<?php namespace App\\Model; function f(mixed $x, ?User $u) { ';
    expect(typeAt(`${head}if (is_string($x)) { $|x; } }`)).toBe('string');
    expect(typeAt(`${head}if (\\is_array($x) && $x) { $|x; } }`)).toBe('array');
    expect(typeAt(`${head}if (!is_int($x)) { return; } $|x; }`)).toBe('int');
    expect(typeAt(`${head}if (is_int($x)) { } $|x; }`)).toBe('mixed');
    expect(typeAt(`${head}if (is_int($x)) { } else { $|x; } }`)).toBe('mixed');
    expect(typeAt(`${head}if ($u !== null) { $|u; } }`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}if (null === $u) { return; } $|u; }`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}if ($u) { $|u; } }`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}if ($u === null) { $|u; } }`)).toBe('?App\\Model\\User');
    expect(typeAt(`${head}if ($u !== null) { } $|u; }`)).toBe('?App\\Model\\User');
    expect(typeAt(`${head}if ($u != null) { $|u; } }`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}return $u === null ? 0 : $|u; }`)).toBe('App\\Model\\User');
  });

  test('a template is bound by the caller, or the type is left unsaid', () => {
    const lines = (src: string): string => src.replace(/ @(?=template|param|return)/g, '\n * @');
    file('lib.php', lines(`<?php namespace Lib;
/** @template T */
class Box {
    /** @var T */ public $item;
    /** @return T */ public function get() {}
    /** @return T[] */ public function all(): array {}
    /** @template U @param U $other @return U */ public function swap($other) {}
    /** @param T $item */ public function put($item): static {}
}
class Sub extends Box {}
/** @template T @param class-string<T> $class @return T */
function make(string $class) {}
/** @template T @param T $value @return T */
function same($value) {}
/** @template T @param array<int, T> $list @return ?T */
function first(array $list) {}
/** @return Box<\\App\\Model\\User> */
function users() {}
`));
    const head = '<?php namespace App\\Model; use Lib\\Box; use function Lib\\{make, same, first, users}; ';
    expect(typeAt(`${head}$a = make(User::class); $|a;`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}$a = same(new User('x')); $|a;`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}/** @var User[] $all */ $a = first($all); $|a;`)).toBe('?App\\Model\\User');
    expect(typeAt(`${head}$a = make($name); $|a;`)).toBeUndefined();
    expect(labels(`${head}users()->get()->getN|`)).toContain('getName');
    expect(labels(`${head}users()->item->getN|`)).toContain('getName');
    expect(labels(`${head}foreach (users()->all() as $one) { $one->getN| }`)).toContain('getName');
    expect(typeAt(`${head}$a = users()->put(1); $|a;`)).toBe('Lib\\Box');
    expect(typeAt(`${head}$a = users()->swap(new Role); $|a;`)).toBe('App\\Model\\Role');
    expect(typeAt(`${head}$a = (new Box)->get(); $|a;`)).toBeUndefined();
    expect(typeAt(`${head}/** @var \\Lib\\Sub $s */ $a = $s->get(); $|a;`)).toBeUndefined();
    expect(typeAt(lines('<?php /** @template T @param T $x */ function f($x) { $|x; }'))).toBe('T');
  });

  test('an untyped closure parameter takes the type the callable it is passed as says it is given', () => {
    const lines = (src: string): string => src.replace(/ @(?=template|param|return)/g, '\n * @');
    // Added whole: `file` would take the first bar for the caret.
    index.set(openDoc('lib.php', lines(`<?php namespace Lib;
/** @template T */
class Coll {
    /** @param callable(T, int): mixed $each */ public function each(callable $each) {}
    /** @param (\\Closure(T $item): bool)|null $keep */ public function filter(?\\Closure $keep = null) {}
}
/** @template T @param array<int, T> $list @param callable(T): void $f */
function walk(array $list, callable $f) {}
/** @param callable(\\App\\Model\\User ...$all): void $f */
function many(callable $f) {}
/** @param callable(\\App\\Model\\User)|callable(\\App\\Model\\Role) $f */
function either(callable $f) {}
`)).info);
    const head = '<?php namespace App\\Model; use Lib\\Coll; use function Lib\\{walk, many, either}; /** @var Coll<User> $c */ ';
    expect(typeAt(`${head}$c->each(fn($u) => $|u);`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}$c->each(function ($u, $n) { $|n; });`)).toBe('int');
    expect(typeAt(`${head}$c->filter(keep: fn($u) => $|u);`)).toBe('App\\Model\\User');
    expect(labels(`${head}$c->each(fn($u) => $u->getN|);`)).toContain('getName');
    expect(typeAt(`${head}/** @var User[] $all */ walk($all, fn($u) => $|u);`)).toBe('App\\Model\\User');
    // A type written on the parameter wins; a place the callable does not pin down, or one of two callables, says nothing.
    expect(typeAt(`${head}$c->each(fn(Role $u) => $|u);`)).toBe('App\\Model\\Role');
    expect(typeAt(`${head}many(fn($u) => $|u);`)).toBeUndefined();
    expect(typeAt(`${head}either(fn($u) => $|u);`)).toBeUndefined();
    expect(typeAt(`${head}(new Coll)->each(fn($u) => $|u);`)).toBeUndefined();
  });

  test('@extends, @implements and @use bind the templates of what a class inherits', () => {
    const lines = (src: string): string => src.replace(/ @(?=template|extends|implements|use|return)/g, '\n * @');
    file('lib.php', lines(`<?php namespace Lib;
/** @template T */
class Box { /** @return T */ public function get() {} }
/** @template K @template V */
interface Map { /** @return V */ public function at($key); }
/** @template T */
trait Holds { /** @return T */ public function held() {} }
/** @extends Box<\\App\\Model\\User> @implements Map<int, \\App\\Model\\Role> */
class Users extends Box implements Map { /** @use Holds<\\App\\Model\\Role> */ use Holds; public function at($key) {} }
class Admins extends Users {}
/** @template U @extends Box<U> */
class Typed extends Box {}
class Plain extends Box {}
`));
    const head = '<?php namespace App\\Model; use Lib\\{Users, Admins, Typed, Plain}; ';
    expect(typeAt(`${head}$a = (new Users)->get(); $|a;`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}$a = (new Admins)->get(); $|a;`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}$a = (new Users)->held(); $|a;`)).toBe('App\\Model\\Role');
    expect(typeAt(`${head}/** @var Typed<Role> $t */ $a = $t->get(); $|a;`)).toBe('App\\Model\\Role');
    // Nothing given, nothing said.
    expect(typeAt(`${head}$a = (new Plain)->get(); $|a;`)).toBeUndefined();
    expect(typeAt(`${head}$a = (new Typed)->get(); $|a;`)).toBeUndefined();
  });

  test('a type alias a class declares or imports stands for its type in that class', () => {
    file('alias.php', `<?php namespace App\\Model;
/**
 * @phpstan-type UserRow array{id: int, user: User}
 * @psalm-type Rows list<UserRow>
 */
class Repo {
    /** @return UserRow */ public function one() {}
    /** @return Rows */ public function all() {}
    /** @var UserRow */ public $last;
}
/** @phpstan-import-type UserRow from Repo as Row */
class Cache {
    /** @param Row $row @return Row */ public function keep($row) {}
}
`.replace(/ @(?=return|param)/g, '\n * @'));
    const head = '<?php namespace App\\Model; ';
    expect(typeAt(`${head}$a = (new Repo)->one()['user']; $|a;`)).toBe('App\\Model\\User');
    expect(labels(`${head}foreach ((new Repo)->all() as $row) { $row['user']->getN| }`)).toContain('getName');
    expect(typeAt(`${head}$a = (new Repo)->last['id']; $|a;`)).toBe('int');
    expect(typeAt(`${head}$a = (new Cache)->keep([])['user']; $|a;`)).toBe('App\\Model\\User');
  });

  test('an array shape gives each key its type', () => {
    const head = "<?php namespace App\\Model; /** @param array{id: int, user: User, 'full name'?: string, 0: Role} $row\n * @param list{User, Role} $pair */ function f(array $row, array $pair) { ";
    expect(typeAt(`${head}$a = $row['user']; $|a; }`)).toBe('App\\Model\\User');
    expect(typeAt(`${head}$a = $row["id"]; $|a; }`)).toBe('int');
    expect(typeAt(`${head}$a = $row['full name']; $|a; }`)).toBe('string');
    expect(typeAt(`${head}$a = $row[0]; $|a; }`)).toBe('App\\Model\\Role');
    expect(typeAt(`${head}$a = $pair[1]; $|a; }`)).toBe('App\\Model\\Role');
    expect(labels(`${head}$row['user']->getN| }`)).toContain('getName');
    // A key the shape lacks, or one worked out at run time, has no type.
    expect(typeAt(`${head}$a = $row['gone']; $|a; }`)).toBeUndefined();
    expect(hover(`${head}$a = $row[$k]; $|a; }`)).toMatch(/\$a$/);
  });

  test('keeps an assignment made inside the branch', () => {
    expect(typeAt(`${HEAD}if ($x instanceof User) { $x = new Role; } $|x; }`)).toBe('App\\Model\\Role');
  });
});

describe('implementations and hints', () => {
  const SHAPES = '<?php interface Shape { function area(): float; } abstract class Base implements Shape { abstract function name(): string; }'
    + ' class Square extends Base { function area(): float { return 1.0; } function name(): string { return ""; } } class Big extends Square { function area(): float { return 9.0; } }';

  test('finds the classes below a class and their versions of a method', () => {
    const { doc } = file('shapes.php', SHAPES);
    expect(service.implementations(doc, SHAPES.indexOf('Shape')).map((sym) => sym.fqn)).toEqual(['Base', 'Square', 'Big']);
    expect(service.implementations(doc, SHAPES.indexOf('area')).map((sym) => sym.fqn)).toEqual(['Square::area', 'Big::area']);
    expect(service.implementations(doc, SHAPES.indexOf('Big')).map((sym) => sym.fqn)).toEqual([]);
    index.delete('shapes.php');
    expect(index.subtypes('Shape')).toEqual([]);
  });

  test('types each name that resolves for the editor\'s semantic colors, and leaves the rest to the grammar', () => {
    const src = '<?php\nnamespace App;\ninterface Shape {}\nabstract class Base implements Shape { abstract function area(): int; }\n'
      + 'enum Suit { case Hearts; }\nfinal class Box extends Base { const SIDE = 2; public static int $made = 0; public readonly int $w;\n'
      + '  /** @deprecated */ function old() {} function area(): int { self::$made++; return strlen("x") + self::SIDE + $this->w; } }\n'
      + 'Suit::Hearts; (new Box)->old(); missing(); Nope::thing(); \\PHP_EOL; true;\n';
    const { doc } = file('tokens.php', src);
    const tokens = service.semanticTokens(doc, { start: 0, end: src.length }, (uri) => uri.startsWith('stubs/'))
      .map((token) => `${src.slice(token.start, token.end)}:${token.type}${token.modifiers.map((modifier) => `.${modifier}`).join('')}`);
    expect(tokens).toEqual([
      'Shape:interface.declaration', 'Base:class.declaration.abstract', 'Shape:interface', 'area:method.declaration.abstract',
      'Suit:enum.declaration', 'Hearts:enumMember.declaration', 'Box:class.declaration', 'Base:class.abstract', 'SIDE:property.declaration.readonly',
      '$made:property.declaration.static', '$w:property.declaration.readonly', 'old:method.declaration.deprecated', 'area:method.declaration',
      '$made:property.static', 'strlen:function.defaultLibrary', 'SIDE:property.readonly', 'w:property.readonly', 'Suit:enum', 'Hearts:enumMember', 'Box:class', 'old:method.deprecated', 'PHP_EOL:variable.readonly.defaultLibrary',
    ]);
    // Only the span asked for.
    const line = src.indexOf('Suit::Hearts');
    expect(service.semanticTokens(doc, { start: line, end: line + 4 }, () => false).map((token) => src.slice(token.start, token.end))).toEqual(['Suit']);
  });

  test('follows what each @see in a doc comment names, and leaves URLs and unknown names alone', () => {
    const src = '<?php\nnamespace App;\nfunction helper() {}\n'
      + 'class Cart {\n  const LIMIT = 3;\n  public int $count = 0;\n  /**\n   * @see Cart::add()\n   * @see self::$count\n   * @see self::LIMIT\n   * @see helper()\n'
      + '   * @see \\App\\Cart\n   * @see https://example.com/cart\n   * @see Nowhere\n   * @see Cart::missing()\n   */\n  function add() {}\n}\n'
      + '/** @see Cart */ $nothing = 1; // @see Cart is not a doc comment\n$s = "/** @see Cart */";\n';
    const { doc } = file('see.php', src);
    expect(service.seeReferences(doc).map((see) => `${src.slice(see.start, see.end)} ${see.sym.kind} ${see.sym.fqn}`)).toEqual([
      'Cart::add() method App\\Cart::add', 'self::$count property App\\Cart::count', 'self::LIMIT classConst App\\Cart::LIMIT', 'helper() function App\\helper',
      '\\App\\Cart class App\\Cart', 'Cart class App\\Cart',
    ]);
  });

  test('names the parameter a literal argument goes to', () => {
    const src = '<?php function pad(string $text, int $width, string ...$fill) {} $width = 3; pad("a", $width, "x", "y"); pad($t, 4); pad(text: "a", width: 1); str_repeat("ab", -2);';
    const { doc } = file('test.php', src);
    const hints = (all: boolean): string[] => service.inlayHints(doc, { start: 0, end: src.length }, { names: all ? 'all' : 'literals', variables: false, returns: false })
      .map((hint) => `${hint.label}${src.slice(hint.offset, hint.offset + 3)}`);
    expect(hints(false)).toEqual(['text:"a"', '...fill:"x"', 'width:4);', 'string:"ab', 'times:-2)']);
    expect(hints(true)).toEqual(['text:"a"', '...fill:"x"', 'text:$t,', 'width:4);', 'string:"ab', 'times:-2)']);
    expect(service.inlayHints(doc, { start: 0, end: 10 }, { names: 'all', variables: true, returns: true })).toEqual([]);
  });

  test('marks an argument taken by reference, and offers a named argument only where one may stand', () => {
    const src = '<?php function f(int $a, int $b, array &$out) {} $out = []; f(1, 2, $out); f(1, b: 2); preg_match("/x/", "x", $m);';
    const { doc } = file('test.php', src);
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, { names: 'literals', variables: false, returns: false })
      .map((hint) => `${hint.label}${src.slice(hint.offset, hint.offset + 2)}${hint.insert === undefined ? '' : ` [${hint.insert}]`}`);
    expect(hints).toEqual(['a:1,', 'b:2,', '&$o', 'a:1, [a: ]', 'pattern:"/', 'subject:"x', '&matches:$m [matches: ]']);
  });

  test('shows the type of a variable assigned a value that does not spell it out, and what a function returns', () => {
    const src = '<?php namespace App; class User { function name(): string { return "x"; } }\n'
      + 'function make(): User { return new User; }\nfunction build() { return new User; }\nfunction none() { echo 1; }\nfunction gen() { yield 1; }\n'
      + 'function both($a) { if ($a) { return 1; } return; }\nfunction maybe($a) { return $a ? 1 : null; }\nfunction list1() { return [new User]; }\n'
      + '$u = make(); $n = $u->name(); $v = new User; $w = 5;\n$f = fn() => make();';
    const { doc } = file('test.php', src);
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, { names: 'none', variables: true, returns: true })
      .map((hint) => `${/\S+$/.exec(src.slice(0, hint.offset))![0]}${hint.label}${hint.insert === undefined ? '' : ` [${hint.insert}]`}`);
    expect(hints).toEqual([
      'build(): App\\User [: User]',
      'none(): void [: void]',
      'maybe($a): int|null [: int|null]',
      'list1(): App\\User[] [: array]',
      '$u: App\\User',
      '$n: string',
      'fn(): App\\User [: User]',
    ]);
  });

  test('shows the type a closure parameter is given by the call it is passed to', () => {
    const src = '<?php namespace App; class User {}\n/** @param callable(User, int): void $f */ function each(callable $f) {}\n'
      + '/** @param callable(static): void $f */ function self(callable $f) {}\n'
      + 'each(function ($u, &$n, Other $o) {}); each(fn(User $u) => 1); self(fn($s) => 1); $g = function ($u) {};';
    const { doc } = file('test.php', src);
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, { names: 'none', variables: true, returns: false })
      .map((hint) => `${hint.label}${src.slice(hint.offset, hint.offset + 2)}${hint.insert === undefined ? '' : ` [${hint.insert}]`}`);
    expect(hints).toEqual(['App\\User $u [User ]', 'int &$ [int ]']);
  });

  test('finds the methods a method overrides and the class of what is under the caret', () => {
    const { doc } = file('shapes.php', SHAPES);
    const area = doc.info.byStart.get(SHAPES.lastIndexOf('area'))!;
    expect(service.bases(area).map((sym) => sym.fqn)).toEqual(['Square::area', 'Shape::area']);
    expect(service.bases(doc.info.byStart.get(SHAPES.indexOf('area'))!)).toEqual([]);
    // The quick answer a code lens asks for agrees with the full one.
    const all = doc.info.symbols.flatMap((sym) => [sym, ...(sym.members ?? [])]);
    expect(all.map((sym) => service.implemented(sym))).toEqual(all.map((sym) => service.implementationsOf(sym).length > 0));
    expect(all.map((sym) => service.base(sym))).toEqual(all.map((sym) => service.bases(sym)[0]));
    expect(all.filter((sym) => service.implemented(sym)).map((sym) => sym.fqn)).toEqual(['Shape', 'Shape::area', 'Base', 'Base::name', 'Square', 'Square::area']);
    const src = '<?php class A { public B $b; function make(): B {} } class B {} $a = new A; $a->b; $a->make();';
    const other = file('types.php', src).doc;
    const targets = (at: string): string[] => service.typeTargets(other, src.indexOf(at) + 1).map((sym) => sym.fqn);
    expect(targets('$a->b')).toEqual(['A']);
    expect(targets('b;')).toEqual(['B']);
    expect(targets('make();')).toEqual(['B']);
    const qualified = (at: string): string | undefined => service.qualifiedName(other, src.indexOf(at) + 1);
    expect(['A {', 'B $b', 'b;', 'make();', '$a ='].map(qualified)).toEqual(['A', 'B', 'A::$b', 'A::make()', undefined]);
    index.delete('shapes.php');
    index.delete('types.php');
  });

  test('lists the variables a debugger can show beside the code', () => {
    const src = '<?php $top = 1; function f($a) { $b = $a + 1; $c = fn() => $z; return $b; }';
    const { doc } = file('test.php', src);
    const names = (from: number, stop: number): string[] => service.inlineValues(doc, from, stop).map((value) => value.name);
    expect(names(0, src.indexOf('return'))).toEqual(['$a', '$b', '$a', '$c']);
    expect(names(src.indexOf('$b ='), src.indexOf('$c') - 1)).toEqual(['$b', '$a']);
  });

  test('links promoted constructor parameter uses inside __construct to the property', () => {
    const src = '<?php class Box { public function __construct(private string $label) { echo $label; } public function show() { return $this->label; } }';
    const { doc } = file('box.php', src);
    const fromProp = service.resolveAt(doc, src.indexOf('$this->label') + 8)!;
    const fromParamUse = service.resolveAt(doc, src.indexOf('echo $label') + 6)!;
    expect(fromParamUse.syms[0]?.fqn).toBe('Box::label');
    expect(service.references(doc, fromProp).map((span) => src.slice(span.start, span.end))).toEqual(['$label', '$label', 'label']);
    expect(service.references(doc, fromParamUse).map((span) => src.slice(span.start, span.end))).toEqual(['$label', '$label', 'label']);
    index.delete('box.php');
  });
});

describe('signature help', () => {
  const signature = (marked: string) => {
    const { doc, at } = file('test.php', marked);
    return service.signature(doc, at);
  };

  test('shows the callee and the parameter the caret is on', () => {
    expect(signature('<?php $u = new App\\Model\\User("a"); $u->rename("x", |)')).toMatchObject({
      label: 'static User::rename(string $name, bool $notify = false)', active: 1,
    });
    expect(signature('<?php str_replace(|')).toMatchObject({ active: 0 });
    expect(signature('<?php new App\\Model\\User("a", |)')?.params).toEqual(['string $name', '?User $manager = null']);
    expect(signature('<?php sprintf("%s", 1, 2, |)')?.active).toBe(1);
  });

  test('picks the innermost call and stops after the closing parenthesis', () => {
    expect(signature('<?php strlen(trim(|))')?.label).toMatch(/^string trim\(/);
    expect(signature('<?php strlen("a")|')).toBeUndefined();
  });

  test("carries the words of the doc comment's tags, and a method without its own takes its parent's", () => {
    const shape = `<?php
interface Shape {
    /**
     * The area, in square units.
     *
     * @param float $scale How much to grow it by,
     *     before measuring.
     * @return float The area.
     * @throws \\InvalidArgumentException When the scale is negative.
     * @throws \\RangeException
     * @deprecated Use measure() instead.
     */
    public function area(float $scale): float;
}
class Square implements Shape {
    /** {@inheritDoc} */
    public function area(float $scale): float { return 0; }
    /** One side. */
    public function side(): float { return 1; }
    public function corners(): int { return 4; }
}
`;
    const found = signature(`${shape}(new Square)->area(|);`)!;
    expect(found.names).toEqual(['$scale']);
    expect(found.docs).toEqual({
      summary: 'The area, in square units.',
      notes: {
        params: { $scale: 'How much to grow it by,\nbefore measuring.' }, returns: 'The area.',
        throws: [{ type: '\\InvalidArgumentException', text: 'When the scale is negative.' }, { type: '\\RangeException' }], deprecated: 'Use measure() instead.',
      },
      deprecated: undefined,
    });
    // A method with words of its own keeps them; one with none, and nothing above it, has none.
    expect(signature(`${shape}(new Square)->side(|);`)!.docs).toEqual({ summary: 'One side.', notes: undefined, deprecated: undefined });
    expect(signature(`${shape}(new Square)->corners(|);`)!.docs).toEqual({ summary: undefined, notes: undefined, deprecated: undefined });
  });

  test("PHP's own functions, methods, classes and constants carry the manual's words", () => {
    const docs = (marked: string) => {
      const { doc, at } = file('test.php', marked);
      return service.hover(doc, at)?.docs;
    };
    const fn = docs('<?php str_rep|lace("a", "b", "c");')!;
    expect(fn.summary).toBe('Replace all occurrences of the search string with the replacement string');
    expect(fn.notes?.params?.$search).toMatch(/^The value being searched for/);
    expect(fn.notes?.returns).toBe('This function returns a string or an array with the replaced values.');
    expect(docs('<?php (new DateTime)->mod|ify("+1 day");')?.summary).toBe('Alters the timestamp');
    expect(docs('<?php new Date|Time;')?.summary).toBe('Representation of date and time.');
    expect(docs('<?php echo JSON_ERROR_DE|PTH;')?.summary).toBe('The maximum stack depth has been exceeded.');
    // The words change no type: a tag repeats the declared one.
    expect(typeAt('<?php $out = str_replace("a", "b", "c"); $o|ut;')).toBe('array|string');
    expect(typeAt('<?php $at = (new DateTime)->modify("+1 day"); $a|t;')).toBe('DateTime');
  });

  test('a construct written like a function says what the manual says of it', () => {
    const summary = (marked: string) => {
      const { doc, at } = file('test.php', marked);
      const found = service.hover(doc, at);
      return found && `${found.code} / ${found.docs?.summary}`;
    };
    expect(summary('<?php $a = arr|ay(1, 2);')).toBe('array array(mixed ...$values) / Create an array');
    expect(summary('<?php li|st($a, $b) = [1, 2];')).toBe('array list(mixed $var, mixed ...$vars) / Assign variables as if they were an array');
    expect(summary('<?php if (iss|et($a)) {}')).toBe('bool isset(mixed $var, mixed ...$vars) / Determine if a variable is declared and is different than null');
    expect(summary('<?php if (emp|ty($a)) {}')).toBe('bool empty(mixed $var) / Determine whether a variable is empty');
    expect(summary('<?php uns|et($a);')).toBe('void unset(mixed $var, mixed ...$vars) / unset() a given variable');
    expect(summary('<?php ec|ho "a", "b";')).toBe('void echo(string ...$expressions) / Output one or more strings');
    expect(summary('<?php $n = pri|nt "a";')).toBe('int print(string $expression) / Output a string');
    expect(summary('<?php ev|al("1;");')).toBe('mixed eval(string $code) / Evaluate a string as PHP code');
    expect(summary('<?php requ|ire_once "a.php";')).toMatch(/^mixed require_once\(string \$path\) \/ The require_once expression is identical to/);
    expect(summary('<?php inclu|de "a.php";')).toBe('mixed include(string $path) / The include expression includes and evaluates the specified file.');
    // The word is the construct only where it is one.
    for (const elsewhere of ['<?php function f(arr|ay $a) {}', '<?php // ec|ho', '<?php $s = "ec|ho";', '<?php $o->ec|ho;', '<?php A::LI|ST;', '<?php echo "a"|;', '<?php $a = [1|];']) {
      expect(summary(elsewhere)?.split(' / ')[0] ?? '', elsewhere).not.toMatch(/\(/);
    }
  });

  test('a magic constant and Name::class show the value PHP compiles in, where the file settles it', () => {
    const shown = (marked: string) => {
      const { doc, at } = file('test.php', marked);
      const found = service.hover(doc, at);
      return found && `${found.code} / ${/Value: ` (.*) `$/.exec(found.docs?.summary ?? '')?.[1] ?? 'no value'}`;
    };
    const inside = (spot: string): string => `<?php\nnamespace App;\nuse Lib\\Other;\nclass Kid extends Base { function run() {\n${spot}\n} }\ntrait Shared { function tell() { return [__CLASS__, __TRA|IT__]; } }\nfunction free() { return [__FUNCTION__, __METHOD__]; }`;
    expect(shown(inside('return Kid::cl|ass;'))).toBe('string Kid::class / string(7) "App\\Kid"');
    expect(shown(inside('return Other::cl|ass;'))).toBe('string Other::class / string(9) "Lib\\Other"');
    expect(shown(inside('return self::cl|ass;'))).toBe('string self::class / string(7) "App\\Kid"');
    expect(shown(inside('return static::cl|ass;'))).toBe('string static::class / no value');
    expect(shown(inside('return $this::cl|ass;'))).toBe('string $this::class / no value');
    expect(shown(inside('return __CLA|SS__;'))).toBe('string __CLASS__ / string(7) "App\\Kid"');
    expect(shown(inside('return __MET|HOD__;'))).toBe('string __METHOD__ / string(12) "App\\Kid::run"');
    expect(shown(inside('return __FUNC|TION__;'))).toBe('string __FUNCTION__ / string(3) "run"');
    expect(shown(inside('return __NAME|SPACE__;'))).toBe('string __NAMESPACE__ / string(3) "App"');
    expect(shown(inside('return __LI|NE__;'))).toBe('int __LINE__ / int(5)');
    expect(shown(inside('return __DI|R__;'))).toBe('string __DIR__ / no value');
    expect(shown(inside('return __FI|LE__;'))).toBe('string __FILE__ / no value');
    expect(shown(inside('return fn() => __FUNC|TION__;'))).toBe('string __FUNCTION__ / no value');
    expect(shown(inside('return 1;'))).toBe('string __TRAIT__ / string(10) "App\\Shared"');
    expect(shown(inside('return 1;').replace('__TRA|IT__', '__TRAIT__').replace('[__CLASS__', '[__CLA|SS__'))).toBe('string __CLASS__ / no value');
    expect(shown(inside('return 1;').replace('__TRA|IT__', '__TRAIT__').replace('__METHOD__]', '__MET|HOD__]'))).toBe('string __METHOD__ / string(8) "App\\free"');
    // A function's name carries its namespace, a method's does not: PHP was asked.
    expect(shown(inside('return 1;').replace('__TRA|IT__', '__TRAIT__').replace('[__FUNCTION__', '[__FUNC|TION__'))).toBe('string __FUNCTION__ / string(8) "App\\free"');
    expect(shown('<?php echo __CLA|SS__, __FUNCTION__;')).toBe('string __CLASS__ / string(0) ""');
    // A constant named `class` cannot be, and another constant is its own.
    expect(shown(inside('return Kid::LI|MIT;'))).toBeUndefined();
  });

  test('a member is found through a class above that is declared twice', () => {
    file('vendor/tool/TestCase.php', '<?php\nnamespace PHPUnit\\Framework;\nabstract class TestCase {}');
    file('vendor/phpunit/TestCase.php', '<?php\nnamespace PHPUnit\\Framework;\nabstract class Assert { final public static function assertSame(mixed $expected, mixed $actual): void {} }\nabstract class TestCase extends Assert {}');
    file('tests/BaseTestCase.php', '<?php\nnamespace Tests;\nabstract class BaseTestCase extends \\PHPUnit\\Framework\\TestCase {}');
    expect(hover('<?php\nnamespace Tests;\nfinal class ThingTest extends BaseTestCase { function testIt() { self::assert|Same(1, 1); } }')).toBe('void Assert::assertSame(mixed $expected, mixed $actual)');
    expect(hover('<?php \\PHPUnit\\Framework\\TestCase::assert|Same(1, 1);')).toBe('void Assert::assertSame(mixed $expected, mixed $actual)');
    expect(labels('<?php\nnamespace Tests;\nfinal class ThingTest extends BaseTestCase { function testIt() { self::ass| } }')).toContain('assertSame');
  });

  test('a Blade template that ends in a directive, or holds CSS at-rules, has no syntax error', () => {
    const errors = (src: string): string[] => openDoc('file:///views/a.blade.php', src).errors.map((error) => error.message);
    expect(errors("@extends('errors::minimal')\n\n@section('code', '401')\n@section('message', __('Unauthorized'))")).toEqual([]);
    expect(errors("<div>\n    @yield('message')\n</div>\n")).toEqual([]);
    expect(errors("@include('partials.row', ['a' => $b])")).toEqual([]);
    expect(errors('<style>\n@media (min-width:640px){.a{color:red}}\n@supports (display:grid){.b{display:grid}}\n@font-face{font-family:x}\n@import url("a.css");\n</style>\n{{ $a }}')).toEqual([]);
    // What is wrong in a template is still said.
    expect(errors("@if ($a +)\n@endif")).not.toEqual([]);
    expect(errors('{{ $a b }}\n<p></p>')).not.toEqual([]);
  });

  test('completion lists a construct once', () => {
    expect(labels('<?php iss|').filter((label) => label === 'isset')).toHaveLength(1);
    const { doc, at } = file('test.php', '<?php iss|');
    expect(service.complete(doc, at).find((item) => item.label === 'isset')).toMatchObject({ kind: 'function', detail: 'bool isset(mixed $var, mixed ...$vars)' });
    const echo = file('test.php', '<?php ech|');
    expect(service.complete(echo.doc, echo.at).filter((item) => item.label === 'echo')).toEqual([{ label: 'echo', kind: 'keyword' }]);
  });

  test('indexDoc produces the same declarations and keys as openDoc and lazily fills byStart', () => {
    const zoo = readFileSync(join(__dirname, '../../fixtures/workspace/src/Syntax/Zoo.php'), 'utf8');
    const indexedZoo = indexDoc('file:///Zoo.php', zoo);
    const fullZoo = openDoc('file:///Zoo.php', zoo).info;
    expect(indexedZoo.symbols).toEqual(fullZoo.symbols);
    expect(indexedZoo.keys).toEqual(fullZoo.keys);
    expect(indexedZoo.byStart.size).toBe(0);

    // Reusing an indexed FileInfo in openDoc lazily populates byStart.
    const reopened = openDoc('file:///Zoo.php', zoo, indexedZoo);
    expect(reopened.info.byStart.size).toBe(fullZoo.byStart.size);

    // A file that mentions framework hooks/casts still parses bodies so keys and casts match.
    const framework = `<?php
namespace App\\Models;
class Order {
    protected function casts(): array { return ['total' => 'int']; }
    public function boot(): void { do_action('order_saved', $this); }
}`;
    const indexedFw = indexDoc('file:///Order.php', framework);
    const fullFw = openDoc('file:///Order.php', framework).info;
    expect(indexedFw.symbols).toEqual(fullFw.symbols);
    expect(indexedFw.keys).toEqual(fullFw.keys);
  });

  test('controlFlowHighlights marks matching function and loop exits', () => {
    const fnSrc = '<?php function calc(int $x): int { if ($x < 0) { throw new \\Exception(); } $inner = fn() => 1; return $x; }';
    const fnDoc = file('flow.php', fnSrc).doc;
    const onReturn = service.controlFlowHighlights(fnDoc, fnSrc.indexOf('return') + 2).map((s) => fnSrc.slice(s.start, s.end));
    expect(onReturn).toEqual(['function', 'throw', 'return']);
    const onFn = service.controlFlowHighlights(fnDoc, fnSrc.indexOf('function') + 2).map((s) => fnSrc.slice(s.start, s.end));
    expect(onFn).toEqual(['function', 'throw', 'return']);

    const loopSrc = '<?php foreach ($a as $x) { if ($x) { continue; } while (true) { break 2; break; } }';
    const loopDoc = file('loop.php', loopSrc).doc;
    const onForeach = service.controlFlowHighlights(loopDoc, loopSrc.indexOf('foreach') + 2).map((s) => loopSrc.slice(s.start, s.end));
    expect(onForeach).toEqual(['foreach', 'continue', 'break']);
    const onBreak2 = service.controlFlowHighlights(loopDoc, loopSrc.indexOf('break 2') + 2).map((s) => loopSrc.slice(s.start, s.end));
    expect(onBreak2).toEqual(['foreach', 'continue', 'break']);
    index.delete('flow.php');
    index.delete('loop.php');
  });

  test('dot completions offer -> object members and postfix templates', () => {
    const { doc, at } = file('dot.php', '<?php $u = new App\\Model\\User("a"); $u.re|');
    const items = service.complete(doc, at);
    const rename = items.find((item) => item.label === 'rename');
    expect(rename?.edits).toEqual([{ start: doc.src.indexOf('.re'), end: doc.src.indexOf('.re') + 1, text: '->' }]);
    const ret = items.find((item) => item.label === 'return');
    expect(ret?.snippet).toBe('return \\$u;$0');
    expect(ret?.edits).toEqual([{ start: doc.src.lastIndexOf('$u'), end: doc.src.indexOf('.re') + 1, text: '' }]);
    // String concatenation does not trigger dot object/postfix completions.
    const str = file('dotstr.php', '<?php $s = "hello".|');
    expect(service.complete(str.doc, str.at)).toEqual([]);
    // Spaced string concatenation `$a . tr` does not hijack normal completions with postfix templates.
    const spaced = file('dotspaced.php', '<?php function trim_custom(): string { return ""; } $a = "hi"; $b = $a . tr|');
    const spacedLabels = service.complete(spaced.doc, spaced.at).map((c) => c.label);
    expect(spacedLabels).toContain('trim_custom');
    expect(spacedLabels).not.toContain('throw');
    index.delete('dot.php');
    index.delete('dotstr.php');
    index.delete('dotspaced.php');
  });

  test('.phpstorm.meta.php overrides resolve container and factory return types', () => {
    file('container.php', '<?php namespace Psr\\Container; interface ContainerInterface { public function get(string $id): mixed; }');
    file('appcontainer.php', '<?php namespace App; class AppContainer implements \\Psr\\Container\\ContainerInterface { public function get(string $id): mixed { return null; } }');
    file('db.php', '<?php namespace App; class Db { public function query(): void {} }');
    file('.phpstorm.meta.php', `<?php
namespace PHPSTORM_META;
override(\\Psr\\Container\\ContainerInterface::get(0), map(['' => '@', 'db' => \\App\\Db::class]));
override(\\App\\identity(0), type(0));
`);
    file('helpers.php', '<?php namespace App; function identity(mixed $v): mixed { return $v; }');
    const use1 = file('usemeta.php', '<?php $c = new \\App\\AppContainer(); $u = $c->get(\\App\\Model\\User::class); $u->re|');
    expect(service.complete(use1.doc, use1.at).map((i) => i.label)).toContain('rename');
    const use2 = file('usemeta2.php', '<?php $c = new \\App\\AppContainer(); $d = $c->get("db"); $d->qu|');
    expect(service.complete(use2.doc, use2.at).map((i) => i.label)).toContain('query');
    const use3 = file('usemeta3.php', '<?php $d = \\App\\identity(new \\App\\Db()); $d->qu|');
    expect(service.complete(use3.doc, use3.at).map((i) => i.label)).toContain('query');
    for (const k of ['container.php', 'appcontainer.php', 'db.php', '.phpstorm.meta.php', 'helpers.php', 'usemeta.php', 'usemeta2.php', 'usemeta3.php']) {
      index.delete(k);
    }
  });

  test('closing-brace inlay hints label blocks spanning 15 or more lines', () => {
    const body = Array.from({ length: 16 }, (_, i) => `    $x = ${i};`).join('\n');
    const src = `<?php\nfunction short() { return 1; }\nfunction longFn() {\n${body}\n}\n`;
    const doc = file('braces.php', src).doc;
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, { names: 'none', variables: false, returns: false, closingBraces: true });
    expect(hints.map((h) => h.label)).toEqual([' // function longFn']);
    index.delete('braces.php');
  });

  test('resolves members on intersection and DNF types and types first-class callables as Closure', () => {
    file('dnf_a.php', '<?php namespace Dnf; interface Alpha { public function alpha(): string; }');
    file('dnf_b.php', '<?php namespace Dnf; interface Beta { public function beta(): int; }');
    const use1 = file('dnf_use1.php', '<?php namespace Dnf; function f(Alpha&Beta $x) { $x->| }');
    const labels1 = service.complete(use1.doc, use1.at).map((c) => c.label);
    expect(labels1).toContain('alpha');
    expect(labels1).toContain('beta');
    const dnfSrc = '<?php namespace Dnf; function g((Alpha&Beta)|null $x) { $x?-> }';
    const dnfDoc = openDoc('dnf_use2.php', dnfSrc);
    index.set(dnfDoc.info);
    const labels2 = service.complete(dnfDoc, dnfSrc.indexOf('$x?->') + 5).map((c) => c.label);
    expect(labels2).toContain('alpha');
    expect(labels2).toContain('beta');
    const fcc = file('fcc_use.php', '<?php function sample(): int { return 1; } $fn = sample(...); $f|n;');
    const hover = service.hover(fcc.doc, fcc.at);
    expect(hover?.code).toContain('Closure');
    for (const k of ['dnf_a.php', 'dnf_b.php', 'dnf_use1.php', 'dnf_use2.php', 'fcc_use.php']) {
      index.delete(k);
    }
  });

  test('null-coalescing strips null from the left operand and normalizes ?T in unions', () => {
    const f = file('coalesce.php', '<?php function f(?string $a, int $b) { $x = $a ?? "fallback"; $y = $a ?? $b; $z = true ? $a : null; $x; $y; $z; }');
    expect(service.hover(f.doc, f.doc.src.lastIndexOf('$x'))?.code).toBe('(local variable) string $x');
    expect(service.hover(f.doc, f.doc.src.lastIndexOf('$y'))?.code).toBe('(local variable) string|int $y');
    expect(service.hover(f.doc, f.doc.src.lastIndexOf('$z'))?.code).toBe('(local variable) string|null $z');
    index.delete('coalesce.php');
  });

  test('evaluatableExpression returns side-effect-free debugger hover expressions', () => {
    const src = '<?php $a->b->c; $a->call()->d; $a?->e; Foo::$bar; Foo::CONST; $arr["k"];';
    const doc = file('eval_expr.php', src).doc;
    expect(service.evaluatableExpression(doc, src.indexOf('$a'))?.expression).toBe('$a');
    expect(service.evaluatableExpression(doc, src.indexOf('->b') + 2)?.expression).toBe('$a->b');
    expect(service.evaluatableExpression(doc, src.indexOf('->c') + 2)?.expression).toBe('$a->b->c');
    expect(service.evaluatableExpression(doc, src.indexOf('call') + 1)).toBeUndefined();
    expect(service.evaluatableExpression(doc, src.indexOf('->d') + 2)).toBeUndefined();
    expect(service.evaluatableExpression(doc, src.indexOf('?->e') + 3)).toBeUndefined();
    expect(service.evaluatableExpression(doc, src.indexOf('$bar') + 1)?.expression).toBe('Foo::$bar');
    expect(service.evaluatableExpression(doc, src.indexOf('CONST') + 1)?.expression).toBe('Foo::CONST');
    expect(service.evaluatableExpression(doc, src.indexOf('"k"') + 1)?.expression).toBe('$arr["k"]');
    index.delete('eval_expr.php');
  });

  test('parameter inlay hints carry tooltips and closing-brace hints carry jump offsets', () => {
    const body = Array.from({ length: 16 }, (_, i) => `    $x = ${i};`).join('\n');
    const src = `<?php\n/** @param int $count Number of items */\nfunction repeatItem(int $count = 1): void {\n${body}\n}\nrepeatItem(3);\n`;
    const doc = file('hint_meta.php', src).doc;
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, { names: 'literals', variables: false, returns: false, closingBraces: true });
    const paramHint = hints.find((h) => h.kind === 'parameter');
    expect(paramHint?.tooltip).toContain('int $count = 1');
    expect(paramHint?.tooltip).toContain('Number of items');
    const braceHint = hints.find((h) => h.label.includes('repeatItem'));
    expect(braceHint?.jumpOffset).toBe(src.indexOf('function repeatItem'));
    index.delete('hint_meta.php');
  });

  test('PHP 8 attributes get signature help, named-argument completions, and parameter inlay hints', () => {
    file('route_attr.php', '<?php namespace AttrTest; #[\\Attribute] class Route { public function __construct(public string $path, public array $methods = []) {} }');
    const src = '<?php namespace AttrTest; #[Route("/home", )] class Home {}';
    const doc = file('route_use.php', src).doc;
    const sig = service.signature(doc, src.indexOf('"/home"') + 1);
    expect(sig?.label).toContain('Route::__construct');
    expect(sig?.active).toBe(0);
    const comps = service.complete(doc, src.indexOf(', )') + 2).map((c) => c.label);
    expect(comps).toContain('methods:');
    const hints = service.inlayHints(doc, { start: 0, end: src.length }, { names: 'literals', variables: false, returns: false });
    expect(hints.map((h) => h.label)).toContain('path:');
    index.delete('route_attr.php');
    index.delete('route_use.php');
  });

  test('notNullAsOf preserves nested generic unions and metaReturnType works on untyped methods', () => {
    const narrowSrc = '<?php /** @param array<int|null|string>|null $xs */ function g($xs) { if ($xs !== null) { $xs; } }';
    const narrowDoc = openDoc('narrow_generic.php', narrowSrc);
    index.set(narrowDoc.info);
    expect(service.hover(narrowDoc, narrowSrc.lastIndexOf('$xs'))?.code).toBe('(parameter) array<int|null|string> $xs');
    file('untyped_c.php', '<?php namespace Untyped; class Box { public function get($id) {} } class Widget { public function ping(): void {} }');
    file('.phpstorm.meta.php', '<?php namespace PHPSTORM_META; override(\\Untyped\\Box::get(0), map(["w" => \\Untyped\\Widget::class]));');
    const use = file('untyped_use.php', '<?php $b = new \\Untyped\\Box(); $w = $b->get("w"); $w->pi|');
    expect(service.complete(use.doc, use.at).map((c) => c.label)).toContain('ping');
    for (const k of ['narrow_generic.php', 'untyped_c.php', '.phpstorm.meta.php', 'untyped_use.php']) {
      index.delete(k);
    }
  });

  test('caps exponential @phpstan-type alias expansion and folded constant concatenation', () => {
    const aliases = Array.from({ length: 28 }, (_, i) => i === 0 ? ' * @phpstan-type A0 int|int' : ` * @phpstan-type A${i} A${i - 1}|A${i - 1}`).join('\n');
    const aliasDoc = openDoc('alias_bomb.php', `<?php\n/**\n${aliases}\n */\nclass AliasBomb {\n    /** @return A27 */\n    public function f() {}\n}\n`);
    expect(aliasDoc.info.symbols[0].name).toBe('AliasBomb');

    const consts = Array.from({ length: 28 }, (_, i) => i === 0 ? "    const A0 = '0123456789';" : `    const A${i} = self::A${i - 1} . self::A${i - 1};`).join('\n');
    const constDoc = openDoc('const_bomb.php', `<?php\nclass ConstBomb {\n${consts}\n}\n`);
    expect(constDoc.info.symbols[0].name).toBe('ConstBomb');
  });

  test('bounds cyclic passedType -> callee -> resolve recursion without stack overflow', () => {
    const src = [
      '<?php',
      'class CycleBox {',
      '  /** @template T @param callable(T): void $a @param mixed $b @param T $c */',
      '  public function f($a, $b, $c) {}',
      '}',
      '$box = new CycleBox();',
      '$box->f(fn($x) => $x, $x->f(fn($y) => $y, 1, 1), $y);',
    ].join('\n');
    const doc = openDoc('cycle_passed.php', src);
    index.set(doc.info);
    expect(() => service.hover(doc, src.lastIndexOf('$y'))).not.toThrow();
    index.delete('cycle_passed.php');
  });
});
