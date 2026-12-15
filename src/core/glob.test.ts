import { expect, test } from 'vitest';
import { globToRegExp, matchesAny } from './glob';

test('matches the globs the index settings use', () => {
  const globs = ['**/node_modules/**', '**/.git/**', '**/vendor/**/{Tests,tests}/**', 'build/*.php', 'a?.php'].map(globToRegExp);
  const hit = (path: string): boolean => matchesAny(path, globs);
  expect(hit('node_modules/x/y.php')).toBe(true);
  expect(hit('packages/a/node_modules/x.php')).toBe(true);
  expect(hit('vendor/acme/lib/tests/FooTest.php')).toBe(true);
  expect(hit('vendor/acme/lib/Tests/Deep/FooTest.php')).toBe(true);
  expect(hit('vendor/acme/lib/src/Foo.php')).toBe(false);
  expect(hit('src/node_modules.php')).toBe(false);
  expect(hit('build/out.php')).toBe(true);
  expect(hit('build/deep/out.php')).toBe(false);
  expect(hit('ab.php')).toBe(true);
  expect(hit('abc.php')).toBe(false);
  expect(hit('aXphp')).toBe(false);
});

test('collapses consecutive **/ runs to prevent exponential backtracking', () => {
  const re = globToRegExp(`${'**/'.repeat(20)}x`);
  const start = performance.now();
  expect(re.test(`${'a/'.repeat(30)}b`)).toBe(false);
  expect(performance.now() - start).toBeLessThan(100);
});
