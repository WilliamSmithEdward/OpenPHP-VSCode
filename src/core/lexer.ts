/** Turns PHP source into tokens. Whitespace and comments are dropped; a doc comment rides on the token after it. */

export type TokenKind = 'html' | 'open' | 'close' | 'var' | 'name' | 'int' | 'float' | 'string' | 'op' | 'eof';

export interface Token {
  kind: TokenKind;
  start: number;
  end: number;
  text: string;
  /** The doc comment directly before this token. */
  doc?: string;
  /** What is wrong with a string that does not end or a heredoc that is indented wrongly; on the last token, with a comment that does not end. */
  error?: string;
}

const IDENT = '[A-Za-z_\\x80-\\uffff][\\w\\x80-\\uffff]*';
/** `<?php` opens PHP only before white space or the end of the file. Anything else after it is text, or a short tag's code where those are on: unknown from here, so it is left alone. */
const OPEN_TAG = /<\?(?:php(?![^ \t\r\n])|=)/gi;
const LINE_END = /\r?\n|\?>/g;
/** Punctuation that is always a token by itself: ( ) , ; [ ] { } ~ @ */
const SINGLE = new Uint8Array(128);
for (const c of '(),;[]{}~@') {
  SINGLE[c.charCodeAt(0)] = 1;
}
/** 1 for an ASCII character that may start a name, 2 for one that may only continue it. Every character from 0x80 up may do both. */
const NAME_CHAR = new Uint8Array(128);
for (let c = 0; c < 128; c++) {
  NAME_CHAR[c] = /[A-Za-z_]/.test(String.fromCharCode(c)) ? 1 : /\d/.test(String.fromCharCode(c)) ? 2 : 0;
}

/**
 * The end of the name at `at`, which may be qualified: `\A\B`. `at` itself
 * when no name starts there. Written out because most tokens of a file are
 * names, and a pattern costs several times as much here.
 */
function nameEnd(src: string, at: number): number {
  let end = at;
  let i = src.charCodeAt(at) === 92 /* \ */ ? at + 1 : at;
  for (;;) {
    let c = src.charCodeAt(i);
    if (!(c >= 128 || NAME_CHAR[c] === 1)) {
      return end;
    }
    do {
      c = src.charCodeAt(++i);
    } while (c >= 128 || NAME_CHAR[c] > 0);
    end = i;
    if (c !== 92) {
      return end;
    }
    i++;
  }
}
const VARIABLE = new RegExp(`\\$${IDENT}`, 'y');
// A `_` separates two digits and nothing else, so `1__0` is the number 1 and then a name, as it is to PHP.
const DIGITS = '\\d+(?:_\\d+)*';
const NUMBER = new RegExp(
  `0[xX][\\da-fA-F]+(?:_[\\da-fA-F]+)*|0[bB][01]+(?:_[01]+)*|0[oO][0-7]+(?:_[0-7]+)*|(?:${DIGITS}(?:\\.(?:${DIGITS})?)?|\\.${DIGITS})(?:[eE][+-]?${DIGITS})?`,
  'y',
);
/** Set by the skip functions when what they skip is malformed; `lex` moves it onto the token. */
let problem: string | undefined;
const HEREDOC = /<<<[ \t]*(["']?)([A-Za-z_\x80-\uffff][\w\x80-\uffff]*)\1\r?\n/y;
// Longest first, ending in "any one character".
const OPERATOR = /<=>|\*\*=|\.\.\.|<<=|>>=|===|!==|\?\?=|\?->|\+\+|--|->|=>|::|==|!=|<>|<=|>=|&&|\|\||\?\?|\+=|-=|\*=|\/=|\.=|%=|&=|\|=|\^=|<<|>>|\*\*|\|>|#\[|[\s\S]/y;

function match(pattern: RegExp, src: string, at: number): string | undefined {
  pattern.lastIndex = at;
  return pattern.exec(src)?.[0];
}

/** The index after the quote that closes the string opened at `at`. Interpolated braces may hold quotes of their own. */
function skipQuoted(src: string, at: number, end: number): number {
  const quote = src[at];
  for (let i = at + 1; i < end; i++) {
    const c = src[i];
    if (c === '\\') {
      i++;
    } else if (c === quote) {
      return i + 1;
    } else if (quote !== "'" && ((c === '{' && src[i + 1] === '$') || (c === '$' && src[i + 1] === '{'))) {
      i = skipBraces(src, c === '{' ? i : i + 1, end) - 1;
    }
  }
  problem ??= 'Unterminated string';
  return end;
}

/**
 * The index after the closing label of the heredoc or nowdoc that opens at
 * `at`, or undefined when none opens there. A line that starts with the label
 * closes it, unless that line is inside an interpolated `{$...}` or `${...}`.
 */
function skipHeredoc(src: string, at: number, end: number): number | undefined {
  HEREDOC.lastIndex = at;
  const head = HEREDOC.exec(src);
  if (!head) {
    return undefined;
  }
  const closing = new RegExp(`[ \\t]*${head[2]}(?![\\w\\x80-\\uffff])`, 'y');
  const raw = head[1] === "'";
  /** Offers each body line's start, those inside an interpolated expression excepted, until `stop` takes one. */
  const lines = (stop: (lineStart: number) => boolean): number => {
    let lineStart = true;
    for (let i = at + head[0].length; i < end; i++) {
      if (lineStart && stop(i)) {
        return i;
      }
      const c = src[i];
      lineStart = c === '\n';
      if (raw) {
        continue;
      }
      if (c === '\\') {
        lineStart = src[++i] === '\n';
      } else if ((c === '{' && src[i + 1] === '$') || (c === '$' && src[i + 1] === '{')) {
        i = skipBraces(src, c === '{' ? i : i + 1, end) - 1;
      }
    }
    return end;
  };
  const close = lines((i) => {
    closing.lastIndex = i;
    return closing.test(src);
  });
  if (close === end) {
    problem ??= 'Unterminated heredoc';
    return end;
  }
  const after = closing.lastIndex;
  // The closing label's indentation is taken off every body line, so each line has to have it.
  const indent = after - head[2].length - close;
  if (indent > 0) {
    const unit = src[close];
    const mixed = 'Invalid indentation: tabs and spaces cannot be mixed';
    if (src.slice(close, close + indent).includes(unit === ' ' ? '\t' : ' ')) {
      problem ??= mixed;
    }
    lines((i) => {
      for (let k = i; i < close && k < i + indent; k++) {
        const c = src[k];
        if (c !== unit) {
          if (c === ' ' || c === '\t') {
            problem ??= mixed;
          } else if (c !== '\n' && c !== '\r') {
            problem ??= `Invalid body indentation level: expected at least ${indent}`;
          }
          break;
        }
      }
      return i >= close || problem !== undefined;
    });
  }
  return Math.min(after, end);
}

/** How many strings deep the braces being skipped are. Past the limit the rest is taken as one string and nothing is said about it. */
let nested = 0;
const MAX_NESTED = 200;

/** The index after the brace that closes the one at `at`. */
export function skipBraces(src: string, at: number, end = src.length): number {
  if (nested >= MAX_NESTED) {
    return end;
  }
  nested++;
  const after = closingBrace(src, at, end);
  nested--;
  return after;
}

function closingBrace(src: string, at: number, end: number): number {
  let depth = 0;
  for (let i = at; i < end; i++) {
    const c = src[i];
    if (c === '{') {
      depth++;
    } else if (c === '}' && --depth === 0) {
      return i + 1;
    } else if (c === '"' || c === "'") {
      i = skipQuoted(src, i, end) - 1;
    } else if (c === '<' && src[i + 1] === '<' && src[i + 2] === '<') {
      i = (skipHeredoc(src, i, end) ?? i + 3) - 1;
    } else if (c === '/' && src[i + 1] === '*') {
      const stop = src.indexOf('*/', i + 2);
      i = stop < 0 ? end : stop + 1;
    } else if (c === '#' || (c === '/' && src[i + 1] === '/')) {
      const stop = src.indexOf('\n', i);
      i = stop < 0 ? end : stop;
    }
  }
  problem ??= 'Unterminated string';
  return end;
}

/** Lexes `src` between two offsets. Offsets in the tokens are offsets into `src`. */
export function lex(src: string, from = 0, to = src.length, inPhp = false): Token[] {
  const tokens: Token[] = [];
  let doc: string | undefined;
  const push = (kind: TokenKind, start: number, end: number): number => {
    tokens.push({ kind, start, end, text: src.slice(start, end), doc });
    doc = undefined;
    return end;
  };
  /** After `->`, PHP looks for a member's name, and there `#[` starts a comment like any other `#`. */
  const afterArrow = (): boolean => {
    const last = tokens[tokens.length - 1];
    return last !== undefined && last.kind === 'op' && (last.text === '->' || last.text === '?->');
  };
  let i = from;
  let heredocEnd: number | undefined;
  let unterminated: string | undefined;
  while (i < to) {
    if (!inPhp) {
      OPEN_TAG.lastIndex = i;
      const open = OPEN_TAG.exec(src);
      const at = open && open.index < to ? open.index : to;
      if (at > i) {
        push('html', i, at);
      }
      if (at < to) {
        push('open', at, at + open![0].length);
        inPhp = true;
      }
      i = at + (open && at < to ? open[0].length : 0);
      continue;
    }
    const code = src.charCodeAt(i);
    const next = src.charCodeAt(i + 1);
    // Dispatch on the character code: this loop runs once per token of every file indexed.
    if (code === 32 || (code >= 9 && code <= 13)) {
      i++;
    } else if (SINGLE[code] === 1) {
      i = push('op', i, i + 1);
    } else if (code === 36 /* $ */) {
      VARIABLE.lastIndex = i;
      i = VARIABLE.test(src) ? push('var', i, VARIABLE.lastIndex) : push('op', i, i + 1);
    } else if (code === 63 /* ? */ && next === 62 /* > */) {
      // The newline directly after a closing tag belongs to it.
      const after = i + 2 + (src[i + 2] === '\n' ? 1 : src[i + 2] === '\r' && src[i + 3] === '\n' ? 2 : 0);
      i = push('close', i, Math.min(after, to));
      inPhp = false;
    } else if ((code === 47 /* / */ && next === 47) || (code === 35 /* # */ && (next !== 91 /* [ */ || afterArrow()))) {
      LINE_END.lastIndex = i;
      const stop = LINE_END.exec(src);
      i = stop && stop.index < to ? stop.index : to;
    } else if (code === 47 && next === 42 /* * */) {
      const close = src.indexOf('*/', i + 2);
      const end = close < 0 || close + 2 > to ? to : close + 2;
      if (src.charCodeAt(i + 2) === 42 && end - i > 4) {
        doc = src.slice(i, end);
      }
      if (close < 0) {
        unterminated = 'Unterminated comment';
      }
      i = end;
    } else if (code === 34 /* " */ || code === 39 /* ' */ || code === 96 /* ` */) {
      problem = undefined;
      i = push('string', i, skipQuoted(src, i, to));
      if (problem !== undefined) {
        tokens[tokens.length - 1].error = problem;
      }
    } else if (code === 60 /* < */ && next === 60 && src.charCodeAt(i + 2) === 60 && (problem = undefined, heredocEnd = skipHeredoc(src, i, to)) !== undefined) {
      i = push('string', i, heredocEnd);
      if (problem !== undefined) {
        tokens[tokens.length - 1].error = problem;
      }
    } else if ((code === 98 || code === 66) /* b B */ && (next === 34 || next === 39 || src.startsWith('<<<', i + 1))) {
      // The binary-string prefix means nothing; the string token starts at its quote.
      i++;
    } else if ((code >= 48 && code <= 57) || (code === 46 /* . */ && next >= 48 && next <= 57)) {
      const text = match(NUMBER, src, i)!;
      i = push(/^0[xXbBoO]/.test(text) || !/[.eE]/.test(text) ? 'int' : 'float', i, i + text.length);
    } else {
      // A range ends a name where it ends: in "$a->b\n" the property is `b`, and the backslash is the string's.
      const end = Math.min(nameEnd(src, i), to);
      if (end > i) {
        i = push('name', i, end);
      } else {
        OPERATOR.lastIndex = i;
        OPERATOR.test(src);
        i = push('op', i, OPERATOR.lastIndex);
      }
    }
  }
  push('eof', to, to);
  if (unterminated !== undefined) {
    tokens[tokens.length - 1].error = unterminated;
  }
  return tokens;
}
