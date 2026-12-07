import { expect, test } from 'vitest';
import { namesUsed, pasteImports } from './paste';
import { openDoc } from './service';

const SOURCE = `<?php
namespace App\\Http;

use App\\Models\\User;
use App\\Support as Help;
use Illuminate\\Http\\Request as HttpRequest;

final class Controller
{
    public function show(HttpRequest $request, int $id): ?User
    {
        $helper = new Help\\Str();
        $local = new Presenter();
        $global = new \\Exception('x');
        return User::find($id) ?? static::fallback(strlen('a'));
    }
}
`;

const copied = (text: string): Record<string, string> => {
  const doc = openDoc('file:///source.php', SOURCE);
  const start = SOURCE.indexOf(text);
  return namesUsed(doc, start, start + text.length);
};

test('reads the class names a copied stretch writes, and what each stands for where it was copied', () => {
  const body = copied('        $helper = new Help\\Str();\n        $local = new Presenter();\n        $global = new \\Exception(\'x\');\n        return User::find($id) ?? static::fallback(strlen(\'a\'));');
  // A qualified name carries its first segment; a fully qualified one, `static`, and functions carry nothing.
  expect(body).toEqual({ Help: 'App\\Support', Presenter: 'App\\Http\\Presenter', User: 'App\\Models\\User' });
  // Names in types count, and an alias carries the class it stands for.
  expect(copied('HttpRequest $request, int $id): ?User')).toEqual({ HttpRequest: 'Illuminate\\Http\\Request', User: 'App\\Models\\User' });
  // The `use` lines themselves are not names written in code.
  expect(copied('use App\\Models\\User;')).toEqual({});
  // Names a copied `use` line imports come with it: adding the import again is an error PHP refuses.
  expect(copied('use App\\Models\\User;\nuse App\\Support as Help;\nuse Illuminate\\Http\\Request as HttpRequest;\n\nfinal class Controller\n{\n    public function show(HttpRequest $request, int $id): ?User\n    {\n        $helper = new Help\\Str();\n        $local = new Presenter();')).toEqual(
    { Presenter: 'App\\Http\\Presenter' });
  // A copied `namespace` line gives the names their meaning wherever they go: nothing is carried.
  expect(copied(SOURCE.slice(SOURCE.indexOf('namespace'), SOURCE.indexOf('$global')))).toEqual({});
});

test("adds the use lines a paste needs, and only those that keep each name's meaning", () => {
  const names = { Help: 'App\\Support', Presenter: 'App\\Http\\Presenter', User: 'App\\Models\\User', HttpRequest: 'Illuminate\\Http\\Request' };
  const target = '<?php\nnamespace App\\Console;\n\nuse App\\Models\\User;\n\nfinal class Command\n{\n    public function run(): void\n    {\n        \n    }\n}\n';
  const doc = openDoc('file:///target.php', target);
  const at = target.indexOf('        \n') + 8;
  const edit = pasteImports(doc.info, at, names, () => false)!;
  expect(edit.offset).toBe(target.indexOf('use App\\Models\\User;') + 'use App\\Models\\User;'.length);
  // Already imported, User needs nothing; an alias stays an alias.
  expect(edit.text).toBe('\nuse App\\Http\\Presenter;\nuse App\\Support as Help;\nuse Illuminate\\Http\\Request as HttpRequest;');

  // Pasted back into the namespace a name came from, it needs no import.
  const home = openDoc('file:///home.php', '<?php\nnamespace App\\Http;\n\n$x = 1;\n');
  expect(pasteImports(home.info, home.src.length, { Presenter: 'App\\Http\\Presenter' }, () => false)).toBe(undefined);

  // A file with no imports gets a blank line before its first.
  const bare = openDoc('file:///bare.php', '<?php\nnamespace App\\Jobs;\n\n$x = 1;\n');
  expect(pasteImports(bare.info, bare.src.length, { Presenter: 'App\\Http\\Presenter' }, () => false)!.text).toBe('\n\nuse App\\Http\\Presenter;');
});

test('leaves a name alone where an import would change what other code means', () => {
  // The target imports User as another class: a second `use ... User` is refused by PHP.
  const other = openDoc('file:///other.php', '<?php\nnamespace App\\Admin;\n\nuse App\\Legacy\\User;\n\n$x = 1;\n');
  expect(pasteImports(other.info, other.src.length, { User: 'App\\Models\\User' }, () => false)).toBe(undefined);
  // The target's namespace has a class of that name, which its own code means by it.
  const shadow = openDoc('file:///shadow.php', '<?php\nnamespace App\\Admin;\n\n$x = 1;\n');
  expect(pasteImports(shadow.info, shadow.src.length, { User: 'App\\Models\\User' }, (fqn) => fqn === 'App\\Admin\\User')).toBe(undefined);
  // A global class pasted into a namespace needs its import, as PHP does not fall back for classes.
  expect(pasteImports(shadow.info, shadow.src.length, { Exception: 'Exception' }, () => false)!.text).toBe('\n\nuse Exception;');
});
