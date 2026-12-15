/**
 * A formatter that only moves whitespace: it sets each line's indent from the
 * brackets around it, adds a space where one is plainly missing, and trims
 * line ends. Apart from the brace style and the line width asked for, it
 * never joins or splits lines. It never touches a string, a heredoc or inline HTML, and gives up
 * unless the tokens come out the same.
 */
import type { Edit } from './actions';
import { walk, type Node } from './ast';
import { lex, type Token } from './lexer';
import { parse } from './parser';

/**
 * Where an opening brace goes. `keep` leaves it where it is written. `per`
 * puts the brace of a class or a function declaration on the next line and
 * every other on the line it opens, as PHP-FIG's PER Coding Style does;
 * `allman` puts every block's brace, and `else`, `catch` and `finally`, on a
 * line of their own; `k&r` keeps every brace on the line it opens.
 */
export type BraceStyle = 'keep' | 'per' | 'allman' | 'k&r';

/**
 * The parts of a project's coding style the formatter can apply, by the style's name. Only what the style requires
 * of whitespace and brace placement is here; a rule the formatter has no step for is left to the style's own tool.
 * PER asks for a trailing comma in every multi-line list; the others ask for it in arrays alone, or not at all, and
 * the formatter's commas reach other lists too, so they leave it off.
 */
export const FORMAT_PRESETS: Record<string, Partial<Pick<FormatOptions, 'braces' | 'align' | 'trailingCommas' | 'tabSize' | 'insertSpaces'>>> = {
  psr12: { braces: 'per', tabSize: 4, insertSpaces: true },
  per: { braces: 'per', tabSize: 4, insertSpaces: true, trailingCommas: true },
  laravel: { braces: 'per', tabSize: 4, insertSpaces: true },
  wordpress: { braces: 'k&r', insertSpaces: false, align: true },
  drupal: { braces: 'k&r', tabSize: 2, insertSpaces: true },
};

export interface FormatOptions {
  tabSize: number;
  insertSpaces: boolean;
  braces?: BraceStyle;
  /** Line up the `=` of consecutive assignments and constants, and the `=>` of an array's items, one per line. */
  align?: boolean;
  /** End a multi-line array, and the lists `phpVersion` allows it in, with a comma after the last item. */
  trailingCommas?: boolean;
  /** The PHP version the code is for, `8.2`; a list other than an array gets a trailing comma only when this allows it. */
  phpVersion?: string;
  /** Put each item of a list on a line of its own when the line it is on is longer than this many columns. 0 or none leaves lines as they are. */
  wrapAt?: number;
}

/** The words that head a block, as found by walking back from its `{`. */
const BLOCK_WORDS = new Set([
  'function', 'class', 'interface', 'trait', 'enum', 'if', 'elseif', 'else', 'for', 'foreach', 'while', 'do', 'switch', 'try', 'catch', 'finally', 'declare', 'match',
]);
/** What may stand between a block's head word and its `{`: names, `\`, and the punctuation of types and lists. Brackets are skipped whole. */
const HEAD_OPS = new Set(['\\', ',', ':', '?', '|', '&']);

/** For each `{` that opens a block, the word heading it and whether it declares a class or function rather than holding code. */
function blockHead(tokens: Token[], at: number): { word: string; declares: boolean } | undefined {
  let depth = 0;
  for (let n = at - 1; n > 0; n--) {
    const token = tokens[n];
    if (token.kind === 'op' && (token.text === ')' || token.text === ']')) {
      depth++;
    } else if (token.kind === 'op' && (token.text === '(' || token.text === '[' || token.text === '#[')) {
      depth--;
      if (depth < 0) {
        return undefined;
      }
    } else if (depth === 0) {
      const word = token.kind === 'name' ? token.text.toLowerCase() : '';
      if (BLOCK_WORDS.has(word)) {
        const next = tokens[tokens[n + 1]?.text === '&' ? n + 2 : n + 1];
        // A function with a name is declared; one without is a closure. `new class` is an expression.
        const declares = word === 'function' ? next?.kind === 'name' && n + 1 < at
          : ['class', 'interface', 'trait', 'enum'].includes(word) ? !tokens.slice(Math.max(n - 3, 0), n).some((before) => before.kind === 'name' && before.text.toLowerCase() === 'new') : false;
        return { word, declares };
      }
      if (token.kind !== 'name' && !(token.kind === 'op' && HEAD_OPS.has(token.text))) {
        return undefined;
      }
    }
  }
  return undefined;
}

/**
 * `src` with its block braces, and with `else`, `catch` and `finally`, moved
 * to the lines `style` puts them on. Only a gap of plain whitespace is
 * changed, a block written on one line is left on it, and PER keeps the
 * brace after a declaration whose head runs over more than one line beside
 * the `)` that ends it. The indent is left to the formatter.
 */
function placeBraces(src: string, tokens: Token[], style: Exclude<BraceStyle, 'keep'>, eol: string): string {
  const gap = (n: number): string => src.slice(tokens[n - 1].end, tokens[n].start);
  const plain = (n: number): boolean => /^\s*$/.test(gap(n));
  // The line each token starts on, counted once.
  const lines: number[] = [];
  for (let n = 0, line = 0, at = 0; n < tokens.length; n++) {
    for (; at < tokens[n].start; at++) {
      line += src.charCodeAt(at) === 10 ? 1 : 0;
    }
    lines.push(line);
  }
  // Where each `{` closes, so a block on one line can be told apart.
  const closes = new Map<number, number>();
  const open: number[] = [];
  for (let n = 0; n < tokens.length; n++) {
    const text = tokens[n].kind === 'op' ? tokens[n].text : '';
    if (text === '{') {
      open.push(n);
    } else if (text === '}') {
      const from = open.pop();
      if (from !== undefined) {
        closes.set(from, n);
      }
    }
  }
  const changes: { at: number; text: string }[] = [];
  for (let n = 1; n < tokens.length; n++) {
    const token = tokens[n];
    if (token.kind === 'op' && token.text === '{' && plain(n)) {
      const head = blockHead(tokens, n);
      const close = closes.get(n);
      if (!head || head.word === 'match' || close === undefined || lines[n] === lines[close]) {
        continue;
      }
      let below = style === 'allman' || (style === 'per' && head.declares);
      // PER: `) {` stays together after a function/method head that runs over lines; class-like headers keep `{` on its own line.
      if (below && style === 'per' && head.word === 'function') {
        let start = n - 1;
        while (start > 0 && !(tokens[start].kind === 'name' && tokens[start].text.toLowerCase() === head.word)) {
          start--;
        }
        if (src.slice(tokens[start].start, tokens[n - 1].end).includes('\n')) {
          below = false;
        }
      }
      const has = gap(n).includes('\n');
      if (below && !has) {
        changes.push({ at: n, text: eol });
      } else if (!below && has) {
        changes.push({ at: n, text: ' ' });
      }
    } else if (token.kind === 'name' && /^(else|elseif|catch|finally)$/i.test(token.text) && tokens[n - 1].text === '}' && plain(n)) {
      // Only after a block whose `}` starts its line: `{ a(); } else { b(); }` stays on one line.
      const lineStart = src.lastIndexOf('\n', tokens[n - 1].start - 1) + 1;
      if (src.slice(lineStart, tokens[n - 1].start).trim() !== '') {
        continue;
      }
      const has = gap(n).includes('\n');
      if (style === 'allman' && !has) {
        changes.push({ at: n, text: eol });
      } else if (style !== 'allman' && has) {
        changes.push({ at: n, text: ' ' });
      }
    }
  }
  let out = '';
  let from = 0;
  for (const change of changes) {
    out += src.slice(from, tokens[change.at - 1].end) + change.text;
    from = tokens[change.at].start;
  }
  return out + src.slice(from);
}

/** The items of each list node: a call's arguments, an array's items, a function's parameters and `use` list, an attribute's arguments. */
function listsOf(node: Node): readonly { start: number; end: number }[][] {
  switch (node.kind) {
    case 'Call': case 'New': case 'Attr': return [node.args];
    case 'Array': return [node.items];
    case 'Function': return [node.params, node.uses ?? []];
    default: return [];
  }
}

/**
 * `src` with the items of a list put one to a line, between its brackets,
 * where the line holding the whole list is wider than `width` columns, or
 * undefined when no line is. Of the lists on such a line, the one that opens
 * first is broken; `format` indents the result and asks again, so a long call
 * inside a long call is broken in a later round. A list of one item is left
 * alone, and so is one with anything but white space between its items and
 * commas: a comment, or an item missing from an array. Only line breaks are
 * added. A line is measured without the spaces `align` adds before `=` and
 * `=>`, so lining up never decides what is broken.
 */
function wrap(src: string, width: number, tabSize: number): string | undefined {
  const { program, errors } = parse(src);
  if (errors.length > 0) {
    return undefined;
  }
  const lineStart = (offset: number): number => src.lastIndexOf('\n', offset - 1) + 1;
  const lineEnd = (offset: number): number => (src.indexOf('\n', offset) + 1 || src.length + 1) - 1;
  const widths = new Map<number, number>();
  const wide = (start: number): boolean => {
    if (!widths.has(start)) {
      const line = src.slice(start, lineEnd(start)).replace(/\r$/, '').replace(/\t/g, ' '.repeat(tabSize));
      widths.set(start, line.replace(/(\S) {2,}(?==>? )/g, '$1 ').length);
    }
    return widths.get(start)! > width;
  };
  // The offset after the white space that ends before `offset`, and the offset of the first that is not white space from `offset` on.
  const back = (offset: number): number => {
    while (offset > 0 && /\s/.test(src[offset - 1])) {
      offset--;
    }
    return offset;
  };
  const ahead = (offset: number): number => {
    while (offset < src.length && /\s/.test(src[offset])) {
      offset++;
    }
    return offset;
  };
  // The first list to break on each line that is too wide, by the line's start.
  const chosen = new Map<number, { open: number; gaps: [number, number][]; close: number }>();
  walk(program, (node) => {
    for (const items of listsOf(node)) {
      if (items.length < 2) {
        continue;
      }
      const open = back(items[0].start) - 1;
      const last = items[items.length - 1];
      let close = ahead(last.end);
      close = src[close] === ',' ? ahead(close + 1) : close;
      const start = lineStart(open);
      if (!'(['.includes(src[open]) || !')]'.includes(src[close]) || lineStart(close) !== start || !wide(start)) {
        continue;
      }
      const gaps: [number, number][] = [];
      for (let n = 1; n < items.length; n++) {
        const comma = ahead(items[n - 1].end);
        if (src[comma] !== ',' || ahead(comma + 1) !== items[n].start) {
          break;
        }
        gaps.push([comma + 1, items[n].start]);
      }
      const seen = chosen.get(start);
      if (gaps.length === items.length - 1 && !src.slice(open, close).includes('<<<') && (!seen || open < seen.open)) {
        chosen.set(start, { open, gaps, close });
      }
    }
  });
  if (chosen.size === 0) {
    return undefined;
  }
  const edits = [...chosen.values()].flatMap(({ open, gaps, close }) => [[open + 1, open + 1], ...gaps, [back(close), close]] as [number, number][])
    .sort((a, b) => a[0] - b[0]);
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const parts: string[] = [];
  let from = 0;
  for (const [start, end] of edits) {
    parts.push(src.slice(from, start), eol);
    from = end;
  }
  return parts.join('') + src.slice(from);
}

/** Whether a `major.minor` version is at least `want`. */
const atLeast = (version: string | undefined, want: number[]): boolean => {
  const [major, minor] = (version ?? '').split('.').map(Number);
  return major > want[0] || (major === want[0] && minor >= want[1]);
};

/**
 * `src` with a comma after the last item of each list whose closing bracket
 * is on a line below that item, with only white space between them. Arrays
 * take it in every version of PHP; the arguments of a call from PHP 7.3, and
 * parameters and a closure's `use` list from PHP 8.0, so those are left alone
 * unless `version` says the code is for such a PHP. An array that is assigned
 * into (`[$a, $b] = ...`, `list()`, a `foreach` target) is left alone, and so
 * is a list whose last item is a heredoc, a call to `f(...)` that makes a
 * closure, and a language construct written like a call (`isset`, `empty`).
 */
function addCommas(src: string, version?: string): string {
  const { program, errors } = parse(src);
  if (errors.length > 0) {
    return src;
  }
  const patterns = new Set<Node>();
  const mark = (node: Node | undefined): void => {
    if (node?.kind === 'Array') {
      patterns.add(node);
      node.items.forEach((item) => mark(item.value));
    }
  };
  walk(program, (node) => {
    if (node.kind === 'Assign') {
      mark(node.target);
    } else if (node.kind === 'Foreach') {
      mark(node.key);
      mark(node.value);
    }
  });
  const at: number[] = [];
  const calls = atLeast(version, [7, 3]);
  const params = atLeast(version, [8, 0]);
  /** Adds a comma after the last of `items` when white space with a line break, and then the closer, follow it. */
  const after = (items: readonly { start: number; end: number }[], closer: string): void => {
    const last = items[items.length - 1];
    if (!last || src.slice(last.start, last.end).includes('<<<')) {
      return;
    }
    let i = last.end;
    let newline = false;
    while (i < src.length) {
      const code = src.charCodeAt(i);
      if (code === 10) {
        newline = true;
      } else if (code !== 32 && code !== 9 && code !== 13) {
        break;
      }
      i++;
    }
    if (newline && src[i] === closer) {
      at.push(last.end);
    }
  };
  walk(program, (node) => {
    if (node.kind === 'Array') {
      if (!patterns.has(node) && !/^list\s*\(/i.test(src.slice(node.start, node.start + 6))) {
        after(node.items, src[node.end - 1]);
      }
    } else if ((node.kind === 'Call' || node.kind === 'New' || node.kind === 'Attr') && calls) {
      const construct = node.kind === 'Call' && /^\s*(isset|empty|unset|eval|exit|die|list|array)\s*$/i.test(src.slice(node.callee.start, node.callee.end));
      if (!construct && !node.args.some((arg) => !arg.value)) {
        after(node.args, ')');
      }
    } else if (node.kind === 'Function' && params) {
      after(node.params, ')');
      after(node.uses ?? [], ')');
    }
  });
  at.sort((a, b) => a - b);
  let out = '';
  let from = 0;
  for (const offset of at) {
    out += `${src.slice(from, offset)},`;
    from = offset;
  }
  return out + src.slice(from);
}

/**
 * `src` with the `=` of consecutive assignments and constants lined up, and
 * the `=>` of an array's items. A run is lines next to each other, indented
 * alike, at the same bracket, each holding the whole of one assignment or
 * item; a blank line or anything else ends it. Only the spaces before the
 * operator change.
 */
function align(src: string): string {
  const tokens = lex(src);
  const lineStarts = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    lineStarts.push(i + 1);
  }
  const lineOf = (offset: number): number => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (lineStarts[mid] <= offset) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low;
  };
  interface Candidate { line: number; group: string; op: number; leftEnd: number; indent: string }
  const candidates: Candidate[] = [];
  const opens: number[] = [];
  const first = new Map<number, number>();
  for (let n = 0; n < tokens.length; n++) {
    const line = lineOf(tokens[n].start);
    if (!first.has(line)) {
      first.set(line, n);
    }
  }
  // Per line: the bracket it starts inside, and the first `=` or `=>` at that bracket's level.
  const lineOpen = new Map<number, number>();
  const found = new Map<number, number[]>();
  for (let n = 0; n < tokens.length; n++) {
    const token = tokens[n];
    const line = lineOf(token.start);
    if (first.get(line) === n) {
      lineOpen.set(line, opens[opens.length - 1] ?? -1);
    }
    if (token.kind === 'op' && (token.text === '(' || token.text === '[' || token.text === '{' || token.text === '#[')) {
      opens.push(n);
    } else if (token.kind === 'op' && CLOSERS[token.text]) {
      opens.pop();
    } else if (token.kind === 'op' && (token.text === '=' || token.text === '=>') && (opens[opens.length - 1] ?? -1) === lineOpen.get(line)) {
      let list = found.get(line);
      if (!list) {
        list = [];
        found.set(line, list);
      }
      list.push(n);
    }
  }
  const STARTS = /^(const|public|protected|private|static|readonly|final|var|case)$/i;
  for (const [line, ops] of found) {
    const n = ops[0];
    const start = first.get(line)!;
    const lead = tokens[start];
    const text = src.slice(lineStarts[line], (lineStarts[line + 1] ?? src.length + 1) - 1).replace(/\r$/, '');
    const indent = /^[ \t]*/.exec(text)![0];
    const opener = lineOpen.get(line)!;
    const op = tokens[n];
    // One operator of the kind on the line, written after something on the same line, with nothing but spaces before it.
    if (ops.filter((other) => tokens[other].text === op.text).length !== 1 || n === start || src.slice(tokens[n - 1].end, op.start).trim() !== ''
      || lineOf(tokens[n - 1].start) !== line || lead.start !== lineStarts[line] + indent.length) {
      continue;
    }
    if (op.text === '=') {
      // A statement on one line that assigns to a variable, a property or a constant.
      const inList = opener >= 0 && tokens[opener].text !== '{';
      if (inList || !text.trimEnd().endsWith(';') || !(lead.kind === 'var' || (lead.kind === 'name' && STARTS.test(lead.text)))) {
        continue;
      }
    } else {
      // An item of an array on its own line: the line ends it, or the bracket closes on the next.
      const next = tokens[first.get(line + 1) ?? tokens.length - 1];
      if (opener < 0 || tokens[opener].text === '{' || !(text.trimEnd().endsWith(',') || (next && CLOSERS[next.text] && lineOf(next.start) === line + 1))) {
        continue;
      }
    }
    candidates.push({ line, group: `${opener}:${op.text}`, op: n, leftEnd: tokens[n - 1].end - lineStarts[line], indent });
  }
  candidates.sort((a, b) => a.line - b.line);
  const edits: Edit[] = [];
  for (let i = 0; i < candidates.length;) {
    let j = i + 1;
    while (j < candidates.length && candidates[j].line === candidates[j - 1].line + 1 && candidates[j].group === candidates[i].group && candidates[j].indent === candidates[i].indent) {
      j++;
    }
    if (j - i > 1) {
      let maxLeft = 0;
      for (let k = i; k < j; k++) {
        if (candidates[k].leftEnd > maxLeft) {
          maxLeft = candidates[k].leftEnd;
        }
      }
      const column = maxLeft + 1;
      for (let k = i; k < j; k++) {
        const candidate = candidates[k];
        const op = tokens[candidate.op];
        edits.push({ start: tokens[candidate.op - 1].end, end: op.start, text: ' '.repeat(column - candidate.leftEnd) });
      }
    }
    i = j;
  }
  return apply(src, edits.sort((a, b) => a.start - b.start));
}

/**
 * The edits that turn `src` into `formatted`, which has the same tokens but for
 * commas `addCommas` put in: one for each gap between tokens that differs,
 * trimmed to what changed. Undefined when any other token differs.
 */
function gapEdits(src: string, tokens: Token[], formatted: string): Edit[] | undefined {
  const after = lex(formatted);
  const pair: number[] = [];
  let j = 0;
  for (const token of tokens) {
    while (j < after.length && !(after[j].kind === token.kind && after[j].text === token.text)) {
      if (after[j].kind !== 'op' || after[j].text !== ',') {
        return undefined;
      }
      j++;
    }
    if (j >= after.length) {
      return undefined;
    }
    pair.push(j++);
  }
  if (j !== after.length) {
    return undefined;
  }
  const edits: Edit[] = [];
  for (let n = 0; n < tokens.length; n++) {
    const start = n === 0 ? 0 : tokens[n - 1].end;
    const was = src.slice(start, tokens[n].start);
    const now = formatted.slice(n === 0 ? 0 : after[pair[n - 1]].end, after[pair[n]].start);
    if (was !== now) {
      let head = 0;
      while (head < was.length && head < now.length && was[head] === now[head]) {
        head++;
      }
      let tail = 0;
      while (tail < was.length - head && tail < now.length - head && was[was.length - 1 - tail] === now[now.length - 1 - tail]) {
        tail++;
      }
      edits.push({ start: start + head, end: start + was.length - tail, text: now.slice(head, now.length - tail) });
    }
  }
  const end = tokens[tokens.length - 1].end;
  if (src.slice(end) !== formatted.slice(after[after.length - 1].end)) {
    edits.push({ start: end, end: src.length, text: formatted.slice(after[after.length - 1].end) });
  }
  return edits;
}

/** The edits that format `src`, or undefined when it is left alone: it mixes PHP with HTML, or the result could not be proven equivalent. */
export function format(src: string, options: FormatOptions): Edit[] | undefined {
  const style = options.braces ?? 'keep';
  if (style === 'keep' && !options.align && !options.trailingCommas && !options.wrapAt) {
    return indent(src, options);
  }
  const tokens = lex(src);
  // Each step hands its text to the next; the edits are worked out once, against the original, at the end.
  let text = options.trailingCommas ? addCommas(src, options.phpVersion) : src;
  // Lines are measured as they will be indented, with their commas, one round of breaks at a time.
  for (let round = 0; options.wrapAt && round < 20; round++) {
    const indented = indent(text, options);
    if (!indented) {
      return undefined;
    }
    const broken = wrap(apply(text, indented), options.wrapAt, options.tabSize);
    if (!broken) {
      break;
    }
    text = options.trailingCommas ? addCommas(broken, options.phpVersion) : broken;
  }
  if (style !== 'keep') {
    text = placeBraces(text, lex(text), style, src.includes('\r\n') ? '\r\n' : '\n');
  }
  const edits = indent(text, options);
  if (!edits) {
    return undefined;
  }
  text = apply(text, edits);
  return gapEdits(src, tokens, options.align ? align(text) : text);
}

/** An open bracket, or the `:` of `if (...):`. */
interface Open {
  text: string;
  /** The column of the line it was opened on. What it holds sits one step in. */
  indent: number;
  /** The column that line had before, and whether more follows the bracket on it: `foo($a,` and then lines aligned under `$a`. */
  oldIndent: number;
  hanging: boolean;
  /** Holds items separated by commas, not statements. */
  list: boolean;
  inSwitch: boolean;
  /** The token before it. */
  before: string;
  /** The statement it interrupted, which resumes when it closes. */
  outer: Statement;
  /** The index of its token. */
  opener: number;
  /** In a list, the column the current item's first line had before. */
  itemOld?: number;
}

interface Statement {
  first: string;
  tokens: number;
  oldColumn: number;
  newColumn: number;
}

const CLOSERS: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
const ALT_HEAD = new Set(['if', 'elseif', 'else', 'while', 'for', 'foreach', 'switch', 'declare']);
const ALT_END = new Set(['endif', 'endwhile', 'endfor', 'endforeach', 'endswitch', 'enddeclare']);
const BEFORE_PAREN = new Set(['if', 'elseif', 'for', 'foreach', 'while', 'switch', 'catch', 'match']);
const BEFORE_BRACE = new Set(['else', 'try', 'do', 'finally']);
const AFTER_BRACE = new Set(['else', 'elseif', 'catch', 'finally']);
const MEMBER = new Set(['->', '?->', '::', 'function', 'fn', 'const']);
const SPACED = new Set(['=', '==', '===', '!=', '!==', '<>', '<=', '>=', '<=>', '&&', '||', '??', '=>', '+=', '-=', '*=', '/=', '.=', '%=', '**=', '??=', '&=', '|=', '^=', '<<=', '>>=']);
const BLOCK_HEAD = new Set([
  'if', 'elseif', 'else', 'for', 'foreach', 'while', 'do', 'switch', 'try', 'catch', 'finally', 'declare', 'namespace', 'function', 'class',
  'interface', 'trait', 'enum', 'abstract', 'final', 'readonly', 'public', 'protected', 'private', 'static',
]);
const LIST_BRACE_AFTER =new Set(['->', '?->', '::', '$', '\\']);

/** The block comments in the gaps between tokens. A line that starts inside one moves with the comment. */
function blockComments(src: string, tokens: Token[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (let n = 1; n < tokens.length; n++) {
    const stop = tokens[n].start;
    if (tokens[n - 1].kind === 'html' || tokens[n - 1].kind === 'close') {
      continue;
    }
    for (let i = tokens[n - 1].end; i < stop; i++) {
      if (src[i] === '/' && src[i + 1] === '*') {
        const close = src.indexOf('*/', i + 2);
        const end = close < 0 || close + 2 > stop ? stop : close + 2;
        out.push({ start: i, end });
        i = end - 1;
      } else if ((src[i] === '/' && src[i + 1] === '/') || src[i] === '#') {
        const line = src.indexOf('\n', i);
        i = line < 0 || line > stop ? stop : line;
      }
    }
  }
  return out;
}

/** The edits that set each line's indent and the spaces between tokens, or undefined as for `format`. */
function indent(src: string, options: FormatOptions): Edit[] | undefined {
  const tokens = lex(src);
  const last = tokens[tokens.length - 2];
  // What follows __halt_compiler() is data, which only looks like tokens.
  const mixed = (token: Token): boolean =>
    token.kind === 'html' || (token.kind === 'close' && token !== last) || (token.kind === 'name' && token.text.toLowerCase() === '__halt_compiler');
  if (!last || tokens[0].kind !== 'open' || tokens[0].start !== 0 || tokens.some(mixed)) {
    return undefined;
  }
  const size = Math.max(options.tabSize, 1);
  const columnOf = (white: string): number => [...white].reduce((column, c) => (c === '\t' ? column + size - (column % size) : column + 1), 0);
  const render = (column: number): string => (options.insertSpaces ? ' '.repeat(column) : '\t'.repeat(Math.floor(column / size)) + ' '.repeat(column % size));
  const comments = blockComments(src, tokens);
  const edits: Edit[] = [];
  const spaceAfter = (token: Token): void => void edits.push({ start: token.end, end: token.end, text: ' ' });

  const stack: Open[] = [];
  let statement: Statement = { first: '', tokens: 0, oldColumn: 0, newColumn: 0 };
  let atStart = true;
  let closed: Open | undefined;
  let lineOld = 0;
  let lineNew = 0;
  let commentShift = 0;
  let ti = 0;
  let ci = 0;
  const lower = (token: Token | undefined): string => (token ? (token.kind === 'name' ? token.text.toLowerCase() : token.kind === 'op' ? token.text : '') : '');
  const statementLevel = (): boolean => !stack[stack.length - 1]?.list;
  /** `else:` or `elseif (...):`, which close one block of an `if (...):` and open the next. */
  const altElse = (n: number): boolean => {
    const word = lower(tokens[n]);
    if (word === 'else') {
      return tokens[n + 1]?.text === ':';
    }
    if (word !== 'elseif' || tokens[n + 1]?.text !== '(') {
      return false;
    }
    let depth = 0;
    for (let i = n + 1; i < tokens.length; i++) {
      depth += tokens[i].text === '(' && tokens[i].kind === 'op' ? 1 : tokens[i].text === ')' && tokens[i].kind === 'op' ? -1 : 0;
      if (depth === 0) {
        return tokens[i + 1]?.text === ':';
      }
    }
    return false;
  };
  const altCloser = (n: number): boolean => stack[stack.length - 1]?.text === ':' && (ALT_END.has(lower(tokens[n])) || altElse(n));

  /** The column for a line that starts with token `n`, or with a comment when there is none. */
  const indentOf = (n: number | undefined, oldColumn: number): number => {
    const top = stack[stack.length - 1];
    const word = n === undefined ? '' : lower(tokens[n]);
    if (n !== undefined && tokens[n].kind === 'op' && CLOSERS[word]) {
      return top ? top.indent : 0;
    }
    if (n !== undefined && statementLevel() && atStart && altCloser(n)) {
      return top.indent;
    }
    // A comment written at the level of the bracket that closes below it describes what follows, as above `} else {`.
    const below = tokens[ti];
    if (n === undefined && top && below.kind === 'op' && CLOSERS[below.text]) {
      const lineStart = src.lastIndexOf('\n', below.start - 1) + 1;
      const white = src.slice(lineStart, below.start);
      if (white.trim() === '' && oldColumn <= columnOf(white)) {
        return top.indent;
      }
    }
    // A comment takes the place of the line it is written above, so one above a `case` sits with the case.
    const label = lower(tokens[n ?? ti]);
    const base = !top ? 0 : top.indent + size + (top.inSwitch && !(atStart && (label === 'case' || label === 'default')) ? size : 0);
    if (top?.hanging) {
      // Lines aligned under what follows the bracket keep that alignment.
      const offset = oldColumn - top.oldIndent;
      return top.indent + (offset > 0 ? offset : size);
    }
    if (top?.list) {
      // A line that carries an item on keeps its offset from the item's first line.
      const before = (n ?? ti) - 1;
      if (before === top.opener || lower(tokens[before]) === ',') {
        top.itemOld = oldColumn;
      } else if (top.itemOld !== undefined && oldColumn > top.itemOld) {
        return base + oldColumn - top.itemOld;
      }
      return word === '->' || word === '?->' ? base + size : base;
    }
    if (atStart || word === '{') {
      return base;
    }
    // A line that carries a statement on keeps its offset from the statement's first line, and gets one step when it had none.
    const offset = oldColumn - statement.oldColumn;
    return statement.newColumn + (offset > 0 ? offset : size);
  };

  const take = (n: number): void => {
    const token = tokens[n];
    const prev = tokens[n - 1];
    const next = tokens[n + 1];
    const word = lower(token);
    const before = lower(prev);
    const tight = next.start === token.end && next.kind !== 'eof';
    if (token.kind === 'open' || token.kind === 'close') {
      atStart = true;
      return;
    }
    if (token.kind === 'op' && CLOSERS[word]) {
      closed = stack.pop();
      if (closed) {
        statement = closed.outer;
      }
      atStart = word === '}' ? !closed?.list : word === ']' && closed?.text === '#[' && statementLevel();
      if (word === '}' && tight && AFTER_BRACE.has(lower(next))) {
        spaceAfter(token);
      } else if (word === ')' && tight && next.text === '{') {
        spaceAfter(token);
      }
      return;
    }
    if (statementLevel() && atStart) {
      if (altCloser(n)) {
        stack.pop();
      }
      statement = { first: word, tokens: 0, oldColumn: lineOld, newColumn: lineNew };
      atStart = false;
    }
    statement.tokens++;
    if (token.kind === 'op' && (word === '(' || word === '[' || word === '{' || word === '#[')) {
      const list = word !== '{' || LIST_BRACE_AFTER.has(before) || (before === ')' && closed?.before === 'match');
      const hanging = next.kind !== 'eof' && !/\n/.test(src.slice(token.end, next.start)) && !(next.kind === 'op' && CLOSERS[next.text] === word);
      // The body of `if (a\n    && b) {` is indented from the `if`, not from the line the brace happens to be on.
      const headed = word === '{' && !list && statementLevel() && BLOCK_HEAD.has(statement.first);
      stack.push({
        text: word, indent: headed ? statement.newColumn : lineNew, oldIndent: headed ? statement.oldColumn : lineOld, hanging, list,
        inSwitch: !list && statement.first === 'switch', before, outer: statement, opener: n,
      });
      atStart = !list;
    } else if (token.kind === 'op' && word === ';' && statementLevel()) {
      atStart = true;
    } else if (token.kind === 'op' && word === ':' && statementLevel()) {
      if (statement.first === 'case' || statement.first === 'default') {
        atStart = true;
      } else if (ALT_HEAD.has(statement.first) && (before === ')' || before === 'else')) {
        stack.push({ text: ':', indent: statement.newColumn, oldIndent: statement.oldColumn, hanging: false, list: false, inSwitch: statement.first === 'switch', before, outer: statement, opener: n });
        atStart = true;
      } else if (statement.tokens === 2 && prev.kind === 'name') {
        atStart = true;
      }
    }
    // Spaces that are plainly missing. Extra ones are left: they may be an alignment.
    if (token.kind === 'op' && word === ',' && tight && !(next.kind === 'op' && CLOSERS[next.text])) {
      spaceAfter(token);
    } else if (token.kind === 'name' && tight && !MEMBER.has(before) && ((BEFORE_PAREN.has(word) && next.text === '(') || (BEFORE_BRACE.has(word) && next.text === '{'))) {
      spaceAfter(token);
    } else if (token.kind === 'op' && SPACED.has(word) && !(word === '=' && stack[stack.length - 1]?.before === 'declare')) {
      if (prev.end === token.start) {
        spaceAfter(prev);
      }
      // `=&` is written as one.
      if (tight && next.text !== '&') {
        spaceAfter(token);
      }
    }
  };

  /** Whether token `n` is the `from` of a `yield from` with nothing but whitespace between the words. */
  const yieldFrom = (n: number): boolean =>
    lower(tokens[n]) === 'from' && lower(tokens[n - 1]) === 'yield' && src.slice(tokens[n - 1].end, tokens[n].start).trim() === '';

  // The whitespace after the last token becomes one line end, unless the file closes its PHP tag.
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  let tail = src.length;
  while (tail > 0 && /\s/.test(src[tail - 1])) {
    tail--;
  }
  const closes = last.kind === 'close' || tail < last.end;
  const body = closes ? src.length : tail;
  for (let lineStart = 0; lineStart < body;) {
    const newline = src.indexOf('\n', lineStart);
    const lineEnd = newline < 0 || newline >= body ? body : newline;
    const text = src.slice(lineStart, lineEnd).replace(/\r$/, '');
    const white = /^[ \t]*/.exec(text)![0];
    const at = lineStart + white.length;
    while (tokens[ti].end <= at && tokens[ti].kind !== 'eof') {
      take(ti++);
    }
    while (ci < comments.length && comments[ci].end <= at) {
      ci++;
    }
    // To PHP, `yield from` is one token with its whitespace inside, so what is between the two words is left as written.
    const inToken = tokens[ti].start < at || yieldFrom(ti);
    const inComment = ci < comments.length && comments[ci].start < at;
    if (white.length === text.length) {
      if (!inToken && white.length > 0) {
        edits.push({ start: lineStart, end: at, text: '' });
      }
    } else if (!inToken) {
      const oldColumn = columnOf(white);
      let column: number;
      if (inComment) {
        column = Math.max(oldColumn + commentShift, 0);
      } else {
        column = indentOf(tokens[ti].start === at ? ti : undefined, oldColumn);
        commentShift = column - oldColumn;
        lineOld = oldColumn;
        lineNew = column;
      }
      if (render(column) !== white) {
        edits.push({ start: lineStart, end: at, text: render(column) });
      }
    }
    const textEnd = lineStart + text.length;
    while (tokens[ti].start < textEnd && tokens[ti].kind !== 'eof') {
      if (tokens[ti].end > textEnd) {
        break;
      }
      take(ti++);
    }
    // A line that ends inside a string keeps what it ends with.
    const trailing = /[ \t]+$/.exec(text);
    if (trailing && trailing.index > white.length - 1 && white.length !== text.length && !(tokens[ti].start < textEnd && tokens[ti].end > textEnd) && !yieldFrom(ti)) {
      edits.push({ start: lineStart + trailing.index, end: textEnd, text: '' });
    }
    lineStart = lineEnd + 1;
  }
  if (!closes && src.slice(body) !== eol) {
    edits.push({ start: body, end: src.length, text: eol });
  }

  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  const unique = edits.filter((edit, n) => n === 0 || edit.start !== edits[n - 1].start || edit.end !== edits[n - 1].end);
  // The proof: the formatted text has the same tokens, so it is the same program.
  const after = lex(apply(src, unique));
  const same = after.length === tokens.length && after.every((token, n) => token.kind === tokens[n].kind && token.text === tokens[n].text);
  return same ? unique : undefined;
}

/** `src` with edits applied. The edits are in order and do not overlap. */
export function apply(src: string, edits: Edit[]): string {
  let out = '';
  let at = 0;
  for (const edit of edits) {
    out += src.slice(at, edit.start) + edit.text;
    at = edit.end;
  }
  return out + src.slice(at);
}
