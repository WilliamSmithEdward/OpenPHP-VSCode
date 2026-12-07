import { expect, test } from 'vitest';
import { Index } from './index';
import { counterpart, nearest, parseClover, parseTeamCity, pestFilter, pestTests, testClasses, testFilter, testMethods, testSource, type PestTest } from './phpunit';
import { parse } from './parser';
import { openDoc } from './service';

test('a class and its test answer to each other by name, and the nearest of several wins', () => {
  expect(counterpart('User')).toEqual({ name: 'UserTest', isTest: true });
  expect(counterpart('UserTest')).toEqual({ name: 'User', isTest: false });
  // A class named Test is no test of nothing.
  expect(counterpart('Test')).toEqual({ name: 'TestTest', isTest: true });
  const tests = ['tests/Unit/Model/UserTest.php', 'tests/Unit/Admin/UserTest.php', 'tests/UserTest.php'];
  expect(nearest('src/Model/User.php', tests)).toEqual(['tests/Unit/Model/UserTest.php']);
  expect(nearest('src/Admin/User.php', tests)).toEqual(['tests/Unit/Admin/UserTest.php']);
  // Nothing tells these apart.
  expect(nearest('src/Other/User.php', tests)).toEqual(tests);
  expect(nearest('tests/Unit/Model/UserTest.php', ['src/Model/User.php', 'lib/User.php'])).toEqual(['src/Model/User.php']);
});

test('writes a new test that parses, for PHPUnit and for Pest', () => {
  const phpunit = testSource('UserTest', 'App\\Tests\\Model', false);
  expect(phpunit).toBe('<?php\n\ndeclare(strict_types=1);\n\nnamespace App\\Tests\\Model;\n\nuse PHPUnit\\Framework\\TestCase;\n\n'
    + "final class UserTest extends TestCase\n{\n    public function testUser(): void\n    {\n        self::markTestIncomplete('Not written yet.');\n    }\n}\n");
  expect(testSource('UserTest', undefined, false)).not.toContain('namespace');
  const pest = testSource('UserTest', 'App\\Tests', true);
  expect(pest).toBe("<?php\n\ntest('User')->todo();\n");
  expect([phpunit, pest].map((source) => parse(source).errors)).toEqual([[], []]);
});

test('finds test classes and their test methods', () => {
  const index = new Index();
  const doc = openDoc('file:///tests/A.php', `<?php
namespace App\\Tests;
use PHPUnit\\Framework\\TestCase;
use PHPUnit\\Framework\\Attributes\\Test;
abstract class BaseTest extends TestCase {}
class UserTest extends BaseTest {
    public function testOne() {}
    function TestTwo() {}
    /** @test */
    public function three() {}
    #[Test]
    public function four() {}
    public function helper() {}
    private function testHidden() {}
    public static function testStatic() {}
}
class Helper extends TestCase {}
class NotATest {}
class OddTest extends \\App\\Model {}
`);
  index.set(doc.info);
  // PHPUnit is not indexed, so the name decides.
  const found = testClasses(index, doc.info);
  expect(found.map((cls) => cls.fqn)).toEqual(['App\\Tests\\UserTest', 'App\\Tests\\OddTest']);
  expect(testMethods(doc, found[0]).map((method) => method.name!.name)).toEqual(['testOne', 'TestTwo', 'three', 'four']);

  index.set(openDoc('file:///vendor/TestCase.php', '<?php namespace PHPUnit\\Framework; abstract class TestCase {}').info);
  index.set(openDoc('file:///src/Model.php', '<?php namespace App; class Model {}').info);
  expect(testClasses(index, doc.info).map((cls) => cls.name)).toEqual(['UserTest', 'Helper']);
});

test('builds a filter PHPUnit accepts', () => {
  expect(testFilter(['App\\Tests\\UserTest', 'App\\Tests\\RoleTest::testTitle'])).toBe('^(App.Tests.UserTest::|App.Tests.RoleTest::testTitle( |$))');
});

test('reads how often each statement ran from a Clover report', () => {
  const report = `<?xml version="1.0" encoding="UTF-8"?>
<coverage generated="1"><project timestamp="1">
  <package name="App"><file name="/app/src/A.php"><class name="A"/>
    <line num="5" type="method" name="run" count="2"/><line num="7" type="stmt" count="2"/><line num="9" type="stmt" count="0"/>
  </file></package>
  <file name="/app/src/b.php"><line num="3" type="stmt" count="1"/><metrics loc="4"/></file>
</project></coverage>`;
  expect([...parseClover(report)].map(([file, lines]) => [file, [...lines]])).toEqual([['/app/src/A.php', [[7, 2], [9, 0]]], ['/app/src/b.php', [[3, 1]]]]);
});

test('reads the lines PHPUnit prints with --teamcity', () => {
  expect(parseTeamCity('PHPUnit 12.5.45 by Sebastian Bergmann and contributors.')).toBeUndefined();
  expect(parseTeamCity("##teamcity[testStarted name='testGreetsWith with data set \"hi\"' locationHint='php_qn:///app/tests/GreeterTest.php::\\App\\Tests\\GreeterTest::testGreetsWith with data set \"hi\"' flowId='1']"))
    .toMatchObject({ event: 'testStarted', id: 'App\\Tests\\GreeterTest::testGreetsWith', dataSet: '"hi"' });
  // A finished line names the test without a hint; the data set is in its name.
  expect(parseTeamCity("##teamcity[testFinished name='testGreetsWith with data set #1' duration='1' flowId='1']")?.dataSet).toBe('#1');
  expect(parseTeamCity("##teamcity[testFailed name='testFails' message='Failed asserting that two strings are identical.' details='/app/tests/GreeterTest.php:23|n' duration='3' type='comparisonFailure' actual='|'Hello, Ada!|'' expected='|'Goodbye, |[Ada|]!|'' flowId='1']\r"))
    .toEqual({
      event: 'testFailed', id: undefined,
      attrs: { name: 'testFails', message: 'Failed asserting that two strings are identical.', details: '/app/tests/GreeterTest.php:23\n', duration: '3', type: 'comparisonFailure', actual: "'Hello, Ada!'", expected: "'Goodbye, [Ada]!'", flowId: '1' },
    });
});

// The names below are the ones Pest 5.3 printed for this file with --teamcity.
test('names Pest tests as Pest does', () => {
  const src = `<?php
test('adds numbers', function () {});
it('takes a data set', function (int $n) {})->with([1, 2]);
it('is skipped')->skip();
describe('a group', function () {
    test('inner works', function () {});
    describe('nested', function () {
        it("has 'quotes' and :: in it", function () {});
    });
});
test("$interpolated", function () {});
helper('not a test', function () {});
`;
  const names = (tests: PestTest[]): unknown[] => tests.map((test) => (test.children ? [test.name, names(test.children)] : test.name));
  expect(names(pestTests(openDoc('file:///tests/ExampleTest.php', src).program.body, src))).toEqual([
    'adds numbers', 'it takes a data set', 'it is skipped',
    ['`a group`', ['`a group` → inner works', ['`a group` → `nested`', ['`a group` → `nested` → it has \'quotes\' and :: in it']]]],
  ]);
  const hint = (name: string): string | undefined => parseTeamCity(`##teamcity[testStarted name='x' locationHint='pest_qn://tests/Unit/ExampleTest.php::${name}' flowId='1']`)?.id;
  expect(hint('it takes a data set with data set "(1)"')).toBe('tests/Unit/ExampleTest.php::it takes a data set');
  expect(parseTeamCity('##teamcity[testStarted name=\'x\' locationHint=\'pest_qn://tests/Unit/ExampleTest.php::it takes a data set with data set "(1)"\' flowId=\'1\']')?.dataSet).toBe('"(1)"');
  expect(hint('`a group` → `nested` → it has |\'quotes|\' and :: in it')).toBe('tests/Unit/ExampleTest.php::`a group` → `nested` → it has \'quotes\' and :: in it');
  // Pest was run with each of these filters and ran just the tests named.
  expect(pestFilter(['adds numbers', '`a group`', '`a group` → `nested` → it has \'quotes\' and :: in it']))
    .toBe('::(adds numbers( |$)|`a group` → |`a group` → `nested` → it has \'quotes\' and :: in it( |$))');
  expect(pestFilter(['f(x) is $1.50?'])).toBe('::(f.x. is .1.50.( |$))');
});
