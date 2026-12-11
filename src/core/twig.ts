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
  const tplFn = /\b(?:include|source)\s*\(\s*(['"])([^'"\r\n]+)\1/g;
  for (let m = tplFn.exec(clean); m; m = tplFn.exec(clean)) {
    const start = m.index + m[0].length - m[2].length - 1;
    out.push({ kind: 'template', name: m[2], start, end: start + m[2].length });
  }
  const routeFn = /\b(?:path|url)\s*\(\s*(['"])([^'"\r\n]+)\1/g;
  for (let m = routeFn.exec(clean); m; m = routeFn.exec(clean)) {
    const start = m.index + m[0].length - m[2].length - 1;
    out.push({ kind: 'route', name: m[2], start, end: start + m[2].length });
  }
  return out.sort((a, b) => a.start - b.start);
}

export type TwigCompletionKind = 'tag' | 'filter' | 'route' | 'function' | 'none';

/** Determines what kind of Twig completion applies at `offset`. */
export function twigCompletionContext(src: string, offset: number): { kind: TwigCompletionKind; prefix: string } {
  const before = src.slice(Math.max(0, offset - 200), offset);
  // Inside a `{# ... #}` comment: offer nothing.
  const lastComment = before.lastIndexOf('{#');
  if (lastComment >= 0 && before.lastIndexOf('#}') < lastComment) {
    return { kind: 'none', prefix: '' };
  }
  // Inside `path('...')` or `url('...')`
  const route = /\b(?:path|url)\s*\(\s*['"]([\w.-]*)$/.exec(before);
  if (route) {
    return { kind: 'route', prefix: route[1] };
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
