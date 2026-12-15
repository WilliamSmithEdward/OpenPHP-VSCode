/**
 * The code generations an ide.json declares: a named template that asks for
 * a class name and a few parameters, then writes files from stubs. This file
 * reads the entries and fills the templates; asking and writing are the
 * editor's (src/codegen.ts).
 *
 * The format leaves some things open, and they are settled here the way its
 * own examples read: the full class name is the file's namespace, then the
 * folders typed, then the class with its suffix; a file goes in its folder
 * and the folders typed; and the filters are the four the examples use.
 */

export type ParameterType = 'string' | 'calculated' | 'checkbox' | 'class' | 'eloquent_class' | 'combobox';

export interface Parameter {
  id: string;
  name: string;
  type: ParameterType;
  variable: string;
  optional: boolean;
  defaultValue?: string;
  template?: string;
  hidden?: boolean;
  /** A combo box's choices: value to label. */
  options?: Record<string, string>;
}

export interface GeneratedFile {
  name?: string;
  directory?: string;
  appNamespace?: string;
  baseClass?: string;
  fallbackBaseClass?: string;
  stub?: { path: string; fallbackPath?: string; parameters: Record<string, string> };
}

export type InputFilter = 'classNameWithNamespace' | 'className' | 'migration' | 'custom';

export interface Generation {
  id: string;
  name: string;
  classSuffix?: string;
  inputFilter: InputFilter;
  /** What the name typed must look like. */
  pattern: RegExp;
  parameters: Parameter[];
  files: GeneratedFile[];
}

const TYPES = new Set<string>(['string', 'calculated', 'checkbox', 'class', 'eloquent_class', 'combobox']);
const FILTERS: Record<string, RegExp> = {
  classNameWithNamespace: /^[A-Za-z_]\w*([/\\][A-Za-z_]\w*)*$/,
  className: /^[A-Za-z_]\w*$/,
  migration: /^[a-z0-9_]+$/,
};

const text = (value: unknown): string | undefined => (typeof value === 'string' && value.length > 0 && value.length < 500 ? value : undefined);
const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
/** A variable's name as `${...}` writes it. */
const VARIABLE = /^[A-Za-z_]\w*$/;

/** The code generations of an ide.json's `codeGenerations`; anything not shaped as the format says is dropped. */
export function readGenerations(value: unknown): Generation[] {
  const out: Generation[] = [];
  for (const raw of Array.isArray(value) ? value.slice(0, 200) : []) {
    const entry = record(raw);
    const id = text(entry?.id);
    const name = text(entry?.name);
    if (!entry || !id || !name) {
      continue;
    }
    const rawFilter = text(entry.inputFilter) ?? 'classNameWithNamespace';
    let inputFilter: InputFilter = Object.prototype.hasOwnProperty.call(FILTERS, rawFilter) ? rawFilter as InputFilter : 'classNameWithNamespace';
    let pattern = FILTERS[inputFilter];
    if (text(entry.regex)) {
      try {
        pattern = new RegExp(text(entry.regex)!);
        inputFilter = 'custom';
      } catch {
        continue;
      }
    }
    const parameters = (Array.isArray(entry.parameters) ? entry.parameters : []).flatMap((item): Parameter[] => {
      const parameter = record(item);
      const type = text(parameter?.type) === 'comboBox' ? 'combobox' : text(parameter?.type);
      const variable = text(parameter?.variable);
      if (!parameter || !text(parameter.id) || !text(parameter.name) || !type || !TYPES.has(type) || !variable || !VARIABLE.test(variable)) {
        return [];
      }
      const options = record(parameter.options);
      const choices = options ? Object.fromEntries(Object.entries(options).filter(([, label]) => typeof label === 'string')) as Record<string, string> : undefined;
      if (type === 'combobox' && Object.keys(choices ?? {}).length < 2) {
        return [];
      }
      return [{
        id: text(parameter.id)!, name: text(parameter.name)!, type: type as ParameterType, variable, optional: parameter.optional !== false,
        defaultValue: text(parameter.defaultValue), template: text(parameter.template), hidden: parameter.hidden === true, options: choices,
      }];
    });
    const files = (Array.isArray(entry.files) ? entry.files : []).flatMap((item): GeneratedFile[] => {
      const file = record(item);
      if (!file) {
        return [];
      }
      const template = record(file.template);
      const map = record(template?.parameters);
      const safeStubPath = (value: string | undefined): string | undefined =>
        value && !value.includes('\\') && !value.includes(':') && !value.split('/').includes('..') ? value : undefined;
      const stubPath = safeStubPath(text(template?.path));
      return [{
        name: text(file.name), directory: text(file.directory), appNamespace: text(file.appNamespace),
        baseClass: text(file.baseClass), fallbackBaseClass: text(file.fallbackBaseClass),
        stub: stubPath ? {
          path: stubPath, fallbackPath: safeStubPath(text(template!.fallbackPath)),
          parameters: Object.fromEntries(Object.entries(map ?? {}).filter(([, expression]) => typeof expression === 'string')) as Record<string, string>,
        } : undefined,
      }];
    });
    out.push({ id, name, classSuffix: text(entry.classSuffix), inputFilter, pattern, parameters, files });
  }
  return out;
}

const segments = (name: string): string[] => name.replace(/^\\+/, '').split(/[\\/]/).filter(Boolean);

/** An English noun's plural, by the common rules: `post` is `posts`, `category` `categories`, `box` `boxes`. */
function plural(word: string): string {
  if (/[^aeiou]y$/i.test(word)) {
    return `${word.slice(0, -1)}ies`;
  }
  return /(s|x|z|ch|sh)$/i.test(word) ? `${word}es` : `${word}s`;
}

/** The filters a template's `${VAR|filter}` applies, left to right. */
const APPLY: Record<string, (value: string) => string> = {
  className: (value) => segments(value).pop() ?? '',
  namespace: (value) => segments(value).slice(0, -1).join('\\'),
  snakeCase: (value) => value.replace(/([a-z\d])([A-Z])/g, '$1_$2').replace(/[-\s]+/g, '_').toLowerCase(),
  plural: (value) => value.replace(/([A-Za-z]+)$/, (word) => plural(word)),
};

/**
 * A template with each `${VAR}` or `${VAR|filter|...}` replaced by its value. A variable with no value, or a filter
 * the format's examples do not use, leaves the whole template unfilled: undefined, so nothing half-made is written.
 */
export function fill(template: string, values: Readonly<Record<string, string>>): string | undefined {
  let failed = false;
  const out = template.replace(/\$\{([A-Za-z_]\w*)((?:\|\w+)*)\}/g, (_, name: string, filters: string) => {
    let value: string | undefined = Object.hasOwn(values, name) ? values[name] : undefined;
    for (const filter of filters.split('|').filter(Boolean)) {
      value = value !== undefined && Object.hasOwn(APPLY, filter) ? APPLY[filter](value) : undefined;
    }
    if (value === undefined) {
      failed = true;
      return '';
    }
    return value;
  });
  return failed ? undefined : out;
}

/** What a generation makes of the name typed, for one of its files: where the file goes and the values its templates read. */
export interface Planned {
  /** From the project's root, with `/`. */
  path: string;
  values: Record<string, string>;
}

/**
 * Where a file goes and what its stub is filled with. `typed` is the name given, `Admin/Report`; `parameters` the
 * values asked for, by variable; `base` the base class when the project has it, and whether it is an interface.
 */
export function plan(generation: Generation, file: GeneratedFile, typed: string, parameters: Readonly<Record<string, string>>,
  base?: { fqn: string; isInterface: boolean }): Planned | undefined {
  const parts = segments(typed);
  const suffix = generation.classSuffix ?? '';
  if (parts.length === 0) {
    return undefined;
  }
  const last = parts[parts.length - 1];
  parts[parts.length - 1] = suffix && !last.endsWith(suffix) ? last + suffix : last;
  const short = base?.fqn.replace(/^\\/, '').split('\\').pop();
  const values: Record<string, string> = {
    ...parameters,
    INPUT_CLASS: parts.join('/'),
    INPUT_FQN: [...segments(file.appNamespace ?? ''), ...parts].join('\\'),
    BASE_FQN: short ?? '',
    BASE_EXTENDS_STRING: base ? ` ${base.isInterface ? 'implements' : 'extends'} ${short}` : '',
    USES: base ? `\nuse ${base.fqn.replace(/^\\/, '')};\n` : '',
  };
  const name = fill(file.name ?? '${INPUT_CLASS|className}.php', values);
  if (!name || /[\\/:]|^\.\.?$/.test(name)) {
    return undefined;
  }
  // A file stays inside the project: no folder written or typed may climb out of it or name a drive.
  const folders = [...segments(file.directory ?? ''), ...parts.slice(0, -1)];
  if (folders.some((folder) => folder === '..' || folder === '.' || folder.includes(':'))) {
    return undefined;
  }
  return { path: [...folders, name].join('/'), values };
}

/** A stub with each of its literal placeholders replaced by its template's value; undefined when a value cannot be made. */
export function fillStub(stub: string, parameters: Readonly<Record<string, string>>, values: Readonly<Record<string, string>>): string | undefined {
  let out = stub;
  for (const [placeholder, expression] of Object.entries(parameters)) {
    const value = fill(expression, values);
    if (value === undefined) {
      return undefined;
    }
    out = out.split(placeholder).join(value);
  }
  return out;
}
