/** Reads a parsed file's declarations and its name-resolution rules (namespace and `use` imports). */
import { walk, type ClassDecl, type ConstDecl, type FunctionDecl, type Node, type Program } from './ast';
import { loadCalls, type Load } from './codeigniter';
import { schemaColumns, type ColumnEvent } from './eloquent';
import { foldLiteral } from './fold';
import { keyUses, type KeyUse } from './keys';
import type { ExtensionAttribute, MagentoPlugin, MagentoPreference } from './magento';
import { isMetaFile, metaOverrides, type MetaOverride } from './meta';
import { BUILTIN_TYPES } from './parser';
import { parseDoc, splitTop, type DocInfo, type DocNotes } from './phpdoc';

export type SymKind = 'class' | 'interface' | 'trait' | 'enum' | 'function' | 'const' | 'method' | 'property' | 'classConst' | 'case';
export type NameKind = 'class' | 'function' | 'const';

export interface ParamInfo {
  name: string;
  /** The type as documented, or else as declared. */
  type?: string;
  /** The type PHP itself enforces: the declared one, whatever a doc comment says. */
  declared?: string;
  default?: string;
  variadic: boolean;
  byRef: boolean;
}

/** One declaration. Types are resolved: a class in a type is written `\Fully\Qualified`. */
export interface Sym {
  kind: SymKind;
  /** The short name. A property's has no `$`. */
  name: string;
  /** `App\Foo` for a top-level symbol, `App\Foo::bar` for a member. */
  fqn: string;
  uri: string;
  start: number;
  end: number;
  nameStart: number;
  nameEnd: number;
  modifiers: string[];
  summary?: string;
  deprecated?: boolean;
  /** What the doc comment says of the parameters, the result, the exceptions and the deprecation, in words. */
  notes?: DocNotes;
  /** A function's return type, a property's or constant's type. */
  type?: string;
  /** A function's return type as declared, which PHP enforces, whatever a doc comment says. */
  returns?: string;
  /** Declared `function &name()`: it returns a reference. */
  returnsRef?: boolean;
  /** A constant's value as written, when it is short. */
  value?: string;
  params?: ParamInfo[];
  container?: string;
  extends?: string[];
  implements?: string[];
  traits?: string[];
  /** The classes a `@mixin` tag names, fully qualified without the leading backslash. */
  mixins?: string[];
  /** What this class's doc comment gives each parent's templates, by the parent's lower-case name: `@extends Base<User>`. */
  supplies?: Record<string, string[]>;
  members?: Sym[];
  /** The names its own `@template` tags declare. Types that mention one keep it as written. */
  templates?: string[];
  /** Declared only by a `@property` or `@method` tag, or a column an Eloquent model has from its table. */
  magic?: boolean;
  /** An Eloquent model's `$table`, as written. */
  table?: string;
  /** An Eloquent model's casts by attribute: the cast as written, or a class as `\Fully\Qualified`. */
  casts?: Record<string, string>;
  /**
   * What a Laravel facade's `getFacadeAccessor()` names: a class, fully qualified without the leading backslash, or
   * a container binding's name after a `'`.
   */
  facade?: string;
  /** The models and libraries a CodeIgniter class loads with `$this->load`, each of which it then has as a property. */
  loads?: Load[];
  /** Trait methods an `insteadof` rule leaves out, each as lower-case `trait::method`. */
  excludes?: string[];
  /** A method an `as` rule declares: the trait method it stands for. The index fills in its signature. */
  aliasOf?: { trait?: string; method: string };
  /** No PHP file declares it: Magento generates it, or a di.xml names it as a virtual type. It is not renamed. */
  generated?: boolean;
}

/** How names resolve from `start` to the next context in the file. */
export interface NameContext {
  start: number;
  namespace: string;
  uses: Record<NameKind, Map<string, string>>;
  /** Where a new `use` line goes: the end of the last import, or of the line it follows. */
  insertAt: number;
  hasUses: boolean;
}

export interface FileInfo {
  uri: string;
  /** Length of the source text this FileInfo was analyzed from, when known. */
  length?: number;
  symbols: Sym[];
  contexts: NameContext[];
  /** Every declared symbol by the offset its name starts at. */
  byStart: Map<number, Sym>;
  /** The names plain strings stand for in the file: WordPress hooks, Symfony routes. */
  keys: KeyUse[];
  /** The columns the file's Laravel migrations add to tables and drop from them, in source order. */
  columns?: ColumnEvent[];
  /** The extension attributes a Magento extension_attributes.xml gives interfaces. */
  extensions?: ExtensionAttribute[];
  /** The `<preference for type>` bindings declared in a Magento di.xml. */
  preferences?: MagentoPreference[];
  /** The `<type name><plugin type/></type>` interceptors declared in a Magento di.xml. */
  plugins?: MagentoPlugin[];
  /** Return-type overrides declared in a `.phpstorm.meta.php` file. */
  meta?: MetaOverride[];
}

export const tableOf = (kind: SymKind | NameKind): NameKind => (kind === 'function' || kind === 'const' ? kind : 'class');
/** Class and function names ignore case; constants do not. */
export const keyOf = (table: NameKind, name: string): string => (table === 'const' ? name : name.toLowerCase());
const join = (namespace: string, name: string): string => (namespace ? `${namespace}\\${name}` : name);

export function contextAt(info: FileInfo, offset: number): NameContext {
  return info.contexts.findLast((context) => context.start <= offset) ?? info.contexts[0];
}

/** The fully qualified name a written name stands for, without a leading backslash. */
export function resolveName(context: NameContext, name: string, as: NameKind): string {
  if (name.startsWith('\\')) {
    return name.slice(1);
  }
  if (/^namespace\\/i.test(name)) {
    return join(context.namespace, name.slice('namespace\\'.length));
  }
  const [first, ...rest] = name.split('\\');
  // Only the first segment is looked up, and for a qualified name always as a class or namespace import.
  const imported = context.uses[rest.length > 0 ? 'class' : as].get(keyOf(rest.length > 0 ? 'class' : as, first));
  return imported ? [imported, ...rest].join('\\') : join(context.namespace, name);
}

/** The `use` line that imports a class, function, or constant into a context, and where it goes. */
export function importEdit(context: NameContext, fqn: string, kind: NameKind = 'class'): { offset: number; text: string } {
  const prefix = kind === 'class' ? '' : `${kind} `;
  return { offset: context.insertAt, text: `\n${context.hasUses ? '' : '\n'}use ${prefix}${fqn};` };
}

const DOC_TYPES = new Set([...BUILTIN_TYPES, 'resource', 'scalar', 'numeric', 'list', 'integer', 'boolean', 'double']);

/** Resolves the class names inside a declared or documented type. `self` becomes the class it is written in. */
export function resolveType(text: string | undefined, context: NameContext, self?: string, templates?: readonly string[]): string | undefined {
  if (!text) {
    return undefined;
  }
  // A parameter's name in a callable type, `callable(User $user): void`, is not a type either.
  return text.replace(/\$this\b/g, 'static').replace(/(?<![$\w])\\?[A-Za-z_][\w\\-]*/g, (word, at: number, whole: string) => {
    const lower = word.toLowerCase();
    // A key of an array shape, `array{name: string}`, a class constant after `::`, or text inside quotes is not a type.
    if ((at >= 2 && whole.slice(at - 2, at) === '::') || /^\s*(?:\?\s*)?:(?!:)/.test(whole.slice(at + word.length)) || (whole.slice(0, at).match(/['"]/g)?.length ?? 0) % 2 === 1) {
      return word;
    }
    if (lower === 'self' && self) {
      return `\\${self}`;
    }
    // A template name stays as written: it is a class to nobody until a caller binds it.
    return DOC_TYPES.has(lower) || word.includes('-') || templates?.includes(word) ? word : `\\${resolveName(context, word, 'class')}`;
  });
}

/** The types `@extends`, `@implements` and `@use` give a parent's templates, resolved here, by the parent's name. */
function supplied(doc: DocInfo, context: NameContext, self: string): Partial<Sym> {
  const out: Record<string, string[]> = {};
  for (const written of doc.supplies) {
    const at = written.indexOf('<');
    const parent = resolveName(context, written.slice(0, at).trim(), 'class');
    const args = splitTop(written.slice(at + 1, written.lastIndexOf('>')), ',')
      .map((arg) => resolveType(arg.trim(), context, join(context.namespace, self), doc.templates) ?? 'mixed');
    out[parent.toLowerCase()] = args;
  }
  return doc.supplies.length > 0 ? { supplies: out } : {};
}

const templated = (doc: DocInfo): Partial<Sym> => (doc.templates.length > 0 ? { templates: doc.templates } : {});

/** A short piece of source for display: a default value or a constant's value. */
function excerpt(src: string, node: Node | undefined): string | undefined {
  if (!node) {
    return undefined;
  }
  const text = src.slice(node.start, node.end).replace(/\s+/g, ' ');
  return text.length > 40 ? `${text.slice(0, 37)}...` : text;
}

export function analyze(uri: string, program: Program, src: string, indexed = false): FileInfo {
  const newContext = (start: number, namespace: string, insertAt: number): NameContext => ({
    start, namespace, insertAt, hasUses: false, uses: { class: new Map(), function: new Map(), const: new Map() },
  });
  const openTag = /<\?php\b/i.exec(src);
  let context = newContext(0, '', openTag ? openTag.index + openTag[0].length : 0);
  const info: FileInfo = { uri, length: src.length, symbols: [], contexts: [context], byStart: new Map(), keys: [] };

  const deprecatedAttr = (attrs: readonly { name: { name: string }; args: { name?: { name: string }; value?: Node }[] }[] | undefined): { deprecated: true; note?: string } | undefined => {
    const attr = attrs?.find((candidate) => resolveName(context, candidate.name.name, 'class').toLowerCase() === 'deprecated');
    if (!attr) {
      return undefined;
    }
    const strArg = (pos: number, label: string): string | undefined => {
      const arg = attr.args.find((a) => a.name?.name === label) ?? (!attr.args[pos]?.name ? attr.args[pos] : undefined);
      const val = arg?.value;
      const folded = val?.kind === 'Literal' && val.type === 'string' && !val.parts ? foldLiteral('string', src.slice(val.start, val.end))?.value : undefined;
      return typeof folded === 'string' && folded.trim() !== '' ? folded.trim() : undefined;
    };
    const message = strArg(0, 'message');
    const since = strArg(1, 'since');
    const note = since && message ? `since ${since}: ${message}` : since ? `since ${since}` : message;
    return { deprecated: true, note };
  };

  const sym = (kind: SymKind, name: string, node: Node, nameNode: Node, doc: DocInfo, rest: Partial<Sym>, container?: Sym, attrs?: readonly { name: { name: string }; args: { name?: { name: string }; value?: Node }[] }[]): Sym => {
    const attrDep = deprecatedAttr(attrs ?? ('attrs' in node ? (node as { attrs?: { name: { name: string }; args: { name?: { name: string }; value?: Node }[] }[] }).attrs : undefined));
    const notes = attrDep?.note && !doc.notes.deprecated ? { ...doc.notes, deprecated: attrDep.note } : doc.notes;
    const made: Sym = {
      kind, name, uri, start: node.start, end: node.end, nameStart: nameNode.start, nameEnd: nameNode.end,
      fqn: container ? `${container.fqn}::${name}` : join(context.namespace, name),
      container: container?.fqn, modifiers: [], summary: doc.summary || undefined, deprecated: (doc.deprecated || attrDep?.deprecated) || undefined,
      ...(Object.keys(notes).length > 0 ? { notes } : {}), ...rest,
    };
    (container ? container.members! : info.symbols).push(made);
    if (!indexed && !info.byStart.has(made.nameStart)) {
      info.byStart.set(made.nameStart, made);
    }
    return made;
  };

  // A class's type aliases, by its lower-case name: each alias's type as written, with the aliases it uses spelt out.
  const aliasesOf = new Map<string, Map<string, string>>();
  /** A doc type with the aliases its class declares or imports written out in full. */
  const expand = (text: string | undefined, container: Sym | undefined): string | undefined => {
    const aliases = container && aliasesOf.get(container.fqn.toLowerCase());
    if (!aliases || !text) {
      return text;
    }
    let outLen = 0;
    let overflow = false;
    const expanded = text.replace(/(?<![\w\\$'"-])[A-Za-z_]\w*(?![\w\\'"-]|\s*(?:\?\s*)?:(?!:))/g, (word) => {
      const repl = aliases.get(word) ?? word;
      outLen += repl.length;
      if (outLen > 4096) {
        overflow = true;
        return word;
      }
      return repl;
    });
    return overflow ? text : expanded;
  };

  const functionSym = (node: FunctionDecl, container?: Sym): void => {
    const doc = parseDoc(node.doc);
    const self = container?.fqn;
    const templates = [...doc.templates, ...(container?.templates ?? [])];
    const params = node.params.map((param): ParamInfo => ({
      name: param.name.name,
      type: resolveType(expand(doc.params.get(param.name.name), container) ?? param.type?.text, context, self, templates),
      declared: resolveType(param.type?.text, context, self),
      default: excerpt(src, param.default),
      variadic: param.variadic,
      byRef: param.byRef,
    }));
    const type = resolveType(expand(doc.returns, container) ?? node.returnType?.text, context, self, templates);
    const returns = resolveType(node.returnType?.text, context, self);
    sym(container ? 'method' : 'function', node.name!.name, node, node.name!, doc, {
      params, type, modifiers: node.modifiers, ...templated(doc), ...(returns ? { returns } : {}), ...(node.byRef ? { returnsRef: true } : {}),
    }, container);
    // A constructor parameter with a visibility is a property as well.
    for (const param of container ? node.params : []) {
      if (param.modifiers.length > 0) {
        const promoted = params.find((made) => made.name === param.name.name)!;
        const paramDoc = parseDoc(param.doc);
        const propType = resolveType(expand(paramDoc.variable?.type, container), context, self, templates) ?? promoted.type;
        const summary = paramDoc.summary || doc.notes.params?.[param.name.name] || undefined;
        sym('property', param.name.name.slice(1), param, param.name, paramDoc, {
          type: propType, modifiers: param.modifiers, value: promoted.default, ...(summary ? { summary } : {}),
        }, container, param.attrs);
      }
    }
  };

  const constSyms = (node: ConstDecl, container?: Sym): void => {
    for (const item of node.items) {
      const type = resolveType(node.type?.text, context, container?.fqn);
      sym(container ? 'classConst' : 'const', item.name.name, item, item.name, parseDoc(node.doc), { type, value: excerpt(src, item.value), modifiers: node.modifiers }, container, node.attrs);
    }
  };

  /** A model's casts as an array literal writes them: each attribute's cast as a string, or a class as `\Fully\Qualified`. */
  const castsOf = (list: Node | undefined): Record<string, string> | undefined => {
    if (list?.kind !== 'Array') {
      return undefined;
    }
    const casts: Record<string, string> = {};
    for (const item of list.items) {
      const key = item.key?.kind === 'Literal' && item.key.type === 'string' ? foldLiteral('string', src.slice(item.key.start, item.key.end))?.value : undefined;
      const { value } = item;
      const cast = value.kind === 'Literal' && value.type === 'string' && !value.parts ? foldLiteral('string', src.slice(value.start, value.end))?.value
        : value.kind === 'Static' && value.class.kind === 'Name' && value.member.kind === 'Ident' && value.member.name.toLowerCase() === 'class'
          ? `\\${resolveName(context, value.class.name, 'class')}` : undefined;
      if (typeof key === 'string' && typeof cast === 'string') {
        casts[key] = cast;
      }
    }
    return casts;
  };

  const classSym = (node: ClassDecl): void => {
    const doc = parseDoc(node.doc);
    const names = (list: { name: string }[]): string[] => list.map((name) => resolveName(context, name.name, 'class'));
    const backing = node.classKind === 'enum' ? node.backing?.text.trim().toLowerCase() : undefined;
    const made = sym(node.classKind, node.name!.name, node, node.name!, doc, {
      modifiers: node.modifiers, members: [], traits: [], ...templated(doc),
      ...(backing ? { type: backing } : {}),
      extends: names(node.extends),
      implements: [...names(node.implements), ...(node.classKind === 'enum' ? [backing ? 'BackedEnum' : 'UnitEnum'] : [])],
      // `@mixin Builder<TModel>` names Builder; what it is bound to is not followed.
      ...supplied(doc, context, node.name!.name),
      ...(doc.mixins.length > 0 ? { mixins: doc.mixins.map((type) => resolveName(context, type.replace(/<.*$/s, ''), 'class')) } : {}),
    });
    // Imports first, so an alias may be written in terms of one; then each alias in terms of those before it.
    const aliases = new Map<string, string>();
    aliasesOf.set(made.fqn.toLowerCase(), aliases);
    for (const imported of doc.imports) {
      const type = aliasesOf.get(resolveName(context, imported.from, 'class').toLowerCase())?.get(imported.name);
      if (type) {
        aliases.set(imported.as, type);
      }
    }
    for (const [name, type] of doc.aliases) {
      aliases.set(name, expand(type, made)!);
    }
    for (const member of node.members) {
      const memberDoc = parseDoc(member.doc);
      switch (member.kind) {
        case 'Function':
          functionSym(member, made);
          // Laravel 11 writes a model's casts as a method that returns them.
          if (member.name?.name.toLowerCase() === 'casts' && member.body?.length === 1 && member.body[0].kind === 'Simple' && member.body[0].keyword.toLowerCase() === 'return') {
            made.casts = castsOf(member.body[0].exprs[0]);
          }
          // A Laravel facade that names the class behind it, `return Billing::class;`, or the binding that makes it, `return 'billing';`.
          if (member.name?.name.toLowerCase() === 'getfacadeaccessor' && member.body?.length === 1 && member.body[0].kind === 'Simple' && member.body[0].keyword.toLowerCase() === 'return') {
            const value = member.body[0].exprs[0];
            if (value?.kind === 'Static' && value.class.kind === 'Name' && value.member.kind === 'Ident' && value.member.name.toLowerCase() === 'class') {
              made.facade = resolveName(context, value.class.name, 'class');
            } else if (value?.kind === 'Literal' && value.type === 'string' && !value.parts) {
              const key = foldLiteral('string', src.slice(value.start, value.end))?.value;
              made.facade = typeof key === 'string' && !key.includes('\\') ? `'${key}` : undefined;
            }
          }
          break;
        case 'Const':
          constSyms(member, made);
          break;
        case 'TraitUse':
          made.traits!.push(...names(member.names));
          // `/** @use Holds<User> */` is written on the `use` line.
          if (memberDoc.supplies.length > 0) {
            made.supplies = { ...made.supplies, ...supplied(memberDoc, context, node.name!.name).supplies };
          }
          for (const rule of member.rules) {
            const trait = rule.trait && resolveName(context, rule.trait.name, 'class');
            for (const loser of rule.instead ?? []) {
              (made.excludes ??= []).push(`${resolveName(context, loser.name, 'class')}::${rule.method.name}`.toLowerCase());
            }
            if (rule.alias || rule.modifier) {
              const named = rule.alias ?? rule.method;
              sym('method', named.name, rule, named, memberDoc, { modifiers: rule.modifier ? [rule.modifier] : [], aliasOf: { trait, method: rule.method.name } }, made);
            }
          }
          break;
        case 'Case':
          sym('case', member.name.name, member, member.name, memberDoc, { type: `\\${made.fqn}`, value: excerpt(src, member.value) }, made);
          break;
        case 'Property':
          for (const item of member.items) {
            const type = resolveType(expand(memberDoc.variable?.type, made) ?? member.type?.text, context, made.fqn, made.templates);
            sym('property', item.name.name.slice(1), item, item.name, memberDoc, { type, modifiers: member.modifiers, value: excerpt(src, item.default) }, made, member.attrs);
            // An Eloquent model's table and casts, which give it its columns as properties.
            if (item.name.name === '$table' && item.default?.kind === 'Literal' && item.default.type === 'string' && !item.default.parts) {
              const table = foldLiteral('string', src.slice(item.default.start, item.default.end))?.value;
              made.table = typeof table === 'string' ? table : undefined;
            } else if (item.name.name === '$casts') {
              made.casts = castsOf(item.default);
            }
          }
      }
    }
    // Members a class documents with @property and @method instead of declaring them.
    const none = parseDoc(undefined);
    // CodeIgniter's `$this->load->model()` and `->library()`, which the index turns into properties.
    if (src.includes('->load->')) {
      const loads = loadCalls(node, src);
      made.loads = loads.length > 0 ? loads : undefined;
    }
    for (const property of doc.properties) {
      sym('property', property.name, node, node.name!, none, { type: resolveType(expand(property.type, made), context, made.fqn, made.templates), modifiers: ['public'], magic: true }, made);
    }
    for (const method of doc.methods) {
      sym('method', method.name, node, node.name!, none, {
        magic: true,
        type: resolveType(expand(method.type, made), context, made.fqn, made.templates),
        modifiers: method.isStatic ? ['public', 'static'] : ['public'],
        params: method.params.map((param) => ({ ...param, type: resolveType(expand(param.type, made), context, made.fqn, made.templates), variadic: false, byRef: false })),
      }, made);
    }
    if (node.classKind === 'enum') {
      sym('property', 'name', node, node.name!, none, { type: 'string', modifiers: ['public', 'readonly'] }, made);
      if (backing) {
        sym('property', 'value', node, node.name!, none, { type: backing, modifiers: ['public', 'readonly'] }, made);
      }
    }
  };

  walk(program, (node, ancestors) => {
    const topLevel = ancestors.length <= 1 || ancestors[ancestors.length - 1].kind === 'Namespace';
    switch (node.kind) {
      case 'Namespace': {
        const start = node.body ? node.start : node.end;
        context = newContext(start, node.name?.name ?? '', node.body ? context.insertAt : node.end);
        info.contexts.push(context);
        return true;
      }
      case 'Use':
        for (const item of node.items) {
          const alias = item.alias?.name ?? item.name.name.slice(item.name.name.lastIndexOf('\\') + 1);
          const table = tableOf(item.name.as as NameKind);
          context.uses[table].set(keyOf(table, alias), item.name.name.replace(/^\\/, ''));
        }
        context.insertAt = node.end;
        context.hasUses = true;
        return false;
      case 'Simple':
        if (node.keyword === 'declare' && topLevel && !context.hasUses && context.namespace === '') {
          context.insertAt = node.end;
        }
        return true;
      case 'Class':
        if (node.name) {
          classSym(node);
        }
        return false;
      case 'Function':
        if (node.name) {
          functionSym(node);
        }
        return false;
      case 'Const':
        constSyms(node);
        return false;
      case 'Call': {
        // define('NAME', value) declares a global constant.
        const [first, second] = node.args;
        if (node.callee.kind === 'Name' && /^\\?define$/i.test(node.callee.name) && first?.value?.kind === 'Literal' && first.value.type === 'string') {
          const literal = first.value;
          const name = { start: literal.start + 1, end: literal.end - 1 } as Node;
          const saved = context;
          context = { ...context, namespace: '' };
          sym('const', src.slice(name.start, name.end), node, name, parseDoc(undefined), { value: excerpt(src, second?.value) });
          context = saved;
        }
        // class_alias(Original::class, 'Alias') declares a class that has everything the original has.
        const alias = second?.value;
        const original = first?.value;
        if (node.callee.kind === 'Name' && /^\\?class_alias$/i.test(node.callee.name) && alias && original) {
          // Either name may be a string or `Name::class`.
          const named = (arg: Node): string | undefined => (arg.kind === 'Literal' && arg.type === 'string'
            ? src.slice(arg.start + 1, arg.end - 1).replace(/\\\\/g, '\\').replace(/^\\/, '')
            : arg.kind === 'Static' && arg.class.kind === 'Name' && arg.member.kind === 'Ident' && arg.member.name.toLowerCase() === 'class'
              ? resolveName(context, arg.class.name, 'class') : undefined);
          const target = named(original);
          const fqn = named(alias) ?? '';
          if (target && /^[\w\\\x80-\uffff]+$/.test(fqn)) {
            const cut = fqn.lastIndexOf('\\');
            const saved = context;
            context = { ...context, namespace: fqn.slice(0, Math.max(cut, 0)) };
            sym('class', fqn.slice(cut + 1), node, alias, parseDoc(undefined), { extends: [target], members: [] });
            context = saved;
          }
        }
        return true;
      }
      default:
        return true;
    }
  });
  // An attribute's name is resolved where it is written, so this waits for every namespace and `use` to be read.
  info.keys = keyUses(program, src, (name, offset) => resolveName(contextAt(info, offset), name, 'class'));
  // Laravel's migrations: the columns they give each table, which its model has as properties.
  if (src.includes('Schema::')) {
    info.columns = schemaColumns(program, src);
  }
  if (isMetaFile(uri)) {
    const rules = metaOverrides(program, src, (name, offset) => resolveName(contextAt(info, offset), name, 'class'));
    if (rules.length > 0) {
      info.meta = rules;
    }
  }
  return info;
}
