/** Quick fixes and refactorings: the edits that settle a problem the checks report, or rewrite code on request. Offsets in, edits out. */
import { pathAt, walk, type Assign, type Call, type ClassDecl, type FunctionDecl, type Match, type Node, type Property, type Switch, type Ternary, type Use } from './ast';
import { missingEnumCases, unimplemented, unreachable, unusedImports, unusedPrivates, type Import, type ProblemCode } from './checks';
import { lex } from './lexer';
import { openDoc, paramsEnd, paramType, stored, type Doc, type Service, type Span } from './service';
import { contextAt, importEdit, resolveName, resolveType, type NameContext, type Sym } from './symbols';

export interface Edit extends Span {
  text: string;
}

export interface Action {
  title: string;
  edits: Edit[];
  /** The problem this settles, so the editor can show it on the light bulb of that problem. */
  fixes?: ProblemCode;
  /** A fix for the whole file, offered in the Source Action menu as well. */
  wholeFile?: boolean;
  /** Something written on request, where nothing is wrong: offered under Refactor, not as a fix. An extraction moves code into a new name; an inline moves it back. */
  refactor?: 'rewrite' | 'extract' | 'inline';
  /** Sorts the imports: the editor's Organize Imports. */
  organize?: boolean;
  /** A new file to write beside this one, by its name there, before the edits are made. */
  created?: { name: string; text: string };
  /** A guess at what was meant: offered only where the problem it fixes is reported. */
  guess?: boolean;
  /** A class to write in a file of its own, where composer.json's PSR-4 map puts it; the editor works out where, and offers nothing when no map does. */
  declares?: { fqn: string; kind: 'class' | 'interface' | 'trait' };
  /** Whether this is the single unambiguous fix, enabling VS Code's Auto Fix (`isPreferred`). */
  preferred?: boolean;
  /** Offset in the post-edit document to trigger inline rename (`F2`) after applying an extract refactoring. */
  renameAt?: number;
}

/** How many single-letter edits, a swap of two neighbours counting as one, turn one name into the other, ignoring case. */
export function editDistance(a: string, b: string): number {
  a = a.toLowerCase();
  b = b.toLowerCase();
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

/**
 * The names close enough to `word` to be what was meant: one edit away for a name of up to five letters, two
 * for a longer one, nearest first and at most three. A name of fewer than three letters gets no guesses.
 */
export function closest<T>(word: string, candidates: Iterable<T>, nameOf: (candidate: T) => string): T[] {
  if (word.length < 3) {
    return [];
  }
  const most = word.length <= 5 ? 1 : 2;
  const near: { candidate: T; distance: number; name: string }[] = [];
  for (const candidate of candidates) {
    const name = nameOf(candidate);
    if (Math.abs(name.length - word.length) <= most && name.toLowerCase() !== word.toLowerCase()) {
      const distance = editDistance(word, name);
      if (distance <= most) {
        near.push({ candidate, distance, name });
      }
    }
  }
  return near.sort((x, y) => x.distance - y.distance || x.name.localeCompare(y.name)).slice(0, 3).map(({ candidate }) => candidate);
}

/** The operators that have an assigning form: `+` and `+=`. */
const COMPOUND = new Set(['+', '-', '*', '/', '.', '%', '**', '??', '|', '&', '^', '<<', '>>']);

/** The edit that takes a statement or declaration out, and its line with it when it has the line to itself. */
function cut(src: string, span: Span): Edit {
  const lineStart = src.lastIndexOf('\n', span.start - 1) + 1;
  const alone = src.slice(lineStart, span.start).trim() === '';
  const after = /^[ \t]*\r?\n/.exec(src.slice(span.end, span.end + 256));
  return { start: alone ? lineStart : span.start, end: alone && after ? span.end + after[0].length : span.end, text: '' };
}

/** The edits that take imports out of one `use` statement, or undefined when what is left would not be a statement. */
function removeFrom(doc: Doc, statement: Use, unused: Set<unknown>): Edit[] | undefined {
  const { src } = doc;
  const { items } = statement;
  if (items.every((item) => unused.has(item))) {
    return [cut(src, statement)];
  }
  // An item of a group may carry its own `function` or `const`, which goes with it.
  const segmentStart = (n: number): number => {
    const keyword = /(?<=[{,]\s*)(function|const)\s+$/i.exec(src.slice(statement.start, items[n].start));
    return items[n].start - (keyword ? keyword[0].length : 0);
  };
  const lastKept = items.findLastIndex((item) => !unused.has(item));
  const edits: Edit[] = items.flatMap((item, n) => (unused.has(item) && n < lastKept ? [{ start: segmentStart(n), end: segmentStart(n + 1), text: '' }] : []));
  if (lastKept < items.length - 1) {
    edits.push({ start: items[lastKept].end, end: items[items.length - 1].end, text: '' });
  }
  const left = edits.reduceRight((text, edit) => text.slice(0, edit.start - statement.start) + text.slice(edit.end - statement.start), src.slice(statement.start, statement.end));
  return /\{\s*\}/.test(left) ? undefined : edits;
}

function removeImports(doc: Doc, imports: Import[]): Edit[] {
  const unused = new Set<unknown>(imports.map(({ item }) => item));
  return [...new Set(imports.map(({ statement }) => statement))].flatMap((statement) => removeFrom(doc, statement, unused) ?? []);
}

/**
 * The edits that sort each run of `use` lines, classes first, then functions,
 * then constants, and take out the statements nothing uses. A run is
 * statements on lines of their own with nothing between them, so a comment
 * or a blank line keeps the groups either side of it apart.
 */
export function organizeImports(doc: Doc, knownUnused?: Import[]): Edit[] {
  const { src } = doc;
  const unused = new Set<unknown>((knownUnused ?? unusedImports(doc)).map(({ item }) => item));
  const text = (statement: Use): string => src.slice(statement.start, statement.end);
  const rank = (statement: Use): number => (/^use\s+function\b/i.test(text(statement)) ? 1 : /^use\s+const\b/i.test(text(statement)) ? 2 : 0);
  const edits: Edit[] = [];
  const organize = (run: Use[]): void => {
    const first = run[0];
    const last = run[run.length - 1];
    const lineStart = src.lastIndexOf('\n', first.start - 1) + 1;
    const indent = src.slice(lineStart, first.start);
    if (indent.trim() !== '') {
      return;
    }
    const seen = new Set<string>();
    const kept = run
      .filter((statement) => !statement.items.every((item) => unused.has(item)))
      .filter((statement) => {
        const key = text(statement).replace(/\s+/g, ' ').toLowerCase();
        if (seen.has(key)) {
          return false;
        }
        seen.add(key);
        return true;
      })
      .sort((a, b) => rank(a) - rank(b) || (text(a).toLowerCase() < text(b).toLowerCase() ? -1 : text(a).toLowerCase() > text(b).toLowerCase() ? 1 : 0));
    if (kept.length === 0) {
      const after = /^[ \t]*\r?\n/.exec(src.slice(last.end, last.end + 128));
      edits.push({ start: lineStart, end: after ? last.end + after[0].length : last.end, text: '' });
      return;
    }
    const joined = kept.map(text).join(eolOf(src) + indent);
    if (joined !== src.slice(first.start, last.end)) {
      edits.push({ start: first.start, end: last.end, text: joined });
    }
  };
  const bodies = [doc.program.body, ...doc.program.body.flatMap((stmt) => (stmt.kind === 'Namespace' && stmt.body ? [stmt.body] : []))];
  for (const body of bodies) {
    let run: Use[] = [];
    for (const stmt of [...body, undefined]) {
      const previous = run[run.length - 1];
      if (stmt?.kind === 'Use' && (!previous || /^[ \t]*\r?\n[ \t]*$/.test(src.slice(previous.end, stmt.start)))) {
        run.push(stmt);
        continue;
      }
      if (run.length > 0) {
        organize(run);
      }
      run = stmt?.kind === 'Use' ? [stmt] : [];
    }
  }
  return edits;
}

/** A type written in another file, as it is written here: short where the short name means the same class. */
function typeHere(text: string | undefined, from: NameContext, self: string | undefined, here: NameContext): string {
  const resolved = resolveType(text, from, self) ?? '';
  return resolved.replace(/\\[\w\\]+/g, (fqn) => {
    const short = fqn.slice(fqn.lastIndexOf('\\') + 1);
    return resolveName(here, short, 'class').toLowerCase() === fqn.slice(1).toLowerCase() ? short : fqn;
  });
}

/** The first line of a method that implements `method`, taken from its declaration. */
function header(declared: Doc, method: Sym, here: NameContext): string | undefined {
  const node = pathAt(declared.program, method.nameStart).findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function');
  if (!node || node.name?.start !== method.nameStart) {
    return undefined;
  }
  const from = contextAt(declared.info, node.start);
  const type = (text: string | undefined): string => typeHere(text, from, method.container, here);
  const modifiers = node.modifiers.filter((modifier) => modifier.toLowerCase() !== 'abstract');
  const visible = modifiers.some((modifier) => /^(public|protected|private)$/i.test(modifier)) ? modifiers : ['public', ...modifiers];
  const params = node.params.map((param) => {
    const value = param.default ? declared.src.slice(param.default.start, param.default.end) : undefined;
    const written = param.type ? type(param.type.text) : undefined;
    return `${written ? `${paramType(written, value)} ` : ''}${param.byRef ? '&' : ''}${param.variadic ? '...' : ''}${param.name.name}`
      + (value ? ` = ${value}` : '');
  });
  return `${visible.join(' ')} function ${method.name}(${params.join(', ')})${node.returnType ? `: ${type(node.returnType.text)}` : ''}`;
}

/** Where a class takes new methods, before its closing brace, and how to write one there. */
interface MemberSlot {
  /** A method as text, from its first line and the lines of its body. */
  method(header: string, body: string[]): string;
  insert(methods: string[]): Edit[];
}

function memberSlot(doc: Doc, node: ClassDecl): MemberSlot | undefined {
  const { src } = doc;
  const close = node.end - 1;
  if (src[close] !== '}') {
    return undefined;
  }
  const lineStart = src.lastIndexOf('\n', close - 1) + 1;
  const outer = /^[ \t]*/.exec(src.slice(lineStart, close))![0];
  // The indent of the first member, or four spaces in an empty class.
  const first = node.members[0];
  const memberIndent = first && /^[ \t]+$/.test(src.slice(src.lastIndexOf('\n', first.start - 1) + 1, first.start))
    ? src.slice(src.lastIndexOf('\n', first.start - 1) + 1, first.start) : `${outer}    `;
  const step = memberIndent.startsWith(outer) && memberIndent.length > outer.length ? memberIndent.slice(outer.length) : '    ';
  const eol = eolOf(src);
  // The closing brace keeps its line; a class written on one line gets one for it.
  const ownLine = src.slice(lineStart, close).trim() === '';
  const start = ownLine ? lineStart : close;
  const lead = (ownLine ? '' : eol) + (node.members.length > 0 ? eol : '');
  return {
    method: (line, body) => [line, '{', ...body.map((text) => step + text), '}'].map((text) => memberIndent + text + eol).join(''),
    insert: (methods) => [{ start, end: start, text: lead + methods.join(eol) + (ownLine ? '' : outer) }],
  };
}

const eolOf = (src: string): string => (src.includes('\r\n') ? '\r\n' : '\n');

/**
 * The parameters a new function takes for a call: each named after its argument where the argument is a named one or a
 * variable, else `$arg1`, `$arg2`, and typed by the argument where PHP can enforce the type.
 */
function paramsFor(service: Service, doc: Doc, call: Call): string {
  const taken = new Set<string>();
  return call.args.map((arg, n) => {
    const value = arg.value;
    const wanted = arg.name ? `$${arg.name.name}` : value?.kind === 'Variable' && /^\$\w+$/.test(value.name) && value.name !== '$this' ? value.name : `$arg${n + 1}`;
    let name = wanted;
    for (let more = 2; taken.has(name.toLowerCase()); more++) {
      name = `${wanted}${more}`;
    }
    taken.add(name.toLowerCase());
    const type = value && !arg.spread ? service.typeOf(doc, value) : undefined;
    const declared = type ? service.declarable(doc, type, call.start)?.slice(2) : undefined;
    const usable = declared && !/\b(void|never|static|null|false|true)\b/.test(declared) ? `${declared} ` : '';
    return `${usable}${arg.spread ? '...' : ''}${name}`;
  }).join(', ');
}

const NOT_YET = "throw new \\LogicException('Not implemented.');";

/**
 * `$this->name()`, `self::name()` or `static::name()` called in a class that has no method by the name, or `name()` called
 * where no function by it is declared: the method, private and static as the call needs, or the function at the end of a
 * file that is all PHP, with a body that says it is not written yet.
 */
function createMissing(service: Service, doc: Doc, path: Node[]): Action[] {
  const [node, callee, call] = [path[path.length - 1], path[path.length - 2], path[path.length - 3]];
  if (node.kind === 'Name' && node.as === 'function' && !node.name.includes('\\') && callee?.kind === 'Call' && callee.callee === node && !callee.paren) {
    const tokens = lex(doc.src);
    const last = tokens[tokens.length - 2];
    const braced = doc.program.body.some((stmt) => stmt.kind === 'Namespace' && stmt.body);
    if (service.resolve(doc, path) || braced || !last || last.kind === 'html' || last.kind === 'close') {
      return [];
    }
    const eol = eolOf(doc.src);
    const end = doc.src.length;
    const lead = doc.src.endsWith('\n') ? eol : eol + eol;
    const text = `${lead}function ${node.name}(${paramsFor(service, doc, callee)})${eol}{${eol}    ${NOT_YET}${eol}}${eol}`;
    return [{ title: `Create function '${node.name}()'`, edits: [{ start: end, end, text }], fixes: 'undefined-function' }];
  }
  const viaThis = callee?.kind === 'Member' && callee.name === node && callee.object.kind === 'Variable' && callee.object.name === '$this';
  const viaClass = callee?.kind === 'Static' && callee.member === node && callee.class.kind === 'Name' && /^(self|static)$/i.test(callee.class.name);
  const cls = path.findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
  const fn = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function');
  const owner = cls?.name && doc.info.byStart.get(cls.name.start);
  const slot = cls && cls.classKind !== 'interface' ? memberSlot(doc, cls) : undefined;
  if (node.kind !== 'Ident' || call?.kind !== 'Call' || call.callee !== callee || callee.paren || (!viaThis && !viaClass) || !owner || !slot || !fn || !cls!.members.includes(fn)
    || service.index.member(owner.fqn, ['method'], node.name)) {
    return [];
  }
  const isStatic = viaClass || fn.modifiers.some((modifier) => /^static$/i.test(modifier));
  const header = `private ${isStatic ? 'static ' : ''}function ${node.name}(${paramsFor(service, doc, call)})`;
  return [{ title: `Create method '${node.name}()'`, edits: slot.insert([slot.method(header, [NOT_YET])]), fixes: 'undefined-method' }];
}

/** Method bodies for everything a class must still implement. */
async function implement(doc: Doc, node: ClassDecl, methods: Sym[], load: (uri: string) => Promise<Doc | undefined>): Promise<Edit[]> {
  const slot = memberSlot(doc, node);
  const here = contextAt(doc.info, node.start);
  const blocks: string[] = [];
  for (const method of methods) {
    const declared = method.uri === doc.uri ? doc : await load(method.uri);
    const line = declared && header(declared, method, here);
    if (!line || !slot) {
      return [];
    }
    blocks.push(slot.method(line, ["throw new \\LogicException('Not implemented.');"]));
  }
  return slot?.insert(blocks) ?? [];
}

/** What can be written for the class, property or function under the selection: a constructor, accessors, a doc comment. */
function generate(doc: Doc, path: Node[], touches: (span: Span) => boolean): Action[] {
  const out: Action[] = [];
  const cls = path.findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
  const slot = cls && (cls.classKind === 'class' || cls.classKind === 'trait') ? memberSlot(doc, cls) : undefined;
  if (cls && slot) {
    const has = (name: string): boolean => cls.members.some((member) => member.kind === 'Function' && member.name?.name.toLowerCase() === name.toLowerCase());
    const properties = cls.members.flatMap((member) => (member.kind === 'Property' && !member.hooks && !member.modifiers.some((modifier) => /^static$/i.test(modifier))
      ? member.items.map((item) => ({ item, name: item.name.name.slice(1), type: member.type ? `${member.type.text} ` : '', returns: member.type ? `: ${member.type.text}` : '', member }))
      : []));
    if (cls.name && touches(cls.name) && cls.classKind === 'class' && properties.length > 0 && !has('__construct')) {
      const params = properties.map(({ type, name }) => `${type}$${name}`).join(', ');
      const text = slot.method(`public function __construct(${params})`, properties.map(({ name }) => `$this->${name} = $${name};`));
      out.push({ title: 'Generate constructor', edits: slot.insert([text]), refactor: 'rewrite' });
    }
    for (const { item, name, type, returns, member } of properties.filter(({ item }) => touches(item.name))) {
      const suffix = name.replace(/(?:^|_+)([a-zA-Z0-9])/g, (_, letter: string) => letter.toUpperCase());
      const fixed = [...member.modifiers, ...cls.modifiers].some((modifier) => /^readonly$/i.test(modifier));
      const getter = has(`get${suffix}`) ? undefined : slot.method(`public function get${suffix}()${returns}`, [`return $this->${name};`]);
      const setter = fixed || has(`set${suffix}`) ? undefined : slot.method(`public function set${suffix}(${type}$${name}): void`, [`$this->${name} = $${name};`]);
      const offer = (title: string, methods: (string | undefined)[]): void => {
        if (methods.every((method) => method !== undefined)) {
          out.push({ title: `${title} for ${item.name.name}`, edits: slot.insert(methods as string[]), refactor: 'rewrite' });
        }
      };
      offer('Generate getter', [getter]);
      offer('Generate setter', [setter]);
      offer('Generate getter and setter', [getter, setter]);
    }
  }

  const fn = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function');
  if (fn?.name && touches(fn.name) && !fn.doc) {
    const { src } = doc;
    const start = Math.min(fn.start, ...fn.attrs.map((attr) => attr.start));
    const lineStart = src.lastIndexOf('\n', start - 1) + 1;
    const indent = src.slice(lineStart, start);
    if (indent.trim() === '') {
      const tags = [
        ...fn.params.map((param) => `@param ${param.type ? `${param.type.text} ` : ''}${param.variadic ? '...' : ''}${param.name.name}`),
        ...(fn.returnType && !/^(void|never)$/i.test(fn.returnType.text) ? [`@return ${fn.returnType.text}`] : []),
      ];
      const lines = ['/**', ...(tags.length > 0 ? tags.map((tag) => ` * ${tag}`) : [' *']), ' */'];
      out.push({ title: 'Add doc comment', edits: [{ start: lineStart, end: lineStart, text: lines.map((line) => indent + line + eolOf(src)).join('') }], refactor: 'rewrite' });
    }
  }
  return out;
}

/**
 * A constructor parameter written to a property of the same name in the
 * constructor's first statements, made a promoted property. Offered only
 * where the result means the same: the property has no default, no hooks and
 * one name, the assignment comes before anything else the constructor does,
 * and the types agree.
 */
function promote(doc: Doc, cls: ClassDecl, touches: (span: Span) => boolean): Action[] {
  const ctor = cls.members.find((member): member is FunctionDecl => member.kind === 'Function' && member.name?.name.toLowerCase() === '__construct');
  if (!ctor?.body || cls.classKind === 'interface') {
    return [];
  }
  const param = ctor.params.find((candidate) => touches(candidate.name));
  const onCtor = ctor.name !== undefined && touches(ctor.name);
  if (!param && !onCtor) {
    return [];
  }
  // PHP keeps properties in the order they are declared, a constructor's promoted ones where the constructor is, and
  // `var_dump`, `json_encode` and `(array)` show that order: it must not change.
  type Param = FunctionDecl['params'][number];
  const order = (promoted: (candidate: Param) => boolean, skip: Set<Property>): string[] => cls.members.flatMap((member) =>
    member === ctor ? ctor.params.filter(promoted).map((each) => each.name.name)
      : member.kind === 'Property' && !skip.has(member) ? member.items.map((item) => item.name.name) : []);
  // Only `$this->a = $a;` statements may come before the one that is folded in, so nothing reads the property first.
  const assigns = (stmt: Node): string | undefined => {
    const expr = stmt.kind === 'Simple' && stmt.keyword === 'expr' ? stmt.exprs[0] : undefined;
    return expr?.kind === 'Assign' && expr.op === '=' && expr.target.kind === 'Member' && expr.target.object.kind === 'Variable' && expr.target.object.name === '$this'
      && expr.target.name.kind === 'Ident' && expr.value.kind === 'Variable' && `$${expr.target.name.name}` === expr.value.name ? expr.target.name.name : undefined;
  };
  const matchOf = (candidate: Param): { param: Param; property: Property; at: number } | undefined => {
    if (candidate.modifiers.length > 0 || candidate.variadic || candidate.byRef || candidate.attrs?.length) {
      return undefined;
    }
    const property = cls.members.find((member): member is Property => member.kind === 'Property' && member.items.some((item) => item.name.name === candidate.name.name));
    if (!property || property.items.length !== 1 || property.items[0].default || property.hooks || property.attrs?.length
      || property.modifiers.some((modifier) => /^(static|var|abstract)$/i.test(modifier))
      || (candidate.type && (property.type?.text ?? '') !== candidate.type.text)) {
      return undefined;
    }
    const at = ctor.body!.findIndex((stmt) => assigns(stmt) === candidate.name.name.slice(1));
    if (at < 0 || ctor.body!.slice(0, at).some((stmt) => !assigns(stmt))) {
      return undefined;
    }
    return { param: candidate, property, at };
  };
  const before = order((each) => each.modifiers.length > 0, new Set());
  const out: Action[] = [];
  if (param) {
    const one = matchOf(param);
    if (one && before.join(' ') === order((each) => each.modifiers.length > 0 || each === one.param, new Set([one.property])).join(' ')) {
      const type = one.param.type || !one.property.type ? '' : `${one.property.type.text} `;
      out.push({
        title: `Promote ${one.param.name.name} to a constructor property`,
        edits: [{ start: one.param.start, end: one.param.start, text: `${one.property.modifiers.join(' ')} ${type}` }, cut(doc.src, one.property), cut(doc.src, ctor.body[one.at])],
        refactor: 'rewrite',
      });
    }
  }
  const all = ctor.params.map(matchOf).filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);
  if (all.length >= 2) {
    const promotedSet = new Set(all.map((entry) => entry.param));
    const skippedProps = new Set(all.map((entry) => entry.property));
    if (before.join(' ') === order((each) => each.modifiers.length > 0 || promotedSet.has(each), skippedProps).join(' ')) {
      const edits: Edit[] = [];
      for (const entry of all) {
        const type = entry.param.type || !entry.property.type ? '' : `${entry.property.type.text} `;
        edits.push({ start: entry.param.start, end: entry.param.start, text: `${entry.property.modifiers.join(' ')} ${type}` }, cut(doc.src, entry.property), cut(doc.src, ctor.body[entry.at]));
      }
      out.push({ title: `Promote ${all.length} constructor properties`, edits, refactor: 'rewrite' });
    }
  }
  return out;
}

/** A method for each one a class inherits from a parent class and may override, calling the parent's. */
async function overrides(service: Service, doc: Doc, cls: ClassDecl, sym: Sym, load: (uri: string) => Promise<Doc | undefined>): Promise<Action[]> {
  const slot = cls.classKind === 'class' ? memberSlot(doc, cls) : undefined;
  if (!slot) {
    return [];
  }
  const own = sym.fqn.toLowerCase();
  const here = contextAt(doc.info, cls.start);
  const out: Action[] = [];
  for (const method of service.index.members(sym.fqn)) {
    if (method.kind !== 'method' || method.magic || !method.container || method.container.toLowerCase() === own
      || method.modifiers.some((modifier) => /^(private|final|abstract)$/i.test(modifier))
      || service.index.lookup('class', method.container)[0]?.kind !== 'class' || out.length >= 30) {
      continue;
    }
    const declared = method.uri === doc.uri ? doc : await load(method.uri);
    const line = declared && header(declared, method, here);
    if (line) {
      const args = (method.params ?? []).map((param) => `${param.variadic ? '...' : ''}${param.name}`).join(', ');
      const call = `parent::${method.name}(${args});`;
      const quiet = /^(void|never)$/i.test(method.type ?? '') || method.name.toLowerCase() === '__construct';
      out.push({ title: `Override ${method.name}()`, edits: slot.insert([slot.method(line, [quiet ? call : `return ${call}`])]), refactor: 'rewrite' });
    }
  }
  return out;
}

/**
 * An interface of a class's public methods, `NameInterface`, in a new file
 * beside the class's, which the class then implements. Offered where the
 * class's file is named after it, so the new one follows the same autoloading,
 * where no method's default value names `self`, `static` or `parent` and no
 * type names `parent`, which would mean something else in the interface, and
 * where nothing above the class uses it.
 */
function extractInterface(service: Service, doc: Doc, cls: ClassDecl, sym: Sym): Action | undefined {
  const name = `${sym.name}Interface`;
  const fqn = `${sym.fqn}Interface`;
  if (cls.classKind !== 'class' || !cls.name || !doc.uri.toLowerCase().endsWith(`/${sym.name.toLowerCase()}.php`) || service.index.lookup('class', fqn).length > 0) {
    return undefined;
  }
  // PHP declares a class before the code above it runs only while what it implements is known by then, which an
  // interface in another file is not: a use of the class above its declaration would find no class.
  let above = false;
  walk(doc.program, (node) => {
    above ||= node.kind === 'Name' && node.end <= cls.start && node.name.slice(node.name.lastIndexOf('\\') + 1).toLowerCase() === sym.name.toLowerCase();
    return !above && node.start < cls.start;
  });
  if (above) {
    return undefined;
  }
  const namespace = fqn.includes('\\') ? fqn.slice(0, fqn.lastIndexOf('\\')) : undefined;
  const skeleton = `<?php\n${namespace ? `namespace ${namespace};\n` : ''}interface ${name} {}\n`;
  const here = contextAt(openDoc('file:///interface.php', skeleton).info, skeleton.length - 1);
  const eol = eolOf(doc.src);
  const lines: string[] = [];
  for (const member of cls.members) {
    const method = member.kind === 'Function' && member.name && !member.name.name.startsWith('__')
      && !member.modifiers.some((modifier) => /^(private|protected)$/i.test(modifier)) ? doc.info.byStart.get(member.name.start) : undefined;
    if (!method || member.kind !== 'Function') {
      continue;
    }
    // An interface has no parent, and its `self` is itself.
    if (member.params.some((param) => (param.default && /\b(self|static|parent)\b/i.test(doc.src.slice(param.default.start, param.default.end))) || /\bparent\b/i.test(param.type?.text ?? ''))
      || /\bparent\b/i.test(member.returnType?.text ?? '')) {
      return undefined;
    }
    const line = header(doc, method, here);
    if (!line) {
      return undefined;
    }
    // The doc comment comes too, its lines aligned under its first.
    const comment = (member.doc?.split(/\r?\n/) ?? []).map((text, n) => `    ${n === 0 ? text : ` ${text.trimStart()}`}${eol}`).join('');
    // An interface's method is public and may be static; nothing else of the method's modifiers carries over.
    const at = line.indexOf(' function ');
    const modifiers = line.slice(0, at).split(/\s+/).filter((modifier) => /^(public|static)$/i.test(modifier));
    lines.push(`${comment}    ${modifiers.join(' ')}${line.slice(at)};${eol}`);
  }
  if (lines.length === 0) {
    return undefined;
  }
  const strict = /declare\s*\(\s*strict_types\s*=\s*1\s*\)/i.test(doc.src) ? `declare(strict_types=1);${eol}${eol}` : '';
  const text = `<?php${eol}${eol}${strict}${namespace ? `namespace ${namespace};${eol}${eol}` : ''}interface ${name}${eol}{${eol}${lines.join(eol)}}${eol}`;
  const last = cls.implements.at(-1) ?? cls.extends.at(-1) ?? cls.name;
  const edit = { start: last.end, end: last.end, text: cls.implements.length > 0 ? `, ${name}` : ` implements ${name}` };
  return { title: `Extract interface ${name}`, edits: [edit], created: { name: `${name}.php`, text }, refactor: 'extract' };
}

/** The statement in a list of statements that holds the node at the end of `path`, with its index in `path`; undefined when the node is not evaluated once, first, as the statement runs. */
function enclosingStatement(path: Node[]): number | undefined {
  for (let i = path.length - 2; i >= 0; i--) {
    const node = path[i];
    const child = path[i + 1];
    const lists = node as unknown as Record<string, unknown>;
    if (['body', 'finally'].some((key) => Array.isArray(lists[key]) && (lists[key] as Node[]).includes(child))) {
      return i + 1;
    }
    const once = (node.kind === 'Binary' && (!/^(&&|\|\||\?\?|and|or)$/i.test(node.op) || child === node.left))
      || (node.kind === 'Ternary' && child === node.cond)
      || (node.kind === 'Match' && child === node.subject)
      || (node.kind === 'Assign' && child === node.value && node.op !== '??=')
      || (node.kind === 'Unary' && !/^(\+\+|--|isset|empty|&)/.test(node.op))
      || (node.kind === 'Call' && !(node.callee.kind === 'Name' && /^(isset|empty)$/i.test(node.callee.name)))
      || /^(Arg|New|Array|Item|Index|Member|Static|Cast)$/.test(node.kind)
      || (node.kind === 'Simple' && /^(expr|echo|return)$/.test(node.keyword))
      || (node.kind === 'If' && child === node.cond)
      || (node.kind === 'Switch' && child === node.subject)
      || (node.kind === 'Foreach' && child === node.subject && !node.byRef);
    if (!once) {
      return undefined;
    }
  }
  return undefined;
}

/** A variable name for what an expression holds: `$name` for `getName()`, `$user` for `new User`. */
function nameFor(expr: Node): string {
  const word = expr.kind === 'Call' ? (expr.callee.kind === 'Member' ? expr.callee.name : expr.callee.kind === 'Static' ? expr.callee.member : expr.callee)
    : expr.kind === 'New' ? expr.class : expr.kind === 'Member' ? expr.name : undefined;
  const text = word && (word.kind === 'Ident' || word.kind === 'Name') ? word.name.slice(word.name.lastIndexOf('\\') + 1).replace(/^(get|is|has)(?=[A-Z])/, '') : '';
  return /^[A-Za-z_]\w*$/.test(text) ? text[0].toLowerCase() + text.slice(1) : 'value';
}

/** Calls that reach a function's variables by name or run code in its scope: a selection holding one stays where it is. */
const SCOPED = new Set(['compact', 'extract', 'get_defined_vars', 'func_get_args', 'func_get_arg', 'func_num_args', 'eval', 'parse_str']);

/**
 * The selected statements of a function or method moved into a new one, and a
 * call left in their place. The variables the statements read before writing,
 * where they exist before the selection, are its parameters; those they write
 * that the code after them reads come back, one as the return value, several
 * as an array. Inside a loop, the code before the selection runs after it too.
 * Anything that would mean something else in another function is refused:
 * `return`, `yield`, a `break` or `continue` that leaves the selection,
 * `global`, `static`, references, `$$name`, an arrow function, which captures
 * by itself, and the calls in SCOPED.
 */
function extractFunction(service: Service, doc: Doc, span: Span): Action | undefined {
  const { src } = doc;
  const chosen = src.slice(span.start, span.end);
  const start = span.start + chosen.length - chosen.trimStart().length;
  const end = span.end - (chosen.length - chosen.trimEnd().length);
  if (end <= start) {
    return undefined;
  }
  const path = pathAt(doc.program, start);
  const fnAt = path.findLastIndex((node) => node.kind === 'Function');
  const fn = path[fnAt] as FunctionDecl | undefined;
  if (!fn?.body || fn.expr || end > fn.end) {
    return undefined;
  }
  // The selection is a run of whole statements in one list: a body, a branch, a case.
  let run: Node[] | undefined;
  walk(fn, (node) => {
    if (run || (node !== fn && node.kind === 'Function') || node.end < start || node.start > end) {
      return false;
    }
    for (const [key, value] of Object.entries(node)) {
      if ((key === 'body' || key === 'finally') && Array.isArray(value)) {
        const from = value.findIndex((stmt: Node) => stmt.start === start);
        const to = value.findIndex((stmt: Node) => stmt.end === end || (stmt.end === end + 1 && src[end] === ';'));
        run = from >= 0 && to >= from ? value.slice(from, to + 1) : run;
      }
    }
    return true;
  });
  if (!run) {
    return undefined;
  }
  const last = run[run.length - 1].end;
  const owner = path.slice(0, fnAt).findLast((node): node is ClassDecl => node.kind === 'Class');
  const method = owner && path[fnAt - 1] === owner ? fn : undefined;
  const isStatic = fn.modifiers.some((modifier) => /^static$/i.test(modifier));
  // A closure is bound wherever it is called, and a function inside another is declared when it runs.
  if ((owner && !method) || (!owner && path.slice(0, fnAt).some((node) => node.kind === 'Function'))) {
    return undefined;
  }
  // Some of PHP's own classes refuse a method call before their constructor has run.
  let early = false;
  if (method && /^__construct$/i.test(fn.name?.name ?? '')) {
    walk(fn, (node) => {
      early ||= node.kind === 'Call' && node.start >= start && node.callee.kind === 'Static' && node.callee.class.kind === 'Name'
        && /^parent$/i.test(node.callee.class.name) && node.callee.member.kind === 'Ident' && /^__construct$/i.test(node.callee.member.name);
      return !early;
    });
  }
  if (early) {
    return undefined;
  }

  // What the selection holds, and every variable of the function, in order, with whether each is a write.
  let refused = false;
  const unknown = new Set<string>();
  // Variables the selection unsets, which it cannot hand back, and those it unsets an element of.
  const cleared = new Set<string>();
  const trimmed = new Set<string>();
  const events: { name: string; at: number; write: boolean; plain: boolean }[] = fn.params.map((param) => ({ name: param.name.name, at: fn.start, write: true, plain: true }));
  walk(fn, (node, ancestors) => {
    const inside = node.start >= start && node.end <= last;
    if (node !== fn && node.kind === 'Function') {
      // A closure reads what it captures where it is made; an arrow function captures what it likes.
      refused ||= inside && (node.expr !== undefined || node.byRef || src.slice(paramsEnd(src, node, false) ?? node.start, paramsEnd(src, node) ?? node.start).includes('&'));
      for (const use of node.uses ?? []) {
        events.push({ name: use.name, at: node.start, write: false, plain: false });
      }
      return false;
    }
    // Anywhere in the function, these reach variables by a name not written in the code, or jump across the selection.
    refused ||= (node.kind === 'Simple' && /^goto$/i.test(node.keyword)) || (node.kind === 'Variable' && node.expr !== undefined)
      || (node.kind === 'Call' && node.callee.kind === 'Name' && SCOPED.has(node.callee.name.replace(/^\\/, '').toLowerCase()));
    if (inside) {
      const loops = ancestors.filter((above) => above.start >= start && /^(Loop|Foreach|Switch)$/.test(above.kind)).length;
      refused ||= (node.kind === 'Simple' && (/^(return|global|declare)$/i.test(node.keyword)
          || (/^(break|continue)$/i.test(node.keyword) && (loops === 0 || node.exprs.length > 0))))
        || node.kind === 'StaticVars' || node.kind === 'Class' || (node.kind === 'Unary' && (node.op.startsWith('yield') || node.op === '&' || /^(include|require)/i.test(node.op)))
        || (node.kind === 'Assign' && node.byRef) || (node.kind === 'Foreach' && node.byRef === true) || (node.kind === 'Item' && node.byRef === true)
        || (node.kind === 'Variable' && (node.name === '$GLOBALS' || (node.name === '$this' && (!method || isStatic))))
        // These name the function and the line they are written in, which change.
        || (node.kind === 'Name' && /^(__FUNCTION__|__METHOD__|__LINE__)$/i.test(node.name))
        // These read the call stack, which gains a frame.
        || (node.kind === 'Call' && node.callee.kind === 'Name' && /^\\?(debug_backtrace|debug_print_backtrace|get_called_class)$/i.test(node.callee.name));
    }
    // A call writes what it takes by reference, `sort($a)`, and `unset($a['k'])` writes `$a`. Where the callee is not
    // known, neither is that, and the variable must not be needed after the selection.
    if (inside && (node.kind === 'Call' || node.kind === 'New') && !(node.kind === 'Call' && node.callee.kind === 'Name' && /^\\?(isset|empty)$/i.test(node.callee.name))) {
      const unset = node.kind === 'Call' && node.callee.kind === 'Name' && /^\\?unset$/i.test(node.callee.name);
      const params = unset ? [] : service.callee(doc, [...ancestors, node])?.params;
      node.args.forEach((arg, n) => {
        let root = arg.value;
        while (root?.kind === 'Index') {
          root = root.object;
        }
        if (root?.kind !== 'Variable' || root.expr) {
          return;
        }
        const variadic = params?.[params.length - 1]?.variadic ? params[params.length - 1] : undefined;
        const param = arg.name ? params?.find((candidate) => candidate.name.replace(/^\$/, '') === arg.name!.name) : params?.[n] ?? variadic;
        if (unset) {
          (root === arg.value ? cleared : trimmed).add(root.name);
        }
        if (unset || param?.byRef || (arg.spread && params?.some((candidate) => candidate.byRef))) {
          events.push({ name: root.name, at: arg.start, write: true, plain: false });
        } else if (!params) {
          unknown.add(root.name);
        }
      });
    }
    const parent = ancestors[ancestors.length - 1];
    // `A::$b` names a static property, not a variable.
    const property = parent?.kind === 'Static' && parent.member === node && !parent.braced;
    if (node.kind === 'Variable' && node.name && !node.expr && !property && node.name !== '$this' && !/^\$(_[A-Z]+|GLOBALS)$/.test(node.name)) {
      // `$a = f($a)` reads $a before it writes it, so the write is placed after the value.
      const plain = parent?.kind === 'Assign' && parent.op === '=' && parent.target === node;
      events.push({ name: node.name, at: plain ? parent.value.end : node.start, write: stored([...ancestors, node]), plain });
    }
    return true;
  });
  events.sort((a, b) => a.at - b.at);
  if (refused) {
    return undefined;
  }
  const loop = path.slice(fnAt).findLast((node) => node.start < start && /^(Loop|Foreach)$/.test(node.kind));
  const within = (at: number): boolean => at >= start && at < last;
  // Code that runs after the selection: what follows it, and in a loop, all of the loop.
  const later = (at: number): boolean => at >= last || (loop !== undefined && at >= loop.start && at < loop.end && !within(at));
  // Code that runs before the selection: what precedes it, and in a loop, all of the loop.
  const earlier = (at: number): boolean => !within(at) && (at < start || (loop !== undefined && at >= loop.start && at < loop.end));
  // Each variable's events by its name, so a long function is not searched once per variable.
  const byName = new Map<string, typeof events>();
  events.forEach((event) => void (byName.get(event.name)?.push(event) ?? byName.set(event.name, [event])));
  const any = (name: string, test: (event: (typeof events)[number]) => boolean): boolean => (byName.get(name) ?? []).some(test);
  const names = [...new Set(events.filter((event) => within(event.at)).map((event) => event.name))];
  const readFirst = (name: string): boolean => {
    const first = byName.get(name)!.find((event) => within(event.at))!;
    return !(first.write && first.plain);
  };
  const written = (name: string): boolean => any(name, (event) => within(event.at) && event.write);
  const inputs = new Set(names.filter((name) => readFirst(name) && any(name, (event) => earlier(event.at))));
  // In a loop, what the selection reads and then writes is read again by its next turn.
  const carried = new Set(loop ? names.filter((name) => readFirst(name) && written(name)) : []);
  if ([...carried].some((name) => !inputs.has(name))) {
    return undefined;
  }
  const outputs = names.filter((name) => written(name) && (carried.has(name) || any(name, (event) => later(event.at))));
  // Unsetting an element of a variable nothing set leaves it unset too.
  if (outputs.some((name) => cleared.has(name) || (trimmed.has(name) && readFirst(name) && !inputs.has(name)))) {
    return undefined;
  }
  if ([...unknown].some((name) => any(name, (event) => later(event.at)))) {
    return undefined;
  }
  // A variable bound to something else, by `global`, `static`, `&` or a reference parameter, writes through to it,
  // which a copy in another function would not.
  const bound = new Set(fn.params.filter((param) => param.byRef).map((param) => param.name.name));
  walk(fn, (node) => {
    if (node !== fn && node.kind === 'Function') {
      return false;
    }
    const variables = node.kind === 'StaticVars' ? node.items.map((item) => item.name)
      : node.kind === 'Simple' && /^global$/i.test(node.keyword) ? node.exprs
        : node.kind === 'Assign' && node.byRef ? [node.target, node.value]
          : node.kind === 'Foreach' && node.byRef ? [node.value]
            : node.kind === 'Item' && node.byRef ? [node.value] : [];
    variables.forEach((variable) => void (variable.kind === 'Variable' ? bound.add(variable.name) : undefined));
    return true;
  });
  if (!fn.name && src.slice(paramsEnd(src, fn, false) ?? fn.start, paramsEnd(src, fn) ?? fn.start).includes('&')) {
    (fn.uses ?? []).forEach((use) => bound.add(use.name));
  }
  if (names.some((name) => bound.has(name) && written(name))) {
    return undefined;
  }

  // A name no function or method of the file or class has.
  const taken = new Set<string>();
  walk(owner ?? doc.program, (node) => void (node.kind === 'Function' && node.name ? taken.add(node.name.name.toLowerCase()) : undefined));
  let name = 'extracted';
  for (let n = 2; taken.has(name.toLowerCase()); n++) {
    name = `extracted${n}`;
  }

  const eol = eolOf(src);
  const lineOf = (at: number): number => src.lastIndexOf('\n', at - 1) + 1;
  const indentOf = (at: number): string => /^[ \t]*/.exec(src.slice(lineOf(at)))![0];
  const outer = indentOf(fn.start);
  const inner = indentOf(start);
  const unit = fn.body[0] ? indentOf(fn.body[0].start).slice(outer.length) || '    ' : '    ';
  // Lines move to the new body's depth, unless a string runs over them, whose text would change.
  let multiline = false;
  for (const stmt of run) {
    walk(stmt, (node) => void (multiline ||= node.kind === 'Literal' && src.slice(node.start, node.end).includes('\n')));
  }
  // From the selection's first character: code before it on its line stays where it is.
  const moved = `${inner}${src.slice(start, last)}`.split('\n')
    .map((line) => (!multiline && line.startsWith(inner) ? outer + unit + line.slice(inner.length) : line)).join('\n').replace(/\r?\n/g, eol);
  const list = (items: string[]): string => (items.length === 1 ? items[0] : `[${items.join(', ')}]`);
  const callee = method ? `${isStatic ? 'self::' : '$this->'}${name}` : name;
  const params = [...inputs].join(', ');
  const call = `${outputs.length > 0 ? `${list(outputs)} = ` : ''}${callee}(${params});`;
  const body = `${moved}${outputs.length > 0 ? `${eol}${outer}${unit}return ${list(outputs)};` : ''}`;
  const declared = `${eol}${eol}${outer}${method ? `private ${isStatic ? 'static ' : ''}` : ''}function ${name}(${params})${eol}${outer}{${eol}${body}${eol}${outer}}`;
  const edits: Edit[] = [{ start, end: last, text: call }, { start: fn.end, end: fn.end, text: declared }];
  const after = [...edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), src);
  const renameAt = start + call.indexOf(name);
  return openDoc(doc.uri, after).errors.length === 0 ? { title: `Extract to ${method ? 'method' : 'function'} ${name}()`, edits, refactor: 'extract', renameAt } : undefined;
}

/**
 * A `switch` whose every branch returns a value, or assigns one to the same
 * variable and breaks, as a `match`. `switch` compares with `==` and `match`
 * with `===`, so it is offered only where the two agree: the subject is known
 * to be an int and every case an int literal, or the subject a string and
 * every case a string literal that is not numeric and not empty. A `match`
 * that no arm takes throws, so the `switch` must have a `default`. Comments
 * inside would be lost, so a switch with any is left alone.
 */
/**
 * A `match` whose subject is an enum and whose arms are cases of it, with no `default`: an arm for each case it
 * leaves out, which throws until it is written. The enum is named as the arms name it. A subject that may be null,
 * or an arm that is anything but a case of the enum, leaves what is missing unknown, and nothing is offered.
 */
function missingArms(service: Service, doc: Doc, match: Match): Action | undefined {
  const { src } = doc;
  const gap = missingEnumCases(service, doc, match);
  if (!gap) {
    return undefined;
  }
  const fqn = gap.enumSym.fqn;
  const cases = service.index.members(fqn).filter((member) => member.kind === 'case');
  const context = contextAt(doc.info, match.start);
  let written: string | undefined;
  for (const cond of match.arms.flatMap((arm) => (arm.conds.length > 0 ? arm.conds : [undefined]))) {
    const cls = cond?.kind === 'Static' && !cond.braced && cond.class.kind === 'Name' && cond.member.kind === 'Ident' ? cond.class : undefined;
    const member = cond?.kind === 'Static' && cond.member.kind === 'Ident' ? cond.member.name : '';
    const isSelf = cls && /^(self|static)$/i.test(cls.name);
    if (!cls || (!isSelf && resolveName(context, cls.name, 'class').toLowerCase() !== fqn.toLowerCase()) || !cases.some((each) => each.name === member)) {
      return undefined;
    }
    written ??= cls.name;
  }
  const short = fqn.slice(fqn.lastIndexOf('\\') + 1);
  const cls = written ?? (resolveName(context, short, 'class').toLowerCase() === fqn.toLowerCase() ? short : `\\${fqn}`);
  const arms = gap.missing.map((each) => `${cls}::${each.name} => throw new \\LogicException('Not implemented.')`);
  const eol = eolOf(src);
  const indentAt = (offset: number): string => {
    const start = src.lastIndexOf('\n', offset - 1) + 1;
    return /^[ \t]*/.exec(src.slice(start, Math.min(src.length, start + 128)))![0];
  };
  const close = match.end - 1;
  const last = match.arms.at(-1);
  if (!last) {
    const outer = indentAt(match.start);
    const open = src.lastIndexOf('{', close);
    return { title: 'Add missing match arms', edits: [{ start: open + 1, end: close, text: `${arms.map((arm) => `${eol}${outer}    ${arm},`).join('')}${eol}${outer}` }], refactor: 'rewrite' };
  }
  // After the last arm, and its comma when it has one. On one line with the brace, the arms stay on that line.
  const comma = /^\s*,/.exec(src.slice(last.end, close));
  const at = last.end + (comma?.[0].length ?? 0);
  const oneLine = !src.slice(last.end, close).includes('\n');
  const text = oneLine ? `${comma ? '' : ','} ${arms.join(', ')}` : `${comma ? '' : ','}${arms.map((arm) => `${eol}${indentAt(last.start)}${arm},`).join('')}`;
  return { title: 'Add missing match arms', edits: [{ start: at, end: at, text }], refactor: 'rewrite' };
}

function switchToMatch(service: Service, doc: Doc, sw: Switch): Action | undefined {
  const { src } = doc;
  const type = service.typeOf(doc, sw.subject);
  const label = (test: Node): string | undefined => {
    const written = src.slice(test.start, test.end);
    if (type === 'int') {
      return test.kind === 'Literal' && test.type === 'int' ? written : undefined;
    }
    const quoted = /^'([^'\\]*)'$|^"([^"\\$]*)"$/.exec(written);
    const value = quoted?.[1] ?? quoted?.[2];
    return type === 'string' && test.kind === 'Literal' && value && !/^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(value) ? written : undefined;
  };
  // Each branch: the cases that lead to it, and what it returns or assigns.
  let mode: 'return' | 'assign' | undefined;
  let target: string | undefined;
  const arms: { labels: string[]; value: string }[] = [];
  let labels: string[] = [];
  let fallback = false;
  for (const branch of sw.cases) {
    const written = branch.test ? label(branch.test) : 'default';
    if (!written) {
      return undefined;
    }
    labels.push(written);
    if (branch.body.length === 0) {
      continue;
    }
    const [first, second] = branch.body;
    const returned = branch.body.length === 1 && first.kind === 'Simple' && /^return$/i.test(first.keyword) && first.exprs.length === 1 ? first.exprs[0] : undefined;
    const assigned = branch.body.length === 2 && first.kind === 'Simple' && first.keyword === 'expr' && first.exprs[0]?.kind === 'Assign'
      && first.exprs[0].op === '=' && !first.exprs[0].byRef && first.exprs[0].target.kind === 'Variable' && !first.exprs[0].target.expr
      && second.kind === 'Simple' && /^break$/i.test(second.keyword) && second.exprs.length === 0 ? first.exprs[0] : undefined;
    const now = returned ? 'return' : assigned ? 'assign' : undefined;
    if (!now || (mode && mode !== now) || (assigned && target !== undefined && target !== (assigned.target as { name: string }).name)) {
      return undefined;
    }
    mode = now;
    target = assigned ? (assigned.target as { name: string }).name : target;
    const value = (returned ?? assigned!.value);
    // A default stands alone in a match; the cases that share its branch are taken by it anyway.
    const isDefault = labels.includes('default');
    fallback ||= isDefault;
    arms.push({ labels: isDefault ? ['default'] : labels, value: src.slice(value.start, value.end) });
    labels = [];
  }
  const all = arms.flatMap((arm) => arm.labels);
  if (!mode || !fallback || labels.length > 0 || new Set(all).size !== all.length) {
    return undefined;
  }
  // Comments ride between tokens; any text between two tokens that is not white space is one.
  const tokens = lex(src, sw.start, sw.end, true).filter((token) => token.kind !== 'eof');
  if (tokens.some((token, n) => token.doc || src.slice(n === 0 ? sw.start : tokens[n - 1].end, token.start).trim() !== '') || src.slice(tokens.at(-1)?.end ?? sw.end, sw.end).trim() !== '') {
    return undefined;
  }
  const eol = eolOf(src);
  const lineStart = src.lastIndexOf('\n', sw.start - 1) + 1;
  const indent = /^[ \t]*/.exec(src.slice(lineStart))![0];
  const caseIndent = sw.cases[0] ? /^[ \t]*/.exec(src.slice(src.lastIndexOf('\n', sw.cases[0].start - 1) + 1))![0] : '';
  const unit = caseIndent.startsWith(indent) && caseIndent.length > indent.length ? caseIndent.slice(indent.length) : '    ';
  const lines = arms.map((arm) => `${indent}${unit}${arm.labels.join(', ')} => ${arm.value},`);
  const head = mode === 'return' ? 'return ' : `${target} = `;
  const text = `${head}match (${src.slice(sw.subject.start, sw.subject.end)}) {${eol}${lines.join(eol)}${eol}${indent}};`;
  const after = src.slice(0, sw.start) + text + src.slice(sw.end);
  return openDoc(doc.uri, after).errors.length === 0 ? { title: "Convert to 'match'", edits: [{ start: sw.start, end: sw.end, text }], refactor: 'rewrite' } : undefined;
}

/**
 * `'Hello ' . $name . '!'` as `"Hello {$name}!"`. Every value goes in braces,
 * which take any expression that starts with a variable: a property, an
 * element, a method call. Literal text is written as a double-quoted string
 * would need it. A double-quoted part with a `$` in it is left alone, as a `$`
 * that ends it could join the brace after it.
 */
function interpolate(doc: Doc, path: Node[]): Action | undefined {
  const { src } = doc;
  const isConcat = (node: Node | undefined): node is Node & { kind: 'Binary'; left: Node; right: Node } => node?.kind === 'Binary' && node.op === '.' && !node.paren;
  let top = path.findLastIndex(isConcat);
  while (top > 0 && isConcat(path[top - 1]) && (path[top - 1] as { left: Node }).left === path[top]) {
    top--;
  }
  const chain = path[top];
  if (top < 0 || !isConcat(chain)) {
    return undefined;
  }
  const parts: Node[] = [];
  const flatten = (node: Node): void => (isConcat(node) ? (flatten(node.left), void parts.push(node.right)) : void parts.push(node));
  flatten(chain);
  // A value braces can hold: a variable, and what is read through it.
  const rooted = (node: Node): boolean => !node.paren && (node.kind === 'Variable' ? !node.expr
    : node.kind === 'Member' ? node.name.kind === 'Ident' && rooted(node.object)
      : node.kind === 'Index' ? node.index !== undefined && rooted(node.object)
        : node.kind === 'Call' && node.callee.kind === 'Member' && rooted(node.callee));
  let literals = 0;
  let values = 0;
  const pieces: string[] = [];
  for (const part of parts) {
    const written = src.slice(part.start, part.end);
    if (part.kind === 'Literal' && part.type === 'string' && !part.parts && !part.paren && !/[A-Za-z_]/.test(src[part.start - 1] ?? '')) {
      if (/^'/.test(written) && written.endsWith("'")) {
        pieces.push(written.slice(1, -1).replace(/\\([\\'])/g, '$1').replace(/[\\"$]/g, (char) => `\\${char}`));
      } else if (/^"[^$]*"$/.test(written)) {
        pieces.push(written.slice(1, -1));
      } else {
        return undefined;
      }
      literals++;
    } else if (rooted(part)) {
      pieces.push(`{${written}}`);
      values++;
    } else {
      return undefined;
    }
  }
  if (literals === 0 || values === 0) {
    return undefined;
  }
  return { title: 'Convert to string interpolation', edits: [{ start: chain.start, end: chain.end, text: `"${pieces.join('')}"` }], refactor: 'rewrite' };
}

/** The rewrites on offer where nothing is wrong: what the Refactor menu lists. */
function rewrites(service: Service, doc: Doc, span: Span, path: Node[]): Action[] {
  const { src } = doc;
  const out: Action[] = [];
  const text = (node: Node): string => src.slice(node.start, node.end);

  // A selected expression into a variable, assigned just before the statement that holds it.
  const chosen = src.slice(span.start, span.end);
  const start = span.start + chosen.length - chosen.trimStart().length;
  const end = span.end - (chosen.length - chosen.trimEnd().length);
  const selected = end > start ? pathAt(doc.program, start) : [];
  const at = selected.findLastIndex((node) => node.start === start && node.end === end);
  const expr = selected[at];
  const parent = selected[at - 1];
  const place = expr && /^(Variable|Index|Member|Static)$/.test(expr.kind);
  // An expression that is a statement of its own has nothing to gain from a name.
  const statementAt = expr && /^(Literal|Array|Call|New|Member|Static|Index|Unary|Binary|Ternary|Cast|Match)$/.test(expr.kind)
    && !(place && (parent?.kind === 'Arg' || parent?.kind === 'Item')) && !(parent?.kind === 'Simple' && parent.keyword === 'expr')
    // What a call calls, or `new` makes, is part of the call: `B::f` alone is a constant.
    && !(parent?.kind === 'Call' && parent.callee === expr) && !(parent?.kind === 'New' && parent.class === expr)
    // A string written `b"..."` starts at its quote.
    && !/[A-Za-z_]/.test(src[start - 1] ?? '')
    ? enclosingStatement(selected.slice(0, at + 1)) : undefined;
  // Under `@` the warnings of the expression are silenced: moved out, they would not be.
  if (statementAt !== undefined && !selected.slice(statementAt, at).some((node) => node.kind === 'Unary' && node.op === '@')) {
    const statement = selected[statementAt];
    const scope = selected.findLast((node): node is FunctionDecl => node.kind === 'Function' && node.expr === undefined) ?? doc.program;
    const taken = new Set<string>();
    walk(scope, (node) => void (node.kind === 'Variable' ? taken.add(node.name.toLowerCase()) : undefined));
    const base = nameFor(expr);
    let name = base;
    for (let n = 2; taken.has(`$${name.toLowerCase()}`); n++) {
      name = `${base}${n}`;
    }
    const lineStart = src.lastIndexOf('\n', statement.start - 1) + 1;
    const indent = src.slice(lineStart, statement.start);
    const lead = indent.trim() === '' ? eolOf(src) + indent : ' ';
    const assignment = `$${name} = ${text(expr)};${lead}`;
    // A tree's span can leave out a bracket an expression was written in; what moves must stand alone.
    if (openDoc('file:///expr.php', `<?php ${assignment}`).errors.length === 0) {
      out.push({
        title: `Introduce variable $${name}`,
        edits: statement.start === start ? [{ start, end, text: `${assignment}$${name}` }]
          : [{ start: statement.start, end: statement.start, text: assignment }, { start, end, text: `$${name}` }],
        refactor: 'extract',
        renameAt: statement.start + 1,
      });
    }
  }

  const node = path[path.length - 1];
  const cls = path.findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
  // A literal in a method, into a private constant of the class.
  const literal = path.findLast((candidate) => candidate.kind === 'Literal');
  if (literal?.kind === 'Literal' && literal.type !== 'bool' && literal.type !== 'null' && !literal.parts && /^['"\d.]/.test(text(literal)) && cls?.name
    && (cls.classKind === 'class' || cls.classKind === 'enum') && path[path.indexOf(cls) + 1]?.kind === 'Function') {
    const consts = new Set(cls.members.flatMap((member) => (member.kind === 'Const' ? member.items.map((item) => item.name.name) : [])));
    const words = literal.type === 'string' ? text(literal).slice(1, -1).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase().slice(0, 30) : '';
    const base = /^[A-Z_]/.test(words) ? words : 'VALUE';
    let name = base;
    for (let n = 2; consts.has(name); n++) {
      name = `${base}_${n}`;
    }
    const first = cls.members.find((member) => member.kind !== 'TraitUse');
    const lineStart = first && src.lastIndexOf('\n', first.start - 1) + 1;
    const indent = first && lineStart !== undefined ? src.slice(lineStart, first.start) : '';
    if (first && lineStart !== undefined && indent.trim() === '') {
      out.push({
        title: `Extract constant ${name}`,
        edits: [{ start: lineStart, end: lineStart, text: `${indent}private const ${name} = ${text(literal)};${eolOf(src)}${eolOf(src)}` }, { start: literal.start, end: literal.end, text: `self::${name}` }],
        refactor: 'extract',
        renameAt: lineStart + indent.length + 'private const '.length,
      });
    }
  }

  // A closure that only returns an expression, as an arrow function, where that means the same: it reads no variable it was not handed.
  const closure = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function' && !candidate.name && !candidate.expr);
  const returned = closure?.body?.length === 1 && closure.body[0].kind === 'Simple' && closure.body[0].keyword === 'return' ? closure.body[0].exprs[0] : undefined;
  const paramsClose = closure && paramsEnd(src, closure, false);
  if (closure && returned && paramsClose !== undefined && !closure.byRef && closure.attrs.length === 0
    && !src.slice(paramsClose, paramsEnd(src, closure) ?? paramsClose).includes('&')) {
    const known = new Set(['$this', ...closure.params.map((param) => param.name.name), ...(closure.uses ?? []).map((use) => use.name)]);
    let same = true;
    const read = new Set<string>();
    walk(returned, (inner) => {
      same &&= inner.kind !== 'Function' && inner.kind !== 'Class' && !(inner.kind === 'Unary' && inner.op.startsWith('yield'))
        && (inner.kind !== 'Variable' || (!inner.expr && (known.has(inner.name) || /^\$(_[A-Z]+|GLOBALS)$/.test(inner.name))));
      if (inner.kind === 'Variable' && !inner.expr) {
        read.add(inner.name);
      }
      return same;
    });
    // An arrow function captures only the variables its body names: one in `use` that only `eval`, `compact()` or
    // `get_defined_vars()` reads would be gone.
    same &&= (closure.uses ?? []).every((use) => read.has(use.name));
    const open = src.indexOf('(', closure.start);
    const isStatic = closure.modifiers.some((modifier) => /^static$/i.test(modifier));
    if (same && open > 0 && open < paramsClose) {
      const type = closure.returnType ? `: ${text(closure.returnType)}` : '';
      // The statement's text after `return`: a tree's span leaves out the parentheses an expression was written in.
      const body = src.slice(closure.body![0].start, closure.body![0].end).replace(/^return\b/i, '').replace(/;\s*$/, '').trim();
      out.push({ title: 'Convert to arrow function', edits: [{ start: closure.start, end: closure.end, text: `${isStatic ? 'static ' : ''}fn${src.slice(open, paramsClose)}${type} => ${body}` }], refactor: 'rewrite' });
    }
  }

  // Reverse: an arrow function as an explicit closure, collecting captured outer variables for `use (...)`.
  const arrow = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function' && !candidate.name && candidate.expr !== undefined);
  const arrowClose = arrow && paramsEnd(src, arrow, false);
  if (arrow && arrow.expr && span.start <= arrow.expr.start && arrowClose !== undefined && arrow.attrs.length === 0) {
    const open = src.indexOf('(', arrow.start);
    const afterHeader = arrow.returnType?.end ?? arrowClose;
    const fatArrow = src.indexOf('=>', afterHeader);
    if (open > 0 && open < arrowClose && fatArrow >= afterHeader && fatArrow < arrow.end) {
      const captures: string[] = [];
      const seenCap = new Set<string>();
      const addCapture = (name: string, shadowed: ReadonlySet<string>): void => {
        if (!shadowed.has(name) && name !== '$this' && !/^\$(_[A-Z]+|GLOBALS)$/.test(name) && !seenCap.has(name)) {
          seenCap.add(name);
          captures.push(name);
        }
      };
      const collectCaptures = (root: Node, shadowed: ReadonlySet<string>): void => {
        walk(root, (inner, ancestors) => {
          if (inner.kind === 'Class') {
            return false;
          }
          if (inner.kind === 'Function') {
            if (inner.expr) {
              const nestedShadow = new Set(shadowed);
              for (const p of inner.params) {
                nestedShadow.add(p.name.name);
              }
              collectCaptures(inner.expr, nestedShadow);
            } else {
              // A nested closure only captures what its `use (...)` clause lists.
              for (const u of inner.uses ?? []) {
                addCapture(u.name, shadowed);
              }
            }
            return false;
          }
          if (inner.kind === 'Variable' && inner.name && !inner.expr) {
            const parent = ancestors[ancestors.length - 1];
            if (parent?.kind === 'Static' && parent.member === inner && !parent.braced) {
              return true;
            }
            addCapture(inner.name, shadowed);
          }
          return true;
        });
      };
      collectCaptures(arrow.expr, new Set(arrow.params.map((p) => p.name.name)));
      const isStatic = arrow.modifiers.some((modifier) => /^static$/i.test(modifier));
      const type = arrow.returnType ? `: ${text(arrow.returnType)}` : '';
      const useClause = captures.length > 0 ? ` use (${captures.join(', ')})` : '';
      const lineStart = src.lastIndexOf('\n', arrow.start) + 1;
      const baseIndent = src.slice(lineStart, arrow.start).match(/^[ \t]*/)?.[0] ?? '';
      const eol = eolOf(src);
      // Slice from `=>` to `arrow.end` so outer parentheses around the body expression are preserved.
      const body = src.slice(fatArrow + 2, arrow.end).trim();
      out.push({
        title: 'Convert to closure',
        edits: [{ start: arrow.start, end: arrow.end, text: `${isStatic ? 'static ' : ''}function ${arrow.byRef ? '&' : ''}${src.slice(open, arrowClose)}${useClause}${type} {${eol}${baseIndent}    return ${body};${eol}${baseIndent}}` }],
        refactor: 'rewrite',
      });
    }
  }

  // `array(...)` as `[...]`.
  const long = path.findLast((candidate) => candidate.kind === 'Array' && /^array\s*\(/i.test(text(candidate)));
  if (long && src[long.end - 1] === ')') {
    const open = src.indexOf('(', long.start);
    out.push({ title: 'Convert to short array syntax', edits: [{ start: long.start, end: open + 1, text: '[' }, { start: long.end - 1, end: long.end, text: ']' }], refactor: 'rewrite' });
  }

  const joined = interpolate(doc, path);
  if (joined) {
    out.push(joined);
  }

  // A switch, from its first line, as a match.
  const sw = path.findLast((candidate): candidate is Switch => candidate.kind === 'Switch');
  const converted = sw && span.start < (sw.cases[0]?.start ?? sw.end) ? switchToMatch(service, doc, sw) : undefined;
  if (converted) {
    out.push(converted);
  }

  // A match over an enum, from its first line, with an arm for each case it leaves out.
  const match = path.findLast((candidate): candidate is Match => candidate.kind === 'Match');
  const filled = match && span.start < (match.arms[0]?.start ?? match.end) ? missingArms(service, doc, match) : undefined;
  if (filled) {
    out.push(filled);
  }

  /** Walks back over any opening `(` wrapping a ternary's condition without slicing the entire file prefix. */
  const ternaryStart = (t: Ternary): number | undefined => {
    if (!t.then) {
      return undefined;
    }
    let start: number | undefined = t.start;
    for (let open = (src.slice(t.cond.end, t.then.start).match(/\)/g) ?? []).length; open > 0 && start !== undefined; open--) {
      let i: number = start - 1;
      while (i >= 0 && (src[i] === ' ' || src[i] === '\t' || src[i] === '\r' || src[i] === '\n')) {
        i--;
      }
      start = i >= 0 && src[i] === '(' ? i : undefined;
    }
    return start;
  };

  // `isset($a) ? $a : $b` as `$a ?? $b`.
  const ternary = path.findLast((candidate): candidate is Ternary => candidate.kind === 'Ternary');
  const test = ternary?.cond.kind === 'Call' && ternary.cond.callee.kind === 'Name' && /^isset$/i.test(ternary.cond.callee.name) && ternary.cond.args.length === 1
    ? ternary.cond.args[0] : undefined;
  const squash = (node: Node): string => text(node).replace(/\s+/g, '');
  if (ternary?.then && test?.value && !test.spread && squash(test.value) === squash(ternary.then)) {
    const right = ternary.else.kind === 'Ternary' && !ternary.else.paren ? `(${text(ternary.else)})` : text(ternary.else);
    const start = ternaryStart(ternary);
    if (start !== undefined) {
      out.push({ title: "Use '??'", edits: [{ start, end: ternary.end, text: `${text(ternary.then)} ?? ${right}` }], refactor: 'rewrite' });
    }
  }

  // A class, function or constant name as its fully qualified name: the one it resolves to, so a function or
  // constant that PHP would look for in the namespace first is written as the one it falls back to.
  const named = node.kind === 'Name' && node.as !== 'namespace' && !node.name.startsWith('\\') && !/^(self|static|parent|true|false|null)$/i.test(node.name)
    && path[path.length - 2]?.kind !== 'UseItem' ? service.resolve(doc, path)?.syms[0] : undefined;
  if (named && node.kind === 'Name' && !named.container) {
    out.push({ title: `Fully qualify ${node.name}`, edits: [{ start: node.start, end: node.end, text: `\\${named.fqn}` }], refactor: 'rewrite' });
  }

  // `$a = $a + $b` as `$a += $b`, where the target is a plain place and reading it twice does nothing more than once.
  const assign = path.findLast((candidate): candidate is Assign => candidate.kind === 'Assign');
  const simple = (place: Node): boolean => {
    let plain = true;
    walk(place, (inner) => void (plain &&= /^(Variable|Member|Static|Index|Ident|Name|Literal)$/.test(inner.kind)
      && !(inner.kind === 'Member' && inner.object.kind === 'Call') && !(inner.kind === 'Variable' && inner.expr)));
    return plain;
  };
  if (assign?.op === '=' && !assign.byRef && assign.value.kind === 'Binary' && !assign.value.paren && COMPOUND.has(assign.value.op)
    && simple(assign.target) && squash(assign.value.left) === squash(assign.target)) {
    out.push({ title: `Use '${assign.value.op}='`, edits: [{ start: assign.start, end: assign.end, text: `${text(assign.target)} ${assign.value.op}= ${text(assign.value.right)}` }], refactor: 'rewrite' });
  }

  // A `?>` that ends the file, with at most the one newline PHP swallows after it: taking it out changes nothing
  // the file prints, and stops what an editor adds later from being printed. After a `;` or `}` only, as `?>` ends a statement.
  const tag = src.lastIndexOf('?>');
  if (tag >= 0 && span.end >= tag && /^\?>(\r?\n)?$/.test(src.slice(tag))) {
    const tokens = lex(src).filter((token) => token.kind !== 'eof');
    const last = tokens[tokens.length - 1];
    const before = tokens[tokens.length - 2];
    const kept = src.slice(0, tag).trimEnd();
    // A `}` can close an expression, `match (...) {}`, which the `?>` then ends: the file without it must still parse.
    if (last?.kind === 'close' && last.start === tag && (before?.text === ';' || before?.text === '}')
      && openDoc(doc.uri, kept + eolOf(src)).errors.length === 0) {
      out.push({ title: 'Remove the closing tag', edits: [{ start: kept.length, end: src.length, text: eolOf(src) }], refactor: 'rewrite' });
    }
  }

  // `Closure::fromCallable('f')` as `f(...)`, PHP 8.1's first-class callable syntax. A name in a string is fully
  // qualified already, so it is written with its leading `\`. A string written with escapes or variables is left.
  const made = path.findLast((candidate): candidate is Call => candidate.kind === 'Call' && candidate.callee.kind === 'Static'
    && candidate.callee.member.kind === 'Ident' && /^fromCallable$/i.test(candidate.callee.member.name)
    && candidate.callee.class.kind === 'Name' && service.resolve(doc, [...path.slice(0, path.indexOf(candidate) + 1), candidate.callee, candidate.callee.class])?.syms[0]?.fqn === 'Closure');
  const [given] = made?.args.length === 1 && !made.args[0].spread && !made.args[0].name ? made.args : [];
  const plain = (node: Node | undefined): string | undefined => {
    const written = node?.kind === 'Literal' && node.type === 'string' && !node.parts ? text(node) : '';
    return /^(['"])\\?[A-Za-z_][\w\\]*(::[A-Za-z_]\w*)?\1$/.test(written) && !written.includes('\\\\') ? written.slice(1, -1).replace(/^\\/, '') : undefined;
  };
  const items = given?.value?.kind === 'Array' && given.value.items.length === 2 && given.value.items.every((item) => !item.key && !item.spread && !item.byRef)
    ? given.value.items.map((item) => item.value) : undefined;
  const method = items && plain(items[1]);
  const callable = plain(given?.value)
    ?? (method && !method.includes(':') && !method.includes('\\') && items[0].kind === 'Variable' && items[0].name === '$this' ? `$this->${method}`
      : method && !method.includes(':') && !method.includes('\\') && plain(items[0]) && !plain(items[0])!.includes(':') ? `\\${plain(items[0])}::${method}`
        : undefined);
  if (made && callable) {
    out.push({ title: 'Use first-class callable syntax', edits: [{ start: made.start, end: made.end, text: `${callable.startsWith('$') || callable.startsWith('\\') ? '' : '\\'}${callable}(...)` }], refactor: 'rewrite' });
  }

  // `$a ? $a : $b` as `$a ?: $b`, for a plain variable: a property or an item could be read through
  // `__get` or `offsetGet`, which would then run once instead of twice.
  if (ternary?.then && ternary.cond.kind === 'Variable' && !ternary.cond.expr && !ternary.cond.paren && squash(ternary.cond) === squash(ternary.then)) {
    const right = ternary.else.kind === 'Ternary' && !ternary.else.paren ? `(${text(ternary.else)})` : text(ternary.else);
    out.push({ title: "Use '?:'", edits: [{ start: ternary.start, end: ternary.end, text: `${text(ternary.cond)} ?: ${right}` }], refactor: 'rewrite' });
  }

  // Flip ternary: `$cond ? $a : $b` -> `!$cond ? $b : $a`.
  if (ternary && ternary.then && span.start === span.end) {
    const start = ternaryStart(ternary);
    if (start !== undefined) {
      const inverted = invertCondition(src, ternary.cond);
      const nextThen = ternary.else.kind === 'Ternary' && !ternary.else.paren ? `(${text(ternary.else)})` : wrapParen(src, ternary.else);
      const nextElse = ternary.then.kind === 'Ternary' && !ternary.then.paren ? `(${text(ternary.then)})` : wrapParen(src, ternary.then);
      out.push({
        title: 'Flip ternary',
        edits: [{ start, end: ternary.end, text: `${inverted} ? ${nextThen} : ${nextElse}` }],
        refactor: 'rewrite',
      });
    }
  }

  // Invert `if` (swap branches) or convert a trailing `if (cond) { body }` in a void/untyped function to an early return.
  const ifNode = path.findLast((node): node is Extract<Node, { kind: 'If' }> => node.kind === 'If');
  if (ifNode && span.start === span.end && span.start >= ifNode.start && span.start <= ifNode.cond.end + 1) {
    const inverted = invertCondition(src, ifNode.cond);
    if (ifNode.else && ifNode.else.kind !== 'If' && ifNode.then.kind === 'Block' && ifNode.else.kind === 'Block') {
      out.push({
        title: "Invert 'if'",
        edits: [
          { start: ifNode.cond.start, end: ifNode.cond.end, text: inverted },
          { start: ifNode.then.start, end: ifNode.then.end, text: text(ifNode.else) },
          { start: ifNode.else.start, end: ifNode.else.end, text: text(ifNode.then) },
        ],
        refactor: 'rewrite',
      });
    } else if (!ifNode.else && ifNode.then.kind === 'Block' && ifNode.then.body.length > 0) {
      const fnIdx = path.findLastIndex((node) => node.kind === 'Function');
      const fn = fnIdx >= 0 ? path[fnIdx] as FunctionDecl : undefined;
      if (fn?.body && fn.body[fn.body.length - 1] === ifNode && (!fn.returnType || /^void$/i.test(fn.returnType.text))) {
        const eol = eolOf(src);
        const indent = src.slice(src.lastIndexOf('\n', ifNode.start) + 1, ifNode.start).match(/^[ \t]*/)?.[0] ?? '';
        const inner = src.slice(ifNode.then.start + 1, ifNode.then.end - 1);
        const dedented = inner.replace(/^\r?\n/, '').replace(/\r?\n[ \t]*$/, '').split(/\r?\n/)
          .map((line) => (line.startsWith(`${indent}    `) ? `${indent}${line.slice(indent.length + 4)}` : line.startsWith(`${indent}\t`) ? `${indent}${line.slice(indent.length + 1)}` : line))
          .join(eol);
        out.push({
          title: 'Convert to early return',
          edits: [{ start: ifNode.start, end: ifNode.end, text: `if (${inverted}) {${eol}${indent}    return;${eol}${indent}}${eol}${dedented}` }],
          refactor: 'rewrite',
        });
      }
    }
  }

  // Inline a private class constant whose value is a plain literal.
  const inlinedConst = inlineConstant(service, doc, path);
  if (inlinedConst) {
    out.push(inlinedConst);
  }
  // Inline a private helper method whose body is a single `return <expr>;`.
  const inlinedMethod = inlineMethod(service, doc, path, span);
  if (inlinedMethod) {
    out.push(inlinedMethod);
  }

  const extracted = span.end > span.start ? extractFunction(service, doc, span) : undefined;
  if (extracted) {
    out.push(extracted);
  }
  const inlined = inlineVariable(service, doc, path);
  if (inlined) {
    out.push(inlined);
  }
  return out;
}

const FLIP_OP: Record<string, string> = { '===': '!==', '!==': '===', '==': '!=', '!=': '==', '<': '>=', '<=': '>', '>': '<=', '>=': '<' };

function wrapParen(src: string, node: Node): string {
  const raw = src.slice(node.start, node.end);
  return 'paren' in node && node.paren ? `(${raw})` : raw;
}

/** Negates a PHP condition expression cleanly without double negation. */
function invertCondition(src: string, cond: Node): string {
  if (cond.kind === 'Unary' && cond.op === '!' && cond.operand) {
    return wrapParen(src, cond.operand);
  }
  if (cond.kind === 'Binary' && FLIP_OP[cond.op]) {
    return `${wrapParen(src, cond.left)} ${FLIP_OP[cond.op]} ${wrapParen(src, cond.right)}`;
  }
  const raw = src.slice(cond.start, cond.end);
  return ATOMIC.has(cond.kind) ? `!${raw}` : `!(${raw})`;
}

/** Inlines a private class constant with a literal value, replacing all references in the file and removing its declaration. */
function inlineConstant(service: Service, doc: Doc, path: Node[]): Action | undefined {
  const constDecl = path.findLast((node): node is Extract<Node, { kind: 'Const' }> => node.kind === 'Const');
  const item = path.findLast((node): node is Extract<Node, { kind: 'ConstItem' }> => node.kind === 'ConstItem');
  if (!constDecl || !item || constDecl.items.length !== 1 || !constDecl.modifiers.includes('private') || item.value.kind !== 'Literal') {
    return undefined;
  }
  const sym = doc.info.byStart.get(item.name.start);
  if (!sym || sym.kind !== 'classConst') {
    return undefined;
  }
  const refs = service.references(doc, { syms: [sym], start: sym.nameStart, end: sym.nameEnd })
    .filter((ref) => ref.start !== sym.nameStart);
  if (refs.length === 0) {
    return undefined;
  }
  const valueText = doc.src.slice(item.value.start, item.value.end);
  const edits: Edit[] = [cut(doc.src, constDecl)];
  for (const ref of refs) {
    const refPath = pathAt(doc.program, ref.start);
    const stat = refPath.findLast((node): node is Extract<Node, { kind: 'Static' }> => node.kind === 'Static' && node.member.start === ref.start);
    if (!stat) {
      return undefined;
    }
    edits.push({ start: stat.start, end: stat.end, text: valueText });
  }
  return { title: `Inline constant ${sym.name}`, edits, refactor: 'inline' };
}

/**
 * Inlines a private single-return helper method in the same class, substituting
 * parameter expressions into every call site and removing the declaration.
 */
function inlineMethod(service: Service, doc: Doc, path: Node[], span: Span): Action | undefined {
  const { src } = doc;
  const cls = path.findLast((node): node is ClassDecl => node.kind === 'Class');
  if (!cls) {
    return undefined;
  }
  // Caret on the private method's name, or on a call to a private method of the same class.
  const onFn = path.findLast((node): node is FunctionDecl => node.kind === 'Function' && node.name !== undefined);
  let method: FunctionDecl | undefined;
  if (onFn?.name && onFn.name.start <= span.end && span.start <= onFn.name.end && cls.members.includes(onFn) && onFn.modifiers.includes('private')) {
    method = onFn;
  } else {
    const call = path.findLast((node): node is Call => node.kind === 'Call');
    const resolved = call ? service.callee(doc, path.slice(0, path.indexOf(call) + 1), true) : undefined;
    if (resolved && resolved.uri === doc.uri && resolved.modifiers.includes('private')) {
      method = cls.members.find((m): m is FunctionDecl => m.kind === 'Function' && m.name?.start === resolved.nameStart);
    }
  }
  if (!method?.name || !method.body || method.body.length !== 1 || method.byRef || method.name.name.startsWith('__')
    || method.modifiers.includes('abstract') || method.params.some((p) => p.variadic || p.byRef || p.modifiers.length > 0)) {
    return undefined;
  }
  const stmt = method.body[0];
  const retExpr = stmt.kind === 'Simple' && stmt.keyword === 'return' ? stmt.exprs[0] : undefined;
  if (!retExpr) {
    return undefined;
  }
  // Reject if body has dynamic variables, writes to parameters, or nested closures/classes.
  let unsafe = false;
  const paramNames = new Map(method.params.map((p, idx) => [p.name.name, idx]));
  const paramUses: { start: number; end: number; idx: number; parentKind: string }[] = [];
  walk(retExpr, (node, ancestors) => {
    if (node.kind === 'Class' || node.kind === 'Function') {
      unsafe = true;
      return false;
    }
    if (node.kind === 'Call' && node.callee.kind === 'Name' && BY_NAME.test(node.callee.name.replace(/^\\/, ''))) {
      unsafe = true;
      return false;
    }
    if (node.kind === 'Variable') {
      const parent = ancestors[ancestors.length - 1];
      if (parent?.kind === 'Static' && parent.member === node && !parent.braced) {
        return true;
      }
      if (!node.name) {
        unsafe = true;
        return false;
      }
      const idx = paramNames.get(node.name);
      if (idx !== undefined) {
        if (stored([...ancestors, node])) {
          unsafe = true;
          return false;
        }
        paramUses.push({ start: node.start, end: node.end, idx, parentKind: parent?.kind ?? '' });
      }
    }
    return true;
  });
  if (unsafe) {
    return undefined;
  }
  const sym = doc.info.byStart.get(method.name.start);
  if (!sym || sym.kind !== 'method') {
    return undefined;
  }
  const refs = service.references(doc, { syms: [sym], start: sym.nameStart, end: sym.nameEnd })
    .filter((ref) => ref.start !== sym.nameStart);
  if (refs.length === 0) {
    return undefined;
  }
  const edits: Edit[] = [cut(src, method)];
  const useCounts = new Map<number, number>();
  for (const use of paramUses) {
    useCounts.set(use.idx, (useCounts.get(use.idx) ?? 0) + 1);
  }
  for (const ref of refs) {
    const refPath = pathAt(doc.program, ref.start);
    const callIdx = refPath.findLastIndex((node) => node.kind === 'Call' && node.callee.start <= ref.start && ref.end <= node.callee.end);
    const call = callIdx >= 0 ? refPath[callIdx] as Call : undefined;
    if (!call || call.args.length > method.params.length || call.args.some((a) => a.spread || a.name || !a.value)) {
      return undefined;
    }
    if (call.callee.kind === 'Member' && (src.startsWith('?->', call.callee.opEnd - 3) || call.callee.object.kind !== 'Variable' || call.callee.object.name !== '$this')) {
      return undefined;
    }
    // Resolve each parameter's substituted expression for this call site.
    const argExprs: { text: string; atomic: boolean }[] = [];
    for (let i = 0; i < method.params.length; i++) {
      const passed = call.args[i]?.value;
      const fallback = method.params[i].default;
      const chosen = passed ?? fallback;
      if (!chosen) {
        return undefined;
      }
      const isAtomic = ATOMIC.has(chosen.kind) || Boolean(chosen.paren);
      // Do not duplicate a non-inert expression (e.g. a function call) if the parameter is used more than once.
      if ((useCounts.get(i) ?? 0) > 1 && !INERT.has(chosen.kind)) {
        return undefined;
      }
      argExprs.push({ text: src.slice(chosen.start, chosen.end), atomic: isAtomic });
    }
    // Substitute parameter occurrences in reverse offset order.
    let body = src.slice(retExpr.start, retExpr.end);
    const identityParam = paramUses.length === 1 && paramUses[0].start === retExpr.start && paramUses[0].end === retExpr.end
      ? argExprs[paramUses[0].idx]
      : undefined;
    for (const use of [...paramUses].sort((a, b) => b.start - a.start)) {
      const sub = argExprs[use.idx];
      const needsParen = !sub.atomic && /^(Binary|Unary|Member|Static|Index|Cast|Ternary)$/.test(use.parentKind);
      const rep = needsParen ? `(${sub.text})` : sub.text;
      body = body.slice(0, use.start - retExpr.start) + rep + body.slice(use.end - retExpr.start);
    }
    const callParent = refPath[callIdx - 1];
    const bodyIsAtomic = identityParam ? identityParam.atomic : ATOMIC.has(retExpr.kind);
    const wrapCall = !bodyIsAtomic && callParent && /^(Binary|Unary|Member|Static|Index|Cast|Ternary)$/.test(callParent.kind);
    edits.push({ start: call.start, end: call.end, text: wrapCall ? `(${body})` : body });
  }
  // Verify the inlined result parses cleanly before offering it.
  let after = src;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) {
    after = after.slice(0, e.start) + e.text + after.slice(e.end);
  }
  if (openDoc(doc.uri, after).errors.length > 0) {
    return undefined;
  }
  return { title: `Inline method ${sym.name}()`, edits, refactor: 'inline' };
}

/** Functions and constructs that reach a function's variables by name, which no rewrite of a variable can see. */
const BY_NAME = /^(compact|extract|get_defined_vars|eval|parse_str|func_get_args|func_get_arg|func_num_args|include|include_once|require|require_once)$/i;
/** What stands as an operand without parentheses around it. */
const ATOMIC = new Set(['Variable', 'Literal', 'Call', 'Member', 'Static', 'Index', 'Array']);
/** What evaluating has no effect of its own, so that it may run before the value without anything changing. */
const INERT = new Set(['Variable', 'Literal', 'Name', 'Ident', 'Arg', 'Item', 'Array']);
/** A type that holds no object, so that no destructor runs when a value of it is let go. */
const SCALAR = /^\??(int|float|string|bool|true|false|null)(\|(int|float|string|bool|true|false|null))*$/;

/**
 * Inline a temporary variable, as Visual Studio does: `$total = $a + $b;` at the top level of a function body, its
 * only assignment, with each read of `$total` after it replaced by the value and the assignment removed. Offered only
 * where that means the same, as PHP's own test suite run before and after showed it must be:
 *  - every other use is a plain read, nothing reaches variables by name, and the function does not return by reference;
 *  - a value that cannot fail or hold an object (literals, the function's parameters, arrays of them, sums of literals)
 *    may go to any number of reads, as long as the parameters it reads keep their values;
 *  - any other value must be of a scalar type, as an object held in the variable lives until the function ends and its
 *    destructor would run sooner, and goes to a single read that is the first thing the next statement evaluates, as a
 *    comparison or a division may fail and must fail where it did.
 */
function inlineVariable(service: Service, doc: Doc, path: Node[]): Action | undefined {
  const { src } = doc;
  const variable = path[path.length - 1];
  const fn = path.findLast((node): node is FunctionDecl => node.kind === 'Function' && node.body !== undefined && node.expr === undefined);
  if (doc.errors.length > 0 || variable?.kind !== 'Variable' || variable.expr || !fn?.body || fn.byRef || variable.name === '$this'
    || fn.params.some((param) => param.name.name === variable.name) || (fn.uses ?? []).some((use) => use.name === variable.name)) {
    return undefined;
  }
  const name = variable.name;
  const statement = fn.body.findIndex((stmt) => stmt.kind === 'Simple' && stmt.keyword === 'expr' && stmt.exprs[0]?.kind === 'Assign'
    && stmt.exprs[0].op === '=' && !stmt.exprs[0].byRef && stmt.exprs[0].target.kind === 'Variable' && stmt.exprs[0].target.name === name);
  const assignment = fn.body[statement];
  const assign = assignment?.kind === 'Simple' ? assignment.exprs[0] as Assign : undefined;
  if (!assignment || !assign || src.slice(assign.end, assignment.end).trim() !== ';') {
    return undefined;
  }
  const value = assign.value;

  /** Whether a use of a variable may change it: an assignment to it or into it, `++`, a reference, or an argument that may be by reference. */
  const writes = (node: Node, ancestors: Node[]): boolean => {
    let child = node;
    for (let n = ancestors.length - 1; n >= 0; n--) {
      const parent = ancestors[n];
      // Through what holds it: `$x[0] = 1` and `[$x] = $list` write $x as surely as `$x = 1` does.
      if (((parent.kind === 'Index' || parent.kind === 'Member') && parent.object === child) || (parent.kind === 'Item' && !parent.byRef) || parent.kind === 'Array') {
        child = parent;
        continue;
      }
      if (parent.kind === 'Arg') {
        const call = ancestors[n - 1];
        if (!call || (call.kind !== 'Call' && call.kind !== 'New') || parent.spread) {
          return true;
        }
        const params = service.callee(doc, ancestors.slice(0, n), true)?.params;
        const position = call.args.indexOf(parent);
        const param = parent.name ? params?.find((each) => each.name === `$${parent.name!.name}`)
          : params?.[position] ?? (params?.at(-1)?.variadic ? params.at(-1) : undefined);
        return !param || param.byRef;
      }
      return (parent.kind === 'Assign' && (parent.target === child || (parent.byRef && parent.value === child)))
        || (parent.kind === 'Unary' && /^(\+\+|--)/.test(parent.op) && parent.operand === child)
        || parent.kind === 'Foreach' || (parent.kind === 'Item' && parent.byRef === true)
        || parent.kind === 'Catch' || parent.kind === 'VarItem' || parent.kind === 'Simple' && /^(global|unset)$/i.test(parent.keyword)
        || (parent.kind === 'Literal' && child === node);
    }
    return false;
  };

  const reads: { node: Node; parent: Node; ancestors: Node[] }[] = [];
  const read = new Set<string>();
  walk(value, (node) => void (node.kind === 'Variable' && !node.expr ? read.add(node.name) : undefined));
  // A parameter taken by value always holds a value; one taken by reference may change behind the function's back.
  const params = new Set(fn.params.filter((param) => !param.byRef && !param.variadic).map((param) => param.name.name));
  const steadyAt = (node: Node): boolean => {
    switch (node.kind) {
      case 'Literal':
        return !node.parts;
      case 'Variable':
        return !node.expr && (params.has(node.name) || node.name === '$this');
      case 'Array':
        return node.items.every((item) => !item.spread && !item.byRef && (!item.key || item.key.kind === 'Literal') && steadyAt(item.value));
      case 'Unary':
        return /^[-+!~]$/.test(node.op) && node.operand?.kind === 'Literal';
      case 'Binary':
        return node.left.kind === 'Literal' && node.right.kind === 'Literal' && !/^[/%]$/.test(node.op);
      default:
        return false;
    }
  };
  /** Whether a value is surely no object: what PHP's operators give, or a scalar type the service can tell. */
  const scalar = (node: Node): boolean => {
    switch (node.kind) {
      case 'Literal':
        return true;
      case 'Binary':
        // A comparison, `!` and the like give a bool, `.` a string, `<=>` an int; arithmetic gives an object only for one.
        return /^(===?|!==?|<>|<=?|>=?|<=>|&&|\|\||and|or|xor|instanceof|\.)$/i.test(node.op) || (scalar(node.left) && scalar(node.right));
      case 'Unary':
        return node.op === '!' || (/^[-+~]$/.test(node.op) && node.operand !== undefined && scalar(node.operand));
      case 'Cast':
        return /^(int|integer|float|double|string|bool|boolean)$/i.test(node.type.replace(/[()\s]/g, ''));
      case 'Ternary':
        return scalar(node.then ?? node.cond) && scalar(node.else);
      default: {
        const type = service.typeOf(doc, node);
        return type !== undefined && SCALAR.test(type.replace(/\s/g, ''));
      }
    }
  };
  const steady = steadyAt(value);
  if (!steady && !scalar(value)) {
    return undefined;
  }
  let safe = true;
  walk(fn, (node, ancestors) => {
    if (!safe) {
      return false;
    }
    if (node.kind === 'Variable' && node.expr) {
      safe = false;
    } else if (node.kind === 'Call' && node.callee.kind === 'Name' && BY_NAME.test(node.callee.name)) {
      safe = false;
    } else if ((node.kind === 'Unary' && BY_NAME.test(node.op)) || (node.kind === 'Simple' && BY_NAME.test(node.keyword))) {
      safe = false;
    } else if (node.kind === 'Variable' && node !== assign.target) {
      const inner = ancestors.indexOf(fn) < ancestors.length - 1 && ancestors.slice(ancestors.indexOf(fn) + 1).some((each) => each.kind === 'Function');
      if (node.name === name) {
        // A use inside a closure, an arrow function or before the assignment has its own reading of the variable.
        if (inner || node.start < assignment.end || writes(node, ancestors)) {
          safe = false;
        } else {
          reads.push({ node, parent: ancestors[ancestors.length - 1], ancestors: [...ancestors] });
        }
      } else if (read.has(node.name) && node.start > assign.start && writes(node, ancestors)) {
        // The value would be read later than it was, after a variable it reads has changed.
        safe = false;
      }
    }
    return true;
  });
  if (!safe || reads.length === 0) {
    return undefined;
  }
  if (!steady) {
    // A value with effects of its own runs once, where it ran: read once, in the next statement, ahead of anything that runs there.
    const next = fn.body[statement + 1];
    const only = reads[0];
    let before = false;
    if (next) {
      walk(next, (node) => {
        before ||= node !== next && node.end <= only.node.start && !INERT.has(node.kind);
        return !before;
      });
    }
    // Read in a loop it would run many times; after `&&`, `?:` or the like, perhaps not at all; under `@`, silenced.
    const looped = only.ancestors.some((each) => each.start >= (next?.start ?? 0) && each !== fn
      && (/^(Loop|Foreach|Function|Switch|Match|Ternary)$/.test(each.kind) || (each.kind === 'Binary' && /^(&&|\|\||\?\?|and|or)$/i.test(each.op))
        || (each.kind === 'Unary' && each.op === '@')));
    if (reads.length !== 1 || !next || only.node.start < next.start || only.node.end > next.end || before || looped) {
      return undefined;
    }
  }
  const valueText = src.slice(value.start, value.end);
  // A variable that names a class (`new $c`, `$c::X`), a static member, or what is called (`$f()`) is read by PHP
  // otherwise than any value written in its place: `null::class` names a class "null", `'A::m'()` calls as compiled.
  if (reads.some(({ node, parent }) => (parent.kind === 'New' && parent.class === node) || (parent.kind === 'Static' && (parent.member === node || parent.class === node))
    || (parent.kind === 'Call' && parent.callee === node))) {
    return undefined;
  }
  const replacement = (node: Node, parent: Node): string => {
    // `$obj->$name` names the property by the variable's value: the value goes in braces.
    if (parent.kind === 'Member' && parent.name === node) {
      return `{${valueText}}`;
    }
    const bare = (ATOMIC.has(value.kind) && !value.paren) || parent.kind === 'Arg' || (parent.kind === 'Item' && parent.value === node)
      || (parent.kind === 'Assign' && parent.value === node) || parent.kind === 'Simple' || (parent.kind === 'Arm' && parent.body === node);
    return bare ? valueText : `(${valueText})`;
  };
  // The assignment goes with its line when it has the line to itself.
  const lineStart = src.lastIndexOf('\n', assignment.start - 1) + 1;
  const lineEnd = src.indexOf('\n', assignment.end);
  const whole = src.slice(lineStart, assignment.start).trim() === '' && src.slice(assignment.end, lineEnd < 0 ? src.length : lineEnd).trim() === '';
  const removed = whole ? { start: lineStart, end: lineEnd < 0 ? src.length : lineEnd + 1, text: '' } : { start: assignment.start, end: assignment.end, text: '' };
  const edits: Edit[] = [removed, ...reads.map(({ node, parent }) => ({ start: node.start, end: node.end, text: replacement(node, parent) }))];
  // What comes out must parse, or nothing is offered.
  let after = src;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    after = after.slice(0, edit.start) + edit.text + after.slice(edit.end);
  }
  return openDoc(doc.uri, after).errors.length === 0 ? { title: `Inline variable ${name}`, edits, refactor: 'inline' } : undefined;
}

/** What a doc comment written for a declaration holds, before the summary is typed. */
export interface DocTemplate {
  /** `function`, `class`, `property` or `const`. */
  kind: string;
  /** Each parameter's declared type, when it has one, and its name as `@param` writes it: `$a`, `...$rest`, `&$out`. */
  params: { type?: string; name: string }[];
  /** The declared return type, when there is one other than `void`, `never` or none. */
  returns?: string;
  /** The classes the body throws with `throw new X` outside any `try` and any closure, as written. */
  throws: string[];
}

/**
 * The doc comment template for the declaration that begins right after
 * `offset`, past white space only: a function or method, a class, a property
 * or a constant. Undefined when no declaration begins there.
 */
export function docTemplate(doc: Doc, offset: number): DocTemplate | undefined {
  let found: Node | undefined;
  walk(doc.program, (node) => {
    if (found || node.end <= offset) {
      return false;
    }
    if (node.start >= offset && (node.kind === 'Function' || node.kind === 'Class' || node.kind === 'Property' || node.kind === 'Const' || node.kind === 'Case')) {
      found = doc.src.slice(offset, node.start).trim() === '' ? node : undefined;
      return false;
    }
    return node.start < offset;
  });
  const node = found;
  if (!node || (node.kind === 'Function' && !node.name)) {
    return undefined;
  }
  if (node.kind !== 'Function') {
    return { kind: node.kind === 'Class' ? node.classKind : node.kind === 'Property' ? 'property' : 'const', params: [], throws: [] };
  }
  const params = node.params.map((param) => ({
    type: param.type?.text, name: `${param.byRef ? '&' : ''}${param.variadic ? '...' : ''}${param.name.name}`,
  }));
  const returns = node.returnType?.text;
  const throws = new Set<string>();
  for (const statement of node.body ?? []) {
    walk(statement, (inner) => {
      if (inner.kind === 'Function' || inner.kind === 'Try' || inner.kind === 'Class') {
        return false;
      }
      if (inner.kind === 'Unary' && inner.op === 'throw' && inner.operand?.kind === 'New' && inner.operand.class.kind === 'Name') {
        throws.add(inner.operand.class.name);
      }
      return true;
    });
  }
  return { kind: 'function', params, returns: returns && !/^(void|never)$/i.test(returns) ? returns : undefined, throws: [...throws] };
}

/**
 * The fixes that are safe to apply to a whole file unasked, as the editor's Fix All and
 * `editor.codeActionsOnSave` do: the unused imports taken out. Nothing while the file has a syntax error.
 */
export function fixAll(doc: Doc): Edit[] {
  return doc.errors.length > 0 ? [] : removeImports(doc, unusedImports(doc));
}

/**
 * Imports every unresolved short class name in `doc` that exactly one indexed class answers to.
 * Returns `undefined` when fewer than `minCount` classes qualify.
 */
export function importMissingClasses(service: Service, doc: Doc, minCount = 1): Action | undefined {
  const missing = new Map<string, { context: ReturnType<typeof contextAt>; fqns: Set<string> }>();
  walk(doc.program, (inner, ancestors) => {
    if (inner.kind === 'Name' && inner.as === 'class' && !inner.name.includes('\\') && ancestors.at(-1)?.kind !== 'UseItem' && !service.resolve(doc, [...ancestors, inner])) {
      const here = contextAt(doc.info, inner.start);
      const key = `${here.insertAt}:${inner.name.toLowerCase()}`;
      if (!missing.has(key)) {
        const wanted = inner.name.toLowerCase();
        const fqns = new Set<string>();
        service.index.eachInitial('class', wanted.charCodeAt(0), (sym) => {
          if (sym.name.toLowerCase() === wanted && service.importable(here, sym)) {
            fqns.add(sym.fqn);
          }
          return fqns.size < 2;
        });
        missing.set(key, { context: here, fqns });
      }
    }
    return true;
  });
  const sure = [...missing.values()].filter(({ fqns }) => fqns.size === 1);
  if (sure.length < minCount) {
    return undefined;
  }
  const eol = eolOf(doc.src);
  // One edit per place imports go, the names sorted, as several inserts at one offset have no order of their own.
  const byPlace = new Map<number, { context: ReturnType<typeof contextAt>; fqns: string[] }>();
  sure.forEach(({ context: here, fqns }) => void (byPlace.get(here.insertAt)?.fqns.push(...fqns) ?? byPlace.set(here.insertAt, { context: here, fqns: [...fqns] })));
  const edits = [...byPlace.values()].map(({ context: here, fqns }) => {
    const lines = fqns.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())).map((fqn, n) => (n === 0 ? importEdit(here, fqn).text : `${eol}use ${fqn};`));
    return { start: here.insertAt, end: here.insertAt, text: lines.join('') };
  });
  const title = sure.length === 1 ? `Import ${[...sure[0].fqns][0]}` : `Import ${sure.length} missing classes`;
  return { title, edits, fixes: 'undefined-class', wholeFile: true };
}

/** The fixes on offer for a selection. `load` parses another file, for the declarations a fix copies from. */
export async function actions(service: Service, doc: Doc, span: Span, load: (uri: string) => Promise<Doc | undefined>): Promise<Action[]> {
  const out: Action[] = [];
  const touches = (other: Span): boolean => other.start <= span.end && span.start <= other.end;

  const unused = unusedImports(doc);
  const selected = unused.filter(({ item }) => touches(item));
  const one = removeImports(doc, selected);
  if (one.length > 0) {
    out.push({ title: selected.length === 1 ? `Remove unused import '${selected[0].item.name.name}'` : 'Remove unused imports', edits: one, fixes: 'unused-import', preferred: true });
  }
  const all = removeImports(doc, unused);
  if (all.length > 0 && unused.length > selected.length) {
    out.push({ title: 'Remove all unused imports', edits: all, fixes: selected.length > 0 ? 'unused-import' : undefined, wholeFile: true });
  }

  const path = pathAt(doc.program, span.start);
  const node = path[path.length - 1];
  if (node.kind === 'Name' && node.as === 'class' && !node.name.includes('\\') && path[path.length - 2]?.kind !== 'UseItem' && !service.resolve(doc, path)) {
    const context = contextAt(doc.info, node.start);
    const wanted = node.name.toLowerCase();
    const imports: Action[] = [];
    service.index.eachInitial('class', wanted.charCodeAt(0), (sym) => {
      if (sym.name.toLowerCase() === wanted && service.importable(context, sym)) {
        imports.push({ title: `Import ${sym.fqn}`, edits: [{ ...importEdit(context, sym.fqn), start: context.insertAt, end: context.insertAt }], fixes: 'undefined-class' });
      }
      return imports.length < 12;
    });
    if (imports.length === 1) {
      imports[0].preferred = true;
    }
    out.push(...imports);
    // No class has the name, so the classes whose names are a letter or two from it are offered instead.
    if (!out.some((action) => action.fixes === 'undefined-class')) {
      const classes: Sym[] = [];
      service.index.each('class', (sym) => (classes.push(sym), true));
      for (const sym of closest(node.name, classes, (candidate) => candidate.name)) {
        const here = resolveName(context, sym.name, 'class').toLowerCase() === sym.fqn.toLowerCase();
        const renamed = { start: node.start, end: node.end, text: here || service.importable(context, sym) ? sym.name : `\\${sym.fqn}` };
        out.push({
          title: `Change to '${sym.name}'${here ? '' : ` (${sym.fqn})`}`,
          edits: here || !service.importable(context, sym) ? [renamed] : [renamed, { ...importEdit(context, sym.fqn), start: context.insertAt, end: context.insertAt }],
          fixes: 'undefined-class',
          guess: true,
        });
      }
    }
    // Every class name in the file that nothing resolves and exactly one indexed class answers to, imported at once.
    const bulk = importMissingClasses(service, doc, 2);
    if (bulk) {
      out.push(bulk);
    }
  }
  // A class no file declares, and that no import would bring in, can be written: an interface after `implements`,
  // a trait where a class uses one, and a class anywhere else. It is offered only where the name is reported missing.
  const above = path[path.length - 2];
  if (node.kind === 'Name' && node.as === 'class' && above?.kind !== 'UseItem' && !/^\\?(self|static|parent)$/i.test(node.name)
    && !service.resolve(doc, path) && !out.some((action) => action.title.startsWith('Import '))) {
    const fqn = resolveName(contextAt(doc.info, node.start), node.name, 'class');
    const kind = above?.kind === 'TraitUse' ? 'trait'
      : above?.kind === 'Class' && (above.implements.includes(node) || (above.classKind === 'interface' && above.extends.includes(node))) ? 'interface' : 'class';
    out.push({ title: `Create ${kind} ${fqn}`, edits: [], fixes: 'undefined-class', guess: true, declares: { fqn, kind } });
  }

  // A function or constant no file declares in this namespace: offer `use function` / `use const` for namespaced
  // declarations, plus nearby typo suggestions.
  if (node.kind === 'Name' && (node.as === 'function' || node.as === 'const') && !node.name.includes('\\') && !service.resolve(doc, path)) {
    const asKind = node.as;
    const context = contextAt(doc.info, node.start);
    const wanted = asKind === 'function' ? node.name.toLowerCase() : node.name;
    const importMatches: Sym[] = [];
    const reachable: Sym[] = [];
    service.index.each(asKind, (sym) => {
      if (sym.fqn.includes('\\') && (asKind === 'function' ? sym.name.toLowerCase() === wanted : sym.name === wanted)) {
        importMatches.push(sym);
      }
      if (!sym.fqn.includes('\\') || resolveName(context, sym.name, asKind).toLowerCase() === sym.fqn.toLowerCase()) {
        reachable.push(sym);
      }
      return true;
    });
    const fixKind = asKind === 'function' ? 'undefined-function' : 'undefined-constant';
    for (const sym of importMatches) {
      const edit = importEdit(context, sym.fqn, asKind);
      out.push({
        title: `Import ${asKind} ${sym.fqn}`,
        edits: [{ start: edit.offset, end: edit.offset, text: edit.text }],
        fixes: fixKind,
        preferred: importMatches.length === 1,
      });
    }
    if (asKind === 'function') {
      // Called as a function from inside a method of a class that has a method of that name: what was meant is surely
      // the method. Only straight from the method's own body, where `$this` and `self` are the class's; a closure
      // there may be bound to another object.
      const call = path[path.length - 2];
      const owner = path.findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
      const fn = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function');
      const ownerSym = owner?.name && doc.info.byStart.get(owner.name.start);
      const method = call?.kind === 'Call' && call.callee === node && !call.paren && fn && ownerSym && owner!.members.includes(fn)
        ? service.index.member(ownerSym.fqn, ['method'], node.name) : undefined;
      if (method && (method.modifiers.includes('static') || !fn!.modifiers.includes('static'))) {
        const prefix = method.modifiers.includes('static') ? 'self::' : '$this->';
        out.push({ title: `Change to '${prefix}${method.name}()'`, edits: [{ start: node.start, end: node.start, text: prefix }], fixes: 'undefined-function', preferred: true });
      }
    }
    if (importMatches.length === 0) {
      for (const sym of closest(node.name, reachable, (candidate) => candidate.name)) {
        out.push({ title: `Change to '${sym.name}'`, edits: [{ start: node.start, end: node.end, text: sym.name }], fixes: fixKind, guess: true });
      }
    }
  }

  const cls = path.findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
  const sym = cls?.name && touches(cls.name) ? doc.info.byStart.get(cls.name.start) : undefined;
  const methods = sym && doc.errors.length === 0 ? unimplemented(service.index, sym) : [];
  if (cls && methods.length > 0) {
    const edits = await implement(doc, cls, methods, load);
    if (edits.length > 0) {
      out.push({ title: methods.length === 1 ? `Implement ${methods[0].name}()` : `Implement ${methods.length} missing methods`, edits, fixes: 'unimplemented', preferred: true });
    }
  }
  if (doc.errors.length === 0) {
    if (cls && sym) {
      out.push(...await overrides(service, doc, cls, sym, load));
      const extracted = extractInterface(service, doc, cls, sym);
      if (extracted) {
        out.push(extracted);
      }
    }
    if (cls) {
      out.push(...promote(doc, cls, touches));
    }
    const matchNode = path.findLast((node): node is Extract<Node, { kind: 'Match' }> => node.kind === 'Match');
    if (matchNode) {
      const gap = missingEnumCases(service, doc, matchNode);
      if (gap) {
        const ctx = contextAt(doc.info, matchNode.start);
        const existingStatic = matchNode.arms.flatMap((arm) => arm.conds)
          .find((cond): cond is Extract<Node, { kind: 'Static' }> => cond.kind === 'Static' && cond.class.kind === 'Name');
        const enumName = existingStatic ? (existingStatic.class as Extract<Node, { kind: 'Name' }>).name
          : resolveName(ctx, gap.enumSym.name, 'class').toLowerCase() === gap.enumSym.fqn.toLowerCase() ? gap.enumSym.name : `\\${gap.enumSym.fqn}`;
        const closeBrace = doc.src.lastIndexOf('}', matchNode.end);
        if (closeBrace > matchNode.start) {
          const lineStartOffset = doc.src.lastIndexOf('\n', matchNode.start) + 1;
          const matchIndent = doc.src.slice(lineStartOffset, matchNode.start).match(/^[ \t]*/)?.[0] ?? '';
          const armIndent = `${matchIndent}    `;
          const lastArm = matchNode.arms[matchNode.arms.length - 1];
          const needsComma = lastArm !== undefined && !doc.src.slice(lastArm.end, closeBrace).trimStart().startsWith(',');
          const eol = eolOf(doc.src);
          const added = gap.missing.map((item) => `${armIndent}${enumName}::${item.name} => null,`).join(eol);
          const edits: Edit[] = [];
          if (needsComma) {
            edits.push({ start: lastArm.end, end: lastArm.end, text: ',' });
          }
          const insertAt = doc.src.lastIndexOf('\n', closeBrace);
          const sameLineAsLast = lastArm !== undefined && insertAt < lastArm.end;
          if (sameLineAsLast) {
            const commaMatch = /^\s*,/.exec(doc.src.slice(lastArm.end, closeBrace));
            const at = lastArm.end + (commaMatch?.[0].length ?? 0);
            edits.length = 0;
            edits.push({ start: at, end: at, text: `${commaMatch ? '' : ','}${eol}${added}${eol}${matchIndent}` });
          } else {
            const beforeClose = insertAt >= matchNode.start ? insertAt + 1 : closeBrace;
            edits.push({ start: beforeClose, end: beforeClose, text: insertAt >= matchNode.start ? `${added}${eol}` : `${eol}${added}${eol}${matchIndent}` });
          }
          out.push({ title: `Add missing enum ${gap.missing.length === 1 ? 'case' : 'cases'}`, edits, fixes: 'match-enum', preferred: true });
        }
      }
    }
    // Add inferred return type on an untyped function/method header with a non-empty body.
    const untypedFn = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function' && !candidate.returnType && candidate.name !== undefined && ((candidate.body !== undefined && candidate.body.length > 0) || candidate.expr !== undefined));
    if (untypedFn?.name && touches(untypedFn.name) && !/^__(construct|destruct)$/i.test(untypedFn.name.name)) {
      const owner = path[path.lastIndexOf(untypedFn) - 1];
      if (owner?.kind !== 'Property' && owner?.kind !== 'Param') {
        const inferred = service.inferredReturnType(doc, untypedFn);
        if (inferred) {
          out.push({
            title: `Add return type '${inferred.text.slice(2)}'`,
            edits: [{ start: inferred.offset, end: inferred.offset, text: inferred.text }],
            refactor: 'rewrite',
          });
        }
      }
    }
    // Remove unreachable code at the selection — only walk when an enclosing statement list has a prior leaving candidate.
    const maybeUnreachable = path.some((anc) => {
      const list = anc.kind === 'Block' || anc.kind === 'Function' || anc.kind === 'Catch' || anc.kind === 'SwitchCase' || anc.kind === 'Namespace' || anc.kind === 'Program'
        ? anc.body : anc.kind === 'Try' ? [...anc.body, ...(anc.finally ?? [])] : undefined;
      return list !== undefined && list.some((s) => s.end <= span.start && (s.kind === 'Simple' || s.kind === 'If' || s.kind === 'Switch' || s.kind === 'Try' || s.kind === 'Block'));
    });
    const dead = maybeUnreachable ? unreachable(doc).find(touches) : undefined;
    if (dead) {
      out.push({ title: 'Remove unreachable code', edits: [cut(doc.src, dead)], fixes: 'unreachable', preferred: true });
    }
    // Remove an unused private method, single property, or single constant — only scan the file when the cursor touches one.
    const privateDecl = path.findLast((candidate): candidate is FunctionDecl | Property | Extract<Node, { kind: 'Const' }> =>
      (candidate.kind === 'Function' && candidate.modifiers.includes('private') && candidate.name !== undefined && touches(candidate.name))
      || (candidate.kind === 'Property' && candidate.modifiers.includes('private') && candidate.items.length === 1 && touches(candidate.items[0].name))
      || (candidate.kind === 'Const' && candidate.modifiers.includes('private') && candidate.items.length === 1 && touches(candidate.items[0].name)));
    if (privateDecl) {
      const deadPrivate = unusedPrivates(doc).find(touches);
      if (deadPrivate) {
        const nameStart = privateDecl.kind === 'Function' ? privateDecl.name!.start : privateDecl.items[0].name.start;
        if (nameStart === deadPrivate.start) {
          const label = privateDecl.kind === 'Function' ? `method '${privateDecl.name?.name ?? ''}'`
            : privateDecl.kind === 'Property' ? `property '${privateDecl.items[0].name.name}'` : `constant '${privateDecl.items[0].name.name}'`;
          out.push({ title: `Remove unused private ${label}`, edits: [cut(doc.src, privateDecl)], fixes: 'unused-private' });
        }
      }
    }
    // Typo suggestions for undefined variables (offered only when `undefined-variable` is reported).
    if (node.kind === 'Variable' && node.name !== '$this') {
      const fn = path.findLast((candidate): candidate is FunctionDecl => candidate.kind === 'Function');
      if (fn) {
        const known = new Set<string>(fn.params.map((param) => param.name.name));
        for (const used of fn.uses ?? []) {
          known.add(used.name);
        }
        walk(fn, (inner, ancestors) => {
          if (inner !== fn && (inner.kind === 'Function' || inner.kind === 'Class')) {
            return false;
          }
          if (inner.kind === 'Variable' && inner.name !== node.name && stored([...ancestors, inner])) {
            known.add(inner.name);
          }
          return true;
        });
        for (const candidate of closest(node.name, [...known], (item) => item)) {
          out.push({ title: `Change to '${candidate}'`, edits: [{ start: node.start, end: node.end, text: candidate }], fixes: 'undefined-variable', guess: true });
        }
      }
    }
    // Typo suggestions for undefined methods and class constants (offered only when reported).
    if (node.kind === 'Ident' && (above?.kind === 'Member' || (above?.kind === 'Static' && !above.braced)) && !service.resolve(doc, path)) {
      const grand = path[path.length - 3];
      const called = grand?.kind === 'Call' && grand.callee === above && !above.paren;
      const staticRef = above.kind === 'Static' && above.class.kind === 'Name' ? above.class.name.toLowerCase() : undefined;
      const isSelfRef = staticRef === 'self' || staticRef === 'static' || staticRef === 'parent';
      let receiverType: string | undefined;
      if (above.kind === 'Member') {
        receiverType = service.typeOf(doc, above.object);
      } else if (isSelfRef) {
        const ownerDecl = path.findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
        const ownerSym = ownerDecl?.name ? doc.info.byStart.get(ownerDecl.name.start) : undefined;
        const targetFqn = staticRef === 'parent' ? ownerSym?.extends?.[0] : ownerSym?.fqn;
        receiverType = targetFqn ? `\\${targetFqn}` : undefined;
      } else if (above.class.kind === 'Name') {
        receiverType = `\\${resolveName(contextAt(doc.info, above.start), above.class.name, 'class')}`;
      } else {
        receiverType = service.typeOf(doc, above.class);
      }
      const clsName = receiverType && /^\\[\w\\]+$/.test(receiverType) ? receiverType.slice(1) : undefined;
      if (clsName) {
        const members = service.index.members(clsName);
        if (called) {
          const methods = members.filter((m) => m.kind === 'method' && (above.kind !== 'Static' || isSelfRef || m.modifiers.includes('static')));
          for (const sym of closest(node.name, methods, (m) => m.name)) {
            out.push({ title: `Change to '${sym.name}()'`, edits: [{ start: node.start, end: node.end, text: sym.name }], fixes: 'undefined-method', guess: true });
          }
        } else if (above.kind === 'Static') {
          const consts = members.filter((m) => m.kind === 'classConst' || m.kind === 'case');
          for (const sym of closest(node.name, consts, (m) => m.name)) {
            out.push({ title: `Change to '${sym.name}'`, edits: [{ start: node.start, end: node.end, text: sym.name }], fixes: 'undefined-constant', guess: true });
          }
        }
      }
    }
    out.push(...rewrites(service, doc, span, path));
  }
  const organized = doc.errors.length === 0 ? organizeImports(doc, unused) : [];
  if (organized.length > 0) {
    out.push({ title: 'Organize imports', edits: organized, organize: true });
  }
  return doc.errors.length === 0 ? [...out, ...createMissing(service, doc, path), ...generate(doc, path, touches)] : out;
}
