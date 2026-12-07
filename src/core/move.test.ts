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
});
