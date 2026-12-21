/**
 * The language service: what a name at an offset refers to, the type of an
 * expression, and the answers the editor asks for. It knows nothing about the
 * editor; offsets go in and come out, and the editor layer converts them.
 */
import { pathAt, walk, type Call, type ClassDecl, type Expr, type FunctionDecl, type Member, type Node, type Program, type Static, type SyntaxError } from './ast';
import type { Index } from './index';
import { bladeCode } from './embedded';
import { argument, keyAt } from './keys';
import { dumped, foldLiteral, foldText } from './fold';
import { lex } from './lexer';
import { MAGENTO_GENERATOR } from './magento';
import { isMetaFile } from './meta';
import { parse } from './parser';
import { parseDoc, splitTop, type DocNotes } from './phpdoc';
import { versionNumber } from './versions';
import { analyze, contextAt, importEdit, resolveName, resolveType, tableOf, type FileInfo, type NameContext, type NameKind, type Sym, type SymKind } from './symbols';

export interface Doc {
  uri: string;
  src: string;
  program: Program;
  errors: SyntaxError[];
  info: FileInfo;
}

/** Files that need function/method bodies parsed during indexing (hooks, routes, bindings, gates, events, migrations, facades, CodeIgniter loads). */
const NEEDS_BODIES = /_action|_filter|Route|generateUrl|app\b|App::|resolve\(|getFacadeAccessor|Gate::|authorize|->\s*dispatch\s*\(|Schema::|->load->|\bcasts\s*\(/i;

function populateByStart(syms: Sym[], byStart: Map<number, Sym>): void {
  for (const sym of syms) {
    if (!byStart.has(sym.nameStart)) {
      byStart.set(sym.nameStart, sym);
    }
    if (sym.members) {
      populateByStart(sym.members, byStart);
    }
  }
}

/**
 * Indexes a closed file without retaining its syntax tree. When the file contains none of the constructs that
 * require inspecting function/method bodies during indexing, it uses the parser's fast outline mode.
 */
export function indexDoc(uri: string, src: string): FileInfo {
  const blade = /\.blade\.php$/i.test(uri);
  const code = blade ? bladeCode(src) : src;
  const { program } = parse(code, blade, !isMetaFile(uri) && !NEEDS_BODIES.test(code));
  return analyze(uri, program, code, true);
}

/**
 * A file parsed and analyzed. A Blade template is read through its PHP (`bladeCode`), which keeps every offset.
 * When `existingInfo` was already analyzed from the same source text (same length and non-empty contexts),
 * it is reused so a read-only pass such as reference search skips docblock and symbol extraction.
 */
export function openDoc(uri: string, src: string, existingInfo?: FileInfo): Doc {
  const blade = /\.blade\.php$/i.test(uri);
  const code = blade ? bladeCode(src) : src;
  const { program, errors: found } = parse(code, blade);
  // A template's statements end where the next piece of Blade starts, and its last one ends with the template.
  const errors = blade ? found.filter((error) => error.message !== "Expected ';'" || code.slice(error.start).trim() !== '') : found;
  let info: FileInfo;
  if (existingInfo && existingInfo.length === code.length && existingInfo.contexts.length > 0) {
    if (existingInfo.byStart.size === 0 && existingInfo.symbols.length > 0) {
      populateByStart(existingInfo.symbols, existingInfo.byStart);
    }
    info = existingInfo;
  } else {
    info = analyze(uri, program, code);
  }
  return { uri, src: code, program, errors, info };
}

export interface Span {
  start: number;
  end: number;
}

/** What a name refers to: declarations, or a local variable of one function. */
export interface Resolved extends Span {
  syms: Sym[];
  variable?: { name: string; fn: Node };
  type?: string;
}

export interface Completion {
  label: string;
  kind: SymKind | 'variable' | 'keyword';
  detail?: string;
  /** A variable: its detail, with its type, worked out when the editor asks for it, once the item is chosen in the list. */
  detailOf?: () => string;
  /** The declaration offered, whose documentation the editor asks for once the item is chosen in the list. */
  sym?: Sym;
  /** The text to insert when it differs from the label. */
  insert?: string;
  /** A function or method: the editor adds the parentheses, and puts the caret inside when it takes arguments. */
  call?: 'args' | 'none';
  deprecated?: boolean;
  /** A `use` line to add with the completion. */
  importEdit?: { offset: number; text: string };
  /** Extra edits to apply alongside the completion (e.g. replacing `.` with `->` or removing a postfix target). */
  edits?: { start: number; end: number; text: string }[];
  /** A VS Code snippet string to insert directly instead of plain text. */
  snippet?: string;
  /** A method declared by the completion: the statement its body starts with, empty for none. The editor adds the braces. */
  body?: string;
}

export interface Signature {
  label: string;
  params: string[];
  /** The parameters' names, with `$`, as the documentation names them. */
  names: string[];
  active: number;
  docs: Docs;
}

/**
 * A plain string being typed as an argument, and what it is passed to: a function by its fully qualified name, a
 * method by its name and the classes of what it is called on, with all they extend and implement, or a class's
 * constructor through `new`. Classes are written fully qualified, without the leading backslash.
 */
export interface StringArgument {
  /** Where the string's text starts, inside the quotes, and what of it is typed before the offset. */
  start: number;
  typed: string;
  /** Its place among the arguments, from 1, and the parameter it is given to, without `$`, when that is known. */
  position: number;
  parameter?: string;
  function?: string;
  method?: string;
  /** For a method or `new`: the classes it is called on, and those they extend and implement. */
  classes?: string[];
  parents?: string[];
  constructs?: boolean;
  /**
   * Where the string is when it is inside an array given as the argument: in
   * that array (depth 1) or in an array that is one of its values (depth 2);
   * whether it is an item's key or its value, and whether that item has a
   * key; and the key it is the value of, or, at depth 2, the key the inner
   * array is the value of. None when the string is the argument itself.
   */
  array?: { depth: 1 | 2; key: boolean; keyed: boolean; under?: string };
  /** The argument before this one, when it is a plain string. */
  previous?: string;
  /** The string is what `method` of the first of `classes` returns, not an argument; `position` is then 0. */
  returned?: boolean;
}

/** What a doc comment says in words: its summary, and the words of its tags. */
export interface Docs {
  summary?: string;
  notes?: DocNotes;
  deprecated?: boolean;
}

interface Scope {
  doc: Doc;
  /** The function whose variables are in scope, or the file. */
  fn: FunctionDecl | Program;
  /** The nodes from the root down to `fn`. */
  path: Node[];
  classFqn?: string;
  context: NameContext;
}

/** A point where a variable takes a type: one of the five sources is set. */
interface VarEvent {
  name: string;
  at: number;
  type?: string;
  expr?: Node;
  each?: Node;
  outer?: boolean;
  /** A test showed the variable is not null from here: its type is what it was at this offset, without null. */
  notNullAsOf?: number;
  /** The end of a region a test narrowed: the type goes back to what it was at `asOf`, before the region began at `since`. */
  asOf?: number;
  since?: number;
  /** An untyped parameter of a closure: its type is what the call the closure is passed to says it is given. */
  passed?: { fn: FunctionDecl; index: number };
}

/** The type a variable has where one of PHP's `is_*()` tests passed. */
const IS_TYPE = new Map(Object.entries({
  is_int: 'int', is_integer: 'int', is_long: 'int', is_float: 'float', is_double: 'float', is_string: 'string', is_bool: 'bool',
  is_array: 'array', is_callable: 'callable', is_iterable: 'iterable', is_object: 'object',
}));

/** Whether control never runs past the end of a statement: it returns, throws, exits or leaves the loop. */
export function leaves(stmt: Node | undefined): boolean {
  if (stmt?.kind === 'Block') {
    return leaves(stmt.body[stmt.body.length - 1]);
  }
  if (stmt?.kind !== 'Simple') {
    return false;
  }
  if (stmt.keyword === 'return' || stmt.keyword === 'break' || stmt.keyword === 'continue') {
    return true;
  }
  const expr = stmt.keyword === 'expr' ? stmt.exprs[0] : undefined;
  const callee = expr?.kind === 'Call' ? expr.callee : expr;
  return (expr?.kind === 'Unary' && expr.op === 'throw')
    || (callee?.kind === 'Name' && /^(exit|die)$/i.test(callee.name));
}

const KEYWORDS = [
  'abstract', 'array', 'break', 'callable', 'case', 'catch', 'class', 'clone', 'const', 'continue', 'declare', 'default',
  'do', 'echo', 'else', 'elseif', 'empty', 'enum', 'extends', 'false', 'final', 'finally', 'fn', 'for', 'foreach',
  'function', 'global', 'if', 'implements', 'include', 'include_once', 'instanceof', 'interface', 'isset', 'list',
  'match', 'namespace', 'new', 'null', 'parent', 'private', 'protected', 'public', 'readonly', 'require',
  'require_once', 'return', 'self', 'static', 'switch', 'throw', 'trait', 'true', 'try', 'unset', 'use', 'while', 'yield',
];
/** The keywords that take their operands in parentheses, as a call does. */
const WRITTEN_AS_CALLS = new Set(['array', 'list', 'isset', 'unset', 'empty']);
/** The doc comment tags OpenPHP reads, and the common ones it shows. */
const DOC_TAGS = ['param', 'return', 'throws', 'var', 'property', 'property-read', 'property-write', 'method', 'template', 'extends', 'implements',
  'deprecated', 'see', 'since', 'inheritDoc', 'internal', 'api', 'todo'];

/** A default value written the same in any file: a literal, `null`, or an empty array. */
const PLAIN_DEFAULT = /^(-?[\d._]+|-?0[xXbBoO][\da-fA-F_]+|'[^'\\]*'|"[^"\\$]*"|true|false|null|\[\]|array\(\))$/i;

/**
 * Where PHP's manual says what a built-in function or class does, and a
 * method's class. php.net's lookup goes straight to the page of a name it
 * knows and lists what it found for one it does not, so the link is never to
 * a page that is not there: an alias such as `xmlwriter_start_element_ns` has
 * none of its own, nor has a method a class inherits.
 */
export function manualPage(sym: Sym): string | undefined {
  const name = sym.kind === 'method' ? sym.container : ['function', 'class', 'interface', 'trait', 'enum'].includes(sym.kind) ? sym.fqn : undefined;
  return name && `https://www.php.net/manual-lookup.php?pattern=${encodeURIComponent(name)}&scope=quickref`;
}

/**
 * A parameter type as generated code writes it. `Foo $a = null` makes the type
 * nullable, which PHP deprecates, so the type says so itself.
 */
export function paramType(type: string, value: string | undefined): string {
  if (!value || !/^null$/i.test(value) || /^\?|\b(null|mixed)\b/i.test(type)) {
    return type;
  }
  return type.includes('&') ? `(${type})|null` : type.includes('|') ? `${type}|null` : `?${type}`;
}

const SUPERGLOBALS = ['$_GET', '$_POST', '$_SERVER', '$_SESSION', '$_COOKIE', '$_FILES', '$_ENV', '$_REQUEST', '$GLOBALS'];
const CAST_TYPES: Record<string, string> = { integer: 'int', boolean: 'bool', double: 'float', real: 'float', binary: 'string', unset: 'null' };
const MAX_DEPTH = 12;
const MAX_ITEMS = 200;
/** The ending of the factory Magento generates for a class, as a typed word is compared. */
const FACTORY = 'factory';
/** The types a declaration may name that are not classes. */
const DECLARABLE = new Set(['int', 'float', 'string', 'bool', 'array', 'iterable', 'callable', 'object', 'mixed', 'null', 'false', 'true', 'void', 'never', 'static']);

export interface InlayHint {
  offset: number;
  label: string;
  kind: 'parameter' | 'type';
  /** The text that replaces the hint when it is accepted. */
  insert?: string;
  /** The single class, interface, trait or enum a type hint refers to, so clicking it jumps to its declaration. */
  target?: Sym;
  /** Extra markdown shown on hover (for example, a parameter's type and doc comment). */
  tooltip?: string;
  /** For a closing-brace hint, the offset of the block's opening header so Ctrl+Click jumps there. */
  jumpOffset?: number;
}

/** The editor's standard semantic token types, by the kind of declaration a name resolves to. A global constant is a read-only variable. */
export const TOKEN_TYPES: Record<SymKind, string> = {
  class: 'class', interface: 'interface', trait: 'type', enum: 'enum', function: 'function', const: 'variable',
  method: 'method', property: 'property', classConst: 'property', case: 'enumMember',
};
export const TOKEN_MODIFIERS = ['declaration', 'static', 'readonly', 'abstract', 'deprecated', 'defaultLibrary'] as const;
export type TokenModifier = typeof TOKEN_MODIFIERS[number];

export interface SemanticToken extends Span {
  type: string;
  modifiers: TokenModifier[];
}

/**
 * Whether the name at the end of `path` is given a value there: the target of
 * an assignment, `++` or `--`, a `foreach` key or value, a parameter, a caught
 * exception, or a `static` or `global` variable. `$a[0] = 1` and
 * `[$a] = $b` store into `$a`; `$a->b = 1` stores into `b`, not `$a`.
 */
export function stored(path: Node[]): boolean {
  let at = path.length - 1;
  const up = (): Node | undefined => path[at - 1];
  for (let parent = up(); parent; parent = up()) {
    const node = path[at];
    const through = (parent.kind === 'Member' && parent.name === node) || (parent.kind === 'Static' && parent.member === node)
      || (parent.kind === 'Index' && parent.object === node) || (parent.kind === 'Item' && parent.value === node) || parent.kind === 'Array';
    if (!through) {
      break;
    }
    at--;
  }
  const node = path[at];
  const parent = up();
  switch (parent?.kind) {
    case 'Assign': return parent.target === node;
    case 'Unary': return parent.operand === node && (parent.op === '++' || parent.op === '--');
    case 'Foreach': return parent.key === node || parent.value === node;
    case 'Param': return parent.name === node;
    case 'Catch': return parent.variable === node;
    case 'VarItem': return parent.name === node && path[at - 2]?.kind === 'StaticVars';
    case 'Simple': return parent.keyword.toLowerCase() === 'global';
    default: return false;
  }
}

/** The offset just after a function's parameter list, and after its `use` list when it has one and `uses` is on. */
export function paramsEnd(src: string, fn: FunctionDecl, uses = true): number | undefined {
  const from = fn.name?.end ?? Math.max(fn.start, ...fn.attrs.map((attr) => attr.end));
  const to = fn.body?.[0]?.start ?? fn.expr?.start ?? fn.end;
  let depth = 0;
  let end: number | undefined;
  for (const token of lex(src, from, to, true)) {
    if (token.text === '(') {
      depth++;
    } else if (token.text === ')' && --depth === 0) {
      end = token.end;
    } else if (depth === 0 && end !== undefined) {
      if (token.text.toLowerCase() !== 'use' || !uses) {
        return end;
      }
      end = undefined;
    }
  }
  return end;
}

const unionOf = (types: readonly (string | undefined)[]): string | undefined => {
  const seen = new Set<string>();
  for (const type of types) {
    if (!type) {
      continue;
    }
    for (const part of splitTop(type, '|')) {
      if (part.startsWith('?')) {
        seen.add(part.slice(1));
        seen.add('null');
      } else {
        seen.add(part);
      }
    }
  }
  return seen.size > 0 ? [...seen].join('|') : undefined;
};

const union = (...types: (string | undefined)[]): string | undefined => unionOf(types);

const nonNull = (type: string | undefined): string | undefined =>
  type ? splitTop(type, '|').map((part) => (part.startsWith('?') ? part.slice(1) : part)).filter((part) => part.toLowerCase() !== 'null').join('|') || undefined : undefined;

/** Splits a union, intersection, or DNF type into its atomic type parts (stripping outer parens). */
function atomicParts(type: string | undefined): string[] {
  const out: string[] = [];
  for (const branch of splitTop(type ?? '', '|')) {
    let inner = branch.trim();
    while (inner.startsWith('(') && inner.endsWith(')')) {
      inner = inner.slice(1, -1).trim();
    }
    for (const part of splitTop(inner, '&')) {
      const clean = part.trim();
      if (clean) {
        out.push(clean);
      }
    }
  }
  return out;
}

/** The classes in a type, as fully qualified names. Scalars, arrays and unresolved names drop out. */
export function classParts(type: string | undefined): string[] {
  return atomicParts(type)
    .map((part) => part.replace(/^\?/, '').replace(/<.*$/, ''))
    .filter((part) => part.startsWith('\\') && !part.endsWith(']'))
    .map((part) => part.slice(1));
}

/**
 * The entries of an array shape, `array{id: int, user: User}`, or undefined for a type that is not one. Entries are
 * `name: Type`, `'quoted key': Type`, `name?: Type` when it may be missing, or a bare `Type` keyed 0, 1, ...
 */
function shapeEntries(part: string): { name: string; type: string; named: boolean }[] | undefined {
  const shape = /^\??(?:array|list)\{(.*)\}$/s.exec(part);
  return shape ? splitTop(shape[1], ',').map((entry, n) => {
    const named = /^(?:'([^']*)'|"([^"]*)"|([\w-]+))\s*(?:\?\s*)?:\s*(.+)$/s.exec(entry);
    return named ? { name: named[1] ?? named[2] ?? named[3], type: named[4].trim(), named: true } : { name: String(n), type: entry, named: false };
  }) : undefined;
}

/**
 * The type of one element of an array or iterable type. In an array shape, `array{id: int, user: User}`, `key`
 * picks its entry; without a key any entry's type will do, and a key the shape lacks has none.
 */
function elementOf(type: string | undefined, key?: string): string | undefined {
  return unionOf(splitTop(type ?? '', '|').map((part) => {
    if (part.endsWith('[]')) {
      return part.slice(0, -2);
    }
    const entries = shapeEntries(part);
    if (entries) {
      return key === undefined ? unionOf(entries.map((entry) => entry.type)) : entries.find((entry) => entry.name === key)?.type;
    }
    const generic = /<(.*)>$/.exec(part);
    const args = generic ? splitTop(generic[1], ',') : [];
    return args[Math.min(args.length - 1, 1)];
  }));
}

/**
 * A type with its templates replaced by what they are bound to. A template
 * nothing bound leaves no type at all: a guess at it would be wrong.
 */
function bind(type: string | undefined, bound: ReadonlyMap<string, string>, templates: readonly string[]): string | undefined {
  let open = false;
  let outLen = 0;
  let overflow = false;
  const out = type?.replace(/(?<![\w\\-])[A-Za-z_]\w*(?![\w\\-])/g, (word) => {
    open ||= templates.includes(word) && !bound.has(word);
    const repl = bound.get(word) ?? word;
    outLen += repl.length;
    if (outLen > 4096) {
      overflow = true;
      return word;
    }
    return repl;
  });
  return open || overflow ? undefined : out;
}

/**
 * The parameter types of a callable type, as a doc comment writes one: `callable(User, int): bool`,
 * `\Closure(TValue): void`, `(callable(string): void)|null`, with any `$name` after a type dropped. Nothing for
 * a type that is not one callable, and an empty string for a variadic or optional parameter, whose place is unsure.
 */
export function callableParams(type: string | undefined): string[] | undefined {
  const callables = splitTop(type ?? '', '|').map((part) => part.replace(/^\?/, '').replace(/^\((.*)\)$/, '$1')).filter((part) => part !== 'null');
  const found = callables.length === 1 ? /^\\?(?:callable|Closure)\(/i.exec(callables[0]) : undefined;
  if (!found) {
    return undefined;
  }
  const text = callables[0];
  let depth = 0;
  let end = found[0].length - 1;
  for (; end < text.length; end++) {
    depth += '(<[{'.includes(text[end]) ? 1 : ')>]}'.includes(text[end]) ? -1 : 0;
    if (depth === 0) {
      break;
    }
  }
  const inside = text.slice(found[0].length, end).trim();
  return inside === '' ? [] : splitTop(inside, ',').map((param) => (/\.\.\.|=$/.test(param) ? '' : param.replace(/\s*&?\s*\$\w+$/, '')));
}

/** A type as shown to the user: without the leading backslashes resolution adds. */
export const shown = (type: string | undefined): string => (type ?? '').replace(/(^|[^\w\\])\\/g, '$1');

/**
 * The attributes whose argument names a method, by lower-case class name: the parameter that holds the method's name,
 * by name and place, and when the method is another class's, the parameter that names that class.
 */
type Param = { name: string; position: number };
const METHOD_ATTRIBUTES = new Map<string, Param & { of?: Param }>([
  ['phpunit\\framework\\attributes\\dataprovider', { name: 'methodName', position: 0 }],
  ['phpunit\\framework\\attributes\\depends', { name: 'methodName', position: 0 }],
  ['phpunit\\framework\\attributes\\dependsusingdeepclone', { name: 'methodName', position: 0 }],
  ['phpunit\\framework\\attributes\\dependsusingshallowclone', { name: 'methodName', position: 0 }],
  ['phpunit\\framework\\attributes\\dataproviderexternal', { name: 'methodName', position: 1, of: { name: 'className', position: 0 } }],
  ['phpunit\\framework\\attributes\\dependsexternal', { name: 'methodName', position: 1, of: { name: 'className', position: 0 } }],
  ['symfony\\component\\eventdispatcher\\attribute\\aseventlistener', { name: 'method', position: 1 }],
  ['symfony\\component\\validator\\constraints\\callback', { name: 'callback', position: 0 }],
]);

/**
 * A type as a member's line shows it: each class by its own name, `?App\Model\User` as `?User`, as Visual Studio
 * writes `Math.Max` and not `System.Math.Max`. The declaration's own name stays in full where it is the subject.
 */
const brief = (type: string | undefined): string => shown(type).replace(/(?<![\w\x80-\uffff])(?:[A-Za-z_\x80-\uffff][\w\x80-\uffff]*\\)+(?=[A-Za-z_\x80-\uffff])/g, '');

const paramLabel = (param: NonNullable<Sym['params']>[number]): string =>
  `${param.type ? `${brief(param.type)} ` : ''}${param.byRef ? '&' : ''}${param.variadic ? '...' : ''}${param.name}${param.default ? ` = ${param.default}` : ''}`;

/** The class a member belongs to, by its own name, and the `::` that joins it to the member. */
const owner = (sym: Sym): string => (sym.container ? `${brief(sym.container)}::` : '');

/** A function's or method's line up to its parameters' parenthesis: `string User::getName`, `?User App\find_user`. */
export function callable(sym: Sym): string {
  return `${sym.type ? `${brief(sym.type)} ` : ''}${sym.kind === 'method' ? owner(sym) + sym.name : shown(sym.fqn)}`;
}

/**
 * A declaration as one line, laid out as Visual Studio's Quick Info lays out C#: the type first, then the member by
 * its class, `string User::getName()` (PHP's own `@method` order, and its manual's `Class::member`), with a
 * property, a constant and a variable named for what they are, `(property) int User::$age`. A type is its kind and
 * its full name, `class App\Model\User`, and a case of an enum its value, `Status::Active = 'a'`.
 */
const descriptions = new WeakMap<Sym, string>();

/** A declaration as hover and completion show it, memoized per symbol. */
export function describe(sym: Sym): string {
  const cached = descriptions.get(sym);
  if (cached !== undefined) {
    return cached;
  }
  const type = sym.type ? `${brief(sym.type)} ` : '';
  let text: string;
  switch (sym.kind) {
    case 'function': case 'method':
      text = `${callable(sym)}(${(sym.params ?? []).map(paramLabel).join(', ')})`;
      break;
    case 'property':
      text = `(property) ${sym.modifiers.includes('readonly') ? 'readonly ' : ''}${sym.modifiers.includes('static') ? 'static ' : ''}${type}${owner(sym)}$${sym.name}`;
      break;
    case 'case':
      text = `${owner(sym)}${sym.name}${sym.value ? ` = ${sym.value}` : ''}`;
      break;
    case 'const': case 'classConst': {
      // A constant with no type declared has its value's, where the value is a literal.
      const valued = sym.type || !sym.value ? type : `${foldText(sym.value)?.type ?? ''} `.trimStart();
      text = `(constant) ${valued}${sym.kind === 'const' ? shown(sym.fqn) : owner(sym) + sym.name}${sym.value ? ` = ${sym.value}` : ''}`;
      break;
    }
    default:
      text = `${sym.modifiers.filter((modifier) => modifier === 'abstract' || modifier === 'final' || modifier === 'readonly').map((modifier) => `${modifier} `).join('')}${sym.kind} ${shown(sym.fqn)}${sym.kind === 'enum' && sym.type ? `: ${sym.type}` : ''}`;
  }
  descriptions.set(sym, text);
  return text;
}

/** What each type a literal can have holds, said once, as Visual Studio says it of `System.Int32`. */
const LITERAL_TYPES: Record<string, string> = {
  int: 'A whole number, from PHP_INT_MIN to PHP_INT_MAX.',
  float: 'A double-precision floating-point number.',
  string: 'A sequence of bytes.',
  bool: 'A truth value: true or false.',
  null: 'The type of null, its one value.',
};

/** The constants PHP gives a value where they are written, and what each holds. */
const MAGIC_CONSTANTS: Record<string, string> = {
  __LINE__: 'The line of the file this is written on.',
  __FILE__: 'The full path of this file.',
  __DIR__: 'The folder of this file, with no slash at its end.',
  __FUNCTION__: 'The name of the function this is written in.',
  __CLASS__: 'The full name of the class this is written in. In a trait, the class that uses the trait.',
  __TRAIT__: 'The full name of the trait this is written in.',
  __METHOD__: 'The name of the method this is written in, after its class.',
  __NAMESPACE__: 'The name of the namespace this is written in.',
  __PROPERTY__: 'The name of the property whose hook this is written in.',
};

/** Whether `needle` appears in `name` in order, starting at the first letter: `strrep` finds `str_replace`. */
function fuzzy(name: string, needle: string): boolean {
  // Most names fail on the first letter or length, so those are tested before anything is allocated.
  if (name.length < needle.length) {
    return false;
  }
  const first = name.charCodeAt(0);
  if ((first >= 65 && first <= 90 ? first + 32 : first) !== needle.charCodeAt(0)) {
    return false;
  }
  const lower = name.toLowerCase();
  let at = 0;
  for (const c of needle) {
    at = lower.indexOf(c, at) + 1;
    if (at === 0) {
      return false;
    }
  }
  return true;
}

export class Service {
  private readonly events = new WeakMap<Node, VarEvent[]>();
  private readonly eventsByName = new WeakMap<Node, Map<string, VarEvent[]>>();
  private readonly scopes = new WeakMap<Node, Scope>();

  constructor(readonly index: Index) {}

  // Scopes and variables ------------------------------------------------------

  private scopeOf(doc: Doc, path: Node[]): Scope {
    // An arrow function shares its parent's variables, so it is not a scope of its own.
    const at = path.findLastIndex((node) => node.kind === 'Function' && (node.name !== undefined || node.expr === undefined));
    const cls = path.findLast((node): node is ClassDecl => node.kind === 'Class');
    const scopePath = path.slice(0, Math.max(at, 0) + 1);
    return {
      doc,
      path: scopePath,
      fn: scopePath[scopePath.length - 1] as FunctionDecl | Program,
      classFqn: cls?.name && doc.info.byStart.get(cls.name.start)?.fqn,
      context: contextAt(doc.info, path[path.length - 1].start),
    };
  }

  private scopeAt(doc: Doc, offset: number): Scope {
    return this.scopeOf(doc, pathAt(doc.program, offset));
  }

  /**
   * The scope an expression is in, kept: a function of a thousand lines that works one variable out of another
   * (`$b = $a->add($c)`) asks for the scope of the same assignments once for every use below them.
   */
  private scopeFor(doc: Doc, expr: Node): Scope {
    let scope = this.scopes.get(expr);
    if (scope?.doc !== doc) {
      scope = this.scopeAt(doc, expr.start);
      this.scopes.set(expr, scope);
    }
    return scope;
  }

  private eventsOf(scope: Scope): VarEvent[] {
    const cached = this.events.get(scope.fn);
    if (cached) {
      return cached;
    }
    const { fn, context, classFqn } = scope;
    const events: VarEvent[] = [];
    const params = (decl: FunctionDecl): void => {
      const doc = parseDoc(decl.doc);
      const templates = [...doc.templates, ...(classFqn ? this.index.lookup('class', classFqn)[0]?.templates ?? [] : [])];
      for (const [index, param] of decl.params.entries()) {
        const written = doc.params.get(param.name.name) ?? param.type?.text;
        const type = resolveType(written, context, classFqn, templates);
        const passed = !written && !decl.name && !param.variadic ? { fn: decl, index } : undefined;
        events.push({ name: param.name.name, at: param.start, type: type && param.variadic ? `${type}[]` : type, passed });
      }
    };
    if (fn.kind === 'Function') {
      params(fn);
      for (const used of fn.uses ?? []) {
        events.push({ name: used.name, at: fn.start, outer: true });
      }
    }
    // What is known of a variable when a condition is true, or when it is false: the type a passed
    // `$x instanceof Foo` or `is_int($x)` gives it, or no type and only that it is not null.
    const tests = (cond: Node, holds: boolean): { name: string; type?: string }[] => {
      if (cond.kind === 'Unary' && cond.op === '!' && cond.operand) {
        return tests(cond.operand, !holds);
      }
      if (cond.kind === 'Variable') {
        return holds && cond.name ? [{ name: cond.name }] : [];
      }
      if (cond.kind === 'Call') {
        const type = cond.callee.kind === 'Name' ? IS_TYPE.get(cond.callee.name.replace(/^\\/, '').toLowerCase()) : undefined;
        const subject = cond.args.length === 1 ? cond.args[0].value : undefined;
        return holds && type && subject?.kind === 'Variable' && subject.name ? [{ name: subject.name, type }] : [];
      }
      if (cond.kind !== 'Binary') {
        return [];
      }
      const equal = /^(===?|!==?)$/.exec(cond.op);
      if (equal) {
        // `$x !== null` when true, `$x === null` when false.
        const [subject, other] = cond.left.kind === 'Variable' ? [cond.left, cond.right] : [cond.right, cond.left];
        const isNull = other.kind === 'Literal' && other.type === 'null';
        return isNull && subject.kind === 'Variable' && subject.name && holds === equal[1].startsWith('!') ? [{ name: subject.name }] : [];
      }
      if (cond.op.toLowerCase() === 'instanceof') {
        const fqn = cond.right.kind !== 'Name' ? undefined
          : /^(self|static)$/i.test(cond.right.name) ? classFqn
          : /^parent$/i.test(cond.right.name) ? undefined
          : resolveName(context, cond.right.name, 'class');
        return holds && fqn && cond.left.kind === 'Variable' && cond.left.name ? [{ name: cond.left.name, type: `\\${fqn}` }] : [];
      }
      // `a && b` is true only when both are; `a || b` is false only when both are.
      const both = /^(&&|and)$/i.test(cond.op) ? true : /^(\|\||or)$/i.test(cond.op) ? false : undefined;
      return both === holds ? [...tests(cond.left, holds), ...tests(cond.right, holds)] : [];
    };
    const narrow = (cond: Node, holds: boolean, from: number, to?: number): void => {
      const known = tests(cond, holds);
      // A type one half of the condition gives outweighs "not null" from the other half.
      for (const { name, type } of known.filter((test) => test.type || !known.some((other) => other.type && other.name === test.name))) {
        events.push(type ? { name, at: from, type } : { name, at: from, notNullAsOf: cond.start });
        if (to !== undefined) {
          events.push({ name, at: to, asOf: cond.start, since: from });
        }
      }
    };
    const roots: Node[] = fn.kind === 'Program' ? fn.body : [...(fn.body ?? []), ...(fn.expr ? [fn.expr] : [])];
    for (const root of roots) {
      walk(root, (node) => {
        const documented = node.kind === 'Function' || node.kind === 'Class' ? undefined : parseDoc(node.doc).variable;
        switch (node.kind) {
          case 'If':
            narrow(node.cond, true, node.then.start, node.then.end);
            if (node.else) {
              narrow(node.cond, false, node.else.start, node.else.end);
            } else if (leaves(node.then)) {
              // `if (!$x instanceof Foo) { return; }` leaves `$x` a Foo from there on.
              narrow(node.cond, false, node.end);
            }
            break;
          case 'Ternary':
            if (node.then) {
              narrow(node.cond, true, node.then.start, node.then.end);
            }
            narrow(node.cond, false, node.else.start, node.else.end);
            break;
          case 'Binary':
            if (/^(&&|and|\|\||or)$/i.test(node.op)) {
              narrow(node.left, /^(&&|and)$/i.test(node.op), node.right.start, node.right.end);
            }
            break;
          case 'Class':
            return false;
          case 'Function':
            if (node.name || !node.expr) {
              return false;
            }
            params(node);
            break;
          case 'Assign':
            if (node.target.kind === 'Variable' && (node.op === '=' || node.op === '??=')) {
              events.push({ name: node.target.name, at: node.end, expr: node.value });
            }
            break;
          case 'Foreach':
            if (node.value.kind === 'Variable') {
              events.push({ name: node.value.name, at: node.value.end, each: node.subject });
            }
            break;
          case 'Catch':
            if (node.variable) {
              const type = node.types.map((name) => `\\${resolveName(context, name.name, 'class')}`).join('|');
              events.push({ name: node.variable.name, at: node.variable.end, type });
            }
            break;
          case 'StaticVars':
            for (const item of node.items) {
              events.push({ name: item.name.name, at: item.end, expr: item.default });
            }
        }
        if (documented) {
          // `/** @var Foo $x */` names its variable; `/** @var Foo */` types the assignment it sits on.
          const assigned = node.kind === 'Simple' && node.exprs[0]?.kind === 'Assign' && node.exprs[0].target.kind === 'Variable' ? node.exprs[0].target.name : undefined;
          const name = documented.name ?? assigned;
          if (name) {
            events.push({ name, at: documented.name ? node.start : node.end, type: resolveType(documented.type, context, classFqn) });
          }
        }
        return true;
      });
    }
    events.sort((a, b) => a.at - b.at);
    this.events.set(fn, events);
    return events;
  }

  /** The events of one variable in a scope, in source order. */
  private eventsNamed(scope: Scope, name: string): VarEvent[] {
    let named = this.eventsByName.get(scope.fn);
    if (!named) {
      named = new Map();
      for (const event of this.eventsOf(scope)) {
        const list = named.get(event.name);
        if (list) {
          list.push(event);
        } else {
          named.set(event.name, [event]);
        }
      }
      this.eventsByName.set(scope.fn, named);
    }
    return named.get(name) ?? [];
  }

  /** A variable's type at an offset: the last place before it where the variable took a type. */
  private varType(scope: Scope, name: string, offset: number, depth: number): string | undefined {
    if (name === '$this') {
      return scope.classFqn && `\\${scope.classFqn}`;
    }
    if (depth > MAX_DEPTH) {
      return undefined;
    }
    // An assignment whose type cannot be told leaves the earlier type standing, so a `@var` above it still counts.
    // A narrowed region may end where the variable asked about does, as in `$x === null ? 0 : $x`, and still holds it.
    const events = this.eventsNamed(scope, name);
    // The events are in source order, and a generated function can hold thousands for one variable: the last one that counts is found by halving.
    let low = 0;
    let high = events.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (events[middle].at <= offset) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    for (let n = low - 1; n >= 0; n--) {
      const event = events[n];
      if (event.asOf !== undefined) {
        if (event.at === offset) {
          continue;
        }
        // An assignment inside the narrowed region outlives it; otherwise the type is what it was before the test.
        let assigned = false;
        for (let inner = n - 1; inner >= 0 && events[inner].at > event.since! && !assigned; inner--) {
          assigned = (events[inner].expr ?? events[inner].each) !== undefined && events[inner].at < event.at;
        }
        if (assigned) {
          continue;
        }
        return this.varType(scope, name, event.asOf, depth + 1);
      }
      if (event.notNullAsOf !== undefined) {
        const before = this.varType(scope, name, event.notNullAsOf, depth + 1);
        return nonNull(before);
      }
      const type = event.outer
        ? scope.path.length > 1 ? this.varType(this.scopeOf(scope.doc, scope.path.slice(0, -1)), name, scope.fn.start, depth + 1) : undefined
        : event.type
          ?? (event.passed && this.passedType(scope.doc, event.passed.fn, event.passed.index, depth + 1))
          ?? (event.expr && this.typeOf(scope.doc, event.expr, depth + 1))
          ?? (event.each && elementOf(this.typeOf(scope.doc, event.each, depth + 1)));
      if (type) {
        return type;
      }
    }
    return undefined;
  }

  // Types -----------------------------------------------------------------------

  private classOfName(scope: Scope, name: string): string | undefined {
    switch (name.toLowerCase()) {
      case 'self': case 'static':
        return scope.classFqn;
      case 'parent':
        return scope.classFqn && this.index.lookup('class', scope.classFqn)[0]?.extends?.[0];
      default:
        return resolveName(scope.context, name, 'class');
    }
  }

  /** The type of the class side of `X::member`: a class name, or an expression holding an object. */
  private classType(doc: Doc, scope: Scope, node: Node, depth = 0): string | undefined {
    if (node.kind !== 'Name') {
      return this.typeOf(doc, node, depth);
    }
    const fqn = this.classOfName(scope, node.name);
    return fqn && `\\${fqn}`;
  }

  private membersNamed(type: string | undefined, kinds: SymKind[], name: string): Sym[] {
    return classParts(type).flatMap((fqn) => this.index.member(fqn, kinds, name) ?? []);
  }

  /** The type of a member of each class in `type`. `call` is the call that reaches it, when it is one. */
  private memberType(type: string | undefined, kinds: SymKind[], name: string, call?: { doc: Doc; node: Call; depth: number }): string | undefined {
    return unionOf(atomicParts(type).map((part) => {
      const [fqn] = classParts(part);
      const member = fqn === undefined ? undefined : this.index.member(fqn, kinds, name);
      if (!member) {
        return undefined;
      }
      if (call) {
        const meta = this.metaReturnType(call.doc, call.node, member, call.depth);
        if (meta) {
          return meta;
        }
      }
      const binding = member.type ? this.receiverBinding(part, member) : undefined;
      if (!member.type || !binding) {
        return member.type;
      }
      const { bound, own, owner } = binding;
      if (owner.kind === 'enum' && member.container === 'UnitEnum' && member.name.toLowerCase() === 'cases') {
        return `\\${owner.fqn}[]`;
      }
      const returned = call ? this.returned(call.doc, call.node, member, call.depth, bound, own) : bind(member.type, bound, own);
      return returned?.replace(/\bstatic\b/g, () => `\\${owner.fqn}`);
    }));
  }

  /**
   * What the templates of the class that declares `member` are bound to when it is reached through `part`, one
   * class of a receiver's type: `Box<User>` supplies the class's own templates in order, and an inherited member's
   * belong to a class above, bound through the tags on the way. `own` is the declaring class's template names.
   */
  private receiverBinding(part: string, member: Sym): { bound: Map<string, string>; own: string[]; owner: Sym } | undefined {
    const [fqn] = classParts(part);
    const owner = fqn === undefined ? undefined : this.index.lookup('class', fqn)[0];
    if (!owner) {
      return undefined;
    }
    const supplied = splitTop(/<(.*)>$/.exec(part)?.[1] ?? '', ',');
    const inherited = member.container?.toLowerCase() !== owner.fqn.toLowerCase();
    const own = (inherited ? this.index.lookup('class', member.container!)[0] : owner)?.templates ?? [];
    const given = new Map((owner.templates ?? []).flatMap((template, n) => (supplied[n] ? [[template, supplied[n]] as const] : [])));
    return { bound: inherited ? this.boundAbove(owner, given, member.container!) : given, own, owner };
  }

  /**
   * The type of an untyped parameter of a closure passed to a call, as the callable type of the parameter it is
   * passed for says: `callable(User): void`, `Closure(TValue, TKey): mixed`. Templates are bound from the class of
   * the object the method is called on and from the call's other arguments. Nothing when a template is left
   * unbound, when the callee is not certain, or when the argument's place among the parameters cannot be told.
   */
  private passedType(doc: Doc, fn: FunctionDecl, index: number, depth: number): string | undefined {
    if (depth > MAX_DEPTH) {
      return undefined;
    }
    const path = pathAt(doc.program, fn.start);
    const at = path.indexOf(fn);
    const arg = path[at - 1];
    const call = path[at - 2];
    if (at < 2 || arg?.kind !== 'Arg' || arg.spread || (call?.kind !== 'Call' && call?.kind !== 'New')) {
      return undefined;
    }
    const sym = this.callee(doc, path.slice(0, at - 1), true, depth + 1);
    const params = sym?.params ?? [];
    const position = call.args.indexOf(arg);
    const last = params[params.length - 1];
    const param = arg.name
      ? params.find((candidate) => candidate.name.slice(1).toLowerCase() === arg.name!.name.toLowerCase())
      : call.args.slice(0, position).some((before) => before.name || before.spread) ? undefined
      : params[position] ?? (last?.variadic ? last : undefined);
    const wanted = callableParams(param?.type)?.[index];
    if (!sym || wanted === undefined) {
      return undefined;
    }
    let bound = new Map<string, string>();
    let own: string[] = [];
    let owner: Sym | undefined;
    if (call.kind === 'Call' && call.callee.kind === 'Member' && sym.container) {
      const parts = splitTop(this.typeOf(doc, call.callee.object, depth + 1) ?? '', '|');
      const binding = parts.length === 1 ? this.receiverBinding(parts[0], sym) : undefined;
      if (!binding) {
        return undefined;
      }
      ({ bound, own, owner } = binding);
    }
    if (call.kind === 'Call') {
      this.bindArgs(doc, call, sym, depth, bound);
    }
    // `static` is the class of the object called on, which only a method call says.
    const type = bind(wanted, bound, [...own, ...(sym.templates ?? [])])?.replace(/\bstatic\b/g, () => (owner ? `\\${owner.fqn}` : '\0'));
    return type && type !== 'mixed' && !type.includes('\0') ? type : undefined;
  }

  /**
   * What the templates of `container`, a class above `owner`, are bound to: each class on the way gives its
   * parents' templates what its `@extends`, `@implements` or `@use` tag says, in terms of its own, which
   * `bound` gives for `owner`. A template no tag gives is left unbound.
   */
  private boundAbove(owner: Sym, bound: ReadonlyMap<string, string>, container: string): Map<string, string> {
    const wanted = container.toLowerCase();
    const pending: [Sym, ReadonlyMap<string, string>][] = [[owner, bound]];
    const seen = new Set<Sym>();
    while (pending.length > 0) {
      const [cls, mine] = pending.pop()!;
      seen.add(cls);
      for (const name of [...(cls.traits ?? []), ...(cls.extends ?? []), ...(cls.implements ?? [])]) {
        const parent = this.index.lookup('class', name)[0];
        if (!parent || seen.has(parent)) {
          continue;
        }
        const args = cls.supplies?.[name.toLowerCase()] ?? [];
        const theirs = new Map((parent.templates ?? []).flatMap((template, n) => {
          const type = args[n] && bind(args[n], mine, cls.templates ?? []);
          return type ? [[template, type] as const] : [];
        }));
        if (parent.fqn.toLowerCase() === wanted) {
          return theirs;
        }
        pending.push([parent, theirs]);
      }
    }
    return new Map();
  }

  /**
   * What a call to `sym` returns. A template in the return type is bound from
   * the arguments: `T` takes the argument's type, `class-string<T>` the class
   * a `Foo::class` argument names, and `T[]` or `iterable<T>` an element's type.
   */
  private returned(doc: Doc, call: Call, sym: Sym, depth: number, bound = new Map<string, string>(), outer: readonly string[] = []): string | undefined {
    this.bindArgs(doc, call, sym, depth, bound);
    return bind(sym.type, bound, [...(sym.templates ?? []), ...outer]);
  }

  /** Evaluates `.phpstorm.meta.php` `override(...)` rules for a function or method call. */
  private metaReturnType(doc: Doc, call: Call, sym: Sym, depth: number): string | undefined {
    if (!this.index.hasMeta) {
      return undefined;
    }
    const keys: string[] = [];
    if (sym.container) {
      keys.push(`${sym.container}::${sym.name}`);
      for (const ancestor of this.index.hierarchy(sym.container)) {
        if (ancestor.fqn.toLowerCase() !== sym.container.toLowerCase()) {
          keys.push(`${ancestor.fqn}::${sym.name}`);
        }
      }
    } else {
      keys.push(sym.fqn);
    }
    for (const key of keys) {
      for (const rule of this.index.metaOverrides(key)) {
        const arg = call.args[rule.arg]?.value;
        if (!arg) {
          continue;
        }
        if (rule.kind === 'type') {
          const t = this.typeOf(doc, arg, depth + 1);
          if (t) {
            return t;
          }
        } else if (rule.kind === 'elementType') {
          const elem = elementOf(this.typeOf(doc, arg, depth + 1));
          if (elem) {
            return elem;
          }
        } else if (rule.kind === 'map' && rule.map) {
          if (arg.kind === 'Static' && arg.member.kind === 'Ident' && arg.member.name.toLowerCase() === 'class') {
            const clsType = this.classType(doc, this.scopeAt(doc, arg.start), arg.class, depth + 1);
            const pattern = rule.map[''];
            if (clsType && pattern) {
              return pattern.includes('@') ? pattern.replace('@', clsType) : pattern;
            }
          } else if (arg.kind === 'Literal' && arg.type === 'string' && !arg.parts) {
            const folded = foldLiteral('string', doc.src.slice(arg.start, arg.end))?.value;
            if (typeof folded === 'string' && Object.hasOwn(rule.map, folded)) {
              const mapped = rule.map[folded];
              if (mapped && !mapped.includes('@')) {
                return mapped.startsWith('\\') ? mapped : `\\${mapped}`;
              }
            }
          }
        }
      }
    }
    return undefined;
  }

  /** Binds the callee's own templates from the arguments of a call to it, into `bound`; see `returned`. */
  private bindArgs(doc: Doc, call: Call, sym: Sym, depth: number, bound: Map<string, string>): void {
    const templates = sym.templates ?? [];
    for (const [n, param] of (templates.length > 0 ? sym.params ?? [] : []).entries()) {
      const value = call.args[n]?.name ? undefined : call.args[n]?.value;
      const wanted = param.type?.replace(/^\?/, '');
      const inner = /^(class-string|array|list|iterable)<(?:.*,\s*)?(\w+)>$/.exec(wanted ?? '') ?? /^()(\w+)\[\]$/.exec(wanted ?? '');
      const template = inner ? inner[2] : wanted;
      if (!value || !template || !templates.includes(template) || bound.has(template)) {
        continue;
      }
      const given = inner?.[1] === 'class-string'
        ? value.kind === 'Static' && value.member.kind === 'Ident' && value.member.name.toLowerCase() === 'class'
          ? this.classType(doc, this.scopeAt(doc, value.start), value.class, depth + 1) : undefined
        : inner ? elementOf(this.typeOf(doc, value, depth + 1)) : this.typeOf(doc, value, depth + 1);
      if (given) {
        bound.set(template, given);
      }
    }
  }

  /** The type of an expression, or undefined when it cannot be told. */
  typeOf(doc: Doc, expr: Node, depth = 0): string | undefined {
    if (depth > MAX_DEPTH) {
      return undefined;
    }
    const of = (node: Node | undefined): string | undefined => (node ? this.typeOf(doc, node, depth + 1) : undefined);
    const scope = (): Scope => this.scopeFor(doc, expr);
    switch (expr.kind) {
      case 'Literal':
        return expr.type;
      case 'Array': {
        const first = of(expr.items[0]?.value);
        return first && !first.includes('|') ? `${first}[]` : 'array';
      }
      case 'Cast':
        return CAST_TYPES[expr.type] ?? expr.type;
      case 'Function':
        return '\\Closure';
      case 'Assign':
        return of(expr.value);
      case 'Ternary':
        return union(of(expr.then ?? expr.cond), of(expr.else));
      case 'Match':
        return unionOf(expr.arms.map((arm) => of(arm.body)));
      case 'Binary':
        return expr.op === '??' ? union(nonNull(of(expr.left)), of(expr.right))
          : expr.op === '.' ? 'string'
          : /^(&&|\|\||and|or|xor|instanceof|[=!<>]=*|<>)$/.test(expr.op) ? 'bool'
          : undefined;
      case 'Unary':
        return expr.op === 'clone' ? of(expr.operand) : expr.op === '!' ? 'bool' : undefined;
      case 'Variable':
        return this.varType(scope(), expr.name, expr.start, depth + 1);
      case 'New':
        return expr.class.kind === 'Name' ? this.classType(doc, scope(), expr.class) : undefined;
      case 'Index': {
        // A plain key picks its entry out of an array shape: `$row['user']` of `array{user: User}`.
        const written = expr.index?.kind === 'Literal' && !expr.index.parts ? doc.src.slice(expr.index.start, expr.index.end) : '';
        const key = /^(?:'([^'\\]*)'|"([^"\\$]*)"|(\d+))$/.exec(written);
        return elementOf(of(expr.object), key ? key[1] ?? key[2] ?? key[3] : undefined);
      }
      case 'Member':
        return expr.name.kind === 'Ident' ? this.memberType(of(expr.object), ['property'], expr.name.name) : undefined;
      case 'Static': {
        const owner = this.classType(doc, scope(), expr.class, depth + 1);
        if (expr.member.kind === 'Variable' && !expr.braced) {
          return this.memberType(owner, ['property'], expr.member.name.slice(1));
        }
        if (expr.member.kind !== 'Ident') {
          return undefined;
        }
        return expr.member.name.toLowerCase() === 'class' ? 'string' : this.memberType(owner, ['classConst', 'case'], expr.member.name);
      }
      case 'Call': {
        // PHP 8.1 first-class callable syntax (`strlen(...)`, `$obj->m(...)`, `Foo::create(...)`) always yields a Closure.
        if (expr.args.length === 1 && !expr.args[0].value) {
          return '\\Closure';
        }
        const callee = expr.callee;
        if (callee.paren) {
          return undefined;
        }
        const call = { doc, node: expr, depth };
        // Laravel's container makes what a name is bound to: `app('billing')`, `$this->app->make('billing')`.
        const first = expr.args[0]?.value;
        const made = first && keyAt(doc.info.keys, first.start + 1);
        if (made?.kind === 'binding' && made.made && made.start === first!.start + 1) {
          const target = this.index.bound(made.name);
          return target ? `\\${target}` : undefined;
        }
        if (callee.kind === 'Name') {
          const [sym] = this.named(scope().context, callee.name, 'function');
          if (!sym) {
            return undefined;
          }
          return this.metaReturnType(doc, expr, sym, depth) ?? this.returned(doc, expr, sym, depth);
        }
        if (callee.kind === 'Member' && callee.name.kind === 'Ident') {
          return this.memberType(of(callee.object), ['method'], callee.name.name, call);
        }
        if (callee.kind === 'Static' && callee.member.kind === 'Ident') {
          return this.memberType(this.classType(doc, scope(), callee.class, depth + 1), ['method'], callee.member.name, call);
        }
        return undefined;
      }
      case 'Name':
        return this.named(scope().context, expr.name, 'const')[0]?.type;
      default:
        return undefined;
    }
  }

  /** Local fallback for non-indexed documents (such as Git diff snapshots) where a symbol lives only in `doc.info`. */
  private localSymbols(doc: Doc, table: NameKind, fqn: string): Sym[] {
    if (this.index.files.has(doc.uri)) {
      return [];
    }
    const lower = fqn.toLowerCase();
    return doc.info.symbols.filter((sym) => tableOf(sym.kind) === table && sym.fqn.toLowerCase() === lower);
  }

  /** Local member fallback for non-indexed documents (such as Git diff snapshots) whose class was renamed or changed. */
  private localMembers(doc: Doc, type: string | undefined, kinds: SymKind[], name: string): Sym[] {
    if (this.index.files.has(doc.uri) || !type) {
      return [];
    }
    const wanted = name.toLowerCase();
    const out: Sym[] = [];
    for (const fqn of classParts(type)) {
      const lower = fqn.toLowerCase();
      for (const sym of doc.info.symbols) {
        if (sym.members && sym.fqn.toLowerCase() === lower) {
          for (const member of sym.members) {
            if (kinds.includes(member.kind) && (member.kind === 'property' || member.kind === 'classConst' || member.kind === 'case'
              ? member.name === name : member.name.toLowerCase() === wanted)) {
              out.push(member);
            }
          }
        }
      }
    }
    return out;
  }

  /** The declarations of a function or constant name. An unqualified one falls back to the global namespace, as PHP does. */
  private named(context: NameContext, name: string, table: NameKind, doc?: Doc): Sym[] {
    const qualified = resolveName(context, name, table);
    const found = this.index.lookup(table, qualified);
    if (found.length > 0) {
      return found;
    }
    if (doc) {
      const local = this.localSymbols(doc, table, qualified);
      if (local.length > 0) {
        return local;
      }
    }
    if (name.includes('\\')) {
      return [];
    }
    const global = this.index.lookup(table, name);
    return global.length > 0 || !doc ? global : this.localSymbols(doc, table, name);
  }

  // Resolution ------------------------------------------------------------------

  /** What the name at the end of `path` refers to. */
  resolve(doc: Doc, path: Node[], depth = 0): Resolved | undefined {
    if (depth > MAX_DEPTH) {
      return undefined;
    }
    const node = path[path.length - 1];
    const parent = path[path.length - 2];
    const grand = path[path.length - 3];
    if (node.kind === 'Literal') {
      return this.callableMethod(doc, path, depth);
    }
    if (node.kind !== 'Name' && node.kind !== 'Ident' && node.kind !== 'Variable') {
      return undefined;
    }
    const at = (syms: Sym[], start = node.start): Resolved | undefined => (syms.length > 0 ? { start, end: node.end, syms } : undefined);
    const declared = node.kind === 'Name' ? undefined : doc.info.byStart.get(node.start);
    if (declared) {
      return at([declared]);
    }
    const scope = this.scopeOf(doc, path);
    const called = grand?.kind === 'Call' && grand.callee === parent && !parent.paren;
    if (node.kind === 'Name') {
      // Only the last segment is the symbol's own name; the rest is its namespace.
      const start = node.end - (node.name.length - node.name.lastIndexOf('\\') - 1);
      if (node.as === 'namespace') {
        return undefined;
      }
      if (parent?.kind === 'UseItem') {
        return at(this.index.lookup(tableOf(node.as), node.name.replace(/^\\/, '')), start);
      }
      if (node.as !== 'class') {
        return at(this.named(scope.context, node.name, node.as, doc), start);
      }
      const fqn = this.classOfName(scope, node.name);
      if (!fqn) {
        return undefined;
      }
      const found = this.index.lookup('class', fqn);
      return at(found.length > 0 ? found : this.localSymbols(doc, 'class', fqn), start);
    }
    if (parent?.kind === 'Member' && parent.name === node && node.kind === 'Ident') {
      const receiver = this.typeOf(doc, parent.object, depth + 1);
      const kinds: SymKind[] = called ? ['method'] : ['property'];
      const found = this.membersNamed(receiver, kinds, node.name);
      return at(found.length > 0 ? found : this.localMembers(doc, receiver, kinds, node.name));
    }
    // In `A::{$b}` the braces hold an expression, and `$b` is the variable it looks like.
    if (parent?.kind === 'Static' && parent.member === node && !parent.braced) {
      const owner = this.classType(doc, scope, parent.class, depth + 1);
      const kinds: SymKind[] = node.kind === 'Variable' ? ['property'] : called ? ['method'] : ['classConst', 'case'];
      const memberName = node.kind === 'Variable' ? node.name.slice(1) : node.name;
      const found = this.membersNamed(owner, kinds, memberName);
      return at(found.length > 0 ? found : this.localMembers(doc, owner, kinds, memberName));
    }
    if (node.kind !== 'Variable' || !node.name) {
      return undefined;
    }
    if (node.name === '$this') {
      return scope.classFqn ? at(this.index.lookup('class', scope.classFqn)) : undefined;
    }
    // Inside a constructor, a variable matching a promoted parameter refers to that promoted property.
    if (scope.fn.kind === 'Function' && scope.fn.name?.name.toLowerCase() === '__construct') {
      const promoted = scope.fn.params.find((param) => param.modifiers.length > 0 && param.name.name === node.name);
      const prop = promoted && doc.info.byStart.get(promoted.name.start);
      if (prop) {
        return { start: node.start, end: node.end, syms: [prop], type: prop.type };
      }
    }
    // On the left of an assignment the variable has the type being assigned.
    const offset = parent?.kind === 'Assign' && parent.target === node ? parent.end : node.end;
    return { start: node.start, end: node.end, syms: [], variable: { name: node.name, fn: scope.fn }, type: this.varType(scope, node.name, offset, depth + 1) };
  }

  /**
   * The method a string names in an array callable: `'save'` in `[$user, 'save']` or `[User::class, 'save']`. Only
   * a pair whose first item is `X::class` or an object of a known class, and whose string is a name that class has a
   * method by, is taken for one; any other pair of values is data. The span is the name inside the quotes.
   */
  private callableMethod(doc: Doc, path: Node[], depth = 0): Resolved | undefined {
    const [node, item, list] = [path[path.length - 1], path[path.length - 2], path[path.length - 3]];
    if (node.kind === 'Literal' && node.type === 'string' && !node.parts) {
      const named = this.staticCallable(doc, node) ?? (list?.kind === 'Attr' ? this.attributeMethod(doc, path) : undefined);
      if (named) {
        return named;
      }
    }
    if (node.kind !== 'Literal' || node.type !== 'string' || node.parts || item?.kind !== 'Item' || list?.kind !== 'Array'
      || list.items.length !== 2 || list.items[1] !== item || list.items.some((each) => each.key || each.spread || each.byRef)) {
      return undefined;
    }
    const name = /^(['"])([A-Za-z_]\w*)\1$/.exec(doc.src.slice(node.start, node.end))?.[2];
    const first = list.items[0].value;
    if (!name) {
      return undefined;
    }
    const scope = this.scopeOf(doc, path);
    const owner = first.kind === 'Static' && first.member.kind === 'Ident' && first.member.name.toLowerCase() === 'class'
      ? this.classType(doc, scope, first.class, depth + 1) : this.typeOf(doc, first, depth + 1);
    const syms = this.membersNamed(owner, ['method'], name);
    return syms.length > 0 ? { start: node.start + 1, end: node.end - 1, syms } : undefined;
  }

  /**
   * The method an attribute's argument names: `#[DataProvider('cases')]` names a method of the class it is in, and
   * `#[DataProviderExternal(Cases::class, 'all')]` one of the class its first argument names. Only the attributes in
   * `METHOD_ATTRIBUTES` are read so, and only a method the class has.
   */
  private attributeMethod(doc: Doc, path: Node[]): Resolved | undefined {
    const [node, arg, attr] = [path[path.length - 1], path[path.length - 2], path[path.length - 3]];
    if (node.kind !== 'Literal' || arg?.kind !== 'Arg' || attr?.kind !== 'Attr') {
      return undefined;
    }
    const scope = this.scopeOf(doc, path);
    const rule = METHOD_ATTRIBUTES.get(this.classOfName(scope, attr.name.name)?.toLowerCase() ?? '');
    const name = /^(['"])([A-Za-z_]\w*)\1$/.exec(doc.src.slice(node.start, node.end))?.[2];
    if (!rule || !name || argument(attr.args, rule.name, rule.position) !== node) {
      return undefined;
    }
    const of = rule.of && argument(attr.args, rule.of.name, rule.of.position);
    const owner = !rule.of ? (scope.classFqn ? `\\${scope.classFqn}` : undefined)
      : of?.kind === 'Static' && of.member.kind === 'Ident' && of.member.name.toLowerCase() === 'class' ? this.classType(doc, scope, of.class) : undefined;
    const syms = this.membersNamed(owner, ['method'], name);
    return syms.length > 0 ? { start: node.start + 1, end: node.end - 1, syms } : undefined;
  }

  /**
   * The method a string names as `'Class::method'`, the form `call_user_func`, `usort` and a route take. PHP reads
   * the class name in it as fully qualified, so `use` statements play no part. Only a class the index knows with a
   * method by that name makes it one; the span is the method's name. In double quotes a lone backslash may start an
   * escape, so such a string is left alone.
   */
  private staticCallable(doc: Doc, node: Node & { kind: 'Literal' }): Resolved | undefined {
    const quote = doc.src[node.start];
    const body = doc.src.slice(node.start + 1, node.end - 1).replaceAll('\\\\', '\0');
    if (quote === '"' && body.includes('\\')) {
      return undefined;
    }
    const parts = /^\0?((?:[A-Za-z_]\w*\0)*[A-Za-z_]\w*)::([A-Za-z_]\w*)$/.exec(body.replaceAll('\\', '\0'));
    if (!parts) {
      return undefined;
    }
    const classes = this.index.lookup('class', parts[1].replaceAll('\0', '\\'));
    const syms = classes.length === 1 ? this.membersNamed(`\\${classes[0].fqn}`, ['method'], parts[2]) : [];
    const end = node.end - 1;
    return syms.length > 0 ? { start: end - parts[2].length, end, syms } : undefined;
  }

  resolveAt(doc: Doc, offset: number): Resolved | undefined {
    return this.resolve(doc, pathAt(doc.program, offset));
  }

  /** Every place in `doc` that refers to the target, its declaration included. */
  /** Each place in `doc` that names the target; `write` marks a declaration and a place a value is stored. */
  references(doc: Doc, target: Resolved): (Span & { write: boolean })[] {
    const keyOf = (sym: Sym): string => `${sym.kind}:${sym.fqn.toLowerCase()}`;
    const keys = new Set(target.syms.map(keyOf));
    const names = new Set(target.variable ? [target.variable.name.toLowerCase()] : target.syms.flatMap((sym) => [sym.name.toLowerCase(), `$${sym.name.toLowerCase()}`]));
    const declared = new Set(target.syms.filter((sym) => sym.uri === doc.uri).map((sym) => sym.nameStart));
    const spans: (Span & { write: boolean })[] = [];
    // A method may be named in a string, as an array callable holds it.
    const methods = !target.variable && target.syms.some((sym) => sym.kind === 'method');
    walk(doc.program, (node, ancestors) => {
      const name = node.kind === 'Name' || node.kind === 'Ident' || node.kind === 'Variable' ? node.name
        : methods && node.kind === 'Literal' && node.type === 'string' && !node.parts ? doc.src.slice(node.start + 1, node.end - 1).split('::').pop() : undefined;
      if (name === undefined || !names.has(name.slice(name.lastIndexOf('\\') + 1).toLowerCase())) {
        return;
      }
      const found = this.resolve(doc, [...ancestors, node]);
      const same = target.variable
        ? found?.variable?.fn === target.variable.fn && found.variable.name === target.variable.name
        : found?.syms.some((sym) => keys.has(keyOf(sym)));
      if (found && same) {
        spans.push({ start: found.start, end: found.end, write: declared.has(found.start) || stored([...ancestors, node]) });
      }
    });
    return spans;
  }

  // Editor answers ----------------------------------------------------------------

  /** A variable as a hover and a completion show it: whether the function takes it as a parameter, its type where one is known, its name. */
  private variableText({ fn }: { fn: Node }, name: string, type: string | undefined): string {
    const parameter = fn.kind === 'Function' && fn.params.some((param) => param.name.name === name);
    return `(${parameter ? 'parameter' : 'local variable'}) ${type ? `${brief(type)} ` : ''}${name}`;
  }

  /** A hover: the declaration as PHP, then what its doc comment says. */
  hover(doc: Doc, offset: number): { span: Span; code: string; docs?: Docs; sym?: Sym } | undefined {
    const found = this.resolveAt(doc, offset);
    if (!found) {
      return this.literalHover(doc, offset) ?? this.compiledHover(doc, offset) ?? this.constructHover(doc, offset);
    }
    if (found.variable) {
      let docs: Docs | undefined;
      if (found.variable.fn.kind === 'Function' && found.variable.fn.params.some((param) => param.name.name === found.variable!.name)) {
        const fnSym = found.variable.fn.name ? doc.info.byStart.get(found.variable.fn.name.start) : undefined;
        const paramNote = (fnSym ? this.docsOf(fnSym).notes?.params : parseDoc(found.variable.fn.doc).notes.params)?.[found.variable.name];
        if (paramNote) {
          docs = { summary: paramNote };
        }
      }
      return { span: found, code: this.variableText(found.variable, found.variable.name, found.type), docs };
    }
    const [sym] = found.syms;
    return { span: found, code: describe(sym), docs: this.docsOf(sym), sym };
  }

  /**
   * A literal as Visual Studio shows `2`: its type, what the type holds, and here its value as `var_dump` prints it,
   * `int(31)` for `0x1F`, `string(5) "admin"`. A string with a variable in it has no value until it runs, and one
   * whose escapes make bytes that are not text, or that runs over lines, shows only its length; a long one is cut short.
   */
  /**
   * A magic constant or `Name::class`, with the value PHP gives it as it compiles the file, where the file alone
   * settles it. `static::class` and `$object::class` are known only as the code runs, `__CLASS__` in a trait is
   * the class using it, and a path is the machine's that runs PHP, which need not be this one: those get no value.
   */
  private compiledHover(doc: Doc, offset: number): { span: Span; code: string; docs: Docs } | undefined {
    const path = pathAt(doc.program, offset);
    const node = path.at(-1);
    const above = path.at(-2);
    if (!node || offset < node.start || offset >= node.end) {
      return undefined;
    }
    const scope = this.scopeOf(doc, path);
    const cls = path.findLast((found): found is ClassDecl => found.kind === 'Class');
    let value: string | number | undefined;
    let name: string;
    if (node.kind === 'Ident' && node.name.toLowerCase() === 'class' && above?.kind === 'Static' && above.member === node && !above.braced) {
      const of = above.class;
      name = `${doc.src.slice(of.start, of.end)}::class`;
      value = of.kind === 'Name' && !/^static$/i.test(of.name) ? this.classOfName(scope, of.name) : undefined;
    } else if (node.kind === 'Name' && node.as === 'const' && MAGIC_CONSTANTS[node.name.toUpperCase()]) {
      name = node.name.toUpperCase();
      const at = path.findLastIndex((found) => found.kind === 'Function');
      const fn = at < 0 ? undefined : path[at] as FunctionDecl;
      const method = fn && path[at - 1] === cls;
      const own = cls ? scope.classFqn : '';
      const named = fn?.name && (method ? fn.name.name : doc.info.byStart.get(fn.name.start)?.fqn ?? fn.name.name);
      const lineNumber = (): number => {
        let count = 1;
        for (let i = doc.src.indexOf('\n'); i >= 0 && i < node.start; i = doc.src.indexOf('\n', i + 1)) {
          count++;
        }
        return count;
      };
      value = {
        __LINE__: name === '__LINE__' ? lineNumber() : 0,
        __NAMESPACE__: scope.context.namespace,
        __CLASS__: cls?.classKind === 'trait' ? undefined : own,
        __TRAIT__: cls?.classKind === 'trait' ? own : '',
        __FUNCTION__: fn ? named : '',
        __METHOD__: !fn ? '' : method ? own && named && `${own}::${named}` : named,
      }[name];
    } else {
      return undefined;
    }
    const type = typeof value === 'number' ? 'int' : 'string';
    const shown = value === undefined ? undefined : dumped({ type, value });
    const summary = node.kind === 'Ident' ? 'The full name of the class, as a string.' : MAGIC_CONSTANTS[name];
    return { span: { start: node.start, end: node.end }, code: `${type} ${name}`, docs: { summary: summary + (shown ? `\n\nValue: \` ${shown} \`` : '') } };
  }

  /**
   * What the manual says of a construct that is written like a function and is none: `array(`, `isset(`, `echo`,
   * `require`. The stubs declare each as a function for this. The word is the construct only where the tree has
   * it start an array, a call, a statement or an operator, so not in a comment, a string, a type or a member's name.
   */
  private constructHover(doc: Doc, offset: number): { span: Span; code: string; docs: Docs; sym: Sym } | undefined {
    const node = pathAt(doc.program, offset).at(-1);
    const word = node && /^\w+/.exec(doc.src.slice(node.start, node.start + 16))?.[0];
    if (!word || !['Array', 'Name', 'Simple', 'Unary'].includes(node.kind) || offset >= node.start + word.length) {
      return undefined;
    }
    const [sym] = this.index.lookup('function', word.toLowerCase());
    return sym && { span: { start: node.start, end: node.start + word.length }, code: describe(sym), docs: this.docsOf(sym), sym };
  }

  private literalHover(doc: Doc, offset: number): { span: Span; code: string; docs: Docs } | undefined {
    const node = pathAt(doc.program, offset).at(-1);
    if (node?.kind !== 'Literal' || offset < node.start || offset >= node.end) {
      return undefined;
    }
    const span = { start: node.start, end: node.end };
    const text = doc.src.slice(node.start, node.end);
    // An integer past what an integer holds is a float, as PHP reads it.
    const folded = node.type === 'string' ? undefined : foldLiteral(node.type, text);
    const type = folded?.type ?? node.type;
    const value = node.type === 'string' ? this.dumpedString(text, node.parts !== undefined) : dumped(folded ?? { type: node.type });
    const fence = value && /`/.test(value) ? '``' : '`';
    return { span, code: type, docs: { summary: LITERAL_TYPES[type] + (value ? `\n\nValue: ${fence} ${value} ${fence}` : '') } };
  }

  /** A string literal as `var_dump` prints it, where its bytes are known. */
  private dumpedString(text: string, parts: boolean): string | undefined {
    // A plain string of any text is its text; the folder reads escapes, as bytes, of strings written in ASCII.
    const plain = !parts && /^(['"])[^\\]*\1$/.test(text) ? text.slice(1, -1) : undefined;
    const folded = parts || plain !== undefined ? undefined : foldLiteral('string', text)?.value;
    const bytes = plain !== undefined ? new TextEncoder().encode(plain).length : typeof folded === 'string' ? folded.length : undefined;
    const shown = plain ?? (typeof folded === 'string' && !/[\x80-\xff]/.test(folded) ? folded : undefined);
    if (bytes === undefined) {
      return undefined;
    }
    if (shown === undefined || /[\r\n]/.test(shown)) {
      return `string(${bytes})`;
    }
    return `string(${bytes}) "${shown.length > 200 ? `${shown.slice(0, 200)}...` : shown}"`;
  }

  /** The function, method or constructor that the call or `new` at the end of `path` reaches. */
  callee(doc: Doc, path: Node[], unique = false, depth = 0): Sym | undefined {
    if (depth > MAX_DEPTH) {
      return undefined;
    }
    const node = path[path.length - 1];
    let syms: Sym[] = [];
    if (node.kind === 'New' || node.kind === 'Attr') {
      const target = node.kind === 'Attr' ? node.name : node.class;
      const type = target.kind === 'Name' ? this.classType(doc, this.scopeOf(doc, path), target, depth + 1) : undefined;
      syms = this.membersNamed(type, ['method'], '__construct');
    } else if (node.kind === 'Call' && !node.callee.paren) {
      const callee = node.callee;
      const name = callee.kind === 'Member' ? callee.name : callee.kind === 'Static' ? callee.member : undefined;
      syms = this.resolve(doc, name ? [...path, callee, name] : [...path, callee], depth + 1)?.syms ?? [];
    }
    // A plain `strlen()` in a namespace is the namespace's function where one is loaded and PHP's own otherwise.
    // When another file declares the namespace's, as a test does to stand in for PHP's, which one runs is not known.
    const [only] = syms;
    const shadowing = unique && only?.kind === 'function' && only.fqn.includes('\\') && only.uri !== doc.info.uri
      && node.kind === 'Call' && node.callee.kind === 'Name' && !node.callee.name.includes('\\')
      && !contextAt(doc.info, node.start).uses.function.has(node.callee.name.toLowerCase())
      && this.index.lookup('function', node.callee.name).length > 0;
    // A name declared more than once, as a polyfill is, has no single signature to hold a call to.
    return unique && (syms.length !== 1 || shadowing) ? undefined : only;
  }

  /** What implements the class or method at an offset: the classes below it, or their versions of the method. */
  implementations(doc: Doc, offset: number): Sym[] {
    return (this.resolveAt(doc, offset)?.syms ?? []).flatMap((sym) => this.implementationsOf(sym));
  }

  implementationsOf(sym: Sym): Sym[] {
    if (sym.kind === 'method' && sym.container) {
      const wanted = sym.name.toLowerCase();
      const found: Sym[] = [];
      const seen = new Set<Sym>();
      const add = (member: Sym): void => {
        if (!seen.has(member)) {
          seen.add(member);
          found.push(member);
        }
      };
      const classes = [...this.index.descendants(sym.container), ...this.index.preferences(sym.container).flatMap((pref) => this.index.lookup('class', pref.type))];
      for (const cls of classes) {
        for (const member of cls.members ?? []) {
          if (member.kind === 'method' && !member.magic && !member.modifiers.includes('abstract') && member.name.toLowerCase() === wanted) {
            add(member);
          }
        }
      }
      // Magento DI plugins (`before*`, `after*`, `around*`) intercepting this method.
      const pluginNames = new Set([`before${wanted}`, `after${wanted}`, `around${wanted}`]);
      for (const plugin of this.index.pluginsFor(sym.container)) {
        for (const cls of this.index.lookup('class', plugin.plugin)) {
          for (const member of cls.members ?? []) {
            if (member.kind === 'method' && !member.magic && pluginNames.has(member.name.toLowerCase())) {
              add(member);
            }
          }
        }
      }
      return found;
    }
    if (sym.members && !sym.container) {
      const descendants = this.index.descendants(sym.fqn);
      const prefs = this.index.preferences(sym.fqn).flatMap((pref) => this.index.lookup('class', pref.type));
      if (prefs.length === 0) {
        return descendants;
      }
      const seen = new Set(descendants);
      return [...descendants, ...prefs.filter((cls) => !seen.has(cls))];
    }
    return [];
  }

  /**
   * Whether `implementationsOf` would find anything, worked out without
   * listing the classes below: a code lens asks this of every declaration in
   * a file, and in a long chain of classes each has all the rest below it.
   * The classes below are visited nearest first and the search stops at the
   * first that declares the method, so a chain in which every class
   * overrides it costs one step a method.
   */
  implemented(sym: Sym): boolean {
    if (sym.kind !== 'method' || !sym.container) {
      return sym.members !== undefined && !sym.container
        && (this.index.subtypes(sym.fqn).length > 0
          || this.index.preferences(sym.fqn).some((pref) => this.index.lookup('class', pref.type).length > 0));
    }
    const wanted = sym.name.toLowerCase();
    const declares = (cls: Sym): boolean => (cls.members ?? []).some((member) =>
      member.kind === 'method' && !member.magic && !member.modifiers.includes('abstract') && member.name.toLowerCase() === wanted);
    const plugins = this.index.pluginsFor(sym.container);
    if (plugins.length > 0) {
      const pluginNames = new Set([`before${wanted}`, `after${wanted}`, `around${wanted}`]);
      if (plugins.some((plugin) => this.index.lookup('class', plugin.plugin).some((cls) =>
        (cls.members ?? []).some((member) => member.kind === 'method' && !member.magic && pluginNames.has(member.name.toLowerCase()))))) {
        return true;
      }
    }
    // Most method names are declared once, and then there is nothing below to look for.
    if (!this.namedElsewhere(sym)) {
      return false;
    }
    if (this.index.preferences(sym.container).some((pref) => this.index.lookup('class', pref.type).some(declares))) {
      return true;
    }
    const seen = new Set([sym.container.toLowerCase()]);
    const queue = [sym.container];
    for (let i = 0; i < queue.length; i++) {
      for (const child of this.index.subtypes(queue[i])) {
        if (!seen.has(child.fqn.toLowerCase())) {
          if (declares(child)) {
            return true;
          }
          seen.add(child.fqn.toLowerCase());
          queue.push(child.fqn);
        }
      }
    }
    return false;
  }

  /** Whether a class other than the method's own declares a method of its name. */
  private namedElsewhere(sym: Sym): boolean {
    const owner = sym.container?.toLowerCase();
    return this.index.methodsNamed(sym.name.toLowerCase()).some((other) => other.container?.toLowerCase() !== owner);
  }

  /**
   * What a declaration's doc comment says, in words. A method that says nothing, or only `{@inheritDoc}`, says what
   * the nearest method it overrides says, as a parent's documentation carries down.
   */
  docsOf(sym: Sym): Docs {
    const own = (of: Sym): boolean => Boolean((of.summary && !/^\{@inheritdoc\}$/i.test(of.summary)) || of.notes);
    const from = own(sym) ? sym : this.bases(sym).find(own) ?? sym;
    const summary = from.summary && !/^\{@inheritdoc\}$/i.test(from.summary) ? from.summary.replace(/\{@inheritdoc\}/gi, '').trim() : undefined;
    return { summary: summary || undefined, notes: from.notes, deprecated: sym.deprecated };
  }

  /** The methods a method overrides or implements: its namesakes in the classes, traits and interfaces above its own. A private one is not inherited. */
  bases(sym: Sym): Sym[] {
    const inherited = this.basesOf(sym, false);
    if (sym.kind !== 'method' || !sym.container) {
      return inherited;
    }
    // A Magento plugin method (`beforeSave`, `afterSave`, `aroundSave`) links back to the intercepted target method.
    const match = /^(?:before|after|around)([A-Z]\w*)$/.exec(sym.name);
    if (!match) {
      return inherited;
    }
    const targetName = match[1].toLowerCase();
    const seen = new Set(inherited);
    const out = [...inherited];
    for (const reg of this.index.pluginTargets(sym.container)) {
      const method = this.index.member(reg.target, ['method'], targetName);
      if (method && !seen.has(method)) {
        seen.add(method);
        out.push(method);
      }
    }
    return out;
  }

  /** The nearest of `bases`, found without walking any further up: what a code lens names. */
  base(sym: Sym): Sym | undefined {
    return this.basesOf(sym, true)[0];
  }

  /** The classes above, depth first in the order PHP looks members up: traits, then the parent, then interfaces. */
  private basesOf(sym: Sym, first: boolean): Sym[] {
    if (sym.kind !== 'method' || !sym.container || !this.namedElsewhere(sym)) {
      return [];
    }
    const wanted = sym.name.toLowerCase();
    const root = this.index.lookup('class', sym.container)[0];
    const out: Sym[] = [];
    const seen = new Set<Sym>(root ? [root] : []);
    const stack = root ? [root] : [];
    while (stack.length > 0 && !(first && out.length > 0)) {
      const cls = stack.pop()!;
      if (cls !== root) {
        out.push(...(cls.members ?? []).filter((member) => member.kind === 'method' && !member.modifiers.includes('private') && member.name.toLowerCase() === wanted));
      }
      const parents = [...(cls.traits ?? []), ...(cls.extends ?? []), ...(cls.implements ?? [])].flatMap((name) => this.index.lookup('class', name)[0] ?? []);
      for (const parent of parents.reverse()) {
        if (!seen.has(parent)) {
          seen.add(parent);
          stack.push(parent);
        }
      }
    }
    return out;
  }

  /** The name of what is at an offset, written out in full: `App\User`, `App\User::save()`, `App\User::$name`, `App\User::LIMIT`. */
  qualifiedName(doc: Doc, offset: number): string | undefined {
    const sym = this.resolveAt(doc, offset)?.syms[0];
    return !sym ? undefined
      : sym.kind === 'function' || sym.kind === 'method' ? `${sym.fqn}()`
      : sym.kind === 'property' ? `${sym.container}::$${sym.name}`
      : sym.fqn;
  }

  /**
   * What each `@see` in the file's doc comments names, where one declaration answers: `@see User`,
   * `@see User::save()`, `@see User::$name`, `@see User::LIMIT`, `@see helper()`. Names resolve as code at the
   * comment would, `self` included. A URL, or a name nothing or more than one thing answers to, is left alone.
   */
  seeReferences(doc: Doc): (Span & { sym: Sym })[] {
    if (!doc.src.includes('@see')) {
      return [];
    }
    const out: (Span & { sym: Sym })[] = [];
    const scan = (from: number, to: number): void => {
      for (const comment of doc.src.slice(from, to).matchAll(/\/\*\*[\s\S]*?(?:\*\/|$)/g)) {
        if (!comment[0].endsWith('*/')) {
          continue;
        }
        const base = from + comment.index;
        for (const see of comment[0].matchAll(/@see[ \t]+(\\?[A-Za-z_][\w\\]*)(?:::(\$?[A-Za-z_]\w*))?(\(\))?(?![\w\\:/.$])/g)) {
          const start = base + see.index + /@see[ \t]+/.exec(see[0])![0].length;
          const [, name, member, called] = see;
          // Names resolve under the namespace and imports in force at the comment; at file level the innermost node is the whole file.
          const scope = { ...this.scopeOf(doc, pathAt(doc.program, base)), context: contextAt(doc.info, base) };
          let found: Sym[];
          if (member) {
            const fqn = this.classOfName(scope, name);
            const kinds: SymKind[] = member.startsWith('$') ? ['property'] : called ? ['method'] : ['classConst', 'case', 'method'];
            found = fqn ? kinds.flatMap((kind) => this.index.member(fqn, [kind], member.replace(/^\$/, '')) ?? []) : [];
          } else if (called) {
            found = this.named(scope.context, name, 'function');
          } else {
            const fqn = this.classOfName(scope, name);
            found = fqn ? this.index.lookup('class', fqn) : [];
          }
          if (found.length === 1) {
            out.push({ start, end: start + see[0].length - /@see[ \t]+/.exec(see[0])![0].length, sym: found[0] });
          }
        }
      }
    };
    let last = 0;
    for (const token of lex(doc.src)) {
      scan(last, token.start);
      last = token.end;
    }
    scan(last, doc.src.length);
    return out;
  }

  /** The class or function declared around an offset, the outermost one, or nothing at file level. */
  declarationAt(doc: Doc, offset: number): Sym | undefined {
    return doc.info.symbols.find((sym) => (sym.members || sym.kind === 'function') && sym.start <= offset && offset < sym.end);
  }

  /**
   * What the code in `span` needs: each class, function and constant it names,
   * once, in the order first named. `use` lines, `self` and `static` are left
   * out, and so is `except`, the declaration the span holds.
   */
  dependencies(doc: Doc, span: Span, except?: Sym): Sym[] {
    const keyOf = (sym: Sym): string => `${sym.kind === 'function' || sym.kind === 'const' ? sym.kind : 'class'}:${sym.fqn.toLowerCase()}`;
    const found = new Map<string, Sym>();
    walk(doc.program, (node, ancestors) => {
      // An import is not a use: an unused one needs nothing.
      if (node.end <= span.start || node.start >= span.end || node.kind === 'Use') {
        return false;
      }
      if (node.kind === 'Name' && !/^(self|static)$/i.test(node.name)) {
        const [sym] = this.resolve(doc, [...ancestors, node])?.syms ?? [];
        if (sym && !sym.container && !(except && keyOf(sym) === keyOf(except)) && !found.has(keyOf(sym))) {
          found.set(keyOf(sym), sym);
        }
      }
      return true;
    });
    return [...found.values()];
  }

  /**
   * What in `doc` needs the target: the class or function around each
   * reference to it, once, with the first reference; `from` is missing for
   * code at file level. A `use` line only imports a name, and a declaration
   * does not depend on itself or its own members.
   */
  dependants(doc: Doc, target: Resolved): { from?: Sym; span: Span }[] {
    const imports = [...doc.program.body, ...doc.program.body.flatMap((stmt) => (stmt.kind === 'Namespace' ? stmt.body ?? [] : []))]
      .filter((stmt) => stmt.kind === 'Use');
    const own = (sym: Sym): boolean => target.syms.some((declared) => declared.uri === doc.uri && sym.start <= declared.start && declared.end <= sym.end);
    const found = new Map<Sym | undefined, Span>();
    for (const span of this.references(doc, target)) {
      const from = this.declarationAt(doc, span.start);
      if (!found.has(from) && !(from && own(from)) && !imports.some((stmt) => stmt.start <= span.start && span.end <= stmt.end)) {
        found.set(from, { start: span.start, end: span.end });
      }
    }
    return [...found].map(([from, span]) => ({ from, span }));
  }

  /** The classes in the type of what is at an offset: a variable's, a property's, or what a function returns. */
  typeTargets(doc: Doc, offset: number): Sym[] {
    const found = this.resolveAt(doc, offset);
    const sym = found?.syms[0];
    const type = found?.variable ? found.type : sym && !sym.members ? sym.type : undefined;
    return classParts(type).flatMap((fqn) => this.index.lookup('class', fqn).slice(0, 1));
  }

  /** The variables of the function holding `stop`, read or written between `from` and `stop`, for a debugger to show the values of. */
  inlineValues(doc: Doc, from: number, stop: number): { span: Span; name: string }[] {
    const { fn } = this.scopeAt(doc, stop);
    const out: { span: Span; name: string }[] = [];
    walk(fn, (node) => {
      if (node.end < from || node.start > stop || (node !== fn && (node.kind === 'Function' || node.kind === 'Class'))) {
        return false;
      }
      if (node.kind === 'Variable' && node.name && node.name !== '$this' && !node.expr) {
        out.push({ span: { start: node.start, end: node.end }, name: node.name });
      }
      return true;
    });
    return out;
  }

  /**
   * The side-effect-free PHP expression at `offset` for the debugger to evaluate on hover
   * (`$var`, `$a->b->c`, `Foo::$bar`, `Foo::CONST`, `$arr['key']`). Method calls and
   * nullsafe chains are skipped so hovering never triggers side effects.
   */
  evaluatableExpression(doc: Doc, offset: number): { span: Span; expression: string } | undefined {
    const isSafe = (node: Node): boolean => {
      switch (node.kind) {
        case 'Variable':
          return !node.expr && node.name !== '';
        case 'Literal':
          return true;
        case 'Member':
          return doc.src.slice(node.opEnd - 3, node.opEnd) !== '?->' && node.name.kind === 'Ident' && isSafe(node.object);
        case 'Static':
          return !node.braced
            && (node.class.kind === 'Name' || isSafe(node.class))
            && (node.member.kind === 'Ident' || (node.member.kind === 'Variable' && !node.member.expr));
        case 'Index':
          return node.index !== undefined && isSafe(node.object) && isSafe(node.index);
        default:
          return false;
      }
    };
    const path = pathAt(doc.program, offset);
    if (path.length === 0) {
      return undefined;
    }
    const leaf = path[path.length - 1];
    const parent = path[path.length - 2];
    const grand = path[path.length - 3];
    let target: Node | undefined;
    if (leaf.kind === 'Variable' && !leaf.expr) {
      if (parent?.kind === 'Static' && parent.member === leaf && !parent.braced) {
        target = parent;
      } else {
        target = leaf;
      }
    } else if (leaf.kind === 'Ident') {
      if (parent?.kind === 'Member' && parent.name === leaf) {
        if (grand?.kind === 'Call' && grand.callee === parent) {
          return undefined;
        }
        target = parent;
      } else if (parent?.kind === 'Static' && parent.member === leaf && !parent.braced) {
        if (grand?.kind === 'Call' && grand.callee === parent) {
          return undefined;
        }
        target = parent;
      }
    } else if (leaf.kind === 'Index') {
      target = leaf;
    } else if (leaf.kind === 'Literal' && parent?.kind === 'Index' && parent.index === leaf) {
      target = parent;
    }
    if (!target || !isSafe(target)) {
      return undefined;
    }
    const expression = doc.src.slice(target.start, target.end).trim();
    return expression ? { span: { start: target.start, end: target.end }, expression } : undefined;
  }

  /** The function or method an offset is inside, the innermost one. */
  enclosing(doc: Doc, offset: number): Sym | undefined {
    let found: Sym | undefined;
    const visit = (syms: Sym[]): void => {
      for (const sym of syms) {
        if (sym.start <= offset && offset < sym.end && !sym.magic) {
          found = sym.kind === 'function' || sym.kind === 'method' ? sym : found;
          visit(sym.members ?? []);
        }
      }
    };
    visit(doc.info.symbols);
    return found;
  }

  /**
   * The calls in `doc`, each with the function, method or constructor it
   * reaches and the span of the name called. `within` keeps to one function's
   * body; `named` keeps to calls that could reach a function of that name.
   */
  private calls(doc: Doc, each: (to: Sym, span: Span) => void, within?: Span, named?: string): void {
    const wanted = named?.toLowerCase();
    walk(doc.program, (node, ancestors) => {
      if (within && (node.end <= within.start || node.start >= within.end)) {
        return false;
      }
      if (node.kind === 'Call' || node.kind === 'New') {
        const callee = node.kind === 'New' ? node.class : node.callee;
        const name = callee.kind === 'Member' ? callee.name : callee.kind === 'Static' ? callee.member : callee;
        const text = name.kind === 'Ident' || name.kind === 'Name' ? name.name.slice(name.name.lastIndexOf('\\') + 1).toLowerCase() : undefined;
        if (wanted === undefined || (node.kind === 'New' ? wanted === '__construct' : text === wanted)) {
          const to = this.callee(doc, [...ancestors, node]);
          if (to) {
            each(to, { start: name.start, end: name.end });
          }
        }
      }
      return true;
    });
  }

  /** The calls in `doc` that reach a function or method, each with the function it is made from; a call at file level has none. */
  callsTo(doc: Doc, target: Sym): { from?: Sym; span: Span }[] {
    const out: { from?: Sym; span: Span }[] = [];
    const key = `${target.kind}:${target.fqn.toLowerCase()}`;
    this.calls(doc, (to, span) => {
      if (`${to.kind}:${to.fqn.toLowerCase()}` === key) {
        out.push({ from: this.enclosing(doc, span.start), span });
      }
    }, undefined, target.name);
    return out;
  }

  /** The calls a function or method of `doc` makes. */
  callsFrom(doc: Doc, from: Sym): { to: Sym; span: Span }[] {
    const out: { to: Sym; span: Span }[] = [];
    this.calls(doc, (to, span) => void out.push({ to, span }), from);
    return out;
  }

  /**
   * The hints to show in a span. Parameter names go in front of arguments:
   * with `literals`, only where the argument is a literal, which says nothing
   * itself, and always where the argument is taken by reference. Types go
   * after a variable assigned a value whose type is not written out, and after
   * the parameters of a function that declares no return type. `insert` is
   * what the hint becomes when it is accepted: a named argument, or a return
   * type PHP can enforce.
   */
  inlayHints(doc: Doc, span: Span, show: { names: 'none' | 'literals' | 'all'; variables: boolean; returns: boolean; closingBraces?: boolean }): InlayHint[] {
    const out: InlayHint[] = [];
    const literal = (node: Node | undefined): boolean =>
      node?.kind === 'Literal' || node?.kind === 'Array' || (node?.kind === 'Unary' && node.operand?.kind === 'Literal');
    walk(doc.program, (node, ancestors) => {
      if (node.end < span.start || node.start > span.end) {
        return false;
      }
      if ((node.kind === 'Call' || node.kind === 'New' || node.kind === 'Attr') && node.args.length > 0 && show.names !== 'none') {
        const callee = this.callee(doc, [...ancestors, node], true);
        const params = callee?.params ?? [];
        for (let n = 0; n < node.args.length && n < params.length; n++) {
          const arg = node.args[n];
          const param = params[n];
          // After a named or unpacked argument, positions no longer say which parameter is meant.
          if (arg.name || !arg.value || doc.src.startsWith('...', arg.start)) {
            break;
          }
          const name = param.name.slice(1);
          const same = arg.value.kind === 'Variable' && arg.value.name.toLowerCase() === param.name.toLowerCase();
          // A named argument may stand only where every argument after it is named too.
          const insert = !param.variadic && node.args.slice(n + 1).every((later) => later.name) ? `${name}: ` : undefined;
          const paramSig = `${param.type ? `${shown(param.type)} ` : ''}${param.byRef ? '&' : ''}${param.variadic ? '...' : ''}${param.name}${param.default !== undefined ? ` = ${param.default}` : ''}`;
          const paramNote = callee?.notes?.params?.[param.name];
          const tooltip = `\`\`\`php\n${paramSig}\n\`\`\`${paramNote ? `\n\n${paramNote}` : ''}`;
          if (same && param.byRef) {
            out.push({ offset: arg.start, label: '&', kind: 'parameter', tooltip });
          } else if (!same && (show.names === 'all' || literal(arg.value) || param.byRef)) {
            out.push({ offset: arg.start, label: `${param.byRef ? '&' : ''}${param.variadic ? '...' : ''}${name}:`, kind: 'parameter', insert, tooltip });
          }
        }
      }
      const hintTarget = (type: string): Sym | undefined => {
        const classes = classParts(type);
        if (classes.length !== 1) {
          return undefined;
        }
        const found = this.index.lookup('class', classes[0]);
        return found.length === 1 ? found[0] : undefined;
      };
      if (show.variables && node.kind === 'Assign' && node.op === '=' && !node.byRef && node.target.kind === 'Variable' && node.target.name !== '$this'
        && !/^(New|Literal|Array|Cast|Function)$/.test(node.value.kind)) {
        const type = this.typeOf(doc, node.value);
        if (type) {
          out.push({ offset: node.target.end, label: `: ${shown(type)}`, kind: 'type', target: hintTarget(type) });
        }
      }
      if (show.variables && node.kind === 'Foreach') {
        const scope = this.scopeOf(doc, [...ancestors, node]);
        for (const variable of [node.key, node.value]) {
          if (variable?.kind === 'Variable' && variable.name !== '$this') {
            const type = this.varType(scope, variable.name, variable.end, 0);
            if (type) {
              out.push({ offset: variable.end, label: `: ${shown(type)}`, kind: 'type', target: hintTarget(type) });
            }
          }
        }
      }
      // A closure's untyped parameter, given its type by the call the closure is passed to.
      if (show.variables && node.kind === 'Function' && !node.name && ancestors[ancestors.length - 1]?.kind === 'Arg') {
        const docTypes = parseDoc(node.doc).params;
        for (const [n, param] of node.params.entries()) {
          const type = !param.type && !param.variadic && !docTypes.has(param.name.name) ? this.passedType(doc, node, n, 0) : undefined;
          if (type) {
            const at = param.byRef ? doc.src.lastIndexOf('&', param.name.start) : param.name.start;
            const declared = this.declarable(doc, type, at)?.slice(2);
            out.push({ offset: at, label: `${shown(type)} `, kind: 'type', insert: declared && !/\b(void|never|static)\b/.test(declared) ? `${declared} ` : undefined, target: hintTarget(type) });
          }
        }
      }
      const owner = ancestors[ancestors.length - 1];
      if (show.returns && node.kind === 'Function' && !node.returnType && (node.body || node.expr) && owner?.kind !== 'Property' && owner?.kind !== 'Param'
        && !/^__(construct|destruct)$/i.test(node.name?.name ?? '')) {
        const type = this.returnType(doc, node);
        const at = type ? paramsEnd(doc.src, node) : undefined;
        if (type && at !== undefined) {
          out.push({ offset: at, label: `: ${shown(type)}`, kind: 'type', insert: this.declarable(doc, type, at), target: hintTarget(type) });
        }
      }
      if (show.closingBraces && node.end <= span.end && node.end >= span.start && doc.src[node.end - 1] === '}'
        && (node.kind === 'Class' || (node.kind === 'Function' && node.name) || node.kind === 'If' || node.kind === 'Loop'
          || node.kind === 'Foreach' || node.kind === 'Switch' || node.kind === 'Match')) {
        // Count newlines in the node's span; only show a hint when the block spans at least 15 lines.
        let newlines = 0;
        for (let pos = doc.src.indexOf('\n', node.start); pos >= 0 && pos < node.end; pos = doc.src.indexOf('\n', pos + 1)) {
          if (++newlines >= 15) {
            break;
          }
        }
        if (newlines >= 15) {
          const label = node.kind === 'Class' ? `${node.classKind}${node.name ? ` ${node.name.name}` : ''}`
            : node.kind === 'Function' ? `function ${node.name!.name}`
              : node.kind === 'If' ? 'if'
                : node.kind === 'Foreach' ? 'foreach'
                  : node.kind === 'Switch' ? 'switch'
                    : node.kind === 'Match' ? 'match'
                      : doc.src.slice(node.start, node.start + 6).match(/^(?:for|while|do)\b/i)?.[0].toLowerCase() ?? 'loop';
          out.push({ offset: node.end, label: ` // ${label}`, kind: 'type', jumpOffset: node.start });
        }
      }
      return true;
    });
    // A function that starts in the span may end after it.
    return out.filter((hint) => hint.offset >= span.start && hint.offset <= span.end);
  }

  /**
   * The names in a span that resolve, each typed by what it names, so the editor can color a class apart from an
   * interface, a constant apart from a function, and strike out what is deprecated. A name that does not resolve, or
   * resolves to declarations of different kinds, gets nothing, and the grammar's color stands. Local variables and
   * `$this` are left to the grammar too, and so are `self`, `static`, `parent`, `true`, `false` and `null`, which read as keywords.
   */
  semanticTokens(doc: Doc, span: Span, builtin: (uri: string) => boolean): SemanticToken[] {
    const out: SemanticToken[] = [];
    walk(doc.program, (node, ancestors) => {
      if (node.end < span.start || node.start > span.end) {
        return false;
      }
      if ((node.kind !== 'Name' && node.kind !== 'Ident' && node.kind !== 'Variable') || /^(\\?(self|static|parent|true|false|null)|\$this)$/i.test(node.name)) {
        return true;
      }
      // A variable is a property only where it is declared or after `::`. Resolving any other works out its type, which
      // looks back through the function, and doing that for every variable is quadratic in a long one.
      const parent = ancestors[ancestors.length - 1];
      if (node.kind === 'Variable' && !doc.info.byStart.has(node.start) && !(parent?.kind === 'Static' && parent.member === node && !parent.braced)) {
        return true;
      }
      const resolved = this.resolve(doc, [...ancestors, node]);
      const kinds = new Set(resolved?.syms.map((sym) => sym.kind));
      if (!resolved || kinds.size !== 1) {
        return true;
      }
      const syms = resolved.syms;
      const sym = syms[0];
      const all = (test: (each: Sym) => boolean): boolean => syms.every(test);
      const modifiers = TOKEN_MODIFIERS.filter((modifier) => ({
        declaration: all((each) => each.uri === doc.uri && each.nameStart === resolved.start),
        static: all((each) => each.modifiers.includes('static')),
        readonly: sym.kind === 'const' || sym.kind === 'classConst' || all((each) => each.modifiers.includes('readonly')),
        abstract: all((each) => each.modifiers.includes('abstract')),
        deprecated: all((each) => each.deprecated === true),
        defaultLibrary: all((each) => builtin(each.uri)),
      })[modifier]);
      out.push({ start: resolved.start, end: resolved.end, type: TOKEN_TYPES[sym.kind], modifiers });
      return true;
    });
    // The walk reaches a declaration's attributes after its body; the editor wants the tokens in order.
    return out.filter((token) => token.end >= span.start && token.start <= span.end).sort((a, b) => a.start - b.start);
  }

  /** What a function with a body returns, worked out from its `return` statements: `void` when none returns a value, nothing when one cannot be told. */
  private returnType(doc: Doc, fn: FunctionDecl): string | undefined {
    if (fn.expr) {
      return this.typeOf(doc, fn.expr);
    }
    const values: (Node | undefined)[] = [];
    let generator = false;
    for (const stmt of fn.body ?? []) {
      walk(stmt, (node) => {
        if (node.kind === 'Function' || node.kind === 'Class') {
          return false;
        }
        generator ||= node.kind === 'Unary' && node.op.startsWith('yield');
        if (node.kind === 'Simple' && node.keyword === 'return') {
          values.push(node.exprs[0]);
        }
        return true;
      });
    }
    if (generator) {
      return undefined;
    }
    if (values.every((value) => value === undefined)) {
      return 'void';
    }
    const types = values.map((value) => value && this.typeOf(doc, value));
    return types.every((type) => type !== undefined) ? unionOf(types) : undefined;
  }

  /** A type as PHP takes it in a declaration at an offset, with classes written as short as the file's imports allow; nothing for a type only a doc comment can hold. */
  /** A type as a declaration may write it, `: User`, with a class shortened where the imports allow; nothing for one PHP cannot enforce. */
  declarable(doc: Doc, type: string, at: number): string | undefined {
    const context = contextAt(doc.info, at);
    // An array type a doc comment spells out is an `array` to PHP.
    const parts = [...new Set(splitTop(type, '|').map((part) => part.replace(/^(?:(?:non-empty-)?(?:array|list)<.*>|.*\[\])$/, 'array')))];
    const alone = parts.length === 1 || !parts.some((part) => /^(mixed|void|never)$/.test(part));
    if (!alone || !parts.every((part) => /^\\[\w\\]+$/.test(part) || DECLARABLE.has(part))) {
      return undefined;
    }
    return `: ${parts.map((part) => {
      if (!part.startsWith('\\')) {
        return part;
      }
      const short = part.slice(part.lastIndexOf('\\') + 1);
      return resolveName(context, short, 'class').toLowerCase() === part.slice(1).toLowerCase() ? short : part;
    }).join('|')}`;
  }

  /** Infers a declarable return type (`: int`, `: User`) and insertion offset for an untyped function or method. */
  inferredReturnType(doc: Doc, fn: FunctionDecl): { offset: number; text: string } | undefined {
    const type = this.returnType(doc, fn);
    const offset = type ? paramsEnd(doc.src, fn) : undefined;
    const text = type && offset !== undefined ? this.declarable(doc, type, offset) : undefined;
    return offset !== undefined && text ? { offset, text } : undefined;
  }

  signature(doc: Doc, offset: number): Signature | undefined {
    const path = pathAt(doc.program, offset);
    for (let i = path.length - 1; i >= 0; i--) {
      const node = path[i];
      if ((node.kind !== 'Call' && node.kind !== 'New' && node.kind !== 'Attr') || node.argsStart === undefined || node.argsStart >= offset) {
        continue;
      }
      if (offset >= node.end && doc.src[node.end - 1] === ')') {
        continue;
      }
      const sym = this.callee(doc, path.slice(0, i + 1));
      if (!sym?.params) {
        continue;
      }
      const params = sym.params.map(paramLabel);
      const passed = node.args.filter((arg) => arg.end <= offset && doc.src.slice(arg.end, offset).includes(',')).length;
      const variadic = sym.params[sym.params.length - 1]?.variadic;
      // In PHP 8+ named arguments, highlight the named parameter rather than counting commas.
      const currentArg = node.args.find((arg) => arg.start <= offset && offset <= arg.end)
        ?? [...node.args].reverse().find((arg) => arg.end <= offset && !doc.src.slice(arg.end, offset).includes(','));
      const typedName = currentArg?.name?.name
        ?? /[(,]\s*([A-Za-z_]\w*)\s*:\s*$/.exec(doc.src.slice(node.argsStart, offset))?.[1];
      const namedIndex = typedName ? sym.params.findIndex((param) => param.name.slice(1) === typedName) : -1;
      const active = namedIndex >= 0 ? namedIndex : variadic ? Math.min(passed, params.length - 1) : passed;
      return {
        label: `${callable(sym)}(${params.join(', ')})`,
        params,
        names: sym.params.map((param) => param.name),
        active,
        docs: this.docsOf(sym),
      };
    }
    return undefined;
  }

  /** The plain string argument the offset is inside, and what it is given to; none where that cannot be known. */
  stringArgument(doc: Doc, offset: number): StringArgument | undefined {
    const path = pathAt(doc.program, offset);
    const at = path.length - 1;
    const literal = path[at];
    // Inside the quotes, past the opening one; a string with variables in it is not one name.
    if (literal?.kind !== 'Literal' || literal.type !== 'string' || literal.parts || offset <= literal.start || !/^['"]/.test(doc.src[literal.start])
      || (offset >= literal.end && doc.src[literal.end - 1] === doc.src[literal.start] && literal.end - literal.start > 1)) {
      return undefined;
    }
    // The string may be the argument, or a key or value in an array that is, one or two arrays deep.
    const above = path.slice(0, at).filter((node) => node.kind !== 'Arg').reverse();
    const stringKey = (node: Expr | undefined): string | undefined =>
      node?.kind === 'Literal' && node.type === 'string' && !node.parts ? doc.src.slice(node.start + 1, node.end - 1) : undefined;
    let argument: Expr = literal;
    let array: StringArgument['array'];
    if (above[0]?.kind === 'Item' && above[1]?.kind === 'Array') {
      const item = above[0];
      array = { depth: 1, key: item.key === literal, keyed: item.key !== undefined, under: item.key === literal ? undefined : stringKey(item.key) };
      argument = above[1];
      const outer = above[2];
      if (outer?.kind === 'Item' && outer.value === above[1] && above[3]?.kind === 'Array') {
        array = { ...array, depth: 2, under: stringKey(outer.key) };
        argument = above[3];
      }
    }
    // Or it is what a method returns, or in the array it returns.
    const parent = above[(above as Node[]).indexOf(argument) + 1];
    if (parent?.kind === 'Simple' && parent.keyword === 'return' && parent.exprs[0] === argument) {
      const fn = above.find((node): node is FunctionDecl => node.kind === 'Function');
      const cls = fn && above[above.indexOf(fn) + 1];
      if (!fn?.name || cls?.kind !== 'Class') {
        return undefined;
      }
      const fqn = this.scopeOf(doc, path).classFqn;
      return {
        start: literal.start + 1, typed: doc.src.slice(literal.start + 1, offset), position: 0, method: fn.name.name, returned: true, array,
        classes: fqn ? [fqn] : [], parents: fqn ? this.index.hierarchy(fqn).slice(1).map((up) => up.fqn) : [],
      };
    }
    const call = above.find((node) => node.kind === 'Call' || node.kind === 'New');
    const index = call && (call.kind === 'Call' || call.kind === 'New') ? call.args.findIndex((arg) => arg.value === argument) : -1;
    if (!call || (call.kind !== 'Call' && call.kind !== 'New') || index < 0 || call.args.slice(0, index + 1).some((arg) => arg.spread)) {
      return undefined;
    }
    const callPath = path.slice(0, path.indexOf(call) + 1);
    const sym = this.callee(doc, callPath);
    const named = call.args[index].name?.name;
    const out: StringArgument = {
      start: literal.start + 1, typed: doc.src.slice(literal.start + 1, offset), position: index + 1,
      parameter: named ?? (named === undefined && !call.args.slice(0, index).some((arg) => arg.name) ? sym?.params?.[index]?.name.replace(/^\$/, '') : undefined),
      array,
    };
    // The argument before, when it is a plain string: the command whose parameters `Artisan::call('mail:send', [...])` takes.
    const before = call.args[index - 1]?.value;
    if (before?.kind === 'Literal' && before.type === 'string' && !before.parts) {
      const value = foldLiteral('string', doc.src.slice(before.start, before.end))?.value;
      out.previous = typeof value === 'string' ? value : undefined;
    }
    /** The classes in a type, and all above them. */
    const lineage = (type: string | undefined): void => {
      out.classes = classParts(type);
      out.parents = [...new Set(out.classes.flatMap((fqn) => this.index.hierarchy(fqn).slice(1).map((above) => above.fqn)))];
    };
    const scope = this.scopeOf(doc, callPath);
    if (call.kind === 'New') {
      out.constructs = true;
      lineage(call.class.kind === 'Name' ? this.classType(doc, scope, call.class) : undefined);
    } else if (call.callee.paren) {
      return undefined;
    } else if (call.callee.kind === 'Name') {
      out.function = sym?.kind === 'function' ? sym.fqn : resolveName(scope.context, call.callee.name, 'function');
    } else if (call.callee.kind === 'Member' && call.callee.name.kind === 'Ident') {
      out.method = call.callee.name.name;
      lineage(this.typeOf(doc, call.callee.object));
    } else if (call.callee.kind === 'Static' && call.callee.member.kind === 'Ident') {
      out.method = call.callee.member.name;
      lineage(this.classType(doc, scope, call.callee.class));
    } else {
      return undefined;
    }
    return out;
  }

  /** What may be typed at `offset`. `phpVersion` is the version the project is for, when known: before 8.0 no argument is passed by name. */
  complete(doc: Doc, offset: number, phpVersion?: string): Completion[] {
    const before = doc.src.slice(Math.max(0, offset - 200), offset);
    const scope = this.scopeAt(doc, offset);
    const item = (sym: Sym, extra: Partial<Completion> = {}): Completion => ({
      label: sym.name, kind: sym.kind, detail: describe(sym), sym, deprecated: sym.deprecated,
      call: sym.kind === 'function' || sym.kind === 'method' ? (sym.params?.length ? 'args' : 'none') : undefined, ...extra,
    });

    const access = /(->|::)\s*\$?\w*$/.exec(before);
    if (access) {
      const opEnd = offset - access[0].length + 2;
      const node = pathAt(doc.program, opEnd).findLast((candidate): candidate is Member | Static =>
        (candidate.kind === 'Member' || candidate.kind === 'Static') && candidate.opEnd === opEnd);
      return node ? this.memberCompletions(doc, scope, node, item) : [];
    }
    // `.` directly attached to an expression (not `..`, `...`, float, string, comment, or spaced concatenation):
    // offer object members replacing `.` with `->`, plus postfix templates.
    const dot = /(?<![.\d\s])\.([A-Za-z_]\w*)?$/.exec(before);
    if (dot) {
      const dotOffset = offset - dot[0].length;
      const blockStart = doc.src.lastIndexOf('/*', dotOffset);
      const inBlock = blockStart >= 0 && doc.src.lastIndexOf('*/', dotOffset) < blockStart;
      const lineStart = doc.src.lastIndexOf('\n', dotOffset) + 1;
      const inLine = /(?:^|[^:'"\\])(?:\/\/|#)/.test(doc.src.slice(lineStart, dotOffset));
      if (!inBlock && !inLine) {
        const dotResults = this.dotCompletions(doc, scope, dotOffset, dot[1] ?? '', item);
        if (dotResults.length > 0) {
          return dotResults;
        }
      }
    }
    // In a doc comment: `@` tags, `@param <type> $var`, `@throws`, and class/type names with auto-import.
    const docComment = doc.src.lastIndexOf('/**', offset);
    if (docComment >= 0 && doc.src.lastIndexOf('*/', offset) < docComment) {
      const tag = /(?:^|\s)@(\w*)$/.exec(before);
      if (tag) {
        return DOC_TAGS.filter((name) => name.toLowerCase().startsWith(tag[1].toLowerCase())).map((name) => ({ label: `@${name}`, insert: name, kind: 'keyword' as const }));
      }
      if (/@param\b[^\n]*\$\w*$/.test(before)) {
        const close = doc.src.indexOf('*/', offset);
        if (close >= 0) {
          let nextFn: FunctionDecl | undefined;
          walk(doc.program, (node) => {
            if (node.end <= close || (nextFn && node.start >= nextFn.start)) {
              return false;
            }
            if (node.kind === 'Function' && node.start > close) {
              nextFn = node;
              return false;
            }
            return true;
          });
          if (nextFn) {
            return nextFn.params.map((param) => ({ label: param.name.name, kind: 'variable' as const, detail: param.type?.text }));
          }
        }
        return [];
      }
      const docWord = /[A-Za-z_\\][\w\\]*$/.exec(before)?.[0];
      const docPrior = before.slice(0, before.length - (docWord?.length ?? 0));
      if (docWord && /@throws\s+(?:[\w\\]+\s*\|\s*)*$/.test(docPrior)) {
        return this.throwables(scope, docWord, item);
      }
      if (docWord && /@(?:param|return|var|property(?:-read|-write)?|method|extends|implements|use|mixin|see|(?:phpstan|psalm)-[\w-]+)[ \t]+(?:[^\r\n$]*?[ \t|&?<,{:(])?$/.test(docPrior)) {
        const qualified = docWord.includes('\\');
        const needle = docWord.replace(/^\\/, '').toLowerCase();
        const { context } = scope;
        const out: Completion[] = [];
        let count = 0;
        const visit = (sym: Sym): boolean => {
          if (qualified ? sym.fqn.toLowerCase().startsWith(needle) : fuzzy(sym.name, needle)) {
            if (qualified) {
              out.push(item(sym, { label: sym.fqn, insert: (docWord.startsWith('\\') ? '\\' : '') + sym.fqn }));
            } else if (resolveName(context, sym.name, 'class').toLowerCase() === sym.fqn.toLowerCase()) {
              out.push(item(sym, { detail: sym.fqn }));
            } else {
              out.push(this.importable(context, sym)
                ? item(sym, { detail: sym.fqn, importEdit: importEdit(context, sym.fqn) })
                : item(sym, { detail: sym.fqn, insert: `\\${sym.fqn}` }));
            }
            count++;
          }
          return count < MAX_ITEMS;
        };
        const rootCut = qualified ? needle.indexOf('\\') : -1;
        if (!qualified && needle.length > 0) {
          this.index.eachInitial('class', needle.charCodeAt(0), visit);
        } else if (rootCut > 0) {
          this.index.eachRoot('class', needle.slice(0, rootCut), visit);
        } else {
          this.index.each('class', visit);
        }
        return out;
      }
      return [];
    }
    if (/\$\w*$/.test(before)) {
      const names = this.eventsOf(scope).filter((event) => event.at <= offset).map((event) => event.name);
      // A variable of the function says what it is as its hover does; a superglobal is not one.
      const own = new Set([...names, ...(scope.classFqn ? ['$this'] : [])]);
      return [...new Set([...own, ...SUPERGLOBALS])].map((label) => ({
        label, kind: 'variable' as const, detailOf: own.has(label) ? () => this.variableText(scope, label, this.varType(scope, label, offset, 0)) : undefined,
      }));
    }
    // compact('name') takes variables by name: inside one of its strings, the variables the function has so far.
    if (/['"]\w*$/.test(before)) {
      const path = pathAt(doc.program, offset);
      const literal = path[path.length - 1];
      // The string is an argument, or an item of an array of them: compact(['a', 'b']).
      let up = path.length - 2;
      while (path[up]?.kind === 'Item' || path[up]?.kind === 'Array') {
        up--;
      }
      const call = path[up - 1];
      if (literal?.kind === 'Literal' && literal.type === 'string' && !literal.parts && path[up]?.kind === 'Arg'
        && call?.kind === 'Call' && call.callee.kind === 'Name' && /^\\?compact$/i.test(call.callee.name) && literal.start < offset) {
        const names = this.eventsOf(scope).filter((event) => event.at <= offset && event.name !== '$this').map((event) => event.name.slice(1));
        return [...new Set(names)].map((label) => ({ label, kind: 'variable' as const }));
      }
      // Inside the brackets after an array whose type is a shape, the keys the shape names.
      const indexed = path[path.length - 2];
      if (literal?.kind === 'Literal' && literal.type === 'string' && !literal.parts && literal.start < offset && indexed?.kind === 'Index' && indexed.index === literal) {
        const keys = new Map(splitTop(this.typeOf(doc, indexed.object) ?? '', '|').flatMap((part) => shapeEntries(part) ?? [])
          .filter((entry) => entry.named).map((entry) => [entry.name, entry.type]));
        if (keys.size > 0) {
          return [...keys].map(([label, detail]) => ({ label, kind: 'property' as const, detail }));
        }
      }
    }
    const word = /[A-Za-z_\\][\w\\]*$/.exec(before)?.[0];
    const prior = before.slice(0, before.length - (word?.length ?? 0));
    // After `function` in a class body, the methods it inherits and may declare again, with their signatures.
    if (/\bfunction\s+&?$/i.test(prior)) {
      return this.overridable(doc, offset, word ?? '', item);
    }
    // After these keywords a new name is being chosen, so there is nothing to suggest.
    if (/\b(function|class|interface|trait|enum|namespace|const|as)\s+$/i.test(prior)) {
      return [];
    }
    // Where an argument starts, the parameters the call has yet to be given, to pass by name.
    const parameters = phpVersion && versionNumber(phpVersion) < 800 ? [] : this.namedArguments(doc, offset - (word?.length ?? 0));
    if (!word) {
      return parameters;
    }
    const classOnly = /\b(new|extends|implements|instanceof|use|catch\s*\()\s*$/i.test(prior);
    const qualified = word.includes('\\');
    const needle = word.replace(/^\\/, '').toLowerCase();
    const { context } = scope;
    const out: Completion[] = qualified ? [] : parameters.filter((parameter) => fuzzy(parameter.label, needle));
    const collect = (table: NameKind, make: (sym: Sym) => Completion): void => {
      let count = 0;
      const visit = (sym: Sym): boolean => {
        if (qualified ? sym.fqn.toLowerCase().startsWith(needle) : fuzzy(sym.name, needle)) {
          out.push(qualified ? item(sym, { label: sym.fqn, insert: (word.startsWith('\\') ? '\\' : '') + sym.fqn }) : make(sym));
          count++;
        }
        return count < MAX_ITEMS;
      };
      const rootCut = qualified ? needle.indexOf('\\') : -1;
      if (!qualified && needle.length > 0) {
        this.index.eachInitial(table, needle.charCodeAt(0), visit);
      } else if (rootCut > 0) {
        this.index.eachRoot(table, needle.slice(0, rootCut), visit);
      } else {
        this.index.each(table, visit);
      }
    };
    const listed = (sym: Sym): Completion => {
      if (resolveName(context, sym.name, 'class').toLowerCase() === sym.fqn.toLowerCase()) {
        return item(sym, { detail: sym.fqn });
      }
      // A short name already taken here, or a place no `use` line can go, gets the full name instead of an import.
      return this.importable(context, sym) ? item(sym, { detail: sym.fqn, importEdit: importEdit(context, sym.fqn) }) : item(sym, { detail: sym.fqn, insert: `\\${sym.fqn}` });
    };
    collect('class', listed);
    // In a Magento project every class has a factory that no file declares. One is offered once the word has
    // gone past the class's own name, `ProductF`, so the list for `Prod` is not twice as long.
    if (this.index.lookup('class', MAGENTO_GENERATOR).length > 0) {
      let count = 0;
      const offer = (sym: Sym): void => {
        const [factory] = !sym.generated && (sym.kind === 'class' || sym.kind === 'interface') ? this.index.lookup('class', `${sym.fqn}Factory`) : [];
        if (factory?.generated) {
          out.push(qualified ? item(factory, { label: factory.fqn, insert: (word.startsWith('\\') ? '\\' : '') + factory.fqn }) : listed(factory));
          count++;
        }
      };
      if (qualified) {
        // A full name past its class is the class's name and the first letters of `Factory`: no walk is needed.
        for (let cut = 1; cut <= FACTORY.length; cut++) {
          if (needle.endsWith(FACTORY.slice(0, cut))) {
            this.index.lookup('class', needle.slice(0, -cut)).slice(0, 1).forEach(offer);
          }
        }
      } else if (FACTORY.includes(needle[needle.length - 1])) {
        // The word's last letter falls in `Factory`, or the class's own name would have matched. The first letter
        // is tested here, before a name is put together, as `fuzzy` tests it.
        const initial = needle.charCodeAt(0);
        this.index.eachInitial('class', initial, (sym) => {
          if (!fuzzy(sym.name, needle) && fuzzy(`${sym.name}Factory`, needle)) {
            offer(sym);
          }
          return count < MAX_ITEMS;
        });
      }
    }
    if (!classOnly) {
      const outside = (sym: Sym): Partial<Completion> => {
        const namespace = sym.fqn.slice(0, Math.max(sym.fqn.lastIndexOf('\\'), 0));
        return namespace && namespace.toLowerCase() !== context.namespace.toLowerCase() ? { insert: `\\${sym.fqn}` } : {};
      };
      collect('function', (sym) => item(sym, outside(sym)));
      collect('const', (sym) => item(sym, outside(sym)));
      if (!qualified) {
        // A construct the stubs declare for its documentation is listed once: as a call where it is written like
        // one (`isset`, `array`), and as the keyword where it is not (`echo`, `require`).
        const calls = new Set(out.filter((entry) => entry.kind === 'function' && WRITTEN_AS_CALLS.has(entry.label)).map((entry) => entry.label));
        const keywords = KEYWORDS.filter((keyword) => keyword.startsWith(needle) && !calls.has(keyword));
        out.splice(0, out.length, ...out.filter((entry) => entry.kind !== 'function' || WRITTEN_AS_CALLS.has(entry.label) || !KEYWORDS.includes(entry.label)));
        out.push(...keywords.map((label) => ({ label, kind: 'keyword' as const })));
      }
    }
    return out;
  }

  /**
   * The parameters a call may still be given by name, as `name:`, when `at` is where one of its arguments starts.
   * Left out are those passed already, by position or by name, and a variadic one, which takes any name. A call
   * that spreads an argument, or whose function is not known, has none.
   */
  private namedArguments(doc: Doc, at: number): Completion[] {
    if (!/[(,]\s*$/.test(doc.src.slice(Math.max(0, at - 200), at))) {
      return [];
    }
    const path = pathAt(doc.program, at);
    const depth = path.findLastIndex((node) => (node.kind === 'Call' || node.kind === 'New' || node.kind === 'Attr') && node.argsStart !== undefined && node.argsStart < at
      && !(at >= node.end && doc.src[node.end - 1] === ')'));
    const call = path[depth];
    const inner = path[depth + 1];
    // Directly in the parentheses, or at the start of an argument already there; not inside one.
    if ((call?.kind !== 'Call' && call?.kind !== 'New' && call?.kind !== 'Attr') || (inner && (inner.kind !== 'Arg' || inner.start !== at || inner.name)) || call.args.some((arg) => arg.spread)) {
      return [];
    }
    const sym = this.callee(doc, path.slice(0, depth + 1));
    const before = call.args.filter((arg) => arg.start < at);
    const given = new Set(call.args.flatMap((arg) => (arg.name ? [arg.name.name] : [])));
    return (sym?.params ?? []).slice(before.filter((arg) => !arg.name).length)
      .filter((param) => !param.variadic && !given.has(param.name.slice(1)))
      .map((param) => ({ label: `${param.name.slice(1)}:`, insert: `${param.name.slice(1)}: `, kind: 'variable' as const, detail: paramLabel(param) }));
  }

  /** Classes that `@throws` can name: those whose hierarchy reaches Throwable, as they are written here. */
  private throwables(scope: Scope, word: string, item: (sym: Sym, extra?: Partial<Completion>) => Completion): Completion[] {
    const needle = word.replace(/^\\/, '').toLowerCase();
    const qualified = word.includes('\\');
    const out: Completion[] = [];
    const candidates = [...this.index.lookup('class', 'Throwable').slice(0, 1), ...this.index.descendants('Throwable')];
    for (const sym of candidates) {
      if (qualified ? sym.fqn.toLowerCase().startsWith(needle) : fuzzy(sym.name, needle)) {
        const here = resolveName(scope.context, sym.name, 'class').toLowerCase() === sym.fqn.toLowerCase();
        out.push(qualified
          ? item(sym, { label: sym.fqn, insert: (word.startsWith('\\') ? '\\' : '') + sym.fqn })
          : item(sym, { detail: sym.fqn, ...(here ? {} : this.importable(scope.context, sym) ? { importEdit: importEdit(scope.context, sym.fqn) } : { insert: `\\${sym.fqn}` }) }));
        if (out.length >= MAX_ITEMS) {
          break;
        }
      }
    }
    return out;
  }

  /**
   * The methods a class body at `offset` inherits and may declare again, each
   * written as its signature from the name on: `name(Type $a = 1): Type`. Left
   * out are what the class declares already, private and final methods, and
   * any whose default value means something only where it was written.
   */
  private overridable(doc: Doc, offset: number, word: string, item: (sym: Sym, extra?: Partial<Completion>) => Completion): Completion[] {
    const path = pathAt(doc.program, offset);
    const at = path.findLastIndex((node) => node.kind === 'Class');
    const cls = path[at] as ClassDecl | undefined;
    const own = cls?.name ? doc.info.byStart.get(cls.name.start) : undefined;
    // In the body, outside any method's braces: a method being declared has none yet.
    if (!cls || !own || path.slice(at + 1).some((node) => node.kind === 'Function' && doc.src.slice(node.start, offset).includes('{'))) {
      return [];
    }
    const context = contextAt(doc.info, offset);
    const written = (type: string): string => type.replace(/\\[\w\\]+/g, (fqn) => {
      const short = fqn.slice(fqn.lastIndexOf('\\') + 1);
      return resolveName(context, short, 'class').toLowerCase() === fqn.slice(1).toLowerCase() ? short : fqn;
    });
    const declared = new Set(cls.members.flatMap((member) => (member.kind === 'Function' && member.name && member.name.start < offset - word.length - 1 ? [member.name.name.toLowerCase()] : [])));
    const needle = word.toLowerCase();
    // What is written before the name: a method stays static or not, and keeps at least its visibility.
    const head = /((?:\b(?:public|protected|private|static|abstract|final)\s+)*)function\s+(&?)\s*\w*$/i.exec(doc.src.slice(Math.max(0, offset - 200), offset));
    const modifiers = (head?.[1] ?? '').toLowerCase().split(/\s+/);
    const isStatic = modifiers.includes('static');
    const visible = (method: Sym): boolean => !modifiers.includes('private')
      && !(modifiers.includes('protected') && !method.modifiers.some((modifier) => /^protected$/i.test(modifier)));
    const out: Completion[] = [];
    for (const method of this.index.members(own.fqn)) {
      if (method.kind !== 'method' || method.magic || !method.container || method.container.toLowerCase() === own.fqn.toLowerCase()
        || declared.has(method.name.toLowerCase()) || method.modifiers.some((modifier) => /^(private|final)$/i.test(modifier))
        || method.modifiers.some((modifier) => /^static$/i.test(modifier)) !== isStatic || !visible(method)
        || (needle !== '' && !fuzzy(method.name, needle)) || (method.params ?? []).some((param) => param.default !== undefined && !PLAIN_DEFAULT.test(param.default))
        // `parent` would name another class here, and a trait's `self` the class that uses it.
        || [method.returns, ...(method.params ?? []).map((param) => param.declared)].some((type) => /\bparent\b/i.test(type ?? '')
          || (this.index.lookup('class', method.container!)[0]?.kind === 'trait' && (type ?? '').toLowerCase().includes(`\\${method.container!.toLowerCase()}`)))) {
        continue;
      }
      const params = (method.params ?? []).map((param) => `${param.declared ? `${paramType(written(param.declared), param.default)} ` : ''}${param.byRef ? '&' : ''}${param.variadic ? '...' : ''}${param.name}`
        + (param.default !== undefined ? ` = ${param.default}` : ''));
      const signature = `${method.name}(${params.join(', ')})${method.returns ? `: ${written(method.returns)}` : ''}`;
      // A method that returns a reference is overridden by one that does too.
      const ref = method.returnsRef && head?.[2] !== '&' ? '&' : '';
      // The body calls the parent's method, unless that one has no body to call or is a trait's, which `parent::` does not reach.
      // An abstract method, or an interface's, has no body itself.
      const above = this.index.lookup('class', method.container)[0];
      const callable = !method.modifiers.some((modifier) => /^abstract$/i.test(modifier)) && above?.kind === 'class';
      const args = (method.params ?? []).map((param) => `${param.variadic ? '...' : ''}${param.name}`).join(', ');
      // Only `void` and `never` may not return what the parent does; a constructor returns nothing.
      const gives = !/^(void|never)$/i.test(method.returns ?? '') && !/^__(construct|destruct)$/i.test(method.name);
      const body = modifiers.includes('abstract') || cls.classKind === 'interface' ? undefined
        : callable ? `${gives ? 'return ' : ''}parent::${method.name}(${args});` : '';
      out.push(item(method, { insert: `${ref}${signature}`, call: undefined, detail: `${method.container}::${method.returnsRef ? '&' : ''}${signature}`, ...(body !== undefined ? { body } : {}) }));
    }
    return out;
  }

  /** Whether a `use` line can bring a class in under its short name: the name is free here, and there is a place for the line. */
  importable(context: NameContext, sym: Sym): boolean {
    const taken = context.uses.class.has(sym.name.toLowerCase()) || this.index.lookup('class', resolveName(context, sym.name, 'class')).length > 0;
    return sym.fqn.includes('\\') && !taken && context.insertAt >= context.start;
  }

  /**
   * Highlights matching control-flow exits when the caret is on `function`/`fn`,
   * `return`, `throw`, `yield`, `switch`, `for`, `foreach`, `while`, `do`,
   * `break`, or `continue`.
   */
  controlFlowHighlights(doc: Doc, offset: number): Span[] {
    const path = pathAt(doc.program, offset);
    const keywordSpan = (start: number, expected: RegExp, limit = 16): Span | undefined => {
      const match = expected.exec(doc.src.slice(start, start + limit));
      return match ? { start, end: start + match[0].length } : undefined;
    };
    const inSpan = (span: Span | undefined): boolean => span !== undefined && offset >= span.start && offset <= span.end;

    const fnKeywordSpan = (fnNode: FunctionDecl): Span | undefined => {
      let scanStart = fnNode.start;
      if (fnNode.attrs && fnNode.attrs.length > 0) {
        for (const attr of fnNode.attrs) {
          if (attr.end > scanStart) {
            scanStart = attr.end;
          }
        }
      }
      const scanEnd = Math.min(fnNode.name?.start ?? fnNode.end, scanStart + 128);
      const slice = doc.src.slice(scanStart, scanEnd);
      const match = /^\s*(?:(?:public|protected|private|static|abstract|final)\s+)*(function|fn)\b/i.exec(slice);
      if (!match) {
        return undefined;
      }
      const kwStart = scanStart + match[0].length - match[1].length;
      return { start: kwStart, end: kwStart + match[1].length };
    };

    // Function exit highlighting: function/fn <-> return / throw / yield
    let onFnExit = false;
    let enclosingFn: FunctionDecl | undefined;
    for (let i = path.length - 1; i >= 0; i--) {
      const node = path[i];
      if (!onFnExit) {
        if (node.kind === 'Simple' && node.keyword === 'return' && inSpan(keywordSpan(node.start, /^return\b/i))) {
          onFnExit = true;
        } else if (node.kind === 'Unary' && (node.op === 'throw' || node.op === 'yield' || node.op === 'yield from')
          && inSpan(keywordSpan(node.start, /^(throw|yield(?:\s+from)?)\b/i))) {
          onFnExit = true;
        } else if (node.kind === 'Function' && inSpan(fnKeywordSpan(node))) {
          onFnExit = true;
        }
      }
      if (node.kind === 'Function') {
        enclosingFn = node;
        break;
      }
    }
    if (onFnExit && enclosingFn) {
      const spans: Span[] = [];
      const kw = fnKeywordSpan(enclosingFn);
      if (kw) {
        spans.push(kw);
      }
      for (const stmt of enclosingFn.body ?? (enclosingFn.expr ? [enclosingFn.expr] : [])) {
        walk(stmt, (inner) => {
          if (inner.kind === 'Function' || inner.kind === 'Class') {
            return false;
          }
          if (inner.kind === 'Simple' && inner.keyword === 'return') {
            const sp = keywordSpan(inner.start, /^return\b/i);
            if (sp) {
              spans.push(sp);
            }
          } else if (inner.kind === 'Unary' && (inner.op === 'throw' || inner.op === 'yield' || inner.op === 'yield from')) {
            const sp = keywordSpan(inner.start, /^(throw|yield(?:\s+from)?)\b/i);
            if (sp) {
              spans.push(sp);
            }
          }
          return true;
        });
      }
      return spans.length > 1 ? spans : [];
    }

    // Loop / switch exit highlighting: for/foreach/while/do/switch <-> break / continue
    const isBreakable = (node: Node): boolean => node.kind === 'Loop' || node.kind === 'Foreach' || node.kind === 'Switch';
    const breakLevel = (node: Node): number => {
      if (node.kind === 'Simple' && (node.keyword === 'break' || node.keyword === 'continue')) {
        const arg = node.exprs[0];
        if (arg?.kind === 'Literal' && arg.type === 'int') {
          const parsed = Number.parseInt(doc.src.slice(arg.start, arg.end), 10);
          if (parsed >= 1) {
            return parsed;
          }
        }
      }
      return 1;
    };
    let targetLoop: Node | undefined;
    const innermost = path[path.length - 1];
    if (innermost?.kind === 'Simple' && (innermost.keyword === 'break' || innermost.keyword === 'continue')
      && inSpan(keywordSpan(innermost.start, /^(break|continue)\b/i))) {
      let levels = breakLevel(innermost);
      for (let i = path.length - 2; i >= 0; i--) {
        if (path[i].kind === 'Function' || path[i].kind === 'Class') {
          break;
        }
        if (isBreakable(path[i]) && --levels === 0) {
          targetLoop = path[i];
          break;
        }
      }
    } else {
      for (let i = path.length - 1; i >= 0; i--) {
        const node = path[i];
        if (isBreakable(node) && inSpan(keywordSpan(node.start, /^(for|foreach|while|do|switch)\b/i))) {
          targetLoop = node;
          break;
        }
      }
    }
    if (!targetLoop) {
      return [];
    }
    const spans: Span[] = [];
    const head = keywordSpan(targetLoop.start, /^(for|foreach|while|do|switch)\b/i);
    if (head) {
      spans.push(head);
    }
    const visitLoop = (root: Node, depth: number): void => {
      walk(root, (inner) => {
        if (inner.kind === 'Function' || inner.kind === 'Class') {
          return false;
        }
        if (inner !== root && isBreakable(inner)) {
          visitLoop(inner, depth + 1);
          return false;
        }
        if (inner.kind === 'Simple' && (inner.keyword === 'break' || inner.keyword === 'continue') && breakLevel(inner) === depth) {
          const sp = keywordSpan(inner.start, /^(break|continue)\b/i);
          if (sp) {
            spans.push(sp);
          }
        }
        return true;
      });
    };
    // Walk children of targetLoop at depth 1 (avoiding re-matching targetLoop itself as a nested loop).
    const bodies: Node[] = targetLoop.kind === 'Switch' ? targetLoop.cases
      : targetLoop.kind === 'Loop' || targetLoop.kind === 'Foreach' ? [targetLoop.body] : [];
    for (const body of bodies) {
      visitLoop(body, 1);
    }
    return spans.length > 1 ? spans : [];
  }

  /** Smart `.` -> `->` object member completions plus postfix templates (`$x.foreach`, `$x.if`, `$x.return`, etc.). */
  private dotCompletions(
    doc: Doc,
    scope: Scope,
    dotOffset: number,
    prefix: string,
    item: (sym: Sym, extra?: Partial<Completion>) => Completion,
  ): Completion[] {
    const path = pathAt(doc.program, dotOffset);
    // Find the Binary `.` node or the expression ending right at `dotOffset`.
    const bin = path.findLast((node) => node.kind === 'Binary' && node.op === '.' && node.left.end <= dotOffset && dotOffset <= node.end);
    const expr = bin?.kind === 'Binary' ? bin.left : path.findLast((node) => node.end === dotOffset && node.kind !== 'Program' && node.kind !== 'Block' && node.kind !== 'Simple');
    if (!expr || expr.kind === 'Missing' || (expr.kind === 'Literal' && expr.type === 'string')) {
      return [];
    }
    const out: Completion[] = [];
    const needle = prefix.toLowerCase();
    // 1. Object members: replace `.` with `->` on accept.
    const type = this.typeOf(doc, expr);
    const classes = classParts(type);
    if (classes.length > 0) {
      const replaceDot = [{ start: dotOffset, end: dotOffset + 1, text: '->' }];
      for (const member of this.collectMembers(scope, classes, false, false, item, { edits: replaceDot })) {
        if (!needle || fuzzy(member.label, needle)) {
          out.push(member);
        }
      }
    }
    // 2. Postfix templates: remove `<expr>.` and insert the expanded template.
    const rawExpr = doc.src.slice(expr.start, expr.end).trim();
    if (rawExpr && !rawExpr.includes('\n')) {
      const esc = rawExpr.replace(/[$}\\]/g, '\\$&');
      const deleteTarget = [{ start: expr.start, end: dotOffset + 1, text: '' }];
      const templates: [string, string, string][] = [
        ['if', `if (${rawExpr})`, `if (${esc}) {\n\t$0\n}`],
        ['ifn', `if (!${rawExpr})`, `if (!${esc}) {\n\t$0\n}`],
        ['null', `if (${rawExpr} === null)`, `if (${esc} === null) {\n\t$0\n}`],
        ['notnull', `if (${rawExpr} !== null)`, `if (${esc} !== null) {\n\t$0\n}`],
        ['foreach', `foreach (${rawExpr} as $item)`, `foreach (${esc} as \\\$\${1:item}) {\n\t$0\n}`],
        ['return', `return ${rawExpr};`, `return ${esc};$0`],
        ['throw', `throw ${rawExpr};`, `throw ${esc};$0`],
        ['isset', `isset(${rawExpr})`, `isset(${esc})$0`],
        ['empty', `empty(${rawExpr})`, `empty(${esc})$0`],
        ['count', `count(${rawExpr})`, `count(${esc})$0`],
        ['var', `$var = ${rawExpr};`, `\\\$\${1:var} = ${esc};$0`],
      ];
      for (const [label, detail, snippet] of templates) {
        if (!needle || label.startsWith(needle)) {
          out.push({ label, kind: 'keyword', detail, snippet, edits: deleteTarget });
        }
      }
    }
    return out;
  }

  private collectMembers(
    scope: Scope,
    classes: string[],
    isStatic: boolean,
    viaKeyword: boolean,
    item: (sym: Sym, extra?: Partial<Completion>) => Completion,
    extra: Partial<Completion> = {},
  ): Completion[] {
    const inside = new Set(scope.classFqn ? this.index.hierarchy(scope.classFqn).map((cls) => cls.fqn) : []);
    const out: Completion[] = isStatic ? [{ label: 'class', kind: 'keyword' }] : [];
    for (const fqn of classes) {
      for (const sym of this.index.members(fqn)) {
        const visible = sym.modifiers.includes('private') ? sym.container === scope.classFqn
          : sym.modifiers.includes('protected') ? inside.has(sym.container!)
          : true;
        const staticMember = sym.modifiers.includes('static') || sym.kind === 'classConst' || sym.kind === 'case';
        const offered = !isStatic ? sym.kind === 'method' || !staticMember : staticMember || (viaKeyword && sym.kind === 'method');
        // Magic methods such as __construct are called by PHP, or through `parent::`, never through an object.
        const magic = sym.kind === 'method' && sym.name.startsWith('__') && !viaKeyword;
        if (visible && offered && !magic) {
          out.push(item(sym, { ...extra, ...(isStatic && sym.kind === 'property' ? { label: `$${sym.name}` } : {}) }));
        }
      }
    }
    return out;
  }

  private memberCompletions(doc: Doc, scope: Scope, node: Member | Static, item: (sym: Sym, extra?: Partial<Completion>) => Completion): Completion[] {
    const isStatic = node.kind === 'Static';
    const type = isStatic ? this.classType(doc, scope, node.class) : this.typeOf(doc, node.object);
    // `parent::`, `self::` and `static::` reach instance methods as well as static members.
    const viaKeyword = isStatic && node.class.kind === 'Name' && /^(parent|self|static)$/i.test(node.class.name);
    return this.collectMembers(scope, classParts(type), isStatic, viaKeyword, item);
  }
}
