import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { coerceSettingValue, escapeHtml, extractSections, settingTitle, valuesEqual } from './settings';

describe('settings core helpers', () => {
  it('formats acronyms and camelCase segments into readable titles', () => {
    expect(settingTitle('openphp.inlayHints.closingBraces')).toBe('Inlay Hints: Closing Braces');
    expect(settingTitle('openphp.phpCsFixer.command')).toBe('PHP CS Fixer: Command');
    expect(settingTitle('openphp.phpcbf.command')).toBe('phpcbf: Command');
    expect(settingTitle('openphp.phpstan.run')).toBe('PHPStan: Run');
    expect(settingTitle('openphp.format.html')).toBe('Format: HTML');
    expect(settingTitle('openphp.todo.keywords')).toBe('TODO: Keywords');
    expect(settingTitle('openphp.php.executable')).toBe('PHP: Executable');
    expect(settingTitle('openphp.mcp.enabled')).toBe('MCP: Enabled');
  });

  it('extracts every OpenPHP configuration section from package.json', () => {
    const manifest = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
    const sections = extractSections(manifest.contributes.configuration);
    expect(sections.length).toBeGreaterThanOrEqual(7);
    const allKeys = sections.flatMap((s) => s.settings.map((x) => x.key));
    expect(allKeys).toContain('openphp.inlayHints.closingBraces');
    expect(allKeys).toContain('openphp.diagnostics.severity');
    expect(allKeys).toContain('openphp.format.preset');
    expect(allKeys).toContain('openphp.index.exclude');
    expect(allKeys).toContain('openphp.mcp.enabled');
    const severity = sections.flatMap((s) => s.settings).find((x) => x.key === 'openphp.diagnostics.severity');
    expect(severity?.kind).toBe('object');
    expect(severity?.valueEnum).toEqual(['error', 'warning', 'information', 'hint', 'off']);
  });

  it('compares nested arrays and flat objects cleanly', () => {
    expect(valuesEqual(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(valuesEqual(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(valuesEqual({ a: 'off', b: 'hint' }, { b: 'hint', a: 'off' })).toBe(true);
    expect(valuesEqual({ a: 'off' }, { a: 'warning' })).toBe(false);
  });

  it('validates and coerces setting values against schema', () => {
    const intSchema = {
      key: 'openphp.format.wrapAt',
      subKey: 'format.wrapAt',
      title: 'Format: Wrap At',
      description: '',
      kind: 'integer' as const,
      defaultValue: 0,
      minimum: 0,
      maximum: 400,
      order: 0,
    };
    expect(coerceSettingValue(intSchema, '120')).toEqual({ ok: true, value: 120 });
    expect(coerceSettingValue(intSchema, -1).ok).toBe(false);
    expect(coerceSettingValue(intSchema, 12.5).ok).toBe(false);

    const arrSchema = {
      key: 'openphp.todo.keywords',
      subKey: 'todo.keywords',
      title: 'TODO: Keywords',
      description: '',
      kind: 'array' as const,
      defaultValue: ['TODO'],
      itemPattern: '^\\w+$',
      order: 0,
    };
    expect(coerceSettingValue(arrSchema, ['TODO', ' FIXME ', ''])).toEqual({ ok: true, value: ['TODO', 'FIXME'] });
    expect(coerceSettingValue(arrSchema, ['BAD KEY!']).ok).toBe(false);

    const objSchema = {
      key: 'openphp.diagnostics.severity',
      subKey: 'diagnostics.severity',
      title: 'Diagnostics: Severity',
      description: '',
      kind: 'object' as const,
      defaultValue: {},
      valueEnum: ['error', 'warning', 'information', 'hint', 'off'],
      order: 0,
    };
    expect(coerceSettingValue(objSchema, { 'unused-import': 'off', ' ': 'error' })).toEqual({
      ok: true,
      value: { 'unused-import': 'off' },
    });
    expect(coerceSettingValue(objSchema, { 'unused-import': 'bogus' }).ok).toBe(false);

    const strSchema = {
      key: 'openphp.php.version',
      subKey: 'php.version',
      title: 'PHP: Version',
      description: '',
      kind: 'string' as const,
      defaultValue: '',
      pattern: '^(\\d+\\.\\d+)?$',
      patternErrorMessage: 'Use major.minor, e.g. 8.3',
      order: 0,
    };
    expect(coerceSettingValue(strSchema, '8.4')).toEqual({ ok: true, value: '8.4' });
    expect(coerceSettingValue(strSchema, 'php8.4')).toEqual({ ok: false, error: 'Use major.minor, e.g. 8.3' });
  });

  it('escapes HTML characters', () => {
    expect(escapeHtml(`<script>"a"&'b'</script>`)).toBe('&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;');
  });
});
