import { expect, test } from 'vitest';
import { matches, readDataStrings, readIdeJson } from './idejson';

const FILE = JSON.stringify({
  $schema: 'https://example.test/schema.json',
  completions: [
    {
      complete: 'configKey',
      options: { prefix: 'database.connections' },
      condition: [
        { methodNames: ['connection'], classFqn: ['\\Acme\\Db'], parameters: [1] },
        { functionNames: ['db'], place: 'parameter' },
        { methodNames: ['ignored'], place: 'nowhere', classFqn: ['Acme\\Db'] },
        { methodNames: ['nameless'] },
      ],
    },
    { complete: 'staticStrings', options: { strings: ['small', 'large', 7] }, condition: [{ newClassParentFqn: ['Acme\\Widget'], parameterNames: ['size'] }] },
    { complete: 'noSuchKind', condition: [{ functionNames: ['f'] }] },
    { complete: 'directoryFiles', options: { directory: '/public/icons', suffixToClear: '.svg', recursive: false }, condition: [{ functionNames: ['icon'] }] },
    'not an entry',
  ],
  blade: { directives: [{ name: 'role', prefix: "'", suffix: "'" }, { name: 'endrole' }, { name: 'bad name' }] },
});

test('reads the completions placed at an argument, of the kinds OpenPHP lists, and the Blade directives', () => {
  const file = readIdeJson(FILE);
  expect(file.completions.map((entry) => entry.complete)).toEqual(['configKey', 'staticStrings', 'directoryFiles']);
  const [config, sizes, icons] = file.completions;
  expect(config.prefix).toBe('database.connections');
  // A place the format does not have and the method with no class are left out.
  expect(config.conditions).toEqual([{ methodNames: ['connection'], classFqn: ['acme\\db'], parameters: [1] }, { functionNames: ['db'] }]);
  expect(sizes.strings).toEqual(['small', 'large']);
  expect(icons).toMatchObject({ directories: ['/public/icons'], suffix: '.svg', recursive: false });
  expect(file.directives).toEqual([{ name: 'role', snippet: "role('$1')" }, { name: 'endrole', snippet: 'endrole' }]);
  expect(readIdeJson('{ not json')).toEqual({ completions: [], directives: [] });
  expect(readIdeJson('[1, 2]')).toEqual({ completions: [], directives: [] });
});

test('reads asset paths, and the strings of a data file: an array, or the keys of an object', () => {
  const file = readIdeJson(JSON.stringify({ completions: [
    { complete: 'assetPath', condition: [{ functionNames: ['asset'] }] },
    { complete: 'staticStrings', options: { dataFile: 'sizes.json' }, condition: [{ functionNames: ['size'] }] },
  ] }));
  expect(file.completions.map((entry) => entry.complete)).toEqual(['assetPath', 'staticStrings']);
  expect(file.completions[1].dataFile).toBe('sizes.json');
  expect(readDataStrings('["small", 3, "large"]')).toEqual(['small', 'large']);
  expect(readDataStrings('{"small": {"file": "a.php"}, "large": {}}')).toEqual(['small', 'large']);
  expect(readDataStrings('"one"')).toEqual([]);
  expect(readDataStrings('{ not json')).toEqual([]);
});

test("matches a condition against the call a string is passed to", () => {
  const [config, sizes] = readIdeJson(FILE).completions;
  const method = { start: 0, typed: '', position: 1, method: 'Connection', classes: ['Acme\\Db'], parents: [] };
  expect(matches(config.conditions[0], method)).toBe(true);
  expect(matches(config.conditions[0], { ...method, position: 2 })).toBe(false);
  expect(matches(config.conditions[0], { ...method, classes: ['Acme\\Other'] })).toBe(false);
  expect(matches(config.conditions[1], { start: 0, typed: '', position: 3, function: 'App\\db' })).toBe(true);
  expect(matches(config.conditions[1], method)).toBe(false);
  const made = { start: 0, typed: '', position: 2, parameter: 'size', constructs: true, classes: ['Acme\\Button'], parents: ['Acme\\Widget'] };
  expect(matches(sizes.conditions[0], made)).toBe(true);
  expect(matches(sizes.conditions[0], { ...made, parameter: 'label' })).toBe(false);
  expect(matches(sizes.conditions[0], { ...made, constructs: undefined, method: 'make' })).toBe(false);
  // The string itself is the argument, not something in an array given as it.
  expect(matches(sizes.conditions[0], { ...made, array: { depth: 1, key: false, keyed: false } })).toBe(false);
});

test('matches a place in an array argument', () => {
  const place = (where: string, keys?: string[]) =>
    readIdeJson(JSON.stringify({ completions: [{ complete: 'viewName', condition: [{ functionNames: ['f'], place: where, keys }] }] })).completions[0].conditions[0];
  const call = { start: 0, typed: '', position: 1, function: 'f' };
  const listed = { ...call, array: { depth: 1 as const, key: false, keyed: false } };
  const key = { ...call, array: { depth: 1 as const, key: true, keyed: true } };
  const value = { ...call, array: { depth: 1 as const, key: false, keyed: true, under: 'rule' } };
  const inner = { ...call, array: { depth: 2 as const, key: false, keyed: false, under: 'name' } };
  const innerKey = { ...call, array: { depth: 2 as const, key: true, keyed: true } };
  const table: [string, string[] | undefined, boolean[]][] = [
    // listed, key, value, inner, innerKey, and the argument itself
    ['arrayKey', undefined, [true, true, false, false, false, false]],
    ['arrayOnlyKey', undefined, [false, true, false, false, false, false]],
    ['arrayValue', undefined, [true, false, true, false, false, false]],
    ['arrayValueWithKey', undefined, [false, false, true, false, false, false]],
    ['arrayValueWithKey', ['other'], [false, false, false, false, false, false]],
    ['arrayValueWithKeyArray', ['name'], [false, false, false, true, false, false]],
    ['arrayInArrayKey', undefined, [false, false, false, true, true, false]],
    ['arrayInArrayOnlyKey', undefined, [false, false, false, false, true, false]],
    ['arrayInArrayValue', undefined, [false, false, false, true, false, false]],
    ['parameter', undefined, [false, false, false, false, false, true]],
  ];
  for (const [where, keys, expected] of table) {
    expect([listed, key, value, inner, innerKey, call].map((at) => matches(place(where, keys), at)), `${where} ${keys ?? ''}`).toEqual(expected);
  }
});

test("matches a place in what a method returns, by the method's name and its class's parents", () => {
  const conditions = readIdeJson(JSON.stringify({ completions: [{ complete: 'viewName', condition: [
    { methodNames: ['view'], place: 'returnString' },
    { methodNames: ['rules'], classParentFqn: ['\\Acme\\Request'], place: 'returnInArrayValueWithKey', keys: ['name'] },
    { methodNames: ['casts'], functionNames: ['ignored'], place: 'returnArrayValue' },
  ] }] })).completions[0].conditions;
  expect(conditions[2]).toEqual({ place: 'returnArrayValue', methodNames: ['casts'] });
  const returned = { start: 0, typed: '', position: 0, method: 'view', returned: true, classes: ['App\\Page'], parents: [] };
  expect(matches(conditions[0], returned)).toBe(true);
  expect(matches(conditions[0], { ...returned, method: 'other' })).toBe(false);
  expect(matches(conditions[0], { ...returned, returned: undefined, function: 'view' })).toBe(false);
  expect(matches(conditions[0], { ...returned, array: { depth: 1, key: false, keyed: false } })).toBe(false);
  const rule = { ...returned, method: 'rules', parents: ['Acme\\Request'], array: { depth: 2 as const, key: false, keyed: false, under: 'name' } };
  expect(matches(conditions[1], rule)).toBe(true);
  expect(matches(conditions[1], { ...rule, parents: [] })).toBe(false);
  expect(matches(conditions[1], { ...rule, array: { ...rule.array, under: 'email' } })).toBe(false);
  // An argument's place never takes a returned string.
  const argument = readIdeJson(JSON.stringify({ completions: [{ complete: 'viewName', condition: [{ methodNames: ['view'], classNames: ['Page'] }] }] })).completions[0].conditions[0];
  expect(matches(argument, returned)).toBe(false);
});
