import { describe, expect, test } from 'vitest';
import { actions, docTemplate, importMissingClasses, organizeImports, type Action } from './actions';

/** The text without its caret marker, the first `|`; a `||` later in the code stays. */
const unmark = (text: string): string => {
  const at = text.indexOf('|');
  return at < 0 ? text : text.slice(0, at) + text.slice(at + 1);
};

test('writes the doc comment for the declaration below the caret', () => {
  const at = (src: string) => {
    const doc = openDoc('file:///t.php', unmark(src));
    return docTemplate(doc, src.indexOf('|'));
  };
  expect(at('<?php\nclass A {\n    /**/|\n    #[Pure]\n    public static function f(int $a, &$out, string ...$rest): ?string {\n'
    + '        if ($a) { throw new \\InvalidArgumentException(); }\n        try { throw new Caught(); } catch (Caught) {}\n'
    + '        $g = function () { throw new Inner(); };\n        throw new \\InvalidArgumentException();\n    }\n}\n')).toEqual({
    kind: 'function', params: [{ type: 'int', name: '$a' }, { type: undefined, name: '&$out' }, { type: 'string', name: '...$rest' }],
    returns: '?string', throws: ['\\InvalidArgumentException'],
  });
  expect(at('<?php\n/**/|\nfunction g(): void {}\n')).toEqual({ kind: 'function', params: [], returns: undefined, throws: [] });
  expect(at('<?php\n/**/|\nfinal class B {}\n')?.kind).toBe('class');
  expect(at('<?php\nclass C {\n    /**/|\n    private int $x = 1;\n    const Y = 2;\n}\n')?.kind).toBe('property');
  // Code between the comment and the declaration, or none below it, gets no template.
  expect(at('<?php\n/**/|\n$x = 1;\nfunction h() {}\n')).toBeUndefined();
  expect(at('<?php\n$f = /**/| function () {};\n')).toBeUndefined();
});
import { Index } from './index';
import { openDoc, Service, type Doc } from './service';

/** The fixes offered at the `|` in the last source, with the other sources indexed, and a way to apply one. */
async function fixesAt(...sources: string[]): Promise<{ titles: string[]; apply: (title: string) => string }> {
  const index = new Index();
  const marked = sources[sources.length - 1];
  const offset = marked.indexOf('|');
  const docs = [...sources.slice(0, -1), unmark(marked)].map((src, n) => openDoc(`file:///src/${n}.php`, src));
  docs.forEach((doc) => index.set(doc.info));
  const doc = docs[docs.length - 1];
  const byUri = new Map<string, Doc>(docs.map((other) => [other.uri, other]));
  const found = await actions(new Service(index), doc, { start: offset, end: offset }, async (uri) => byUri.get(uri));
  const apply = (title: string): string => {
    const action = found.find((candidate) => candidate.title === title) as Action;
    return [...action.edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), doc.src);
  };
  return { titles: found.map((action) => action.title), apply };
}

describe('organize imports', () => {
  test('sorts each run of imports, classes first, and drops those nothing uses', async () => {
    const src = '<?php\nnamespace App;\n\nuse function Lib\\b;\nuse Lib\\Zed;\nuse Lib\\Idle;\nuse Lib\\Alpha, Lib\\Gone;\n\nuse const Lib\\C;\n|new Zed; new Alpha; b(); echo C;\n';
    const fixes = await fixesAt(src);
    expect(fixes.apply('Organize imports')).toBe('<?php\nnamespace App;\n\nuse Lib\\Alpha, Lib\\Gone;\nuse Lib\\Zed;\nuse function Lib\\b;\n\nuse const Lib\\C;\nnew Zed; new Alpha; b(); echo C;\n');
  });

  test('a run nothing uses goes with its lines, and sorted imports are left alone', async () => {
    expect((await fixesAt('<?php\nuse A\\One;\nuse A\\Two;\n|echo 1;\n')).apply('Organize imports')).toBe('<?php\necho 1;\n');
    expect((await fixesAt('<?php\nuse A\\One;\nuse A\\Two;\n|new One; new Two;\n')).titles).not.toContain('Organize imports');
  });
});

describe('import all', () => {
  test('imports every class name that one indexed class answers to, and leaves the rest', async () => {
    const fixes = await fixesAt(
      '<?php\nnamespace App\\Model;\nclass User {}\nclass Role {}\nclass Twin {}\n',
      '<?php\nnamespace Lib;\nclass Twin {}\n',
      '<?php\nnamespace App\\Http;\n\nuse App\\Kept;\n\nnew |User(); new Role(); new Twin(); new Ghost(); new User();\n',
    );
    expect(fixes.titles).toContain('Import 2 missing classes');
    expect(fixes.apply('Import 2 missing classes')).toBe('<?php\nnamespace App\\Http;\n\nuse App\\Kept;\nuse App\\Model\\Role;\nuse App\\Model\\User;\n\nnew User(); new Role(); new Twin(); new Ghost(); new User();\n');
    expect((await fixesAt('<?php\nnamespace A;\nclass User {}\n', '<?php\nnamespace B;\nnew |User();\n')).titles.some((title) => title.startsWith('Import 1'))).toBe(false);
  });
});

describe('unused import fixes', () => {
  test('one import, and all of them', async () => {
    const fixes = await fixesAt('<?php\nuse A\\Used;\nuse A\\|Idle;\nuse A\\Other;\n\nnew Used;\n');
    expect(fixes.titles).toEqual(["Remove unused import 'A\\Idle'", 'Remove all unused imports', 'Organize imports']);
    expect(fixes.apply("Remove unused import 'A\\Idle'")).toBe('<?php\nuse A\\Used;\nuse A\\Other;\n\nnew Used;\n');
    expect(fixes.apply('Remove all unused imports')).toBe('<?php\nuse A\\Used;\n\nnew Used;\n');
  });

  test('items of a list and of a group', async () => {
    const list = await fixesAt('<?php\nuse A\\One, A\\Two, A\\Three, A\\Four;\n|new Two;\n');
    expect(list.apply('Remove all unused imports')).toBe('<?php\nuse A\\Two;\nnew Two;\n');
    const group = await fixesAt('<?php\nuse A\\{One, function two, const THREE, Four};\n|new One; echo THREE;\n');
    expect(group.apply('Remove all unused imports')).toBe('<?php\nuse A\\{One, const THREE};\nnew One; echo THREE;\n');
    const first = await fixesAt('<?php\nuse A\\{const ONE, Two};\n|new Two;\n');
    expect(first.apply('Remove all unused imports')).toBe('<?php\nuse A\\{Two};\nnew Two;\n');
  });

  test('nothing is offered when every import is used', async () => {
    expect((await fixesAt('<?php\nuse A\\Used;\n|new Used;\n')).titles).toEqual([]);
  });
});

describe('did you mean', () => {
  test('a name a letter or two from a class or function offers it, imported when it has to be', async () => {
    const lib = '<?php\nnamespace App\\Model; class Customer {} class Costumer {}';
    const near = await fixesAt(lib, '<?php\nnamespace App\\Model; class Order {}', '<?php\nnamespace App\\Model;\n\nnew Ordr|();\n');
    expect(near.titles).toEqual(["Change to 'Order'", 'Create class App\\Model\\Ordr']);
    expect(near.apply("Change to 'Order'")).toBe('<?php\nnamespace App\\Model;\n\nnew Order();\n');
    const far = await fixesAt(lib, '<?php\nnamespace App;\n\nnew Custmer|();\n');
    // Nearest first: Customer is one letter away, Costumer two.
    expect(far.titles).toEqual(["Change to 'Customer' (App\\Model\\Customer)", "Change to 'Costumer' (App\\Model\\Costumer)", 'Create class App\\Custmer']);
    expect(far.apply("Change to 'Customer' (App\\Model\\Customer)")).toBe('<?php\nnamespace App;\n\nuse App\\Model\\Customer;\n\nnew Customer();\n');
    // A function in another namespace is out of reach of the short name; a global one is not.
    const fn = await fixesAt('<?php\nnamespace Lib; function strlen2() {}', '<?php\nfunction str_len() {}', '<?php\nnamespace App;\n\nstrlen|2x();\n');
    expect(fn.titles).toEqual(["Create function 'strlen2x()'"]);
    const global = await fixesAt('<?php\nfunction format_name() {}', '<?php\nnamespace App;\n\nformat_nme|();\n');
    expect(global.titles).toEqual(["Change to 'format_name'", "Create function 'format_nme()'"]);
  });

  test('a method called as a function from its own class gets the $this-> or self:: it lacks', async () => {
    const base = '<?php\nclass Base { protected function helper() {} public static function make() {} }\n';
    const own = await fixesAt(base, '<?php\nclass Cart extends Base {\n  function total() { return hel|per(); }\n}\n');
    expect(own.titles).toEqual(["Change to '$this->helper()'", "Create function 'helper()'"]);
    expect(own.apply("Change to '$this->helper()'")).toBe('<?php\nclass Cart extends Base {\n  function total() { return $this->helper(); }\n}\n');
    expect((await fixesAt(base, '<?php\nclass Cart extends Base {\n  static function build() { return ma|ke(); }\n}\n')).titles).toEqual(["Change to 'self::make()'", "Create function 'make()'"]);
    // A static method has no $this; a closure may be bound to another object; a function of that name wins; outside a class there is no method.
    expect((await fixesAt(base, '<?php\nclass Cart extends Base {\n  static function build() { return hel|per(); }\n}\n')).titles).toEqual(["Create function 'helper()'"]);
    expect((await fixesAt(base, '<?php\nclass Cart extends Base {\n  function total() { return fn() => hel|per(); }\n}\n')).titles).toEqual(["Create function 'helper()'"]);
    expect((await fixesAt(base, '<?php\nfunction helper() {}\nclass Cart extends Base {\n  function total() { return hel|per(); }\n}\n')).titles).not.toContain("Change to '$this->helper()'");
    expect((await fixesAt(base, '<?php\nhel|per();\n')).titles).toEqual(["Create function 'helper()'"]);
  });

  test('a method or function called but declared nowhere can be created, its parameters named by the call', async () => {
    const user = '<?php\nnamespace App;\nclass User {}\n';
    const method = await fixesAt(user, '<?php\nnamespace App;\nclass Cart {\n    public function total(User $user, int $n) {\n        return $this->sum|Up($user, $n * 2, $user, ...$more);\n    }\n}\n');
    expect(method.titles).toContain("Create method 'sumUp()'");
    expect(method.apply("Create method 'sumUp()'")).toBe('<?php\nnamespace App;\nclass Cart {\n    public function total(User $user, int $n) {\n        return $this->sumUp($user, $n * 2, $user, ...$more);\n    }\n\n'
      + "    private function sumUp(User $user, $arg2, User $user2, ...$more)\n    {\n        throw new \\LogicException('Not implemented.');\n    }\n}\n");
    const statics = await fixesAt('<?php\nclass Cart {\n    function a() { self::mak|e(name: "x"); }\n}\n');
    expect(statics.apply("Create method 'make()'")).toContain('    private static function make(string $name)\n');
    // A method the class has, or inherits, is not created again; nor one called on another object.
    expect((await fixesAt('<?php\nclass Base { function m() {} }', '<?php\nclass Cart extends Base {\n    function a() { $this->|m(); }\n}\n')).titles).not.toContain("Create method 'm()'");
    expect((await fixesAt('<?php\nclass Cart {\n    function a($o) { $o->|m(); }\n}\n')).titles).not.toContain("Create method 'm()'");

    const fn = await fixesAt('<?php\nnamespace App;\n\n$total = add|Up(1, 2.5);\n');
    expect(fn.apply("Create function 'addUp()'")).toBe("<?php\nnamespace App;\n\n$total = addUp(1, 2.5);\n\nfunction addUp(int $arg1, float $arg2)\n{\n    throw new \\LogicException('Not implemented.');\n}\n");
    // Where the file ends in HTML, or holds braced namespaces, there is no plain place for it.
    expect((await fixesAt('<?php\nadd|Up(); ?>\n<p>x</p>\n')).titles).not.toContain("Create function 'addUp()'");
    expect((await fixesAt('<?php\nnamespace App { add|Up(); }\n')).titles).not.toContain("Create function 'addUp()'");
  });

  test('nothing is guessed for a short name or one far from any', async () => {
    expect((await fixesAt('<?php\nclass Ab {}', '<?php\nnew A|c;\n')).titles).toEqual(['Create class Ac']);
    expect((await fixesAt('<?php\nclass Order {}', '<?php\nnew Invo|ice;\n')).titles).toEqual(['Create class Invoice']);
  });

  test('a class no file declares can be created: an interface after implements, a trait where one is used', async () => {
    const declared = async (src: string) => {
      const index = new Index();
      const doc = openDoc('file:///src/0.php', unmark(src));
      index.set(doc.info);
      const at = src.indexOf('|');
      return (await actions(new Service(index), doc, { start: at, end: at }, async () => undefined)).find((action) => action.declares)?.declares;
    };
    expect(await declared('<?php\nnamespace App\\Http;\n\nuse App\\Model\\Invoice;\n\nnew Invo|ice;\n')).toEqual({ fqn: 'App\\Model\\Invoice', kind: 'class' });
    expect(await declared('<?php\nnamespace App;\n\nnew Billing\\Invo|ice;\n')).toEqual({ fqn: 'App\\Billing\\Invoice', kind: 'class' });
    expect(await declared('<?php\nnamespace App;\n\nclass A implements Pay|able {}\n')).toEqual({ fqn: 'App\\Payable', kind: 'interface' });
    expect(await declared('<?php\nnamespace App;\n\ninterface A extends Pay|able {}\n')).toEqual({ fqn: 'App\\Payable', kind: 'interface' });
    expect(await declared('<?php\nnamespace App;\n\nclass A extends Ba|se {}\n')).toEqual({ fqn: 'App\\Base', kind: 'class' });
    expect(await declared('<?php\nnamespace App;\n\nclass A { use Tim|ed; }\n')).toEqual({ fqn: 'App\\Timed', kind: 'trait' });
    // A class that is declared, a keyword that stands for one, and a name an import would bring in are not created.
    expect(await declared('<?php\nnamespace App;\n\nclass A { function f() { return new se|lf; } }\n')).toBeUndefined();
    expect(await declared('<?php\nnamespace App;\n\nclass A {}\nnew |A;\n')).toBeUndefined();
    expect((await fixesAt('<?php\nnamespace Lib; class Client {}', '<?php\nnamespace App;\n\nnew Cli|ent;\n')).titles).toEqual(['Import Lib\\Client']);
  });
});

describe('import fix', () => {
  test('a class that is declared elsewhere under that short name', async () => {
    const fixes = await fixesAt('<?php\nnamespace Lib\\Http; class Client {}', '<?php\nnamespace Lib\\Mail; class Client {}', '<?php\nnamespace App;\n\nuse Lib\\Thing;\n\nnew Cli|ent; new Thing;\n');
    expect(fixes.titles).toEqual(['Import Lib\\Http\\Client', 'Import Lib\\Mail\\Client']);
    expect(fixes.apply('Import Lib\\Mail\\Client')).toBe('<?php\nnamespace App;\n\nuse Lib\\Thing;\nuse Lib\\Mail\\Client;\n\nnew Client; new Thing;\n');
  });

  test('not for a name that resolves', async () => {
    const fixes = await fixesAt('<?php\nnamespace Lib; class Client {}', '<?php\nnamespace Lib;\nnew Cli|ent;\n');
    expect(fixes.titles).toEqual(['Fully qualify Client']);
    expect(fixes.apply('Fully qualify Client')).toBe('<?php\nnamespace Lib;\nnew \\Lib\\Client;\n');
  });
});

/** The source with the action applied, the selection running from the first `|` to the second, or the caret at the one. */
async function refactored(title: string, ...sources: string[]): Promise<string | undefined> {
  const marked = sources[sources.length - 1];
  const from = marked.indexOf('|');
  const to = marked.indexOf('|', from + 1);
  const src = marked.replace(/\|/g, '');
  const index = new Index();
  const docs = [...sources.slice(0, -1), src].map((text, n) => openDoc(`file:///src/${n}.php`, text));
  docs.forEach((doc) => index.set(doc.info));
  const doc = docs[docs.length - 1];
  const found = await actions(new Service(index), doc, { start: from, end: to < 0 ? from : to - 1 }, async (uri) => docs.find((other) => other.uri === uri));
  const action = found.find((candidate) => candidate.title === title);
  return action && [...action.edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), src);
}

describe('refactorings', () => {
  test('promotes a constructor parameter that is only copied to its property', async () => {
    const src = '<?php\nclass A\n{\n    private readonly int $id;\n    protected $name;\n\n    public function __construct(int $|id, string $name)\n    {\n        $this->id = $id;\n        $this->name = $name;\n        echo 1;\n    }\n}\n';
    expect(await refactored('Promote $id to a constructor property', src.replace('    protected $name;\n', ''))).toBe(
      '<?php\nclass A\n{\n\n    public function __construct(private readonly int $id, string $name)\n    {\n        $this->name = $name;\n        echo 1;\n    }\n}\n');
    // `$name` is declared between `$id` and the constructor: promoted, `$id` would come after it in `var_dump`.
    expect(await refactored('Promote $id to a constructor property', src)).toBeUndefined();
    expect(await refactored('Promote $b to a constructor property',
      '<?php class A { public $a; public $b; function __construct(public $c, $|b) { $this->b = $b; } }')).toBeUndefined();
    // An untyped property would gain the parameter's type.
    expect(await refactored('Promote $name to a constructor property', src.replace('$|id, string $name', '$id, string $|name'))).toBeUndefined();
    expect(await refactored('Promote $name to a constructor property', src.replace('$|id, string $name', '$id, $|name'))).toBe(
      '<?php\nclass A\n{\n    private readonly int $id;\n\n    public function __construct(int $id, protected $name)\n    {\n        $this->id = $id;\n        echo 1;\n    }\n}\n');
    // Changed before it is stored, or stored after other work: not the same as promoted.
    expect(await refactored('Promote $id to a constructor property', '<?php class A { private $id; function __construct($|id) { $id++; $this->id = $id; } }')).toBeUndefined();
    expect(await refactored('Promote $id to a constructor property', '<?php class A { private $id = 1; function __construct($|id) { $this->id = $id; } }')).toBeUndefined();
    expect(await refactored('Promote $id to a constructor property', '<?php class A { private int $id; function __construct(string $|id) { $this->id = $id; } }')).toBeUndefined();
  });

  test('overrides a method of a parent class, calling the parent\'s', async () => {
    const parent = '<?php\nnamespace Lib;\nclass Base\n{\n    public function save(array $rows, string ...$tags): bool {}\n    protected function reset(): void {}\n    final public function id(): int {}\n    private function hidden() {}\n}\n';
    const src = '<?php\nnamespace App;\nuse Lib\\Base;\nclass |Child extends Base\n{\n    public function other() {}\n}\n';
    expect(await refactored('Override save()', parent, src)).toBe(
      '<?php\nnamespace App;\nuse Lib\\Base;\nclass Child extends Base\n{\n    public function other() {}\n\n    public function save(array $rows, string ...$tags): bool\n    {\n        return parent::save($rows, ...$tags);\n    }\n}\n');
    expect(await refactored('Override reset()', parent, src)).toContain('protected function reset(): void\n    {\n        parent::reset();\n    }');
    expect(await refactored('Override id()', parent, src)).toBeUndefined();
    expect(await refactored('Override hidden()', parent, src)).toBeUndefined();
  });

  test('inlines a temporary variable where that means the same, from its assignment or a use', async () => {
    const title = 'Inline variable $total';
    // A value that cannot fail goes to every read, in parentheses where an operator needs them.
    expect(await refactored(title, '<?php\nfunction f(int $a): int {\n    |$total = 60 * 60;\n    echo $total;\n    return $total * $a;\n}\n')).toBe(
      '<?php\nfunction f(int $a): int {\n    echo 60 * 60;\n    return (60 * 60) * $a;\n}\n');
    expect(await refactored(title, '<?php\nfunction f(int $a): int {\n    $total = $a;\n    return |$total;\n}\n')).toBe('<?php\nfunction f(int $a): int {\n    return $a;\n}\n');
    // Anything else, of a scalar type, goes to one read, the first thing the next statement evaluates.
    expect(await refactored(title, '<?php\nfunction f(int $a, int $b): int {\n    |$total = $a + $b;\n    return $total * 2;\n}\n')).toBe(
      '<?php\nfunction f(int $a, int $b): int {\n    return ($a + $b) * 2;\n}\n');
    expect(await refactored(title, '<?php\nfunction f(int $a, int $b): int {\n    |$total = $a + $b;\n    echo $total;\n    return $total;\n}\n')).toBeUndefined();
    // A division may fail, and must fail before the echo.
    expect(await refactored(title, '<?php\nfunction f(int $a, int $b): int {\n    |$total = $a / $b;\n    echo "x";\n    return $total;\n}\n')).toBeUndefined();
    const g = '\nfunction g(): int { return 1; }\nfunction h(int $v) {}\nfunction k() {}\n';
    expect(await refactored(title, `<?php\nfunction f() {\n    |$total = g();\n    return h($total);\n}${g}`)).toBe(`<?php\nfunction f() {\n    return h(g());\n}${g}`);
    expect(await refactored(title, `<?php\nfunction f() {\n    |$total = g();\n    k();\n    return $total;\n}${g}`)).toBeUndefined();
    expect(await refactored(title, `<?php\nfunction f() {\n    |$total = g();\n    return k() + $total;\n}${g}`)).toBeUndefined();
    expect(await refactored(title, `<?php\nfunction f() {\n    |$total = g();\n    echo $total, $total;\n}${g}`)).toBeUndefined();
    // Moved under an `@`, its warnings would be silenced.
    expect(await refactored(title, `<?php\nfunction f() {\n    |$total = g();\n    return @h($total);\n}${g}`)).toBeUndefined();
    // An object, or a value of no known type, may hold one whose destructor would run sooner.
    expect(await refactored(title, '<?php\nclass A {}\nfunction f() {\n    |$total = new A();\n    return $total;\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = unknown();\n    return $total;\n}\n')).toBeUndefined();
    // A function that returns by reference needs a variable where the value would go.
    expect(await refactored(title, '<?php\nfunction &f() {\n    |$total = 42;\n    return $total;\n}\n')).toBeUndefined();
    // A variable naming a property goes in braces; one naming a class to make stays.
    expect(await refactored(title, `<?php\nfunction f(object $o) {\n    |$total = g();\n    return $o->$total;\n}${g}`)).toBe(`<?php\nfunction f(object $o) {\n    return $o->{g()};\n}${g}`);
    expect(await refactored(title, "<?php\nfunction f() {\n    |$total = 'A';\n    return new $total();\n}\n")).toBeUndefined();
    // Nor one before `::` or called: PHP reads `null::class` and `'A::m'()` otherwise than through a variable.
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = null;\n    return $total::class;\n}\n')).toBeUndefined();
    expect(await refactored(title, "<?php\nfunction f() {\n    |$total = 'A::m';\n    return $total();\n}\n")).toBeUndefined();
    // A variable the value reads changes before the read.
    expect(await refactored(title, '<?php\nfunction f(int $a) {\n    |$total = [$a];\n    $a = 5;\n    return $total;\n}\n')).toBeUndefined();
    // Written again, or into, or passed where it may be taken by reference.
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = 1;\n    $total++;\n    return $total;\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = [];\n    $total[] = 1;\n    return $total;\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction f($list) {\n    |$total = 0;\n    [$total] = $list;\n    return $total;\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction fill(array &$list) {}\nfunction f() {\n    |$total = [];\n    fill($total);\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction show(array $list) {}\nfunction f() {\n    |$total = [1];\n    show($total);\n}\n')).toBe(
      '<?php\nfunction show(array $list) {}\nfunction f() {\n    show([1]);\n}\n');
    // Read inside a string, a closure, or by name; assigned inside a branch; outside any function.
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = 1;\n    return "$total";\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = 1;\n    return fn() => $total;\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction f() {\n    |$total = 1;\n    return compact(\'total\');\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\nfunction f($c) {\n    if ($c) {\n        |$total = 1;\n    }\n    return $total;\n}\n')).toBeUndefined();
    expect(await refactored(title, '<?php\n|$total = 1;\necho $total;\n')).toBeUndefined();
  });

  test('introduces a variable for a selected expression where it is worked out once', async () => {
    expect(await refactored('Introduce variable $name', '<?php\nfunction f($user) {\n    echo |$user->getName()| . "!";\n}\n')).toBe(
      '<?php\nfunction f($user) {\n    $name = $user->getName();\n    echo $name . "!";\n}\n');
    expect(await refactored('Introduce variable $value2', '<?php\n$value = 1;\nif (|$value + 2| > 3) {}\n')).toBe('<?php\n$value = 1;\n$value2 = $value + 2;\nif ($value2 > 3) {}\n');
    // Worked out only sometimes, or many times: moving it would change what runs.
    expect(await refactored('Introduce variable $value', '<?php\n$a = $b && |f()|;\n')).toBeUndefined();
    expect(await refactored('Introduce variable $value', '<?php\nwhile (|f()|) {}\n')).toBeUndefined();
    expect(await refactored('Introduce variable $value', '<?php\nif ($a) {} elseif (|f()|) {}\n')).toBeUndefined();
    expect(await refactored('Introduce variable $value', '<?php\n$f = fn() => |g()|;\n')).toBeUndefined();
    // Taken out of an `@`, its warnings would show.
    expect(await refactored('Introduce variable $g', '<?php\n$a = @f(|g()|);\n')).toBeUndefined();
    expect(await refactored('Introduce variable $g', '<?php\n$a = f(|g()|);\n')).toBe('<?php\n$g = g();\n$a = f($g);\n');
  });

  test('extracts a literal in a method to a constant of the class', async () => {
    expect(await refactored('Extract constant DEFAULT_NAME', '<?php\nclass A\n{\n    use T;\n    public function f()\n    {\n        return \'default |name\';\n    }\n}\n')).toBe(
      '<?php\nclass A\n{\n    use T;\n    private const DEFAULT_NAME = \'default name\';\n\n    public function f()\n    {\n        return self::DEFAULT_NAME;\n    }\n}\n');
    expect(await refactored('Extract constant VALUE_2', '<?php\nclass A\n{\n    const VALUE = 1;\n    function f() { return 4|2; }\n}\n')).toContain('private const VALUE_2 = 42;');
    expect(await refactored('Extract constant VALUE', '<?php\nfunction f() { return 4|2; }\n')).toBeUndefined();
  });

  test('turns a closure that only returns into an arrow function where it reads nothing else', async () => {
    expect(await refactored('Convert to arrow function', '<?php\n$f = static |function (int $a) use ($b): int { return $a + $b; };\n')).toBe('<?php\n$f = static fn(int $a): int => $a + $b;\n');
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function ($a) { return $a + $c; };\n')).toBeUndefined();
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function () use (&$b) { return $b; };\n')).toBeUndefined();
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function () { $x = 1; return $x; };\n')).toBeUndefined();
    // A variable in `use` that the body does not name would not be captured, and the eval'd code reads it.
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function () use ($a) { return eval(\'return $a;\'); };\n')).toBeUndefined();
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function () use ($a, $b) { return compact(\'a\', \'b\') + [$a]; };\n')).toBeUndefined();
    // The returned expression keeps the parentheses it was written in.
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function ($a) { return ($a + 1) * 2; };\n')).toBe('<?php\n$f = fn($a) => ($a + 1) * 2;\n');
    expect(await refactored('Convert to arrow function', '<?php\n$f = |function ($a) { return ($a); };\n')).toBe('<?php\n$f = fn($a) => ($a);\n');
  });

  test('writes array() as [] and an isset() ternary as ??', async () => {
    expect(await refactored('Convert to short array syntax', '<?php\n$a = arr|ay(1, array(2));\n')).toBe('<?php\n$a = [1, array(2)];\n');
    expect(await refactored("Use '??'", '<?php\n$a = isset($b[\'k\']) ? |$b[\'k\'] : 0;\n')).toBe('<?php\n$a = $b[\'k\'] ?? 0;\n');
    expect(await refactored("Use '??'", '<?php\n$a = isset($b) ? |$c : 0;\n')).toBeUndefined();
    expect(await refactored("Use '??'", '<?php\n$a = ((isset($b))) ? |$b : 0;\n')).toBe('<?php\n$a = $b ?? 0;\n');
  });

  test('writes an assignment of an operation on its own target in the assigning form', async () => {
    expect(await refactored("Use '+='", '<?php\n$a = |$a + $b * 2;\n')).toBe('<?php\n$a += $b * 2;\n');
    expect(await refactored("Use '.='", '<?php\n$this->s[$k] = $this->s[$k] |. "x";\n')).toBe('<?php\n$this->s[$k] .= "x";\n');
    expect(await refactored("Use '??='", '<?php\n$a = |$a ?? [];\n')).toBe('<?php\n$a ??= [];\n');
    // `$a - $b - $c` is `($a - $b) - $c`, and a target read through a call would be read twice.
    expect(await refactored("Use '-='", '<?php\n$a = |$a - $b - $c;\n')).toBeUndefined();
    expect(await refactored("Use '+='", '<?php\n$f()->n = |$f()->n + 1;\n')).toBeUndefined();
    expect(await refactored("Use '+='", '<?php\n$a = |($a + 1);\n')).toBeUndefined();
  });

  test('writes $a ? $a : $b as $a ?: $b for a plain variable only', async () => {
    expect(await refactored("Use '?:'", '<?php\n$x = $a ? |$a : $b;\n')).toBe('<?php\n$x = $a ?: $b;\n');
    expect(await refactored("Use '?:'", '<?php\n$x = $o->a ? |$o->a : $b;\n')).toBeUndefined();
  });

  test('fully qualifies a function or constant as the one it resolves to', async () => {
    const BUILTINS = '<?php function strlen(string $s): int {} const PHP_EOL = "\\n";';
    expect(await refactored('Fully qualify strlen', BUILTINS, '<?php\nnamespace App;\necho str|len("a") . PHP_EOL;\n')).toBe('<?php\nnamespace App;\necho \\strlen("a") . PHP_EOL;\n');
    expect(await refactored('Fully qualify PHP_EOL', BUILTINS, '<?php\nnamespace App;\necho PHP_E|OL;\n')).toBe('<?php\nnamespace App;\necho \\PHP_EOL;\n');
    expect(await refactored('Fully qualify true', BUILTINS, '<?php\nnamespace App;\n$a = tr|ue;\n')).toBeUndefined();
  });

  test('extracts statements to a method, with what they read as parameters and what they write as the result', async () => {
    const source = (selected: string): string => `<?php
class A
{
    public function run(array $items): int
    {
        $total = 0;
        ${selected}
        return $total * $this->rate;
    }
}
`;
    expect(await refactored('Extract to method extracted()', source('|foreach ($items as $item) {\n            $total += $item;\n        }|'))).toBe(`<?php
class A
{
    public function run(array $items): int
    {
        $total = 0;
        $total = $this->extracted($items, $total);
        return $total * $this->rate;
    }

    private function extracted($items, $total)
    {
        foreach ($items as $item) {
            $total += $item;
        }
        return $total;
    }
}
`);
    // A return or a break leaves the selection; a call nothing resolves may change $total through a reference.
    expect(await refactored('Extract to method extracted()', source('|if ($items) { return 1; }|'))).toBeUndefined();
    expect(await refactored('Extract to method extracted()', source('foreach ($items as $i) { |break;| }'))).toBeUndefined();
    expect(await refactored('Extract to method extracted()', source('|mystery($total);|'))).toBeUndefined();
  });

  test('extracts statements of a function to a function, several results as an array', async () => {
    expect(await refactored('Extract to function extracted()', `<?php
function fill(array &$list) {}
function f($n) {
    $a = [];
    |$b = $n + 1;
    fill($a);|
    return [$a, $b];
}
`)).toBe(`<?php
function fill(array &$list) {}
function f($n) {
    $a = [];
    [$b, $a] = extracted($n, $a);
    return [$a, $b];
}

function extracted($n, $a)
{
    $b = $n + 1;
    fill($a);
    return [$b, $a];
}
`);
  });

  test('extracts only what means the same in another function', async () => {
    const extract = (body: string): Promise<string | undefined> => refactored('Extract to function extracted()', `<?php\nfunction f($n) {\n${body}\n}\n`);
    // A value the loop's next turn reads again comes back; one nothing set before is refused.
    expect(await extract('    $i = 0;\n    while ($n--) {\n        |print $i++;|\n    }')).toBe(`<?php\nfunction f($n) {\n    $i = 0;\n    while ($n--) {\n        $i = extracted($i);\n    }\n}\n\nfunction extracted($i)\n{\n    print $i++;\n    return $i;\n}\n`);
    expect(await extract('    while ($n--) {\n        |$s .= "x";|\n    }')).toBeUndefined();
    // Nothing before the selection sets $a, so it is not a parameter.
    expect(await extract('    |$a[1] ??= 2;|\n    return $a;')).toBe(`<?php\nfunction f($n) {\n    $a = extracted();\n    return $a;\n}\n\nfunction extracted()\n{\n    $a[1] ??= 2;\n    return $a;\n}\n`);
    // The value of an assignment is read before its target is written.
    expect(await extract('    |$n = [$n];|\n    return $n;')).toBe(`<?php\nfunction f($n) {\n    $n = extracted($n);\n    return $n;\n}\n\nfunction extracted($n)\n{\n    $n = [$n];\n    return $n;\n}\n`);
    // A variable the selection unsets cannot come back.
    expect(await extract('    $v = 1;\n    |unset($v);|\n    return isset($v);')).toBeUndefined();
    // Code before the selection on its line stays where it is.
    expect(await extract('    echo 1; |echo 2;|')).toBe(`<?php\nfunction f($n) {\n    echo 1; extracted();\n}\n\nfunction extracted()\n{\n    echo 2;\n}\n`);
    // A method is not called before the parent's constructor.
    expect(await refactored('Extract to method extracted()', '<?php\nclass A extends B {\n    function __construct() {\n        |echo 1;|\n        parent::__construct();\n    }\n}\n')).toBeUndefined();
    // A static property is not a variable.
    expect(await extract('    |echo A::$n;|')).toBe(`<?php\nfunction f($n) {\n    extracted();\n}\n\nfunction extracted()\n{\n    echo A::$n;\n}\n`);
    // These reach variables, or jump, from outside the selection.
    expect(await extract('    |$a = 1;|\n    return get_defined_vars();')).toBeUndefined();
    expect(await extract('    |$a = 1;|\n    $$n = 2;')).toBeUndefined();
    expect(await extract('    |echo 1;|\n    goto end;\n    end:')).toBeUndefined();
    expect(await extract('    static $calls = 0;\n    |$calls++;|')).toBeUndefined();
    expect(await extract('    |echo __FUNCTION__;|')).toBeUndefined();
    // These read the call stack, which gains a frame.
    expect(await extract('    |print_r(debug_backtrace());|')).toBeUndefined();
    expect(await extract('    |print_r(func_num_args());|')).toBeUndefined();
    expect(await extract('    |print_r(PHP_EOL);|')).toBe(`<?php\nfunction f($n) {\n    extracted();\n}\n\nfunction extracted()\n{\n    print_r(PHP_EOL);\n}\n`);
    expect(await refactored('Extract to method extracted()', '<?php\nclass A {\n    static function f() {\n        |echo get_called_class();|\n    }\n}\n')).toBeUndefined();
  });

  test('extracts an interface of the public methods to a file beside the class', async () => {
    const extract = async (uri: string, src: string): Promise<Action | undefined> => {
      const index = new Index();
      const doc = openDoc(uri, unmark(src));
      index.set(doc.info);
      const found = await actions(new Service(index), doc, { start: src.indexOf('|'), end: src.indexOf('|') }, async () => undefined);
      return found.find((action) => action.title.startsWith('Extract interface'));
    };
    const src = `<?php
declare(strict_types=1);

namespace App\\Shop;

use App\\Model\\User;

final class |Cart extends Base implements \\Countable
{
    public function __construct(private User $owner) {}

    /**
     * What the cart holds for a user.
     */
    public function for(User $user, int $limit = 10): self { return $this; }

    public static function empty(): static { return new static(); }

    final public function count(): int { return 0; }

    private function hidden(): void {}
}
`;
    const action = await extract('file:///app/src/Shop/Cart.php', src);
    expect(action?.title).toBe('Extract interface CartInterface');
    expect(action?.edits).toEqual([{ start: src.indexOf('Countable') + 'Countable'.length - 1, end: src.indexOf('Countable') + 'Countable'.length - 1, text: ', CartInterface' }]);
    expect(action?.created).toEqual({
      name: 'CartInterface.php',
      text: `<?php

declare(strict_types=1);

namespace App\\Shop;

interface CartInterface
{
    /**
     * What the cart holds for a user.
     */
    public function for(\\App\\Model\\User $user, int $limit = 10): Cart;

    public static function empty(): static;

    public function count(): int;
}
`,
    });
    // A file not named after the class, a default that would change meaning, and a class with nothing public.
    expect(await extract('file:///app/src/Shop/Other.php', src)).toBeUndefined();
    expect(await extract('file:///app/A.php', '<?php class |A { const N = 1; public function f($n = self::N) {} }')).toBeUndefined();
    expect(await extract('file:///app/A.php', '<?php class |A { private function f() {} }')).toBeUndefined();
    expect((await extract('file:///app/A.php', '<?php class |A { public function f() {} }'))?.edits[0].text).toBe(' implements AInterface');
    // A parameter named $final keeps its name, and a null default makes the type nullable in so many words.
    expect((await extract('file:///app/A.php', '<?php class |A { final public function f($final = false) {} }'))?.created?.text).toContain('    public function f($final = false);');
    expect((await extract('file:///app/A.php', '<?php class |A { public function f(int $a = null, int|string $b = NULL, ?int $c = null) {} }'))?.created?.text)
      .toContain('    public function f(?int $a = null, int|string|null $b = NULL, ?int $c = null);');
    expect(await extract('file:///app/A.php', '<?php class |A extends B { public function f(): parent {} }')).toBeUndefined();
    // Code above the class that uses it relies on PHP declaring it early, which an interface elsewhere prevents.
    expect(await extract('file:///app/A.php', '<?php A::f();\nclass |A { public static function f() {} }')).toBeUndefined();
    expect(await extract('file:///app/A.php', '<?php class B extends A {}\nclass |A { public function f() {} }')).toBeUndefined();
  });

  test('writes a concatenation as an interpolated string', async () => {
    const convert = (expr: string): Promise<string | undefined> => refactored('Convert to string interpolation', `<?php\n$s = ${expr};\n`);
    expect(await convert("'Hi ' . $na|me . '!'")).toBe('<?php\n$s = "Hi {$name}!";\n');
    expect(await convert(`'a\\'b \\\\ "$" ' . $u->na|me . " \\n" . $list[0] . $u->get()`)).toBe('<?php\n$s = "a\'b \\\\ \\"\\$\\" {$u->name} \\n{$list[0]}{$u->get()}";\n');
    // A call that is not a method, a sum, a `$` in a double-quoted part, nothing but values.
    expect(await convert("'a' . str|len($x)")).toBeUndefined();
    expect(await convert("'a' . ($x |+ 1)")).toBeUndefined();
    expect(await convert('"a$" . $|x')).toBeUndefined();
    expect(await convert('$a . $|b')).toBeUndefined();
  });

  test('converts a switch to a match where == and === agree', async () => {
    const convert = (params: string, body: string): Promise<string | undefined> =>
      refactored("Convert to 'match'", `<?php\nfunction f(${params}) {\n    sw|itch ($x) {\n${body}\n    }\n}\n`);
    expect(await convert('string $x', "        case 'a':\n        case 'b':\n            return 1;\n        case 'c':\n            return f('c');\n        default:\n            return 0;"))
      .toBe("<?php\nfunction f(string $x) {\n    return match ($x) {\n        'a', 'b' => 1,\n        'c' => f('c'),\n        default => 0,\n    };\n}\n");
    expect(await convert('int $x', '        case 1: $y = 10; break;\n        case 2: default: $y = 20; break;'))
      .toBe('<?php\nfunction f(int $x) {\n    $y = match ($x) {\n        1 => 10,\n        default => 20,\n    };\n}\n');
    // Loose and strict comparison differ for these, or the shape is not one match can hold.
    expect(await convert('$x', "        case 'a': return 1;\n        default: return 0;")).toBeUndefined();
    expect(await convert('string $x', "        case '1': return 1;\n        default: return 0;")).toBeUndefined();
    expect(await convert('string $x', "        case '': return 1;\n        default: return 0;")).toBeUndefined();
    expect(await convert('int $x', "        case '1': return 1;\n        default: return 0;")).toBeUndefined();
    expect(await convert('string $x', "        case 'a': return 1;")).toBeUndefined();
    expect(await convert('string $x', "        case 'a': echo 1; return 1;\n        default: return 0;")).toBeUndefined();
    expect(await convert('string $x', "        case 'a': $y = 1; break;\n        default: $z = 0; break;")).toBeUndefined();
    expect(await convert('string $x', "        // why\n        case 'a': return 1;\n        default: return 0;")).toBeUndefined();
  });

  test('adds an arm for each case of an enum a match leaves out', async () => {
    const SUIT = '<?php\nnamespace App\\Cards;\nenum Suit { case Hearts; case Spades; case Clubs; const Wild = self::Hearts; }';
    const add = (code: string): Promise<string | undefined> => refactored('Add missing match arms', SUIT, `<?php\nnamespace App;\nuse App\\Cards\\Suit;\nfunction f(Suit $suit, ?Suit $maybe, int $n) {\n${code}\n}\n`);
    const body = (text: string | undefined): string | undefined => text?.split('\n').slice(4, -2).join('\n');
    const todo = "throw new \\LogicException('Not implemented.')";
    // Arms on lines of their own get lines of their own, with the comma the last one lacked.
    expect(body(await add("    return mat|ch ($suit) {\n        Suit::Hearts => 'red'\n    };")))
      .toBe(`    return match ($suit) {\n        Suit::Hearts => 'red',\n        Suit::Spades => ${todo},\n        Suit::Clubs => ${todo},\n    };`);
    expect(body(await add("    return mat|ch ($suit) {\n        Suit::Hearts, Suit::Clubs => 'x',\n    };")))
      .toBe(`    return match ($suit) {\n        Suit::Hearts, Suit::Clubs => 'x',\n        Suit::Spades => ${todo},\n    };`);
    // On one line they stay on it, and an empty match is filled a line each.
    expect(body(await add("    return mat|ch ($suit) { Suit::Hearts => 1, Suit::Spades => 2 };")))
      .toBe(`    return match ($suit) { Suit::Hearts => 1, Suit::Spades => 2, Suit::Clubs => ${todo} };`);
    expect(body(await add('    return mat|ch ($suit) {};')))
      .toBe(`    return match ($suit) {\n        Suit::Hearts => ${todo},\n        Suit::Spades => ${todo},\n        Suit::Clubs => ${todo},\n    };`);
    // The enum is written as the arms already write it.
    expect(body(await add("    return mat|ch ($suit) {\n        \\App\\Cards\\Suit::Hearts => 1,\n        \\App\\Cards\\Suit::Spades => 2,\n    };")))
      .toContain(`        \\App\\Cards\\Suit::Clubs => ${todo},`);
    // Nothing to add: every case is there, a default takes the rest, or the arms are not this enum's cases.
    expect(await add('    return mat|ch ($suit) { Suit::Hearts => 1, Suit::Spades => 2, Suit::Clubs => 3 };')).toBeUndefined();
    expect(await add('    return mat|ch ($suit) { Suit::Hearts => 1, default => 2 };')).toBeUndefined();
    expect(await add('    return mat|ch ($suit) { Suit::Wild => 1 };')).toBeUndefined();
    expect(await add('    return mat|ch ($suit) { other() => 1 };')).toBeUndefined();
    // Not an enum, or one that may be null, which would need an arm of its own.
    expect(await add('    return mat|ch ($n) { 1 => 1 };')).toBeUndefined();
    expect(await add('    return mat|ch ($maybe) { Suit::Hearts => 1 };')).toBeUndefined();
  });

  test('writes Closure::fromCallable() in the first-class callable syntax', async () => {
    const CLOSURE = '<?php final class Closure { public static function fromCallable(callable $c): Closure {} }';
    const use = (call: string): Promise<string | undefined> => refactored('Use first-class callable syntax', CLOSURE, `<?php\nnamespace App;\nuse Closure;\n$f = ${call};\n`);
    expect(await use("Closure::fromCallable('str|len')")).toBe('<?php\nnamespace App;\nuse Closure;\n$f = \\strlen(...);\n');
    expect(await use("Closure::fromCallable([$this, 'g|o'])")).toBe('<?php\nnamespace App;\nuse Closure;\n$f = $this->go(...);\n');
    expect(await use("Closure::fromCallable(['App\\\\Ma|th', 'add'])")).toBeUndefined();
    expect(await use("Closure::fromCallable(['Ma|th', 'add'])")).toBe('<?php\nnamespace App;\nuse Closure;\n$f = \\Math::add(...);\n');
    expect(await use("Closure::fromCallable('Math::a|dd')")).toBe('<?php\nnamespace App;\nuse Closure;\n$f = \\Math::add(...);\n');
    expect(await use("Closure::fromCallable($na|me)")).toBeUndefined();
    // Without the import, `Closure` here is App\Closure.
    expect(await refactored('Use first-class callable syntax', CLOSURE, "<?php\nnamespace App;\n$f = Closure::fromCallable('str|len');\n")).toBeUndefined();
  });

  test('removes a closing tag that ends the file, only where nothing it prints or ends is lost', async () => {
    expect(await refactored('Remove the closing tag', '<?php\necho 1;\n|?>\n')).toBe('<?php\necho 1;\n');
    expect(await refactored('Remove the closing tag', '<?php\nif ($a) { echo 1; } |?>')).toBe('<?php\nif ($a) { echo 1; }\n');
    // A newline more is printed; `?>` ends the statement; the tag is in a string.
    expect(await refactored('Remove the closing tag', '<?php\necho 1;\n|?>\n\n')).toBeUndefined();
    expect(await refactored('Remove the closing tag', '<?php\necho 1 |?>')).toBeUndefined();
    expect(await refactored('Remove the closing tag', '<?php\n$a = "|?>";')).toBeUndefined();
  });
});

describe('implement fix', () => {
  const SHAPES = `<?php
namespace Lib;
use Lib\\Units\\Length;
interface Shape {
    public function area(Length $unit, ?self $other = null, int ...$rest): float;
    function scale(array &$by = [1, 2]): static;
}
abstract class Base { abstract protected static function make(string|int $id): Shape; }
`;
  const UNITS = '<?php\nnamespace Lib\\Units; class Length {}';

  test('writes each method with its declared signature, in this file\'s names', async () => {
    const fixes = await fixesAt(SHAPES, UNITS, '<?php\nnamespace App;\n\nuse Lib\\Shape;\n\nclass Sq|uare extends \\Lib\\Base implements Shape\n{\n    public int $side = 1;\n}\n');
    expect(fixes.titles).toEqual(['Implement 3 missing methods', 'Generate constructor']);
    expect(fixes.apply('Implement 3 missing methods')).toBe(`<?php
namespace App;

use Lib\\Shape;

class Square extends \\Lib\\Base implements Shape
{
    public int $side = 1;

    protected static function make(string|int $id): Shape
    {
        throw new \\LogicException('Not implemented.');
    }

    public function area(\\Lib\\Units\\Length $unit, ?Shape $other = null, int ...$rest): float
    {
        throw new \\LogicException('Not implemented.');
    }

    public function scale(array &$by = [1, 2]): static
    {
        throw new \\LogicException('Not implemented.');
    }
}
`);
  });

  test('a class on one line', async () => {
    const fixes = await fixesAt('<?php\ninterface Named { function name(): string; }', '<?php\nclass Do|g implements Named {}\n');
    expect(fixes.apply('Implement name()')).toBe(`<?php
class Dog implements Named {
    public function name(): string
    {
        throw new \\LogicException('Not implemented.');
    }
}
`);
  });
});

describe('generated code', () => {
  const box = (mark: 'class' | 'size' | 'label' | 'fixed' | 'total' | 'method'): string => {
    const at = (name: string): string => (name === mark ? '|' : '');
    return `<?php
class B${at('class')}ox
{
    private int $s${at('size')}ize = 0;
    protected ?string $first_l${at('label')}abel;
    public readonly array $f${at('fixed')}ixed;
    public static int $t${at('total')}otal = 0;

    #[Pure]
    public function gr${at('method')}ow(int $by, string ...$notes): static
    {
        return $this;
    }

    public function getSize(): int
    {
        return $this->size;
    }
}
`;
  };

  test('a constructor that takes every property the class declares', async () => {
    const fixes = await fixesAt(box('class'));
    expect(fixes.titles).toEqual(['Generate constructor']);
    expect(fixes.apply('Generate constructor')).toBe(unmark(box('class')).replace(/\}\n$/, `
    public function __construct(int $size, ?string $first_label, array $fixed)
    {
        $this->size = $size;
        $this->first_label = $first_label;
        $this->fixed = $fixed;
    }
}
`));
    expect((await fixesAt('<?php\nclass Bo|x { private int $size; function __construct() {} }')).titles).toEqual([]);
    expect((await fixesAt('<?php\nclass Bo|x { const A = 1; }')).titles).toEqual([]);
  });

  test('accessors a property does not have yet', async () => {
    expect((await fixesAt(box('size'))).titles).toEqual(['Generate setter for $size']);
    expect((await fixesAt(box('fixed'))).titles).toEqual(['Generate getter for $fixed']);
    expect((await fixesAt(box('total'))).titles).toEqual([]);
    const fixes = await fixesAt(box('label'));
    expect(fixes.titles).toEqual(['Generate getter for $first_label', 'Generate setter for $first_label', 'Generate getter and setter for $first_label']);
    expect(fixes.apply('Generate getter and setter for $first_label')).toBe(unmark(box('label')).replace(/\}\n$/, `
    public function getFirstLabel(): ?string
    {
        return $this->first_label;
    }

    public function setFirstLabel(?string $first_label): void
    {
        $this->first_label = $first_label;
    }
}
`));
  });

  test('a doc comment for a function that has none', async () => {
    const fixes = await fixesAt(box('method'));
    expect(fixes.titles).toEqual(['Add doc comment']);
    expect(fixes.apply('Add doc comment')).toBe(unmark(box('method')).replace('    #[Pure]', `    /**
     * @param int $by
     * @param string ...$notes
     * @return static
     */
    #[Pure]`));
    expect((await fixesAt('<?php\n/** Runs. */\nfunction r|un() {}\n')).titles).toEqual([]);
    expect((await fixesAt('<?php\nfunction r|un(): void {}\n')).apply('Add doc comment')).toBe('<?php\n/**\n *\n */\nfunction run(): void {}\n');
  });

  test('adds missing enum cases to a non-exhaustive match', async () => {
    const src = `<?php
enum Color { case Red; case Green; case Blue; }
function label(Color $c): string {
    return match ($|c) {
        Color::Red => 'r'
    };
}
`;
    const fixes = await fixesAt(src);
    expect(fixes.titles).toContain('Add missing enum cases');
    expect(fixes.apply('Add missing enum cases')).toBe(`<?php
enum Color { case Red; case Green; case Blue; }
function label(Color $c): string {
    return match ($c) {
        Color::Red => 'r',
        Color::Green => null,
        Color::Blue => null,
    };
}
`);
  });

  test('promotes all eligible constructor properties in one refactoring', async () => {
    const src = `<?php
class Point {
    private int $x;
    private int $y;
    public function __con|struct(int $x, int $y) {
        $this->x = $x;
        $this->y = $y;
    }
}
`;
    const fixes = await fixesAt(src);
    expect(fixes.titles).toContain('Promote 2 constructor properties');
    expect(fixes.apply('Promote 2 constructor properties')).toBe(`<?php
class Point {
    public function __construct(private int $x, private int $y) {
    }
}
`);
  });

  test('inverts if/else, converts trailing if to early return, flips ternary, and inlines private constants', async () => {
    const inverted = await refactored("Invert 'if'", '<?php\nfunction f($a, $b) {\n    i|f ($a === $b) {\n        echo 1;\n    } else {\n        echo 2;\n    }\n}\n');
    expect(inverted).toBe('<?php\nfunction f($a, $b) {\n    if ($a !== $b) {\n        echo 2;\n    } else {\n        echo 1;\n    }\n}\n');

    const guard = await refactored('Convert to early return', '<?php\nfunction f(bool $ok): void {\n    i|f ($ok) {\n        echo 1;\n    }\n}\n');
    expect(guard).toBe('<?php\nfunction f(bool $ok): void {\n    if (!$ok) {\n        return;\n    }\n    echo 1;\n}\n');

    const flipped = await refactored('Flip ternary', '<?php\n$x = $a |? 1 : 2;\n');
    expect(flipped).toBe('<?php\n$x = !$a ? 2 : 1;\n');

    const inlined = await fixesAt('<?php\nclass C {\n    private const MA|X = 10;\n    public function f(): int { return self::MAX + self::MAX; }\n}\n');
    expect(inlined.titles).toContain('Inline constant MAX');
    expect(inlined.apply('Inline constant MAX')).toBe('<?php\nclass C {\n    public function f(): int { return 10 + 10; }\n}\n');

    const inlinedMethod = await fixesAt('<?php\nclass Calc {\n    private function dou|ble(int $n): int { return $n * 2; }\n    public function run(int $a): int { return 1 + $this->double($a + 3); }\n}\n');
    expect(inlinedMethod.titles).toContain('Inline method double()');
    expect(inlinedMethod.apply('Inline method double()')).toBe('<?php\nclass Calc {\n    public function run(int $a): int { return 1 + (($a + 3) * 2); }\n}\n');
  });

  test('marks unambiguous quick fixes as preferred and exposes file-wide importMissingClasses', async () => {
    const index = new Index();
    index.set(openDoc('file:///lib.php', '<?php\nnamespace Lib;\nclass UniqueWidget {}\n').info);
    const service = new Service(index);
    const doc = openDoc('file:///app.php', '<?php\nnamespace App;\nfunction run(): UniqueWidget { return new UniqueWidget(); }\n');
    const found = await actions(service, doc, { start: doc.src.indexOf('UniqueWidget'), end: doc.src.indexOf('UniqueWidget') }, async () => undefined);
    const single = found.find((action) => action.title === 'Import Lib\\UniqueWidget');
    expect(single?.preferred).toBe(true);
    const bulk = importMissingClasses(service, doc, 1);
    expect(bulk?.title).toBe('Import Lib\\UniqueWidget');
    expect(bulk?.wholeFile).toBe(true);
  });

  test('converts arrow function to closure with use captures, adds inferred return type, and imports functions/constants', async () => {
    const toClosure = await refactored('Convert to closure', '<?php\n$offset = 5;\n$fn = f|n(int $x): int => $x + $offset;\n');
    expect(toClosure).toBe('<?php\n$offset = 5;\n$fn = function (int $x) use ($offset): int {\n    return $x + $offset;\n};\n');

    const addedReturn = await refactored("Add return type 'int'", '<?php\nfunction comp|ute() {\n    return 42;\n}\n');
    expect(addedReturn).toBe('<?php\nfunction compute(): int {\n    return 42;\n}\n');

    const index = new Index();
    index.set(openDoc('file:///helpers.php', '<?php\nnamespace Helpers;\nfunction greet(): string { return "hi"; }\nconst MAGIC = 7;\n').info);
    const service = new Service(index);
    const doc = openDoc('file:///caller.php', '<?php\nnamespace App;\ngreet();\n$x = MAGIC;\n');
    const fnFixes = await actions(service, doc, { start: doc.src.indexOf('greet'), end: doc.src.indexOf('greet') }, async () => undefined);
    expect(fnFixes.find((a) => a.title === 'Import function Helpers\\greet')?.edits[0].text).toContain('use function Helpers\\greet;');
    const constFixes = await actions(service, doc, { start: doc.src.indexOf('MAGIC'), end: doc.src.indexOf('MAGIC') }, async () => undefined);
    expect(constFixes.find((a) => a.title === 'Import const Helpers\\MAGIC')?.edits[0].text).toContain('use const Helpers\\MAGIC;');
  });

  test('organizeImports deduplicates identical use lines in a run', () => {
    const dupSrc = '<?php\nnamespace App;\n\nuse Lib\\Used;\nuse Lib\\Used;\n\nnew Used();\n';
    const dupDoc = openDoc('file:///dup.php', dupSrc);
    const dupEdits = organizeImports(dupDoc);
    const dupAfter = dupEdits.sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), dupSrc);
    expect(dupAfter).toBe('<?php\nnamespace App;\n\nuse Lib\\Used;\n\nnew Used();\n');
  });

  test('Convert to closure preserves parens, nested arrow scopes, and by-ref; inlineMethod guards precedence, writes, and extra args', async () => {
    const parenClosure = await refactored('Convert to closure', '<?php\n$f = f|n &($x) => ($x + 1) * 2;\n');
    expect(parenClosure).toBe('<?php\n$f = function &($x) {\n    return ($x + 1) * 2;\n};\n');

    const nestedClosure = await refactored('Convert to closure', '<?php\n$outer = 1;\n$f = f|n($x) => fn($y) => $x + $y + $outer;\n');
    expect(nestedClosure).toContain('function ($x) use ($outer) {');

    const identity = await fixesAt('<?php\nclass Id {\n    private function i|d(int $x): int { return $x; }\n    public function run(int $a, int $b): int { return $this->id($a + $b) * 2; }\n}\n');
    expect(identity.apply('Inline method id()')).toBe('<?php\nclass Id {\n    public function run(int $a, int $b): int { return ($a + $b) * 2; }\n}\n');

    const mutated = await fixesAt('<?php\nclass Mut {\n    private function m|ut(int $x): int { return $x = $x + 1; }\n    public function run(): int { return $this->mut(5); }\n}\n');
    expect(mutated.titles).not.toContain('Inline method mut()');

    const extraArgs = await fixesAt('<?php\nclass Extra {\n    private function f|oo(int $x): int { return $x; }\n    public function run(): int { return $this->foo(1, sideEffect()); }\n}\n');
    expect(extraArgs.titles).not.toContain('Inline method foo()');
  });
});
