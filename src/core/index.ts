/** Every declaration the workspace and the stubs hold, by fully qualified name. */
import { castType, MODEL, modelTable, type ColumnEvent } from './eloquent';
import { hookPatternMatch, type KeyKind, type KeyUse } from './keys';
import { generatedClass, MAGENTO_GENERATOR, type ExtensionAttribute, type MagentoPlugin, type MagentoPreference } from './magento';
import type { MetaOverride } from './meta';
import { keyOf, tableOf, type FileInfo, type NameKind, type Sym } from './symbols';

const NONE: Sym[] = [];
const NONE_GIVEN: ExtensionAttribute[] = [];
/** Two-segment vendor prefixes whose Composer packages live at the third segment (e.g. `Symfony\Component\HttpFoundation`). */
const THREE_PART_ROOTS = new Set(['symfony\\component', 'symfony\\bridge', 'symfony\\bundle', 'symfony\\contracts', 'google\\cloud']);
const memberKey =(sym: Sym): string => (sym.kind === 'method' ? `m:${sym.name.toLowerCase()}` : sym.kind === 'property' ? `p:${sym.name}` : `c:${sym.name}`);

/** What a class inherits from: its direct parents, and what is true of everything above it. */
interface Lineage {
  parents: Sym[];
  /** The class and everything above it, nearest first; made when first asked for. */
  list?: Sym[];
  /** Whether every class, interface and trait named anywhere above is in the index. */
  complete: boolean;
  /** Whether anything in the list is an interface or declares an abstract method, which a concrete class then has to implement. */
  demands: boolean;
}

export class Index {
  readonly files = new Map<string, FileInfo>();
  private readonly tables: Record<NameKind, Map<string, Sym[]>> = { class: new Map(), function: new Map(), const: new Map() };
  /** A class's members with inherited ones, kept until any file changes. */
  private readonly memberCache = new Map<string, Sym[]>();
  /** Whether `memberCache` currently contains shallow-copied facade/alias members whose offsets are not updated by `syncOffsets`. */
  private hasCopiedMembers = false;
  /** The classes whose members are being worked out through a `@mixin`, so a cycle of mixins ends. */
  private readonly mixing = new Set<string>();
  private lineages = new Map<Sym, Lineage>();
  /** The members of one cached list by lower-case name; it goes when the list does. */
  private readonly memberNames = new WeakMap<Sym[], Map<string, Sym[]>>();
  /** The top-level namespaces that hold a declaration, lower-cased; rebuilt on demand after a change. */
  private roots?: Set<string>;
  /** Direct subtypes by parent name, lower-cased; rebuilt on demand after a change. */
  private children?: Map<string, Sym[]>;
  /** The methods classes declare themselves, by lower-case name; rebuilt on demand after a change. */
  private methodsByName?: Map<string, Sym[]>;
  /** Whether a file declares Magento's generator, and the classes it generates that were asked for; both go on any change. */
  private magento?: boolean;
  private generatedClasses = new Map<string, Sym[]>();
  /** Flattened per-file symbols with lower-cased names for workspace symbol search; rebuilt on demand after a change. */
  private searchIndex?: { uri: string; items: { sym: Sym; name: string; fqn: string }[] }[];
  /** First declarations bucketed by lower-case initial character code, for fast unqualified completion. */
  private byInitial: Partial<Record<NameKind, Map<number, Sym[]>>> = {};
  /** First declarations bucketed by lower-case top-level namespace (empty string for global), for fast qualified completion. */
  private byRoot: Partial<Record<NameKind, Map<string, Sym[]>>> = {};
  /** The extension attributes Magento's extension_attributes.xml files give an interface, by its lower-case name. */
  private readonly extensionTable = new Map<string, ExtensionAttribute[]>();
  /** Magento DI `<preference for type>` bindings, keyed by lower-case `for`. */
  private readonly preferenceTable = new Map<string, MagentoPreference[]>();
  /** Magento DI `<plugin>` registrations, keyed by lower-case target class and by lower-case plugin class. */
  private readonly pluginsByTarget = new Map<string, MagentoPlugin[]>();
  private readonly pluginsByClass = new Map<string, MagentoPlugin[]>();
  /** Every use of a hook or a route, by its kind and name, with the file it is in. */
  private readonly keyTable = new Map<string, { uri: string; use: KeyUse }[]>();
  /** Dynamic WordPress hook patterns (`save_post_*`), keyed by pattern name. */
  private readonly hookPatterns = new Map<string, { uri: string; use: KeyUse }[]>();
  /** What every migration adds to a table and drops from it, by the table's name, with the file it is in. */
  private readonly columnTable = new Map<string, { uri: string; event: ColumnEvent }[]>();
  /** Return-type overrides from `.phpstorm.meta.php` files, keyed by lowercase `class::method` or `function`. */
  private readonly metaTable = new Map<string, { uri: string; rule: MetaOverride }[]>();
  /** Monotonic counter bumped whenever files or declarations are structurally added, changed, or removed. */
  private _revision = 0;

  get revision(): number {
    return this._revision;
  }

  /** Whether any `.phpstorm.meta.php` override rules are currently indexed. */
  get hasMeta(): boolean {
    return this.metaTable.size > 0;
  }

  /** `.phpstorm.meta.php` return-type overrides matching `callee` (`class::method` or `function`, any case). */
  metaOverrides(callee: string): readonly MetaOverride[] {
    const entries = this.metaTable.get(callee.toLowerCase());
    return entries ? entries.map((entry) => entry.rule) : [];
  }

  /** Magento DI preferences bound to `fqn`. */
  preferences(fqn: string): readonly MagentoPreference[] {
    return this.preferenceTable.get(fqn.toLowerCase()) ?? [];
  }

  /** Magento DI plugins intercepting `targetFqn`. */
  pluginsFor(targetFqn: string): readonly MagentoPlugin[] {
    return this.pluginsByTarget.get(targetFqn.toLowerCase()) ?? [];
  }

  /** Magento DI target classes intercepted by `pluginFqn`. */
  pluginTargets(pluginFqn: string): readonly MagentoPlugin[] {
    return this.pluginsByClass.get(pluginFqn.toLowerCase()) ?? [];
  }

  /** Where a hook or a route is defined and used. Dynamic WordPress hook patterns (`save_post_*`) match concrete hook names in both directions. */
  keys(kind: KeyKind, name: string): readonly { uri: string; use: KeyUse }[] {
    const exact = this.keyTable.get(`${kind}:${name}`) ?? [];
    if (kind !== 'hook') {
      return exact;
    }
    if (name.includes('*')) {
      const matched: { uri: string; use: KeyUse }[] = [...exact];
      for (const [key, uses] of this.keyTable) {
        if (key.startsWith('hook:')) {
          const other = key.slice(5);
          if (!other.includes('*') && hookPatternMatch(name, other)) {
            for (const use of uses) {
              matched.push(use);
            }
          }
        }
      }
      return matched;
    }
    if (this.hookPatterns.size === 0) {
      return exact;
    }
    let matched: { uri: string; use: KeyUse }[] | undefined;
    for (const [pattern, uses] of this.hookPatterns) {
      if (hookPatternMatch(pattern, name)) {
        const dest = (matched ??= [...exact]);
        for (const use of uses) {
          dest.push(use);
        }
      }
    }
    return matched ?? exact;
  }

  /** The class a container binding makes, when every binding of the name names the same one. */
  bound(name: string): string | undefined {
    const targets = new Set(this.keys('binding', name).filter(({ use }) => use.declares).map(({ use }) => use.target));
    return targets.size === 1 ? [...targets][0] : undefined;
  }

  /** The names of the hooks something fires, or the routes something declares, each once. */
  definedKeys(kind: KeyKind): string[] {
    return [...this.keyTable.values()].flatMap((uses) => {
      const { use } = uses[0];
      return use.kind === kind && use.name && uses.some((other) => other.use.declares) ? [use.name] : [];
    });
  }

  /** All indexed key names of `kind` (declared or used), each once. */
  allKeys(kind: KeyKind): string[] {
    const out: string[] = [];
    for (const uses of this.keyTable.values()) {
      const { use } = uses[0];
      if (use.kind === kind && use.name) {
        out.push(use.name);
      }
    }
    return out;
  }

  /** All indexed Magento DI preferences across the workspace. */
  allPreferences(): MagentoPreference[] {
    const out: MagentoPreference[] = [];
    for (const list of this.preferenceTable.values()) {
      for (const pref of list) {
        out.push(pref);
      }
    }
    return out;
  }

  /** All indexed Magento DI plugins across the workspace. */
  allPlugins(): MagentoPlugin[] {
    const out: MagentoPlugin[] = [];
    for (const list of this.pluginsByTarget.values()) {
      for (const plug of list) {
        out.push(plug);
      }
    }
    return out;
  }

  /** Clears derived cross-file caches without allocating fresh maps/objects when already empty. */
  private resetCaches(): void {
    this._revision++;
    if (this.memberCache.size > 0) {
      this.memberCache.clear();
    }
    this.hasCopiedMembers = false;
    if (this.lineages.size > 0) {
      this.lineages.clear();
    }
    this.roots = undefined;
    this.magento = undefined;
    if (this.generatedClasses.size > 0) {
      this.generatedClasses.clear();
    }
    this.children = undefined;
    this.methodsByName = undefined;
    this.searchIndex = undefined;
    if (this.byInitial.class || this.byInitial.function || this.byInitial.const) {
      this.byInitial = {};
    }
    if (this.byRoot.class || this.byRoot.function || this.byRoot.const) {
      this.byRoot = {};
    }
  }

  /** Adds a file, or replaces what the index held for it. Returns true when declarations changed, false on a body-only edit. */
  set(info: FileInfo): boolean {
    const previous = this.files.get(info.uri);
    if (previous && sameFileDeclarations(previous, info)) {
      // Only offsets and/or body statements changed: update offsets on the existing Sym objects so every
      // cross-file cache (memberCache, lineages, children, methodsByName, searchIndex, byInitial) stays valid.
      syncOffsets(previous.symbols, info.symbols);
      syncSpanOffsets(previous.keys, info.keys);
      syncSpanOffsets(previous.columns, info.columns);
      syncSpanOffsets(previous.extensions, info.extensions);
      syncSpanOffsets(previous.preferences, info.preferences);
      syncSpanOffsets(previous.plugins, info.plugins);
      const byStart = new Map<number, Sym>();
      const record = (syms: Sym[]): void => {
        for (const sym of syms) {
          if (!byStart.has(sym.nameStart)) {
            byStart.set(sym.nameStart, sym);
          }
          if (sym.members) {
            record(sym.members);
          }
        }
      };
      record(previous.symbols);
      info.symbols = previous.symbols;
      info.keys = previous.keys;
      info.columns = previous.columns;
      info.extensions = previous.extensions;
      info.preferences = previous.preferences;
      info.plugins = previous.plugins;
      info.byStart = byStart;
      this.files.set(info.uri, info);
      // Invalidate caches that store shallow copies of Sym objects whose offsets are not updated by syncOffsets.
      if (this.generatedClasses.size > 0) {
        this.generatedClasses.clear();
      }
      if (this.hasCopiedMembers) {
        this.memberCache.clear();
        this.hasCopiedMembers = false;
      }
      return false;
    }
    this.delete(info.uri);
    this.resetCaches();
    this.files.set(info.uri, info);
    for (const use of info.keys) {
      const key = `${use.kind}:${use.name}`;
      const uses = this.keyTable.get(key);
      if (uses) {
        uses.push({ uri: info.uri, use });
      } else {
        this.keyTable.set(key, [{ uri: info.uri, use }]);
      }
      if (use.kind === 'hook' && use.pattern) {
        const patterns = this.hookPatterns.get(use.name);
        if (patterns) {
          patterns.push({ uri: info.uri, use });
        } else {
          this.hookPatterns.set(use.name, [{ uri: info.uri, use }]);
        }
      }
    }
    for (const event of info.columns ?? []) {
      const events = this.columnTable.get(event.table);
      if (events) {
        events.push({ uri: info.uri, event });
      } else {
        this.columnTable.set(event.table, [{ uri: info.uri, event }]);
      }
    }
    for (const attribute of info.extensions ?? []) {
      const key = attribute.for.toLowerCase();
      const list = this.extensionTable.get(key);
      if (list) {
        list.push(attribute);
      } else {
        this.extensionTable.set(key, [attribute]);
      }
    }
    for (const pref of info.preferences ?? []) {
      const key = pref.for.toLowerCase();
      const list = this.preferenceTable.get(key);
      if (list) {
        list.push(pref);
      } else {
        this.preferenceTable.set(key, [pref]);
      }
    }
    for (const plugin of info.plugins ?? []) {
      const targetKey = plugin.target.toLowerCase();
      const byTarget = this.pluginsByTarget.get(targetKey);
      if (byTarget) {
        byTarget.push(plugin);
      } else {
        this.pluginsByTarget.set(targetKey, [plugin]);
      }
      const classKey = plugin.plugin.toLowerCase();
      const byClass = this.pluginsByClass.get(classKey);
      if (byClass) {
        byClass.push(plugin);
      } else {
        this.pluginsByClass.set(classKey, [plugin]);
      }
    }
    for (const rule of info.meta ?? []) {
      const list = this.metaTable.get(rule.callee);
      if (list) {
        list.push({ uri: info.uri, rule });
      } else {
        this.metaTable.set(rule.callee, [{ uri: info.uri, rule }]);
      }
    }
    for (const sym of info.symbols) {
      const table = this.tables[tableOf(sym.kind)];
      const key = keyOf(tableOf(sym.kind), sym.fqn);
      const declared = table.get(key);
      if (declared) {
        declared.push(sym);
      } else {
        table.set(key, [sym]);
      }
    }
    return true;
  }

  delete(uri: string): void {
    const info = this.files.get(uri);
    if (!info) {
      return;
    }
    this.files.delete(uri);
    this.resetCaches();
    for (const key of new Set(info.keys.map((use) => `${use.kind}:${use.name}`))) {
      const rest = this.keyTable.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.keyTable.set(key, rest);
      } else {
        this.keyTable.delete(key);
      }
    }
    for (const pattern of new Set(info.keys.filter((use) => use.kind === 'hook' && use.pattern).map((use) => use.name))) {
      const rest = this.hookPatterns.get(pattern)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.hookPatterns.set(pattern, rest);
      } else {
        this.hookPatterns.delete(pattern);
      }
    }
    for (const table of new Set((info.columns ?? []).map((event) => event.table))) {
      const rest = this.columnTable.get(table)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.columnTable.set(table, rest);
      } else {
        this.columnTable.delete(table);
      }
    }
    for (const key of new Set((info.extensions ?? []).map((attribute) => attribute.for.toLowerCase()))) {
      const rest = this.extensionTable.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.extensionTable.set(key, rest);
      } else {
        this.extensionTable.delete(key);
      }
    }
    for (const key of new Set((info.preferences ?? []).map((pref) => pref.for.toLowerCase()))) {
      const rest = this.preferenceTable.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.preferenceTable.set(key, rest);
      } else {
        this.preferenceTable.delete(key);
      }
    }
    for (const key of new Set((info.plugins ?? []).map((plugin) => plugin.target.toLowerCase()))) {
      const rest = this.pluginsByTarget.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.pluginsByTarget.set(key, rest);
      } else {
        this.pluginsByTarget.delete(key);
      }
    }
    for (const key of new Set((info.plugins ?? []).map((plugin) => plugin.plugin.toLowerCase()))) {
      const rest = this.pluginsByClass.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.pluginsByClass.set(key, rest);
      } else {
        this.pluginsByClass.delete(key);
      }
    }
    for (const key of new Set((info.meta ?? []).map((rule) => rule.callee))) {
      const rest = this.metaTable.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        this.metaTable.set(key, rest);
      } else {
        this.metaTable.delete(key);
      }
    }
    for (const sym of info.symbols) {
      const table = this.tables[tableOf(sym.kind)];
      const key = keyOf(tableOf(sym.kind), sym.fqn);
      // A file that declares a name twice has already had it removed by the first declaration.
      const rest = table.get(key)?.filter((other) => other.uri !== uri);
      if (rest?.length) {
        table.set(key, rest);
      } else {
        table.delete(key);
      }
    }
  }

  /** Every declaration of a name. More than one means the name is declared twice, as a polyfill does. */
  lookup(table: NameKind, fqn: string): Sym[] {
    return this.tables[table].get(keyOf(table, fqn)) ?? (table === 'class' ? this.generated(fqn) : []);
  }

  /** The class Magento generates under a name no file declares, in a project that has Magento. */
  private generated(fqn: string): Sym[] {
    if (!(this.magento ??= this.tables.class.has(keyOf('class', MAGENTO_GENERATOR)))) {
      return NONE;
    }
    const key = keyOf('class', fqn);
    let made = this.generatedClasses.get(key);
    if (!made) {
      const cls = generatedClass((name) => this.tables.class.get(keyOf('class', name))?.[0], fqn, (of) => this.extensionTable.get(of.toLowerCase()) ?? NONE_GIVEN);
      made = cls ? [cls] : NONE;
      this.generatedClasses.set(key, made);
    }
    return made;
  }

  /** Calls `each` with the first declaration of every name in a table, until it returns false. */
  each(table: NameKind, each: (sym: Sym) => boolean | void): void {
    for (const syms of this.tables[table].values()) {
      if (each(syms[0]) === false) {
        return;
      }
    }
  }

  /** Calls `each` with the first declaration of every name in `table` whose short name starts with lower-case char code `initial`. */
  eachInitial(table: NameKind, initial: number, each: (sym: Sym) => boolean | void): void {
    let buckets = this.byInitial[table];
    if (!buckets) {
      buckets = new Map();
      for (const syms of this.tables[table].values()) {
        const sym = syms[0];
        const code = sym.name.charCodeAt(0);
        const key = code >= 65 && code <= 90 ? code + 32 : code;
        const list = buckets.get(key);
        if (list) {
          list.push(sym);
        } else {
          buckets.set(key, [sym]);
        }
      }
      this.byInitial[table] = buckets;
    }
    for (const sym of buckets.get(initial) ?? NONE) {
      if (each(sym) === false) {
        return;
      }
    }
  }

  /** Calls `each` with the first declaration of every name in `table` under lower-case top-level namespace `root`. */
  eachRoot(table: NameKind, root: string, each: (sym: Sym) => boolean | void): void {
    let buckets = this.byRoot[table];
    if (!buckets) {
      buckets = new Map();
      for (const syms of this.tables[table].values()) {
        const sym = syms[0];
        const cut = sym.fqn.indexOf('\\');
        const key = cut > 0 ? sym.fqn.slice(0, cut).toLowerCase() : '';
        const list = buckets.get(key);
        if (list) {
          list.push(sym);
        } else {
          buckets.set(key, [sym]);
        }
      }
      this.byRoot[table] = buckets;
    }
    for (const sym of buckets.get(root) ?? NONE) {
      if (each(sym) === false) {
        return;
      }
    }
  }

  /**
   * Whether the index holds a class or function of the project's under the vendor and package that start `fqn`:
   * its first two names, as Composer's packages are named, or its first when it has only two. For ecosystems whose
   * packages live one level deeper (`Symfony\Component\*`, `Symfony\Bridge\*`, `Symfony\Bundle\*`,
   * `Symfony\Contracts\*`, `Google\Cloud\*`), the first three names are the package, so a stub under
   * `Symfony\Component\ExpressionLanguage` says nothing about `Symfony\Component\HttpFoundation`.
   * `builtin` says which files are PHP's own: a namespace only they declare, `Pdo` or `Dom`, also holds the classes
   * of extensions that have no stubs here.
   */
  declaresNamespace(fqn: string, builtin?: (uri: string) => boolean): boolean {
    if (!this.roots) {
      this.roots = new Set();
      for (const table of [this.tables.class, this.tables.function]) {
        for (const [key, syms] of table) {
          const cut = key.indexOf('\\');
          if (cut > 0 && !(builtin && syms.every((sym) => builtin(sym.uri)))) {
            const next = key.indexOf('\\', cut + 1);
            this.roots.add(key.slice(0, cut));
            if (next > 0) {
              const two = key.slice(0, next);
              if (THREE_PART_ROOTS.has(two)) {
                const third = key.indexOf('\\', next + 1);
                if (third > 0) {
                  this.roots.add(key.slice(0, third));
                }
              } else {
                this.roots.add(two);
              }
            }
          }
        }
      }
    }
    const cut = fqn.indexOf('\\');
    if (cut <= 0) {
      return false;
    }
    const next = fqn.indexOf('\\', cut + 1);
    if (next < 0) {
      return this.roots.has(fqn.slice(0, cut).toLowerCase());
    }
    const two = fqn.slice(0, next).toLowerCase();
    if (THREE_PART_ROOTS.has(two)) {
      const third = fqn.indexOf('\\', next + 1);
      return third > 0 && this.roots.has(fqn.slice(0, third).toLowerCase());
    }
    return this.roots.has(two);
  }

  /** The classes that extend, implement or use `fqn` directly. */
  subtypes(fqn: string): Sym[] {
    if (!this.children) {
      this.children = new Map();
      for (const [cls] of this.tables.class.values()) {
        for (const parent of [...(cls.extends ?? []), ...(cls.implements ?? []), ...(cls.traits ?? [])]) {
          const key = parent.toLowerCase();
          const list = this.children.get(key);
          if (list) {
            list.push(cls);
          } else {
            this.children.set(key, [cls]);
          }
        }
      }
    }
    return this.children.get(fqn.toLowerCase()) ?? [];
  }

  /** The methods named `name` that classes, interfaces and traits declare themselves. */
  methodsNamed(name: string): Sym[] {
    if (!this.methodsByName) {
      this.methodsByName = new Map();
      for (const [cls] of this.tables.class.values()) {
        for (const member of cls.members ?? []) {
          if (member.kind === 'method' && !member.magic) {
            const key = member.name.toLowerCase();
            const list = this.methodsByName.get(key);
            if (list) {
              list.push(member);
            } else {
              this.methodsByName.set(key, [member]);
            }
          }
        }
      }
    }
    return this.methodsByName.get(name.toLowerCase()) ?? [];
  }

  /** Every class below `fqn`, nearest first. */
  descendants(fqn: string): Sym[] {
    const out: Sym[] = [];
    const seen = new Set([fqn.toLowerCase()]);
    const queue = [fqn];
    for (let i = 0; i < queue.length; i++) {
      for (const child of this.subtypes(queue[i])) {
        if (!seen.has(child.fqn.toLowerCase())) {
          seen.add(child.fqn.toLowerCase());
          out.push(child);
          queue.push(child.fqn);
        }
      }
    }
    return out;
  }

  get symbolCount(): number {
    return this.tables.class.size + this.tables.function.size + this.tables.const.size;
  }

  /** Counts unique top-level symbols that have at least one declaration matching `include`. */
  countSymbols(include: (uri: string) => boolean): number {
    let count = 0;
    for (const table of [this.tables.class, this.tables.function, this.tables.const]) {
      for (const list of table.values()) {
        if (list.some((sym) => include(sym.uri))) {
          count++;
        }
      }
    }
    return count;
  }

  /** A class's own members, then those of its traits, parents and interfaces that it does not redeclare. */
  members(fqn: string): Sym[] {
    const cached = this.memberCache.get(fqn.toLowerCase());
    if (cached) {
      return cached;
    }
    const seen = new Set<string>();
    const out: Sym[] = [];
    const hierarchy = this.hierarchy(fqn);
    const excluded = new Set(hierarchy.flatMap((owner) => owner.excludes ?? []));
    for (const owner of hierarchy) {
      for (const member of owner.members ?? []) {
        if (!seen.has(memberKey(member)) && !(member.kind === 'method' && excluded.has(member.fqn.toLowerCase()))) {
          seen.add(memberKey(member));
          out.push(member.aliasOf ? this.aliased(owner, member) : member);
        }
      }
    }
    for (const column of [...this.columnsOf(hierarchy), ...this.loadedBy(hierarchy)]) {
      if (!seen.has(memberKey(column))) {
        seen.add(memberKey(column));
        this.hasCopiedMembers = true;
        out.push(column);
      }
    }
    // A `@mixin` class's public members answer through `__call` and `__get`, after the class's own. A mixin that
    // leads back to a class already being worked out adds nothing more.
    // A facade's static calls go through `__callStatic` to the public methods of the class its accessor names.
    const accessor = hierarchy.find((owner) => owner.facade);
    const facade = accessor?.facade?.startsWith("'") ? this.bound(accessor.facade.slice(1)) : accessor?.facade;
    const mixins = [...facade ? [facade] : [], ...hierarchy.flatMap((owner) => owner.mixins ?? [])];
    if (mixins.length > 0) {
      const key = fqn.toLowerCase();
      this.mixing.add(key);
      try {
        for (const mixin of mixins.filter((name) => !this.mixing.has(name.toLowerCase()))) {
          for (const member of this.members(mixin)) {
            if (!seen.has(memberKey(member)) && !member.modifiers.some((modifier) => modifier === 'private' || modifier === 'protected')
              && (mixin !== facade || member.kind === 'method')) {
              seen.add(memberKey(member));
              if (mixin !== facade || member.modifiers.includes('static')) {
                out.push(member);
              } else {
                this.hasCopiedMembers = true;
                out.push({ ...member, modifiers: [...member.modifiers, 'static'] });
              }
            }
          }
        }
      } finally {
        this.mixing.delete(key);
      }
    }
    // A list worked out inside another class's mixins left that class out, so it is kept only at the top.
    if (this.mixing.size === 0) {
      this.memberCache.set(fqn.toLowerCase(), out);
    }
    return out;
  }

  /**
   * An Eloquent model's columns, which it has as properties through `__get`: what the migrations of its table add
   * and do not drop, taking files in order of name as Laravel runs them. A cast decides the type where there is one.
   */
  private columnsOf(hierarchy: readonly Sym[]): Sym[] {
    const root = hierarchy[0];
    const plain = (name: string): string => name.replace(/^\\/, '').toLowerCase();
    if (!root || root.kind !== 'class' || plain(root.fqn) === MODEL
      || !hierarchy.some((owner) => owner.extends?.some((parent) => plain(parent) === MODEL))) {
      return [];
    }
    const table = hierarchy.find((owner) => owner.table)?.table ?? modelTable(root.name);
    const events = [...this.columnTable.get(table) ?? []].sort((a, b) => (a.uri < b.uri ? -1 : a.uri > b.uri ? 1 : 0));
    const columns = new Map<string, { uri: string; event: ColumnEvent }>();
    for (const at of events) {
      if (at.event.drop) {
        columns.delete(at.event.name);
      } else {
        columns.set(at.event.name, at);
      }
    }
    const casts: Record<string, string> = Object.assign(Object.create(null), ...hierarchy.map((owner) => owner.casts ?? {}).reverse());
    return [...columns.values()].map(({ uri, event }) => {
      const cast = casts[event.name];
      // A class cast is the attribute's type only when it is an enum; another class casts through its own rules.
      const type = cast === undefined ? event.type
        : cast.startsWith('\\') ? (this.lookup('class', cast.slice(1))[0]?.kind === 'enum' ? cast : undefined)
          : castType(cast);
      return {
        kind: 'property', name: event.name, fqn: `${root.fqn}::${event.name}`, uri, container: root.fqn,
        start: event.start, end: event.end, nameStart: event.start, nameEnd: event.end,
        modifiers: ['public'], magic: true, type: type && event.nullable ? `${type}|null` : type,
      } satisfies Sym;
    });
  }

  /**
   * What a CodeIgniter class and those above it load with `$this->load`, as properties typed by the class loaded:
   * a model's own class, and for a library CodeIgniter's `CI_` class, a project's `MY_` extension of it winning, or
   * else the project's own. A class the index does not hold gives the property no type.
   */
  private loadedBy(hierarchy: readonly Sym[]): Sym[] {
    const root = hierarchy[0];
    const out = new Map<string, Sym>();
    for (const owner of hierarchy) {
      for (const load of owner.loads ?? []) {
        if (out.has(load.property)) {
          continue;
        }
        const names = load.kind === 'model' ? [load.cls] : [`MY_${load.cls}`, `CI_${load.cls}`, load.cls];
        const cls = names.find((name) => this.lookup('class', name).length > 0);
        out.set(load.property, {
          kind: 'property', name: load.property, fqn: `${root.fqn}::${load.property}`, uri: owner.uri, container: root.fqn,
          start: load.start, end: load.end, nameStart: load.start, nameEnd: load.end, modifiers: ['public'], magic: true,
          type: cls ? `\\${this.lookup('class', cls)[0].fqn}` : undefined,
        });
      }
    }
    return [...out.values()];
  }

  /** A method declared by `as`, with the signature of the trait method it stands for. */
  private aliased(owner: Sym, alias: Sym): Sym {
    const wanted = alias.aliasOf!.method.toLowerCase();
    const traits = alias.aliasOf!.trait ? [alias.aliasOf!.trait] : owner.traits ?? [];
    const source = traits.flatMap((trait) => this.lookup('class', trait)[0]?.members ?? [])
      .find((member) => member.kind === 'method' && !member.aliasOf && member.name.toLowerCase() === wanted);
    if (!source) {
      return alias;
    }
    // `as protected` replaces the visibility; `as final` adds to it.
    const visibility = /^(public|protected|private)$/;
    const replaces = alias.modifiers.some((modifier) => visibility.test(modifier));
    const modifiers = [...alias.modifiers, ...source.modifiers.filter((modifier) => !alias.modifiers.includes(modifier) && !(replaces && visibility.test(modifier)))];
    this.hasCopiedMembers = true;
    return { ...alias, params: source.params, type: source.type, summary: source.summary, deprecated: source.deprecated, modifiers };
  }

  member(fqn: string, kinds: Sym['kind'][], name: string): Sym | undefined {
    const members = this.members(fqn);
    // By lower-case name, built when a class is first asked: a generated class can have thousands of members.
    let named = this.memberNames.get(members);
    if (!named) {
      named = new Map();
      for (const sym of members) {
        const key = sym.name.toLowerCase();
        const list = named.get(key);
        if (list) {
          list.push(sym);
        } else {
          named.set(key, [sym]);
        }
      }
      this.memberNames.set(members, named);
    }
    const lower = name.toLowerCase();
    return named.get(lower)?.find((sym) => kinds.includes(sym.kind) && (sym.kind === 'method' ? sym.name.toLowerCase() === lower : sym.name === name));
  }

  /** Whether every class, interface and trait the class inherits from is in the index, so its members are all known. */
  complete(fqn: string): boolean {
    return this.lineage(fqn)?.complete ?? false;
  }

  /** Whether the class inherits from an interface or from anything with an abstract method. */
  demands(fqn: string): boolean {
    return this.lineage(fqn)?.demands ?? false;
  }

  /** The class and everything it inherits from, nearest first. A cycle in broken code is visited once. The list is shared: do not change it. */
  hierarchy(fqn: string): readonly Sym[] {
    const root = this.lookup('class', fqn)[0];
    const lineage = this.lineage(fqn);
    if (!root || !lineage) {
      return [];
    }
    if (!lineage.list) {
      // Depth first, as inheritance is looked up: traits, then parents, then interfaces.
      const list: Sym[] = [];
      const seen = new Set<Sym>();
      // Every declaration of the name, the first one first: see `lineage`.
      const pending = [...this.lookup('class', fqn)].reverse();
      while (pending.length > 0) {
        const cls = pending.pop()!;
        if (!seen.has(cls)) {
          seen.add(cls);
          list.push(cls);
          const parents = this.lineages.get(cls)?.parents ?? [];
          for (let n = parents.length - 1; n >= 0; n--) {
            pending.push(parents[n]);
          }
        }
      }
      lineage.list = list;
    }
    return lineage.list;
  }

  /**
   * What a class inherits, worked out parents first and kept until any file
   * changes. Nothing here recurses, and the full list is made only when it is
   * asked for: a chain of classes can be as long as a generator cares to make it.
   */
  private lineage(fqn: string): Lineage | undefined {
    const [root] = this.lookup('class', fqn);
    const pending = [...this.lookup('class', fqn)].reverse();
    const started = new Set<Sym>();
    while (pending.length > 0) {
      const cls = pending[pending.length - 1];
      if (this.lineages.has(cls)) {
        pending.pop();
        continue;
      }
      const names = [...(cls.traits ?? []), ...(cls.extends ?? []), ...(cls.implements ?? [])];
      // A name declared more than once, as when a tool in vendor ships its own cut-down copy of a class, is every
      // one of its declarations: which of them PHP loads is the autoloader's to say, and the first the index met
      // may be an empty one.
      const declared = names.map((name) => this.lookup('class', name));
      const parents = declared.flat();
      // Parents first. One that is already under way is this class's own descendant, in code that cannot run.
      const waiting = started.has(cls) ? [] : parents.filter((parent) => !this.lineages.has(parent) && !started.has(parent));
      started.add(cls);
      if (waiting.length > 0) {
        for (const parent of waiting) {
          pending.push(parent);
        }
        continue;
      }
      // Known in full only where each name is declared once: with two, the members are a union and none is surely missing.
      let complete = declared.every((found) => found.length === 1) && this.lookup('class', cls.fqn).length === 1;
      let demands = cls.kind === 'interface' || (cls.members ?? []).some((member) => member.modifiers.includes('abstract'));
      for (const parent of parents) {
        const above = this.lineages.get(parent);
        complete &&= above?.complete ?? true;
        demands ||= above?.demands ?? false;
      }
      this.lineages.set(cls, { parents, complete, demands });
      pending.pop();
    }
    return root && this.lineages.get(root);
  }

  /**
   * Declarations for workspace symbol search, members included. The query's
   * letters need only appear in order, as the editor ranks what it is given:
   * `GrSe` finds `GreeterService`. A query holding `\` or `::` is matched
   * against the full name, so `User::sa` finds `App\User::save`. The name
   * itself comes first, then names that start with the query, then those that
   * hold it, then the rest.
   */
  search(query: string, limit: number, skip?: (uri: string) => boolean): Sym[] {
    if (!this.searchIndex) {
      const built: { uri: string; items: { sym: Sym; name: string; fqn: string }[] }[] = [];
      for (const [uri, info] of this.files) {
        const items: { sym: Sym; name: string; fqn: string }[] = [];
        const collect = (syms: Sym[]): void => {
          for (const sym of syms) {
            items.push({ sym, name: sym.name.toLowerCase(), fqn: sym.fqn.toLowerCase() });
            if (sym.members) {
              collect(sym.members);
            }
          }
        };
        collect(info.symbols);
        built.push({ uri, items });
      }
      this.searchIndex = built;
    }
    const needle = query.toLowerCase().replace(/\s+/g, '');
    const len = needle.length;
    if (len === 0) {
      const out: Sym[] = [];
      for (const file of this.searchIndex) {
        if (skip?.(file.uri)) {
          continue;
        }
        for (const item of file.items) {
          out.push(item.sym);
          if (out.length >= limit) {
            return out;
          }
        }
      }
      return out;
    }
    const full = /[\\:]/.test(needle);
    const first = needle[0];
    // 5 tiers: exact, prefix, CamelCase/word-boundary acronym, substring, subsequence.
    // Within each tier, project symbols rank ahead of vendor/ symbols.
    const projTiers: Sym[][] = [[], [], [], [], []];
    const vendorTiers: Sym[][] = [[], [], [], [], []];
    const isVendor = (uri: string): boolean => /\/vendor\//i.test(uri);
    const matchesAcronym = (raw: string): boolean => {
      if (len < 2) {
        return false;
      }
      let at = 0;
      for (let i = 0; i < raw.length && at < len; i++) {
        const ch = raw.charCodeAt(i);
        const prev = i > 0 ? raw.charCodeAt(i - 1) : 0;
        const boundary = i === 0 || prev === 95 /* _ */ || prev === 92 /* \ */ || prev === 58 /* : */
          || (ch >= 65 && ch <= 90 && !(prev >= 65 && prev <= 90));
        if (boundary && (ch | 32) === needle.charCodeAt(at)) {
          at++;
        }
      }
      return at === len;
    };
    const inOrder = (text: string, from: number): boolean => {
      let at = 1;
      for (let n = from; n < text.length && at < len; n++) {
        at += text.charCodeAt(n) === needle.charCodeAt(at) ? 1 : 0;
      }
      return at === len;
    };
    for (const file of this.searchIndex) {
      if (skip?.(file.uri)) {
        continue;
      }
      const tiers = isVendor(file.uri) ? vendorTiers : projTiers;
      for (const item of file.items) {
        const text = full ? item.fqn : item.name;
        if (text.length < len) {
          continue;
        }
        const start = text.indexOf(first);
        if (start < 0 || text.length - start < len) {
          continue;
        }
        if (start === 0 && text.length === len && text === needle) {
          tiers[0].push(item.sym);
          if (projTiers[0].length >= limit) {
            return projTiers[0].slice(0, limit);
          }
        } else if (start === 0 && text.startsWith(needle)) {
          if (tiers[1].length < limit) {
            tiers[1].push(item.sym);
          }
        } else if (text.includes(needle, start)) {
          if (tiers[2].length < limit) {
            tiers[2].push(item.sym);
          }
        } else if (!full && matchesAcronym(item.sym.name)) {
          if (tiers[3].length < limit) {
            tiers[3].push(item.sym);
          }
        } else if (tiers[4].length < limit && inOrder(text, start + 1)) {
          tiers[4].push(item.sym);
        }
      }
    }
    const out: Sym[] = [];
    for (let t = 0; t < 5 && out.length < limit; t++) {
      for (const sym of projTiers[t]) {
        out.push(sym);
        if (out.length >= limit) {
          return out;
        }
      }
      for (const sym of vendorTiers[t]) {
        out.push(sym);
        if (out.length >= limit) {
          return out;
        }
      }
    }
    return out;
  }
}

const sameStrings = (a: readonly string[] | undefined, b: readonly string[] | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && a.length === b.length && a.every((item, i) => item === b[i]));

const sameJson = (a: unknown, b: unknown): boolean =>
  a === b || (a !== undefined && b !== undefined && JSON.stringify(a) === JSON.stringify(b));

const noOffsets = (key: string, value: unknown): unknown =>
  (key === 'start' || key === 'end' || key === 'nameStart' || key === 'nameEnd' ? undefined : value);

const sameStructure = (a: unknown, b: unknown): boolean =>
  a === b || (a !== undefined && b !== undefined && JSON.stringify(a, noOffsets) === JSON.stringify(b, noOffsets));

function sameSym(a: Sym, b: Sym): boolean {
  if (a.kind !== b.kind || a.name !== b.name || a.fqn !== b.fqn || a.uri !== b.uri
    || a.summary !== b.summary || a.deprecated !== b.deprecated || a.type !== b.type
    || a.returns !== b.returns || a.returnsRef !== b.returnsRef || a.value !== b.value
    || a.container !== b.container || a.magic !== b.magic || a.table !== b.table
    || a.facade !== b.facade || a.generated !== b.generated
    || !sameStrings(a.modifiers, b.modifiers) || !sameStrings(a.extends, b.extends)
    || !sameStrings(a.implements, b.implements) || !sameStrings(a.traits, b.traits)
    || !sameStrings(a.mixins, b.mixins) || !sameStrings(a.templates, b.templates)
    || !sameStrings(a.excludes, b.excludes)
    || !sameJson(a.notes, b.notes) || !sameJson(a.params, b.params)
    || !sameJson(a.supplies, b.supplies) || !sameJson(a.casts, b.casts)
    || !sameStructure(a.loads, b.loads) || !sameJson(a.aliasOf, b.aliasOf)) {
    return false;
  }
  const am = a.members;
  const bm = b.members;
  if (am === bm) {
    return true;
  }
  return am !== undefined && bm !== undefined && am.length === bm.length && am.every((member, i) => sameSym(member, bm[i]));
}

function sameFileDeclarations(a: FileInfo, b: FileInfo): boolean {
  return a.symbols.length === b.symbols.length
    && a.symbols.every((sym, i) => sameSym(sym, b.symbols[i]))
    && (a.keys.length === 0 && b.keys.length === 0 || sameStructure(a.keys, b.keys))
    && ((a.columns?.length ?? 0) === 0 && (b.columns?.length ?? 0) === 0 || sameStructure(a.columns, b.columns))
    && ((a.extensions?.length ?? 0) === 0 && (b.extensions?.length ?? 0) === 0 || sameStructure(a.extensions, b.extensions))
    && ((a.preferences?.length ?? 0) === 0 && (b.preferences?.length ?? 0) === 0 || sameStructure(a.preferences, b.preferences))
    && ((a.plugins?.length ?? 0) === 0 && (b.plugins?.length ?? 0) === 0 || sameStructure(a.plugins, b.plugins))
    && ((a.meta?.length ?? 0) === 0 && (b.meta?.length ?? 0) === 0 || sameStructure(a.meta, b.meta));
}

function syncSpanOffsets(into: { start: number; end: number }[] | undefined, from: { start: number; end: number }[] | undefined): void {
  if (!into || !from) {
    return;
  }
  for (let i = 0; i < into.length; i++) {
    into[i].start = from[i].start;
    into[i].end = from[i].end;
  }
}

function syncOffsets(into: Sym[], from: Sym[]): void {
  for (let i = 0; i < into.length; i++) {
    into[i].start = from[i].start;
    into[i].end = from[i].end;
    into[i].nameStart = from[i].nameStart;
    into[i].nameEnd = from[i].nameEnd;
    if (into[i].loads && from[i].loads) {
      syncSpanOffsets(into[i].loads as unknown as { start: number; end: number }[], from[i].loads as unknown as { start: number; end: number }[]);
    }
    if (into[i].members && from[i].members) {
      syncOffsets(into[i].members!, from[i].members!);
    }
  }
}
