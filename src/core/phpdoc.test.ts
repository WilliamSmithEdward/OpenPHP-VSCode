import { describe, expect, it } from 'vitest';
import { parseDoc, prose } from './phpdoc';

const lines = (...text: string[]): string => text.join('\n');

describe('prose', () => {
  it('keeps a rule under a line from making the line a heading', () => {
    expect(prose(lines('Title', '=====', 'Words.'))).toBe(lines('Title', '', 'Words.'));
    expect(prose(lines('Title', '-----', 'Words.'))).toBe(lines('Title', '', 'Words.'));
    expect(prose(lines('==========', 'my text', '==========', 'Words.'))).toBe(lines('my text', '', 'Words.'));
    expect(prose(lines('Words.', '=', 'More.'))).toBe(lines('Words.', '', 'More.'));
  });

  it('shows a banner and a heading in bold, at the size of the words around them', () => {
    expect(prose('=====my text=======')).toBe('**my text**');
    expect(prose(lines('----- Usage -----', 'Call it.'))).toBe(lines('**Usage**', '', 'Call it.'));
    expect(prose(lines('# Usage', 'Call it.', '## More ##', 'Twice.'))).toBe(lines('**Usage**', '', 'Call it.', '', '**More**', '', 'Twice.'));
  });

  it('leaves Markdown a comment means as it is', () => {
    const text = lines('Does **this** and `that`.', '', '- one', '- two', '', '> quoted', '', 'See <https://example.com> and [here](https://example.com).');
    expect(prose(text)).toBe(text);
    expect(prose('***both***')).toBe('***both***');
  });

  it('leaves code alone, fenced or between pre tags', () => {
    const fenced = lines('Like so:', '```php', '# not a heading', '=====', '$a < $b;', '```');
    expect(prose(fenced)).toBe(fenced);
    expect(prose(lines('Like so:', '<pre>', '$a <b>;', '</pre>', 'Done.'))).toBe(lines('Like so:', '', '```', '$a <b>;', '```', '', 'Done.'));
    expect(prose(lines('```', 'never closed'))).toBe(lines('```', 'never closed', '```'));
  });

  it('gives a table its own paragraph, and one drawn with characters its columns', () => {
    expect(prose(lines('Modes:', '| Mode | Means |', '|------|-------|', '| r    | read  |')))
      .toBe(lines('Modes:', '', '| Mode | Means |', '|------|-------|', '| r    | read  |'));
    expect(prose(lines('Modes:', '+------+-------+', '| Mode | Means |', '+======+=======+', '| r    | read  |', '+------+-------+', 'Done.')))
      .toBe(lines('Modes:', '', '```', '+------+-------+', '| Mode | Means |', '+======+=======+', '| r    | read  |', '+------+-------+', '```', '', 'Done.'));
  });

  it('writes HTML and inline tags as Markdown', () => {
    expect(prose('A <b>bold</b>, <i>slanted</i> <code>$x < 1</code> word.<br>Next.')).toBe(lines('A **bold**, *slanted* `$x < 1` word.  ', 'Next.'));
    expect(prose('<ul><li>one</li><li>two</li></ul>')).toBe(lines('- one', '', '- two'));
    expect(prose('See {@see Foo::bar()}, {@link https://example.com the site} and {@link https://example.com}. {@inheritDoc}'))
      .toBe('See `Foo::bar()`, [the site](https://example.com) and [https://example.com](https://example.com).');
  });

  it('leaves no angle bracket to be taken for a tag', () => {
    expect(prose('Returns array<int, string> or <option=value>, as `array<int>` says.')).toBe('Returns array&lt;int, string> or &lt;option=value>, as `array<int>` says.');
  });

  it('reads multiple block tags written on one line', () => {
    const parsed = parseDoc('/** @param int $a @return string @deprecated use bar */');
    expect(parsed.params.get('$a')).toBe('int');
    expect(parsed.returns).toBe('string');
    expect(parsed.deprecated).toBe(true);
    expect(parsed.notes.deprecated).toBe('use bar');
  });

  it('reads tab-aligned @param and @return tags', () => {
    const parsed = parseDoc('/**\n * @param string\t$name\tUser name\n * @return int\tCount\n */');
    expect(parsed.params.get('$name')).toBe('string');
    expect(parsed.notes.params?.['$name']).toBe('User name');
    expect(parsed.returns).toBe('int');
  });

  it('reads union and intersection types with spaces around | and &', () => {
    const parsed = parseDoc('/**\n * @param int | string $id Identifier\n * @param Foo & Bar $both Both\n * @return User | null The user\n */');
    expect(parsed.params.get('$id')).toBe('int|string');
    expect(parsed.notes.params?.['$id']).toBe('Identifier');
    expect(parsed.params.get('$both')).toBe('Foo&Bar');
    expect(parsed.returns).toBe('User|null');
    expect(parsed.notes.returns).toBe('The user');
  });

  it('handles adversarial banner, heading, table-rule, inline tags, and @method inputs in linear time', () => {
    const start = performance.now();
    prose(`${'='.repeat(5000)}a\n# ${' '.repeat(20000)}\n${' '.repeat(20000)}!`);
    prose(`{@link https://a${' '.repeat(20000)}\n{@see a${' '.repeat(20000)}\n${'<code>'.repeat(10000)}`);
    parseDoc(`/**\n * @method a${' '.repeat(20000)}b\n */`);
    expect(performance.now() - start).toBeLessThan(200);
  });

  it('parses @method with DNF return types and nested callable parameter parens', () => {
    const parsed = parseDoc('/**\n * @method (Foo&Bar)|null filter(callable(int): bool $fn, array $opts = array())\n */');
    expect(parsed.methods).toHaveLength(1);
    expect(parsed.methods[0].name).toBe('filter');
    expect(parsed.methods[0].type).toBe('(Foo&Bar)|null');
    expect(parsed.methods[0].params).toEqual([
      { name: '$fn', type: 'callable(int): bool' },
      { name: '$opts', type: 'array' },
    ]);
  });
});
