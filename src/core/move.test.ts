import { expect, test } from 'vitest';
import { moveEdits, type TextEdit } from './move';
import { openDoc, type Doc } from './service';

const apply = (doc: Doc, edits: TextEdit[]): string => edits.filter((edit) => edit.uri === doc.uri)
  .sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), doc.src);

const project = (files: Record<string, string>): Doc[] => Object.entries(files).map(([path, src]) => openDoc(`file:///p/${path}`, src));
const none = (): boolean => false;

test('a moved class takes its new namespace, and every name of it follows', () => {
  const [user, helper, controller, other] = project({
    'src/Models/User.php': '<?php\nnamespace App\\Models;\n\nclass User extends Base\n{\n    public function helper(): Helper { return new Helper(); }\n}\n',
    'src/Models/Helper.php': '<?php\nnamespace App\\Models;\n\nclass Helper\n{\n    public function user(): User { return new User(); }\n}\n',
    'src/Http/Controller.php': '<?php\nnamespace App\\Http;\n\nuse App\\Models\\User;\n\nclass Controller\n{\n    function a(User $u): \\App\\Models\\User { return $u; }\n}\n',
    'src/other.php': '<?php\nnamespace App;\n\n$u = new Models\\User();\n',
  });
  const edits = moveEdits([{ doc: user, namespace: 'App\\Domain' }], [user, helper, controller, other], none)!;
  // The moved file imports what it read from its old namespace.
  expect(apply(user, edits)).toBe('<?php\nnamespace App\\Domain;\n\nuse App\\Models\\Base;\nuse App\\Models\\Helper;\n\nclass User extends Base\n{\n    public function helper(): Helper { return new Helper(); }\n}\n');
  // Its old neighbours import it.
  expect(apply(helper, edits)).toBe('<?php\nnamespace App\\Models;\n\nuse App\\Domain\\User;\n\nclass Helper\n{\n    public function user(): User { return new User(); }\n}\n');
  expect(apply(controller, edits)).toBe('<?php\nnamespace App\\Http;\n\nuse App\\Domain\\User;\n\nclass Controller\n{\n    function a(User $u): \\App\\Domain\\User { return $u; }\n}\n');
  expect(apply(other, edits)).toBe('<?php\nnamespace App;\n\n$u = new \\App\\Domain\\User();\n');
});

test('classes moved together keep reading each other by their short names', () => {
  const [a, b] = project({
    'src/Old/A.php': '<?php\nnamespace Old;\n\nclass A { function b(): B {} }\n',
    'src/Old/B.php': '<?php\nnamespace Old;\n\nclass B { function a(): A {} }\n',
  });
  const edits = moveEdits([{ doc: a, namespace: 'New' }, { doc: b, namespace: 'New' }], [a, b], none)!;
  expect(apply(a, edits)).toBe('<?php\nnamespace New;\n\nclass A { function b(): B {} }\n');
  expect(apply(b, edits)).toBe('<?php\nnamespace New;\n\nclass B { function a(): A {} }\n');
});

test('nothing is moved where a name could not keep its meaning', () => {
  // An unqualified function of the old namespace would fall back to the global one.
  const [a] = project({ 'src/Old/A.php': '<?php\nnamespace Old;\n\nclass A { function f() { return helper(); } }\n' });
  expect(moveEdits([{ doc: a, namespace: 'New' }], [a], (kind, fqn) => kind === 'function' && fqn === 'Old\\helper')).toBe(undefined);
  expect(moveEdits([{ doc: a, namespace: 'New' }], [a], none)).toHaveLength(1);
  // A group import names only the end of the class.
  const [b, user] = project({
    'src/Old/B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'src/user.php': '<?php\nnamespace App;\n\nuse Old\\{B, C};\n',
  });
  expect(moveEdits([{ doc: b, namespace: 'New' }], [b, user], none)).toBe(undefined);
  // A file that declares a function too does not move, and one already in its namespace has nothing to do.
  const [f] = project({ 'src/Old/F.php': '<?php\nnamespace Old;\n\nclass F {}\nfunction g() {}\n' });
  expect(moveEdits([{ doc: f, namespace: 'New' }], [f], none)).toEqual([]);
  expect(moveEdits([{ doc: b, namespace: 'Old' }], [b], none)).toEqual([]);
  // A constant the old namespace declares, as a function is; one PHP declares is found from anywhere.
  const [k] = project({ 'src/Old/K.php': '<?php\nnamespace Old;\n\nclass K { const A = [LIMIT, PHP_EOL, true]; }\n' });
  expect(moveEdits([{ doc: k, namespace: 'New' }], [k], (kind, fqn) => kind === 'const' && fqn === 'Old\\LIMIT')).toBe(undefined);
  expect(moveEdits([{ doc: k, namespace: 'New' }], [k], (kind, fqn) => kind === 'function' && fqn === 'Old\\LIMIT')).toHaveLength(1);
});

/** One class moved from `Old` to `New`: each file's text after the edits, or undefined where the move is refused. */
const moved = (files: Record<string, string>, count = 1): string[] | undefined => {
  const docs = project(files);
  const edits = moveEdits(docs.slice(0, count).map((doc) => ({ doc, namespace: 'New' })), docs, none);
  return edits && docs.map((doc) => apply(doc, edits));
};

test('an import of a moved class follows, whatever it is called', () => {
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'alias.php': '<?php\nnamespace App;\n\nuse Old\\B as C;\nuse \\Old\\B as D;\n\nnew C();\n',
    // A namespace import keeps naming the old namespace, so the name through it is written in full.
    'space.php': '<?php\nnamespace App;\n\nuse Old;\nuse Old as O;\n\nnew Old\\B(); new O\\B(); new O\\Stays();\n',
    // Names that only begin as the class does are other names.
    'near.php': '<?php\nnamespace App;\n\nuse Old\\BB;\nuse Old\\B\\C;\nuse function Old\\B;\n\nnew \\Old\\BB(); new \\Old\\B\\C(); \\Old\\B();\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nclass B {}\n',
    '<?php\nnamespace App;\n\nuse New\\B as C;\nuse New\\B as D;\n\nnew C();\n',
    '<?php\nnamespace App;\n\nuse Old;\nuse Old as O;\n\nnew \\New\\B(); new \\New\\B(); new O\\Stays();\n',
    '<?php\nnamespace App;\n\nuse Old\\BB;\nuse Old\\B\\C;\nuse function Old\\B;\n\nnew \\Old\\BB(); new \\Old\\B\\C(); \\Old\\B();\n',
  ]);
});

test('names are matched as PHP matches them, whatever their case', () => {
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B { function f(b $x, HELPER $h, helper $i, INT $n, SELF $s) {} }\n',
    'u.php': '<?php\nnamespace App;\n\nuse OLD\\b;\n\nnew \\old\\B(); new b();\n',
    'v.php': '<?php\nnamespace OLD;\n\nnew b(); new B();\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nuse Old\\helper;\n\nclass B { function f(b $x, HELPER $h, helper $i, INT $n, SELF $s) {} }\n',
    '<?php\nnamespace App;\n\nuse New\\B;\n\nnew \\New\\B(); new b();\n',
    '<?php\nnamespace OLD;\n\nuse New\\B;\n\nnew b(); new B();\n',
  ]);
});

test('a name a moved file reads from its old namespace is written in full', () => {
  // `namespace\X` and `Sub\X` name the file's own namespace, as a class, a function or a constant.
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nuse Lib\\Sub as Lib;\n\nclass B { function f() { return [new namespace\\B(), new namespace\\C(), namespace\\f(), namespace\\K, Sub\\f(), Sub\\K, Sub\\C::K, Lib\\f(), \\Old\\g()]; } }\n',
    'u.php': '<?php\nnamespace Old;\n\nnew namespace\\B(); new namespace\\C(); namespace\\f();\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nuse Lib\\Sub as Lib;\n\nclass B { function f() { return [new namespace\\B(), new \\Old\\C(), \\Old\\f(), \\Old\\K, \\Old\\Sub\\f(), \\Old\\Sub\\K, \\Old\\Sub\\C::K, Lib\\f(), \\Old\\g()]; } }\n',
    '<?php\nnamespace Old;\n\nnew \\New\\B(); new namespace\\C(); namespace\\f();\n',
  ]);
  // A function is not the class of its name.
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'u.php': '<?php\nnamespace App;\n\nOld\\B(); \\Old\\B(); echo \\Old\\B;\n',
  })![1]).toBe('<?php\nnamespace App;\n\nOld\\B(); \\Old\\B(); echo \\Old\\B;\n');
});

test('a namespace and those below it, moved together, keep their names for each other', () => {
  const docs = project({
    'A.php': '<?php\nnamespace Old;\n\nuse Old\\Sub\\C as Cee;\n\nclass A { function f(B $b, Sub\\C $c, namespace\\Sub\\C $d, \\Old\\Sub\\C $e, Cee $g, Sub\\Stays $s) {} }\n',
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'Sub/C.php': '<?php\nnamespace Old\\Sub;\n\nuse Old\\A;\n\nclass C extends A { function b(): \\Old\\B {} }\n',
    'u.php': '<?php\nnamespace App;\n\nuse Old;\nuse Old\\Sub\\C;\n\nnew Old\\A(); new Old\\Sub\\C(); new C();\n',
  });
  const edits = moveEdits([{ doc: docs[0], namespace: 'New' }, { doc: docs[1], namespace: 'New' }, { doc: docs[2], namespace: 'New\\Sub' }], docs, none)!;
  expect(docs.map((doc) => apply(doc, edits))).toEqual([
    // What did not move with them is written in full.
    '<?php\nnamespace New;\n\nuse New\\Sub\\C as Cee;\n\nclass A { function f(B $b, Sub\\C $c, namespace\\Sub\\C $d, \\New\\Sub\\C $e, Cee $g, \\Old\\Sub\\Stays $s) {} }\n',
    '<?php\nnamespace New;\n\nclass B {}\n',
    '<?php\nnamespace New\\Sub;\n\nuse New\\A;\n\nclass C extends A { function b(): \\New\\B {} }\n',
    '<?php\nnamespace App;\n\nuse Old;\nuse New\\Sub\\C;\n\nnew \\New\\A(); new \\New\\Sub\\C(); new C();\n',
  ]);
});

test('a moved file imports every class it read by a short name, after the imports it has', () => {
  expect(moved({
    'B.php': '<?php\ndeclare(strict_types=1);\n\nnamespace Old;\n\nuse Foo\\Bar;\nuse function Foo\\f;\nuse const Foo\\K;\n\n#[Attr]\nclass B extends Bar implements I\n{\n    use T;\n    const X = K;\n    function g(C|int|null $c): static { f(); try { D::d(); } catch (E | F $e) {} return $c instanceof G ? new self() : new static(); }\n}\n',
  })).toEqual([
    '<?php\ndeclare(strict_types=1);\n\nnamespace New;\n\nuse Foo\\Bar;\nuse function Foo\\f;\nuse const Foo\\K;\nuse Old\\Attr;\nuse Old\\C;\nuse Old\\D;\nuse Old\\E;\nuse Old\\F;\nuse Old\\G;\nuse Old\\I;\nuse Old\\T;\n\n#[Attr]\nclass B extends Bar implements I\n{\n    use T;\n    const X = K;\n    function g(C|int|null $c): static { f(); try { D::d(); } catch (E | F $e) {} return $c instanceof G ? new self() : new static(); }\n}\n',
  ]);
});

test('an interface, an enum and a trait move as a class does, and what stays imports them', () => {
  expect(moved({
    'I.php': '<?php\nnamespace Old;\n\ninterface I { const A = E::X; }\n',
    'E.php': '<?php\nnamespace Old;\n\nuse Old\\I as Marked;\n\nenum E: string implements Marked { use T; case X = "x"; }\n',
    'T.php': '<?php\nnamespace Old;\n\ntrait T { function i(): I { return E::X; } }\n',
  }, 2)).toEqual([
    '<?php\nnamespace New;\n\ninterface I { const A = E::X; }\n',
    '<?php\nnamespace New;\n\nuse New\\I as Marked;\nuse Old\\T;\n\nenum E: string implements Marked { use T; case X = "x"; }\n',
    '<?php\nnamespace Old;\n\nuse New\\E;\nuse New\\I;\n\ntrait T { function i(): I { return E::X; } }\n',
  ]);
  // Every class of a file goes with it.
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\nclass B2 extends B {}\n',
    'u.php': '<?php\nnamespace Old;\n\nnew B2();\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nclass B {}\nclass B2 extends B {}\n',
    '<?php\nnamespace Old;\n\nuse New\\B2;\n\nnew B2();\n',
  ]);
});

test('each namespace block of a file is edited for itself', () => {
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'blocks.php': '<?php\nnamespace Old;\n\nnew B();\n\nnamespace Other;\n\nnew \\Old\\B();\n\nnamespace Old;\n\nuse Foo\\Bar;\n\nnew B();\n',
    'global.php': '<p><?php echo \\Old\\B::class ?></p>\n<?php\nnew Old\\B();\n',
    // In braces, a block that already imports has a place for one more, which the formatter indents.
    'braced.php': '<?php\nnamespace Old {\n    use Foo\\Bar;\n    new B();\n}\nnamespace {\n    new Old\\B();\n}\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nclass B {}\n',
    '<?php\nnamespace Old;\n\nuse New\\B;\n\nnew B();\n\nnamespace Other;\n\nnew \\New\\B();\n\nnamespace Old;\n\nuse Foo\\Bar;\nuse New\\B;\n\nnew B();\n',
    '<p><?php echo \\New\\B::class ?></p>\n<?php\nnew \\New\\B();\n',
    '<?php\nnamespace Old {\n    use Foo\\Bar;\nuse New\\B;\n    new B();\n}\nnamespace {\n    new \\New\\B();\n}\n',
  ]);
  // One that imports nothing has none, so the move is refused; so is a moved file in braces that needs an import.
  const b = '<?php\nnamespace Old;\n\nclass B {}\n';
  expect(moved({ 'B.php': b, 'braced.php': '<?php\nnamespace Old {\n    new B();\n}\n' })).toBe(undefined);
  expect(moved({ 'B.php': '<?php\nnamespace Old {\n    class B { function f(C $c) {} }\n}\n' })).toBe(undefined);
  expect(moved({ 'B.php': '<?php\nnamespace Old {\n    class B { function f(B $b) {} }\n}\n' })).toEqual(['<?php\nnamespace New {\n    class B { function f(B $b) {} }\n}\n']);
  // A file with two namespaces, or none, is not one PSR-4 places.
  expect(moved({ 'B.php': `${b}\nnamespace Other;\n\nclass C {}\n` })).toEqual([`${b}\nnamespace Other;\n\nclass C {}\n`]);
  expect(moved({ 'B.php': '<?php\nclass B {}\n' })).toEqual(['<?php\nclass B {}\n']);
});

test('updates moved class names in PHPDoc type tags while leaving strings, HTML and line comments alone', () => {
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\n/** @property C $c */\nclass B {}\n?>\n<p>Old\\B</p>\n',
    'u.php': '<?php\nnamespace App;\n\n/** @var \\Old\\B $b @return array<int, \\Old\\B> */\n$a = ["Old\\\\B", \'\\Old\\B\', \\Old\\B::class]; // \\Old\\B\n',
  })).toEqual([
    '<?php\nnamespace New;\n\n/** @property C $c */\nclass B {}\n?>\n<p>Old\\B</p>\n',
    '<?php\nnamespace App;\n\n/** @var \\New\\B $b @return array<int, \\New\\B> */\n$a = ["Old\\\\B", \'\\Old\\B\', \\New\\B::class]; // \\Old\\B\n',
  ]);
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'u.php': '<?php\nnamespace App;\n\n/** @param \\Old\\B | null $x @return callable(int): \\Old\\B */\nfunction f($x) {}\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nclass B {}\n',
    '<?php\nnamespace App;\n\n/** @param \\New\\B | null $x @return callable(int): \\New\\B */\nfunction f($x) {}\n',
  ]);
  // Consecutive docblocks are all updated, and array-shape keys are untouched.
  expect(moved({
    'B.php': '<?php\nnamespace Old;\n\nclass B {}\n',
    'u.php': '<?php\nnamespace App;\n\n/** @var \\Old\\B $first */\n/** @return array{B: \\Old\\B} */\nfunction f() {}\n',
  })).toEqual([
    '<?php\nnamespace New;\n\nclass B {}\n',
    '<?php\nnamespace App;\n\n/** @var \\New\\B $first */\n/** @return array{B: \\New\\B} */\nfunction f() {}\n',
  ]);
});
