/** The HTML a PHP file is written into: what the editor's own HTML support is asked about. */
import { lex } from './lexer';

export interface Embedded {
  /** The file with every PHP region turned to spaces, so each offset and line of the HTML stays where it is. */
  html: string;
  /** Whether an offset is in HTML, the end of a stretch of it included: that is where typing continues it. */
  covers(offset: number): boolean;
}

/** Turns every non-HTML stretch of `src` into spaces (preserving line breaks) from already-lexed HTML spans. */
function blankNonHtml(src: string, stretches: readonly { start: number; end: number }[]): string {
  let html = '';
  let at = 0;
  for (const { start, end } of stretches) {
    html += src.slice(at, start).replace(/[^\r\n]/g, ' ') + src.slice(start, end);
    at = end;
  }
  return html + src.slice(at).replace(/[^\r\n]/g, ' ');
}

export function embedded(src: string, blade = false): Embedded {
  // A pure PHP file with no closing tag has no HTML at all: skip lexing and blanking.
  if (!blade && /^<\?php(?:\s|$)/i.test(src) && !src.includes('?>')) {
    let blanked: string | undefined;
    return {
      get html(): string {
        return (blanked ??= src.replace(/[^\r\n]/g, ' '));
      },
      covers: () => false,
    };
  }
  const stretches = lex(src).filter((token) => token.kind === 'html');
  const buildHtml = (): string => blankNonHtml(src, stretches);
  const inHtml = (offset: number): boolean => stretches.some(({ start, end }) => start <= offset && offset <= end && end > start);
  if (!blade) {
    let cached: string | undefined;
    return {
      get html(): string {
        return (cached ??= buildHtml());
      },
      covers: inHtml,
    };
  }
  // In a Blade template, the echoes, comments and directives are not HTML either.
  const baseHtml = buildHtml();
  const spans = bladeSpans(baseHtml);
  let html = '';
  let cursor = 0;
  for (const { start, end } of spans) {
    if (start > cursor) {
      html += baseHtml.slice(cursor, start);
    }
    const from = Math.max(start, cursor);
    if (end > from) {
      html += baseHtml.slice(from, end).replace(/[^\r\n]/g, ' ');
      cursor = end;
    }
  }
  html += baseHtml.slice(cursor);
  return { html, covers: (offset) => inHtml(offset) && !spans.some(({ start, end }) => start < offset && offset < end) };
}

/**
 * The file as the HTML formatter is shown it: each stretch of PHP, and in a Blade template each echo, comment and
 * directive, stands as one word, `_p0_`, `_p1_` and so on. A word is at home in text, in an attribute, in a script
 * and in a style, and keeps the formatter from reflowing the code inside. A close tag's newline, which PHP drops,
 * stays outside the word, so the line break after it stays where it was.
 */
export interface Layout {
  text: string;
  /** The words and what each stands for in the source. */
  words: { word: string; start: number; end: number; code: string }[];
  /** What matches a word: `_p` and a number, with more `p`s when the file already holds such a word. */
  pattern: RegExp;
  /** Whether any HTML has more than white space in it: a file without is no work for the HTML formatter. */
  hasHtml: boolean;
}

export function layout(src: string, blade = false): Layout {
  const stretches = lex(src).filter((token) => token.kind === 'html').map(({ start, end }) => ({ start, end }));
  // What is not HTML: between the stretches, and in a Blade template the Blade inside them.
  const code: { start: number; end: number }[] = [];
  let at = 0;
  for (const { start, end } of [...stretches, { start: src.length, end: src.length }]) {
    if (start > at) {
      // PHP drops the newline that follows `?>`; it is the HTML's line break as far as the layout goes.
      const newline = /\?>(\r?\n)$/.exec(src.slice(at, start))?.[1].length ?? 0;
      code.push({ start: at, end: start - newline });
    }
    at = end;
  }
  if (blade) {
    for (const span of bladeSpans(blankNonHtml(src, stretches))) {
      code.push(span);
    }
    code.sort((a, b) => a.start - b.start);
  }
  let tag = 'p';
  while (new RegExp(`_${tag}\\d+_`).test(src)) {
    tag += 'p';
  }
  const words: Layout['words'] = [];
  let text = '';
  at = 0;
  for (const span of code) {
    if (span.start < at) {
      continue;
    }
    const word = `_${tag}${words.length}_`;
    text += src.slice(at, span.start) + word;
    words.push({ word, start: span.start, end: span.end, code: src.slice(span.start, span.end) });
    at = span.end;
  }
  text += src.slice(at);
  const pattern = new RegExp(`_${tag}\\d+_`, 'g');
  return { text, words, pattern, hasHtml: /\S/.test(text.replace(pattern, '')) };
}

/**
 * The white space a formatted layout changes, as edits to the source: each gap between two characters that are not
 * white space, where the formatter wrote it differently. Nothing when the formatter changed anything but white
 * space, which is the proof that the edits change nothing else.
 */
export function layoutEdits(laid: Layout, formatted: string): { start: number; end: number; text: string }[] | undefined {
  // The runs of text between the gaps must be the same runs, one for one: then each gap is the same gap.
  const gaps = (text: string): { runs: string[]; gaps: { start: number; end: number }[] } => {
    const found: { start: number; end: number }[] = [];
    const runs: string[] = [];
    let start = 0;
    for (const match of text.matchAll(/\S+/g)) {
      found.push({ start, end: match.index });
      runs.push(match[0]);
      start = match.index + match[0].length;
    }
    found.push({ start, end: text.length });
    return { runs, gaps: found };
  };
  const before = gaps(laid.text);
  const after = gaps(formatted);
  if (before.runs.length !== after.runs.length || before.runs.some((run, n) => run !== after.runs[n])) {
    return undefined;
  }
  // A layout offset in the source: past each word before it, the source is longer by what the word stands for.
  const marks: { layout: number; shift: number }[] = [];
  let shift = 0;
  let from = 0;
  for (const word of laid.words) {
    const placed = laid.text.indexOf(word.word, from);
    shift += word.code.length - word.word.length;
    marks.push({ layout: placed + word.word.length, shift });
    from = placed + word.word.length;
  }
  let mark = 0;
  const toSource = (offset: number): number => {
    while (mark < marks.length && marks[mark].layout <= offset) {
      mark++;
    }
    return offset + (mark > 0 ? marks[mark - 1].shift : 0);
  };
  const edits: { start: number; end: number; text: string }[] = [];
  // The white space before the first character and after the last is the editor's to keep, by its own settings.
  const last = before.gaps.length - 1;
  before.gaps.forEach((gap, n) => {
    const written = laid.text.slice(gap.start, gap.end);
    const wanted = formatted.slice(after.gaps[n].start, after.gaps[n].end);
    if (written !== wanted && n > 0 && n < last) {
      edits.push({ start: toSource(gap.start), end: toSource(gap.end), text: wanted });
    }
  });
  return edits;
}

/** Blade's block directives: what opens a block, what closes one, and what ends one part to start the next. */
const BLADE_OPENS = /^@(if|unless|isset|auth|guest|env|production|for|foreach|forelse|while|switch|can|cannot|canany|error|once|verbatim|fragment|session|context|pushOnce|prependOnce|hasSection|sectionMissing|component|slot|section|push|prepend|empty)\b/;
const BLADE_CLOSES = /^@(end\w+|stop|show|overwrite|append)\b/;
const BLADE_MIDDLES = /^@(else|elseif|elsecan|elsecannot|elsecanany|elseauth|elseguest|case|default)\b|^@empty$/;

/**
 * A formatted Blade layout with the lines inside each block directive indented one step more, as the HTML inside
 * an element is: `@foreach (...)` to `@endforeach`. `@section('title', 'Home')`, which has its content in its
 * arguments, opens nothing, and nor does `@empty($list)` outside a `@forelse`.
 */
export function indentBlade(formatted: string, laid: Layout, unit: string): string {
  const code = new Map(laid.words.map((word) => [word.word, word.code]));
  const kind = (source: string): 'open' | 'close' | 'middle' | undefined => {
    if (BLADE_CLOSES.test(source)) {
      return 'close';
    }
    if (BLADE_MIDDLES.test(source)) {
      return 'middle';
    }
    // A section, push or slot given its content as a second argument is whole as it is.
    if (/^@(section|push|prepend|slot)\b/.test(source) && /,/.test(source.replace(/(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")/g, ''))) {
      return undefined;
    }
    // `@empty($list)` opens a block of its own; a bare `@empty` inside `@forelse` is a middle, matched above.
    return BLADE_OPENS.test(source) ? 'open' : undefined;
  };
  let depth = 0;
  // The text of a `<pre>` or `<textarea>` is shown as written, so its lines are left as they are.
  let verbatim = false;
  return formatted.split('\n').map((line) => {
    const kinds = [...line.matchAll(laid.pattern)].map((match) => kind(code.get(match[0]) ?? ''));
    const first = line.trimStart().match(laid.pattern);
    const leads = first && line.trimStart().startsWith(first[0]) ? kind(code.get(first[0]) ?? '') : undefined;
    const own = leads === 'close' || leads === 'middle' ? Math.max(depth - 1, 0) : depth;
    depth = Math.max(depth + kinds.filter((made) => made === 'open').length - kinds.filter((made) => made === 'close').length, 0);
    const shown = verbatim;
    verbatim = (verbatim || /<(pre|textarea)\b/i.test(line)) && !/<\/(pre|textarea)>/i.test(line.slice(line.search(/<(pre|textarea)\b/i) + 1));
    return !shown && line.trim() && own > 0 ? unit.repeat(own) + line : line;
  }).join('\n');
}

/**
 * The PHP of a Blade template, to be read from its first character as code: every offset and line where it is in the
 * template, and everything that is not PHP a space. An echo's expression, a directive's arguments, a `@php` block and
 * plain `<?php` code each become a statement of their own, the braces, tags and directive names turned to `;` and
 * spaces. A loop keeps its keyword, so `@foreach ($users as $user)` binds `$user` as PHP's `foreach` does; any other
 * directive's arguments are an array, `@include('row', ['a' => $b])` reading as `['row', ['a' => $b]]`.
 */
export function bladeCode(src: string): string {
  return bladeView(src).code;
}

/**
 * The PHP of a Blade template (`bladeCode`), and where in it the template's own PHP is: what an echo, a directive's
 * arguments, a `@php` block or `<?php` holds. Elsewhere, on a directive's name or in the HTML, there is no PHP to
 * complete or explain. A region's end counts as inside it, which is where typing goes on.
 */
export function bladeView(src: string): { code: string; regions: { start: number; end: number }[] } {
  const out = src.replace(/[^\r\n]/g, ' ').split('');
  const regions: { start: number; end: number }[] = [];
  const put = (at: number, text: string): void => {
    for (let i = 0; i < text.length; i++) {
      out[at + i] = text[i];
    }
  };
  const copy = (start: number, end: number): void => {
    put(start, src.slice(start, end));
    regions.push({ start, end });
  };
  // Plain PHP in the template, comments and all, its tags turned to statement ends.
  let from: number | undefined;
  const htmlStretches: { start: number; end: number }[] = [];
  for (const token of lex(src)) {
    if (token.kind === 'html') {
      htmlStretches.push({ start: token.start, end: token.end });
    } else if (token.kind === 'open') {
      put(token.start, ';');
      from = token.end;
    } else if (token.kind === 'close' || token.kind === 'eof') {
      if (from !== undefined) {
        copy(from, token.start);
      }
      if (token.kind === 'close') {
        put(token.start, ';');
      }
      from = undefined;
    }
  }
  const html = blankNonHtml(src, htmlStretches);
  for (const { start, end } of bladeSpans(html)) {
    const text = html.slice(start, end);
    if (text.startsWith('{{--')) {
      continue;
    }
    const echo = /^(\{!!|\{\{)([\s\S]*?)(!!\}|\}\})?$/.exec(text);
    if (echo) {
      put(start, ';');
      copy(start + echo[1].length, start + echo[1].length + echo[2].length);
      if (echo[3]) {
        put(end - echo[3].length, ';');
      }
      continue;
    }
    const name = /^@(\w+)/.exec(text)![1];
    if (name === 'php' && !/^@php\s*\(/.test(text)) {
      const close = /@endphp$/.test(text) ? 7 : 0;
      put(start, ';');
      copy(start + 4, end - close);
      if (close) {
        put(end - close, ';');
      }
      continue;
    }
    const loop = Object.hasOwn(BLADE_LOOPS, name) ? BLADE_LOOPS[name] : undefined;
    put(start, `;${loop ?? ''}`);
    const open = text.indexOf('(', name.length + 1);
    if (open > 0) {
      copy(start + open, end);
      if (!loop) {
        put(start + open, '[');
        if (text.endsWith(')')) {
          put(end - 1, ']');
        }
      }
    }
  }
  return { code: out.join(''), regions: regions.sort((a, b) => a.start - b.start) };
}

const BLADE_LOOPS: Record<string, string> = { foreach: 'foreach', forelse: 'foreach', for: 'for', while: 'while' };

/** The at-rules of CSS, and of Tailwind's, none of which is a directive of Blade's. */
const CSS_AT_RULES = /^@(media|supports|import|charset|keyframes|font-face|font-feature-values|page|namespace|layer|container|property|counter-style|starting-style|scope|tailwind|apply|screen|theme|source|plugin|config|utility|variant|custom-variant)\b(?!-)/;

/** The Blade in a template: `{{-- --}}`, `{!! !!}`, `{{ }}`, `@php ... @endphp`, and each `@directive` with its parenthesised arguments. */
function bladeSpans(text: string): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = [];
  const pattern = /\{\{--[\s\S]*?(?:--\}\}|$)|(?<!@)\{!![\s\S]*?(?:!!\}|$)|(?<!@)\{\{[\s\S]*?(?:\}\}|$)|(?<![\w@])@php\b(?!\s*\()[\s\S]*?(?:@endphp\b|$)|(?<![\w@.])@\w+/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    let end = match.index + match[0].length;
    // `@media (min-width: 640px)` in a template's style sheet is CSS, which Blade leaves as it is.
    if (CSS_AT_RULES.test(text.slice(match.index, match.index + 24))) {
      continue;
    }
    // A directive's arguments run to the parenthesis that closes the one after it, strings and nesting allowed for.
    if (/^@\w+$/.test(match[0])) {
      const open = /^\s*\(/.exec(text.slice(end, end + 200));
      if (open) {
        let depth = 0;
        let quote = '';
        for (let i = end + open[0].length - 1; i < text.length; i++) {
          const c = text[i];
          if (quote) {
            quote = c === '\\' ? (i++, quote) : c === quote ? '' : quote;
          } else if (c === '"' || c === "'") {
            quote = c;
          } else if (c === '(') {
            depth++;
          } else if (c === ')' && --depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
    }
    spans.push({ start: match.index, end });
    pattern.lastIndex = Math.max(pattern.lastIndex, end);
  }
  return spans;
}
