import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { autoloadProblems, check, unreachable, unsilenced, unusedImports, unusedPrivates } from './checks';
import { Index } from './index';
import { openDoc, Service } from './service';

const stubs = join(__dirname, '..', '..', 'stubs');
const STUBS = readdirSync(stubs).map((file) => openDoc(`file:///stubs/${file}`, readFileSync(join(stubs, file), 'utf8')).info);

/** The problems of the last file given, as `code message` lines, with every file indexed. */
function problems(...sources: string[]): string[] {
  const index = new Index();
  STUBS.forEach((info) => index.set(info));
  const docs = sources.map((src, n) => openDoc(`file:///src/${n}.php`, `<?php\n${src}`));
  docs.forEach((doc) => index.set(doc.info));
  return check(new Service(index), docs[docs.length - 1], { undefinedNames: true, builtin: (uri) => uri.startsWith('file:///stubs/') }).map((problem) => `${problem.code} ${problem.message}`);
}

describe('code that never runs or is never used', () => {
  const spans = (find: (doc: ReturnType<typeof openDoc>) => { start: number; end: number }[], src: string): string[] => {
    const doc = openDoc('file:///t.php', `<?php\n${src}`);
    return find(doc).map((span) => doc.src.slice(span.start, span.end));
  };
  test('dims the code after return, throw, exit, break and continue, but not a declaration PHP makes first', () => {
    expect(spans(unreachable, 'function f($a) {\n    return 1;\n    echo 2;\n    $a++;\n}\nfunction g() { throw new E(); function h() {} }\n'
      + 'switch ($x) { case 1: break; echo 3; case 2: exit(1); }\nforeach ($a as $b) { continue; f(); }\nif ($a) { die; } else { echo 4; }\n'))
      .toEqual(['echo 2;\n    $a++;', 'echo 3;', 'f();']);
    // A label may be jumped to past a return, and the tree has no labels.
    expect(spans(unreachable, 'function f() { goto a; return; a: echo 1; }\n')).toEqual([]);
    expect(spans(unreachable, 'return;\nfunction later() {}\nclass Later {}\n')).toEqual([]);
  });

  test('dims private members nothing in the class names', () => {
    expect(spans(unusedPrivates, 'class A {\n    private const UNUSED = 1;\n    private const USED = 2;\n    private int $unused = 0;\n'
      + '    private $viaString;\n    public function __construct(private string $promoted, private string $kept) {}\n'
      + '    private function helper() {}\n    private function callback() {}\n    #[Inject] private $attributed;\n'
      + '    public function run() { return [self::USED, $this->kept, [$this, \'callback\'], "{$this->viaString}"]; }\n}\n'))
      .toEqual(['UNUSED', '$unused', '$promoted', 'helper']);
    // Anything that reaches members without naming them turns the check off for the class.
    expect(spans(unusedPrivates, 'class B { private $x; public function __get($n) { return $this->$n; } }\n')).toEqual([]);
    expect(spans(unusedPrivates, 'class C { use T; private function m() {} }\n')).toEqual([]);
    expect(spans(unusedPrivates, 'trait T { private function m() {} }\n')).toEqual([]);
    // A file that dumps objects shows their private properties; its private methods are still checked.
    expect(spans(unusedPrivates, 'class D { private $shown; private function m() {} }\nvar_dump(new D);\n')).toEqual(['m']);
  });

  test('silences a problem with a comment on its line or the line above, for all codes or those named', () => {
    const src = '<?php\n$a = 1; // openphp-ignore\n// openphp-ignore-next-line unused-variable\n$b = 2;\n# openphp-ignore-next-line deprecated\n$c = 3;\n$d = 4;\n';
    const at = (line: number, code: string) => ({ start: src.split('\n').slice(0, line).join('\n').length + 1, end: 0, code });
    expect(unsilenced(src, [at(1, 'unused-variable'), at(3, 'unused-variable'), at(5, 'unused-variable'), at(6, 'unused-variable')]).map((problem) => problem.start))
      .toEqual([at(5, '').start, at(6, '').start]);
  });
});

describe('PSR-4 autoloading', () => {
  const found = (uri: string, src: string, expected: string) => autoloadProblems(openDoc(uri, src), expected)
    .map(({ start, end, message, replacement }) => ({ text: src.slice(start, end), message, replacement }));
  test('names the namespace and the file the autoloader looks for, and offers the namespace', () => {
    expect(found('file:///p/src/Model/User.php', '<?php\nnamespace App\\Models;\nclass User {}\n', 'App\\Model')).toEqual([{
      text: 'App\\Models', replacement: 'App\\Model',
      message: 'composer.json maps this folder to the namespace App\\Model, so the autoloader looks here for App\\Model\\User, not App\\Models\\User.',
    }]);
    expect(found('file:///p/src/Model/Users.php', '<?php\nnamespace App\\Model;\nfinal class User {}\n', 'App\\Model'))
      .toEqual([{ text: 'User', message: 'The autoloader looks for User in User.php, and this file is Users.php.', replacement: undefined }]);
    expect(found('file:///p/src/User.php', '<?php\nclass User {}\n', 'App')[0]).toMatchObject({ text: 'User', replacement: undefined });
    // Only the file's name carries the name it should have.
    expect(autoloadProblems(openDoc('file:///p/src/Model/Users.php', '<?php\nnamespace App\\Models;\nfinal class User {}\n'), 'App\\Model').map((problem) => problem.fileName))
      .toEqual([undefined, 'User.php']);
  });
  test('holds only a file of one class to the rule', () => {
    expect(found('file:///p/src/Model/User.php', '<?php\nnamespace App\\Model;\nclass User {}\n', 'App\\Model')).toEqual([]);
    expect(found('file:///p/src/Model/User.php', '<?php\nnamespace App\\Other;\nclass User {}\nclass Role {}\n', 'App\\Model')).toEqual([]);
    expect(found('file:///p/src/Model/User.php', '<?php\nnamespace App\\Other;\nclass User {}\nfunction helper() {}\n', 'App\\Model')).toEqual([]);
    expect(found('file:///p/src/Model/helpers.php', '<?php\nnamespace App\\Other;\nfunction helper() {}\n', 'App\\Model')).toEqual([]);
  });
});

describe('duplicate array keys', () => {
  test('a key written twice is reported where its value is lost, as PHP compares keys', () => {
    const found = (code: string): string[] => problems(code).filter((line) => line.startsWith('duplicate-key'));
    expect(found("$a = ['x' => 1, 'y' => 2, 'x' => 3];")).toEqual(["duplicate-key Duplicate array key 'x': the value is overwritten later in the array"]);
    // 1, '1', 0x1 and 1_0 / 10 are the keys PHP makes of them; '01' and '1.0' stay strings.
    expect(found("$a = [1 => 'a', '1' => 'b', 0x1 => 'c']; $b = ['01' => 1, 1 => 2, '1.0' => 3]; $c = [1_0 => 1, 10 => 2]; $d = [-1 => 1, '-1' => 2];")).toHaveLength(4);
    // Not a value: a list assigned to, a key that is not a literal, a string with an escape.
    expect(found("['k' => $x, 'k' => $y] = $z; foreach ($rows as ['k' => $p, 'k' => $q]) {} $e = [K => 1, K => 2, \"a\\n\" => 1, \"a\\n\" => 2];")).toEqual([]);
  });
});

describe('unused imports', () => {
  test('an import is used by a name, a qualified name, a doc type or nothing', () => {
    const doc = openDoc('file:///a.php', `<?php
namespace App;
use Lib\\Used;
use Lib\\Space;
use Lib\\Documented;
use Lib\\Idle;
use Lib\\Renamed as Other;
use function Lib\\helper;
use function Lib\\idle_helper;
use const Lib\\LIMIT;
/** @param Documented[] $list */
function run(array $list) { return [new Used, Space\\Thing::class, helper(), LIMIT]; }
`);
    expect(unusedImports(doc).map((unused) => unused.item.name.name)).toEqual(['Lib\\Idle', 'Lib\\Renamed', 'Lib\\idle_helper']);
  });

  test('a class import is not used by a function of the same name', () => {
    const doc = openDoc('file:///a.php', '<?php\nuse Lib\\thing;\nthing();\n');
    expect(unusedImports(doc)).toHaveLength(1);
  });
});

describe('checks', () => {
  test('a missing name is reported only in a namespace the index knows', () => {
    const lib = 'namespace App\\Model; class User {} function load() {}';
    expect(problems(lib, `namespace App;
use App\\Model\\User;
use App\\Model\\Gone;
use Vendor\\Package\\Client;
new User; new Gone; new Client; new Model\\Missing;
\\App\\Model\\load(); \\App\\Model\\save(); save(); strlen('');
`)).toEqual([
      "undefined-class Undefined class App\\Model\\Gone",
      "undefined-class Undefined class App\\Model\\Missing",
      "undefined-function Undefined function App\\Model\\save()",
    ]);
  });

  test('a missing name is reported only under a vendor and package the project has code for', () => {
    // Before `composer install` a project's dependencies are not indexed: one package of a vendor is no word on another.
    const own = 'namespace Laravel\\Octane; class Server {} namespace App\\Models; class User {} namespace Symfony\\Component\\ExpressionLanguage; class Expression {}';
    expect(problems(own, `namespace App\\Http;
new \\Laravel\\Prompts\\TextPrompt; \\Laravel\\Prompts\\text(); new \\Laravel\\Octane\\Gone; new \\App\\Models\\Gone; new \\App\\Gone; new \\Pdo\\Mysql; \\Pdo\\Sqlite::class;
new \\Symfony\\Component\\HttpFoundation\\Request; \\Symfony\\Component\\String\\u('x'); new \\Symfony\\Component\\ExpressionLanguage\\Gone;
`)).toEqual([
      'undefined-class Undefined class Laravel\\Octane\\Gone',
      'undefined-class Undefined class App\\Models\\Gone',
      'undefined-class Undefined class App\\Gone',
      'undefined-class Undefined class Symfony\\Component\\ExpressionLanguage\\Gone',
    ]);
  });

  test('a missing name is reported wherever composer.json keeps the namespace in the project', () => {
    const index = new Index();
    const doc = openDoc('file:///src/a.php', '<?php\nnamespace App\\Service; class Mailer {} new \\App\\Ledger\\Entry; new \\Acme\\Ledger\\Entry;');
    index.set(doc.info);
    const found = (autoloads?: (fqn: string) => boolean): string[] => check(new Service(index), doc, { undefinedNames: true, autoloads }).map((problem) => problem.message);
    // No file declares anything in App\Ledger yet, which is where a class about to be written goes.
    expect(found()).toEqual([]);
    expect(found((fqn) => fqn.startsWith('App\\'))).toEqual(['Undefined class App\\Ledger\\Entry']);
  });

  test('a class Magento generates is not missing, in a project that has Magento', () => {
    const uses = `namespace Acme\\Shop\\Model;
new ProductFactory; new Product\\Proxy; new Product\\Interceptor; new \\Acme\\Shop\\Api\\Data\\ProductExtensionInterface; new \\Acme\\Shop\\Api\\Data\\ProductExtensionInterfaceFactory;
new \\Acme\\Shop\\Api\\Data\\ProductSearchResults; new GoneFactory; new Product\\Gone; new Factory;`;
    const own = 'namespace Acme\\Shop\\Model; class Product {} namespace Acme\\Shop\\Api\\Data; interface ProductInterface {}';
    const magento = 'namespace Magento\\Framework\\Code\\Generator; abstract class EntityAbstract {}';
    const missing = ['undefined-class Undefined class Acme\\Shop\\Model\\GoneFactory', 'undefined-class Undefined class Acme\\Shop\\Model\\Product\\Gone', 'undefined-class Undefined class Acme\\Shop\\Model\\Factory'];
    expect(problems(own, magento, uses)).toEqual(missing);
    // Without Magento an ending means nothing.
    expect(problems(own, uses)).toHaveLength(9);
  });

  test('a call that may reach PHP\'s function or another file\'s stand-in for it is not held to either', () => {
    // A test declares `App\\Session\\session_regenerate_id($var)` to stand in for PHP's; the code under test calls PHP's.
    const standIn = 'namespace App\\Session; function session_regenerate_id($var) {} function own($a) {}';
    expect(problems(standIn, 'namespace App\\Session; session_regenerate_id(); own(); \\App\\Session\\session_regenerate_id();')).toEqual([
      'too-few-arguments Too few arguments to own(): 0 passed, 1 expected',
      'too-few-arguments Too few arguments to session_regenerate_id(): 0 passed, 1 expected',
    ]);
    // In the file that declares it, the stand-in is the one that runs.
    expect(problems(`${standIn} session_regenerate_id();`)).toEqual(['too-few-arguments Too few arguments to session_regenerate_id(): 0 passed, 1 expected']);
  });

  test('a function named with ::class is no missing class', () => {
    expect(problems('namespace App\\Clock; if (!\\function_exists(now::class)) { function now(): int { return 1; } } function_exists(gone::class);'))
      .toEqual(['undefined-class Undefined class App\\Clock\\gone']);
  });

  test('a superglobal or $_ that is written to is not reported as unused', () => {
    expect(problems('function f() { $_SESSION = []; $_ENV = []; $_ = 1; $left = 1; }')).toEqual(["unused-variable '$left' is assigned and never used"]);
  });

  test('a mixin asks for nothing, and a closure may be bound to another class', () => {
    expect(problems(`
abstract class Connection { abstract public function subscribe($channels); }
/** @mixin Connection */
class Manager { function __call($name, $arguments) {} }
interface Shape { function area(); }
class Square implements Shape {}
class Kernel { function build(int $depth) {} function boot() {
  $this->build();
  $bound = \\Closure::bind(function () { return $this->build(); }, new Other, Other::class);
  $arrow = fn () => self::make();
} static function make(int $n) {} }
class Other { function build() {} }
`)).toEqual([
      'unimplemented Class Square must implement the method area()',
      'too-few-arguments Too few arguments to Kernel::build(): 0 passed, 1 expected',
    ]);
  });

  test('a class_alias declares the alias', () => {
    const lib = "namespace App; class Real { public function go(int $times) {} } class_alias(Real::class, 'App\\\\Alias'); class_alias('App\\\\Real', 'App\\\\Other');";
    expect(problems(lib, 'namespace App; new Alias; new Other; new Neither;')).toEqual(["undefined-class Undefined class App\\Neither"]);
  });

  test('deprecated names are marked where they are used', () => {
    expect(problems(`
/** @deprecated use fresh() */
function stale() {}
class Box { /** @deprecated */ public function old() {} public function run() { $this->old(); } }
stale();
`)).toEqual(["deprecated 'old' is deprecated", "deprecated 'stale' is deprecated"]);
  });

  test('a variable written as ${name} in a string is used', () => {
    expect(problems(`function f() { $a = 1; $b = [1]; $n = 'a'; return "\${a} \${b[0]} \${$n} {$n}"; }`)).toEqual([]);
  });

  test('too few arguments, for calls whose target is written out', () => {
    expect(problems(`
function pair(int $a, int $b, int $c = 0, int ...$rest) {}
class Box {
    public function __construct(public int $size) {}
    public static function of(int $size, string $label) {}
    public function grow(int $by) { $this->grow(); $this->grow(1); }
}
pair(1); pair(1, 2); pair(b: 2, a: 1); pair(a: 1); pair(...$all); pair(1, ...$all);
new Box; new Box(1); Box::of(1); Box::of(1, 'x');
$box->grow(); strlen(); str_repeat('x');
`)).toEqual([
      'too-few-arguments Too few arguments to Box::grow(): 0 passed, 1 expected',
      'too-few-arguments Too few arguments to pair(): 1 passed, 2 expected',
      'too-few-arguments Too few arguments to pair(): 1 passed, 2 expected',
      'too-few-arguments Too few arguments to Box::__construct(): 0 passed, 1 expected',
      'too-few-arguments Too few arguments to Box::of(): 1 passed, 2 expected',
      'too-few-arguments Too few arguments to strlen(): 0 passed, 1 expected',
      'too-few-arguments Too few arguments to str_repeat(): 1 passed, 2 expected',
    ]);
  });

  test('a concrete class must implement what it inherits as abstract', () => {
    expect(problems(`
interface Shape { public function area(): float; public function name(): string; }
abstract class Base implements Shape { abstract protected function sides(): int; public function name(): string { return ''; } }
trait Sized { abstract public function size(): int; }
trait HasSize { public function size(): int { return 0; } }
abstract class Partial extends Base {}
class Square extends Base { public function area(): float { return 1.0; } }
class Done extends Base { use Sized, HasSize; public function area(): float { return 1.0; } protected function sides(): int { return 4; } }
class Inherits extends Done { use Sized; }
class Unknown extends Nowhere implements Shape {}
class Counter implements \\Countable {}
enum Suit: string implements Shape { case Hearts = 'h'; public function area(): float { return 0.0; } }
`)).toEqual([
      "unimplemented Class Square must implement the method sides()",
      "unimplemented Class Counter must implement the method count()",
      "unimplemented Class Suit must implement the method name()",
    ]);
  });

  test('a variable is unused only when dropping its assignments would change nothing', () => {
    expect(problems(`
function run(int $given, Lock $source) {
    $idle = 5;
    $twice = 'a'; $twice = 'b';
    $kept = 1; echo $kept;
    $lock = new Lock();
    $alias = $source;
    $items = [new Lock()];
    $given = 2;
    global $shared; $shared = 1;
    static $count; $count = 1;
    $taken = 1; $fn = function () use ($taken) { $inner = 1; }; $fn();
    $ref = &$idle2; $ref = 1;
}
function byName() { $a = 1; return compact('a'); }
function interpolated() { $a = 1; return "\${a}"; }
$top = 1;
`)).toEqual([
      "unused-variable '$idle' is assigned and never used",
      "unused-variable '$twice' is assigned and never used",
      "unused-variable '$inner' is assigned and never used",
    ]);
  });

  test('an argument of the wrong type, when the argument is a literal', () => {
    const strict = 'declare(strict_types=1);';
    const defs = 'function f(int $a) {} function g(string $a) {} function h(array $a) {} function k(?int $a) {} function p(float $a) {} function o(\\Countable $a) {}';
    expect(problems(`${defs} f([1]); h('x'); f(null); o(5); f('5'); g(5); f(true); k(null); p(5); f($x); strlen(null); strlen([1]);`)).toEqual([
      'argument-type f(): Argument #1 ($a) must be of type int, array given',
      'argument-type h(): Argument #1 ($a) must be of type array, string given',
      'argument-type f(): Argument #1 ($a) must be of type int, null given',
      'argument-type o(): Argument #1 ($a) must be of type Countable, int given',
      'argument-type strlen(): Argument #1 ($string) must be of type string, array given',
    ]);
    expect(problems(`${strict} ${defs} f('5'); g(5); f(1.5); f(true); p(5); k(null); strlen(5);`)).toEqual([
      'argument-type f(): Argument #1 ($a) must be of type int, string given',
      'argument-type g(): Argument #1 ($a) must be of type string, int given',
      'argument-type f(): Argument #1 ($a) must be of type int, float given',
      'argument-type f(): Argument #1 ($a) must be of type int, true given',
      'argument-type strlen(): Argument #1 ($string) must be of type string, int given',
    ]);
  });

  test('a literal returned that the declared return type refuses', () => {
    expect(problems(`
function a(): int { return 'x'; } function b(): ?int { return null; } function c(): array { if (1) { return 5; } return []; }
function d(): int { $f = function () { return 'x'; }; return 1; } function e(): int { yield 1; return 'x'; }
function g(): string { return 5; } function h(): bool { return TRUE; } function k() { return 'x'; } function m(): float { return 5; }
class K { function n(): array { return null; } }
`)).toEqual([
      'return-type c(): Return value must be of type array, int returned',
      'return-type K::n(): Return value must be of type array, null returned',
    ]);
    expect(problems(`declare(strict_types=1); function g(): string { return 5; } function h(): int { return false; } function m(): float { return 5; }`)).toEqual([
      'return-type g(): Return value must be of type string, int returned',
      'return-type h(): Return value must be of type int, false returned',
    ]);
  });

  test('a class that cannot be instantiated, and a method no class in a known hierarchy has', () => {
    expect(problems(`
abstract class Abs {} interface Iface {} trait Tr {} enum En { case A; }
final class Fin { function known() {} function viaThis() { $this->gone(); $this->known(); } }
class Open { function viaThis() { $this->later(); } }
class Magic { function __call($n, $a) {} static function __callStatic($n, $a) {} }
class Base { function inBase() {} } class Child extends Base {} class Lost extends Nowhere {}
new Abs; new Iface; new Tr; new En; new Fin;
Fin::gone(); (new Fin)->gone(); (new Fin)->known(); Child::gone(); Child::inBase(); (new Child)->inBase();
(new Magic)->anything(); Magic::anything(); Lost::gone(); $x->gone(); (Fin::KNOWN)();
`)).toEqual([
      'undefined-method Call to undefined method Fin::gone()',
      'not-instantiable Cannot instantiate abstract class Abs',
      'not-instantiable Cannot instantiate interface Iface',
      'not-instantiable Cannot instantiate trait Tr',
      'not-instantiable Cannot instantiate enum En',
      'undefined-method Call to undefined method Fin::gone()',
      'undefined-method Call to undefined method Fin::gone()',
      'undefined-method Call to undefined method Child::gone()',
      'undefined-constant Undefined constant Fin::KNOWN',
    ]);
  });

  test('a class above declared twice is every one of its declarations, and nothing is surely missing', () => {
    // A tool in vendor ships its own empty `TestCase`, and the index meets it before the real one.
    const cutDown = 'namespace PHPUnit\\Framework; abstract class TestCase {}';
    const real = 'namespace PHPUnit\\Framework; abstract class Assert { final public static function assertSame(mixed $a, mixed $b): void {} const LIMIT = 1; public static int $count = 0; }\n'
      + 'abstract class TestCase extends Assert { protected function setUp(): void {} }';
    const base = 'namespace Tests; abstract class BaseTestCase extends \\PHPUnit\\Framework\\TestCase {}';
    const test = 'namespace Tests; final class ThingTest extends BaseTestCase { function testIt(): void {\n'
      + 'self::assertSame(1, 1); static::assertSame(1, 1); $this->assertSame(1, 1); $this->setUp(); self::gone(); self::LIMIT; self::NOPE; self::$count; self::$nope; } }';
    expect(problems(cutDown, real, base, test)).toEqual([]);
    // Declared once, the chain is known, and what is missing is said.
    expect(problems(real, base, test)).toEqual([
      'undefined-method Call to undefined method Tests\\ThingTest::gone()',
      'undefined-constant Undefined constant Tests\\ThingTest::NOPE',
      'undefined-property Access to undeclared static property Tests\\ThingTest::$nope',
    ]);
  });

  test('a class constant no class in a known hierarchy has', () => {
    expect(problems(`
interface Shape { const SIDES = 0; } class Base implements Shape { const BASE = 1; } final class Square extends Base { const four = 4; }
enum Suit { case Hearts; const Wild = self::Hearts; } trait Tr { const T = 1; } class UsesTr { use Tr; } class Lost extends Nowhere {}
class MyPdo extends PDO {}
Square::four; Square::BASE; Square::SIDES; Square::class; Suit::Hearts; Suit::Wild; UsesTr::T; Square::$prop; Square::{'x'}; Square::m();
Square::FOUR; Suit::Spades; Lost::ANY; PDO::MYSQL_ATTR_INIT_COMMAND; MyPdo::PGSQL_ATTR_DISABLE_PREPARES; $x::ANY; static::ANY;
class Inside extends Base { function f() { return [self::NONE, parent::NONE, static::NONE, fn() => self::NONE, function () { return self::NONE; }]; } }
`)).toEqual([
      'undefined-property Access to undeclared static property Square::$prop',
      'undefined-method Call to undefined method Square::m()',
      'undefined-constant Undefined constant Square::FOUR',
      'undefined-constant Undefined constant Suit::Spades',
      'undefined-constant Undefined constant Inside::NONE',
      'undefined-constant Undefined constant Base::NONE',
    ]);
  });

  test('a variable a function reads and gives a value nowhere', () => {
    expect(problems(`
function reads($param) { echo $param, $missing, $missing, $later; $later = 1; return $_GET; }
function fills() { preg_match('/a/', 'a', $m); foreach ([1] as $k => [$v]) {} try {} catch (Exception $e) {} global $g; static $s;
  $arr[] = 1; $obj->x = 1; $n++; $r = &$ref; list($l) = [1]; [$q] = [1]; return [$m, $k, $v, $e, $g, $s, $arr, $obj, $n, $ref, $l, $q]; }
function quiet() { return [isset($a), empty($b), $c ?? 1, @$d, $e ??= 1]; }
function &byRef() { return $made; }
function byName() { extract([]); return $any; }
function dynamic() { $name = 'x'; return $$name . $x; }
function scopes($p) { $f = function () use ($p, &$made) { return $inner; }; $g = fn() => $p . $outer; return C::$prop . $f . $g; }
class Hook { public string $v { set { $this->v = $value; } } }
echo $global;
`)).toEqual([
      'undefined-variable Undefined variable $missing',
      'undefined-variable Undefined variable $inner',
    ]);
  });

  test('a call to a method its scope cannot reach', () => {
    expect(problems(`
class Box { private static function hide() {} protected static function guard() {} public static function open() {} public function mine() { self::hide(); } }
class Kid extends Box { function f() { Box::hide(); Box::guard(); } }
class Twin extends Box { private static function hide() {} function f() { Box::hide(); } }
class Magic { private static function hide() {} static function __callStatic($n, $a) {} }
trait Tr { private static function t() {} } class UsesTr { use Tr; }
Box::hide(); Box::guard(); Box::open(); Magic::hide(); UsesTr::t();
if (is_callable([Box::class, 'hide'])) { Box::hide(); } method_exists(Box::class, 'guard') && Box::guard();
$f = function () { Box::hide(); }; $g = fn() => Box::guard();
function outside() { Box::hide(); }
`)).toEqual([
      'visibility Call to private method Box::hide() from scope Kid',
      'visibility Call to private method Box::hide() from global scope',
      'visibility Call to protected method Box::guard() from global scope',
      'visibility Call to private method Box::hide() from global scope',
    ]);
  });

  test('a static property no class in a known hierarchy declares', () => {
    expect(problems(`
class Base { public static $shared = 1; public $plain = 2; } class Child extends Base { protected static int $own = 0; }
class MyDate extends DateTime {} class Lost extends Nowhere {}
Child::$shared; Child::$own = 1; Base::$shared++; Child::$gone; Child::$plain; Base::$nope = 2;
isset(Child::$gone); empty(Child::$gone); Child::$gone ?? 1; Child::$gone2 ??= 1; Child::$method(); MyDate::$any; Lost::$any; $x::$any;
class Hooked extends Base { public $plain { get => parent::$plain::get(); } }
`)).toEqual([
      'undefined-property Access to undeclared static property Child::$gone',
      'undefined-property Access to undeclared static property Child::$plain',
      'undefined-property Access to undeclared static property Base::$nope',
    ]);
  });

  test('non-exhaustive match on a known enum reports missing cases', () => {
    expect(problems(`
enum Status {
    case Open; case Pending; case Closed;
    public function selfMatch(): int {
        return match ($this) { self::Open => 1, self::Pending => 2, self::Closed => 3 };
    }
}
function label(Status $s): string {
    return match ($s) {
        Status::Open => 'open',
    };
}
function ok(Status $s): string {
    return match ($s) {
        Status::Open => 'open',
        default => 'other',
    };
}
function all(Status $s): string {
    return match ($s) {
        Status::Open => 'a',
        Status::Pending, Status::Closed => 'b',
    };
}
`)).toEqual([
      'match-enum Non-exhaustive match on Status: missing Pending, Closed',
    ]);
  });

  test('.phpstorm.meta.php override() placeholder calls are not flagged as too-few-arguments', () => {
    const index = new Index();
    const target = openDoc('file:///Container.php', '<?php class Container { public function get(string $id, bool $strict): mixed { return null; } }');
    const meta = openDoc('file:///.phpstorm.meta.php', "<?php namespace PHPSTORM_META; override(\\Container::get(0), map(['' => '@']));");
    index.set(target.info);
    index.set(meta.info);
    expect(check(new Service(index), meta, { undefinedNames: false })).toEqual([]);
  });

  test('attaches related declaration/candidate info and phpVersionSource for actionable diagnostics', () => {
    const index = new Index();
    const decl = openDoc('file:///app/src/Model/User.php', '<?php namespace App\\Model; class User { public function save(int $id, string $name): void {} }');
    const use = openDoc('file:///app/src/Run.php', `<?php
namespace App\\Service;
function go(\\App\\Model\\User $u): void {
    $x = new User();
    \\App\\Model\\User::save(1);
}
readonly class Box {}
`);
    index.set(decl.info);
    index.set(use.info);
    const found = check(new Service(index), use, {
      undefinedNames: true,
      autoloads: (fqn) => fqn.startsWith('App\\'),
      phpVersion: '8.1',
      phpVersionSource: 'composer.json',
    });

    const undef = found.find((p) => p.code === 'undefined-class');
    expect(undef?.related?.[0]?.message).toBe('Did you mean \\App\\Model\\User?');

    const tooFew = found.find((p) => p.code === 'too-few-arguments');
    expect(tooFew?.related?.[0]?.message).toContain('Declared here: App\\Model\\User::save(int $id, string $name): void');

    const ver = found.find((p) => p.code === 'php-version');
    expect(ver?.message).toContain('(composer.json)');
  });
});
