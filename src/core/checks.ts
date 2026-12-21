/**
 * Problems beyond syntax. Each check reports only what it can stand behind:
 * a name that resolves to nothing is reported only when it is written as a
 * plain name, never when a type had to be guessed to get there.
 */
import { walk, type Assign, type Call, type ClassDecl, type FunctionDecl, type Match, type Namespace, type New, type Node, type Use, type UseItem, type Variable } from './ast';
import type { Index } from './index';
import { lex } from './lexer';
import { magentoGenerates } from './magento';
import { isMetaFile, isMetaOverrideTarget } from './meta';
import type { Doc, Service, Span } from './service';
import { contextAt, keyOf, resolveName, resolveType, tableOf, type NameKind, type ParamInfo, type Sym } from './symbols';
import { newerSyntax } from './versions';

export const PROBLEM_CODES = [
  'unused-import', 'unused-variable', 'undefined-class', 'undefined-function', 'undefined-method', 'deprecated',
  'too-few-arguments', 'argument-type', 'not-instantiable', 'unimplemented', 'duplicate-key', 'psr4', 'php-version',
  'unreachable', 'unused-private', 'undefined-constant', 'undefined-property', 'visibility', 'undefined-variable',
  'return-type', 'match-enum',
] as const;

export type ProblemCode = (typeof PROBLEM_CODES)[number];

export interface RelatedInfo {
  uri: string;
  start: number;
  end: number;
  message: string;
}

export interface Problem extends Span {
  code: ProblemCode;
  message: string;
  severity: 'error' | 'warning' | 'hint';
  tag?: 'unnecessary' | 'deprecated';
  /** The text that puts it right in place of the span, when there is one: a quick fix of its own. */
  replacement?: string;
  /** The name the file should have, when its name is the problem: a quick fix that renames it. */
  fileName?: string;
  /** Related declaration or candidate locations that explain how to fix this problem. */
  related?: RelatedInfo[];
}

/**
 * Where a file's one class cannot be autoloaded by Composer's PSR-4 rule:
 * `expected` is the namespace composer.json gives the file's folder. A file
 * that declares anything but one class, interface, trait or enum, or more
 * than one namespace, is not held to the rule.
 */
export function autoloadProblems(doc: Doc, expected: string): Problem[] {
  const spaces = doc.program.body.filter((stmt): stmt is Namespace => stmt.kind === 'Namespace');
  const classes = [...doc.program.body, ...spaces.flatMap((space) => space.body ?? [])].filter((stmt): stmt is ClassDecl => stmt.kind === 'Class');
  const cls = classes[0];
  const declaredOther = doc.info.symbols.some((sym) => sym.kind === 'function' || sym.kind === 'const');
  if (classes.length !== 1 || !cls.name || spaces.length > 1 || declaredOther) {
    return [];
  }
  const problems: Problem[] = [];
  const space = spaces[0]?.name;
  const declared = space?.name ?? '';
  const fqn = (namespace: string): string => (namespace ? `${namespace}\\${cls.name!.name}` : cls.name!.name);
  if (declared !== expected) {
    const at = space ?? cls.name;
    problems.push({
      start: at.start, end: at.end, code: 'psr4', severity: 'warning',
      message: `composer.json maps this folder to ${expected ? `the namespace ${expected}` : 'the global namespace'}, so the autoloader looks here for ${fqn(expected)}, not ${fqn(declared)}.`,
      ...(space && expected ? { replacement: expected } : {}),
    });
  }
  const rawFile = doc.uri.slice(doc.uri.lastIndexOf('/') + 1);
  let file = rawFile;
  try {
    file = decodeURIComponent(rawFile);
  } catch {
    // Malformed percent-encoding in URI; keep raw segment.
  }
  if (/\.php$/i.test(file) && file.slice(0, -4) !== cls.name.name) {
    problems.push({ start: cls.name.start, end: cls.name.end, code: 'psr4', severity: 'warning', message: `The autoloader looks for ${cls.name.name} in ${cls.name.name}.php, and this file is ${file}.`, fileName: `${cls.name.name}.php` });
  }
  return problems;
}

export interface CheckOptions {
  /** Report names that are declared nowhere. Off until the workspace has been indexed once, and by a setting. */
  undefinedNames: boolean;
  /** Whether a file declares PHP's own functions and classes, which are more lenient about null than declared ones. */
  builtin?: (uri: string) => boolean;
  /** The namespace composer.json's PSR-4 map gives the file's folder, when it maps the folder at all. */
  autoloadNamespace?: string;
  /** Whether composer.json's PSR-4 map puts a name in the project's own folders, where a missing class is missing. */
  autoloads?: (fqn: string) => boolean;
  /** The PHP version the project is written for, as `8.1`, when a setting or composer.json says. */
  phpVersion?: string;
  /** Where `phpVersion` came from, such as `composer.json` or `openphp.php.version`. */
  phpVersionSource?: string;
}

/** Language constructs the parser reads as calls; PHP declares no function for them. */
const CONSTRUCTS = new Set(['isset', 'empty', 'unset', 'exit', 'die', 'eval', 'list', 'array', 'clone', '__halt_compiler']);
const SELF = new Set(['self', 'static', 'parent']);
/** What every enum implements, which declares no constants. */
const ENUM_INTERFACES = new Set(['UnitEnum', 'BackedEnum']);

const INT_MAX = 2n ** 63n - 1n;

/**
 * The key an array literal's key comes to, as PHP stores it: an integer, or a
 * string that is not the canonical form of one, so `1`, `'1'` and `0x1` are one
 * key and `'01'` is another. Only literals whose value is certain count: an
 * integer, a negated integer, and a string with no escapes and no variables.
 */
export function arrayKey(src: string, key: Node): string | undefined {
  const integer = (written: string, negative: boolean): string | undefined => {
    const digits = written.replace(/_/g, '').toLowerCase();
    let value: bigint;
    try {
      value = BigInt(/^0[0-7]+$/.test(digits) ? `0o${digits.slice(1)}` : digits);
    } catch {
      return undefined;
    }
    // Past PHP_INT_MAX the literal is a float, and its key is not worth guessing at.
    return value > INT_MAX ? undefined : `i:${negative ? -value : value}`;
  };
  if (key.kind === 'Literal' && key.type === 'int') {
    return integer(src.slice(key.start, key.end), false);
  }
  if (key.kind === 'Unary' && key.op === '-' && key.operand?.kind === 'Literal' && key.operand.type === 'int' && !key.operand.paren) {
    return integer(src.slice(key.operand.start, key.operand.end), true);
  }
  if (key.kind === 'Literal' && key.type === 'string' && !key.parts) {
    const written = src.slice(key.start, key.end);
    const body = written.slice(1, -1);
    const value = written.startsWith("'") && written.endsWith("'") && !/\\/.test(body) ? body
      : written.startsWith('"') && written.endsWith('"') && !/[\\$]/.test(body) ? body : undefined;
    if (value === undefined) {
      return undefined;
    }
    return /^(0|-?[1-9]\d*)$/.test(value) && BigInt(value) <= INT_MAX && BigInt(value) >= -INT_MAX - 1n ? `i:${BigInt(value)}` : `s:${value}`;
  }
  return undefined;
}

/** An import as the checks and the quick fixes see it. */
export interface Import {
  statement: Use;
  item: UseItem;
  table: NameKind;
  /** The context it belongs to and the name it brings in, as one key. */
  key: string;
}

const importKey = (doc: Doc, offset: number, table: NameKind, name: string): string => `${contextAt(doc.info, offset).start}:${table}:${keyOf(table, name)}`;

/** The imports of a file that nothing in it uses. */
export function unusedImports(doc: Doc): Import[] {
  if (!/\buse\b/i.test(doc.src)) {
    return [];
  }
  const imports: Import[] = [];
  const used = new Set<string>();
  walk(doc.program, (node) => {
    if (node.kind === 'Use') {
      for (const item of node.items) {
        const table = tableOf(item.name.as as NameKind);
        const alias = item.alias?.name ?? item.name.name.slice(item.name.name.lastIndexOf('\\') + 1);
        imports.push({ statement: node, item, table, key: importKey(doc, node.end, table, alias) });
      }
      return false;
    }
    if (node.kind === 'Name' && node.as !== 'namespace' && !node.name.startsWith('\\')) {
      const cut = node.name.indexOf('\\');
      // A qualified name's first segment is always looked up among the class and namespace imports.
      used.add(importKey(doc, node.start, cut < 0 ? node.as : 'class', cut < 0 ? node.name : node.name.slice(0, cut)));
    }
    return true;
  });
  const remaining = imports.filter(({ key }) => !used.has(key));
  if (remaining.length === 0) {
    return remaining;
  }
  // Comments are where doc types live. They sit in the gaps between tokens, and a word there counts as a use.
  const wanted = new Set(remaining.map(({ key }) => key.slice(key.lastIndexOf(':') + 1).toLowerCase()));
  const found = new Set<string>();
  let at = 0;
  for (const token of lex(doc.src)) {
    if (token.start > at + 1) {
      for (const word of doc.src.slice(at, token.start).match(/[A-Za-z_][\w]*/g) ?? []) {
        const lower = word.toLowerCase();
        if (wanted.has(lower)) {
          found.add(lower);
          if (found.size === wanted.size) {
            return [];
          }
        }
      }
    }
    at = token.end;
  }
  return remaining.filter(({ key }) => !found.has(key.slice(key.lastIndexOf(':') + 1).toLowerCase()));
}

/** Enum cases missing from a `match` expression on a single known enum without a `default` arm. */
export function missingEnumCases(service: Service, doc: Doc, node: Match): { enumSym: Sym; missing: Sym[] } | undefined {
  if (node.arms.some((arm) => arm.conds.length === 0)) {
    return undefined;
  }
  const type = service.typeOf(doc, node.subject);
  if (!type || !type.startsWith('\\') || type.includes('|') || type.includes('&')) {
    return undefined;
  }
  const syms = service.index.lookup('class', type.slice(1));
  if (syms.length !== 1 || syms[0].kind !== 'enum') {
    return undefined;
  }
  const enumSym = syms[0];
  const cases = (enumSym.members ?? []).filter((member) => member.kind === 'case');
  if (cases.length === 0) {
    return undefined;
  }
  const caseNames = new Set(cases.map((item) => item.name));
  const covered = new Set<string>();
  const targetFqn = enumSym.fqn.toLowerCase();
  const enclosingClass = doc.info.symbols.find((s) => s.kind === 'enum' && s.start <= node.start && node.end <= s.end)?.fqn.toLowerCase();
  for (const arm of node.arms) {
    for (const cond of arm.conds) {
      if (cond.kind === 'Static' && cond.class.kind === 'Name' && cond.member.kind === 'Ident') {
        const raw = cond.class.name.toLowerCase();
        const fqn = raw === 'self' || raw === 'static' ? enclosingClass
          : resolveName(contextAt(doc.info, cond.class.start), cond.class.name, 'class').toLowerCase();
        if (fqn !== targetFqn || !caseNames.has(cond.member.name)) {
          // A class constant on the enum or another class may resolve to any case.
          return undefined;
        }
        covered.add(cond.member.name);
      } else {
        // A dynamic condition (variable or call) may cover any remaining case.
        return undefined;
      }
    }
  }
  const missing = cases.filter((item) => !covered.has(item.name));
  return missing.length > 0 ? { enumSym, missing } : undefined;
}

/** The abstract and interface methods a concrete class inherits and does not implement. Empty when a parent is unknown. */
export function unimplemented(index: Index, cls: Sym): Sym[] {
  if ((cls.kind !== 'class' && cls.kind !== 'enum') || cls.modifiers.includes('abstract') || !index.demands(cls.fqn) || !index.complete(cls.fqn)) {
    return [];
  }
  const hierarchy = index.hierarchy(cls.fqn);
  const kindOf = new Map(hierarchy.map((owner) => [owner.fqn, owner.kind]));
  const required = (member: Sym): boolean => member.modifiers.includes('abstract') || kindOf.get(member.container!) === 'interface';
  // A trait's abstract method is met by a body anywhere in the hierarchy: a parent's, or another trait's.
  const bodies = new Set(hierarchy.flatMap((owner) => owner.members ?? [])
    .filter((member) => member.kind === 'method' && !required(member)).map((member) => member.name.toLowerCase()));
  // An enum gets cases(), from() and tryFrom() from PHP itself; extending one is a different error.
  const enumerated = hierarchy.some((owner) => owner.kind === 'enum');
  // Only what is inherited is owed: a `@mixin` class's abstract methods answer through `__call`, and ask nothing.
  return index.members(cls.fqn).filter((member) =>
    member.kind === 'method' && !member.magic && member.container !== cls.fqn && kindOf.has(member.container!) && required(member)
    && !bodies.has(member.name.toLowerCase())
    && !(enumerated && /^(UnitEnum|BackedEnum)$/.test(member.container!)));
}

/** The parameters a call leaves without a value, or undefined when that cannot be told. */
function missingArguments(doc: Doc, node: Call | New, sym: Sym): { passed: number; required: number } | undefined {
  const params = sym.params ?? [];
  const required = params.findLastIndex((param) => param.default === undefined && !param.variadic) + 1;
  if (node.args.some((arg) => !arg.value || doc.src.startsWith('...', arg.start))) {
    return undefined;
  }
  const positional = node.args.filter((arg) => !arg.name).length;
  const named = new Set(node.args.flatMap((arg) => (arg.name ? [`$${arg.name.name}`] : [])));
  const missing = params.slice(positional, required).some((param) => param.default === undefined && !param.variadic && !named.has(param.name));
  return missing ? { passed: node.args.length, required } : undefined;
}

/** Calls and constructs that read or write variables by name, so no variable beside one can be called unused. */
const BY_NAME = new Set(['compact', 'extract', 'get_defined_vars', 'eval', 'parse_str', 'func_get_args']);
const INCLUDES = new Set(['include', 'include_once', 'require', 'require_once']);
/** A type that holds no object. A bare `array` may hold one. */
const PLAIN = /^\??(?:int|float|string|bool|null|false|true)(?:\[\])*$/;

interface Unused {
  variable: Variable;
  values: Node[];
}

/**
 * The local variables a function assigns and never reads, each at its first
 * assignment. Only a plain `$x = ...;` statement counts as an assignment that
 * could be dropped; a function that reaches variables by name is left alone.
 * The values assigned come along, since a value may matter by merely being held.
 */
function unusedVariablesIn(fn: FunctionDecl, out: Unused[]): void {
  if (!fn.body) {
    return;
  }
  const assigned = new Map<string, Unused>();
  const read = new Set<string>(['$this', ...fn.params.map((param) => param.name.name), ...(fn.uses ?? []).map((use) => use.name)]);
  let byName = false;
  for (const statement of fn.body) {
    walk(statement, (node, ancestors) => {
      if (node.kind === 'Class' || (node.kind === 'Function' && node.body)) {
        // Another scope. What a closure takes with `use` is read here.
        (node.kind === 'Function' ? node.uses ?? [] : []).forEach((use) => read.add(use.name));
        return false;
      }
      if (node.kind === 'Variable') {
        const parent = ancestors[ancestors.length - 1];
        const grand = ancestors[ancestors.length - 2];
        const dropped = parent?.kind === 'Assign' && parent.target === node && parent.op === '=' && !parent.byRef
          && grand?.kind === 'Simple' && grand.keyword === 'expr';
        if (!node.name) {
          byName = true;
        } else if (!dropped) {
          read.add(node.name);
        } else {
          const unused = assigned.get(node.name) ?? { variable: node, values: [] };
          unused.values.push((parent as Assign).value);
          assigned.set(node.name, unused);
        }
      } else if ((node.kind === 'Call' && node.callee.kind === 'Name' && BY_NAME.has(node.callee.name.replace(/^\\/, '').toLowerCase()))
        || (node.kind === 'Unary' && INCLUDES.has(node.op))) {
        byName = true;
      }
      return true;
    });
  }
  if (!byName) {
    for (const [name, unused] of assigned) {
      if (!read.has(name)) {
        out.push(unused);
      }
    }
  }
}

/** What PHP gives every function without a word: `$this` where there is one, and the superglobals. */
const GIVEN = new Set(['$this', '$GLOBALS', '$_SERVER', '$_GET', '$_POST', '$_FILES', '$_COOKIE', '$_SESSION', '$_REQUEST', '$_ENV',
  '$http_response_header', '$php_errormsg', '$argc', '$argv']);

/**
 * The variables a function reads and gives a value nowhere: each at its first
 * read. Anything that may give one counts, wherever it is in the function, so
 * the order of the code does not matter: an assignment to the variable or to
 * an element or property of it, a `foreach`, `catch`, `global` or `static`, a
 * reference taken, or the variable passed to a call, which may fill it by
 * reference. A read under `isset`, `empty`, `??` or `@` is quiet. Code outside a
 * function, which an `include` shares variables with, is not checked; nor is
 * a function that reaches variables by name, nor an arrow function, which
 * sees the variables of the code around it.
 */
function undefinedVariablesIn(fn: FunctionDecl, out: Variable[]): void {
  if (!fn.body) {
    return;
  }
  const given = new Set([...fn.params.map((param) => param.name.name), ...(fn.uses ?? []).map((use) => use.name)]);
  // A property's `set` hook has `$value` unless it names its parameter.
  if (fn.name?.name.toLowerCase() === 'set' && fn.params.length === 0) {
    given.add('$value');
  }
  const reads = new Map<string, Variable>();
  let byName = false;
  /** The variable at the bottom of `$a`, `$a[1]`, `$a->b`, `$a['x']['y']`: what an assignment to it gives a value. */
  const base = (node: Node | undefined): Variable | undefined => {
    while (node && (node.kind === 'Index' || node.kind === 'Member')) {
      node = node.object;
    }
    return node?.kind === 'Variable' ? node : undefined;
  };
  /** Every variable an assignment's target gives a value, a list's included. */
  const targets = (node: Node | undefined): void => {
    if (node?.kind === 'Array') {
      node.items.forEach((item) => targets(item.value));
    } else if (base(node)) {
      given.add(base(node)!.name);
    }
  };
  for (const statement of fn.body) {
    walk(statement, (node, ancestors) => {
      if (node.kind === 'Class' || node.kind === 'Function') {
        // Another scope. A closure's `use` reads what it takes, or makes it, by reference.
        (node.kind === 'Function' ? node.uses ?? [] : []).forEach((use) => given.add(use.name));
        return false;
      }
      switch (node.kind) {
        case 'Assign':
          targets(node.target);
          if (node.byRef) {
            targets(node.value);
          }
          break;
        case 'Foreach':
          targets(node.key);
          targets(node.value);
          break;
        case 'Catch':
          targets(node.variable);
          break;
        case 'VarItem':
          targets(node.name);
          break;
        case 'Item':
          if (node.byRef) {
            targets(node.value);
          }
          break;
        case 'Arg':
          targets(node.value);
          break;
        case 'Unary':
          // `$a++` and `--$a` count; `&$a` would not parse elsewhere.
          if (/^(\+\+|--)/.test(node.op) || /(\+\+|--)$/.test(node.op)) {
            targets(node.operand);
          }
          if (INCLUDES.has(node.op)) {
            byName = true;
          }
          break;
        case 'Simple':
          // A function that returns by reference makes what it returns, as an assignment by reference would.
          if (node.keyword === 'global' || node.keyword === 'static' || node.keyword === 'unset' || (node.keyword === 'return' && fn.byRef)) {
            node.exprs.forEach(targets);
          }
          break;
        case 'Call':
          if (node.callee.kind === 'Name' && BY_NAME.has(node.callee.name.replace(/^\\/, '').toLowerCase())) {
            byName = true;
          }
          break;
        case 'Variable': {
          // `X::$name` names a static property, not a variable; `X::{$name}` is a dynamic constant whose `$name` is a variable.
          const parent = ancestors[ancestors.length - 1];
          if (parent?.kind === 'Static' && parent.member === node && !parent.braced) {
            break;
          }
          if (!node.name || node.expr || !/^\$\w+$/.test(node.name)) {
            byName = true;
            break;
          }
          if (given.has(node.name) || GIVEN.has(node.name) || reads.has(node.name)) {
            break;
          }
          const quiet = ancestors.some((above) => (above.kind === 'Call' && above.callee.kind === 'Name' && /^(isset|empty|unset)$/i.test(above.callee.name))
            || (above.kind === 'Binary' && above.op === '??') || (above.kind === 'Assign' && above.op === '??=')
            || (above.kind === 'Simple' && above.keyword === 'unset') || (above.kind === 'Unary' && above.op === '@'));
          if (!quiet) {
            reads.set(node.name, node);
          }
          break;
        }
        default:
          break;
      }
      return true;
    });
  }
  if (!byName) {
    for (const [name, variable] of reads) {
      if (!given.has(name) && !GIVEN.has(name)) {
        out.push(variable);
      }
    }
  }
}

export function undefinedVariables(doc: Doc): Variable[] {
  const out: Variable[] = [];
  walk(doc.program, (fn) => {
    if (fn.kind === 'Function' && fn.body) {
      undefinedVariablesIn(fn, out);
    }
    return true;
  });
  return out;
}

const SCALARS = new Set(['int', 'float', 'string', 'bool']);

/** What a literal argument is to PHP's type checks, or undefined for anything that is not a literal. */
function literalType(node: Node | undefined): string | undefined {
  if (node?.kind === 'Array') {
    return 'array';
  }
  if (node?.kind === 'Unary' && (node.op === '-' || node.op === '+') && node.operand?.kind === 'Literal' && (node.operand.type === 'int' || node.operand.type === 'float')) {
    return node.operand.type;
  }
  return node?.kind === 'Literal' ? node.type : undefined;
}

/**
 * Why PHP would refuse a literal for a parameter's declared type, as the type
 * it wants; undefined when PHP takes it or the answer depends on more than
 * the two types. Scalars convert to each other unless the file is strict.
 */
function refused(given: string, param: ParamInfo, strict: boolean, userDefined: boolean): string | undefined {
  const declared = param.declared;
  if (!declared || /[|&()]/.test(declared) || param.byRef || param.variadic) {
    return undefined;
  }
  const nullable = declared.startsWith('?');
  const wanted = declared.replace(/^\?/, '');
  const type = wanted.toLowerCase();
  const isClass = wanted.startsWith('\\');
  if (!isClass && !SCALARS.has(type) && type !== 'array') {
    return undefined;
  }
  if (given === 'null') {
    // A built-in function takes null for a scalar with a deprecation; a default of null makes the type nullable.
    return nullable || !userDefined || param.default?.toLowerCase() === 'null' ? undefined : wanted;
  }
  if (isClass || type === 'array' || given === 'array') {
    return given === type ? undefined : wanted;
  }
  return strict && given !== type && !(given === 'int' && type === 'float') ? wanted : undefined;
}

/** The statements that leave the list they are in: `return`, `break`, `continue`, `throw`, `exit` and `die`. */
function leaves(statement: Node): boolean {
  if (statement.kind !== 'Simple') {
    return false;
  }
  if (statement.keyword === 'return' || statement.keyword === 'break' || statement.keyword === 'continue') {
    return true;
  }
  const expr = statement.keyword === 'expr' ? statement.exprs[0] : undefined;
  const callee = expr?.kind === 'Call' ? expr.callee : expr;
  return (expr?.kind === 'Unary' && expr.op === 'throw') || (callee?.kind === 'Name' && /^(exit|die)$/i.test(callee.name));
}

/**
 * The code after a statement that leaves its list, which never runs: from the
 * first statement after it to the last of the list. A function or class
 * declared there is left out, since PHP declares it before the code runs, and
 * so is inline HTML. A file with a `goto` is not checked, since a label is
 * not part of the tree and code after a `return` may be jumped to.
 */
export function unreachable(doc: Doc): Span[] {
  const out: Span[] = [];
  let jumps = false;
  if (/\bgoto\b/i.test(doc.src)) {
    walk(doc.program, (node) => {
      jumps ||= node.kind === 'Simple' && node.keyword === 'goto';
      return !jumps;
    });
  }
  if (jumps) {
    return out;
  }
  const after = (list: readonly Node[] | undefined): void => {
    const at = list?.findIndex(leaves) ?? -1;
    const rest = at < 0 ? [] : list!.slice(at + 1).filter((statement) => !(statement.kind === 'Function' || statement.kind === 'Class'
      || (statement.kind === 'Simple' && /^(html|open|close|empty)$/.test(statement.keyword))));
    if (rest.length > 0) {
      out.push({ start: rest[0].start, end: rest[rest.length - 1].end });
    }
  };
  walk(doc.program, (node) => {
    switch (node.kind) {
      case 'Program': case 'Block': case 'SwitchCase': case 'Catch': after(node.body); break;
      case 'Function': after(node.body); break;
      case 'Namespace': case 'Simple': after(node.body); break;
      case 'Try': after(node.body); after(node.finally); break;
      default: break;
    }
    return true;
  });
  return out;
}

/** What may reach a class's private members without naming them: magic methods, reflection, dynamic names, a class-wide cast or walk. */
const REACHES_PRIVATE = /__(call|callStatic|get|set|isset|unset|sleep|serialize|wakeup|unserialize)\b|get_object_vars|get_class_vars|get_class_methods|method_exists|property_exists|Reflection|\(array\)|foreach\s*\(\s*\$this\b|serialize|var_export|json_encode|->\s*\{|->\s*\$|::\s*\$\$|::\s*\{|\bbind(To)?\s*\(|->call\s*\(|compact\s*\(/i;

/**
 * The private methods, properties and constants of a class that nothing in it
 * names. A member counts as named when its name appears as a word anywhere in
 * the class outside its own declaration, in code, in a string (`[$this,
 * 'helper']`) or in a comment, so the check errs on the side of silence. A
 * class that uses a trait, holds magic methods, reflection, dynamic member
 * names or anything else that can reach a member unnamed, is not checked; nor
 * is a member with an attribute, which something may read, nor one whose name
 * starts with `__`.
 */
export function unusedPrivates(doc: Doc): Span[] {
  if (!/\bprivate\b/i.test(doc.src)) {
    return [];
  }
  const out: Span[] = [];
  // Code outside a class can still show its private properties: dumped, cast to an array, serialized or read through a bound closure.
  const shows = /var_dump|print_r|var_export|debug_zval_dump|serialize|\(array\)|get_object_vars|Closure::bind|bindTo|Reflection/i.test(doc.src);
  walk(doc.program, (node) => {
    if (node.kind !== 'Class' || (node.classKind !== 'class' && node.classKind !== 'enum')) {
      return true;
    }
    const text = doc.src.slice(node.start, node.end);
    if (node.members.some((member) => member.kind === 'TraitUse') || REACHES_PRIVATE.test(text)) {
      return true;
    }
    // A method's name is the same in any case; a property's and a constant's are not.
    const declared: { name: string; at: Span; method?: boolean }[] = [];
    for (const member of node.members) {
      const isPrivate = 'modifiers' in member && member.modifiers.includes('private') && !(member.attrs?.length);
      if (member.kind === 'Function' && member.name) {
        if (isPrivate) {
          declared.push({ name: member.name.name, at: member.name, method: true });
        }
        // A promoted constructor parameter declares a property.
        for (const param of member.name.name.toLowerCase() === '__construct' ? member.params : []) {
          if (!shows && param.modifiers.includes('private') && !param.attrs?.length && !param.hooks) {
            declared.push({ name: param.name.name.slice(1), at: param.name });
          }
        }
      } else if (member.kind === 'Property' && isPrivate && !member.hooks && !shows) {
        member.items.forEach((item) => declared.push({ name: item.name.name.slice(1), at: item.name }));
      } else if (member.kind === 'Const' && isPrivate) {
        member.items.forEach((item) => declared.push({ name: item.name.name, at: item.name }));
      }
    }
    if (declared.length === 0) {
      return true;
    }
    // Each word of the class counted once, as written and in lower case: one pass, however many members it has.
    const counts = new Map<string, number>();
    for (const match of text.matchAll(/[A-Za-z_\x80-￿][\w\x80-￿]*/g)) {
      counts.set(match[0], (counts.get(match[0]) ?? 0) + 1);
      const lower = `\0${match[0].toLowerCase()}`;
      counts.set(lower, (counts.get(lower) ?? 0) + 1);
    }
    for (const { name, at, method } of declared) {
      // The declaration is one of the words; any other is a use.
      if (!name.startsWith('__') && (counts.get(method ? `\0${name.toLowerCase()}` : name) ?? 0) <= 1) {
        out.push(at);
      }
    }
    return true;
  });
  return out;
}

/** A function from an offset to its line, counted from 0, found by halving. */
function lineFinder(src: string): (offset: number) => number {
  const starts = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (starts[mid] <= offset) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low;
  };
}

/**
 * The lines on which a comment silences problems: `// openphp-ignore` on the
 * line itself, `// openphp-ignore-next-line` on the line above. Codes may
 * follow, `// openphp-ignore unused-variable deprecated`, to silence only
 * those; none silences all. `#` and block comments work as `//` does.
 */
export function ignoredLines(src: string, lineOf = lineFinder(src)): Map<number, Set<string> | 'all'> {
  const out = new Map<number, Set<string> | 'all'>();
  for (const match of src.matchAll(/(?:\/\/|#|\/\*)[ \t]*openphp-ignore(-next-line)?\b([ \t\w,-]*)/g)) {
    const line = lineOf(match.index) + (match[1] ? 1 : 0);
    const codes = match[2].split(/[\s,]+/).filter(Boolean);
    const known = out.get(line);
    out.set(line, codes.length === 0 || known === 'all' ? 'all' : new Set([...(known ?? []), ...codes]));
  }
  return out;
}

/** `problems` without those a comment silences, by the line each starts on. */
export function unsilenced<T extends Span & { code: string }>(src: string, problems: T[]): T[] {
  if (!src.includes('openphp-ignore')) {
    return problems;
  }
  const lineOf = lineFinder(src);
  const ignored = ignoredLines(src, lineOf);
  return problems.filter((problem) => {
    const codes = ignored.get(lineOf(problem.start));
    return !(codes === 'all' || codes?.has(problem.code));
  });
}

/** Formats a callable declaration signature concisely for diagnostic related information. */
function formatCallableSig(sym: Sym): string {
  const name = sym.container ? `${sym.container}::${sym.name}` : sym.name;
  const params = (sym.params ?? []).map((p) => {
    const type = p.declared ? `${p.declared.replace(/^(\??)\\/, '$1')} ` : '';
    const prefix = `${p.byRef ? '&' : ''}${p.variadic ? '...' : ''}`;
    const def = p.default !== undefined ? ` = ${p.default}` : '';
    return `${type}${prefix}${p.name}${def}`;
  }).join(', ');
  const ret = sym.type ? `: ${sym.type.replace(/^(\??)\\/, '$1')}` : '';
  return `${name}(${params})${ret}`;
}

export function check(service: Service, doc: Doc, options: CheckOptions): Problem[] {
  const problems: Problem[] = [];
  const report = (span: Span, code: ProblemCode, severity: Problem['severity'], message: string, tag?: Problem['tag'], related?: RelatedInfo[]): void =>
    void problems.push({ start: span.start, end: span.end, code, severity, message, tag, ...(related && related.length > 0 ? { related } : {}) });
  const { index } = service;
  if (options.autoloadNamespace !== undefined) {
    problems.push(...autoloadProblems(doc, options.autoloadNamespace));
  }
  // After a syntax error the tree is a guess at what was meant, and a guess is not reported.
  for (const item of options.phpVersion && doc.errors.length === 0 ? newerSyntax(doc.program, doc.src, options.phpVersion) : []) {
    const source = options.phpVersionSource ? ` (${options.phpVersionSource})` : '';
    report(item, 'php-version', 'error', `${item.what} needs PHP ${item.since}, and this project is for PHP ${options.phpVersion}${source}.`);
  }

  // After a syntax error the tree is missing code, so nothing is concluded from what it does not contain.
  const intact = doc.errors.length === 0;
  for (const { item } of intact ? unusedImports(doc) : []) {
    report(item, 'unused-import', 'hint', `'${item.name.name}' is imported and never used`, 'unnecessary');
  }
  // An object can be held for what its destructor does, a lock for one. Only a value known to be plain data is called unused.
  const plain = (value: Node): boolean => {
    const type = service.typeOf(doc, value);
    return type !== undefined && type.split('|').every((part) => PLAIN.test(part));
  };
  for (const span of intact ? unreachable(doc) : []) {
    report(span, 'unreachable', 'hint', 'Unreachable code', 'unnecessary');
  }
  for (const span of intact ? unusedPrivates(doc) : []) {
    report(span, 'unused-private', 'hint', `'${doc.src.slice(span.start, span.end)}' is private and never used`, 'unnecessary');
  }
  const strict = doc.program.body.some((statement) => statement.kind === 'Simple' && statement.keyword === 'declare' && statement.exprs.some((directive) =>
    directive.kind === 'Assign' && directive.target.kind === 'Name' && directive.target.name.toLowerCase() === 'strict_types'
    && doc.src.slice(directive.value.start, directive.value.end) === '1'));

  /** The one class a name stands for, when it is exactly that class: not `static`, not a trait's `self`, not inside a closure that may be bound elsewhere. */
  const exactClass = (path: Node[], traits = false): Sym | undefined => {
    const name = path[path.length - 1];
    const relative = name.kind === 'Variable' || (name.kind === 'Name' && SELF.has(name.name.toLowerCase()));
    if ((name.kind === 'Name' && name.name.toLowerCase() === 'static') || (relative && path.some((node) => node.kind === 'Function' && !node.name))) {
      return undefined;
    }
    const syms = service.resolve(doc, path)?.syms ?? [];
    return syms.length === 1 && syms[0].members && !syms[0].container && (traits || syms[0].kind !== 'trait') && index.complete(syms[0].fqn) ? syms[0] : undefined;
  };

  walk(doc.program, (node, ancestors) => {
    const parent = ancestors[ancestors.length - 1];
    switch (node.kind) {
      case 'Array': {
        // A key written twice keeps the second value, which PHP does without a word. In a list that is
        // assigned to, `['a' => $x, 'a' => $y] = $b`, reading a key twice is fine.
        let top = ancestors.length;
        while (ancestors[top - 1]?.kind === 'Item' && ancestors[top - 2]?.kind === 'Array') {
          top -= 2;
        }
        const holder = ancestors[top - 1];
        const target = top === ancestors.length ? node : ancestors[top];
        const assigned = (holder?.kind === 'Assign' && holder.target === target) || (holder?.kind === 'Foreach' && (holder.value === target || holder.key === target));
        const seen = new Map<string, Node>();
        for (const item of assigned ? [] : node.items) {
          const key = item.key && arrayKey(doc.src, item.key);
          const earlier = key === undefined ? undefined : seen.get(key);
          if (earlier) {
            const rel = item.key ? [{ uri: doc.uri, start: item.key.start, end: item.key.end, message: 'Later duplicate key overwrites this value' }] : undefined;
            report(earlier, 'duplicate-key', 'warning', `Duplicate array key ${doc.src.slice(earlier.start, earlier.end)}: the value is overwritten later in the array`, undefined, rel);
          }
          if (key !== undefined && item.key) {
            seen.set(key, item.key);
          }
        }
        return true;
      }
      case 'Use':
        return false;
      case 'Name': case 'Ident': {
        const member = node.kind === 'Ident' && ((parent.kind === 'Member' && parent.name === node) || (parent.kind === 'Static' && parent.member === node));
        const plain = node.kind === 'Name' && node.as !== 'namespace' && node.as !== 'const' && !SELF.has(node.name.toLowerCase())
          && parent.kind !== 'Attr' && parent.kind !== 'TraitRule'
          && (node.as === 'class' || (parent.kind === 'Call' && parent.callee === node && !CONSTRUCTS.has(node.name.toLowerCase())));
        if (!member && node.kind !== 'Name') {
          return true;
        }
        const found = service.resolve(doc, [...ancestors, node]);
        if (found?.syms[0]?.deprecated && !doc.info.byStart.has(node.start)) {
          report(found, 'deprecated', 'hint', `'${found.syms[0].name}' is deprecated`, 'deprecated');
        } else if (!found && plain && options.undefinedNames && node.kind === 'Name') {
          const kind = node.as === 'class' ? 'class' : 'function';
          const context = contextAt(doc.info, node.start);
          const fqn = resolveName(context, node.name, kind);
          // An unqualified call may reach a global function of an extension that has no stubs here.
          // `now::class` is how a function's full name is written as a string: no class is named.
          const named = parent.kind === 'Static' && parent.class === node && parent.member.kind === 'Ident' && parent.member.name.toLowerCase() === 'class'
            && service.index.lookup('function', fqn).length > 0;
          const certain = !named && (kind === 'class' || node.name.includes('\\') || context.uses.function.has(node.name.toLowerCase()));
          // Only a name composer.json keeps in the project, or one in a namespace the index holds code for, is known
          // to be missing; anything else may simply not be indexed.
          if (certain && (options.autoloads?.(fqn) || service.index.declaresNamespace(fqn, options.builtin)) && !(kind === 'class' && magentoGenerates((name) => service.index.lookup('class', name)[0], fqn))) {
            const start = node.end - (node.name.length - node.name.lastIndexOf('\\') - 1);
            let related: RelatedInfo[] | undefined;
            if (kind === 'class' && !node.name.includes('\\') && node.name.length > 0) {
              const lower = node.name.toLowerCase();
              const candidates: Sym[] = [];
              service.index.eachInitial('class', lower.charCodeAt(0), (sym) => {
                if (sym.name.toLowerCase() === lower && !sym.generated) {
                  candidates.push(sym);
                }
              });
              if (candidates.length > 0) {
                candidates.sort((a, b) => Number(a.uri.includes('/vendor/')) - Number(b.uri.includes('/vendor/')) || a.fqn.localeCompare(b.fqn));
                related = candidates.slice(0, 3).map((sym) => ({
                  uri: sym.uri, start: sym.nameStart, end: sym.nameEnd, message: `Did you mean \\${sym.fqn}?`,
                }));
              }
            }
            report({ start, end: node.end }, `undefined-${kind}`, 'warning', `Undefined ${kind} ${fqn}${kind === 'function' ? '()' : ''}`, undefined, related);
          }
        }
        return true;
      }
      case 'Call': case 'New': {
        if (node.kind === 'Call' && isMetaFile(doc.uri) && isMetaOverrideTarget(ancestors, node)) {
          return true;
        }
        // Only calls whose target is written out: a name, `X::m()`, `$this->m()`, `new X`. An inferred type could be wrong.
        const callee = node.kind === 'Call' ? node.callee : node.class;
        const direct = callee.kind === 'Name'
          || (callee.kind === 'Static' && callee.class.kind === 'Name')
          || (callee.kind === 'Member' && callee.object.kind === 'Variable' && callee.object.name === '$this');
        // In a closure `$this`, `self` and `parent` are whatever `Closure::bind` makes them, which may be another class.
        const reached = callee.kind === 'Static' ? callee.class : callee.kind === 'Member' ? callee.object : undefined;
        const rebound = reached !== undefined && (reached.kind === 'Variable' || (reached.kind === 'Name' && SELF.has(reached.name.toLowerCase())))
          && ancestors.some((above) => above.kind === 'Function' && !above.name);
        const sym = direct && !rebound ? service.callee(doc, [...ancestors, node], true) : undefined;
        const missing = sym && !sym.magic ? missingArguments(doc, node, sym) : undefined;
        if (sym && missing) {
          const name = sym.container ? `${sym.container}::${sym.name}` : sym.name;
          const rel = sym.uri ? [{ uri: sym.uri, start: sym.nameStart, end: sym.nameEnd, message: `Declared here: ${formatCallableSig(sym)}` }] : undefined;
          report(node, 'too-few-arguments', 'error', `Too few arguments to ${name}(): ${missing.passed} passed, ${missing.required} expected`, undefined, rel);
        }
        if (!intact) {
          return true;
        }
        const path = [...ancestors, node];
        // `$this->m()` may reach an override with wider types, so only a call that names its target is checked for types.
        const named = callee.kind === 'Static' ? callee.class : callee;
        const exact = sym && !sym.magic && named.kind === 'Name' && named.name.toLowerCase() !== 'static';
        const owner = sym?.container ? index.lookup('class', sym.container)[0] : undefined;
        for (let n = 0; exact && owner?.kind !== 'trait' && n < node.args.length && n < (sym.params?.length ?? 0); n++) {
          const arg = node.args[n];
          if (arg.name || !arg.value || doc.src.startsWith('...', arg.start)) {
            break;
          }
          const given = literalType(arg.value);
          const wanted = given && refused(given, sym.params![n], strict, !options.builtin?.(sym.uri));
          if (wanted) {
            const name = sym.container ? `${sym.container}::${sym.name}` : sym.name;
            const type = sym.params![n].declared!.replace(/^(\??)\\/, '$1');
            const rel = sym.uri ? [{ uri: sym.uri, start: sym.nameStart, end: sym.nameEnd, message: `Declared here: ${formatCallableSig(sym)}` }] : undefined;
            report(arg, 'argument-type', 'error', `${name}(): Argument #${n + 1} (${sym.params![n].name}) must be of type ${type}, ${given === 'bool' ? doc.src.slice(arg.value.start, arg.value.end).toLowerCase() : given} given`, undefined, rel);
          }
        }
        if (node.kind === 'New') {
          const cls = callee.kind === 'Name' && !SELF.has(callee.name.toLowerCase()) ? exactClass([...path, callee], true) : undefined;
          const what = cls?.kind === 'class' ? (cls.modifiers.includes('abstract') ? 'abstract class' : undefined) : cls?.kind;
          if (cls && what) {
            report(callee, 'not-instantiable', 'error', `Cannot instantiate ${what} ${cls.fqn}`);
          }
          return true;
        }
        // A method is known to be missing only where the class is exact: `X::m()`, `(new X)->m()`, `$this->m()` in a final class.
        const method = callee.kind === 'Static' ? callee.member : callee.kind === 'Member' ? callee.name : undefined;
        if (method?.kind !== 'Ident' || callee.paren || (callee.kind !== 'Static' && callee.kind !== 'Member')) {
          return true;
        }
        const receiver = callee.kind === 'Static' ? callee.class : callee.object;
        const cls = receiver.kind === 'Name' ? exactClass([...path, callee, receiver])
          : receiver.kind === 'New' && receiver.class.kind === 'Name' ? exactClass([...path, callee, receiver, receiver.class])
            : receiver.kind === 'Variable' && receiver.name === '$this' ? exactClass([...path, callee, receiver]) : undefined;
        const sealed = receiver.kind !== 'Variable' || cls?.modifiers.includes('final') || cls?.kind === 'enum';
        const magic = cls && (index.member(cls.fqn, ['method'], '__call') || index.member(cls.fqn, ['method'], '__callStatic'));
        const target = cls && sealed ? index.member(cls.fqn, ['method'], method.name) : undefined;
        if (cls && sealed && !target && !magic) {
          const rel = cls.uri ? [{ uri: cls.uri, start: cls.nameStart, end: cls.nameEnd, message: `Class ${cls.fqn} declared here` }] : undefined;
          report(method, 'undefined-method', 'error', `Call to undefined method ${cls.fqn}::${method.name}()`, undefined, rel);
        }
        // A private method is called from its own class, a protected one from a class related to it. Said only where
        // the calling scope is certain: global code, or a named class's method outside any closure, which can be bound
        // elsewhere. A class of the caller's with a private method of that name may be what PHP calls instead, and
        // `__call` takes what is out of reach, so either says nothing. Protected access from a class turns on where the
        // method was first declared, so it is left alone.
        const hidden = target && !magic && (target.modifiers.includes('private') ? 'private' : target.modifiers.includes('protected') ? 'protected' : undefined);
        const fromTrait = target && index.lookup('class', target.container ?? '')[0]?.kind === 'trait';
        // A call under `if (is_callable(...))` or `method_exists` is made only if PHP allows it.
        const asks = (expr: Node | undefined): boolean => !!expr && /\b(is_callable|method_exists)\s*\(/i.test(doc.src.slice(expr.start, expr.end));
        const guarded = path.some((above) => ((above.kind === 'If' || above.kind === 'Ternary') && asks(above.cond))
          || (above.kind === 'Binary' && /^(&&|and)$/i.test(above.op) && asks(above.left)));
        if (hidden && !fromTrait && !guarded && !path.some((above) => above.kind === 'Function' && !above.name)) {
          const holder = [...path].reverse().find((above) => above.kind === 'Class');
          const scope = holder?.name ? doc.info.byStart.get(holder.name.start) : undefined;
          const global = !holder;
          const foreign = scope && scope.kind !== 'trait' && hidden === 'private' && scope.fqn.toLowerCase() !== target.container?.toLowerCase()
            && index.member(scope.fqn, ['method'], method.name)?.container?.toLowerCase() !== scope.fqn.toLowerCase();
          if (global || foreign) {
            const rel = target.uri ? [{ uri: target.uri, start: target.nameStart, end: target.nameEnd, message: `${hidden} method ${target.container}::${target.name}() declared here` }] : undefined;
            report(method, 'visibility', 'error', `Call to ${hidden} method ${target.container}::${target.name}() from ${global ? 'global scope' : `scope ${scope!.fqn}`}`, undefined, rel);
          }
        }
        return true;
      }
      case 'Static': {
        // `X::NAME`, read where the class is exact: no class adds a constant while the code runs, so one the class and
        // everything it inherits lack is missing. `X::class` is the name, `X::m()` a call, `X::{$a}` named at run time.
        const read = intact && node.member.kind === 'Ident' && !node.braced && node.member.name.toLowerCase() !== 'class'
          && !(parent.kind === 'Call' && parent.callee === node && !node.paren) && node.class.kind === 'Name';
        const cls = read ? exactClass([...ancestors, node, node.class]) : undefined;
        const name = (node.member as { name: string }).name;
        // PHP's own classes gain constants from the extensions loaded (a PDO driver's on PDO), which the stubs cannot
        // know, so a class that is or inherits one of them says nothing. The interfaces every enum has are the engine's.
        const own = cls && !index.hierarchy(cls.fqn).some((above) => !ENUM_INTERFACES.has(above.fqn) && (options.builtin?.(above.uri) ?? true));
        if (cls && own && !index.member(cls.fqn, ['classConst', 'case'], name)) {
          report(node.member, 'undefined-constant', 'error', `Undefined constant ${cls.fqn}::${name}`);
        }
        // `X::$name`, likewise: a static property is declared or missing. `isset`, `empty` and `??` ask quietly,
        // `X::$name()` calls the method `$name` holds the name of, and `parent::$name::get()` is a property hook.
        const quiet = ancestors.some((above) => (above.kind === 'Call' && above.callee.kind === 'Name' && /^(isset|empty)$/i.test(above.callee.name))
          || (above.kind === 'Binary' && above.op === '??') || (above.kind === 'Assign' && above.op === '??='));
        const prop = intact && !quiet && node.member.kind === 'Variable' && !node.member.expr && /^\$\w+$/.test(node.member.name) && !node.braced
          && !(parent.kind === 'Call' && parent.callee === node && !node.paren) && !(parent.kind === 'Static' && parent.class === node)
          && node.class.kind === 'Name';
        const holder = prop ? exactClass([...ancestors, node, node.class]) : undefined;
        const field = holder ? (node.member as { name: string }).name.slice(1) : '';
        const declared = holder && index.member(holder.fqn, ['property'], field);
        if (holder &&!index.hierarchy(holder.fqn).some((above) => options.builtin?.(above.uri) ?? true) && !declared?.modifiers.includes('static')) {
          report(node.member, 'undefined-property', 'error', `Access to undeclared static property ${holder.fqn}::$${field}`);
        }
        return true;
      }
      case 'Function': {
        if (intact && node.body) {
          const unused: Unused[] = [];
          unusedVariablesIn(node, unused);
          for (const { variable, values } of unused) {
            if (values.every(plain) && !GIVEN.has(variable.name) && variable.name !== '$_') {
              report(variable, 'unused-variable', 'hint', `'${variable.name}' is assigned and never used`, 'unnecessary');
            }
          }
          const undef: Variable[] = [];
          undefinedVariablesIn(node, undef);
          for (const variable of undef) {
            report(variable, 'undefined-variable', 'warning', `Undefined variable ${variable.name}`);
          }
        }
        // A literal returned that the declared return type refuses, as PHP refuses it when the function returns.
        // A generator returns a Generator, whatever its `return` says; a closure has no name to report it by.
        const declared = node.returnType?.text;
        if (!intact || !node.name || !node.body || !declared || /\byield\b/i.test(doc.src.slice(node.start, node.end))) {
          return true;
        }
        const holder = parent?.kind === 'Class' ? parent : undefined;
        const holderSym = holder?.name ? doc.info.byStart.get(holder.name.start) : undefined;
        const name = `${holder ? `${holder.name?.name ?? 'class@anonymous'}::` : ''}${node.name.name}`;
        const resolvedReturn = resolveType(declared, contextAt(doc.info, node.start), holderSym?.fqn) ?? declared.trim();
        const param = { name: '', declared: resolvedReturn, variadic: false, byRef: false };
        const returns = (statement: Node): void => walk(statement, (inner) => {
          if (inner.kind === 'Function' || inner.kind === 'Class') {
            return false;
          }
          const value = inner.kind === 'Simple' && inner.keyword === 'return' ? inner.exprs[0] : undefined;
          const given = literalType(value);
          if (given && refused(given, param, strict, true)) {
            report(value!, 'return-type', 'error',
              `${name}(): Return value must be of type ${declared.trim()}, ${given === 'bool' ? doc.src.slice(value!.start, value!.end).toLowerCase() : given} returned`);
          }
          return true;
        });
        node.body.forEach(returns);
        return true;
      }
      case 'Match': {
        if (intact) {
          const gap = missingEnumCases(service, doc, node);
          if (gap) {
            const names = gap.missing.map((item) => item.name);
            report(node.subject, 'match-enum', 'warning',
              `Non-exhaustive match on ${gap.enumSym.name}: missing ${names.slice(0, 5).join(', ')}${names.length > 5 ? ', ...' : ''}`);
          }
        }
        return true;
      }
      case 'Class': {
        const cls = node.name && doc.info.byStart.get(node.name.start);
        const methods = cls && intact ? unimplemented(service.index, cls) : [];
        if (methods.length > 0) {
          const names = methods.map((method) => `${method.name}()`);
          const rel = methods.slice(0, 5).filter((m) => m.uri).map((m) => ({
            uri: m.uri, start: m.nameStart, end: m.nameEnd, message: `Required by ${formatCallableSig(m)}`,
          }));
          report(node.name!, 'unimplemented', 'error',
            `Class ${cls!.name} must implement ${names.length === 1 ? 'the method' : `${names.length} methods:`} ${names.slice(0, 5).join(', ')}${names.length > 5 ? ', ...' : ''}`,
            undefined, rel);
        }
        return true;
      }
      default:
        return true;
    }
  });
  return problems.sort((a, b) => a.start - b.start);
}
