/** Reads the parts of a doc comment the engine uses: the summary and the type-carrying tags. */

export interface DocMethod {
  name: string;
  type?: string;
  isStatic: boolean;
  params: { name: string; type?: string }[];
}

export interface DocInfo {
  summary: string;
  params: Map<string, string>;
  returns?: string;
  variable?: { type: string; name?: string };
  deprecated: boolean;
  properties: { name: string; type: string }[];
  methods: DocMethod[];
  /** The names `@template` tags declare: types that stand for whatever a caller supplies. */
  templates: string[];
  /** The classes `@mixin` names, whose public members this class answers to, as written. */
  mixins: string[];
  /** What `@extends`, `@implements` and `@use` give a parent's templates, as written: `Base<User>`. */
  supplies: string[];
  /** `@phpstan-type Name Type` and `@psalm-type`: names for types, as written. */
  aliases: Map<string, string>;
  /** `@phpstan-import-type Name from Class as Alias`: another class's alias, by the name used here. */
  imports: { name: string; from: string; as: string }[];
  /** What the comment says in words beside its tags, for hovers and completion. */
  notes: DocNotes;
}

/** The words of `@param`, `@return`, `@throws` and `@deprecated`, each tag's lines joined. */
export interface DocNotes {
  /** By parameter name, with its `$`. */
  params?: Record<string, string>;
  returns?: string;
  throws?: { type: string; text?: string }[];
  deprecated?: string;
}

/** Splits text on a separator that is not inside brackets, so `array<int, Foo>|null` splits on the bar alone. */
export function splitTop(text: string, separator: string): string[] {
  // Most types are one name, and this is asked for every member reached in a file.
  if (!text.includes(separator)) {
    const only = text.trim();
    return only === '' ? [] : [only];
  }
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ('<({['.includes(c)) {
      depth++;
    } else if ('>)}]'.includes(c)) {
      depth--;
    } else if (c === separator && depth === 0) {
      parts.push(text.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(text.slice(from));
  return parts.map((part) => part.trim()).filter((part) => part !== '');
}

/**
 * The type at the start of a tag's text, its end offset in `text`, and what follows it.
 * A type may hold spaces inside its brackets, and a callable's return type follows a colon and a space: `callable(int): bool $f`.
 */
export function leadingTypeSpan(text: string): { type: string; end: number; rest: string } {
  const normalized = text.replace(/\t/g, ' ');
  const words = splitTop(normalized, ' ');
  let type = words.shift() ?? '';
  let end = normalized.indexOf(type) + type.length;
  while (words.length > 0 && (/\):$|[|&]$/.test(type) || /^[|&]/.test(words[0]))) {
    const word = words.shift()!;
    type += ` ${word}`;
    end = normalized.indexOf(word, end) + word.length;
  }
  return { type: type.replace(/\s*([|&])\s*/g, '$1'), end, rest: text.slice(end).trim() };
}

function leadingType(text: string): [type: string, rest: string] {
  const { type, rest } = leadingTypeSpan(text);
  return [type, rest];
}

/** A line that is nothing but a rule: `=====`, `-----`, `*****`. Under a line of words, Markdown reads the first two as "make that a heading". */
const RULE = /^\s*(?:=+|-{2,}|([*_#~])\1{2,})\s*$/;
/** Words between two rules on one line, `===== Title =====`, in O(n) without regex backtracking. */
function bannerTitle(line: string): string | undefined {
  const s = line.trim();
  if (s.length < 7) {
    return undefined;
  }
  const ch = s[0];
  if (ch !== '=' && ch !== '-' && ch !== '#') {
    return undefined;
  }
  let left = 0;
  while (left < s.length && s[left] === ch) {
    left++;
  }
  if (left < 3) {
    return undefined;
  }
  let right = s.length;
  while (right > left && s[right - 1] === ch) {
    right--;
  }
  if (s.length - right < 3) {
    return undefined;
  }
  const inner = s.slice(left, right).trim();
  return inner || undefined;
}

/** A Markdown heading (`## Title`), in O(n). */
function headingTitle(line: string): string | undefined {
  const m = /^ {0,3}#{1,6}[ \t]+(\S.*)$/.exec(line);
  if (!m) {
    return undefined;
  }
  const stripped = m[1].replace(/[ \t]+#+[ \t]*$/, '').trimEnd();
  return stripped || undefined;
}

/** The border of a table drawn with characters, `+----+----+`, and the row that tells Markdown the lines around it are a table. */
const BOX = /^\s*\+[-=+]{2,}\+\s*$/;
const TABLE_RULE = /^\s*(?:\|\s*)?:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?\s*$/;
/** The HTML doc comments are written with, as the Markdown that means the same. */
const HTML: [RegExp, string][] = [
  [/<\/?(?:b|strong)>/gi, '**'], [/<\/?(?:i|em)>/gi, '*'], [/<br\s*\/?>/gi, '  \n'],
  [/<\/?p>/gi, '\n\n'], [/<li>/gi, '\n- '], [/<\/li>|<\/?[uo]l>/gi, '\n'],
];

/** The words of one line outside its code spans: HTML as Markdown, inline tags as what they name, and no `<` left to be taken for a tag. */
function inline(line: string): string {
  const withCode = line.replace(/<code>(.*?)(?:(<\/code>)|$)/gi, (full, body: string, close?: string) => (close ? `\`${body}\`` : full));
  const converted = HTML.reduce((text, [from, to]) => text.replace(from, to), withCode);
  return converted.split(/(`+[^`]*`+)/).map((part, i) => (i % 2 === 1 ? part : part
    .replace(/\{@inheritdoc\}/gi, '')
    .replace(/\{@link\s+(https?:\/\/[^\s}]+)(?:\s+([^\s}][^}]*))?\}/gi, (_, url: string, label?: string) => `[${label?.trim() || url}](${url})`)
    .replace(/\{@\w+\s+([^}\s]+)(?:\s+([^\s}][^}]*))?\}/g, (_, name: string, label?: string) => label?.trim() || `\`${name}\``)
    .replace(/<(?!https?:\/\/)/g, '&lt;'))).join('');
}

/**
 * A doc comment's words as the Markdown a hover shows. Markdown a comment means is kept: lists, tables, code, links.
 * What a comment draws for the eye is kept from meaning something else: a rule of `=` or `-` under a line would make
 * the line a heading, and a heading in a hover is larger than everything around it, so rules are dropped and
 * headings are bold. A table drawn with `+---+` keeps its columns as code.
 */
export function prose(text: string): string {
  const out: string[] = [];
  // `<pre>` is a code fence by another name.
  const lines = text.replace(/<pre>\n?/gi, '\n```\n').replace(/\n?<\/pre>/gi, '\n```\n').split('\n');
  /** The fence that opened the code being read. */
  let fence: string | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      out.push(line);
      fence = mark?.startsWith(fence) ? undefined : fence;
    } else if (RULE.test(line)) {
      out.push('');
    } else if (bannerTitle(line) !== undefined || headingTitle(line) !== undefined) {
      out.push('', `**${inline((bannerTitle(line) ?? headingTitle(line))!)}**`, '');
    } else if (mark) {
      fence = mark;
      out.push(line);
    } else if (BOX.test(line)) {
      let end = i;
      while (end + 1 < lines.length && /^\s*[+|]/.test(lines[end + 1])) {
        end++;
      }
      out.push('', '```');
      for (let k = i; k <= end; k++) {
        out.push(lines[k]);
      }
      out.push('```', '');
      i = end;
    } else {
      if (TABLE_RULE.test(lines[i + 1] ?? '') && line.includes('|') && out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      out.push(inline(line));
    }
  }
  if (fence) {
    out.push('```');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Known block tags that may start a new tag even when written after another tag on the same line. */
const INLINE_BLOCK_TAG = /(?<!\s)\s+(?=@(?:param|return|throws|var|deprecated|mixin|property(?:-read|-write)?|method|template(?:-covariant|-contravariant)?|(?:phpstan|psalm)-(?:type|import-type)|(?:\w+-)?(?:template-)?(?:extends|implements|use))\b)/g;

/** Splits lines that hold multiple block tags (e.g. `@param int $a @return string`) into one tag per line. */
function expandTags(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (line.startsWith('@') && line.indexOf('@', 1) > 0 && INLINE_BLOCK_TAG.test(line)) {
      INLINE_BLOCK_TAG.lastIndex = 0;
      for (const part of line.split(INLINE_BLOCK_TAG)) {
        out.push(part);
      }
    } else {
      out.push(line);
    }
  }
  return out;
}

export function parseDoc(doc: string | undefined): DocInfo {
  const info: DocInfo = {
    summary: '', params: new Map(), deprecated: false, properties: [], methods: [], templates: [], mixins: [], supplies: [], aliases: new Map(), imports: [], notes: {},
  };
  if (!doc) {
    return info;
  }
  const lines = expandTags(doc.replace(/^\/\*\*|\*\/$/g, '').split('\n').map((line) => line.replace(/^\s*\*? ?/, '').trimEnd()));
  const summary: string[] = [];
  const { notes } = info;
  /** Adds a line to the words of the tag being read: a tag's text runs on until the next tag. */
  let more: ((line: string) => void) | undefined;
  /** Starts the words of a tag, and returns how to add to them. */
  const note = (first: string, keep: (text: string) => void): ((line: string) => void) => {
    let text = first.trim();
    if (text) {
      keep(text);
    }
    return (line) => {
      text = text ? `${text}\n${line.trim()}` : line.trim();
      if (text.trim()) {
        keep(text.trim());
      }
    };
  };
  let inTags = false;
  for (const line of lines) {
    const tag = /^@([\w-]+)\s*(.*)$/.exec(line);
    if (!tag) {
      if (!inTags) {
        summary.push(line);
      } else {
        more?.(line);
      }
      continue;
    }
    inTags = true;
    more = undefined;
    const [, name, text] = tag;
    const [type, rest] = leadingType(text);
    const variable = /^(?:\.\.\.)?(\$\w+)/.exec(rest)?.[1];
    if (name === 'param' && variable) {
      info.params.set(variable, type);
      more = note(rest.slice(rest.indexOf(variable) + variable.length), (words) => {
        (notes.params ??= {})[variable] = words;
      });
    } else if (name === 'return' && type) {
      info.returns = type;
      more = note(rest, (words) => {
        notes.returns = words;
      });
    } else if (name === 'throws' && type) {
      const thrown: { type: string; text?: string } = { type };
      (notes.throws ??= []).push(thrown);
      more = note(rest, (words) => {
        thrown.text = words || undefined;
      });
    } else if (name === 'var' && type) {
      info.variable = { type, name: variable };
    } else if (/^(\w+-)?(template-)?(extends|implements|use)$/.test(name) && type.includes('<')) {
      info.supplies.push(type);
    } else if (/^(phpstan|psalm)-type$/.test(name)) {
      const alias = /^(\w+)\s*=?\s*(\S.*)$/s.exec(text);
      if (alias) {
        info.aliases.set(alias[1], alias[2].trim());
      }
    } else if (/^(phpstan|psalm)-import-type$/.test(name)) {
      const imported = /^(\w+)\s+from\s+(\\?[\w\\]+)(?:\s+as\s+(\w+))?/.exec(text);
      if (imported) {
        info.imports.push({ name: imported[1], from: imported[2], as: imported[3] ?? imported[1] });
      }
    } else if (name === 'mixin' && type) {
      info.mixins.push(type);
    } else if (name === 'deprecated') {
      info.deprecated = true;
      more = note(text, (words) => {
        notes.deprecated = words || undefined;
      });
    } else if (/^(\w+-)?template(-covariant|-contravariant)?$/.test(name) && /^\w+$/.test(type)) {
      info.templates.push(type);
    } else if (/^property(-read|-write)?$/.test(name) && variable) {
      info.properties.push({ name: variable.slice(1), type });
    } else if (name === 'method') {
      // Find the top-level `(` that starts the method parameter list (skipping DNF/callable return-type parens)
      // and its matching `)` (skipping nested parens inside callable/default parameter expressions).
      let open = -1;
      let close = -1;
      let depth = 0;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(') {
          if (depth === 0) {
            const before = text.slice(0, i);
            const nameMatch = /(?:^|\s)([A-Za-z_]\w*)$/.exec(before);
            if (nameMatch && !/^(callable|closure|static)$/i.test(nameMatch[1])) {
              open = i;
            }
          }
          depth++;
        } else if (ch === ')' && depth > 0) {
          depth--;
          if (depth === 0 && open >= 0) {
            close = i;
            break;
          }
        }
      }
      if (open > 0 && close > open) {
        let prefix = text.slice(0, open).trim();
        const isStatic = /^static\s+/.test(prefix);
        if (isStatic) {
          prefix = prefix.replace(/^static\s+/, '');
        }
        const nameMatch = /(?:^|\s)(\w+)$/.exec(prefix);
        if (nameMatch) {
          const methodName = nameMatch[1];
          const retType = prefix.slice(0, prefix.length - methodName.length).trim() || undefined;
          info.methods.push({
            name: methodName,
            type: retType,
            isStatic,
            params: splitTop(text.slice(open + 1, close), ',').map((param) => {
              const paramName = /\$\w+/.exec(param)?.[0] ?? param;
              const paramType = param.slice(0, param.indexOf(paramName)).trim();
              return { name: paramName, type: paramType || undefined };
            }),
          });
        }
      }
    }
  }
  info.summary = summary.join('\n').trim();
  return info;
}
