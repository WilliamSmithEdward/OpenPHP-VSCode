/**
 * What PHP's compiler refuses in a file its parser accepts: `break` outside a
 * loop, a second method of one name, `$a[]` read for a value. PHP stops at the
 * first of these as it does at a syntax error, so they are reported the same
 * way. Each rule was tried on snippets either side of the line it draws, with
 * `php -l` giving the verdict, and where that verdict hangs on something this
 * file does not show, the rule says nothing.
 */
import { eachChild } from './ast';
import { foldBinary, foldLiteral, foldText, foldUnary, truthy, type Folded } from './fold';
import type {
  ArrayLiteral, Attr, Call, ClassDecl, Expr, FunctionDecl, Name, Namespace, New, Node, Param, Program, Property, Simple, Stmt,
  Static, SyntaxError, Ternary, TypeNode, Use, Variable,
} from './ast';

/** How an argument is taken, which is all a call needs to know of a parameter. */
export interface Taken { byRef: boolean; variadic: boolean; name?: string | { name: string } }
/** The parameters of a global function PHP knows of while it compiles, a built-in one, by lower-case name. */
export type Known = (name: string) => readonly Taken[] | undefined;
/** The value of a built-in constant by its name, as source text. One PHP has deprecated has none: its name is kept for the warning. */
export type Constants = (name: string) => string | undefined;
/**
 * Whether PHP has a class, an interface or an enum of its own under a full name, given in lower case. With a second
 * such name, whether the first is the second or inherits from it, or undefined where that is not known.
 */
export type Natives = (name: string, of?: string) => boolean | undefined;

/** How a place is used: read, written, passed to a function that may take it either way, or unset. */
const enum Mode { Read, Write, Pass, Unset, Ref }
/**
 * Where a constant expression stands, which decides how much of it PHP works out while it compiles: all of it in
 * the value of a constant, a property or an array; no constant by its name in the default of a parameter; and
 * operators and constants but no `?:`, `??`, index or cast in the operand of `new`.
 */
const enum Fold { All, Default, Operand }

/** A function body, or the file: what `return`, `break`, `goto` and `yield` belong to. */
interface Frame {
  fn?: FunctionDecl;
  /** `free` is a named function outside a class, where no class is in scope; a closure may be bound to any. */
  scope: 'file' | 'free' | 'closure' | 'member';
  cls?: ClassDecl;
  hook?: { property: string; name: string };
  loops: Node[];
  /** The number of loops around each `finally` block being walked. */
  finals: number[];
  /** The `try` statements whose `finally` block is being walked. */
  finally: Node[];
  /** Each label with the loops and the `finally` blocks around it, as each `goto` is kept. */
  labels: Map<string, { loops: Node[]; finally: Node[] }>;
  gotos: { name: string; at: Simple; loops: Node[]; finally: Node[] }[];
  returns: Simple[];
  generator: boolean;
  /** The static variables declared so far, which no two `static` statements may share. */
  statics: Set<string>;
}

/** One namespace's share of the file: what it imports and declares. */
interface Scope {
  name: string;
  imports: Record<Name['as'], Map<string, string>>;
  seen: Record<Name['as'], Set<string>>;
  functions: Set<string>;
}

interface Linked {
  decl: ClassDecl;
  parent?: Linked;
  /** Whether it or a class above it has `__toString()`, and with that an interface nobody wrote. */
  stringable: boolean;
  /** How many classes are above it. */
  depth: number;
  /**
   * A class some way above, chosen so that following `jump` from any class reaches the top in a number of
   * steps that grows with the logarithm of the depth. A chain of classes can be as long as a generator
   * cares to make it, and copying what each inherits into the next would be quadratic.
   */
  jump?: Linked;
  /**
   * What the classes from this one up to `jump`, not counting it, give a subclass, nearest first: a method
   * as `f()`, a property as `$f`, a constant as `f`. A private one is held as undefined, which hides any above.
   */
  span: Map<string, Inherited | undefined>;
  /** How many abstract methods and properties it or a class above it declares that nothing below has filled in. */
  open: number;
}

/** What a class or one above it gives a subclass under a key. */
function inheritedFrom(from: Linked | undefined, key: string): Inherited | undefined {
  for (let at = from; at; at = at.jump) {
    if (at.span.has(key)) {
      return at.span.get(key);
    }
  }
  return undefined;
}

interface Inherited {
  /** What a property's type holds, empty for none, and undefined where it cannot be read. */
  shape: Set<string> | undefined;
  /** That type as written. */
  text: string;
  /** Whether a property has each hook, written on it or on one above. */
  get: boolean;
  set: boolean;
  /** Whether a property keeps no value of its own: no hook reads or writes it by its name, here or above. */
  virtual: boolean;
  isStatic: boolean;
  isReadonly: boolean;
  final: boolean;
  isAbstract: boolean;
  /** What of it is abstract and still to be given a body: 1 for a method or a `get` hook, 2 for a `set` hook. */
  open: number;
  /** 0 for public, 1 for protected, 2 for private. */
  rank: number;
  /** Of a property, where it may be written, where that is narrower than where it may be read. */
  setRank?: number;
  /** The declaration, of a method, and what it takes and returns. */
  method?: FunctionDecl;
  signature?: Signature;
  /** Where PHP keeps it among what a class hands down: how deep the class that declares it is, and its place there. */
  depth: number;
  place: number;
}

const SPECIAL = new Set(['self', 'parent', 'static']);
const SCALARS = new Set(['int', 'float', 'string', 'bool', 'array', 'void', 'never', 'null', 'false', 'true', 'callable']);
const BUILTIN = new Set([...SCALARS, 'iterable', 'object', 'mixed', ...SPECIAL]);
const RESERVED_NAMES = new Set(['int', 'float', 'string', 'bool', 'true', 'false', 'null', 'void', 'iterable', 'object', 'mixed', 'never']);
/** The type names that mean what they do only with no namespace written before them. */
const UNQUALIFIED = new Set([...RESERVED_NAMES, 'static']);
/** The classes a function with `yield` in it may say it returns: a generator is each of them. */
const GENERATES = new Set(['generator', 'iterator', 'traversable']);
/** How many bits are set in each of the four values `Inherited.open` takes. */
const BITS = [0, 1, 1, 2];
const AUTO_GLOBALS = new Set(['$GLOBALS', '$_GET', '$_POST', '$_COOKIE', '$_FILES', '$_SERVER', '$_ENV', '$_REQUEST', '$_SESSION']);
const VISIBILITY = ['public', 'protected', 'private'];
const PROMOTES = /^(?:public|protected|private|readonly|final)/;
const CONSTANT_UNARY = new Set(['+', '-', '!', '~']);
/** What is written like a call and reads its arguments. */
const READS = new Set(['isset', 'empty', 'exit', 'die', 'eval']);
/** The kinds of expression that make a value and name no place. */
const VALUES = new Set<Node['kind']>(['Call', 'New', 'Literal', 'Name', 'Array', 'Unary', 'Binary', 'Assign', 'Ternary', 'Cast', 'Match', 'Function']);
/** The types a constant value of each kind may stand for. */
const ACCEPTS: Record<string, string[]> = {
  int: ['int', 'float'], float: ['float'], string: ['string'], true: ['bool', 'true'], false: ['bool', 'false'], null: ['null'],
  array: ['array', 'iterable'],
  // A comparison is true or false, and which is not worked out here.
  bool: ['bool', 'true', 'false'],
};
const SHORT_CIRCUITS = new Set(['&&', '||', 'and', 'or']);
/** The unary operators that give back a constant when given one, as PHP compiles them: `@` passes its operand through. */
const PASSING_UNARY = new Set([...CONSTANT_UNARY, '@']);
/** A string PHP reads as a number, white space around it allowed. */
const NUMERIC = /^[ \t\n\r\v\f]*[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[ \t\n\r\v\f]*$/;
const MAGIC_CONSTANTS = new Set(['__file__', '__dir__', '__namespace__', '__trait__', '__class__', '__function__', '__method__']);
/** What PHP holds its magic methods to: the number of parameters, whether static, and the return type if one is declared. */
const MAGIC: Record<string, { args?: number; isStatic?: boolean; returns?: string; byValue?: boolean }> = {
  __construct: { isStatic: false, returns: '' },
  __destruct: { args: 0, isStatic: false, returns: '' },
  __clone: { args: 0, isStatic: false, returns: 'void' },
  __get: { args: 1, isStatic: false, byValue: true },
  __set: { args: 2, isStatic: false, returns: 'void', byValue: true },
  __isset: { args: 1, isStatic: false, returns: 'bool', byValue: true },
  __unset: { args: 1, isStatic: false, returns: 'void', byValue: true },
  __call: { args: 2, isStatic: false, byValue: true },
  __callstatic: { args: 2, isStatic: true, byValue: true },
  __tostring: { args: 0, isStatic: false, returns: 'string' },
  __invoke: { isStatic: false },
  __serialize: { args: 0, isStatic: false, returns: 'array' },
  __unserialize: { args: 1, isStatic: false, returns: 'void', byValue: true },
  __set_state: { args: 1, isStatic: true, returns: 'object' },
  __debuginfo: { args: 0, isStatic: false, returns: '?array' },
  __sleep: { args: 0, isStatic: false, returns: 'array' },
  __wakeup: { args: 0, isStatic: false, returns: 'void' },
};
/**
 * Whether a return type declares more than a magic method may return: `never` always fits, `true` and `false` fit
 * `bool`, and a class fits only `object`.
 */
const strayReturn = (written: string, allowed: string): boolean => {
  const may = new Set(alternatives(allowed).flatMap((part) => (part === 'bool' ? ['true', 'false'] : [part])));
  return alternatives(written).some((part) => {
    if (part === 'never') {
      return false;
    }
    const kinds = part === 'bool' ? ['true', 'false'] : part === 'iterable' ? ['array', 'object'] : SCALARS.has(part) || part === 'mixed' || part === 'object' ? [part]
      : ['object'];
    return kinds.some((kind) => !may.has(kind));
  });
};

const lower = (text: string): string => text.toLowerCase();
/** A type as written, in lower case and without spaces, or undefined when it holds anything but names and their punctuation. */
const typeText = (type: TypeNode): string | undefined => {
  const text = lower(type.text).replace(/\s+/g, '');
  return /^[\w\\|?&()]+$/.test(text) ? text : undefined;
};
/** The alternatives of a type, with `?T` written out as `T|null`, in one order. */
const alternatives = (text: string): string[] => (text.startsWith('?') ? [text.slice(1), 'null'] : text.split('|')).sort();

/**
 * What a type holds, for `outside` to compare: a built-in type under its name, with `bool` as the two values it holds
 * and `iterable` as the array and the class it stands for; a class as `\full\name` in lower case; `static` as
 * `static::`; and an intersection, or a `self` nothing settles, as written, which says only that it is some class.
 */
type Shape = Set<string>;
/** The classes PHP has linked by the time it compares two types, by `\full\name`. Each side's names are looked up from the class that wrote them. */
type Classes = (name: string) => Linked | undefined;
interface Sides {
  from: Classes;
  to: Classes;
  /** The class `static` in `from` is some kind of. */
  own?: string;
  native?: Natives;
}
/** Whether class `a` is `b` or extends it, or undefined where PHP has not linked both and puts the question off. */
const extendsClass = (a: string, b: string, sides: Sides | undefined): boolean | undefined => {
  if (a === b) {
    return true;
  }
  const [below, above] = [sides?.from(a), sides?.to(b)];
  if (!below || !above) {
    // A class linked from this file alone has nothing of PHP's own above it, but for the `Stringable` nobody wrote.
    const native = (name: string): boolean => sides?.native?.(name.slice(1)) === true;
    if (native(a) && native(b)) {
      // PHP knows how its own classes stand to each other. Where that is not known here: no complaint, and nothing put off.
      return sides?.native?.(a.slice(1), b.slice(1)) ?? true;
    }
    return below && native(b) ? b === '\\stringable' && below.stringable : above && native(a) ? false : undefined;
  }
  let at = below;
  while (at.depth > above.depth) {
    at = at.jump && at.jump.depth >= above.depth ? at.jump : at.parent!;
  }
  return at === above;
};
/**
 * Set by `outside` when it found nothing wrong but met a question PHP cannot answer as it compiles, a class it has
 * not linked. PHP then puts the whole class off until it runs, so whoever asks on behalf of a class clears this first.
 */
let putOff = false;
/** Whether some value of type `from` is surely none of type `to`. A class PHP has not linked may be any class at all. */
const outside = (from: Shape, to: Shape, sides?: Sides): boolean => {
  if (to.has('mixed')) {
    return false;
  }
  // Each class `to` names, as a list of one, and each intersection as its classes: a value must be all of one list.
  const named: string[][] = [];
  let opaque = false;
  for (const part of to) {
    if (part.startsWith('\\')) {
      named.push([part]);
    } else if (part.startsWith('&')) {
      named.push(part.slice(1).split('&'));
    } else if (!BUILTIN.has(part) && part !== 'static::') {
      opaque = true;
    }
  }
  const found = (part: string): boolean => sides?.from(part) !== undefined || sides?.native?.(part.slice(1)) === true;
  /**
   * Whether a class is one of `to`, or what is all of several classes at once, an intersection: undefined where PHP
   * cannot say until the classes are there.
   */
  const within = (parts: string[]): boolean | undefined => {
    const one = parts.length === 1 ? parts[0] : undefined;
    // To PHP as it compiles, the one class that is callable is Closure, whatever `__invoke()` another has, and no
    // intersection is. Any intersection is an object, and so is a lone class once PHP has found it.
    if (one ? (to.has('object') && found(one)) || (to.has('callable') && one === '\\closure') : to.has('object')) {
      return true;
    }
    let unsure = opaque || ((to.has('object') || to.has('callable')) && one !== undefined && !found(one));
    for (const all of named) {
      // What is asked of each class in the list is met by any of the classes the value is.
      const answers = all.map((other) => {
        const each = parts.map((part) => extendsClass(part, other, sides));
        return each.includes(true) ? true : each.includes(undefined) ? undefined : false;
      });
      const met = answers.includes(false) ? false : answers.includes(undefined) ? undefined : true;
      if (met) {
        return true;
      }
      unsure ||= met === undefined;
    }
    return unsure ? undefined : false;
  };
  const unnamed = !opaque && named.length === 0 && !to.has('callable') && !to.has('object');
  let unsure = false;
  for (const part of from) {
    let fits: boolean | undefined;
    if (part === 'static::') {
      // `static` fits only `object` or a class the one being linked already is: those are all linked by now, so PHP
      // never waits on another. A class inside an intersection does not count.
      const own = sides?.own;
      fits = to.has(part) || (own ? to.has('object') || named.some((all) => all.length === 1 && extendsClass(own, all[0], sides) === true) : unnamed ? false : undefined);
    } else if (part.startsWith('\\')) {
      fits = within([part]);
    } else if (BUILTIN.has(part)) {
      fits = part !== 'mixed' && to.has(part);
    } else if (part.startsWith('&')) {
      // An intersection, written `&\a&\b`.
      fits = to.has(part) || within(part.slice(1).split('&'));
    } else {
      // A type in brackets, or a `self` of no settled class: itself where the other side says the same, and unknown otherwise.
      fits = to.has(part) || (unnamed && !to.has('static::') ? false : undefined);
    }
    if (fits === false) {
      return true;
    }
    unsure ||= fits === undefined;
  }
  putOff ||= unsure;
  return false;
};
/** What a method takes and returns, as the class that declares it reads its types. */
interface Signature {
  takes: (Shape | undefined)[];
  returns: Shape | undefined;
}
/** How many arguments a call must give: a default before a parameter that has none counts for nothing. */
const required = (params: Param[]): number => params.reduce((count, param, n) => (param.default || param.variadic ? count : n + 1), 0);
/**
 * Whether a method may stand in for the one it overrides: it takes every call the other takes, and returns
 * nothing the other does not. True where the types alone do not say, as when either names a class.
 */
function fits(child: FunctionDecl, parent: FunctionDecl, ours: Signature, theirs: Signature, mine: Classes, above: Classes, own: string | undefined, native: Natives | undefined): boolean {
  const rest = (fn: FunctionDecl): Param | undefined => (fn.params[fn.params.length - 1]?.variadic ? fn.params[fn.params.length - 1] : undefined);
  const [more, most] = [rest(child), rest(parent)];
  if (required(child.params) > required(parent.params) || (most && !more) || (!more && child.params.length < parent.params.length) || (parent.byRef && !child.byRef)) {
    return false;
  }
  for (let n = 0; n < (most ? Math.max(child.params.length, parent.params.length) : parent.params.length); n++) {
    const [at, over] = [Math.min(n, child.params.length - 1), Math.min(n, parent.params.length - 1)];
    const [here, there] = [child.params[n] ?? more, parent.params[n] ?? most];
    if (here && there) {
      const [wide, narrow] = [ours.takes[at], theirs.takes[over]];
      if (here.byRef !== there.byRef || (wide && narrow && outside(narrow, wide, { from: above, to: mine, native }))) {
        return false;
      }
      putOff ||= !wide || !narrow;
    }
  }
  if (!parent.returnType || lower(parent.name?.name ?? '') === '__tostring') {
    return true;
  }
  const [given, wanted] = [ours.returns, theirs.returns];
  if (!child.returnType || (given?.has('void') && wanted?.has('void') === false)) {
    return false;
  }
  putOff ||= !given || !wanted;
  // `never` is a kind of anything.
  return !given || !wanted || !outside(new Set([...given].filter((part) => part !== 'never')), wanted, { from: mine, to: above, own, native });
}

class Compiler {
  readonly errors: SyntaxError[] = [];
  /** What PHP compiles and warns is deprecated: a file with only these is accepted. */
  readonly deprecations: SyntaxError[] = [];
  private frames: Frame[] = [];
  private scope: Scope = this.newScope('');
  /** Global functions this file declares at its top, which PHP knows of from there on. */
  private readonly declared = new Map<string, readonly Taken[]>();
  /** Classes PHP links while it compiles, by full name: declared at the top, with nothing to look up in another file. */
  private readonly linked = new Map<string, Linked | undefined>();
  /** The `declare` statements that stand before any code. */
  private readonly leading = new Set<Stmt>();
  /** Those of them that no empty statement stands before either. */
  private readonly first = new Set<Stmt>();

  /** The class whose body is being compiled. */
  private within?: ClassDecl;
  /** The constants of each class compiled so far whose values PHP has worked out, which it puts in place of their names. */
  private readonly constants = new Map<ClassDecl, Map<string, Folded>>();
  /** Whether each list of hooks looked at so far leaves its property without a value of its own. */
  private readonly virtuals = new Map<FunctionDecl[], boolean>();
  private lineStarts?: number[];
  /** The built-in constants looked up so far. */
  private readonly builtins = new Map<string, Folded | undefined>();
  /** Per-class first declaration of each class constant, for O(1) lookup in `runtimeClassConstant`. */
  private readonly classConstItems = new Map<ClassDecl, Map<string, { declStart: number; value: Expr }>>();
  /** Memo tables so chained boolean/ternary/coalescing expressions stay linear instead of quadratic. */
  private readonly fixedCache = new Map<Expr, boolean>();
  private readonly truthCache = new Map<Expr, boolean | undefined>();
  private readonly compiledConstCache = new Map<Expr, boolean>();
  private readonly foldedConstCache = new Map<Expr, boolean>();
  private readonly foldCache: Record<Fold, Map<Expr, Folded | undefined>> = {
    [Fold.All]: new Map(),
    [Fold.Default]: new Map(),
    [Fold.Operand]: new Map(),
  };

  /** Classes declared at the top of this file whose parent is one of PHP's own, which PHP links as it compiles: the parent by full name. */
  private readonly nativeParents = new Map<string, string | undefined>();
  /**
   * How PHP's own classes stand to each other, and to a class this file declares directly below one of them: such
   * a class is a kind of its parent and of what that is, and of nothing written in this file.
   */
  private readonly natives: Natives | undefined;

  constructor(private readonly src: string, private readonly known: Known | undefined, private readonly builtin: Constants | undefined,
    stock: Natives | undefined) {
    this.natives = stock && ((name, of) => {
      // Up through the classes of this file to the first of PHP's own.
      let at: string | undefined = name;
      while (at !== undefined && this.nativeParents.has(at)) {
        if (at === of) {
          return true;
        }
        at = this.nativeParents.get(at);
      }
      if (at === undefined || (of !== undefined && this.nativeParents.get(of) === undefined && this.nativeParents.has(of))) {
        // A class declared twice is not known.
        return undefined;
      }
      // None of PHP's own classes is a kind of one this file declares.
      return of !== undefined && this.nativeParents.has(of) ? false : at !== name && of === undefined ? true : stock(at, of);
    });
  }

  private inClass(node: ClassDecl): void {
    const outer = this.within;
    this.within = node;
    this.constants.set(node, new Map());
    this.cls(node);
    this.within = outer;
  }

  private error(message: string, at: { start: number; end: number }): void {
    this.errors.push({ message, start: at.start, end: at.end });
  }

  private newScope(name: string): Scope {
    return {
      name,
      imports: { class: new Map(), function: new Map(), const: new Map(), namespace: new Map() },
      seen: { class: new Set(), function: new Set(), const: new Set(), namespace: new Set() },
      functions: new Set(),
    };
  }

  private get frame(): Frame {
    return this.frames[this.frames.length - 1];
  }

  private text(node: Node): string {
    return this.src.slice(node.start, node.end);
  }

  // The file ------------------------------------------------------------------

  program(program: Program): void {
    this.layout(program.body);
    this.inFrame({ scope: 'file' }, () => this.statements(program.body, false));
  }

  /** Where `namespace` and `declare(strict_types=1)` may stand among the statements of a file. */
  private layout(body: Stmt[]): void {
    let first: Namespace | undefined;
    let code = false;
    let quiet = true;
    let blank = false;
    let outside = false;
    for (const stmt of body) {
      if (stmt.kind === 'Simple' && stmt.keyword === 'halt') {
        break;
      }
      if (this.nothing(stmt)) {
        blank ||= stmt.kind === 'Simple' && stmt.keyword === 'empty';
        continue;
      }
      const declares = stmt.kind === 'Simple' && stmt.keyword === 'declare';
      if (declares && quiet) {
        this.leading.add(stmt);
        if (!blank) {
          this.first.add(stmt);
        }
      }
      quiet &&= declares;
      if (stmt.kind !== 'Namespace') {
        if (first?.body && !outside) {
          outside = true;
          this.error('No code may exist outside of namespace {}', stmt);
        }
        code ||= !declares;
      } else if (!first) {
        first = stmt;
        if (code) {
          this.error('A namespace declaration is the first statement of a file, or follows only declare statements', this.keyword(stmt, 9));
        }
      } else if ((stmt.body === undefined) !== (first.body === undefined)) {
        this.error('Namespaces are declared with braces or without them, not both in one file', this.keyword(stmt, 9));
      }
    }
  }

  /** Whether a statement compiles to nothing: a tag, an empty statement, the `#!` line of a script. */
  private nothing(stmt: Stmt): boolean {
    if (stmt.kind !== 'Simple') {
      return false;
    }
    return stmt.keyword === 'open' || stmt.keyword === 'close' || stmt.keyword === 'empty'
      || (stmt.keyword === 'html' && stmt.start === 0 && this.src.startsWith('#!') && this.src.indexOf('\n') >= stmt.end - 1);
  }

  /** The first `length` characters of a node: its keyword. */
  private keyword(node: Node, length: number): { start: number; end: number } {
    return { start: node.start, end: node.start + length };
  }

  /** The statements of a file or of a namespace in braces. */
  private statements(body: Stmt[], inNamespace: boolean): void {
    for (const stmt of body) {
      if (stmt.kind !== 'Namespace') {
        this.declaration(stmt);
        this.visit(stmt);
        // PHP knows what a function takes once it has compiled it, so not in its own body.
        if (stmt.kind === 'Function' && stmt.name && !this.scope.name) {
          this.declared.set(lower(stmt.name.name), stmt.params);
        }
        continue;
      }
      const name = stmt.name?.name ?? '';
      if (lower(name) === 'namespace') {
        this.error("'namespace' cannot name a namespace", stmt.name!);
      }
      if (inNamespace) {
        this.error('A namespace cannot be declared inside another', this.keyword(stmt, 9));
      }
      const outer = this.scope;
      this.scope = this.newScope(name);
      if (stmt.body) {
        this.statements(stmt.body, true);
        this.scope = outer;
      }
    }
  }

  /** Notes a function or class declared at the top of a namespace, which is where PHP learns of one while it compiles. */
  private declaration(stmt: Stmt): void {
    if (stmt.kind === 'Function' && stmt.name) {
      const name = lower(stmt.name.name);
      if (this.scope.functions.has(name)) {
        this.error(`Cannot redeclare function ${stmt.name.name}()`, stmt.name);
      }
      this.scope.functions.add(name);
    } else if (stmt.kind === 'Class' && stmt.name) {
      const name = this.fullName(stmt.name.name);
      // A second class of one name leaves it unknown which of them a later `extends` means. A trait that uses none
      // and an interface that extends none PHP knows from here on, and nothing is any kind of one but what says so.
      const alone = (stmt.classKind === 'trait' && !stmt.members.some((member) => member.kind === 'TraitUse'))
        || (stmt.classKind === 'interface' && stmt.extends.length === 0);
      const seen = this.linked.has(name) || this.nativeParents.has(name);
      this.linked.set(name, seen ? undefined
        : alone ? { decl: stmt, stringable: false, depth: 0, span: new Map(), open: 0 } : this.link(stmt));
      // A class directly below one of PHP's own is linked by PHP, though not here: what it inherits is not known.
      const parent = stmt.extends[0] ? this.classFqn(stmt.extends[0].name) : undefined;
      if (seen) {
        this.nativeParents.set(name, undefined);
      } else if (stmt.classKind === 'class' && parent && stmt.implements.length === 0 && !stmt.members.some((member) => member.kind === 'TraitUse')
        && !this.linked.has(parent) && this.natives?.(parent) === true) {
        this.linked.delete(name);
        this.nativeParents.set(name, parent);
      }
    }
  }

  /**
   * Links a class to a parent declared above it in the file, as PHP does while
   * it compiles, and reports what that refuses. A class that needs anything
   * from another file is linked when it runs, and nothing is said of it.
   */
  private link(decl: ClassDecl): Linked | undefined {
    const uses = decl.members.some((member) => member.kind === 'TraitUse');
    if (decl.implements.length > 0 || uses || decl.classKind === 'enum' || (decl.classKind !== 'class' && decl.extends.length > 0)) {
      return undefined;
    }
    const parentName = decl.extends[0];
    let parent: Linked | undefined;
    if (parentName) {
      parent = this.linked.get(this.classFqn(parentName.name));
      if (!parent) {
        return undefined;
      }
    }
    const stringable = decl.members.some((member) => member.kind === 'Function' && lower(member.name?.name ?? '') === '__tostring');
    const own: Linked = { decl, parent, stringable: stringable || parent?.stringable === true, depth: parent ? parent.depth + 1 : 0, jump: parent, span: new Map(), open: parent?.open ?? 0 };
    const before = this.errors.length;
    // PHP first goes through what the parent hands down, its methods and then its properties, each in the parent's
    // order. Where the first that does not plainly fit turns on a class PHP has not linked, it puts the whole class
    // off until it runs, and says nothing of it. These are the places of the first such member and the first wrong one.
    let [unsettled, wrong, place] = [Infinity, Infinity, 0];
    const turn = (above: Inherited, property: boolean): number => (property ? 2 ** 50 : 0) + (parent!.depth - above.depth) * 2 ** 25 + above.place;
    const near = parent?.jump;
    if (parent && near?.jump && parent.depth - near.depth === near.depth - near.jump.depth) {
      // Two spans of one length above: this class jumps over both, and answers for them.
      own.jump = near.jump;
      near.span.forEach((member, key) => own.span.set(key, member));
      parent.span.forEach((member, key) => own.span.set(key, member));
    }
    if (parent) {
      const readonly = (cls: ClassDecl): boolean => cls.modifiers.includes('readonly');
      if (parent.decl.classKind !== 'class') {
        this.error(`A class cannot extend the ${parent.decl.classKind} ${parentName.name}`, parentName);
      } else if (parent.decl.modifiers.includes('final')) {
        this.error(`Class ${parentName.name} is final and cannot be extended`, parentName);
      } else if (readonly(parent.decl) !== readonly(decl)) {
        this.error(readonly(decl) ? `A readonly class cannot extend ${parentName.name}, which is not readonly`
          : `Only a readonly class can extend the readonly class ${parentName.name}`, parentName);
      }
    }
    const readonlyClass = decl.modifiers.includes('readonly');
    // PHP finds a class by its name once it is linked, and the one it is linking only from that class's own types.
    const token = decl.name ? `\\${this.fullName(decl.name.name)}` : undefined;
    const above: Classes = (name) => this.linkedClass(name);
    const mine: Classes = (name) => (name === token ? own : this.linkedClass(name));
    let fresh = 0;
    for (const member of decl.members) {
      // Each thing a member declares, under a key that tells a method `f()` from a property `$f` and a constant `f`.
      const declared: { key: string; at: Node; shown: string; modifiers: string[]; of?: Param | Property }[] = [];
      if (member.kind === 'Function' && member.name) {
        declared.push({ key: `${lower(member.name.name)}()`, at: member.name, shown: `${member.name.name}()`, modifiers: member.modifiers });
        if (lower(member.name.name) === '__construct') {
          member.params.filter((param) => param.modifiers.length > 0)
            .forEach((param) => declared.push({ key: param.name.name, at: param.name, shown: param.name.name, modifiers: param.modifiers, of: param }));
        }
      } else if (member.kind === 'Property') {
        member.items.forEach((item) => declared.push({ key: item.name.name, at: item.name, shown: item.name.name, modifiers: member.modifiers, of: member }));
      } else if (member.kind === 'Const') {
        member.items.forEach((item) => declared.push({ key: item.name.name, at: item.name, shown: item.name.name, modifiers: member.modifiers }));
      }
      for (const { key, at, shown, modifiers, of } of declared) {
        const hooked = new Set(of?.hooks?.map((hook) => lower(hook.name?.name ?? '')));
        const inherited = inheritedFrom(parent, key);
        // A property above that keeps a value gives this one the same place to keep it.
        const virtual = of !== undefined && this.virtual(of.hooks, key) && inherited?.virtual !== false;
        // What is abstract here, and what is given a body: a method as one, a property as its `get` and its `set`.
        // A readonly property is written once, in its class, and so gives no `set` hook for an abstract one above.
        const once = of !== undefined && (modifiers.includes('readonly') || readonlyClass);
        let [declares, fills] = [!of && member.kind === 'Function' && modifiers.includes('abstract') ? 1 : 0, of && virtual ? 0 : once ? 1 : 3];
        for (const hook of of?.hooks ?? []) {
          const bit = lower(hook.name?.name ?? '') === 'set' ? 2 : 1;
          if (hook.body || hook.expr) {
            fills |= bit;
          } else if (modifiers.includes('abstract')) {
            declares |= bit;
          }
        }
        fresh += BITS[declares];
        const rank = modifiers.includes('private') ? 2 : modifiers.includes('protected') ? 1 : 0;
        const isReadonly = of !== undefined && (modifiers.includes('readonly') || readonlyClass);
        // A public readonly property is written only where it is protected, unless it says otherwise.
        const setWord = modifiers.find((modifier) => modifier.endsWith('(set)'));
        const setRank = setWord ? VISIBILITY.indexOf(setWord.slice(0, -5)) : isReadonly && rank === 0 ? 1 : -1;
        const made: Inherited = {
          shape: of ? this.shape(of.type, decl) : member.kind === 'Const' ? this.shape(member.type, decl) : undefined,
          text: (of ?? (member.kind === 'Const' ? member : undefined))?.type?.text ?? '',
          get: hooked.has('get') || inherited?.get === true,
          set: hooked.has('set') || inherited?.set === true,
          virtual,
          isStatic: modifiers.includes('static'),
          isReadonly,
          // A property written only where it is private cannot be declared again below.
          final: modifiers.includes('final') || (of !== undefined && setRank === 2),
          isAbstract: modifiers.includes('abstract'),
          open: declares | ((inherited?.open ?? 0) & ~fills),
          rank,
          setRank: of !== undefined && setRank > rank ? setRank : undefined,
          method: member.kind === 'Function' && !of ? member : undefined,
          depth: own.depth,
          place: place++,
        };
        if (made.method) {
          made.signature = { takes: made.method.params.map((param) => this.taken(param, decl)), returns: this.shape(made.method.returnType, decl) };
        }
        // A constructor that fills in an abstract one is still held to it, and so are those below.
        made.isAbstract ||= key === '__construct()' && inherited?.isAbstract === true;
        own.open += BITS[made.open] - BITS[inherited?.open ?? 0];
        if (inherited) {
          const from = `class ${parentName.name}`;
          const reported = this.errors.length;
          putOff = false;
          if (of?.type && inherited.text !== '') {
            // Of a property, that first pass compares the types and nothing else.
            const strays = !made.shape || !inherited.shape ? undefined : this.strays(made.shape, inherited.shape, inherited, mine, above);
            if (strays) {
              wrong = Math.min(wrong, turn(inherited, true));
            } else if (strays === undefined || putOff) {
              unsettled = Math.min(unsettled, turn(inherited, true));
            }
          }
          if (inherited.final) {
            this.error(`${shown} is final in ${from} and cannot be declared again`, at);
          } else if (declares === 1 && made.method && (inherited.open & 1) === 0) {
            this.error(`${shown} has a body in ${from} and cannot be made abstract`, at);
          } else if (inherited.rank === 2) {
            // A private constructor may not be replaced where it is final, nor made abstract. It is no more to the classes below.
          } else if (inherited.isStatic !== made.isStatic && member.kind !== 'Const') {
            this.error(`${shown} is ${inherited.isStatic ? '' : 'not '}static in ${from}`, at);
          } else if (key === '__construct()' && !inherited.isAbstract) {
            // A constructor answers to no parent's signature but an abstract one's.
          } else if (of && (of.type === undefined) !== (inherited.text === '')) {
            this.error(inherited.text ? `The type of ${shown} must be ${inherited.text}, as in ${from}` : `${shown} has no type in ${from} and can have none here`,
              of.type ?? at);
          } else if (of?.type && made.shape && inherited.shape && this.strays(made.shape, inherited.shape, inherited, mine, above)) {
            // A property that is only read through a hook may narrow its type, and one only written through a hook may widen it.
            const how = !inherited.virtual || inherited.get === inherited.set ? 'be' : inherited.get ? 'be no wider than' : 'take all of';
            this.error(`The type of ${shown} must ${how} ${inherited.text}, as in ${from}`, of.type);
          } else if (inherited.isReadonly !== made.isReadonly && !(made.isReadonly && inherited.isAbstract)) {
            // An abstract property says what may be read, and one that is readonly gives that.
            this.error(`${shown} is ${inherited.isReadonly ? '' : 'not '}readonly in ${from}`, at);
          } else if (made.setRank !== undefined && !(inherited.virtual && !inherited.set) && made.setRank > (inherited.setRank ?? inherited.rank)) {
            // Where a property may be written stays as wide as above. A property with no `set` hook and no value is not written.
            this.error(`${shown} may be written wherever it is ${VISIBILITY[inherited.setRank ?? inherited.rank]} in ${from}, and must be here`, at);
          } else if (made.rank > inherited.rank) {
            this.error(`${shown} is ${VISIBILITY[inherited.rank]} in ${from} and cannot be less visible here`, at);
          } else if (member.kind === 'Const' && inherited.text !== '') {
            // A constant with a type keeps it below, or narrows it. Where a class in it is not linked, nothing is said.
            putOff = false;
            if (!member.type || (made.shape && inherited.shape && outside(made.shape, inherited.shape, { from: mine, to: above, own: token, native: this.natives }))) {
              this.error(`The type of ${shown} must be ${inherited.text} or a kind of it, as in ${from}`, member.type ?? at);
            }
          } else if (made.method && inherited.method && made.signature && inherited.signature
            && !fits(made.method, inherited.method, made.signature, inherited.signature, mine, above, token, this.natives)) {
            this.error(`${shown} cannot stand in for ${inherited.method.name?.name}() of ${from}: what it takes or returns does not fit`, at);
          }
          if (made.method && inherited.method) {
            if (this.errors.length > reported) {
              wrong = Math.min(wrong, turn(inherited, false));
            } else if (putOff) {
              unsettled = Math.min(unsettled, turn(inherited, false));
            }
          }
        }
        if (key === '__construct()' && inherited?.isAbstract) {
          // The abstract constructor is what every one below answers to, not the one that filled it in.
          made.method = inherited.method;
          made.signature = inherited.signature;
        }
        // What is private is nothing to the classes below, but a constructor: PHP holds one below to its being final or having a body.
        own.span.set(key, made.rank === 2 && key !== '__construct()' ? undefined : made);
      }
    }
    if (unsettled < wrong) {
      this.errors.length = before;
      return undefined;
    }
    // What the class declares abstract itself is reported where it is declared.
    const left = own.open - fresh;
    if (left > 0 && decl.classKind === 'class' && !decl.modifiers.includes('abstract')) {
      this.error(`${decl.name?.name} leaves ${left} abstract ${left > 1 ? 'members' : 'member'} of class ${parentName.name} without a body, so it must be declared abstract`,
        decl.name ?? decl);
    }
    return own;
  }

  /** A class PHP has linked, by `\full\name`. A trait is no type, and what PHP makes of one as a type is not followed. */
  private linkedClass(name: string): Linked | undefined {
    return this.linked.get(name.slice(1));
  }

  /** What a type holds, as `cls` reads it where the compiler now stands: its names are those of this namespace and its imports. */
  private shape(type: TypeNode | undefined, cls: ClassDecl | undefined): Shape | undefined {
    const text = type ? typeText(type) : '';
    if (text === undefined) {
      return undefined;
    }
    const settled = cls?.name && cls.classKind !== 'trait' ? cls : undefined;
    return new Set(text === '' ? [] : alternatives(text).flatMap((part) => {
      switch (part) {
        case 'bool':
          return ['true', 'false'];
        case 'iterable':
          return ['array', '\\traversable'];
        case 'static':
          return ['static::'];
        case 'self':
          return [settled?.name ? `\\${this.fullName(settled.name.name)}` : 'self::'];
        case 'parent':
          return [settled?.extends[0] ? `\\${this.classFqn(settled.extends[0].name)}` : 'parent::'];
        default:
          if (BUILTIN.has(part) || part.includes('(')) {
            return [part];
          }
          return [part.includes('&') ? `&${part.split('&').map((one) => `\\${this.classFqn(one)}`).sort().join('&')}` : `\\${this.classFqn(part)}`];
      }
    }));
  }

  /** What a parameter takes: its type, with the null a default of `null` adds, and anything at all where it has none. */
  private taken(param: Param, cls: ClassDecl | undefined): Shape | undefined {
    const types = this.shape(param.type, cls);
    if (types?.size === 0) {
      types.add('mixed');
    } else if (types && param.default?.kind === 'Literal' && param.default.type === 'null') {
      types.add('null');
    }
    return types;
  }

  /** Whether the type of a property is one the property above it does not allow. */
  private strays(type: Shape, wanted: Shape, above: Inherited, mine: Classes, theirs: Classes): boolean {
    const wider = (): boolean => outside(type, wanted, { from: mine, to: theirs, native: this.natives });
    const narrower = (): boolean => outside(wanted, type, { from: theirs, to: mine, native: this.natives });
    return !above.virtual || above.get === above.set ? wider() || narrower() : above.get ? wider() : narrower();
  }

  /**
   * Whether a property with hooks keeps no value of its own: no hook names it as `$this->name`, and none is a `set`
   * written as an arrow, which assigns what it returns. A closure in a hook is another function, and does not count.
   */
  private virtual(hooks: FunctionDecl[] | undefined, name: string): boolean {
    if (!hooks || hooks.length === 0) {
      return false;
    }
    const cached = this.virtuals.get(hooks);
    if (cached !== undefined) {
      return cached;
    }
    const bare = name.slice(1);
    let backed = false;
    const look = (node: Node): void => {
      if (backed || node.kind === 'Function' || node.kind === 'Class') {
        return;
      }
      if (node.kind === 'Call' && node.callee.kind === 'Member') {
        // `$this->name()` calls a method.
        look(node.callee.object);
        if (node.callee.name.kind !== 'Ident') {
          look(node.callee.name);
        }
        node.args.forEach(look);
        return;
      }
      if (node.kind === 'Member' && node.object.kind === 'Variable' && node.object.name === '$this') {
        const named = node.name.kind === 'Ident' ? node.name.name : this.fold(node.name, Fold.All)?.value;
        if (named === bare) {
          backed = true;
          return;
        }
      }
      eachChild(node, look);
    };
    for (const hook of hooks) {
      backed ||= lower(hook.name?.name ?? '') === 'set' && hook.expr !== undefined;
      hook.body?.forEach(look);
      if (hook.expr) {
        look(hook.expr);
      }
    }
    this.virtuals.set(hooks, !backed);
    return !backed;
  }

  // Functions ----------------------------------------------------------------

  private inFrame(frame: Partial<Frame> & Pick<Frame, 'scope'>, body: () => void): Frame {
    const made: Frame = { loops: [], finals: [], finally: [], labels: new Map(), gotos: [], returns: [], generator: false, statics: new Set(), ...frame };
    this.frames.push(made);
    body();
    this.frames.pop();
    for (const { name, at, loops, finally: around } of made.gotos) {
      const target = made.labels.get(name);
      if (!target) {
        this.error(`'goto' to undefined label '${name}'`, at);
      } else if (target.loops.some((loop, n) => loops[n] !== loop)) {
        this.error("'goto' into a loop or switch statement is not allowed", at);
      } else if (target.finally.some((block, n) => around[n] !== block)) {
        this.error("'goto' cannot jump into a finally block", at);
      } else if (around.length > target.finally.length) {
        this.error("'goto' cannot leave a finally block", at);
      }
    }
    return made;
  }

  /** Whether `yield` is in the function's own body. PHP marks a generator as it parses, so a `yield` it never compiles counts. */
  private generates(node: FunctionDecl): boolean {
    let found = false;
    const look = (child: Node): void => {
      if (found || child.kind === 'Function' || child.kind === 'Class') {
        return;
      }
      if (child.kind === 'Unary' && (child.op === 'yield' || child.op === 'yield from')) {
        found = true;
        return;
      }
      eachChild(child, look);
    };
    node.body?.forEach(look);
    if (node.expr) {
      look(node.expr);
    }
    return found;
  }

  /** A function, method, closure or hook. `returns` is the type a hook returns, which it does not declare itself. */
  private fn(node: FunctionDecl, scope: Frame['scope'], cls?: ClassDecl, hook?: Frame['hook'], returns?: string): void {
    this.attributes(node.attrs, scope === 'member' ? undefined : 'a function');
    const constructor = scope === 'member' && !hook && lower(node.name?.name ?? '') === '__construct';
    const names = new Set<string>();
    // A generator returns its value by value, even from a function that returns by reference.
    const generator = this.generates(node);
    const frame = this.inFrame({ fn: node, scope, cls, hook, generator }, () => {
      node.params.forEach((param, n) => {
        this.param(param, n === node.params.length - 1);
        if (param.modifiers.some((modifier) => PROMOTES.test(modifier))) {
          if (!constructor) {
            this.error('Only a constructor can declare a property among its parameters', param);
          } else if (!node.body) {
            this.error('A constructor without a body cannot declare a property among its parameters', param);
          } else if (param.variadic) {
            this.error('A variadic parameter cannot declare a property', param);
          }
        }
        if (names.has(param.name.name)) {
          this.error(`A second parameter named ${param.name.name}`, param.name);
        }
        names.add(param.name.name);
      });
      const used = new Set<string>();
      for (const use of node.uses ?? []) {
        if (use.name === '$this' || AUTO_GLOBALS.has(use.name)) {
          this.error(`${use.name} cannot be imported into a closure`, use);
        } else if (names.has(use.name) || used.has(use.name)) {
          this.error(`${use.name} is already a ${names.has(use.name) ? 'parameter' : 'variable'} of this closure`, use);
        }
        used.add(use.name);
      }
      if (node.returnType) {
        this.type(node.returnType, 'return');
      }
      node.body?.forEach((stmt) => this.visit(stmt));
      if (node.expr) {
        this.visit(node.expr, node.byRef && !generator && node.expr.kind !== 'Call' ? Mode.Ref : Mode.Read);
      }
    });
    const type = node.returnType ? typeText(node.returnType) : returns;
    if (type === undefined) {
      return;
    }
    if (frame.generator) {
      const parts = alternatives(type);
      // What `self` and `parent` name is known in the body of a class, and nowhere else.
      const named = scope === 'member' && cls && cls.classKind !== 'trait';
      const unsure = parts.some((part) => (part === 'self' && !named) || (part === 'parent' && !(named && cls.extends.length > 0)));
      const above = cls?.extends[0]?.name;
      const takes = (part: string): boolean => part === 'mixed' || part === 'object' || part === 'iterable'
        || (!/[&(]/.test(part) && (part === 'parent' ? GENERATES.has(this.classFqn(above ?? '')) : !BUILTIN.has(part) && GENERATES.has(this.classFqn(part))));
      if (!unsure && !parts.some(takes)) {
        this.error(`A generator returns a Generator, not ${type}`, node.returnType ?? node.name ?? node);
      }
    } else if (type === 'void') {
      // `set => $a` assigns `$a` to the property, and returns nothing.
      const valued = [...frame.returns.filter((stmt) => stmt.exprs.length > 0), ...(node.expr && !hook ? [node.expr] : [])];
      valued.forEach((at) => this.error(`A void ${scope === 'member' ? 'method' : 'function'} must not return a value`, at));
    } else if (type === 'never') {
      frame.returns.forEach((at) => this.error('A never-returning function must not return', at));
    } else {
      frame.returns.filter((stmt) => stmt.exprs.length === 0)
        .forEach((at) => this.error(`A ${scope === 'member' ? 'method' : 'function'} with a return type must return a value`, at));
    }
  }

  private param(param: Param, last: boolean): void {
    this.attributes(param.attrs, param.modifiers.some((modifier) => PROMOTES.test(modifier)) ? undefined : 'a parameter');
    const refused = param.modifiers.find((modifier) => modifier === 'static' || modifier === 'abstract' || modifier === 'var');
    if (refused) {
      this.error(`A parameter cannot be ${refused}`, param);
    }
    if (param.name.name === '$this' || AUTO_GLOBALS.has(param.name.name)) {
      this.error(`${param.name.name} cannot be a parameter`, param.name);
    }
    if (param.variadic && !last) {
      this.error('Only the last parameter can be variadic', param);
    } else if (param.variadic && param.default) {
      this.error('A variadic parameter cannot have a default value', param.default);
    }
    if (param.type) {
      this.type(param.type, 'parameter');
    }
    if (param.default) {
      this.constant(param.default, false, true);
      // A default of null makes a parameter take null, but not a property declared with it.
      this.fits(param.type, param.default, true, `the default value of ${param.name.name}`, param.modifiers.some((modifier) => PROMOTES.test(modifier)));
    }
  }

  // Classes ------------------------------------------------------------------

  private cls(node: ClassDecl): void {
    const kind = node.classKind;
    if (node.name) {
      if (RESERVED_NAMES.has(lower(node.name.name))) {
        this.error(`'${node.name.name}' is reserved and cannot name ${kind === 'class' || kind === 'trait' ? 'a' : 'an'} ${kind}`, node.name);
      }
      this.declare('class', node.name.name, node.name);
    }
    this.attributes(node.attrs, 'a class');
    const backing = node.backing && typeText(node.backing);
    if (backing !== undefined && backing !== 'int' && backing !== 'string') {
      this.error('An enum is backed by int or string', node.backing!);
    }
    const readonlyClass = node.modifiers.includes('readonly');
    const abstractClass = kind !== 'class' || node.modifiers.includes('abstract');
    if (node.modifiers.includes('abstract') && node.modifiers.includes('final')) {
      this.error('An abstract class cannot be final', node.name ?? node);
    }
    /** `parent` in the type of a property or a constant, where the class has none. */
    const orphan = (type: TypeNode): void => {
      const text = typeText(type);
      if (text !== undefined && kind !== 'trait' && (kind === 'interface' || node.extends.length === 0) && /(?:^|[|?&(])parent(?:$|[|&)])/.test(text)) {
        this.error("'parent' means nothing here: the class has no parent", type);
      }
    };
    this.overrides(node);
    const taken = { property: new Set<string>(), method: new Set<string>(), constant: new Set<string>() };
    const once = (table: Set<string>, key: string, at: Node, what: string): void => {
      if (table.has(key)) {
        this.error(`Cannot redeclare ${what}`, at);
      }
      table.add(key);
    };
    const property = (at: Param | Property, name: Node, shown: string, hasDefault: boolean): void => {
      once(taken.property, shown, name, shown);
      const type = at.type && typeText(at.type);
      const isStatic = at.modifiers.includes('static');
      if (at.modifiers.some((modifier) => modifier.endsWith('(set)')) && !at.type) {
        this.error(`${shown} limits who may set it, so it must have a type`, name);
      }
      if (type !== undefined && alternatives(type).some((part) => part === 'void' || part === 'never' || part === 'callable')) {
        this.error(`A property cannot have the type ${at.type!.text}`, at.type!);
      }
      if (at.modifiers.includes('readonly') || (readonlyClass && (at.kind === 'Property' || at.modifiers.length > 0))) {
        if (isStatic) {
          this.error(`A static property cannot be readonly`, name);
        } else if (!at.type) {
          this.error(`The readonly property ${shown} must have a type`, name);
        } else if (hasDefault && at.kind === 'Property') {
          this.error(`The readonly property ${shown} cannot have a default value`, name);
        } else if (at.hooks) {
          this.error('A property with hooks cannot be readonly', name);
        }
      }
    };
    for (const member of node.members) {
      const modifiers = member.kind === 'Function' || member.kind === 'Property' || member.kind === 'Const' ? member.modifiers : [];
      const has = (modifier: string): boolean => modifiers.includes(modifier);
      const what = member.kind === 'Function' ? 'method' : member.kind === 'Property' ? 'property' : 'class constant';
      const set = modifiers.find((modifier) => modifier.endsWith('(set)'));
      const propertyOnly = set ?? (has('var') ? 'var' : undefined);
      if (propertyOnly && member.kind !== 'Property') {
        this.error(`'${propertyOnly}' goes with a property, not with a ${what}`, member);
      }
      if (kind === 'interface' && member.kind !== 'TraitUse' && member.kind !== 'Case') {
        const refused = modifiers.find((modifier) => modifier === 'private' || modifier === 'protected'
          || (member.kind !== 'Const' && (modifier === 'final' || modifier === 'abstract')));
        if (refused) {
          this.error(`A ${what} of an interface cannot be ${refused}`, member);
        }
      }
      if (member.kind !== 'Const' && has('abstract') && (has('final') || (has('private') && kind !== 'trait'))) {
        this.error(`An abstract ${what} cannot be ${has('final') ? 'final' : 'private'}`, member);
      }
      switch (member.kind) {
        case 'Function':
          this.method(node, member, abstractClass);
          once(taken.method, lower(member.name?.name ?? ''), member.name ?? member, `${member.name?.name}()`);
          if (lower(member.name?.name ?? '') === '__construct') {
            member.params.filter((param) => param.modifiers.some((modifier) => PROMOTES.test(modifier)))
              .forEach((param) => {
                property(param, param.name, param.name.name, param.default !== undefined);
                this.hooks(node, param, abstractClass);
              });
          }
          break;
        case 'Property': {
          this.attributes(member.attrs);
          if (kind === 'enum') {
            this.error('An enum cannot have properties', member);
          }
          if (has('final') && has('private')) {
            this.error('A property cannot be both final and private', member);
          }
          if (set) {
            const read = VISIBILITY.findIndex((visibility) => has(visibility));
            if (Math.max(read, 0) > VISIBILITY.indexOf(set.slice(0, -5))) {
              this.error(`${set} is wider than who may read the property`, member);
            }
          }
          if (member.type) {
            this.type(member.type, 'property');
            orphan(member.type);
          }
          for (const item of member.items) {
            property(member, item.name, item.name.name, item.default !== undefined);
            if (item.default) {
              this.constant(item.default, true);
              this.fits(member.type, item.default, false, `the default value of ${item.name.name}`);
            }
          }
          this.hooks(node, member, abstractClass);
          break;
        }
        case 'Const': {
          this.attributes(member.attrs, 'a constant');
          const refused = modifiers.find((modifier) => modifier === 'abstract' || modifier === 'static' || modifier === 'readonly');
          if (refused) {
            this.error(`A class constant cannot be ${refused}`, member);
          } else if (has('final') && has('private')) {
            this.error('A private constant cannot be final: no other class sees it', member);
          }
          if (member.type) {
            this.type(member.type, 'constant');
            orphan(member.type);
          }
          for (const item of member.items) {
            this.constantName(item.name, taken.constant, once);
            this.constant(item.value, true);
            this.fits(member.type, item.value, false, `the value of ${item.name.name}`);
            const folded = this.fold(item.value, Fold.All);
            if (folded) {
              this.constants.get(node)?.set(item.name.name, folded);
            }
          }
          break;
        }
        case 'Case':
          this.attributes(member.attrs, 'a constant');
          this.constantName(member.name, taken.constant, once);
          if (kind === 'enum' && (member.value === undefined) !== (node.backing === undefined)) {
            this.error(node.backing ? `Case ${member.name.name} of a backed enum must have a value`
              : `Case ${member.name.name} has a value, and the enum is not backed`, member);
          }
          if (member.value) {
            this.constant(member.value, true);
          }
          break;
      }
    }
  }

  private constantName(name: Node & { name: string }, taken: Set<string>, once: (table: Set<string>, key: string, at: Node, what: string) => void): void {
    if (lower(name.name) === 'class') {
      this.error("A class constant cannot be called 'class': that names the class itself", name);
    }
    once(taken, name.name, name, `constant ${name.name}`);
  }

  private method(cls: ClassDecl, node: FunctionDecl, abstractClass: boolean): void {
    const name = node.name?.name ?? '';
    const at = node.name ?? node;
    const has = (modifier: string): boolean => node.modifiers.includes(modifier);
    if (has('readonly')) {
      this.error('A method cannot be readonly', node);
    }
    if (has('abstract') && (!abstractClass || cls.classKind === 'enum')) {
      this.error(cls.classKind === 'enum' ? 'An enum method cannot be abstract' : `${name}() is abstract, so its class must be declared abstract`, at);
    }
    const magic = Object.hasOwn(MAGIC, lower(name)) ? MAGIC[lower(name)] : undefined;
    if (magic) {
      const returns = node.returnType && typeText(node.returnType);
      if (magic.args !== undefined && (node.params.length !== magic.args || node.params.some((param) => param.variadic))) {
        this.error(magic.args === 0 ? `${name}() cannot take arguments` : `${name}() must take exactly ${magic.args} argument${magic.args > 1 ? 's' : ''}`, at);
      } else if (magic.byValue && node.params.some((param) => param.byRef)) {
        this.error(`${name}() cannot take arguments by reference`, at);
      } else if (magic.byValue && node.params.some((param, n) => this.mistyped(param, lower(name) === '__unserialize' ? 'array' : n === 0 ? 'string' : lower(name) === '__set' ? 'mixed' : 'array'))) {
        const takes = lower(name) === '__unserialize' ? 'an array' : lower(name).startsWith('__call') ? 'a string and an array' : 'a string';
        this.error(`${name}() takes ${takes}, where its parameters declare a type`, at);
      } else if (magic.isStatic !== undefined && magic.isStatic !== has('static')) {
        this.error(magic.isStatic ? `${name}() must be static` : `${name}() cannot be static`, at);
      } else if (magic.returns === '' && node.returnType) {
        this.error(`${name}() cannot declare a return type`, node.returnType);
      } else if (magic.returns && returns !== undefined && strayReturn(returns, magic.returns)) {
        this.error(`${name}() returns ${magic.returns}, if it declares a return type`, node.returnType!);
      }
    }
    // `__toString()` returns a string whether or not it says so.
    this.fn(node, 'member', cls, undefined, lower(node.name?.name ?? '') === '__tostring' ? 'string' : undefined);
  }

  /** Whether a parameter declares a type made of built-in types only, none of which is `wanted`. */
  private mistyped(param: Param, wanted: string): boolean {
    const text = param.type && typeText(param.type);
    return text !== undefined && wanted !== 'mixed' && alternatives(text).every((part) => SCALARS.has(part) && part !== wanted);
  }

  /**
   * `#[\Override]` on a method that overrides nothing. PHP knows that while it compiles only where everything above the class
   * is in the file: no parent, or parents declared above it, and neither an interface nor a trait anywhere among them.
   */
  private overrides(node: ClassDecl): void {
    const own = node.name ? this.linked.get(this.fullName(node.name.name)) : undefined;
    const linked = own?.decl === node ? own : undefined;
    const alone = node.extends.length === 0 && node.implements.length === 0 && !node.members.some((member) => member.kind === 'TraitUse');
    const stringable = linked ? linked.stringable : node.members.some((member) => member.kind === 'Function' && lower(member.name?.name ?? '') === '__tostring');
    const above = node.classKind === 'class' ? linked?.parent : undefined;
    if (stringable || node.classKind === 'trait' || node.classKind === 'enum' || !(alone || above)) {
      return;
    }
    const property = (name: Variable, hooks: FunctionDecl[] | undefined, attrs: Attr[] | undefined): void => {
      const overridden = inheritedFrom(above, name.name);
      if (this.marked(attrs) && !overridden) {
        this.error(`${name.name} is marked #[\\Override], and overrides nothing`, name);
      }
      for (const hook of hooks ?? []) {
        // A property above with a value of its own has both hooks, written or not.
        const kind = lower(hook.name?.name ?? '');
        if (this.marked(hook.attrs) && (!overridden || (overridden.virtual && (kind === 'get' || kind === 'set') && !overridden[kind]))) {
          this.error(`The ${hook.name?.name} hook of ${name.name} is marked #[\\Override], and overrides nothing`, hook.name ?? hook);
        }
      }
    };
    for (const member of node.members) {
      if (member.kind === 'Property') {
        member.items.forEach((item) => property(item.name, member.hooks, member.attrs));
      } else if (member.kind === 'Function' && member.name) {
        const key = `${lower(member.name.name)}()`;
        // A constructor overrides only an abstract one.
        const overridden = inheritedFrom(above, key);
        if (this.marked(member.attrs) && (!overridden || (key === '__construct()' && !overridden.isAbstract))) {
          this.error(`${member.name.name}() is marked #[\\Override], and overrides nothing`, member.name);
        }
        if (key === '__construct()') {
          member.params.filter((param) => param.modifiers.some((modifier) => PROMOTES.test(modifier))).forEach((param) => property(param.name, param.hooks, param.attrs));
        }
      }
    }
  }

  /** Whether `#[\Override]` is among some attributes, under that name or one imported for it. */
  private marked(attrs: Attr[] | undefined): boolean {
    return attrs?.some((attr) => this.classFqn(attr.name.name) === 'override') ?? false;
  }

  /** The attributes of anything but a method or a property: their arguments are constant, and `#[\Override]` is not for it. */
  private attributes(attrs: Attr[] | undefined, what?: string): void {
    attrs?.forEach((attr) => attr.args.forEach((arg) => arg.value && this.constant(arg.value, false)));
    const override = what === undefined ? undefined : attrs?.find((attr) => this.marked([attr]));
    // `#[\DelayedTargetValidation]` puts the question off until the attribute is asked for.
    if (override && !attrs?.some((attr) => /(?:^|\\)delayedtargetvalidation$/i.test(attr.name.name))) {
      this.error(`#[\\Override] is for a method or a property, not for ${what}`, override);
    }
  }

  /** The `{ get; set; }` block of a property, and what being abstract or an interface's asks of a property. */
  private hooks(cls: ClassDecl, property: Property | Param, abstractClass: boolean): void {
    const has = (modifier: string): boolean => property.modifiers.includes(modifier);
    const abstract = has('abstract') || cls.classKind === 'interface';
    const hooks = property.hooks;
    const items = property.kind === 'Property' ? property.items : [];
    const variable = property.kind === 'Property' ? property.items[0]?.name.name ?? '' : property.name.name;
    if (!hooks) {
      if (abstract && property.kind === 'Property') {
        this.error(cls.classKind === 'interface' ? 'A property of an interface has hooks' : 'Only a property with hooks can be abstract', property);
      }
      return;
    }
    if (hooks.length === 0) {
      this.error('A list of hooks cannot be empty', property);
    } else if (items.length > 1) {
      this.error('Hooks belong to one property, and this declares several', items[1]);
    } else if (has('static')) {
      this.error('A static property cannot have hooks', property);
    } else if (has('abstract') && !abstractClass) {
      this.error('The property is abstract, so its class must be declared abstract', property);
    } else if (has('abstract') && hooks.every((hook) => hook.body || hook.expr)) {
      this.error('An abstract property has at least one hook without a body', property);
    }
    const names = new Set<string>();
    for (const hook of hooks) {
      const name = lower(hook.name?.name ?? '');
      const at = hook.name ?? hook;
      const refused = hook.modifiers.find((modifier) => modifier !== 'final');
      const [value] = hook.params;
      if (name !== 'get' && name !== 'set') {
        this.error(`Unknown hook '${hook.name?.name}': a property has 'get' and 'set'`, at);
      } else if (names.has(name)) {
        this.error(`A second '${name}' hook`, at);
      } else if (refused) {
        this.error(`A hook cannot be ${refused}`, hook);
      } else if (hook.params.length > (name === 'get' ? 0 : 1)) {
        this.error(name === 'get' ? "The 'get' hook takes no parameters" : "The 'set' hook takes one parameter", hook.params[name === 'get' ? 0 : 1]);
      } else if (value && (value.byRef || value.variadic || value.default)) {
        this.error("The parameter of a 'set' hook is a plain one: not by reference, not variadic, with no default", value);
      } else if ((hook.body || hook.expr) && cls.classKind === 'interface') {
        this.error('A hook of an interface has no body', at);
      } else if (!hook.body && !hook.expr && !abstract) {
        this.error('A hook has a body unless its property is abstract', at);
      } else if (name === 'set' && value) {
        // What is assigned has the property's type, so the parameter must take all of that.
        const from = this.shape(property.type, cls);
        const to = this.shape(value.type, cls);
        const known: Classes = (name) => this.linkedClass(name);
        if (from && to && (from.size === 0 || to.size === 0 ? from.size !== to.size : outside(from, to, { from: known, to: known, native: this.natives }))) {
          this.error(`${value.name.name} must take every value of the property's type`, value.type ?? value);
        }
      }
      names.add(name);
      const type = property.type && typeText(property.type);
      this.fn(hook, 'member', cls, { property: variable, name }, name === 'set' ? 'void' : name === 'get' ? type : undefined);
    }
    // Whether the property keeps a value is settled once PHP knows what is above it.
    const own = cls.name ? this.linked.get(this.fullName(cls.name.name)) : undefined;
    const settled = cls.extends.length === 0 || own?.decl === cls;
    if (items[0]?.default && settled && this.virtual(hooks, variable) && inheritedFrom(own?.decl === cls ? own.parent : undefined, variable)?.virtual !== false) {
      this.error(`${variable} keeps no value of its own, so it cannot have a default: no hook reads or writes it`, items[0].default);
    }
    // Who may write a property apart from who may read it means nothing where it is only read or only written.
    // A `(set)` the same as who may read it says nothing more, and PHP drops it.
    const set = property.modifiers.find((modifier) => modifier.endsWith('(set)'));
    const read = Math.max(0, VISIBILITY.findIndex((visibility) => has(visibility)));
    if (set && VISIBILITY.indexOf(set.slice(0, -5)) > read && names.size === 1 && settled && this.virtual(hooks, variable) && inheritedFrom(own?.decl === cls ? own.parent : undefined, variable)?.virtual !== false) {
      this.error(`${variable} keeps no value of its own and has only a '${[...names][0]}' hook, so it cannot be ${set}`, property);
    }
  }

  // Names and types ----------------------------------------------------------

  /** Notes a name a namespace declares, which an import of another thing by that name refuses. */
  private declare(kind: 'class' | 'function' | 'const', name: string, at: Node): void {
    const key = kind === 'const' ? name : lower(name);
    const imported = this.scope.imports[kind].get(key);
    if (imported !== undefined && imported !== lower(this.scope.name ? `${this.scope.name}\\${name}` : name)) {
      this.error(`'${name}' is already in use: a use statement imports it`, at);
    }
    this.scope.seen[kind].add(key);
  }

  private use(node: Use): void {
    for (const item of node.items) {
      const kind = item.name.as;
      const full = item.name.name.replace(/^\\/, '');
      const alias = item.alias?.name ?? full.slice(full.lastIndexOf('\\') + 1);
      const key = kind === 'const' ? alias : lower(alias);
      const at = item.alias ?? item.name;
      if (kind === 'class' && (RESERVED_NAMES.has(key) || SPECIAL.has(key))) {
        this.error(`'${alias}' is a special class name and cannot be imported as one`, at);
      } else if (this.scope.imports[kind].has(key)
        || (this.scope.seen[kind].has(key) && lower(full) !== lower(this.scope.name ? `${this.scope.name}\\${alias}` : alias))) {
        this.error(`'${alias}' is already in use`, at);
      }
      this.scope.imports[kind].set(key, lower(full));
    }
  }

  /** `self`, `parent` and `static` where PHP knows there is no class, or no parent, for them to mean. */
  private special(word: string, at: Node): void {
    const { scope, cls } = this.frame;
    if (scope === 'free') {
      this.error(`'${word}' means nothing here: a function has no class`, at);
    } else if (scope === 'member' && word === 'parent' && cls && cls.classKind !== 'trait' && cls.extends.length === 0) {
      this.error("'parent' means nothing here: the class has no parent", at);
    }
  }

  /** What a type cannot be made of, and where each kind of type cannot stand. */
  private type(type: TypeNode, role: 'parameter' | 'return' | 'property' | 'constant'): void {
    const text = typeText(type);
    if (text === undefined) {
      return;
    }
    const nullable = text.startsWith('?');
    const parts = (nullable ? text.slice(1) : text).split('|');
    const alone = (word: string): boolean => parts.includes(word) && (parts.length > 1 || nullable);
    const standalone = ['void', 'never', 'mixed', 'null'].find((word) => (word === 'null' ? nullable && parts.includes(word) : alone(word)));
    const groups = parts.map((part) => part.replace(/[()]/g, '').split('&'));
    const members = groups.flat();
    const repeated = (list: string[]): string | undefined => list.find((part, n) => list.indexOf(part) !== n);
    const twice = repeated(parts) ?? groups.map(repeated).find((part) => part !== undefined);
    // `A|(A&B)` says A twice over, and `(A&B)|(B&A)` says one thing in two orders.
    const redundant = groups.find((group, n) => group.length > 1 && groups.some((other, m) => m !== n
      && (other.length === 1 ? !BUILTIN.has(other[0]) && group.includes(other[0]) : m < n && other.length === group.length && other.every((part) => group.includes(part)))));
    const qualified = members.map((member) => /^(\\|namespace\\)(\w+)$/.exec(member))
      .find((found) => found && (UNQUALIFIED.has(found[2]) || (found[1] === '\\' && (found[2] === 'array' || found[2] === 'callable' || found[2] === 'self'))));
    if (qualified) {
      this.error(`'${qualified[2]}' is written without a namespace before it`, type);
    } else if (standalone) {
      this.error(standalone === 'null' ? "'?null' says null twice" : `'${standalone}' stands alone as a type`, type);
    } else if (twice) {
      this.error(`'${twice}' is in this type twice`, type);
    } else if (redundant) {
      this.error(`'${redundant.join('&')}' adds nothing to this type`, type);
    } else if (parts.includes('bool') && (parts.includes('true') || parts.includes('false'))) {
      this.error("'bool' already holds true and false", type);
    } else if (parts.includes('true') && parts.includes('false')) {
      this.error("'true|false' is written 'bool'", type);
    } else if (parts.includes('iterable') && parts.includes('array')) {
      this.error("'iterable' already holds array", type);
    } else if (parts.includes('object') && parts.some((part) => !part.includes('&') && !BUILTIN.has(part))) {
      this.error("'object' already holds every class", type);
    } else if (groups.some((group) => group.length > 1 && group.some((member) => BUILTIN.has(member) && !SPECIAL.has(member)))) {
      this.error('Only classes and interfaces make an intersection type', type);
    } else if (role === 'parameter' && (text === 'void' || text === 'never')) {
      this.error(`A parameter cannot have the type ${text}`, type);
    } else if (role === 'constant' && parts.some((part) => part === 'void' || part === 'never' || part === 'callable')) {
      this.error(`A class constant cannot have the type ${type.text}`, type);
    }
    if (role === 'parameter' || role === 'return') {
      const word = members.find((member) => SPECIAL.has(member));
      if (word && !(word === 'static' && role === 'parameter')) {
        this.special(word, type);
      }
    }
  }

  // Constant expressions -----------------------------------------------------

  /**
   * The value of a constant, a property or a parameter's default: an expression
   * PHP can work out without running anything. `member` is a class constant, a
   * property or an enum case, where `new` is not allowed either. Of a parameter's
   * default PHP puts in the value of no constant while it compiles.
   */
  private constant(expr: Expr, member: boolean, param = false): void {
    // PHP works out the right of an `&&` or `||` that its left decides, but does not hold it to being constant.
    let lax = 0;
    const refuse = (node: Node, message = 'This is not a constant expression'): void => {
      if (lax === 0) {
        this.error(message, node);
      }
    };
    /**
     * What PHP folds a condition to as it compiles: true or false, undefined for a value this cannot tell, and
     * null where PHP leaves it for when the code runs. `nullTest` asks whether it is null, as `??` does.
     */
    const decide = (first: Expr, nullTest: boolean): boolean | undefined | null => {
      // PHP puts in the value of its own constants, and of a class constant declared above in the class it is
      // compiling or one it has linked, but not in a parameter's default.
      const named = (first.kind === 'Name' && first.as === 'const' && !first.name.startsWith('__') && !/^\\?(?:true|false|null)$/i.test(first.name))
        || (first.kind === 'Static' && first.member.kind === 'Ident' && lower(first.member.name) !== 'class');
      if ((named && param) || (first.kind === 'Name' && this.runtimeConstant(first)) || (first.kind === 'Static' && this.runtimeClassConstant(first))) {
        return null;
      }
      const folded = this.fold(first, param ? Fold.Default : Fold.All);
      if (nullTest) {
        return folded ? folded.type === 'null' : null;
      }
      const truth = this.truth(first);
      return truth !== undefined ? truth : folded ? truthy(folded) : null;
    };
    const check = (node: Node): void => {
      if (node.kind === 'Ternary' || (node.kind === 'Binary' && node.op === '??')) {
        const [first, ...rest] = node.kind === 'Ternary' ? [node.cond, node.then, node.else] : [node.left, node.right];
        const known = decide(first, node.kind !== 'Ternary');
        check(first);
        rest.forEach((branch, n) => {
          // A branch PHP drops as it compiles is never looked at; where the condition folds to a value this
          // cannot tell, either may be the one dropped, and nothing is said of them. A condition left for when
          // the code runs leaves both to be compiled.
          if (branch && known !== undefined && (known === null || known === (n === 0))) {
            check(branch);
          }
        });
        return;
      }
      if (node.kind === 'Binary' && SHORT_CIRCUITS.has(lower(node.op))) {
        const known = decide(node.left, false);
        check(node.left);
        // A left side that settles the result, or may, leaves the right worked out and not held to being constant.
        const settles = known === undefined || (known !== null && known === /^(?:\|\||or)$/i.test(node.op));
        lax += settles ? 1 : 0;
        check(node.right);
        lax -= settles ? 1 : 0;
        return;
      }
      switch (node.kind) {
        case 'Variable': case 'Assign': case 'Match':
          return refuse(node);
        case 'Function':
          // Only a static closure that imports nothing is constant, and what its body does is its own affair.
          return node.expr || node.uses || !node.modifiers.includes('static') ? refuse(node) : undefined;
        case 'Unary':
          if (!CONSTANT_UNARY.has(node.op)) {
            return refuse(node);
          }
          break;
        case 'Binary':
          if (node.op === 'instanceof' || node.op === '|>') {
            return refuse(node);
          }
          break;
        case 'Literal':
          if (this.src.charCodeAt(node.start) === 96 /* ` */) {
            return refuse(node);
          }
          break;
        case 'Index':
          if (!node.index) {
            return this.error("Expected an index: '[]' names a new item, which holds nothing to read", node);
          }
          break;
        case 'Array': {
          // An array of what PHP knows, with an array for a key, is refused as it is worked out.
          const keyed = node.items.find((item) => item.key && this.literal(item.key) === 'array');
          if (keyed?.key && node.items.every((item) => (!item.spread || this.literal(item.value) === 'array') && (!item.key || this.literal(item.key)) && this.literal(item.value))) {
            this.error('An array cannot be a key', keyed.key);
          }
          break;
        }
        case 'Name':
          if (node.as === 'const' && (lower(node.name) === 'exit' || lower(node.name) === 'die')) {
            return refuse(node);
          }
          return;
        case 'Call':
          // `strlen(...)` makes a closure of a function, and that much is constant.
          if (node.args.length !== 1 || node.args[0].value || (node.callee.kind !== 'Name' && node.callee.kind !== 'Static')) {
            return refuse(node);
          }
          return check(node.callee);
        case 'New':
          if (member) {
            return refuse(node, "'new' cannot be used in the value of a class constant, a property or an enum case");
          }
          if (node.class.kind !== 'Name' || node.class.paren || lower(node.class.name) === 'static') {
            return refuse(node, "In a constant expression 'new' takes the name of a class");
          }
          node.args.forEach((arg) => arg.value && check(arg.value));
          return;
        case 'Static':
          if (node.class.kind === 'Name' && !node.class.paren) {
            if (lower(node.class.name) === 'static') {
              return refuse(node, "'static::' is not known until the code runs, so it is not constant");
            }
            if (lower(node.class.name) === 'parent' && node.member.kind === 'Ident' && lower(node.member.name) === 'class'
              && this.within && this.within.classKind !== 'trait' && this.within.extends.length === 0) {
              return refuse(node.class, "'parent' means nothing here: the class has no parent");
            }
          } else if (node.class.kind !== 'Literal' || node.class.type !== 'string' || node.class.paren || (node.class.parts && node.class.parts.length > 0)) {
            return refuse(node, 'In a constant expression a class is given by name');
          }
          if (node.member.kind === 'Variable') {
            return refuse(node);
          }
          return node.member.kind === 'Ident' ? undefined : check(node.member);
      }
      eachChild(node, check);
    };
    check(expr);
  }

  /** The type of a value PHP works out while it compiles, with a bool that is known as `true` or `false`. */
  private literal(expr: Expr, how = Fold.All): string | undefined {
    const folded = this.fold(expr, how);
    return folded?.type === 'bool' && folded.value !== undefined ? String(folded.value) : folded?.type;
  }

  /** The value PHP works out for an expression while it compiles, or undefined where it leaves the work for when the code runs. */
  private fold(expr: Expr, how: Fold): Folded | undefined {
    const cache = this.foldCache[how];
    if (cache.has(expr)) {
      return cache.get(expr);
    }
    const result = this.computeFold(expr, how);
    cache.set(expr, result);
    return result;
  }

  private computeFold(expr: Expr, how: Fold): Folded | undefined {
    if (how === Fold.Operand && (expr.kind === 'Ternary' || expr.kind === 'Index' || expr.kind === 'Cast' || (expr.kind === 'Binary' && expr.op === '??'))) {
      return undefined;
    }
    switch (expr.kind) {
      case 'Literal':
        return expr.parts && expr.parts.length > 0 ? undefined : foldLiteral(expr.type, this.text(expr));
      case 'Unary': {
        const operand = expr.operand && this.fold(expr.operand, how);
        return operand && foldUnary(expr.op, operand);
      }
      case 'Binary': {
        const left = this.fold(expr.left, how);
        if (expr.op === '??') {
          return left?.type === 'null' ? this.fold(expr.right, how) : left;
        }
        const right = left && this.fold(expr.right, how);
        return left && right && foldBinary(expr.op, left, right);
      }
      case 'Ternary': {
        const cond = this.fold(expr.cond, how);
        const truth = cond && truthy(cond);
        return truth === undefined ? undefined : !truth ? this.fold(expr.else, how) : expr.then ? this.fold(expr.then, how) : cond;
      }
      case 'Cast': {
        const type = ({ int: 'int', integer: 'int', float: 'float', double: 'float', string: 'string', binary: 'string', bool: 'bool', boolean: 'bool', array: 'array' } as const)[expr.type];
        return type && this.fold(expr.expr, how) ? { type } : undefined;
      }
      case 'Index': {
        const object = this.fold(expr.object, how);
        const index = expr.index && this.fold(expr.index, how);
        if (!object || !index || index.value === undefined) {
          return undefined;
        }
        if (object.type === 'string') {
          return typeof object.value === 'string' && typeof index.value === 'bigint' && index.value >= 0n && index.value < object.value.length ? { type: 'string' } : undefined;
        }
        // An item that is not there is a warning when the code runs, and no value before that.
        return index.type === 'int' || index.type === 'string' ? object.items?.get(String(index.value)) : undefined;
      }
      case 'Name':
        return this.named(expr, how);
      case 'Static': {
        if (expr.class.kind === 'Literal' && expr.class.type === 'string' && !expr.class.paren && expr.member.kind === 'Ident' && lower(expr.member.name) === 'class') {
          // `'A'::class` is the string.
          return how === Fold.Operand ? undefined : this.fold(expr.class, how);
        }
        if (expr.class.kind !== 'Name' || expr.class.paren || expr.member.kind !== 'Ident') {
          return undefined;
        }
        const of = lower(expr.class.name);
        // What `self` means is settled while compiling only in the body of a class, and not in a closure, which may be bound to another.
        const settled = this.within && this.within.classKind !== 'trait' && !this.frames.some((frame) => frame.scope === 'closure') ? this.within : undefined;
        if (lower(expr.member.name) === 'class') {
          return of === 'static' || (SPECIAL.has(of) && (!settled || (of === 'parent' && settled.extends.length === 0))) ? undefined : { type: 'string' };
        }
        const cls = how === Fold.Default || of === 'static' || of === 'parent' ? undefined : of === 'self' ? settled : this.classNamed(expr.class.name);
        return cls && this.constants.get(cls)?.get(expr.member.name);
      }
      case 'Array': {
        const items = new Map<string, Folded>();
        let keyed = true;
        let next = 0n;
        for (const item of expr.items) {
          const value = item.spread ? undefined : this.fold(item.value, how);
          const key = item.key && this.fold(item.key, how);
          if (!value || (item.key && !key)) {
            return undefined;
          }
          // A key that is a whole number, or a string that spells one, counts on from itself.
          const whole = !key ? next : key.type === 'int' ? key.value as bigint | undefined
            : typeof key.value === 'string' && /^(?:0|-?[1-9]\d{0,17})$/.test(key.value) ? BigInt(key.value) : undefined;
          if (whole !== undefined) {
            next = whole >= next ? whole + 1n : next;
            items.set(String(whole), value);
          } else if (key?.type === 'string' && typeof key.value === 'string') {
            items.set(key.value, value);
          } else {
            keyed = false;
          }
        }
        return { type: 'array', value: expr.items.length, items: keyed ? items : undefined };
      }
      default:
        return undefined;
    }
  }

  /** The line an offset is on, counted from one. The lines are found once, and only if a `__LINE__` asks. */
  private line(offset: number): number {
    if (!this.lineStarts) {
      this.lineStarts = [0];
      for (let at = this.src.indexOf('\n'); at >= 0; at = this.src.indexOf('\n', at + 1)) {
        this.lineStarts.push(at + 1);
      }
    }
    let [low, high] = [0, this.lineStarts.length - 1];
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      [low, high] = this.lineStarts[middle] <= offset ? [middle, high] : [low, middle - 1];
    }
    return low + 1;
  }

  /** The value of a constant PHP puts in place of its name while it compiles: a magic one, or a built-in one named from the global namespace. */
  private named(expr: Name, how: Fold): Folded | undefined {
    if (expr.as !== 'const') {
      return undefined;
    }
    const word = lower(expr.name);
    if (/^\\?(?:true|false|null)$/.test(word)) {
      return word.endsWith('null') ? { type: 'null' } : { type: 'bool', value: word.endsWith('true') };
    }
    if (word.startsWith('__')) {
      // In a trait these name the class that uses it, which is not known yet.
      const late = this.within?.classKind === 'trait' && ['__class__', '__function__', '__method__'].includes(word);
      return word === '__line__' ? { type: 'int', value: BigInt(this.line(expr.start)) } : late || !MAGIC_CONSTANTS.has(word) ? undefined : { type: 'string' };
    }
    const name = expr.name.startsWith('\\') ? expr.name.slice(1) : this.scope.name === '' && !this.scope.imports.const.has(expr.name) ? expr.name : undefined;
    if (how === Fold.Default || name === undefined || name.includes('\\') || !this.builtin) {
      return undefined;
    }
    if (name === 'NAN' || name === 'INF') {
      return { type: 'float', value: name === 'NAN' ? NaN : Infinity };
    }
    if (!this.builtins.has(name)) {
      const text = this.builtin(name);
      this.builtins.set(name, text === undefined ? undefined : foldText(text));
    }
    return this.builtins.get(name);
  }

  /**
   * Whether a global constant is surely not one PHP knows as it compiles: PHP puts in the value of its own
   * constants only, and a constant the code declares is known when the code runs. Without the stubs, nothing is sure.
   */
  private unknownConstant(name: string): boolean {
    return this.builtin !== undefined && !name.includes('\\') && this.builtin(name) === undefined && !/^(?:true|false|null)$/i.test(name);
  }

  /**
   * Whether a constant is surely one PHP looks up when the code runs rather than puts in as it compiles: a global
   * constant that is not PHP's own, and a plain name in a namespace, which may be the namespace's own constant or
   * PHP's. One a `use const` names is not followed here.
   */
  private runtimeConstant(node: Name): boolean {
    if (node.as !== 'const' || /^\\?(?:true|false|null)$/i.test(node.name) || this.scope.imports.const.has(node.name)) {
      return false;
    }
    if (!node.name.startsWith('\\') && this.scope.name !== '') {
      return !node.name.startsWith('__') || lower(node.name) === '__compiler_halt_offset__';
    }
    const name = node.name.replace(/^\\/, '');
    return lower(name) === '__compiler_halt_offset__' || (!name.startsWith('__') && this.builtin !== undefined && this.builtin(name) === undefined);
  }

  /**
   * Whether a class constant in the body of the class being compiled is surely one PHP looks up when the code
   * runs. Of its own class PHP puts in the value only of a constant declared above whose value it knows; what the
   * class inherits, `parent::` and a trait's `self::` wait for the code to run. Of any other class nothing is said.
   */
  private runtimeClassConstant(node: Static): boolean {
    if (node.class.kind !== 'Name' || node.class.paren || node.member.kind !== 'Ident' || lower(node.member.name) === 'class' || !this.within) {
      return false;
    }
    const of = lower(node.class.name);
    if (of === 'parent' || (of === 'self' && this.within.classKind === 'trait')) {
      return true;
    }
    if ((of === 'self' ? this.within : this.classNamed(node.class.name)) !== this.within) {
      return false;
    }
    const name = node.member.name;
    let items = this.classConstItems.get(this.within);
    if (!items) {
      items = new Map();
      for (const member of this.within.members) {
        if (member.kind === 'Const') {
          for (const item of member.items) {
            if (!items.has(item.name.name)) {
              items.set(item.name.name, { declStart: member.start, value: item.value });
            }
          }
        }
      }
      this.classConstItems.set(this.within, items);
    }
    const found = items.get(name);
    const above = found && found.declStart < node.start ? found : undefined;
    return !above || (above.value.kind === 'Name' && this.runtimeConstant(above.value));
  }

  /** The class a name stands for, where it is the one being compiled or one PHP has already linked in this file. */
  private classNamed(name: string): ClassDecl | undefined {
    const full = this.classFqn(name);
    const own = this.within?.name && this.fullName(this.within.name.name) === full && this.within.classKind !== 'trait' ? this.within : undefined;
    return own ?? this.linked.get(full)?.decl;
  }

  /** The full name of a class declared here under a short one, in lower case. */
  private fullName(short: string): string {
    return lower(this.scope.name ? `${this.scope.name}\\${short}` : short);
  }

  /** The full name a class name stands for, in lower case and with no backslash before it. */
  private classFqn(name: string): string {
    const text = lower(name);
    if (text.startsWith('\\')) {
      return text.slice(1);
    }
    if (text.startsWith('namespace\\')) {
      return this.fullName(text.slice(10));
    }
    const cut = text.indexOf('\\');
    const imported = this.scope.imports.class.get(cut < 0 ? text : text.slice(0, cut));
    return imported === undefined ? this.fullName(text) : imported.replace(/^\\/, '') + (cut < 0 ? '' : text.slice(cut));
  }

  /** Where the first `?->` ends in the chain of places an expression names, if it has one. */
  private nullsafe(node: Node): number | undefined {
    for (let at: Node | undefined = node; at;) {
      switch (at.kind) {
        case 'Member':
          if (this.src.startsWith('?->', at.opEnd - 3)) {
            return at.opEnd;
          }
          at = at.object;
          break;
        case 'Index':
          at = at.object;
          break;
        case 'Static':
          at = at.class;
          break;
        case 'Call':
          at = at.callee.kind === 'Member' || at.callee.kind === 'Static' ? at.callee : undefined;
          break;
        default:
          at = undefined;
      }
    }
    return undefined;
  }

  /** Whether an expression holds nothing but literals, constants and operators, which PHP may work out as it compiles. */
  private fixed(expr: Expr): boolean {
    const cached = this.fixedCache.get(expr);
    if (cached !== undefined) {
      return cached;
    }
    const result = this.computeFixed(expr);
    this.fixedCache.set(expr, result);
    return result;
  }

  private computeFixed(expr: Expr): boolean {
    switch (expr.kind) {
      case 'Literal':
        // A command in backticks is run, not known.
        return (!expr.parts || expr.parts.length === 0) && this.text(expr)[0] !== '`';
      case 'Name':
        // A magic constant; any other constant is looked up when the code runs.
        // In a trait `__CLASS__` is the class that uses it, which PHP puts in when it copies the method there.
        return expr.as === 'const' && (/^\\(?:true|false|null)$/i.test(expr.name)
          || (expr.name.startsWith('__') && !(lower(expr.name) === '__class__' && (this.classFrame() || undefined)?.classKind === 'trait')));
      case 'Unary':
        // `print` and `clone` are carried out when the code runs, whatever they are given.
        return expr.operand !== undefined && PASSING_UNARY.has(expr.op) && this.fixed(expr.operand);
      case 'Binary':
        return this.fixed(expr.left) && this.fixed(expr.right);
      case 'Array':
        return expr.items.every((item) => !item.spread && (!item.key || this.fixed(item.key)) && this.fixed(item.value));
      default:
        return false;
    }
  }

  /**
   * Whether a magic constant is an empty string where it stands, which PHP knows as it compiles. A closure may be
   * bound to a class it was not written in, and a trait is copied into the class that uses it, so neither says.
   */
  private magicTruth(word: string): boolean | undefined {
    const { scope, fn, hook } = this.frame;
    const cls = this.classFrame();
    switch (word) {
      case '__line__': case '__file__': case '__dir__':
        return true;
      case '__namespace__':
        return this.scope.name !== '';
      case '__function__': case '__method__':
        return fn ? true : scope === 'file' && !this.within ? false : undefined;
      case '__property__':
        return hook ? true : scope === 'closure' || cls === undefined ? undefined : false;
      case '__class__':
        return cls ? (cls.classKind === 'trait' ? undefined : true) : cls;
      case '__trait__':
        return cls ? cls.classKind === 'trait' : cls;
      default:
        return undefined;
    }
  }

  /**
   * The class whose method the code is in, a closure counting as part of what it was written in: false where
   * there is none, and undefined in the body of a class outside its methods, which is not followed.
   */
  private classFrame(): ClassDecl | false | undefined {
    for (let n = this.frames.length - 1; n >= 0; n--) {
      const { scope, cls } = this.frames[n];
      if (scope !== 'closure') {
        return scope === 'member' ? cls : scope === 'free' || !this.within ? false : undefined;
      }
    }
    return undefined;
  }

  /** Whether a plain literal counts as true, or undefined for anything else. */
  private truth(expr: Expr): boolean | undefined {
    if (this.truthCache.has(expr)) {
      return this.truthCache.get(expr);
    }
    const result = this.computeTruth(expr);
    this.truthCache.set(expr, result);
    return result;
  }

  private computeTruth(expr: Expr): boolean | undefined {
    if (expr.kind === 'Binary' && SHORT_CIRCUITS.has(lower(expr.op))) {
      const left = this.truth(expr.left);
      const and = /^(?:&&|and)$/i.test(expr.op);
      return left === undefined ? undefined : left !== and ? left : this.truth(expr.right);
    }
    if (expr.kind === 'Array' && this.fixed(expr)) {
      return expr.items.length > 0;
    }
    if (expr.kind === 'Unary' && expr.operand && (expr.op === '!' || expr.op === '-' || expr.op === '+' || expr.op === '@')) {
      const operand = this.truth(expr.operand);
      return operand === undefined || expr.op !== '!' ? operand : !operand;
    }
    if (expr.kind === 'Name') {
      return this.magicTruth(lower(expr.name));
    }
    if (expr.kind === 'Unary' && expr.op === '~' && expr.operand) {
      // Of a string `~` turns over every byte, and only "0" or "" counts as false: "0" is what a lone byte 0xCF
      // turns into. A known string's value holds a byte a character.
      const operand = this.fold(expr.operand, Fold.Operand);
      if (operand?.type === 'string' && typeof operand.value === 'string') {
        const { value } = operand;
        return value.length > 1 || (value.length === 1 && value.charCodeAt(0) !== 0xcf);
      }
      const folded = this.fold(expr, Fold.Operand);
      return folded && truthy(folded);
    }
    if (expr.kind !== 'Literal' || (expr.parts && expr.parts.length > 0)) {
      return undefined;
    }
    const text = this.text(expr);
    switch (expr.type) {
      case 'bool':
        return lower(text).endsWith('true');
      case 'null':
        return false;
      case 'int': case 'float': {
        // An octal number written with a bare leading zero is zero only when every digit is.
        const value = /^0[\d_]+$/.test(text) ? Number(text.replace(/[_0]/g, '') || 0) : Number(text.replace(/_/g, ''));
        return Number.isNaN(value) ? undefined : value !== 0;
      }
      case 'string':
        return /^(['"])[^'"\\$]*\1$/.test(text) ? text.length > 2 && text.slice(1, -1) !== '0' : undefined;
      default:
        return undefined;
    }
  }

  /** Reports a constant value its declared type does not take. A parameter's default may always be null. */
  private fits(type: TypeNode | undefined, value: Expr, parameter: boolean, what: string, promoted = false): void {
    const text = type && typeText(type);
    const given = this.literal(value, parameter ? Fold.Default : Fold.All);
    if (text === undefined || given === undefined || (given === 'null' && parameter && !promoted)) {
      return;
    }
    const parts = alternatives(text);
    if (!parts.includes('mixed') && !ACCEPTS[given].some((part) => parts.includes(part))) {
      this.error(`${type!.text} does not take ${given}, ${what}`, value);
    }
  }

  // Statements and expressions -----------------------------------------------

  /**
   * Whether a call is one PHP compiles into an instruction of its own rather than a call, and so gives a value made
   * on the spot: `strlen($a)`, `is_int($a)`, `count($a)` and their kind, each only with the arguments PHP looks for.
   */
  private builtinCall(expr: Expr): boolean {
    // To PHP 8.5 `clone $a` is the function `clone` given one object, which it works out on the spot.
    // `f(...)` makes a closure on the spot, whatever `f` is.
    if ((expr.kind === 'Unary' && expr.op === 'clone') || (expr.kind === 'Call' && expr.args.length === 1 && !expr.args[0].value)) {
      return true;
    }
    if (expr.kind !== 'Call' || expr.callee.kind !== 'Name' || expr.callee.paren || expr.args.some((arg) => !arg.value || arg.spread || arg.name)) {
      return false;
    }
    const written = lower(expr.callee.name);
    let name: string | undefined;
    if (written.startsWith('\\')) {
      name = written.slice(1);
    } else if (!written.includes('\\')) {
      // Inside a namespace a plain name may be a function of the namespace, unless a use statement says otherwise.
      const imported = this.scope.imports.function.get(written);
      name = imported !== undefined ? imported.replace(/^\\/, '') : this.scope.name ? undefined : written;
    }
    const args = expr.args.map((arg) => arg.value!);
    const literal = (arg: Expr | undefined): string | undefined => (arg?.kind === 'Literal' && !arg.parts?.length ? this.text(arg) : undefined);
    const text = (arg: Expr | undefined): string | undefined => {
      const written = literal(arg);
      return written && /^(['"])[^\\$]*\1$/.test(written) ? written.slice(1, -1) : undefined;
    };
    switch (name) {
      case 'strlen': case 'is_null': case 'is_bool': case 'is_long': case 'is_int': case 'is_integer': case 'is_float': case 'is_double':
      case 'is_string': case 'is_array': case 'is_object': case 'is_resource': case 'is_scalar': case 'boolval': case 'intval': case 'floatval':
      case 'doubleval': case 'strval': case 'count': case 'sizeof': case 'gettype':
        return args.length === 1;
      case 'get_class':
        return args.length <= 1;
      case 'clone':
        return args.length === 1;
      case 'get_called_class':
        return args.length === 0;
      case 'func_get_args': case 'func_num_args':
        return args.length === 0 && this.frame.scope !== 'file';
      case 'array_key_exists':
        return args.length === 2;
      case 'defined': {
        // A constant PHP knows as it compiles makes `defined` a constant itself.
        const constant = text(args[0]);
        return args.length === 1 && constant !== undefined && !constant.includes(':') && this.unknownConstant(constant);
      }
      case 'array_slice': {
        // `array_slice(func_get_args(), 1)` in a function is one instruction too.
        const inner = args[0];
        return args.length === 2 && inner.kind === 'Call' && inner.callee.kind === 'Name' && /(?:^|\\)func_get_args$/i.test(inner.callee.name)
          && this.builtinCall(inner) && args[1].kind === 'Literal' && args[1].type === 'int' && (literal(args[1])?.length ?? 99) < 16;
      }
      case 'sprintf': {
        const format = text(args[0]);
        if (format === undefined) {
          return false;
        }
        const specs = format.match(/%./gs) ?? [];
        return !/%$/.test(format.replace(/%%/g, '')) && specs.every((spec) => /^%[sd%]$/.test(spec))
          && specs.filter((spec) => spec !== '%%').length === args.length - 1;
      }
      case 'in_array': {
        const strict = args.length === 3 ? /^(true|false)$/i.exec(literal(args[2]) ?? '')?.[1].toLowerCase() : args.length === 2 ? 'false' : undefined;
        const list = args[1];
        if (strict === undefined || list.kind !== 'Array' || list.items.some((item) => item.spread || item.byRef || (item.key && item.key.kind !== 'Literal'))) {
          return false;
        }
        // PHP turns the list into a table it can look up: in a strict search if every value is an integer or a string,
        // in a loose one if every value is a string that is no number.
        return list.items.every((item) => {
          const string = text(item.value);
          const integer = item.value.kind === 'Literal' && item.value.type === 'int' && (literal(item.value)?.length ?? 99) < 16;
          return strict === 'true' ? integer || string !== undefined : string !== undefined && !NUMERIC.test(string);
        });
      }
      default:
        return false;
    }
  }

  private builtinWritten(call: Expr): void {
    this.error("PHP works this call out on the spot, so what it gives holds nothing to write to or refer to", call);
  }

  /**
   * Reports a place passed or looped over by reference that is a call `builtinCall` says PHP works out on the spot,
   * or an item or a member of one. Such a call passed by reference as it is, `sort(count($a))`, PHP lets by.
   */
  private referred(expr: Expr): void {
    let at = expr;
    while ((at.kind === 'Index' || at.kind === 'Member') && !at.paren) {
      at = at.object;
    }
    if (this.builtinCall(at)) {
      this.builtinWritten(at);
    }
  }

  /** Whether the items and members an expression is found in start at a variable, a static property or a call. */
  private placed(expr: Expr): boolean {
    // A chain with `?->` in it may stop short, and is read.
    if (this.nullsafe(expr) !== undefined) {
      return false;
    }
    let at = expr;
    while (at.kind === 'Index' || at.kind === 'Member') {
      at = at.object;
    }
    return at.kind === 'Variable' || (at.kind === 'Static' && at.member.kind === 'Variable' && !at.braced)
      || (at.kind === 'Call' && !(at.callee.kind === 'Name' && /^(?:isset|empty|eval|exit|die)$/i.test(at.callee.name)));
  }

  /** Reports an expression in parentheses, naming the class of `new` or `instanceof`, that PHP works out to anything but a string. */
  private className(expr: Expr): void {
    // `@` gives back what it is given, and `print` gives 1, which PHP knows as it compiles.
    let at = expr;
    while (at.kind === 'Unary' && at.op === '@' && at.operand) {
      at = at.operand;
    }
    // A `match` with no arms only throws, and PHP gives it a constant for a value.
    const folded = at.kind === 'Unary' && at.op === 'print' ? 'int' : at.kind === 'Match' && at.arms.length === 0 ? 'null' : this.literal(at, Fold.Operand);
    if (folded !== undefined && folded !== 'string') {
      this.error('This is not the name of a class', expr);
    }
  }

  /**
   * Reports an item or a member written to, unset or referred to, of a value made on the spot: only a variable, a
   * static property, or what a call returns holds anything to write into. `exit` is a call however it is written.
   */
  private held(object: Expr, mode: Mode): void {
    if (mode === Mode.Read || mode === Mode.Pass) {
      return;
    }
    if (this.builtinCall(object)) {
      return this.builtinWritten(object);
    }
    const construct =(name: Node): boolean => name.kind === 'Name' && /^(?:isset|empty|eval)$/i.test(name.name);
    const holds = object.kind === 'Variable' || object.kind === 'Index' || object.kind === 'Member' || object.kind === 'Missing'
      || (object.kind === 'Call' && !construct(object.callee))
      || (object.kind === 'Static' && object.member.kind === 'Variable' && !object.braced)
      || (object.kind === 'Name' && /^(?:exit|die)$/i.test(object.name));
    if (!holds) {
      this.error('This value is made on the spot, and holds nothing to write to or refer to', object);
    }
  }

  /**
   * Walks a node. `mode` is how the place it names is used, and `direct` is
   * false for what a place is found in: the `$a` of `$a[0] = 1` is written to
   * without being assigned.
   */
  private visit(node: Node, mode: Mode = Mode.Read, direct = true): void {
    const frame = this.frame;
    if (direct && mode !== Mode.Read && mode !== Mode.Pass) {
      const at = this.nullsafe(node);
      if (at !== undefined) {
        this.error(mode === Mode.Ref ? "'?->' may yield null, which nothing can refer to" : "'?->' reads, and cannot stand where a value is written or unset", { start: at - 3, end: at });
      }
    }
    switch (node.kind) {
      case 'Namespace':
        // Those at the top of the file never come here.
        return this.error('A namespace is declared at the top of a file, not inside a block', this.keyword(node, 9));
      case 'Use':
        return this.use(node);
      case 'Class':
        return this.inClass(node);
      case 'Function':
        if (node.name) {
          this.declare('function', node.name.name, node.name);
        }
        return this.fn(node, node.name ? 'free' : 'closure');
      case 'Const':
        this.attributes(node.attrs, 'a constant');
        for (const item of node.items) {
          this.declare('const', item.name.name, item.name);
          this.constant(item.value, false);
        }
        return;
      case 'Type': case 'Attr': case 'Ident': case 'Missing':
        return;
      case 'Name':
        if (node.as === 'class' && SPECIAL.has(lower(node.name))) {
          this.special(lower(node.name), node);
        }
        return;
      case 'Loop':
        [...node.init, ...node.cond, ...node.step].forEach((expr) => this.visit(expr));
        return this.loop(node, [node.body]);
      case 'Foreach':
        if (node.byRef) {
          this.referred(node.subject);
        }
        // PHP loops by reference over a place only where what the place is found in starts at a variable or a call;
        // anything else, `"a"[0]` or `A::{$b}[]`, it reads.
        this.visit(node.subject, node.byRef && this.placed(node.subject) ? Mode.Pass : Mode.Read);
        if (node.key) {
          this.notThis(node.key);
          this.visit(node.key, Mode.Write);
        }
        this.notThis(node.value);
        this.visit(node.value, Mode.Write);
        return this.loop(node, [node.body]);
      case 'Switch':
        this.visit(node.subject);
        return this.loop(node, node.cases);
      case 'Try':
        node.body.forEach((stmt) => this.visit(stmt));
        node.catches.forEach((handler) => {
          this.notThis(handler.variable);
          handler.body.forEach((stmt) => this.visit(stmt));
        });
        frame.finals.push(frame.loops.length);
        frame.finally.push(node);
        node.finally?.forEach((stmt) => this.visit(stmt));
        frame.finally.pop();
        frame.finals.pop();
        return;
      case 'Simple':
        return this.simple(node);
      case 'Variable':
        if (node.dollarBrace) {
          // PHP says so as it compiles the string, and so not of a string it never compiles.
          this.deprecations.push({ start: node.start, end: node.end, message: node.expr
            ? 'Using ${expr} (variable variables) in strings is deprecated, use {${expr}} instead'
            : 'Using ${var} in strings is deprecated, use {$var} instead' });
        }
        if (node.name === '$GLOBALS' && direct && (mode === Mode.Write || mode === Mode.Unset)) {
          this.error('$GLOBALS itself cannot be written to or referenced, only an item of it', node);
        }
        if (node.expr) {
          this.visit(node.expr);
        }
        return;
      case 'Index':
        if (!node.index && (mode === Mode.Read || mode === Mode.Unset)) {
          this.error(mode === Mode.Read ? "Expected an index: '[]' names a new item, which holds nothing to read" : "Expected an index: '[]' names a new item, and there is none to unset",
            { start: node.end - 1, end: node.end });
        } else if (!node.index && mode === Mode.Write && node.object.kind === 'Variable' && node.object.name === '$GLOBALS') {
          this.error('$GLOBALS takes no new item without a name', node);
        }
        this.held(node.object, mode);
        this.visit(node.object, mode, false);
        if (node.index) {
          this.visit(node.index);
        }
        return;
      case 'Member':
        this.held(node.object, mode);
        this.visit(node.object, mode, false);
        return node.name.kind === 'Ident' ? undefined : this.visit(node.name);
      case 'Static': {
        // `parent::$name::get()` in a hook reaches the hook of the parent's property, whatever the class extends.
        const reaches = frame.hook && node.class.kind === 'Static' && node.class.class.kind === 'Name' && lower(node.class.class.name) === 'parent';
        if (node.class.paren || node.class.kind === 'Array') {
          this.className(node.class);
        }
        if (!reaches) {
          this.visit(node.class);
        }
        return node.member.kind === 'Ident' || (node.member.kind === 'Variable' && !node.braced) ? undefined : this.visit(node.member);
      }
      case 'Binary':
        if (lower(node.op) === 'instanceof' && node.right.paren) {
          this.className(node.right);
        }
        if (node.op === '|>' && node.right.kind === 'Function' && node.right.expr && !node.right.paren) {
          // Its body would take in whatever follows: `$a |> fn($x) => $x |> f(...)`.
          this.error("An arrow function to the right of '|>' must be written in parentheses", node.right);
        }
        this.visit(node.left);
        // PHP does not compile the right of `false && ...` or `true || ...`, so nothing there is refused. It puts in
        // the value of its own constants as it compiles, so `PHP_EOL || ...` drops the right as well. Where the left
        // is a constant whose value is not worked out here, nothing is said of the right.
        if (SHORT_CIRCUITS.has(lower(node.op)) && this.compiledConstant(node.left)) {
          const folded = this.fixed(node.left) ? undefined : this.fold(node.left, Fold.All);
          const truth = this.fixed(node.left) ? this.truth(node.left) : folded && truthy(folded);
          if (truth !== /^(?:&&|and)$/i.test(node.op)) {
            return;
          }
        }
        this.visit(node.right);
        return;
      case 'Ternary':
        this.nestedTernary(node);
        break;
      case 'Match': {
        const second = node.arms.filter((arm) => arm.conds.length === 0)[1];
        if (second) {
          this.error("A match has one 'default' arm", second);
        }
        this.visit(node.subject);
        for (const arm of node.arms) {
          arm.conds.forEach((cond) => this.visit(cond));
          this.visit(arm.body);
        }
        return;
      }
      case 'Call':
        return this.call(node);
      case 'New':
        if (node.class.kind === 'Class') {
          this.visit(node.class);
        } else {
          if (node.class.paren) {
            this.className(node.class);
          }
          this.visit(node.class);
        }
        return this.args(node, undefined);
      case 'Assign':
        if (node.target.kind === 'Name') {
          // The directive of a `declare`, which assigns to nothing.
          return this.visit(node.value);
        }
        if (node.op === '=' || node.op === '??=') {
          this.notThis(node.target, undefined, node.op === '=');
        }
        // `??=` reads the place before it writes to it.
        if (node.op === '??=' && this.nullsafe(node.target) !== undefined) {
          this.error("'?->' reads, and cannot stand where a value is written or unset", node.target);
        }
        if (node.op === '??=' && node.target.kind === 'Variable' && node.target.name === '$GLOBALS') {
          this.error('$GLOBALS itself cannot be written to or referenced, only an item of it', node.target);
        }
        if (node.op === '??=') {
          for (let at: Expr = node.target; at.kind === 'Index' || at.kind === 'Member'; at = at.object) {
            this.held(at.object, Mode.Write);
          }
        }
        this.visit(node.target, node.op === '??=' ? Mode.Read : Mode.Write, node.op !== '??=');
        // Into an item, a member or a variable variable PHP first makes a reference of the call's result; only a
        // variable named as it is written takes the result itself.
        const named = node.target.kind === 'Variable' && (!node.target.expr || (node.target.expr.kind === 'Literal' && !node.target.expr.parts?.length));
        if (node.byRef && named && this.builtinCall(node.value)) {
          this.builtinWritten(node.value);
        }
        if (node.op === '=' && node.target.kind === 'Array' && this.refers(node.target)) {
          // A list that takes references takes them from a variable, or from what a call returns.
          const { value } = node;
          const construct = value.kind === 'Call' && value.callee.kind === 'Name' && /^(?:isset|empty|eval|exit|die)$/i.test(value.callee.name);
          // To PHP 8.5 `clone $a` is a call of the function `clone`.
          const referable = value.kind === 'Variable' || value.kind === 'Index' || value.kind === 'Member' || (value.kind === 'Call' && !construct)
            || (value.kind === 'Unary' && value.op === 'clone')
            || (value.kind === 'Static' && value.member.kind === 'Variable' && !value.braced);
          if (!referable && !construct) {
            this.error('A list that takes references must be given a variable to take them from', value);
          }
          return this.visit(value, Mode.Ref);
        }
        return this.visit(node.value, node.byRef ? Mode.Write : Mode.Read);
      case 'Unary':
        if (node.op === 'yield' || node.op === 'yield from') {
          frame.generator = true;
          if (frame.scope === 'file') {
            // PHP says so as it compiles, and so not of what it does not compile: the right of `false && yield`.
            this.error("'yield' belongs in a function, which it makes a generator", this.keyword(node, 5));
          }
          if (node.op === 'yield from' && frame.fn?.byRef) {
            this.error("'yield from' cannot be used in a generator that returns by reference", this.keyword(node, 5));
          }
          if (node.key) {
            this.visit(node.key);
          }
          return node.operand ? this.visit(node.operand, frame.fn?.byRef && node.operand.kind !== 'Call' ? Mode.Ref : Mode.Read) : undefined;
        }
        return node.operand ? this.visit(node.operand, node.op === '++' || node.op === '--' ? Mode.Write : Mode.Read) : undefined;
      case 'Array':
        return this.array(node, mode === Mode.Write);
      case 'StaticVars':
        for (const item of node.items) {
          this.notThis(item.name, 'be a static variable');
          if (item.name.kind === 'Variable' && !item.name.expr) {
            if (frame.statics.has(item.name.name)) {
              this.error(`${item.name.name} is already a static variable here`, item.name);
            }
            frame.statics.add(item.name.name);
          }
          this.visit(item.name);
          // PHP works out what it can of a static variable's first value before compiling it, as it does an array's items.
          if (item.default) {
            this.folded(item.default);
          }
        }
        return;
    }
    eachChild(node, (child) => this.visit(child));
  }

  /** `$this` where a variable is given a value. PHP sets it, and nothing else may. */
  private notThis(node: Node | undefined, how = 'be assigned to', spelled = true): void {
    // `${'this'}` is `$this` once PHP has worked the name out.
    if (node?.kind === 'Variable' && (node.name === '$this' || (spelled && node.expr && !node.paren && this.fold(node.expr, Fold.All)?.value === 'this'))) {
      this.error(`$this cannot ${how}`, node);
    }
  }

  private loop(node: Node, body: readonly Node[]): void {
    this.frame.loops.push(node);
    body.forEach((part) => this.visit(part));
    this.frame.loops.pop();
  }

  private simple(node: Simple): void {
    const frame = this.frame;
    const [value] = node.exprs;
    switch (node.keyword) {
      case 'global':
        node.exprs.forEach((expr) => this.notThis(expr, 'be made global'));
        return node.exprs.forEach((expr) => this.visit(expr));
      case 'break': case 'continue': {
        const depth = frame.loops.length;
        let levels = 1;
        if (value) {
          const text = this.text(value).replace(/_/g, '');
          if (value.kind !== 'Literal' || value.type !== 'int') {
            return this.error(`'${node.keyword}' takes a whole number of levels and nothing else`, value);
          }
          levels = /^0[0-7]+$/.test(text) ? parseInt(text, 8) : Number(text);
          if (levels < 1) {
            return this.error(`'${node.keyword}' takes a number of levels from 1 up`, value);
          }
        }
        if (depth === 0) {
          this.error(`'${node.keyword}' outside a loop or switch`, this.keyword(node, node.keyword.length));
        } else if (levels > depth) {
          this.error(`Cannot '${node.keyword}' ${levels} levels: ${depth === 1 ? 'there is 1' : `there are ${depth}`}`, value);
        } else if (frame.finals.length > 0 && depth - levels < frame.finals[frame.finals.length - 1]) {
          this.error(`'${node.keyword}' cannot leave a finally block`, this.keyword(node, node.keyword.length));
        }
        return;
      }
      case 'return':
        frame.returns.push(node);
        // What a call gives back is returned as it is, by reference or not: only a place is referred to.
        return value ? this.visit(value, frame.fn?.byRef && !frame.generator && value.kind !== 'Call' ? Mode.Ref : Mode.Read) : undefined;
      case 'goto': case 'label': {
        // Neither holds a node for its name: the tree keeps labels out of what a search can find.
        const name = (node.keyword === 'goto' ? /^goto\s+([^\s;/?]+)/i : /^([^\s:/]+)/).exec(this.text(node))?.[1];
        if (name === undefined) {
          return;
        }
        if (node.keyword === 'goto') {
          frame.gotos.push({ name, at: node, loops: [...frame.loops], finally: [...frame.finally] });
        } else if (frame.labels.has(name)) {
          this.error(`Label '${name}' is already defined`, node);
        } else {
          frame.labels.set(name, { loops: [...frame.loops], finally: [...frame.finally] });
        }
        return;
      }
      case 'declare':
        for (const directive of node.exprs) {
          if (directive.kind !== 'Assign' || directive.target.kind !== 'Name') {
            continue;
          }
          const name = lower(directive.target.name);
          const given = directive.value;
          if ((name === 'strict_types' || name === 'ticks' || name === 'encoding') && given.kind !== 'Literal') {
            this.error(`declare(${name}) takes a literal value`, given);
          } else if (name === 'encoding' && !this.first.has(node)) {
            this.error('declare(encoding) is the first statement of a file', node);
          } else if (name === 'strict_types') {
            if (!this.leading.has(node)) {
              this.error('declare(strict_types) is the first statement of a file', node);
            } else if (node.body) {
              this.error('declare(strict_types) covers the whole file and takes no block', node);
            } else if (given.kind !== 'Literal' || given.type !== 'int' || Number(this.text(given).replace(/_/g, '')) > 1) {
              this.error('declare(strict_types) is 0 or 1', given);
            }
          }
        }
        node.body?.forEach((stmt) => this.visit(stmt));
        return;
      default:
        node.exprs.forEach((expr) => this.visit(expr));
        node.body?.forEach((stmt) => this.visit(stmt));
    }
  }

  /** `parent::$name::get()` and `set()`, which a hook writes to reach the same hook of the same property in the parent. */
  private parentHook(node: Call): void {
    const callee = node.callee;
    if (callee.kind !== 'Static' || callee.member.kind !== 'Ident' || !/^[gs]et$/i.test(callee.member.name)) {
      return;
    }
    const of = callee.class;
    // In parentheses it is a value like any other: the name of a class to call.
    if (of.kind !== 'Static' || of.paren || of.class.kind !== 'Name' || lower(of.class.name) !== 'parent' || of.member.kind !== 'Variable' || of.braced || !of.member.name) {
      return;
    }
    const written = `parent::${of.member.name}::${lower(callee.member.name)}()`;
    const hook = this.frame.hook;
    if (!hook) {
      // In a function that has no class, `parent` is the error PHP reports.
      if (this.frames.some((frame) => frame.cls)) {
        this.error(`${written} belongs in a property hook`, callee);
      }
    } else if (hook.property !== of.member.name) {
      this.error(`${written} is not the hook of ${hook.property}, which this is`, callee);
    } else if (hook.name !== lower(callee.member.name)) {
      this.error(`${written} is not the '${hook.name}' hook, which this is`, callee);
    } else if (node.args.length === 1 && !node.args[0].value) {
      this.error("A parent's hook cannot be made into a closure", node);
    }
  }

  private call(node: Call): void {
    const callee = node.callee;
    this.parentHook(node);
    if (callee.kind === 'Name' && !callee.paren) {
      const name = lower(callee.name);
      if (READS.has(name) || name === 'unset') {
        if (name === 'unset') {
          node.args.forEach((arg) => this.notThis(arg.value, 'be unset'));
        }
        if (name === 'isset') {
          // `isset` asks whether a place holds something, so it takes a variable, an item or a property and no other value.
          const value = node.args.map((arg) => arg.value).find((arg) => arg && (VALUES.has(arg.kind) || (arg.kind === 'Static' && (arg.member.kind !== 'Variable' || arg.braced))));
          if (value) {
            this.error("isset() takes a variable, an item or a property: compare another value with 'null !=='", value);
          }
        }
        node.args.forEach((arg) => arg.value && this.visit(arg.value, name === 'unset' ? Mode.Unset : Mode.Read));
        return;
      }
      return this.args(node, this.signature(name));
    }
    if (callee.kind === 'Member') {
      // The object a method is called on is read, whatever the call is an argument of.
      this.visit(callee.object, Mode.Read, false);
      if (callee.name.kind !== 'Ident') {
        this.visit(callee.name);
      }
    } else {
      this.visit(callee);
    }
    this.args(node, undefined);
  }

  /** The parameters of a function PHP has seen by the time it compiles a call to `name`, which is in lower case. */
  private signature(name: string): readonly Taken[] | undefined {
    const qualified = name.startsWith('\\');
    const bare = qualified ? name.slice(1) : name;
    // Inside a namespace a plain name may mean a function of that namespace, which is looked up when the call runs.
    if (bare.includes('\\') || (!qualified && (this.scope.name || this.scope.imports.function.has(bare)))) {
      return undefined;
    }
    return this.declared.get(bare) ?? this.known?.(bare);
  }

  /** Arguments are read where PHP knows the function takes them by value, and passed either way where it does not. */
  private args(node: Call | New, signature: readonly Taken[] | undefined): void {
    node.args.forEach((arg, n) => {
      if (!arg.value) {
        return;
      }
      // One past the last parameter goes to a variadic one, or else is taken by value.
      const variadic = signature?.[signature.length - 1]?.variadic ? signature[signature.length - 1] : undefined;
      const byRef = !signature || arg.name ? undefined : (signature[n] ?? variadic)?.byRef ?? false;
      // A named argument goes to the parameter of that name; one that names none is left for when the call runs.
      const named = arg.name && signature?.find((param) => (typeof param.name === 'string' ? param.name : param.name?.name) === `$${arg.name!.name}`)?.byRef;
      if ((byRef || named) && !arg.spread) {
        // Everything an item or a member passed by reference is found in is written to: each must hold a place.
        for (let at: Expr = arg.value; at.kind === 'Index' || at.kind === 'Member'; at = at.object) {
          this.held(at.object, Mode.Write);
        }
      }
      this.visit(arg.value, arg.spread || byRef === false ? Mode.Read : Mode.Pass);
    });
  }

  /** Refuses a ternary written without parentheses in the condition of another, unless both are `?:`. */
  private nestedTernary(node: Ternary): void {
    const inner = node.cond;
    if (inner.kind !== 'Ternary' || inner.paren || (!inner.then && !node.then)) {
      return;
    }
    const [shape, either] = inner.then
      ? node.then ? ['a ? b : c ? d : e', '(a ? b : c) ? d : e` or `a ? b : (c ? d : e)'] : ['a ? b : c ?: d', '(a ? b : c) ?: d` or `a ? b : (c ?: d)']
      : ['a ?: b ? c : d', '(a ?: b) ? c : d` or `a ?: (b ? c : d)'];
    this.error(`Unparenthesized \`${shape}\` is not supported. Use either \`${either}\``, node);
  }

  /** Whether PHP compiles an expression to a constant in code that runs: literals, its own constants, and operators on them. */
  private compiledConstant(expr: Expr): boolean {
    const cached = this.compiledConstCache.get(expr);
    if (cached !== undefined) {
      return cached;
    }
    const result = this.computeCompiledConstant(expr);
    this.compiledConstCache.set(expr, result);
    return result;
  }

  private computeCompiledConstant(expr: Expr): boolean {
    switch (expr.kind) {
      case 'Literal':
        return !expr.parts?.length && this.src[expr.start] !== '`';
      case 'Name':
        // A magic constant is known as `fixed` says: not a trait's `__CLASS__`.
        return expr.name.startsWith('__') ? this.fixed(expr) : expr.as === 'const' && !this.runtimeConstant(expr);
      case 'Unary':
        return expr.operand !== undefined && PASSING_UNARY.has(expr.op) && this.compiledConstant(expr.operand);
      case 'Binary':
        return expr.op !== '??' && expr.op !== 'instanceof' && expr.op !== '|>' && this.compiledConstant(expr.left) && this.compiledConstant(expr.right);
      case 'Array':
        return expr.items.every((item) => !item.spread && !item.byRef && (!item.key || this.compiledConstant(item.key)) && this.compiledConstant(item.value));
      default:
        return false;
    }
  }

  /**
   * Walks an expression PHP works out what it can of before compiling, as it does each item of an array: a `?:`
   * whose condition it knows keeps only the side taken, and so do `??`, `&&` and `||`. What it walks into is only
   * operators, items and arrays; anything else is compiled as it stands. Where a condition may be a constant this
   * does not know the value of, nothing is said of either side.
   */
  private folded(expr: Expr): void {
    // Whether an expression is made of nothing PHP must wait to run for: literals, constants and operators on them.
    const runtime = (node: Name): boolean => this.runtimeConstant(node);
    // A command in backticks is run, and `@` is not folded here.
    const constant = (node: Expr): boolean => {
      const cached = this.foldedConstCache.get(node);
      if (cached !== undefined) {
        return cached;
      }
      const result = node.kind === 'Literal' ? !node.parts?.length && this.src[node.start] !== '`'
        : node.kind === 'Name' ? node.as === 'const' && !runtime(node)
        : node.kind === 'Static' ? node.member.kind === 'Ident' && node.class.kind === 'Name'
        : node.kind === 'Unary' ? node.operand !== undefined && CONSTANT_UNARY.has(node.op) && constant(node.operand)
        : node.kind === 'Binary' ? constant(node.left) && constant(node.right)
        : node.kind === 'Ternary' ? constant(node.cond) && (!node.then || constant(node.then)) && constant(node.else)
        : node.kind === 'Array' ? node.items.every((item) => !item.byRef && (!item.key || constant(item.key)) && constant(item.value))
        : node.kind === 'Cast' ? constant(node.expr)
        : node.kind === 'Index' ? constant(node.object) && (!node.index || constant(node.index)) : false;
      this.foldedConstCache.set(node, result);
      return result;
    };
    // True or false where PHP knows the condition, null where it surely does not, undefined where this cannot tell.
    const known = (node: Expr): boolean | null | undefined => (!constant(node) ? null : this.fixed(node) ? this.truth(node) : undefined);
    switch (expr.kind) {
      case 'Ternary': {
        // A ternary in the condition folds away first where PHP knows its own condition.
        if (expr.cond.kind === 'Ternary' && known(expr.cond.cond) === null) {
          this.nestedTernary(expr);
        }
        this.folded(expr.cond);
        const taken = known(expr.cond);
        if (taken === null) {
          if (expr.then) {
            this.folded(expr.then);
          }
          return this.folded(expr.else);
        }
        if (taken === true && expr.then) {
          return this.folded(expr.then);
        }
        return taken === false ? this.folded(expr.else) : undefined;
      }
      case 'Binary': {
        const op = lower(expr.op);
        if (op === '??' || SHORT_CIRCUITS.has(op)) {
          this.folded(expr.left);
          const taken = known(expr.left);
          // `??` reads its right side when the left is null, `&&` when the left is true, `||` when it is false.
          const right = op === '??' ? (taken === null ? null : expr.left.kind === 'Literal' && expr.left.type === 'null' ? true : constant(expr.left) && this.fixed(expr.left) ? false : undefined)
            : taken === null ? null : taken === undefined ? undefined : taken === /^(?:&&|and)$/.test(op);
          if (right === false && op !== '??') {
            // PHP works out both sides of `&&` and `||` before it drops the one not taken, and so meets its `[]`.
            this.reads(expr.right);
          }
          return right === null || right === true ? this.folded(expr.right) : undefined;
        }
        if (op === 'instanceof' || op === '|>') {
          return this.visit(expr);
        }
        this.folded(expr.left);
        return this.folded(expr.right);
      }
      case 'Unary':
        return expr.operand && CONSTANT_UNARY.has(expr.op) ? this.folded(expr.operand) : this.visit(expr);
      case 'Cast':
        return this.folded(expr.expr);
      case 'Index':
        if (!expr.index) {
          return this.visit(expr);
        }
        this.folded(expr.object);
        return this.folded(expr.index);
      case 'Array':
        return this.array(expr, false);
      default:
        return this.visit(expr);
    }
  }

  /**
   * Reports a `[]` read where PHP's working out of a value reaches it without compiling what holds it: through
   * items, operators, casts and arrays, the condition of a `?:` and the left of `??`. It goes no further than
   * this is sure PHP does.
   */
  private reads(expr: Expr): void {
    switch (expr.kind) {
      case 'Index':
        if (!expr.index) {
          return this.error("Expected an index: '[]' names a new item, which holds nothing to read", { start: expr.end - 1, end: expr.end });
        }
        this.reads(expr.object);
        return this.reads(expr.index);
      case 'Binary':
        this.reads(expr.left);
        return expr.op === '??' || lower(expr.op) === 'instanceof' || expr.op === '|>' ? undefined : this.reads(expr.right);
      case 'Ternary':
        return this.reads(expr.cond);
      case 'Unary':
        return expr.operand && CONSTANT_UNARY.has(expr.op) ? this.reads(expr.operand) : undefined;
      case 'Cast':
        return this.reads(expr.expr);
      case 'Array':
        return expr.items.forEach((item) => {
          if (item.key) {
            this.reads(item.key);
          }
          this.reads(item.value);
        });
    }
  }

  /** Whether a list assigned to takes a reference anywhere in it. */
  private refers(list: ArrayLiteral): boolean {
    return list.items.some((item) => item.byRef || (item.value.kind === 'Array' && this.refers(item.value)));
  }

  /** An array that is built, or one that is assigned into, where each item is a place. */
  private array(node: ArrayLiteral, pattern: boolean): void {
    for (const item of node.items) {
      if (item.key) {
        // PHP first tries to work out each item of an array that is built, which drops the side of a `?:` or a `??` it never takes.
        if (pattern) {
          this.visit(item.key);
        } else {
          this.folded(item.key);
        }
      }
      if (pattern && item.spread) {
        this.error("'...' cannot stand in a list that is assigned to", item.value);
      } else if (pattern) {
        this.notThis(item.value);
      }
      if (pattern || item.byRef) {
        this.visit(item.value, Mode.Write);
      } else {
        this.folded(item.value);
      }
      for (let at = pattern || !item.byRef ? undefined : item.value; at?.kind === 'Index' || at?.kind === 'Member'; at = at.object) {
        if (at.kind === 'Index' && !at.index) {
          // A reference kept in an array is made of a place that is there, and `[]` is none yet.
          this.error("Expected an index: '[]' names a new item, which holds nothing to read", { start: at.end - 1, end: at.end });
        }
      }
    }
    // PHP works out an array of literals while it compiles, and finds that a number cannot be spread.
    const spread = pattern ? undefined : node.items.find((item) => item.spread && this.literal(item.value) !== undefined && this.literal(item.value) !== 'array');
    if (spread && node.items.every((item) => (!item.key || this.literal(item.key)) && this.literal(item.value))) {
      this.error('Only an array can be spread into an array', spread.value);
    }
    // And that an array cannot be a key. Where an item is not known, PHP builds the array as the code runs.
    const keyed = pattern ? undefined : node.items.find((item) => item.key && this.literal(item.key) === 'array');
    if (keyed?.key && node.items.every((item) => !item.byRef && (!item.spread || this.literal(item.value) === 'array') && (!item.key || this.literal(item.key)) && this.literal(item.value))) {
      this.error('An array cannot be a key', keyed.key);
    }
  }
}

/**
 * What PHP refuses to compile in a tree that parsed. `known` says how a built-in function takes its arguments, and
 * `constants` gives the value of a built-in constant as its declaration writes it, and `natives` says which classes
 * are PHP's own; without them, less is reported.
 */
export function compileErrors(program: Program, src: string, known?: Known, constants?: Constants, natives?: Natives): SyntaxError[] {
  return compile(program, src, known, constants, natives).errors;
}

/** What PHP's compiler refuses in a file that parses, and what it accepts with a deprecation. */
export function compile(program: Program, src: string, known?: Known, constants?: Constants, natives?: Natives): { errors: SyntaxError[]; deprecations: SyntaxError[] } {
  const compiler = new Compiler(src, known, constants, natives);
  compiler.program(program);
  const order = (a: SyntaxError, b: SyntaxError): number => a.start - b.start;
  const deprecations = compiler.deprecations.sort(order).filter((item, n, all) => n === 0 || all[n - 1].start !== item.start);
  return { errors: compiler.errors.sort(order), deprecations };
}
