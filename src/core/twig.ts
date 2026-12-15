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

const TWIG_DOCS: Record<'tag' | 'filter' | 'function', Record<string, string>> = {
  tag: {
    apply: 'Applies Twig filters to a block of template data.',
    autoescape: 'Controls automatic HTML/JS/CSS escaping for a section.',
    block: 'Defines an overridable template block.',
    cache: 'Caches a rendered template fragment.',
    do: 'Evaluates an expression without printing its result.',
    embed: 'Includes a template while allowing its blocks to be overridden.',
    extends: 'Inherits layout and blocks from a parent template.',
    for: 'Loops over each item in a sequence or mapping.',
    from: 'Imports specific macro names from another template.',
    if: 'Conditionally renders a template section.',
    import: 'Imports all macros from a template into a local variable.',
    include: 'Renders and outputs another template.',
    macro: 'Defines a reusable template macro.',
    set: 'Assigns a value to a local template variable.',
    verbatim: 'Marks a section as raw text without Twig parsing.',
    with: 'Creates a new inner scope with optional extra variables.',
  },
  filter: {
    date: 'Formats a date/time value using a PHP date format string.',
    default: 'Returns the fallback value when the input is undefined or empty.',
    e: 'Escapes a string for safe output (alias of `escape`).',
    escape: 'Escapes a string for HTML, JS, CSS, URL, or HTML attribute context.',
    filter: 'Filters elements of a sequence or mapping using an arrow function.',
    first: 'Returns the first element of a sequence, mapping, or string.',
    join: 'Concatenates sequence items into a string with an optional separator.',
    json_encode: 'Returns the JSON representation of a value.',
    keys: 'Returns the keys of an array or mapping.',
    last: 'Returns the last element of a sequence, mapping, or string.',
    length: 'Returns the number of items in a sequence/mapping or characters in a string.',
    lower: 'Converts a string to lowercase.',
    map: 'Applies an arrow function to each element of a sequence or mapping.',
    merge: 'Merges two arrays or mappings.',
    nl2br: 'Inserts HTML `<br />` tags before all newlines.',
    number_format: 'Formats a number with grouped thousands and decimals.',
    raw: 'Marks a value as safe so autoescaping does not escape it.',
    replace: 'Replaces placeholders in a string using a mapping.',
    reverse: 'Reverses a sequence, mapping, or string.',
    round: 'Rounds a number to a given precision.',
    slice: 'Extracts a slice of a sequence, mapping, or string.',
    sort: 'Sorts an array or traversable.',
    split: 'Splits a string by a delimiter into a list.',
    striptags: 'Strips SGML/XML tags and replaces adjacent whitespace.',
    title: 'Converts a string to title case.',
    trim: 'Strips whitespace or specified characters from the start and end.',
    upper: 'Converts a string to uppercase.',
    url_encode: 'Percent-encodes a string or query parameters for URLs.',
  },
  function: {
    asset: 'Returns the public path of a static asset (Symfony Asset).',
    attribute: 'Dynamically accesses a property or method on an object or array.',
    block: 'Renders the contents of a named block.',
    constant: 'Returns the value of a PHP constant or class constant.',
    controller: 'Creates a controller reference for `render()` (Symfony).',
    csrf_token: 'Generates a CSRF token for a given intention (Symfony).',
    dump: 'Dumps variable information for debugging.',
    include: 'Returns the rendered content of another template.',
    is_granted: 'Checks whether the current user has a security role/attribute (Symfony).',
    parent: 'Renders the parent template content of the current block.',
    path: 'Generates a relative URL path for a named Symfony route.',
    render: 'Renders a Symfony sub-request or controller.',
    source: 'Returns the raw source of a template without rendering it.',
    trans: 'Translates a message using Symfony Translator.',
    url: 'Generates an absolute URL for a named Symfony route.',
  },
};

/** Short reference text for a Twig tag, filter, or function name. */
export function twigDoc(kind: 'tag' | 'filter' | 'function', name: string): string | undefined {
  return TWIG_DOCS[kind][name];
}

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
  return src.replace(/\{#[\s\S]*?(?:#\}|$)/g, (match) => (match.endsWith('#}') ? match.replace(/[^\r\n]/g, ' ') : match));
}

/** `{% block name %}` and `{% macro name(...) %}` declarations in a Twig template. */
export function twigOutline(src: string): TwigSymbol[] {
  const clean = maskComments(src);
  const out: TwigSymbol[] = [];
  const tag = /\{%-?\s*(block|macro)\s+([A-Za-z_]\w*)\b[\s\S]*?(?:-?%\}|$)/g;
  for (let m = tag.exec(clean); m; m = tag.exec(clean)) {
    if (!m[0].endsWith('%}')) {
      continue;
    }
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
  const block = /\{\{[\s\S]*?(?:\}\}|$)|\{%[\s\S]*?(?:%\}|$)/g;
  const tplFn = /\b(?:include|source)\s*\(\s*(['"])([^'"\r\n]+)\1/g;
  const routeFn = /\b(?:path|url)\s*\(\s*(['"])([^'"\r\n]+)\1/g;
  for (let b = block.exec(clean); b; b = block.exec(clean)) {
    const chunk = b[0];
    if (!chunk.endsWith('}}') && !chunk.endsWith('%}')) {
      continue;
    }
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
  for (const m of src.matchAll(/\{#[\s\S]*?(?:#\}|$)/g)) {
    if (!m[0].endsWith('#}')) {
      continue;
    }
    const start = m.index;
    const end = start + m[0].length;
    if (lineBefore(end) > start) {
      out.push({ start, end: lineBefore(end), kind: 'comment' });
    }
  }
  const clean = maskComments(src);
  const stack: { name: string; start: number }[] = [];
  for (const m of clean.matchAll(/\{%-?\s*([A-Za-z_]\w*)\b([\s\S]*?)(?:-?%\}|$)/g)) {
    if (!m[0].endsWith('%}')) {
      continue;
    }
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
