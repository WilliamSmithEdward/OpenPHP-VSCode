import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { formatBytes, formatCost, parseProfile } from './profile';

test('reads the profile Xdebug 3.5 wrote of fixtures/workspace/public/debug.php', () => {
  // Made with: php -dzend_extension=xdebug -dxdebug.mode=profile -dxdebug.start_with_request=yes public/debug.php, in the openphp-php image.
  const profile = parseProfile(readFileSync(join(__dirname, '..', '..', 'fixtures', 'profile', 'cachegrind.out.debug'), 'utf8'));
  expect(profile.command).toBe('/app/public/debug.php');
  expect(profile.events).toEqual(['Time_(10ns)', 'Memory_(bytes)']);
  expect(profile.nanoseconds).toBe(10);
  const by = Object.fromEntries(profile.functions.map((fn) => [fn.name, fn]));
  expect(Object.keys(by).sort()).toEqual(['php::Exception->__construct', 'php::Exception->getMessage', 'total', '{main}']);
  expect(by.total).toMatchObject({ file: '/app/public/debug.php', line: 4, calls: 1, self: [1202, 0], inclusive: [1202, 0] });
  expect(by.total.callers).toEqual([{ name: '{main}', calls: 1, cost: [1202, 0] }]);
  expect(by['{main}']).toMatchObject({ calls: 1, self: [5218, 424], inclusive: [5218 + 1202 + 151 + 57, 424] });
  expect(by['{main}'].callees.map((call) => call.name)).toEqual(['total', 'php::Exception->__construct', 'php::Exception->getMessage']);
  // PHP's own functions have no file to open.
  expect(by['php::Exception->getMessage'].file).toBeUndefined();
});

test('adds up the blocks of a function called more than once, and reads names by number', () => {
  const profile = parseProfile([
    'events: Time_(us)',
    'fl=(1) /a.php', 'fn=(1) leaf', '7 3', '',
    'fl=(1)', 'fn=(1)', '7 4', '',
    'fl=(1)', 'fn=(2) {main}', '1 10', 'cfl=(1)', 'cfn=(1)', 'calls=1 7', '2 3', 'cfl=(1)', 'cfn=(1)', 'calls=1 7', '3 4', '',
    'totals: 21', 'something unknown',
  ].join('\r\n'));
  const leaf = profile.functions.find((fn) => fn.name === 'leaf')!;
  expect(leaf).toMatchObject({ calls: 2, self: [7], inclusive: [7], file: '/a.php', line: 7 });
  expect(leaf.callers).toEqual([{ name: '{main}', calls: 2, cost: [7] }]);
  expect(profile.functions.find((fn) => fn.name === '{main}')!.inclusive).toEqual([17]);
  expect(profile.nanoseconds).toBe(1000);
});

test('writes a cost as a time when the unit is known', () => {
  expect(formatCost(5218, 10)).toBe('52.2 µs');
  expect(formatCost(1_250_000, 10)).toBe('12.5 ms');
  expect(formatCost(3e8, 10)).toBe('3.00 s');
  expect(formatCost(12345, undefined)).toBe('12,345');
});

test('formats memory byte counts and signed deltas', () => {
  expect(formatBytes(424)).toBe('424 B');
  expect(formatBytes(2048)).toBe('2.0 KB');
  expect(formatBytes(1_572_864)).toBe('1.5 MB');
  expect(formatBytes(-4096)).toBe('-4.0 KB');
});
