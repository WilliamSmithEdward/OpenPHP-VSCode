/**
 * A tolerant recursive-descent parser for PHP 8.x. It always returns a tree:
 * where the source is wrong or unfinished it records an error and carries on,
 * because the editor asks about code that is being typed.
 */
import type * as ast from './ast';
import { lex, skipBraces, type Token } from './lexer';

type Built<K extends ast.Node['kind']> = Extract<ast.Node, { kind: K }>;
type Fields<K extends ast.Node['kind']> = Omit<Built<K>, 'kind' | 'start' | 'end'>;

const ASSIGNMENT = new Set(['=', '+=', '-=', '*=', '/=', '.=', '%=', '**=', '??=', '&=', '|=', '^=', '<<=', '>>=']);
const BINARY = new Map<string, number>([
  ['or', 1], ['xor', 2], ['and', 3], ['??', 7], ['||', 8], ['&&', 9], ['|', 10], ['^', 11], ['&', 12],
  ['==', 13], ['!=', 13], ['===', 13], ['!==', 13], ['<>', 13], ['<=>', 13],
  ['<', 14], ['<=', 14], ['>', 14], ['>=', 14], ['|>', 15], ['.', 16], ['<<', 17], ['>>', 17],
  ['+', 18], ['-', 18], ['*', 19], ['/', 19], ['%', 19], ['instanceof', 21], ['**', 23],
]);
/** What an assignment's right side, a ternary and the operand of `!` or of a sign bind down to. */
const ASSIGN = 4, TERNARY = 6, EQUALITY = 13, ORDER = 14, NOT_OPERAND = 21, SIGN_OPERAND = 22;
const CASTS = new Set(['int', 'integer', 'bool', 'boolean', 'float', 'double', 'real', 'string', 'array', 'object', 'unset', 'binary']);
/** Every word PHP reads as one token with the parentheses around it. `(void)` casts nothing, and only a statement may begin with it. */
const CAST_TOKENS = new Set([...CASTS, 'void']);
/**
 * Words PHP keeps for itself: not a class, function or constant name, an
 * import's alias or a label, and not an expression unless the grammar gives
 * the word a place in one. They are fine as member names.
 */
const RESERVED = new Set((
  '__halt_compiler abstract and array as break callable case catch class clone const continue declare default die do echo else elseif '
  + 'empty enddeclare endfor endforeach endif endswitch endwhile eval exit extends final finally fn for foreach function global goto if '
  + 'implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public '
  + 'readonly require require_once return static switch throw trait try unset use var while xor yield'
).split(' '));
/** Reserved words that are an expression when `(` follows. */
const CALLED = new Set(['array', 'list', 'isset', 'empty', 'eval', 'unset', 'exit', 'die', 'readonly']);
const UNASSIGNABLE = new Set(['Name', 'Literal', 'New']);
/** Whether an expression is a constant, a literal or a `new`: nothing to assign to, take a reference of or unset. */
function fixed(expr: ast.Expr): boolean {
  return UNASSIGNABLE.has(expr.kind) || (expr.kind === 'Static' && (expr.member.kind === 'Ident' || expr.braced === true));
}
/** Constants the compiler fills in, which are not names of functions. */
const MAGIC = new Set(['__line__', '__file__', '__dir__', '__function__', '__class__', '__trait__', '__method__', '__namespace__', '__property__']);
const VISIBILITY = new Set(['public', 'protected', 'private']);
/** Language constructs written as calls that cannot be written empty. */
const NEEDS_ARGUMENT = new Set(['isset', 'unset', 'empty', 'eval']);
/** What is written like a call and is none. */
const CONSTRUCTS = new Set([...NEEDS_ARGUMENT, 'exit', 'die']);
const NUMBER_STOPS = new Set(['[', '(', '->', '?->', '::']);
const PLACES = new Set(['Variable', 'Index', 'Member', 'Call']);
/** Whether an expression is written as a place that holds a value: what `++`, `--`, a reference, `unset` and `foreach` take. */
function place(expr: ast.Expr): boolean {
  return !expr.paren && (PLACES.has(expr.kind) || (expr.kind === 'Static' && expr.member.kind !== 'Ident' && !expr.braced));
}
/** Whether an expression is a member or an item of a constant or a literal: a value made on the spot, with nowhere to write to. */
function temporary(expr: ast.Expr): boolean {
  let root = expr;
  while ((root.kind === 'Index' || root.kind === 'Member') && !root.paren) {
    root = root.object;
  }
  return root !== expr && !root.paren && (fixed(root) || root.kind === 'Array') && root.kind !== 'New';
}
/** Operators that can begin an expression; any other one after a bare `yield` belongs to the expression around it. */
const EXPR_START = new Set(['(', '[', '-', '+', '!', '~', '@', '++', '--', '$', '#[']);
/**
 * A tree deeper than this is not built: the parser and every walker after it
 * recurse, and a stack overflow would take the editor's features down with it.
 * A nested expression or statement costs NESTING, since the parser spends
 * several calls on it; one more link of a chain such as `$a . $b . $c` costs 1.
 */
const MAX_DEPTH = 1200;
const NESTING = 4;
/** The prefix operators that take any expression, and how many may follow one another before the run is shortened. */
const SIGNS = new Set(['!', '-', '+', '~', '@']);
const SIGN_RUN = 64;
class TooDeep extends Error {}
const WORD_SETS = new Map<string, Set<string>>();
const MEMBER_MODIFIERS = new Set(['public', 'protected', 'private', 'static', 'abstract', 'final', 'readonly', 'var']);
export const BUILTIN_TYPES = new Set([
  'int', 'float', 'string', 'bool', 'array', 'callable', 'iterable', 'object', 'mixed', 'void', 'null', 'never',
  'false', 'true', 'static', 'self', 'parent',
]);

export interface ParseResult {
  program: ast.Program;
  errors: ast.SyntaxError[];
}

/**
 * Parses a file, or, with `inPhp`, code that is PHP from its first character, as a Blade template's is.
 * With `outline`, function, method and property-hook bodies are skipped as balanced `{ ... }` blocks so
 * workspace indexing avoids building ASTs it immediately discards.
 */
export function parse(src: string, inPhp = false, outline = false): ParseResult {
  const tokens = lex(src, 0, src.length, inPhp);
  const parser = new Parser(src, tokens, outline);
  try {
    return { program: parser.program(), errors: parser.errors };
  } catch (error) {
    if (!(error instanceof TooDeep)) {
      throw error;
    }
    // PHP may well accept it, and the file is left without analysis. Only where PHP's parser surely runs out of room
    // is it said: each bracket still open holds a place on its stack until it closes.
    const held: number[] = [];
    let places = 0;
    const full = tokens.find((token) => {
      if (OPENERS.has(token.text)) {
        // A `{` holds its own place and that of the list or expression it opens.
        const weight = token.text === '{' ? 2 : 1;
        held.push(weight);
        places += weight;
        // Inside `(` or `[` there is one place more than inside a block: the expression it is part of.
        return places + (weight === 1 ? 1 : 0) >= PARSER_STACK;
      }
      if (CLOSERS.has(token.text)) {
        places -= held.pop() ?? 0;
      }
      return false;
    });
    const errors = full ? [{ message: "PHP's parser runs out of memory here: too many brackets are open at once", start: full.start, end: full.end }] : [];
    return { program: { kind: 'Program', start: 0, end: src.length, body: [] }, errors };
  }
}

/**
 * The places on PHP's parser stack, counted as `parse` counts them, that it has no room for whatever surrounds the
 * brackets: it gives up with "memory exhausted". `php -l` accepts 9,995 nested `(` or `[` that are the whole
 * statement and refuses 9,996, and accepts 4,998 nested blocks and refuses 4,999. Those are the least a bracket
 * can stand in; anywhere else more is on the stack, and less is said than PHP says.
 */
const PARSER_STACK = 9997;
const OPENERS = new Set(['(', '[', '{', '#[']);
const CLOSERS = new Set([')', ']', '}']);

class Parser {
  readonly errors: ast.SyntaxError[] = [];
  private i = 0;
  private depth = 0;
  /** Whether the statement being started is at the top level of the file or of a namespace, where `const` and `use` belong. */
  private top = false;
  /** The token index at which a `list(...)` may stand without `=` after it: an item of a pattern, or a `foreach` target. */
  private patternAt = -1;
  /** Where the expression statement being parsed starts. */
  private statementAt = -1;
  /** Arrays written with an empty item, as only a pattern to assign into may be, and where the item is. */
  private readonly holes = new Map<ast.Expr, number>();

  private deepen(by: number): void {
    if ((this.depth += by) > MAX_DEPTH) {
      throw new TooDeep();
    }
  }

  constructor(private readonly src: string, private readonly tokens: Token[], private readonly outline = false) {}

  // Token access ------------------------------------------------------------

  private get t(): Token {
    return this.tokens[this.i];
  }

  private peek(ahead = 1): Token {
    return this.tokens[Math.min(this.i + ahead, this.tokens.length - 1)];
  }

  private get prevEnd(): number {
    return this.i > 0 ? this.tokens[this.i - 1].end : 0;
  }

  private get eof(): boolean {
    return this.t.kind === 'eof';
  }

  private next(): Token {
    const token = this.t;
    if (!this.eof) {
      this.i++;
    }
    return token;
  }

  /** Whether a token is this punctuation. */
  private is(text: string, token = this.t): boolean {
    return token.kind === 'op' && token.text === text;
  }

  /** Whether a token is one of these keywords. Keywords are names, matched without case. */
  private kw(words: string, token = this.t): boolean {
    if (token.kind !== 'name') {
      return false;
    }
    let set = WORD_SETS.get(words);
    if (!set) {
      WORD_SETS.set(words, set = new Set(words.split(' ')));
    }
    return set.has(token.text) || set.has(token.text.toLowerCase());
  }

  private eat(text: string): boolean {
    return this.is(text) && this.next() !== undefined;
  }

  private eatKw(word: string): boolean {
    return this.kw(word) && this.next() !== undefined;
  }

  /** Records an error, at most one per position so one mistake does not report twice. */
  // A zero-width token, such as the end of the file, is marked one character wide, but never past the end of the text.
  private error(message: string, start = this.t.start, end = Math.min(Math.max(this.t.end, start + 1), Math.max(this.src.length, start))): void {
    if (this.errors[this.errors.length - 1]?.start !== start) {
      this.errors.push({ message, start, end });
    }
  }

  /** Consumes the expected punctuation, or reports where it should have followed. */
  private expect(text: string): void {
    if (text === '(' && this.is('(') && this.castAt(CAST_TOKENS)) {
      // `f(int)` is `f` and then a cast, which nothing can follow: so with `if (int)` and every other parenthesis.
      this.error(`Unexpected '(${this.peek().text})'`);
    }
    if (!this.eat(text)) {
      this.error(`Expected '${text}'`, this.prevEnd);
    }
  }

  /** A statement ends at `;`, and a closing tag ends one too. */
  private semi(): void {
    if (!this.eat(';') && this.t.kind !== 'close') {
      this.error("Expected ';'", this.prevEnd);
    }
  }

  /** Finishes a node that ends at the last token consumed. The fields object becomes the node, which spares a copy per node. */
  private node<K extends ast.Node['kind']>(kind: K, start: number, fields: Fields<K>): Built<K> {
    const built = fields as Built<K>;
    built.kind = kind;
    built.start = start;
    built.end = Math.max(this.prevEnd, start);
    return built;
  }

  // Statements --------------------------------------------------------------

  program(): ast.Program {
    const body = this.statements(() => false, true);
    if (this.t.error) {
      this.error(this.t.error, this.t.start);
    }
    if (this.holes.size > 0) {
      // Whatever still has an empty item was never assigned into, so it is an array with a value missing.
      for (const at of this.holes.values()) {
        this.errors.push({ message: "Unexpected ','", start: at, end: at + 1 });
      }
      this.errors.sort((a, b) => a.start - b.start);
    }
    return this.node('Program', 0, { body });
  }

  private statements(stop: () => boolean, top = false): ast.Stmt[] {
    const body: ast.Stmt[] = [];
    while (!this.eof && !stop()) {
      const before = this.i;
      this.top = top;
      body.push(this.statement());
      if (this.i === before) {
        this.error(`Unexpected '${this.t.text}'`);
        this.next();
      }
    }
    return body;
  }

  private block(top = false): ast.Stmt[] {
    this.expect('{');
    const body = this.statements(() => this.is('}'), top);
    this.expect('}');
    return body;
  }

  /** Skips a balanced `{ ... }` block in outline mode without allocating statement or expression nodes. */
  private skipBlock(): ast.Stmt[] {
    this.expect('{');
    let depth = 1;
    while (!this.eof && depth > 0) {
      const t = this.tokens[this.i++];
      if (t.kind === 'op') {
        if (t.text === '{') {
          depth++;
        } else if (t.text === '}') {
          depth--;
        }
      }
    }
    return [];
  }

  /** A statement body, in braces or in the `: ... endwhile;` form. */
  private body(end: string): ast.Stmt {
    const start = this.t.start;
    if (!this.eat(':')) {
      return this.statement();
    }
    const body = this.statements(() => this.kw(end));
    this.next();
    this.semi();
    return this.node('Block', start, { body });
  }

  private paren(): ast.Expr {
    this.expect('(');
    const expr = this.expr();
    this.expect(')');
    return expr;
  }

  /** Whether a cast is next. PHP reads `(int)` as one token wherever it stands, with spaces and tabs inside and no line break. */
  private castAt(casts = CASTS): boolean {
    const name = this.peek();
    const close = this.peek(2);
    return name.kind === 'name' && casts.has(name.text.toLowerCase()) && this.is(')', close)
      && !/[\r\n]/.test(this.src.slice(this.t.end, name.start)) && !/[\r\n]/.test(this.src.slice(name.end, close.start));
  }

  /**
   * Reports an expression that is not a place where a place is called for. One
   * that is missing has been reported already. What a call returns is a place
   * to take a reference of, and none to write to.
   */
  private needPlace(expr: ast.Expr, written = true): void {
    const construct = expr.kind === 'Call' && expr.callee.kind === 'Name' && !expr.callee.paren && CONSTRUCTS.has(expr.callee.name.toLowerCase());
    if ((!place(expr) || temporary(expr) || (written && expr.kind === 'Call') || construct) && expr.kind !== 'Missing') {
      this.error('Expected a variable', expr.start, expr.end);
    }
  }

  /** Whether an array is written `array(...)`, which builds one and is no pattern to assign into. */
  private longArray(expr: ast.Expr): boolean {
    return expr.kind === 'Array' && (this.src.charCodeAt(expr.start) | 32) === 97;
  }

  /** `(void)` discards a value, so it leads a statement or an item of a `for` list and nothing else. */
  private voidCast(): boolean {
    if (this.is('(') && this.kw('void', this.peek()) && this.is(')', this.peek(2))) {
      this.i += 3;
      return true;
    }
    return false;
  }

  /** Expressions between commas, up to `stop`. The list may be empty unless `required`; a comma is always followed by another. */
  private exprList(stop: string, statements = false, required = false): ast.Expr[] {
    const list: ast.Expr[] = [];
    // A closing tag ends a statement as `;` does, so `return ?>` returns nothing.
    if (!required && (this.is(stop) || this.t.kind === 'close' || this.eof)) {
      return list;
    }
    do {
      const start = this.t.start;
      const discarded = statements && this.voidCast();
      const expr = this.expr();
      list.push(discarded ? this.node('Cast', start, { type: 'void', expr }) : expr);
    } while (this.eat(','));
    return list;
  }

  private simple(keyword: string, start: number, exprs: ast.Expr[], body?: ast.Stmt[]): ast.Simple {
    return this.node('Simple', start, { keyword, exprs, body });
  }

  private statement(): ast.Stmt {
    const doc = this.t.doc;
    this.deepen(NESTING);
    const stmt = this.statementBody();
    this.depth -= NESTING;
    if (doc && !stmt.doc) {
      stmt.doc = doc;
    }
    return stmt;
  }

  private statementBody(): ast.Stmt {
    const t = this.t;
    const start = t.start;
    const top = this.top;
    this.top = false;
    if (t.kind === 'html' || t.kind === 'close' || t.kind === 'open') {
      this.next();
      if (t.text !== '<?=') {
        return this.simple(t.kind, start, []);
      }
      const exprs = this.exprList(';', false, true);
      this.semi();
      return this.simple('echo', start, exprs);
    }
    if (this.is('{')) {
      return this.node('Block', start, { body: this.block() });
    }
    if (this.eat(';')) {
      return this.simple('empty', start, []);
    }
    if (t.kind !== 'name') {
      return this.is('#[') ? this.declaration(start, this.attrs(), top) : this.exprStatement(start);
    }
    const after = this.peek();
    const word = t.text.toLowerCase();
    switch (word) {
      case 'if':
        return this.ifStatement();
      case 'while': {
        this.next();
        const cond = this.paren();
        return this.node('Loop', start, { init: [], cond: [cond], step: [], body: this.body('endwhile') });
      }
      case 'do': {
        this.next();
        const body = this.statement();
        if (!this.eatKw('while')) {
          this.error("Expected 'while'", this.prevEnd);
        }
        const cond = this.paren();
        this.semi();
        return this.node('Loop', start, { init: [], cond: [cond], step: [], body });
      }
      case 'for': {
        this.next();
        this.expect('(');
        const init = this.exprList(';', true);
        this.expect(';');
        const cond = this.exprList(';', true);
        const last = cond[cond.length - 1];
        if (last?.kind === 'Cast' && last.type === 'void') {
          // The last condition is the one tested, so its value cannot be thrown away.
          this.error("Unexpected '(void)'", last.start, last.start + 1);
        }
        this.expect(';');
        const step = this.exprList(')', true);
        this.expect(')');
        return this.node('Loop', start, { init, cond, step, body: this.body('endfor') });
      }
      case 'foreach': {
        this.next();
        this.expect('(');
        const subject = this.expr();
        if (!this.eatKw('as')) {
          this.error("Expected 'as'", this.prevEnd);
        }
        let key: ast.Expr | undefined;
        this.patternAt = this.i;
        let byRef = this.is('&') || undefined;
        let value = this.expr();
        if (this.eat('=>')) {
          if (byRef) {
            this.error('A key cannot be taken by reference', value.start - 1, value.start);
          }
          key = value;
          this.patternAt = this.i;
          byRef = this.is('&') || undefined;
          value = this.expr();
        }
        // Each item goes into a variable, or into a list of them written `[...]` or `list(...)`; a key into a variable.
        if (value.kind !== 'Array' || this.longArray(value)) {
          this.needPlace(value);
        }
        this.pattern(value);
        if (key) {
          this.needPlace(key);
        }
        this.expect(')');
        return this.node('Foreach', start, { subject, key, value, body: this.body('endforeach'), byRef });
      }
      case 'switch':
        return this.switchStatement();
      case 'try':
        return this.tryStatement();
      case 'goto':
        // A label is a plain word and no expression: it names nothing a search could find.
        this.next();
        if (after.kind !== 'name' || after.text.includes('\\')) {
          this.error('Expected a label', this.prevEnd);
        } else {
          this.ident(true);
        }
        this.semi();
        return this.simple(word, start, []);
      case 'return': case 'echo': case 'break': case 'continue': {
        this.next();
        // `echo` takes one value or more; the others take one or none.
        const exprs = this.exprList(';', false, word === 'echo');
        if (word !== 'echo' && exprs.length > 1) {
          this.error("Expected ';'", exprs[0].end);
        }
        this.semi();
        return this.simple(word, start, exprs);
      }
      case 'global': {
        // Only plain variables: `$a`, `$$a`, `${expr}`.
        this.next();
        const exprs: ast.Expr[] = [];
        do {
          if (this.t.kind !== 'var' && !this.is('$')) {
            this.error('Expected a variable');
          }
          exprs.push(this.t.kind === 'var' ? this.variable() : this.primary());
        } while (this.eat(','));
        this.semi();
        return this.simple(word, start, exprs);
      }
      case 'declare': {
        this.next();
        this.expect('(');
        // `strict_types=1`: a directive's name is not a constant being assigned to.
        const exprs: ast.Expr[] = [];
        do {
          const name = this.name('const');
          this.expect('=');
          exprs.push(this.node('Assign', name.start, { op: '=', target: name, value: this.expr() }));
        } while (this.eat(','));
        this.expect(')');
        if (this.is('{')) {
          return this.simple('declare', start, exprs, this.block());
        }
        if (this.is(':')) {
          return this.simple('declare', start, exprs, [this.body('enddeclare')]);
        }
        if (this.is(';') || this.t.kind === 'close' || this.eof) {
          this.semi();
          return this.simple('declare', start, exprs);
        }
        // Otherwise it covers the one statement that follows.
        return this.simple('declare', start, exprs, [this.statement()]);
      }
      case '__halt_compiler':
        // `__halt_compiler();` and everything after it is data, not PHP.
        if (!this.is('(', after) || !this.is(')', this.peek(2)) || !(this.is(';', this.peek(3)) || this.peek(3).kind === 'close')) {
          this.error("Expected '();'", t.end);
        }
        this.i = this.tokens.length - 1;
        return this.simple('halt', start, []);
      case 'static':
        if (after.kind === 'var') {
          this.next();
          const items = this.varItems();
          this.semi();
          return this.node('StaticVars', start, { items });
        }
        break;
      case 'namespace': {
        this.next();
        if (/^namespace\\/i.test(this.t.text)) {
          this.error(`Unexpected '${this.t.text}'`);
        }
        const name = this.t.kind === 'name' ? this.name('namespace') : undefined;
        if (this.is('{')) {
          return this.node('Namespace', start, { name, body: this.block(true) });
        }
        if (!name) {
          this.error('Expected a name', this.prevEnd);
        }
        this.semi();
        return this.node('Namespace', start, { name });
      }
      case 'use':
        if (!top) {
          this.error("Unexpected 'use'");
        }
        return this.useStatement();
      case 'const':
        return this.declaration(start, [], top);
      case 'function':
        if (after.kind === 'name' || (this.is('&', after) && this.peek(2).kind === 'name')) {
          return this.declaration(start, []);
        }
        break;
      case 'abstract': case 'final': case 'class':
        return this.declaration(start, []);
      case 'interface': case 'trait': case 'enum': case 'readonly':
        if (after.kind === 'name' && !this.kw('extends implements instanceof', after)) {
          return this.declaration(start, []);
        }
        break;
    }
    if (this.is(':', after) && !t.text.includes('\\') && !RESERVED.has(word)) {
      this.next();
      this.next();
      return this.simple('label', start, []);
    }
    return this.exprStatement(start);
  }

  private exprStatement(start: number): ast.Simple {
    const discarded = this.voidCast();
    // `unset(...)` is a statement of its own, so it is allowed only where one begins.
    this.statementAt = discarded ? -1 : this.t.start;
    const lone = this.t.kind === 'name' && this.t.text.toLowerCase() === 'unset';
    const expr = this.expr();
    if (lone && expr.kind !== 'Call' && this.errors.length === 0) {
      this.error("Expected ';'", expr.start + 5);
    }
    this.semi();
    return this.simple('expr', start, [discarded ? this.node('Cast', start, { type: 'void', expr }) : expr]);
  }

  /** A class-like or function declaration, after any attributes. An attribute may also lead a closure. */
  private declaration(start: number, attrs: ast.Attr[], top = true): ast.Stmt {
    const doc = this.tokens[this.i].doc;
    if (this.kw('const')) {
      if (!top) {
        this.error("Unexpected 'const'");
      }
      this.next();
      const items = this.constItems(true);
      this.semi();
      return this.node('Const', start, { modifiers: [], items, doc, attrs: attrs.length > 0 ? attrs : undefined });
    }
    if (this.kw('function') && this.peek().kind !== 'name' && !this.is('&', this.peek())) {
      return this.exprStatement(start);
    }
    if (this.kw('function')) {
      return this.functionDecl(start, doc, attrs, []);
    }
    if (this.kw('abstract final readonly class interface trait enum')) {
      return this.classDecl(start, doc, attrs);
    }
    return this.exprStatement(start);
  }

  private ifStatement(): ast.If {
    // Each `elseif` nests one level in the tree, so a chain counts toward the depth a file may have.
    this.deepen(1);
    const node = this.ifBody();
    this.depth--;
    return node;
  }

  private ifBody(): ast.If {
    const start = this.next().start;
    const cond = this.paren();
    let otherwise: ast.Stmt | undefined;
    if (!this.is(':')) {
      const then = this.statement();
      if (this.kw('elseif')) {
        otherwise = this.ifStatement();
      } else if (this.eatKw('else')) {
        otherwise = this.statement();
      }
      return this.node('If', start, { cond, then, else: otherwise });
    }
    const thenStart = this.next().start;
    const then = this.node('Block', thenStart, { body: this.statements(() => this.kw('elseif else endif')) });
    if (this.kw('elseif')) {
      // The nested `elseif` consumes the shared `endif`.
      return this.node('If', start, { cond, then, else: this.ifStatement() });
    }
    if (this.eatKw('else')) {
      const elseStart = this.t.start;
      this.expect(':');
      otherwise = this.node('Block', elseStart, { body: this.statements(() => this.kw('endif')) });
    }
    if (!this.eatKw('endif')) {
      this.error("Expected 'endif'", this.prevEnd);
    }
    this.semi();
    return this.node('If', start, { cond, then, else: otherwise });
  }

  private switchStatement(): ast.Switch {
    const start = this.next().start;
    const subject = this.paren();
    const braces = !this.eat(':');
    if (braces) {
      this.expect('{');
    }
    const atEnd = (): boolean => (braces ? this.is('}') : this.kw('endswitch'));
    const cases: ast.SwitchCase[] = [];
    while (!this.eof && !atEnd()) {
      const caseStart = this.t.start;
      let test: ast.Expr | undefined;
      if (this.eatKw('case')) {
        test = this.expr();
      } else if (!this.eatKw('default')) {
        this.error("Expected 'case' or 'default'");
        this.next();
        continue;
      }
      if (!this.eat(':') && !this.eat(';')) {
        this.error("Expected ':'", this.prevEnd);
      }
      cases.push(this.node('SwitchCase', caseStart, { test, body: this.statements(() => this.kw('case default') || atEnd()) }));
    }
    if (braces) {
      this.expect('}');
    } else if (this.eatKw('endswitch')) {
      this.semi();
    } else {
      this.error("Expected 'endswitch'", this.prevEnd);
    }
    return this.node('Switch', start, { subject, cases });
  }

  private tryStatement(): ast.Try {
    const start = this.next().start;
    const body = this.block();
    const catches: ast.Catch[] = [];
    while (this.kw('catch')) {
      const catchStart = this.next().start;
      this.expect('(');
      const types = this.names('|');
      const variable = this.t.kind === 'var' ? this.variable() : undefined;
      this.expect(')');
      catches.push(this.node('Catch', catchStart, { types, variable, body: this.block() }));
    }
    const last = this.eatKw('finally') ? this.block() : undefined;
    if (catches.length === 0 && !last) {
      this.error("Expected 'catch' or 'finally'", this.prevEnd);
    }
    return this.node('Try', start, { body, catches, finally: last });
  }

  private useStatement(): ast.Use {
    const start = this.next().start;
    const kindOf = (): ast.Name['as'] => (this.eatKw('function') ? 'function' : this.eatKw('const') ? 'const' : 'class');
    const outer = kindOf();
    const items: ast.UseItem[] = [];
    const item = (as: ast.Name['as'], prefix: string): void => {
      const itemStart = this.t.start;
      const name = this.name(as);
      if (prefix && name.name.startsWith('\\')) {
        this.error(`Unexpected '${name.name}'`, name.start, name.end);
      }
      name.name = prefix + name.name;
      const alias = this.eatKw('as') ? this.ident(true) : undefined;
      items.push(this.node('UseItem', itemStart, { name, alias }));
    };
    do {
      if (this.t.kind === 'name' && this.is('\\', this.peek()) && this.is('{', this.peek(2))) {
        const prefix = `${this.next().text}\\`;
        this.next();
        this.next();
        if (this.is('}')) {
          this.error('Expected a name');
        }
        while (!this.is('}') && !this.eof) {
          if (outer !== 'class' && this.kw('function const')) {
            this.error(`Unexpected '${this.t.text}'`);
          }
          const inner = kindOf();
          item(inner === 'class' ? outer : inner, prefix);
          if (!this.eat(',')) {
            break;
          }
        }
        this.expect('}');
      } else {
        item(outer, '');
      }
    } while (this.eat(','));
    this.semi();
    return this.node('Use', start, { items });
  }

  // Declarations ------------------------------------------------------------

  /** A name; `declared` is for the places where a reserved word cannot be one. */
  private ident(declared = false): ast.Ident {
    const t = this.t;
    if (t.kind !== 'name') {
      this.error('Expected a name', this.prevEnd);
      return this.node('Ident', this.prevEnd, { name: '' });
    }
    if (declared && RESERVED.has(t.text.toLowerCase())) {
      this.error(`'${t.text}' is a reserved word`);
    }
    this.next();
    return this.node('Ident', t.start, { name: t.text });
  }

  private name(as: ast.Name['as']): ast.Name {
    const { start, name } = this.ident();
    return this.node('Name', start, { name, as });
  }

  private variable(): ast.Variable {
    const t = this.next();
    return this.node('Variable', t.start, { name: t.text });
  }

  /** Class names in a list: what a class extends, implements or uses, and what a `catch` takes. A reserved word is none. */
  private names(separator = ','): ast.Name[] {
    const list: ast.Name[] = [];
    do {
      if (this.kw('self parent')) {
        this.error(`'${this.t.text}' is a reserved word`);
      }
      const { start, name } = this.ident(true);
      list.push(this.node('Name', start, { name, as: 'class' }));
    } while (this.eat(separator));
    return list;
  }

  private attrs(): ast.Attr[] {
    const list: ast.Attr[] = [];
    while (this.eat('#[')) {
      if (this.is(']')) {
        this.error('Expected an attribute');
      }
      while (!this.is(']') && !this.eof) {
        const start = this.t.start;
        const name = this.name('class');
        const argsStart = this.is('(') ? this.t.start : undefined;
        list.push(this.node('Attr', start, { name, args: argsStart !== undefined ? this.args() : [], argsStart }));
        if (!this.eat(',')) {
          break;
        }
      }
      this.expect(']');
    }
    return list;
  }

  /** Member and promoted-parameter modifiers, including the `private(set)` form. */
  private modifiers(allowed: Set<string>): string[] {
    const list: string[] = [];
    // A modifier is given once; so is a visibility, and so is a visibility to set.
    const seen = new Set<string>();
    while (this.t.kind === 'name' && allowed.has(this.t.text.toLowerCase())) {
      const modifier = this.next();
      const word = modifier.text.toLowerCase();
      // `private(set)` is one word to PHP: no space fits inside it. It limits who writes, and says nothing of who reads.
      const set = this.is('(') && this.kw('set', this.peek()) && this.is(')', this.peek(2)) && this.peek(2).end === modifier.end + 5;
      if (set) {
        this.i += 3;
      }
      list.push(set ? `${word}(set)` : word);
      const group = VISIBILITY.has(word) ? (set ? 'set' : 'visibility') : word;
      if (seen.has(group)) {
        this.error(`Unexpected '${modifier.text}'`, modifier.start, modifier.end);
      }
      seen.add(group);
    }
    return list;
  }

  private type(property = false): ast.TypeNode {
    const start = this.t.start;
    const names: ast.Name[] = [];
    let simple = true;
    const atom = (): void => {
      if (this.is('(')) {
        // Parentheses hold one intersection, and only as a member of a union.
        this.error("Unexpected '('");
        this.next();
      }
      if (this.t.kind === 'name') {
        const name = this.name('class');
        const word = name.name.toLowerCase();
        if (!BUILTIN_TYPES.has(word)) {
          if (RESERVED.has(word)) {
            this.error(`Unexpected '${name.name}'`, name.start, name.end);
          }
          names.push(name);
        } else if (word === 'static' && property) {
          this.error("A property cannot have the type 'static'", name.start, name.end);
        }
      } else {
        this.error('Expected a type', this.prevEnd);
      }
    };
    // `&` before a variable or `...` marks a by-reference parameter, not an intersection.
    const and = (): boolean => this.is('&') && this.peek().kind !== 'var' && !this.is('...', this.peek()) && !this.is('&', this.peek());
    /** `A&B&C`, after its first name. */
    const intersection = (): void => {
      while (and()) {
        simple = false;
        this.next();
        atom();
      }
    };
    /** A member of a union: a name, or an intersection in parentheses. Answers whether it was the latter. */
    const member = (): boolean => {
      if (!this.eat('(')) {
        atom();
        return false;
      }
      simple = false;
      atom();
      if (!and()) {
        this.error("Expected '&'");
      }
      intersection();
      this.expect(')');
      return true;
    };
    if (this.castAt()) {
      // `(int)` is a cast wherever it stands, and a type is no place for one.
      this.error(`Unexpected '(${this.peek().text})'`);
    }
    const nullable = this.eat('?');
    const grouped = member();
    if (this.is('|')) {
      while (this.eat('|')) {
        simple = false;
        member();
      }
      if (and()) {
        this.error("Unexpected '&'");
      }
    } else if (grouped) {
      this.error("Expected '|'");
    } else {
      intersection();
      if (this.is('|')) {
        this.error("Unexpected '|'");
      }
    }
    if (nullable && !simple) {
      this.error("'?' goes with a single type; write '|null' in a union", start, this.prevEnd);
    }
    return this.node('Type', start, { text: this.src.slice(start, Math.max(this.prevEnd, start)), names });
  }

  private params(): ast.Param[] {
    const list: ast.Param[] = [];
    this.expect('(');
    while (!this.is(')') && !this.eof) {
      const start = this.t.start;
      const doc = this.t.doc;
      const attrs = this.attrs();
      const modifiers = this.modifiers(MEMBER_MODIFIERS);
      const type = this.t.kind === 'var' || this.is('&') || this.is('...') ? undefined : this.type();
      const byRef = this.eat('&');
      const variadic = this.eat('...');
      if (this.t.kind !== 'var') {
        this.error('Expected a parameter', this.prevEnd);
        break;
      }
      const name = this.variable();
      const fallback = this.eat('=') ? this.expr() : undefined;
      const hooks = this.is('{') ? this.hooks() : undefined;
      list.push(this.node('Param', start, { name, type, default: fallback, variadic, byRef, modifiers, hooks, doc, attrs: attrs.length > 0 ? attrs : undefined }));
      if (!this.eat(',')) {
        break;
      }
    }
    this.expect(')');
    return list;
  }

  private functionDecl(start: number, doc: string | undefined, attrs: ast.Attr[], modifiers: string[], method = false): ast.FunctionDecl {
    this.next();
    const byRef = this.eat('&') || undefined;
    // A method may be named anything; a function may not take a reserved word, `readonly` excepted.
    const name = this.ident(!method && !this.kw('readonly'));
    const params = this.params();
    const returnType = this.eat(':') ? this.type() : undefined;
    let body: ast.Stmt[] | undefined;
    if (this.is('{')) {
      body = this.outline ? this.skipBlock() : this.block();
    } else if (method) {
      this.semi();
    } else {
      // Only a method can be declared without a body.
      this.error("Expected '{'", this.prevEnd);
      this.eat(';');
    }
    return this.node('Function', start, { name, params, returnType, body, modifiers, attrs, doc, byRef });
  }

  /** `function (...) use (...) { }` or `fn (...) => expr`, with `static` already consumed. */
  private closure(start: number, modifiers: string[] = []): ast.FunctionDecl {
    const arrow = this.next().text.toLowerCase() === 'fn';
    const byRef = this.eat('&') || undefined;
    const params = this.params();
    let uses: ast.Variable[] | undefined;
    if (!arrow && this.eatKw('use')) {
      uses = [];
      this.expect('(');
      while (!this.is(')') && !this.eof) {
        this.eat('&');
        if (this.t.kind !== 'var') {
          break;
        }
        uses.push(this.variable());
        if (!this.eat(',')) {
          break;
        }
      }
      if (uses.length === 0) {
        this.error('Expected a variable', this.prevEnd);
      }
      this.expect(')');
    }
    const returnType = this.eat(':') ? this.type() : undefined;
    if (arrow) {
      this.expect('=>');
      // The body is any expression, `and`, `or` and `xor` included.
      return this.node('Function', start, { params, returnType, expr: this.expr(), modifiers, attrs: [], byRef });
    }
    return this.node('Function', start, { params, uses, returnType, body: this.block(), modifiers, attrs: [], byRef });
  }

  private classDecl(start: number, doc: string | undefined, attrs: ast.Attr[], anonymous?: { args: ast.Arg[] }): ast.ClassDecl {
    const modifiers = this.modifiers(new Set(['abstract', 'final', 'readonly']));
    const classKind = this.next().text.toLowerCase() as ast.ClassDecl['classKind'];
    let name: ast.Ident | undefined;
    if (!anonymous) {
      name = this.ident(true);
    } else if (this.is('(')) {
      anonymous.args = this.args();
    }
    if (modifiers.length > 0 && classKind !== 'class') {
      this.error(`'${modifiers[0]}' goes with a class, not with ${classKind === 'trait' ? 'a' : 'an'} ${classKind}`, start, this.prevEnd);
    }
    // What may follow the name depends on the kind: only an enum has a backing type, only a class or an enum implements.
    const unexpected = (allowed: boolean): void => {
      if (!allowed) {
        this.error(`Unexpected '${this.t.text}'`);
      }
    };
    let backing: ast.TypeNode | undefined;
    if (this.is(':')) {
      unexpected(classKind === 'enum');
      this.next();
      backing = this.type();
    }
    let parents: ast.Name[] = [];
    if (this.kw('extends')) {
      unexpected(classKind === 'class' || classKind === 'interface');
      this.next();
      parents = this.names();
      if (parents.length > 1 && classKind === 'class') {
        this.error('A class extends one class', parents[1].start, parents[1].end);
      }
    }
    let interfaces: ast.Name[] = [];
    if (this.kw('implements')) {
      unexpected(classKind === 'class' || classKind === 'enum');
      this.next();
      interfaces = this.names();
    }
    this.expect('{');
    const members: ast.ClassMember[] = [];
    while (!this.eof && !this.is('}')) {
      const before = this.i;
      const member = this.member();
      if (member) {
        members.push(member);
        if (member.kind === 'Function') {
          // A method has a body unless it is abstract or an interface's, and then it has none.
          const bodiless = classKind === 'interface' || member.modifiers.includes('abstract');
          if (bodiless !== (member.body === undefined)) {
            this.error(bodiless ? 'This method cannot have a body' : "Expected '{'", member.name?.start ?? member.start, member.name?.end);
          }
        } else if (member.kind === 'Case' && classKind !== 'enum') {
          this.error("Unexpected 'case'", member.start, member.start + 4);
        }
      } else if (this.i === before) {
        this.next();
      }
    }
    this.expect('}');
    return this.node('Class', start, { classKind, name, modifiers, extends: parents, implements: interfaces, members, attrs, doc, backing });
  }

  private member(): ast.ClassMember | undefined {
    const doc = this.t.doc;
    const start = this.t.start;
    const attrs = this.attrs();
    if (this.eatKw('use')) {
      const names = this.names();
      const rules: ast.TraitRule[] = [];
      if (this.eat('{')) {
        // `A::m insteadof B;` picks one trait's method; `m as protected n;` adds a name or changes visibility.
        while (!this.eof && !this.is('}')) {
          const ruleStart = this.t.start;
          const before = this.i;
          let trait: ast.Name | undefined;
          if (this.is('::', this.peek())) {
            trait = this.name('class');
            this.next();
          }
          const method = this.ident();
          let instead: ast.Name[] | undefined;
          let modifier: string | undefined;
          let alias: ast.Ident | undefined;
          if (this.eatKw('insteadof')) {
            instead = this.names();
          } else if (this.eatKw('as')) {
            // One modifier of any kind parses (`m as final;`); PHP's compiler refuses static, abstract and readonly.
            modifier = this.kw('public protected private static abstract final readonly') ? this.next().text.toLowerCase() : undefined;
            alias = this.t.kind === 'name' ? this.ident() : undefined;
          } else {
            this.error("Expected 'insteadof' or 'as'", this.prevEnd);
          }
          this.semi();
          rules.push(this.node('TraitRule', ruleStart, { trait, method, instead, modifier, alias }));
          if (this.i === before) {
            this.next();
          }
        }
        this.expect('}');
      } else {
        this.semi();
      }
      return this.node('TraitUse', start, { names, rules, doc });
    }
    if (this.kw('case') && this.peek().kind === 'name') {
      this.next();
      const name = this.ident();
      const value = this.eat('=') ? this.expr() : undefined;
      this.semi();
      return this.node('Case', start, { name, value, doc, attrs: attrs.length > 0 ? attrs : undefined });
    }
    const modifiers = this.modifiers(MEMBER_MODIFIERS);
    if (this.eatKw('const')) {
      const type = this.is('=', this.peek()) ? undefined : this.type();
      const items = this.constItems();
      this.semi();
      return this.node('Const', start, { modifiers, type, items, doc, attrs: attrs.length > 0 ? attrs : undefined });
    }
    if (this.kw('function')) {
      return this.functionDecl(start, doc, attrs, modifiers, true);
    }
    // A property is announced by a modifier, and `var` is one that stands alone.
    if (modifiers.length === 0 || (modifiers.length > 1 && modifiers.includes('var'))) {
      this.error('Expected a class member');
    }
    const type = this.t.kind === 'var' ? undefined : this.type(true);
    if (this.t.kind !== 'var') {
      this.error('Expected a class member');
      return undefined;
    }
    const items = this.varItems();
    let hooks: ast.FunctionDecl[] | undefined;
    if (this.is('{')) {
      hooks = this.hooks();
    } else {
      this.semi();
    }
    return this.node('Property', start, { modifiers, type, items, hooks, doc, attrs: attrs.length > 0 ? attrs : undefined });
  }


  /** The `{ get => ...; set(...) { ... } }` block of a property. */
  private hooks(): ast.FunctionDecl[] {
    const list: ast.FunctionDecl[] = [];
    this.expect('{');
    while (!this.eof && !this.is('}')) {
      const start = this.t.start;
      const before = this.i;
      const attrs = this.attrs();
      const modifiers = this.modifiers(MEMBER_MODIFIERS);
      const byRef = this.eat('&') || undefined;
      const name = this.ident();
      const params = this.is('(') ? this.params() : [];
      let body: ast.Stmt[] | undefined;
      let expr: ast.Expr | undefined;
      if (this.eat('=>')) {
        expr = this.expr();
        this.semi();
      } else if (this.is('{')) {
        body = this.outline ? this.skipBlock() : this.block();
      } else {
        this.semi();
      }
      list.push(this.node('Function', start, { name, params, body, expr, modifiers, attrs, byRef }));
      if (this.i === before) {
        this.next();
      }
    }
    this.expect('}');
    return list;
  }

  private varItems(): ast.VarItem[] {
    const items: ast.VarItem[] = [];
    while (this.t.kind === 'var') {
      const start = this.t.start;
      const name = this.variable();
      items.push(this.node('VarItem', start, { name, default: this.eat('=') ? this.expr() : undefined }));
      if (!this.eat(',')) {
        break;
      }
      if (this.t.kind !== 'var') {
        this.error('Expected a variable', this.prevEnd);
      }
    }
    return items;
  }

  private constItems(declared = false): ast.ConstItem[] {
    const items: ast.ConstItem[] = [];
    do {
      const start = this.t.start;
      const name = this.ident(declared);
      this.expect('=');
      items.push(this.node('ConstItem', start, { name, value: this.expr() }));
    } while (this.eat(','));
    return items;
  }

  // Expressions -------------------------------------------------------------

  /** Precedence climbing: binary operators at `min` or above are taken into the result. */
  expr(min = 0): ast.Expr {
    const depth = this.depth;
    const left = this.exprBody(min);
    this.depth = depth;
    return left;
  }

  private exprBody(min: number): ast.Expr {
    let left = this.unary();
    for (;;) {
      this.deepen(1);
      const t = this.t;
      const start = left.start;
      const op = t.kind === 'op' ? t.text : t.kind === 'name' ? t.text.toLowerCase() : '';
      if (t.kind === 'op' && ASSIGNMENT.has(op)) {
        // An assignment binds to the variable on its left wherever it appears: `!$a = f()`.
        // Nor to `$a++`, to `array(...)`, which only `[...]` and `list(...)` can stand in for, or to either with `+=`.
        // Nor to an assignment by reference, which a reference to a variable ends.
        // Nor to what a call returns, or to a member or an item of a constant or a literal.
        if (fixed(left) || (left.kind === 'Unary' && (left.op === '++' || left.op === '--')) || (left.kind === 'Assign' && left.byRef)
          || (left.kind === 'Array' && (op !== '=' || this.longArray(left))) || left.kind === 'Call' || temporary(left)) {
          this.error(`Unexpected '${op}'`);
        }
        this.pattern(left);
        this.next();
        const byRef = this.is('&');
        if (byRef) {
          // A reference is bound to one variable, not to a list of them, and by `=` alone.
          if (left.kind === 'Array' || op !== '=') {
            this.error("Unexpected '&'");
          }
          this.next();
        }
        if (byRef) {
          // The reference is to one variable or call, and whatever follows it applies to the assignment.
          const value = this.unary();
          this.needPlace(value, false);
          left = this.node('Assign', start, { op, target: left, value, byRef });
        } else {
          const value = this.expr(ASSIGN);
          left = this.node('Assign', start, { op, target: left, value });
        }
        continue;
      }
      if (t.kind === 'op' && op === '?' && min <= TERNARY) {
        this.next();
        const short = this.is(':');
        // A ternary in the condition of another without parentheses is refused as PHP compiles it, and not where it
        // folds the inner one away first: `compile.ts` says so.
        // Between `?` and `:` stands any expression, `and` and `or` included.
        const then = short ? undefined : this.expr();
        this.expect(':');
        const otherwise = this.expr(TERNARY + 1);
        left = this.node('Ternary', start, { cond: left, then, else: otherwise });
        continue;
      }
      const precedence = BINARY.get(op);
      if (precedence === undefined || precedence < min || (t.kind === 'name') !== /^[a-z]/.test(op)) {
        return left;
      }
      // Comparisons do not chain: `$a == $b == $c` needs parentheses.
      if ((precedence === EQUALITY || precedence === ORDER) && left.kind === 'Binary' && !left.paren && BINARY.get(left.op) === precedence) {
        this.error(`Unexpected '${t.text}'`);
      }
      this.next();
      const rightAssociative = op === '**' || op === '??';
      const right = op === 'instanceof' ? this.classReference() : this.expr(rightAssociative ? precedence : precedence + 1);
      left = this.node('Binary', start, { op, left, right });
      if (op === 'instanceof' && (this.is('(') || this.is('++') || this.is('--') || (this.t.kind === 'op' && ASSIGNMENT.has(this.t.text)))) {
        // What `instanceof` tests is no place, and is not called.
        this.error(`Unexpected '${this.t.text}'`);
      }
    }
  }

  private unary(): ast.Expr {
    this.deepen(NESTING);
    const expr = this.unaryBody();
    this.depth -= NESTING;
    return expr;
  }

  private unaryBody(): ast.Expr {
    const t = this.t;
    const start = t.start;
    const prefix = (op: string, operandMin: number): ast.Unary => {
      this.next();
      let run = 0;
      while (this.tokens[this.i + run].kind === 'op' && SIGNS.has(this.tokens[this.i + run].text)) {
        run++;
      }
      if (run > SIGN_RUN) {
        // A run this long is made, not written. Its first and last operators are kept, with the operand the whole run
        // would have taken, so that the tree is no deeper for it and what follows the run is still read.
        for (const end = this.i + run - 1; this.i < end; this.i++) {
          operandMin = Math.min(operandMin, this.t.text === '!' ? NOT_OPERAND : SIGN_OPERAND);
        }
      }
      const operand = this.expr(operandMin);
      return this.node('Unary', start, { op, operand });
    };
    if (t.kind === 'op') {
      switch (t.text) {
        case '!':
          return prefix('!', NOT_OPERAND);
        case '-': case '+': case '~': case '@':
          return prefix(t.text, SIGN_OPERAND);
        case '++': case '--': {
          this.next();
          const operand = this.unary();
          this.needPlace(operand);
          return this.node('Unary', start, { op: t.text, operand });
        }
        case '&': case '...': {
          // By-reference and spread markers, which only lead an array item, a `foreach` target or an argument.
          if (this.i !== this.patternAt) {
            this.error(`Unexpected '${t.text}'`);
          }
          this.next();
          const marked = this.unary();
          if (t.text === '&') {
            this.needPlace(marked);
          }
          return marked;
        }
        case '#[': {
          const attrs = this.attrs();
          const marked = this.unary();
          if (marked.kind === 'Function') {
            marked.attrs = attrs;
          }
          return marked;
        }
        case '(':
          if (this.castAt()) {
            if (this.peek().text.toLowerCase() === 'real') {
              this.error('The (real) cast has been removed; use (float)', start, this.peek(2).end);
            }
            this.i += 3;
            const type = this.tokens[this.i - 2].text.toLowerCase();
            const expr = this.expr(SIGN_OPERAND);
            return this.node('Cast', start, { type, expr });
          }
      }
    } else if (t.kind === 'name') {
      const word = t.text.toLowerCase();
      switch (word) {
        case 'new':
          return this.postfix(this.newExpr());
        case 'clone': {
          if (!this.is('(', this.peek())) {
            return prefix(word, SIGN_OPERAND);
          }
          // `clone($x, [...])` and `clone(...)` are calls; `clone ($x)->y` is still the operator.
          const at = this.i;
          const reported = this.errors.length;
          this.next();
          const args = this.args(false);
          const call =this.errors.length === reported
            && (args.length !== 1 || args[0].name !== undefined || args[0].value === undefined || this.is(',', this.tokens[this.i - 2]) || this.is('...', this.tokens[at + 2]));
          if (call) {
            return this.postfix(this.node('Call', start, { callee: this.node('Name', start, { name: t.text, as: 'function' }), argsStart: this.tokens[at + 1].start, args }));
          }
          this.i = at;
          this.errors.length = reported;
          return prefix(word, SIGN_OPERAND);
        }
        case 'print': case 'include': case 'include_once': case 'require': case 'require_once':
          return prefix(word, ASSIGN);
        case 'throw':
          return prefix(word, 0);
        case 'yield': {
          this.next();
          if (this.eatKw('from')) {
            return this.node('Unary', start, { op: 'yield from', operand: this.expr(ASSIGN) });
          }
          if ((this.t.kind === 'op' && !EXPR_START.has(this.t.text)) || this.t.kind === 'close' || this.eof) {
            return this.node('Unary', start, { op: word });
          }
          const value = this.expr(ASSIGN);
          return this.eat('=>')
            ? this.node('Unary', start, { op: word, key: value, operand: this.expr(ASSIGN) })
            : this.node('Unary', start, { op: word, operand: value });
        }
        case 'static':
          // A closure is called or asked for a member only inside parentheses.
          if (this.kw('function fn', this.peek())) {
            this.next();
            return this.closure(start, ['static']);
          }
          break;
        case 'function': case 'fn':
          return this.closure(start);
        case 'match':
          if (this.is('(', this.peek())) {
            return this.matchExpr();
          }
      }
    }
    return this.postfix(this.primary());
  }

  private primary(): ast.Expr {
    const t = this.t;
    const start = t.start;
    switch (t.kind) {
      case 'var':
        return this.variable();
      case 'int': case 'float':
        // A leading 0 makes an integer octal, where 8 and 9 are not digits.
        if (t.kind === 'int' && t.text.charCodeAt(0) === 48 && /^0[\d_]*[89]/.test(t.text)) {
          this.error('Invalid numeric literal');
        }
        this.next();
        return this.node('Literal', start, { type: t.kind });
      case 'string':
        if (t.error) {
          this.error(t.error);
        } else if (t.text.includes('\\u{')) {
          this.unicodeEscapes(t);
        }
        this.next();
        return this.node('Literal', start, { type: 'string', parts: this.interpolated(t) });
      case 'name': {
        const at = this.i;
        this.next();
        const word = t.text.toLowerCase();
        if (word === 'true' || word === 'false' || word === 'null') {
          return this.node('Literal', start, { type: word === 'null' ? 'null' : 'bool' });
        }
        if ((word === 'array' || word === 'list') && this.is('(')) {
          const pattern = at === this.patternAt;
          if (this.castAt(CAST_TOKENS)) {
            this.error(`Unexpected '(${this.peek().text})'`);
          }
          const literal = this.arrayLiteral(start, ')');
          if (word === 'list' && !pattern && !this.is('=')) {
            this.error("Expected '='", this.prevEnd);
          }
          return literal;
        }
        if (RESERVED.has(word) && !(word === 'static' ? this.is('::') : CALLED.has(word) && (this.is('(') || word === 'exit' || word === 'die'))) {
          this.error(`Unexpected '${t.text}'`, start, t.end);
        }
        return this.node('Name', start, { name: t.text, as: 'const' });
      }
      case 'op':
        if (t.text === '[') {
          return this.arrayLiteral(start, ']');
        }
        if (t.text === '(') {
          const inner = this.paren();
          inner.paren = true;
          return inner;
        }
        if (t.text === '$') {
          this.next();
          if (!this.eat('{')) {
            if (this.t.kind !== 'var' && !this.is('$')) {
              this.error('Expected a variable name', this.prevEnd);
              return this.node('Variable', start, { name: '' });
            }
            this.deepen(NESTING);
            const inner = this.primary();
            this.depth -= NESTING;
            return this.node('Variable', start, { name: '', expr: inner });
          }
          const expr = this.expr();
          this.expect('}');
          return this.node('Variable', start, { name: '', expr });
        }
    }
    this.error(this.eof ? 'Unexpected end of file' : `Unexpected '${t.text}'`);
    return this.node('Missing', this.prevEnd, {});
  }

  /** Member access, calls, indexing and `++`/`--` after an expression. `calls` is off for the class of a `new`. */
  private postfix(expr: ast.Expr, calls = true): ast.Expr {
    const depth = this.depth;
    const result = this.postfixBody(expr, calls);
    this.depth = depth;
    return result;
  }

  private postfixBody(expr: ast.Expr, calls: boolean): ast.Expr {
    for (;;) {
      this.deepen(1);
      const t = this.t;
      const start = expr.start;
      if (t.kind !== 'op') {
        return expr;
      }
      if (!expr.paren && NUMBER_STOPS.has(t.text) && (expr.kind === 'Literal'
        ? expr.type === 'int' || expr.type === 'float' || this.src.startsWith('<<<', expr.start)
        : expr.kind === 'Name' && MAGIC.has(expr.name.toLowerCase()) && (t.text === '(' || t.text === '::'))) {
        // A number or a heredoc is not indexed, called or asked for a member; a magic constant is neither called nor a class.
        this.error(`Unexpected '${t.text}'`);
      }
      if (t.text !== '(' && expr.kind === 'Name' && !expr.paren && (expr.name.toLowerCase() === 'exit' || expr.name.toLowerCase() === 'die')) {
        // A bare `exit` ends there.
        return expr;
      }
      switch (t.text) {
        case '[': {
          this.next();
          const index = this.is(']') ? undefined : this.expr();
          this.expect(']');
          expr = this.node('Index', start, { object: expr, index });
          break;
        }
        case '->': case '?->': case '::': {
          this.next();
          const opEnd = t.end;
          let name: ast.Ident | ast.Expr;
          let braced = false;
          if (this.t.kind === 'name') {
            if (this.t.text.includes('\\')) {
              this.error(`Unexpected '${this.t.text}'`);
            }
            name = this.ident();
          } else if (this.t.kind === 'var') {
            name = this.variable();
          } else if (this.is('$')) {
            // `A::$$name`, `A::${expr}`, `$a->$$name`
            name = this.primary();
          } else if (this.eat('{')) {
            name = this.expr();
            this.expect('}');
            braced = true;
          } else {
            this.error('Expected a member name', opEnd);
            name = this.node('Ident', opEnd, { name: '' });
          }
          if (t.text !== '::') {
            expr = this.node('Member', start, { object: expr, name, opEnd });
          } else {
            // `(A)::$b` takes the class's name from the constant `A`.
            if (expr.kind === 'Name' && !expr.paren) {
              expr.as = 'class';
            }
            expr = this.node('Static', start, braced ? { class: expr, member: name, opEnd, braced } : { class: expr, member: name, opEnd });
          }
          break;
        }
        case '(':
          if (!calls) {
            return expr;
          }
          if (expr.kind === 'Name' && !expr.paren) {
            expr.as = 'function';
          }
          // An argument may hold a closure with statements of its own, so where this one began is asked first.
          const leads = start === this.statementAt;
          expr = this.node('Call', start, { callee: expr, argsStart: t.start, args: this.args() });
          if (expr.callee.kind === 'Name' && expr.callee.name.toLowerCase() === 'unset') {
            if (!leads) {
              this.error("Unexpected 'unset'", start, start + 5);
            }
            for (const arg of expr.args) {
              if (arg.value) {
                this.needPlace(arg.value);
              }
            }
          }
          if (expr.callee.kind === 'Name' && !expr.callee.paren && NEEDS_ARGUMENT.has(expr.callee.name.toLowerCase())) {
            const spread = expr.args.find((arg) => arg.spread);
            const named = expr.args.find((arg) => arg.name);
            // `empty` and `eval` take one expression and no comma; `isset` and `unset` take a list that may end in one.
            const one = /^e/i.test(expr.callee.name);
            if (expr.args.length === 0) {
              this.error("Unexpected ')'", this.prevEnd - 1);
            } else if (spread) {
              this.error("Unexpected '...'", spread.start, spread.start + 3);
            } else if (named) {
              this.error("Unexpected ':'", named.name!.end);
            } else if (one && (expr.args.length > 1 || this.is(',', this.tokens[this.i - 2]))) {
              this.error("Unexpected ','", expr.args[0].end);
            }
          }
          if (expr.callee.kind === 'Name' && !expr.callee.paren && CONSTRUCTS.has(expr.callee.name.toLowerCase())) {
            // `isset(...)`, `exit(...)` and their kind are no calls: nothing is called, indexed or asked for a member after them.
            return expr;
          }
          break;
        case '++': case '--':
          // Nothing continues `$a++`: it is a value, no longer a place.
          this.needPlace(expr);
          this.next();
          return this.node('Unary', start, { op: t.text, operand: expr });
        default:
          return expr;
      }
    }
  }

  /** The arguments of a call. Those of `clone(...)` are not held to their order: inside `assert()` PHP accepts any. */
  private args(ordered = true): ast.Arg[] {
    const list: ast.Arg[] = [];
    this.expect('(');
    let named = false;
    let spread = false;
    while (!this.is(')') && !this.eof) {
      const start = this.t.start;
      if (list.length === 0 && this.is('...') && this.is(')', this.peek())) {
        // `f(...)` makes a closure of f and passes nothing.
        this.next();
        list.push(this.node('Arg', start, {}));
      } else if (this.t.kind === 'name' && !this.t.text.includes('\\') && this.is(':', this.peek())) {
        const name = this.ident();
        this.next();
        named = true;
        list.push(this.node('Arg', start, { name, value: this.expr() }));
      } else {
        // An argument may be spread, though not passed by reference from here.
        const spreads = this.is('...');
        if (ordered && (named || (spread && !spreads))) {
          // Arguments by position come first, then spread ones, then named ones.
          this.error(named ? 'Expected a named argument' : "Expected '...'");
        }
        spread ||= spreads;
        this.patternAt = spreads ? this.i : -1;
        list.push(this.node('Arg', start, { value: this.expr(), spread: spreads || undefined }));
      }
      if (!this.eat(',')) {
        break;
      }
    }
    this.expect(')');
    return list;
  }

  private arrayLiteral(start: number, close: string): ast.ArrayLiteral {
    this.next();
    const items: ast.Item[] = [];
    let hole: number | undefined;
    while (!this.is(close) && !this.eof) {
      if (this.is(',')) {
        hole ??= this.t.start;
        this.next();
        continue;
      }
      const itemStart = this.t.start;
      let key: ast.Expr | undefined;
      this.patternAt = this.i;
      const spread = this.is('...') || undefined;
      const reported = this.errors.length;
      let byRef = this.is('&') || undefined;
      let value = this.expr();
      if ((byRef || spread) && this.is('=>') && this.errors.length === reported) {
        this.error("Unexpected '=>'");
      }
      if (this.eat('=>')) {
        key = value;
        if (this.is('...') && this.errors.length === reported) {
          // What is spread brings its own keys.
          this.error("Unexpected '...'");
        }
        this.patternAt = this.i;
        byRef = this.is('&') || undefined;
        value = this.expr();
      }
      if (byRef && this.errors.length === reported) {
        // `&` takes a place and nothing more: no operator follows it.
        this.needPlace(value);
      }
      items.push(this.node('Item', itemStart, { key, value, spread, byRef }));
      if (!this.eat(',')) {
        break;
      }
    }
    this.expect(close);
    const array = this.node('Array', start, { items });
    if (hole !== undefined) {
      this.holes.set(array, hole);
    }
    return array;
  }

  /**
   * Checks an array that is assigned into. Each item is a place or another such
   * array, and there is one at least. Only here may an item be left out:
   * `[, $second] = $pair`.
   */
  private pattern(expr: ast.Expr): void {
    if (expr.kind !== 'Array') {
      return;
    }
    const hole = this.holes.get(expr);
    this.holes.delete(expr);
    if (expr.items.length === 0) {
      this.error('Expected a variable', expr.start, expr.end);
    }
    // Items are taken by position or by key, not both, and only a position can be skipped.
    const keyed = expr.items.find((item) => item.key);
    const unkeyed = expr.items.find((item) => !item.key);
    if (keyed && unkeyed) {
      const second = keyed.start < unkeyed.start ? unkeyed : keyed;
      this.error(second.key ? 'Unexpected key' : 'Expected a key', second.start, second.end);
    } else if (keyed && hole !== undefined) {
      this.error("Unexpected ','", hole, hole + 1);
    }
    for (const { value } of expr.items) {
      if (value.kind === 'Array' && !this.longArray(value)) {
        this.pattern(value);
      } else {
        this.needPlace(value);
      }
    }
  }

  private newExpr(): ast.New {
    const start = this.next().start;
    const attrs = this.attrs();
    if (this.kw('class') || (this.kw('readonly final') && this.kw('class readonly final', this.peek()))) {
      const anonymous = { args: [] as ast.Arg[] };
      const decl = this.classDecl(this.t.start, undefined, attrs, anonymous);
      return this.node('New', start, { class: decl, args: anonymous.args });
    }
    const named = this.t.kind === 'name' || this.is('(');
    const target = this.classReference();
    const argsStart = this.is('(') ? this.t.start : undefined;
    if (named && argsStart === undefined && target.kind !== 'Static' && (this.is('->') || this.is('?->') || this.is('['))) {
      // Without its parentheses a `new` cannot be continued: `new A()->b`, not `new A->b`.
      this.error(`Unexpected '${this.t.text}'`);
    }
    const args = argsStart === undefined ? [] : this.args();
    if (args.length === 1 && !args[0].value) {
      // `new A(...)` would be a closure of a constructor, and there is none.
      this.error("Unexpected '...'", args[0].start, args[0].end);
    }
    return this.node('New', start, { class: target, argsStart, args });
  }

  /**
   * The class `new` makes or `instanceof` tests: a name, a variable with what may follow it but a call, or an
   * expression in parentheses. `A::$b` reads the name from a static property; a constant or a method cannot supply one.
   */
  private classReference(): ast.Expr {
    if (this.t.kind === 'name') {
      if (!this.kw('static') && (RESERVED.has(this.t.text.toLowerCase()) || MAGIC.has(this.t.text.toLowerCase()))) {
        this.error(`Unexpected '${this.t.text}'`);
      }
      const target = this.name('class');
      if (!this.is('::')) {
        return target;
      }
      if (this.peek().kind !== 'var' && !this.is('$', this.peek())) {
        this.error('Expected a variable', this.t.end);
      }
      return this.postfix(target, false);
    }
    if (this.is('(')) {
      // `new (A)` takes the class name from the value of the constant A.
      const target = this.paren();
      target.paren = true;
      return target;
    }
    if (this.t.kind !== 'var' && !this.is('$')) {
      this.error(this.eof ? 'Unexpected end of file' : `Unexpected '${this.t.text}'`);
    }
    const target = this.postfix(this.primary(), false);
    // Of a variable, an item, a property or a static property, not a constant and not `$a++`.
    for (let at = target; ; at = at.kind === 'Static' ? at.class : (at as ast.Index | ast.Member).object) {
      if ((at.kind === 'Static' && (at.member.kind !== 'Variable' || at.braced)) || at.kind === 'Unary') {
        this.error('Expected a variable', at.kind === 'Unary' ? at.end - 2 : at.member.start, at.end);
        break;
      }
      if (at.kind !== 'Static' && at.kind !== 'Index' && at.kind !== 'Member') {
        break;
      }
    }
    return target;
  }

  private matchExpr(): ast.Match {
    const start = this.next().start;
    const subject = this.paren();
    const arms: ast.Arm[] = [];
    this.expect('{');
    while (!this.is('}') && !this.eof) {
      const armStart = this.t.start;
      const conds: ast.Expr[] = [];
      if (this.kw('default') && (this.is('=>', this.peek()) || this.is(',', this.peek()))) {
        this.next();
        this.eat(',');
      } else {
        do {
          // A comma may trail the conditions; there is at least one.
          if (this.is('=>') && conds.length > 0) {
            break;
          }
          conds.push(this.expr());
        } while (this.eat(','));
      }
      this.expect('=>');
      arms.push(this.node('Arm', armStart, { conds, body: this.expr() }));
      if (!this.eat(',')) {
        break;
      }
    }
    this.expect('}');
    return this.node('Match', start, { subject, arms });
  }

  /** Reports a `\u{...}` escape that is not a code point, in a string that reads escapes. */
  private unicodeEscapes(token: Token): void {
    const { text, start, end } = token;
    if (text[0] === "'" || /^<<<[ \t]*'/.test(text)) {
      return;
    }
    for (let i = start + 1; i < end; i++) {
      const c = this.src[i];
      if ((c === '{' && this.src[i + 1] === '$') || (c === '$' && this.src[i + 1] === '{')) {
        i = skipBraces(this.src, c === '{' ? i : i + 1, end) - 1;
      } else if (c === '\\') {
        i++;
        // `\u{$x}` is `\u` and then an interpolated variable.
        if (this.src[i] === 'u' && this.src[i + 1] === '{' && this.src[i + 2] !== '$') {
          const digits = /[\da-fA-F]*/y;
          digits.lastIndex = i + 2;
          const hex = digits.exec(this.src)![0];
          const stop = i + 2 + hex.length;
          if (hex.length === 0 || this.src[stop] !== '}' || parseInt(hex, 16) > 0x10ffff) {
            this.error('Invalid Unicode escape: \\u{...} takes a code point in hexadecimal, at most 10FFFF', i - 1, Math.min(stop + 1, end));
          }
        }
      }
    }
  }

  /** The variables and `{$...}` expressions inside a double-quoted string, heredoc or backtick string. */
  private interpolated(token: Token): ast.Expr[] | undefined {
    const { text, start, end } = token;
    if (text[0] === "'" || /^<<<[ \t]*'/.test(text) || !text.includes('$')) {
      return undefined;
    }
    // What is in the braces is code like any other, so its errors are the file's.
    const sub = (from: number, to: number, bracketed = false): ast.Expr => {
      const parser = new Parser(this.src, lex(this.src, from, to, true));
      // A string inside the braces of a string is one level deeper, however many parsers it takes.
      parser.depth = this.depth;
      parser.deepen(NESTING);
      if (bracketed) {
        parser.expect('[');
      }
      const expr = parser.expr();
      if (bracketed) {
        parser.expect(']');
      }
      if (!parser.eof) {
        parser.error(`Unexpected '${parser.t.text}'`);
      }
      for (const err of parser.errors) {
        this.errors.push(err);
      }
      return expr;
    };
    const parts: ast.Expr[] = [];
    const simple = /\$[A-Za-z_]\w*(?:->[A-Za-z_]\w*)?/y;
    for (let i = start + 1; i < end; i++) {
      const c = this.src[i];
      if (c === '\\') {
        i++;
      } else if (c === '{' && this.src[i + 1] === '$') {
        const close = skipBraces(this.src, i, end);
        parts.push(sub(i + 1, close - 1));
        i = close - 1;
      } else if (c === '$' && this.src[i + 1] === '{') {
        // `${name}` is the variable $name and `${name[...]}` an element of it, the name hard against the brace.
        // Anything else in the braces is an expression naming the variable. PHP deprecates all three.
        const close = skipBraces(this.src, i + 1, end);
        const name = /[A-Za-z_\x80-\uffff][\w\x80-\uffff]*/y;
        name.lastIndex = i + 2;
        const found = name.exec(this.src)?.[0];
        const at = i + 2 + (found?.length ?? 0);
        if (found && at < close && (this.src[at] === '[' || at === close - 1)) {
          // The span is the bare name, so a rename writes no `$` into the braces.
          const variable: ast.Variable = { kind: 'Variable', start: i + 2, end: at, name: `$${found}`, dollarBrace: true };
          parts.push(at === close - 1 ? variable : { kind: 'Index', start: i + 2, end: close - 1, object: variable, index: sub(at, close - 1, true) });
        } else {
          parts.push({ kind: 'Variable', start: i, end: close, name: '', expr: sub(i + 2, close - 1), dollarBrace: true });
        }
        i = close - 1;
      } else if (c === '$') {
        simple.lastIndex = i;
        const found = simple.exec(this.src);
        if (found) {
          const quote = this.src[i + found[0].length + 1];
          if (!found[0].includes('->') && this.src[i + found[0].length] === '[' && (quote === "'" || quote === '"')) {
            // "$a['key']" is not PHP: the key is bare here, or the whole thing goes in braces.
            this.error("A quoted key needs braces: {$a['key']}", i + found[0].length + 1, i + found[0].length + 2);
          } else if (!found[0].includes('->') && this.src[i + found[0].length] === '[') {
            // A key written without braces is one name, variable or whole number, hard against the brackets.
            const at = i + found[0].length + 1;
            const rest = this.src.slice(at, at + 80);
            const key = /^(?:-?\d\w*|\$?[A-Za-z_]\w*)/.exec(rest)?.[0];
            const number = key !== undefined && /^-?\d/.test(key);
            const after = rest.charCodeAt(key?.length ?? 0);
            if (key === undefined ? /^[\]\s-]/.test(rest) : number && !/^-?(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*)$/.test(key)) {
              this.error('Expected a name, a variable or a whole number', at, at + 1);
            } else if (key !== undefined && after !== 93 /* ] */ && after < 128) {
              this.error("Expected ']'", at + key.length, at + key.length + 1);
            }
          }
          parts.push(sub(i, i + found[0].length));
          i += found[0].length - 1;
        }
      }
    }
    return parts.length > 0 ? parts : undefined;
  }
}
