/**
 * `ide.json`: a file a Laravel package or project ships to say which strings
 * name what, such as the first argument of its `Config::getString()` naming a
 * config key. OpenPHP reads the completions placed at a call's argument, for
 * the kinds of name it can list, and the Blade directives a package adds. The
 * rest of the format is left alone. The file is a package's data: anything
 * not shaped as the format says is dropped, never trusted.
 */
import { readGenerations, type Generation } from './codegen';
import type { Index } from './index';
import type { StringArgument } from './service';
import type { Sym } from './symbols';

/**
 * Laravel's validation rules as a rule string writes them, each with the parameters its documentation names
 * (Laravel 12, "Available Validation Rules"). `Rule::anyOf` is a class, not a string, and is left out.
 */
export const VALIDATION_RULES: [string, string?][] = [
  ['accepted'], ['accepted_if', 'anotherfield,value'], ['active_url'], ['after', 'date'], ['after_or_equal', 'date'], ['alpha'], ['alpha_dash'],
  ['alpha_num'], ['array'], ['ascii'], ['bail'], ['before', 'date'], ['before_or_equal', 'date'], ['between', 'min,max'], ['boolean'], ['confirmed'],
  ['contains', 'foo,bar'], ['doesnt_contain', 'foo,bar'], ['current_password'], ['date'], ['date_equals', 'date'], ['date_format', 'format'],
  ['decimal', 'min,max'], ['declined'], ['declined_if', 'anotherfield,value'], ['different', 'field'], ['digits', 'value'],
  ['digits_between', 'min,max'], ['dimensions'], ['distinct'], ['doesnt_start_with', 'foo,bar'], ['doesnt_end_with', 'foo,bar'], ['email'],
  ['encoding', 'encoding_type'], ['ends_with', 'foo,bar'], ['enum'], ['exclude'], ['exclude_if', 'anotherfield,value'],
  ['exclude_unless', 'anotherfield,value'], ['exclude_with', 'anotherfield'], ['exclude_without', 'anotherfield'], ['exists', 'table,column'],
  ['extensions', 'foo,bar'], ['file'], ['filled'], ['gt', 'field'], ['gte', 'field'], ['hex_color'], ['image'], ['in', 'foo,bar'],
  ['in_array', 'anotherfield.*'], ['in_array_keys', 'value.*'], ['integer'], ['ip'], ['ipv4'], ['ipv6'], ['json'], ['lt', 'field'], ['lte', 'field'],
  ['lowercase'], ['list'], ['mac_address'], ['max', 'value'], ['max_digits', 'value'], ['mimetypes', 'text/plain'], ['mimes', 'foo,bar'],
  ['min', 'value'], ['min_digits', 'value'], ['multiple_of', 'value'], ['missing'], ['missing_if', 'anotherfield,value'],
  ['missing_unless', 'anotherfield,value'], ['missing_with', 'foo,bar'], ['missing_with_all', 'foo,bar'], ['not_in', 'foo,bar'],
  ['not_regex', 'pattern'], ['nullable'], ['numeric'], ['present'], ['present_if', 'anotherfield,value'], ['present_unless', 'anotherfield,value'],
  ['present_with', 'foo,bar'], ['present_with_all', 'foo,bar'], ['prohibited'], ['prohibited_if', 'anotherfield,value'],
  ['prohibited_if_accepted', 'anotherfield'], ['prohibited_if_declined', 'anotherfield'], ['prohibited_unless', 'anotherfield,value'],
  ['prohibits', 'anotherfield'], ['regex', 'pattern'], ['required'], ['required_if', 'anotherfield,value'], ['required_if_accepted', 'anotherfield'],
  ['required_if_declined', 'anotherfield'], ['required_unless', 'anotherfield,value'], ['required_with', 'foo,bar'],
  ['required_with_all', 'foo,bar'], ['required_without', 'foo,bar'], ['required_without_all', 'foo,bar'], ['required_array_keys', 'foo,bar'],
  ['same', 'field'], ['size', 'value'], ['sometimes'], ['starts_with', 'foo,bar'], ['string'], ['timezone'], ['unique', 'table,column'],
  ['uppercase'], ['url'], ['ulid'], ['uuid'],
];

/** The middleware aliases Laravel defines itself (Laravel 12, "Middleware Aliases"); a project's own are read from its code. */
export const MIDDLEWARE_ALIASES = ['auth', 'auth.basic', 'auth.session', 'cache.headers', 'can', 'guest', 'password.confirm', 'precognitive', 'signed',
  'subscribed', 'throttle', 'verified'];

/** The cast types an Eloquent model's casts take as strings (Laravel 12, "Attribute Casting"), with a parameter where one is written. */
export const CAST_TYPES: [string, string?][] = [
  ['array'], ['boolean'], ['collection'], ['date'], ['datetime'], ['immutable_date'], ['immutable_datetime'], ['decimal', 'precision'], ['double'],
  ['encrypted'], ['encrypted:array'], ['encrypted:collection'], ['encrypted:object'], ['float'], ['hashed'], ['integer'], ['object'], ['real'],
  ['string'], ['timestamp'],
];

/** Where an Eloquent relation method's declared return type is one of Laravel's relations. */
const RELATION = /^\\?Illuminate\\Database\\Eloquent\\Relations\\/i;

/**
 * The names a `classFields` or `eloquentFields` entry lists for the class a string is passed to: its properties of the
 * visibilities asked for, its own or with those it inherits; for a model, its columns and other properties, or the
 * methods that declare a relation as their return type. Nothing when the class is not known.
 */
export function fieldNames(index: Index, entry: IdeCompletion, at: StringArgument): Sym[] {
  const cls = entry.fetchClass ?? at.classes?.[0];
  if (!cls) {
    return [];
  }
  if (entry.complete === 'eloquentFields') {
    const wanted = entry.eloquent ?? 'fields';
    return index.members(cls).filter((member) => !member.modifiers.includes('static') && !member.modifiers.some((modifier) => modifier === 'private' || modifier === 'protected')
      && (member.kind === 'property' ? wanted !== 'relations' : member.kind === 'method' && wanted !== 'fields' && RELATION.test(member.type ?? '')));
  }
  const own = index.lookup('class', cls)[0];
  const members = entry.deep ? index.members(cls) : own?.members ?? [];
  const allowed = entry.modifiers ?? ['public'];
  return members.filter((member) => member.kind === 'property' && !member.modifiers.includes('static')
    && allowed.includes(member.modifiers.find((modifier) => /^(public|protected|private)$/.test(modifier)) ?? 'public'));
}

/** The kinds of name OpenPHP completes for an ide.json entry. */
export type IdeKind = 'configKey' | 'translationKey' | 'routeName' | 'environmentVariable' | 'viewName' | 'staticStrings' | 'directoryFiles' | 'assetPath'
  | 'bladeComponent' | 'livewireComponent' | 'validationRule' | 'validationRules' | 'classFields' | 'eloquentFields' | 'gate'
  | 'inertiaPage' | 'viteAsset' | 'artisanCommandName' | 'artisanCommandParameter' | 'routeAction' | 'routeMiddleware' | 'eloquentCasts'
  | 'cssClassName' | 'cssClassNames' | 'moduleName' | 'passportScopeId' | 'bladeIcon';
const KINDS = new Set<string>(['configKey', 'translationKey', 'routeName', 'environmentVariable', 'viewName', 'staticStrings', 'directoryFiles', 'assetPath',
  'bladeComponent', 'livewireComponent', 'validationRule', 'validationRules', 'classFields', 'eloquentFields', 'gate', 'inertiaPage', 'viteAsset', 'artisanCommandName',
  'artisanCommandParameter', 'routeAction', 'routeMiddleware', 'eloquentCasts', 'cssClassName', 'cssClassNames', 'moduleName', 'passportScopeId', 'bladeIcon']);
/** Other names the format gives a kind. */
const ALIASES: Record<string, IdeKind> = { policy: 'gate', authRule: 'gate' };

/** Where an entry applies: any call that every given filter matches. */
export interface IdeCondition {
  functionNames?: string[];
  functionFqn?: string[];
  methodNames?: string[];
  classFqn?: string[];
  classNames?: string[];
  classParentFqn?: string[];
  newClassFqn?: string[];
  newClassNames?: string[];
  newClassParentFqn?: string[];
  parameters?: number[];
  parameterNames?: string[];
  /** Where in the argument the string is; the argument itself when none is given. `keys` filters the `...WithKey...` places. */
  place?: IdePlace;
  keys?: string[];
}

/** The places in an argument an entry can complete: the argument, or a key or value in an array given as it. */
export type IdePlace = 'parameter' | 'arrayKey' | 'arrayOnlyKey' | 'arrayValue' | 'arrayValueWithKey' | 'arrayValueWithKeyArray'
  | 'arrayInArrayKey' | 'arrayInArrayOnlyKey' | 'arrayInArrayValue'
  | 'returnString' | 'returnArrayValue' | 'returnArrayKey' | 'returnArrayOnlyKey' | 'returnArrayValueWithKey' | 'returnInArrayValueWithKey';
const PLACES = new Set<string>(['parameter', 'arrayKey', 'arrayOnlyKey', 'arrayValue', 'arrayValueWithKey', 'arrayValueWithKeyArray',
  'arrayInArrayKey', 'arrayInArrayOnlyKey', 'arrayInArrayValue',
  'returnString', 'returnArrayValue', 'returnArrayKey', 'returnArrayOnlyKey', 'returnArrayValueWithKey', 'returnInArrayValueWithKey']);
const RETURNED_AS: Partial<Record<IdePlace, IdePlace>> = {
  returnArrayKey: 'arrayKey', returnArrayOnlyKey: 'arrayOnlyKey', returnArrayValue: 'arrayValue',
  returnArrayValueWithKey: 'arrayValueWithKey', returnInArrayValueWithKey: 'arrayValueWithKeyArray',
};
/** Whether a place is in what a method returns, where only the method's name and its class's parents are conditions. */
const returns = (place: IdePlace | undefined): boolean => place?.startsWith('return') === true;

export interface IdeCompletion {
  complete: IdeKind;
  conditions: IdeCondition[];
  /** `configKey`'s prefix; `staticStrings`' strings, or the JSON file beside the ide.json they are in; `directoryFiles`' folders, as written, and the suffix it strips. */
  prefix?: string;
  strings?: string[];
  dataFile?: string;
  directories?: string[];
  suffix?: string;
  recursive?: boolean;
  /**
   * `classFields`: the class whose properties are listed, when not the one called on; whether those it inherits
   * count; which visibilities; and what separates several names in one string.
   */
  fetchClass?: string;
  deep?: boolean;
  modifiers?: string[];
  delimiter?: string;
  /** `eloquentFields`: what of the model to list. */
  eloquent?: 'fields' | 'relations' | 'fieldsAndRelations';
}

export interface IdeDirective {
  name: string;
  /** What completing it writes after the `@`, as a snippet. */
  snippet: string;
}

export interface IdeFile {
  completions: IdeCompletion[];
  directives: IdeDirective[];
  /** Its code generations, when it has any. */
  generations?: Generation[];
}

const strings = (value: unknown): string[] | undefined =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length < 300) : undefined;
const text = (value: unknown): string | undefined => (typeof value === 'string' && value.length < 300 ? value : undefined);
const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;

/** A class name as ide.json writes it, with or without the leading backslash, in lower case to compare. */
const className = (name: string): string => name.replace(/^\\/, '').toLowerCase();

/** An ide.json file's text, read for what OpenPHP uses of it; nothing for a file that is not JSON. */
export function readIdeJson(source: string): IdeFile {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    return { completions: [], directives: [] };
  }
  const top = record(data);
  const completions: IdeCompletion[] = [];
  for (const entry of Array.isArray(top?.completions) ? top.completions.slice(0, 500) : []) {
    const item = record(entry);
    const written = text(item?.complete);
    const complete = written && Object.hasOwn(ALIASES, written) ? ALIASES[written] : written;
    if (!item || !complete || !KINDS.has(complete)) {
      continue;
    }
    // Only the places in a call's argument; a condition without a place means the argument itself.
    const conditions = (Array.isArray(item.condition) ? item.condition : []).flatMap((raw): IdeCondition[] => {
      const condition = record(raw);
      if (!condition || (condition.place !== undefined && !PLACES.has(condition.place as string))) {
        return [];
      }
      const lists = ['functionNames', 'functionFqn', 'methodNames', 'classFqn', 'classNames', 'classParentFqn', 'newClassFqn', 'newClassNames', 'newClassParentFqn', 'parameterNames', 'keys'] as const;
      const made: IdeCondition = {};
      if (condition.place !== undefined && condition.place !== 'parameter') {
        made.place = condition.place as IdePlace;
      }
      for (const key of lists) {
        const list = strings(condition[key]);
        if (list?.length) {
          made[key] = key.startsWith('function') || key === 'methodNames' || key === 'parameterNames' || key === 'keys' ? list : list.map(className);
        }
      }
      const parameters = Array.isArray(condition.parameters) ? condition.parameters.filter((n): n is number => Number.isInteger(n) && n > 0) : undefined;
      if (parameters?.length) {
        made.parameters = parameters;
      }
      if (returns(made.place)) {
        // The method whose return value it is, and optionally the classes above its class; nothing else applies.
        return made.methodNames ? [{ place: made.place, methodNames: made.methodNames, classParentFqn: made.classParentFqn, keys: made.keys }] : [];
      }
      // A condition must name what is called: a function, or a method or constructor with its class.
      const callable = made.functionNames || made.functionFqn || (made.methodNames && (made.classFqn || made.classNames || made.classParentFqn))
        || made.newClassFqn || made.newClassNames || made.newClassParentFqn;
      return callable ? [made] : [];
    });
    if (conditions.length === 0) {
      continue;
    }
    const options = record(item.options);
    const directories = strings(options?.directories) ?? (text(options?.directory) ? [text(options!.directory)!] : undefined);
    const made: IdeCompletion = {
      complete: complete as IdeKind, conditions,
      prefix: text(options?.prefix), strings: strings(options?.strings)?.slice(0, 2000), dataFile: text(options?.dataFile), directories, suffix: text(options?.suffixToClear),
      recursive: typeof options?.recursive === 'boolean' ? options.recursive : undefined,
    };
    if (complete === 'classFields') {
      // The class called on, or one named; a class read from a field of the caller is not followed.
      const fetch = text(options?.fetchClass) ?? 'current';
      if (fetch.startsWith('containingClassField:')) {
        continue;
      }
      made.fetchClass = fetch === 'current' ? undefined : className(fetch);
      made.deep = options?.deep === true;
      const filter = record(options?.fieldsFilter);
      made.modifiers = strings(filter?.modifier)?.filter((modifier) => /^(public|protected|private)$/.test(modifier)) ?? ['public'];
      made.deep ||= filter?.fetch === 'all';
      made.delimiter = text(options?.delimiter) || undefined;
    } else if (complete === 'eloquentFields') {
      // The model called on, and its fields or relations; other ways of finding the model, and deep relations, are not read.
      const eloquent = record(options?.eloquentFields);
      const wanted = text(eloquent?.complete) ?? 'fields';
      if ((eloquent?.fetch !== undefined && eloquent.fetch !== 'current') || !/^(fields|relations|fieldsAndRelations)$/.test(wanted)) {
        continue;
      }
      made.eloquent = wanted as IdeCompletion['eloquent'];
    } else if (complete === 'validationRules' || complete === 'cssClassNames') {
      // Several rules join with `|`, several classes with a space.
      made.delimiter = complete === 'cssClassNames' ? ' ' : '|';
    }
    completions.push(made);
  }
  const directives: IdeDirective[] = [];
  for (const entry of Array.isArray(record(top?.blade)?.directives) ? (record(top!.blade)!.directives as unknown[]).slice(0, 500) : []) {
    const item = record(entry);
    const name = text(item?.name);
    if (!item || !name || !/^\w+$/.test(name)) {
      continue;
    }
    // The text the directive is written with around the caret; a `$` in it is text, not a snippet's placeholder.
    const escape = (part: string): string => part.replace(/[$}\\]/g, '\\$&');
    const prefix = text(item.prefix) ?? '';
    const suffix = text(item.suffix) ?? '';
    directives.push({ name, snippet: prefix || suffix ? `${name}(${escape(prefix)}$1${escape(suffix)})` : name });
  }
  const generations = readGenerations(top?.codeGenerations);
  return generations.length > 0 ? { completions, directives, generations } : { completions, directives };
}

/**
 * The strings a `staticStrings` data file holds: an array of them, or an
 * object whose keys they are. Anything else holds none.
 */
export function readDataStrings(source: string): string[] {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    return [];
  }
  return (strings(data) ?? Object.keys(record(data) ?? {}).filter((key) => key.length < 300)).slice(0, 2000);
}

/**
 * Whether the string is at the condition's place in the argument. A key
 * place also takes a value with no key, which the array's code reads as a
 * key; an `...OnlyKey` place takes keys alone.
 */
function inPlace(condition: IdeCondition, at: StringArgument): boolean {
  const array = at.array;
  const place = condition.place ?? 'parameter';
  if (returns(place) !== (at.returned === true)) {
    return false;
  }
  if (place === 'parameter' || place === 'returnString' || !array) {
    return (place === 'parameter' || place === 'returnString') && !array;
  }
  const keyed = (): boolean => !condition.keys || (array.under !== undefined && condition.keys.includes(array.under));
  // A place in a returned array is read as the same place in an array argument.
  switch (RETURNED_AS[place] ?? place) {
    case 'arrayKey': return array.depth === 1 && (array.key || !array.keyed);
    case 'arrayOnlyKey': return array.depth === 1 && array.key;
    case 'arrayValue': return array.depth === 1 && !array.key;
    case 'arrayValueWithKey': return array.depth === 1 && !array.key && array.keyed && array.under !== undefined && keyed();
    case 'arrayValueWithKeyArray': return array.depth === 2 && !array.key && array.under !== undefined && keyed();
    case 'arrayInArrayKey': return array.depth === 2 && (array.key || !array.keyed);
    case 'arrayInArrayOnlyKey': return array.depth === 2 && array.key;
    case 'arrayInArrayValue': return array.depth === 2 && !array.key;
    default: return false;
  }
}

/** Whether a call's argument is where an ide.json condition applies. */
export function matches(condition: IdeCondition, at: StringArgument): boolean {
  if (!inPlace(condition, at)) {
    return false;
  }
  if (condition.parameters && !condition.parameters.includes(at.position)) {
    return false;
  }
  if (condition.parameterNames && (!at.parameter || !condition.parameterNames.includes(at.parameter))) {
    return false;
  }
  const short = (fqn: string): string => fqn.slice(fqn.lastIndexOf('\\') + 1).toLowerCase();
  const own = (at.classes ?? []).map((cls) => cls.toLowerCase());
  const above = (at.parents ?? []).map((cls) => cls.toLowerCase());
  const classMatch = (fqns?: string[], names?: string[], parents?: string[]): boolean =>
    (!fqns || own.some((cls) => fqns.includes(cls))) && (!names || own.some((cls) => names.includes(short(cls))))
    && (!parents || [...own, ...above].some((cls) => parents.includes(cls)));
  if (condition.functionNames || condition.functionFqn) {
    return at.function !== undefined
      && (!condition.functionNames || condition.functionNames.some((name) => name.toLowerCase() === short(at.function!)))
      && (!condition.functionFqn || condition.functionFqn.some((name) => className(name) === at.function!.toLowerCase()));
  }
  if (condition.methodNames) {
    return at.method !== undefined && condition.methodNames.some((name) => name.toLowerCase() === at.method!.toLowerCase())
      && classMatch(condition.classFqn, condition.classNames?.map((name) => name.toLowerCase()), condition.classParentFqn);
  }
  return at.constructs === true && classMatch(condition.newClassFqn, condition.newClassNames?.map((name) => name.toLowerCase()), condition.newClassParentFqn);
}
