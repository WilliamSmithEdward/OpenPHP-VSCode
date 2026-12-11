/**
 * Twig template structure: tags, filters, functions, blocks/macros for the
 * outline, template references (`extends`/`include`/`embed`/`from`/`import`),
 * and Symfony route calls (`path()`/`url()`).
 */
import type { Span } from './service';

export const TWIG_TAGS = [
  'apply', 'autoescape', 'block', 'cache', 'deprecated', 'do', 'else', 'elseif', 'embed',
  'endapply', 'endautoescape', 'endblock', 'endcache', 'endembed', 'endfor', 'endif',
  'endmacro', 'endsandbox', 'endset', 'endverbatim', 'endwith', 'extends', 'flush', 'for',
  'from', 'if', 'import', 'include', 'macro', 'sandbox', 'set', 'types', 'use', 'verbatim', 'with',
] as const;

export const TWIG_FILTERS = [
  'abs', 'batch', 'capitalize', 'column', 'convert_encoding', 'country_name', 'currency_name',
  'currency_symbol', 'data_uri', 'date', 'date_modify', 'default', 'e', 'escape', 'filter',
  'first', 'format', 'format_currency', 'format_date', 'format_datetime', 'format_number',
  'format_time', 'join', 'json_encode', 'keys', 'language_name', 'last', 'length', 'locale_name',
  'lower', 'map', 'merge', 'nl2br', 'number_format', 'raw', 'reduce', 'replace', 'reverse',
  'round', 'slice', 'slug', 'sort', 'spaceless', 'split', 'striptags', 'timezone_name',
  'title', 'trim', 'u', 'upper', 'url_encode',
] as const;

export const TWIG_FUNCTIONS = [
  'asset', 'attribute', 'block', 'constant', 'controller', 'csrf_token', 'cycle', 'date',
  'dump', 'html_classes', 'include', 'is_granted', 'max', 'min', 'parent', 'path', 'random',
  'range', 'render', 'source', 'template_from_string', 'trans', 'url',
] as const;

export interface TwigSymbol extends Span {
  kind: 'block' | 'macro';
  name: string;
  nameStart: number;
  nameEnd: number;
}

export interface TwigRef extends Span {
  kind: 'template' | 'route';
  name: string;
}

/** Masks `{# ... #}` Twig comments with spaces while preserving offsets and newlines. */
function maskComments(src: string): string {
  return src.replace(/\{#[\s\S]*?#\}/g, (match) => match.replace(/[^\r\n]/g, ' '));
}

/** `{% block name %}` and `{% macro name(...) %}` declarations in a Twig template. */
export function twigOutline(src: string): TwigSymbol[] {
  const clean = maskComments(src);
  const out: TwigSymbol[] = [];
  const tag = /\{%-?\s*(block|macro)\s+([A-Za-z_]\w*)\b[\s\S]*?-?%\}/g;
  for (let m = tag.exec(clean); m; m = tag.exec(clean)) {
    const kind = m[1] as 'block' | 'macro';
    const name = m[2];
    const afterKind = m[0].indexOf(m[1]) + m[1].length;
    const nameStart = m.index + m[0].indexOf(name, afterKind);
    out.push({ kind, name, start: m.index, end: m.index + m[0].length, nameStart, nameEnd: nameStart + name.length });
  }
  return out;
}

/** Template paths (`extends`, `include`, `embed`, `from`, `import`, `source`) and Symfony route names (`path`, `url`). */
export function twigRefs(src: string): TwigRef[] {
  const clean = maskComments(src);
  const out: TwigRef[] = [];
  const tplTag = /\{%-?\s*(?:extends|include|embed|from|import)\s+(['"])([^'"\r\n]+)\1/g;
  for (let m = tplTag.exec(clean); m; m = tplTag.exec(clean)) {
    const start = m.index + m[0].length - m[2].length - 1;
    out.push({ kind: 'template', name: m[2], start, end: start + m[2].length });
  }
  // Only scan function calls inside Twig expression/tag delimiters so CSS `url(...)` and JS `path(...)` are ignored.
  const block = /\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}/g;
  const tplFn = /\b(?:include|source)\s*\(\s*(['"])([^'"\r\n]+)\1/g;
  const routeFn = /\b(?:path|url)\s*\(\s*(['"])([^'"\r\n]+)\1/g;
  for (let b = block.exec(clean); b; b = block.exec(clean)) {
    const chunk = b[0];
    tplFn.lastIndex = 0;
    for (let m = tplFn.exec(chunk); m; m = tplFn.exec(chunk)) {
      const start = b.index + m.index + m[0].length - m[2].length - 1;
      out.push({ kind: 'template', name: m[2], start, end: start + m[2].length });
    }
    routeFn.lastIndex = 0;
    for (let m = routeFn.exec(chunk); m; m = routeFn.exec(chunk)) {
      const start = b.index + m.index + m[0].length - m[2].length - 1;
      out.push({ kind: 'route', name: m[2], start, end: start + m[2].length });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

export type TwigCompletionKind = 'tag' | 'filter' | 'route' | 'function' | 'template' | 'none';

export interface TwigFold {
  start: number;
  end: number;
  kind?: 'comment';
}

const TWIG_BLOCK_TAGS = new Set([
  'block', 'if', 'for', 'macro', 'embed', 'apply', 'with', 'set', 'cache', 'autoescape', 'verbatim', 'sandbox',
]);

/** Folding ranges for Twig templates: multi-line `{# ... #}` comments and paired `{% tag %}...{% endtag %}` blocks. */
export function twigFolds(src: string): TwigFold[] {
  const out: TwigFold[] = [];
  const lineBefore = (offset: number): number => {
    const nl = src.lastIndexOf('\n', offset - 1);
    return nl > 0 && src[nl - 1] === '\r' ? nl - 1 : nl;
  };
  for (const m of src.matchAll(/\{#[\s\S]*?#\}/g)) {
    const start = m.index;
    const end = start + m[0].length;
    if (lineBefore(end) > start) {
      out.push({ start, end: lineBefore(end), kind: 'comment' });
    }
  }
  const clean = maskComments(src);
  const stack: { name: string; start: number }[] = [];
  for (const m of clean.matchAll(/\{%-?\s*([A-Za-z_]\w*)\b([\s\S]*?)-?%\}/g)) {
    const name = m[1];
    const start = m.index;
    if (name.startsWith('end')) {
      const target = name.slice(3);
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === target) {
          const opened = stack.splice(i, 1)[0];
          const end = lineBefore(start);
          if (end > opened.start) {
            out.push({ start: opened.start, end });
          }
          break;
        }
      }
      continue;
    }
    if (!TWIG_BLOCK_TAGS.has(name)) {
      continue;
    }
    // Single-line `{% set x = 1 %}` or `{% block title 'Hi' %}` has no closing end tag.
    if (name === 'set' && m[2].includes('=')) {
      continue;
    }
    if (name === 'block' && /^\s+[A-Za-z_]\w*\s+\S/.test(m[2])) {
      continue;
    }
    stack.push({ name, start });
  }
  return out;
}

/** Determines what kind of Twig completion applies at `offset`. */
export function twigCompletionContext(src: string, offset: number): { kind: TwigCompletionKind; prefix: string } {
  const before = src.slice(Math.max(0, offset - 200), offset);
  // Inside a `{# ... #}` comment: offer nothing.
  const lastComment = before.lastIndexOf('{#');
  if (lastComment >= 0 && before.lastIndexOf('#}') < lastComment) {
    return { kind: 'none', prefix: '' };
  }
  // Must be inside an open `{{` or `{%` delimiter.
  const openTag = before.lastIndexOf('{%');
  const closeTag = before.lastIndexOf('%}');
  const inTag = openTag >= 0 && closeTag < openTag;
  const openOut = before.lastIndexOf('{{');
  const closeOut = before.lastIndexOf('}}');
  const inOut = openOut >= 0 && closeOut < openOut;
  if (!inTag && !inOut) {
    return { kind: 'none', prefix: '' };
  }
  // Inside `path('...')` or `url('...')`
  const route = /\b(?:path|url)\s*\(\s*['"]([\w.-]*)$/.exec(before);
  if (route) {
    return { kind: 'route', prefix: route[1] };
  }
  // Inside `{% extends '...' %}`, `{% include '...' %}`, `{% embed '...' %}`, `{% from '...' %}`, `{% import '...' %}`, or `include('...')`/`source('...')`
  const template = /(?:\{%-?\s*(?:extends|include|embed|from|import)\s+|\b(?:include|source)\s*\(\s*)['"]([^'"{}\r\n]*)$/.exec(before);
  if (template) {
    return { kind: 'template', prefix: template[1] };
  }
  if (inTag) {
    const tagWord = /\{%-?\s*([A-Za-z_]*)$/.exec(before.slice(openTag));
    if (tagWord) {
      return { kind: 'tag', prefix: tagWord[1] };
    }
  }
  const filter = /\|\s*([A-Za-z_]\w*)?$/.exec(before);
  if (filter) {
    return { kind: 'filter', prefix: filter[1] ?? '' };
  }
  const fnWord = /(?:^|[\s(,=+\-*/~?:])([A-Za-z_]\w*)$/.exec(before.slice(Math.max(openTag, openOut) + 2));
  if (fnWord) {
    return { kind: 'function', prefix: fnWord[1] };
  }
  return { kind: 'none', prefix: '' };
}
