import { expect, test } from 'vitest';
import { autoloads, classSource, composerKeys, composerScripts, fileFor, installedPackage, namespaceFor, requireProblem, testFileFor } from './psr4';

const composer = {
  autoload: { 'psr-4': { 'App\\': 'src/', 'App\\Admin\\': ['admin/src', 'legacy/'] } },
  'autoload-dev': { 'psr-4': { 'App\\Tests\\': 'tests' } },
};

test('maps a folder to its PSR-4 namespace', () => {
  expect(namespaceFor('src', composer)).toBe('App');
  expect(namespaceFor('src/Model/Billing', composer)).toBe('App\\Model\\Billing');
  expect(namespaceFor('admin\\src\\Users', composer)).toBe('App\\Admin\\Users');
  expect(namespaceFor('./tests/Unit/', composer)).toBe('App\\Tests\\Unit');
});

test('says which names PSR-4 keeps in the project', () => {
  expect(autoloads('App\\Ledger\\Entry', composer)).toBe(true);
  expect(autoloads('app\\tests\\Unit\\EntryTest', composer)).toBe(true);
  expect(autoloads('Application\\Entry', composer)).toBe(false);
  expect(autoloads('App', composer)).toBe(false);
  // The empty prefix is a fallback for any name at all.
  expect(autoloads('Acme\\Entry', { autoload: { 'psr-4': { '': 'src/' } } })).toBe(false);
  expect(autoloads('App\\Entry', null)).toBe(false);
});

test('maps a class to the file PSR-4 gives it', () => {
  expect(fileFor('App\\User', composer)).toBe('src/User.php');
  expect(fileFor('App\\Model\\Billing\\Invoice', composer)).toBe('src/Model/Billing/Invoice.php');
  // The longest prefix wins, and the first of its folders.
  expect(fileFor('App\\Admin\\Users\\Role', composer)).toBe('admin/src/Users/Role.php');
  expect(fileFor('App\\Tests\\Unit\\UserTest', composer)).toBe('tests/Unit/UserTest.php');
  // An empty prefix holds every name.
  expect(fileFor('Any\\Thing', { autoload: { 'psr-4': { '': 'lib/' } } })).toBe('lib/Any/Thing.php');
  // No prefix holds these, and a prefix is no class.
  expect(fileFor('Other\\User', composer)).toBeUndefined();
  expect(fileFor('Application\\User', composer)).toBeUndefined();
  expect(fileFor('App', composer)).toBeUndefined();
  expect(fileFor('App\\User', null)).toBeUndefined();
});

test("puts a class's test under the tests folder, at the class's place in its namespace", () => {
  expect(testFileFor('src/User.php', composer)).toBe('tests/UserTest.php');
  expect(testFileFor('src/Model/Billing/Invoice.php', composer)).toBe('tests/Model/Billing/InvoiceTest.php');
  expect(testFileFor('admin/src/Users/Role.php', composer)).toBe('tests/Users/RoleTest.php');
  // Without a mapped tests folder it is `tests`, and a file outside every source folder goes at its top.
  expect(testFileFor('src/Model/User.php', { autoload: { 'psr-4': { 'App\\': 'src/' } } })).toBe('tests/Model/UserTest.php');
  expect(testFileFor('lib/Model/User.php', composer)).toBe('tests/UserTest.php');
  expect(testFileFor('User.php', null)).toBe('tests/UserTest.php');
});

test('has no namespace for a folder outside every mapped path', () => {
  expect(namespaceFor('public', composer)).toBeUndefined();
  expect(namespaceFor('srcs', composer)).toBeUndefined();
  expect(namespaceFor('src', {})).toBeUndefined();
  expect(namespaceFor('src', null)).toBeUndefined();
});

test('writes a new file with strict types and its namespace', () => {
  expect(classSource('enum', 'Suit', 'App\\Cards')).toBe('<?php\n\ndeclare(strict_types=1);\n\nnamespace App\\Cards;\n\nenum Suit\n{\n}\n');
  expect(classSource('class', 'Loose', undefined)).toBe('<?php\n\ndeclare(strict_types=1);\n\nclass Loose\n{\n}\n');
});

test('finds the scripts composer.json declares, where their names are written', () => {
  const text = '{"name": "a/b", "extra": {"scripts": {"no": 1}}, "scripts": {"test": "phpunit", "lint\\u0021": ["a", {"deep": 1}], "post-install-cmd": "@test"}, "after": {"x": 1}}';
  const found = composerScripts(text);
  expect(found.map((script) => script.name)).toEqual(['test', 'lint!', 'post-install-cmd']);
  expect(text.slice(found[0].start, found[0].end)).toBe('"test"');
  expect(composerScripts('{"scripts": {"a": "b",')).toEqual([{ section: 'scripts', name: 'a', start: 13, end: 16 }]);
  expect(composerScripts('not json')).toEqual([]);
});

test('finds the packages composer.json requires, by section', () => {
  const text = '{"require": {"php": ">=8.1", "monolog/monolog": "^3.0"}, "config": {"require": {"no/no": 1}}, "require-dev": {"phpunit/phpunit": "^11"}}';
  expect(composerKeys(text, ['require', 'require-dev']).map((key) => `${key.section} ${key.name}`)).toEqual(['require php', 'require monolog/monolog', 'require-dev phpunit/phpunit']);
});

test('reads what Composer recorded of an installed package', () => {
  // As Composer 2 writes vendor/composer/installed.json.
  const installed = {
    packages: [{
      name: 'brianium/paratest', version: 'v7.29.0', description: 'Parallel testing for PHP', homepage: 'https://github.com/paratestphp/paratest',
      'install-path': '../brianium/paratest', source: { type: 'git', url: 'https://github.com/paratestphp/paratest.git', reference: '2e4bbc8' },
    }, { name: 'a/b', version: '1.0.0', description: '' }],
    dev: true,
    'dev-package-names': [],
  };
  expect(installedPackage(installed, 'brianium/paratest')).toEqual({
    version: 'v7.29.0', description: 'Parallel testing for PHP', homepage: 'https://github.com/paratestphp/paratest',
    source: 'https://github.com/paratestphp/paratest.git', installPath: '../brianium/paratest',
  });
  expect(installedPackage(installed, 'a/b')).toEqual({ version: '1.0.0' });
  // Composer 1 wrote the list alone.
  expect(installedPackage(installed.packages, 'a/b')?.version).toBe('1.0.0');
  expect(installedPackage(installed, 'c/d')).toBeUndefined();
  expect(installedPackage(null, 'a/b')).toBeUndefined();
});

test('checks the words given to composer require as Composer names packages', () => {
  expect(requireProblem(['monolog/monolog'])).toBeUndefined();
  expect(requireProblem(['symfony/http-foundation:^7.1', 'phpunit/phpunit=11.*', '--dev', '-W'])).toBeUndefined();
  expect(requireProblem(['laravel/framework', 'Monolog/Monolog'])).toBe(`'Monolog/Monolog' is not a package name. Composer names packages in lower case as vendor/package.`);
  expect(requireProblem(['monolog'])).toMatch(/^'monolog' is not/);
  expect(requireProblem(['vendor/-bad'])).toMatch(/^'vendor\/-bad' is not/);
  expect(requireProblem(['a.b_c-d/e--f.g_h'])).toBeUndefined();
  expect(requireProblem(['a--b/c'])).toMatch(/^'a--b\/c' is not/);
  // A long name of one character with a wrong ending once took exponential time to refuse.
  const started = Date.now();
  expect(requireProblem([`${'0'.repeat(5000)}/${'0'.repeat(5000)}!`])).toMatch(/is not/);
  expect(Date.now() - started).toBeLessThan(1000);
});
