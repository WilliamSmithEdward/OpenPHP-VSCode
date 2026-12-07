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
 * The type at the start of a tag's text, and what follows it. A type may hold spaces inside its brackets, and
 * a callable's return type follows a colon and a space: `callable(int): bool $f`.
 */
function leadingType(text: string): [type: string, rest: string] {
  const words = splitTop(text, ' ');
  let type = words.shift() ?? '';
  let end = text.indexOf(type) + type.length;
  while (/\):$/.test(type) && words.length > 0) {
    const word = words.shift()!;
    type += ` ${word}`;
    end = text.indexOf(word, end) + word.length;
  }
  return [type, text.slice(end).trim()];
}

export function parseDoc(doc: string | undefined): DocInfo {
  const info: DocInfo = {
    summary: '', params: new Map(), deprecated: false, properties: [], methods: [], templates: [], mixins: [], supplies: [], aliases: new Map(), imports: [], notes: {},
  };
  if (!doc) {
    return info;
  }
  const lines = doc.replace(/^\/\*\*|\*\/$/g, '').split('\n').map((line) => line.replace(/^\s*\*? ?/, '').trimEnd());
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
      const method = /^(static\s+)?(?:(\S.*?)\s+)?(\w+)\s*\((.*?)\)/.exec(text);
      if (method) {
        info.methods.push({
          name: method[3],
          type: method[2],
          isStatic: method[1] !== undefined,
          params: splitTop(method[4], ',').map((param) => {
            const paramName = /\$\w+/.exec(param)?.[0] ?? param;
            const paramType = param.slice(0, param.indexOf(paramName)).trim();
            return { name: paramName, type: paramType || undefined };
          }),
        });
      }
    }
  }
  info.summary = summary.join('\n').trim();
  return info;
}
