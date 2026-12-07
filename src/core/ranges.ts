/** The shape of a file as ranges: what folds, what Expand Selection grows through, and the files `include` names. */
import { pathAt, walk, type Expr, type Node, type Stmt } from './ast';
import { lex, type Token } from './lexer';
import type { Doc, Span } from './service';

/** A fold runs from the line `start` is on to the line `end` is on. */
export interface Fold extends Span {
  kind?: 'comment' | 'imports' | 'region';
}

const OPENS: Record<string, string> = { '{': '}', '[': ']', '(': ')', '#[': ']' };
const REGION = /^(?:#|\/\/)\s*(end)?region\b/i;
const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)|(?:\/\/|#)[^\r\n]*/g;

/**
 * Each of `words`, as TODO or FIXME, written in upper case in a comment, with a colon after it if there is one. Only
 * comments and white space lie between two tokens, so a word found there is in a comment.
 */
export function todos(src: string, words: readonly string[]): Span[] {
  const usable = words.filter((word) => /^\w+$/.test(word));
  if (usable.length === 0) {
    return [];
  }
  const pattern = new RegExp(`\\b(?:${usable.join('|')})\\b:?`, 'g');
  const out: Span[] = [];
  let last = 0;
  const scan = (from: number, to: number): void => {
    for (const found of src.slice(from, to).matchAll(pattern)) {
      out.push({ start: from + found.index, end: from + found.index + found[0].length });
    }
  };
  for (const token of lex(src)) {
    scan(last, token.start);
    last = token.end;
  }
  scan(last, src.length);
  return out;
}

/**
 * What folds: brackets that span lines, up to the line before the closing
 * one, comments of more than one line, strings and heredocs that span lines,
 * a run of `use` lines, and `#region` to `#endregion`.
 */
export function folds(doc: Doc): Fold[] {
  const { src } = doc;
  const out: Fold[] = [];
  // Lines are found by halving a list of where each starts: a generated file may be one line a megabyte long.
  const starts = [0];
  for (let at = src.indexOf('\n'); at >= 0; at = src.indexOf('\n', at + 1)) {
    starts.push(at + 1);
  }
  /** The end of the line before the one `at` is on, or -1 on the first line. */
  const lineBefore = (at: number): number => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= at) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return starts[low] - 1;
  };
  /** Whether only spaces and tabs stand between the start of the line and `at`. Stops at the first other character. */
  const blankBefore = (at: number): boolean => {
    let i = at - 1;
    while (i >= 0 && (src[i] === ' ' || src[i] === '\t' || src[i] === '\r')) {
      i--;
    }
    return i < 0 || src[i] === '\n';
  };
  const open: Token[] = [];
  const regions: number[] = [];
  let lineComments: Span | undefined;
  const endRun = (): void => {
    if (lineComments) {
      out.push({ ...lineComments, kind: 'comment' });
    }
    lineComments = undefined;
  };
  // Comments are not tokens: they are what lies between two.
  const between = (from: number, to: number): void => {
    for (const found of src.slice(from, to).matchAll(COMMENT)) {
      const start = from + found.index;
      const end = start + found[0].length;
      const region = REGION.exec(found[0]);
      if (region) {
        endRun();
        const begun = region[1] ? regions.pop() : undefined;
        if (begun !== undefined) {
          out.push({ start: begun, end: start, kind: 'region' });
        } else if (!region[1]) {
          regions.push(start);
        }
      } else if (found[0].startsWith('/*')) {
        endRun();
        out.push({ start, end, kind: 'comment' });
      } else if (lineComments && /^[ \t]*\r?\n[ \t]*$/.test(src.slice(lineComments.end, start))) {
        lineComments.end = end;
      } else {
        endRun();
        // A comment after code on its line does not start a run.
        lineComments = blankBefore(start) ? { start, end } : undefined;
      }
    }
  };
  let last = 0;
  for (const token of lex(src)) {
    between(last, token.start);
    endRun();
    last = token.end;
    if (token.kind === 'string' && lineBefore(token.end) > token.start) {
      out.push({ start: token.start, end: lineBefore(token.end) });
    } else if (token.kind === 'op' && OPENS[token.text]) {
      open.push(token);
    } else if (token.kind === 'op' && open.length > 0 && OPENS[open[open.length - 1].text] === token.text) {
      // A brace on a line of its own folds with the declaration above it.
      const { start } = open.pop()!;
      const above = lineBefore(start);
      const own = token.text === '}' && above >= 0 && blankBefore(start) && !blankBefore(above);
      out.push({ start: own ? above : start, end: lineBefore(token.start) });
    }
  }
  // A run of `use` lines, in the file or in a namespace.
  const imports = (body: Stmt[]): void => {
    for (let n = 0; n < body.length; n++) {
      let end = n;
      while (body[n].kind === 'Use' && body[end + 1]?.kind === 'Use') {
        end++;
      }
      if (body[n].kind === 'Use' && end > n) {
        out.push({ start: body[n].start, end: body[end].end, kind: 'imports' });
      }
      n = end;
    }
  };
  imports(doc.program.body);
  for (const stmt of doc.program.body) {
    if (stmt.kind === 'Namespace' && stmt.body) {
      imports(stmt.body);
    }
  }
  return out;
}

/** The spans Expand Selection grows through from an offset, innermost first, each holding the one before. */
export function selections(doc: Doc, offset: number): Span[] {
  const out: Span[] = [];
  for (const node of pathAt(doc.program, offset).reverse()) {
    const inner = out[out.length - 1];
    if (!inner || (node.start <= inner.start && node.end >= inner.end && (node.start < inner.start || node.end > inner.end))) {
      out.push({ start: node.start, end: node.end });
    }
  }
  return out;
}

/** Whether an expression is the folder of the file it is written in: `__DIR__` or `dirname(__FILE__)`. */
function ownFolder(expr: Expr): boolean {
  const magic = (node: Node | undefined, name: string): boolean => node?.kind === 'Name' && node.name.toUpperCase() === name;
  return magic(expr, '__DIR__')
    || (expr.kind === 'Call' && expr.callee.kind === 'Name' && /^\\?dirname$/i.test(expr.callee.name) && expr.args.length === 1 && magic(expr.args[0].value, '__FILE__'));
}

/**
 * The files that `include` and `require` name from the folder of the file
 * they are written in, as `__DIR__ . '/lib/a.php'`, with the span of the
 * path and the path. A path PHP looks up on its include path depends on
 * where it runs, and gets no link.
 */
export function includes(doc: Doc): { span: Span; path: string }[] {
  const out: { span: Span; path: string }[] = [];
  walk(doc.program, (node) => {
    if (node.kind !== 'Unary' || !/^(include|require)(_once)?$/i.test(node.op) || node.operand?.kind !== 'Binary') {
      return true;
    }
    const { op, left, right } = node.operand;
    const text = right.kind === 'Literal' && right.type === 'string' && !right.parts ? doc.src.slice(right.start + 1, right.end - 1) : '';
    if (op === '.' && ownFolder(left) && /^\/[^\\$'"{]*$/.test(text) && /^['"]/.test(doc.src[right.start])) {
      out.push({ span: { start: right.start + 1, end: right.end - 1 }, path: text });
    }
    return true;
  });
  return out;
}
