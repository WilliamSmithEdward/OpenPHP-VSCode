/**
 * Pure schema extraction, formatting, and validation for OpenPHP's Settings page.
 * Driven directly from package.json's contributes.configuration so the UI stays in
 * sync with every setting automatically.
 */

export type SettingKind = 'boolean' | 'enum' | 'integer' | 'string' | 'array' | 'object';

export interface SettingSchema {
  /** Full VS Code key, e.g. `openphp.inlayHints.closingBraces`. */
  key: string;
  /** Key without the `openphp.` prefix, e.g. `inlayHints.closingBraces`. */
  subKey: string;
  /** Human-readable title, e.g. `Inlay Hints: Closing Braces`. */
  title: string;
  /** Localized description from the manifest. */
  description: string;
  kind: SettingKind;
  defaultValue: unknown;
  enumValues?: string[];
  enumItemLabels?: string[];
  enumDescriptions?: string[];
  minimum?: number;
  maximum?: number;
  pattern?: string;
  patternErrorMessage?: string;
  itemPattern?: string;
  valueEnum?: string[];
  order: number;
}

export interface SettingSection {
  id: string;
  title: string;
  settings: SettingSchema[];
}

interface RawProperty {
  type?: string;
  default?: unknown;
  description?: string;
  markdownDescription?: string;
  enum?: unknown[];
  enumItemLabels?: unknown[];
  enumDescriptions?: unknown[];
  minimum?: number;
  maximum?: number;
  pattern?: string;
  patternErrorMessage?: string;
  order?: number;
  items?: { type?: string; pattern?: string };
  additionalProperties?: { type?: string; enum?: unknown[] };
}

interface RawSection {
  title?: string;
  properties?: Record<string, RawProperty>;
}

const ACRONYMS: Record<string, string> = {
  php: 'PHP',
  phpstan: 'PHPStan',
  phpcs: 'PHPCS',
  phpcbf: 'phpcbf',
  phpunit: 'PHPUnit',
  phpCsFixer: 'PHP CS Fixer',
  html: 'HTML',
  css: 'CSS',
  todo: 'TODO',
  psr: 'PSR',
  url: 'URL',
  api: 'API',
  ide: 'IDE',
  mcp: 'MCP',
};

function humanizeSegment(segment: string): string {
  if (ACRONYMS[segment]) {
    return ACRONYMS[segment];
  }
  const words = segment.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[\s_-]+/).filter(Boolean);
  return words.map((word) => {
    const lower = word.toLowerCase();
    if (ACRONYMS[lower]) {
      return ACRONYMS[lower];
    }
    return word[0].toUpperCase() + word.slice(1);
  }).join(' ');
}

/** Turns `openphp.inlayHints.closingBraces` into `Inlay Hints: Closing Braces`. */
export function settingTitle(key: string): string {
  const trimmed = key.startsWith('openphp.') ? key.slice('openphp.'.length) : key;
  const parts = trimmed.split('.').filter(Boolean);
  if (parts.length === 0) {
    return key;
  }
  if (parts.length === 1) {
    return humanizeSegment(parts[0]);
  }
  return `${humanizeSegment(parts[0])}: ${parts.slice(1).map(humanizeSegment).join(' ')}`;
}

function sectionId(title: string, index: number): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug || `section-${index}`;
}

function classify(raw: RawProperty): SettingKind {
  if (Array.isArray(raw.enum) && raw.enum.length > 0) {
    return 'enum';
  }
  switch (raw.type) {
    case 'boolean':
      return 'boolean';
    case 'integer':
    case 'number':
      return 'integer';
    case 'array':
      return 'array';
    case 'object':
      return 'object';
    default:
      return 'string';
  }
}

/** Extracts ordered configuration sections from `extension.packageJSON.contributes.configuration`. */
export function extractSections(configuration: unknown): SettingSection[] {
  const list: RawSection[] = Array.isArray(configuration)
    ? configuration
    : configuration && typeof configuration === 'object'
      ? [configuration as RawSection]
      : [];

  const sections: SettingSection[] = [];
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || typeof raw !== 'object' || !raw.properties) {
      continue;
    }
    const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : `Section ${i + 1}`;
    const settings: SettingSchema[] = [];
    let fallbackOrder = 0;
    for (const [key, prop] of Object.entries(raw.properties)) {
      if (!key.startsWith('openphp.') || !prop || typeof prop !== 'object') {
        continue;
      }
      const kind = classify(prop);
      const enumValues = Array.isArray(prop.enum) ? prop.enum.map(String) : undefined;
      const enumItemLabels = Array.isArray(prop.enumItemLabels) ? prop.enumItemLabels.map(String) : undefined;
      const enumDescriptions = Array.isArray(prop.enumDescriptions) ? prop.enumDescriptions.map(String) : undefined;
      const valueEnum = Array.isArray(prop.additionalProperties?.enum)
        ? prop.additionalProperties.enum.map(String)
        : undefined;
      settings.push({
        key,
        subKey: key.slice('openphp.'.length),
        title: settingTitle(key),
        description: typeof prop.markdownDescription === 'string'
          ? prop.markdownDescription
          : typeof prop.description === 'string'
            ? prop.description
            : '',
        kind,
        defaultValue: prop.default,
        enumValues,
        enumItemLabels,
        enumDescriptions,
        minimum: typeof prop.minimum === 'number' ? prop.minimum : undefined,
        maximum: typeof prop.maximum === 'number' ? prop.maximum : undefined,
        pattern: typeof prop.pattern === 'string' ? prop.pattern : undefined,
        patternErrorMessage: typeof prop.patternErrorMessage === 'string' ? prop.patternErrorMessage : undefined,
        itemPattern: typeof prop.items?.pattern === 'string' ? prop.items.pattern : undefined,
        valueEnum,
        order: typeof prop.order === 'number' ? prop.order : 1000 + fallbackOrder,
      });
      fallbackOrder++;
    }
    settings.sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
    if (settings.length > 0) {
      sections.push({ id: sectionId(title, i), title, settings });
    }
  }
  return sections;
}

/** Deep equality for VS Code setting values (primitives, string arrays, flat objects). */
export function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => valuesEqual(item, b[idx]));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const aEntries = Object.entries(a as Record<string, unknown>);
    const bObj = b as Record<string, unknown>;
    if (aEntries.length !== Object.keys(bObj).length) {
      return false;
    }
    return aEntries.every(([k, v]) => Object.prototype.hasOwnProperty.call(bObj, k) && valuesEqual(v, bObj[k]));
  }
  return false;
}

/** Validates and normalizes an incoming value from the Settings webview against its schema. */
export function coerceSettingValue(
  schema: SettingSchema,
  raw: unknown,
): { ok: true; value: unknown } | { ok: false; error: string } {
  switch (schema.kind) {
    case 'boolean':
      return typeof raw === 'boolean' ? { ok: true, value: raw } : { ok: false, error: 'Expected boolean' };
    case 'enum':
      if (typeof raw !== 'string' || !schema.enumValues?.includes(raw)) {
        return { ok: false, error: 'Invalid option' };
      }
      return { ok: true, value: raw };
    case 'integer': {
      const n = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
      if (!Number.isFinite(n) || !Number.isInteger(n)) {
        return { ok: false, error: 'Expected integer' };
      }
      if (schema.minimum !== undefined && n < schema.minimum) {
        return { ok: false, error: `Must be at least ${schema.minimum}` };
      }
      if (schema.maximum !== undefined && n > schema.maximum) {
        return { ok: false, error: `Must be at most ${schema.maximum}` };
      }
      return { ok: true, value: n };
    }
    case 'string': {
      if (typeof raw !== 'string') {
        return { ok: false, error: 'Expected string' };
      }
      if (schema.pattern) {
        const re = new RegExp(schema.pattern);
        if (!re.test(raw)) {
          return { ok: false, error: schema.patternErrorMessage || 'Invalid format' };
        }
      }
      return { ok: true, value: raw };
    }
    case 'array': {
      if (!Array.isArray(raw)) {
        return { ok: false, error: 'Expected list of strings' };
      }
      const list = raw.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
      if (schema.itemPattern) {
        const re = new RegExp(schema.itemPattern);
        const bad = list.find((item) => !re.test(item));
        if (bad !== undefined) {
          return { ok: false, error: `Invalid item: ${bad}` };
        }
      }
      return { ok: true, value: list };
    }
    case 'object': {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return { ok: false, error: 'Expected key-value map' };
      }
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const key = k.trim();
        if (!key) {
          continue;
        }
        if (typeof v !== 'string') {
          return { ok: false, error: `Invalid value for ${key}` };
        }
        if (schema.valueEnum && !schema.valueEnum.includes(v)) {
          return { ok: false, error: `Invalid severity for ${key}` };
        }
        clean[key] = v;
      }
      return { ok: true, value: clean };
    }
  }
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
