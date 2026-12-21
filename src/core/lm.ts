/**
 * Pure formatting and query helpers for OpenPHP's Language Model tools.
 * No `vscode` import: takes an Index, Service, Doc or Profile and returns
 * compact, token-budgeted structured data and text for AI coding agents.
 */
import { pathAt } from './ast';
import type { Index } from './index';
import type { KeyKind, KeyUse } from './keys';
import { formatBytes, formatCost, type Profile, type ProfiledFunction } from './profile';
import { classParts, shown, type Doc, type Service, type Span } from './service';
import type { Sym } from './symbols';

const DEFAULT_MAX_CHARS = 16_000;

/** Truncates tool output cleanly to keep agent context bounded. */
export function truncateOutput(text: string, maxChars = DEFAULT_MAX_CHARS): string {
  if (text.length <= maxChars) {
    return text;
  }
  const budget = maxChars - 80;
  if (budget <= 0) {
    return text.slice(0, Math.max(0, maxChars));
  }
  const cut = text.lastIndexOf('\n', budget);
  const head = text.slice(0, cut > 0 ? cut : budget);
  return `${head}\n... (truncated, ${text.length - head.length} more characters; narrow your query or lower limit)`;
}

const isVendorUri = (uri: string): boolean => /(?:^|\/)vendor\//i.test(uri);

/** Formats a symbol's compact 1-line signature for agent consumption. */
export function formatSymbolSignature(sym: Sym): string {
  const mods = sym.modifiers.length > 0 ? `${sym.modifiers.join(' ')} ` : '';
  const dep = sym.deprecated ? ' [deprecated]' : '';
  if (sym.kind === 'function' || sym.kind === 'method') {
    const params = (sym.params ?? []).map((p) => {
      const rawType = p.declared ?? p.type;
      const t = rawType ? `${shown(rawType)} ` : '';
      const prefix = `${p.byRef ? '&' : ''}${p.variadic ? '...' : ''}`;
      const def = p.default !== undefined ? ` = ${p.default}` : '';
      return `${t}${prefix}${p.name}${def}`;
    }).join(', ');
    const ret = sym.type ? `: ${shown(sym.type)}` : '';
    const name = sym.container ? `${sym.container}::${sym.name}` : sym.fqn;
    return `${mods}function ${name}(${params})${ret}${dep}`;
  }
  if (sym.kind === 'property') {
    const t = sym.type ? `${shown(sym.type)} ` : '';
    const name = sym.container ? `${sym.container}::$${sym.name}` : `$${sym.name}`;
    return `${mods}${t}${name}${dep}`;
  }
  if (sym.kind === 'const' || sym.kind === 'classConst' || sym.kind === 'case') {
    const t = sym.type ? `${shown(sym.type)} ` : '';
    const val = sym.value !== undefined ? ` = ${sym.value}` : '';
    const name = sym.container ? `${sym.container}::${sym.name}` : sym.fqn;
    const kw = sym.kind === 'case' ? 'case' : 'const';
    return `${mods}${kw} ${t}${name}${val}${dep}`;
  }
  const ext = sym.extends?.length ? ` extends ${sym.extends.join(', ')}` : '';
  const impl = sym.implements?.length ? ` implements ${sym.implements.join(', ')}` : '';
  return `${mods}${sym.kind} ${sym.fqn}${ext}${impl}${dep}`;
}

export interface FindSymbolsOptions {
  kind?: string;
  includeVendor?: boolean;
  includeStubs?: boolean;
  isStub?: (uri: string) => boolean;
  limit?: number;
}

/**
 * Finds symbols by short name, FQN, or `Class::member` / `Class->member`,
 * ranked project-first ahead of `vendor/` and stubs.
 */
export function findSymbols(index: Index, query: string, options: FindSymbolsOptions = {}): Sym[] {
  const trimmed = query.trim().replace(/^\\/, '');
  if (!trimmed) {
    return [];
  }
  const limit = Math.max(1, Math.min(options.limit ?? 25, 100));
  const includeVendor = options.includeVendor ?? false;
  const includeStubs = options.includeStubs ?? false;
  const isStub = options.isStub ?? (() => false);
  const kindFilter = options.kind?.toLowerCase();

  const allowed = (sym: Sym): boolean => {
    if (kindFilter && sym.kind.toLowerCase() !== kindFilter) {
      return false;
    }
    if (!includeStubs && isStub(sym.uri)) {
      return false;
    }
    if (!includeVendor && isVendorUri(sym.uri)) {
      return false;
    }
    return true;
  };

  const skip = (uri: string): boolean => (!includeStubs && isStub(uri)) || (!includeVendor && isVendorUri(uri));

  // Support `Class::member` or `Class->member` queries directly.
  const memberMatch = /^(.+?)(?:::|->)(\$?[A-Za-z_\x80-\xff][\w\x80-\xff]*)(?:\(\))?$/.exec(trimmed);
  if (memberMatch) {
    const classQuery = memberMatch[1].replace(/^\\/, '');
    const memberName = memberMatch[2].replace(/^\$/, '');
    const memberLower = memberName.toLowerCase();
    let classes = index.lookup('class', classQuery);
    if (classes.length === 0 && !classQuery.includes('\\') && classQuery.length > 0) {
      const classLower = classQuery.toLowerCase();
      const matched: Sym[] = [];
      index.eachInitial('class', classLower.charCodeAt(0), (s) => {
        if (s.name.toLowerCase() === classLower && !skip(s.uri)) {
          matched.push(s);
        }
      });
      classes = matched;
    }
    const hits: Sym[] = [];
    const seen = new Set<string>();
    for (const cls of classes) {
      for (const m of index.members(cls.fqn)) {
        if (m.name.toLowerCase() === memberLower && allowed(m)) {
          const key = `${m.uri}:${m.start}:${m.kind}:${m.name}`;
          if (!seen.has(key)) {
            seen.add(key);
            hits.push(m);
          }
        }
      }
    }
    if (hits.length > 0) {
      return hits.slice(0, limit);
    }
  }

  // Exact FQN lookup across class/function/const tables first.
  const exact: Sym[] = [];
  for (const table of ['class', 'function', 'const'] as const) {
    for (const sym of index.lookup(table, trimmed)) {
      if (allowed(sym)) {
        exact.push(sym);
      }
    }
  }
  if (exact.length > 0) {
    return exact.slice(0, limit);
  }

  // Fallback to Index.search (passing `skip` so stubs/vendor do not crowd out project symbols).
  const raw = index.search(trimmed, Math.min(limit * 4, 200), skip);
  const filtered = raw.filter(allowed);
  filtered.sort((a, b) => {
    const rank = (s: Sym): number => (isStub(s.uri) ? 2 : isVendorUri(s.uri) ? 1 : 0);
    return rank(a) - rank(b);
  });
  return filtered.slice(0, limit);
}

/** Formats a compact structural skeleton (no method bodies) for a parsed PHP file. */
export function formatOutline(doc: Doc, lineOf: (offset: number) => number, fileLabel?: string): string {
  const lines: string[] = [];
  if (fileLabel) {
    lines.push(`File: ${fileLabel}`);
  }
  const namespaces = new Set<string>();
  const imports: string[] = [];
  for (const ctx of doc.info.contexts) {
    if (ctx.namespace) {
      namespaces.add(ctx.namespace);
    }
    for (const [alias, fqn] of ctx.uses.class) {
      const short = fqn.slice(fqn.lastIndexOf('\\') + 1);
      imports.push(short.toLowerCase() === alias ? fqn : `${fqn} as ${alias}`);
    }
    for (const [alias, fqn] of ctx.uses.function) {
      const short = fqn.slice(fqn.lastIndexOf('\\') + 1);
      imports.push(short.toLowerCase() === alias ? `function ${fqn}` : `function ${fqn} as ${alias}`);
    }
    for (const [alias, fqn] of ctx.uses.const) {
      const short = fqn.slice(fqn.lastIndexOf('\\') + 1);
      imports.push(short === alias ? `const ${fqn}` : `const ${fqn} as ${alias}`);
    }
  }
  if (namespaces.size > 0) {
    lines.push(`Namespace: ${[...namespaces].join(', ')}`);
  }
  if (imports.length > 0) {
    const uniqueImports = [...new Set(imports)].sort();
    lines.push(`Imports (${uniqueImports.length}): ${uniqueImports.slice(0, 30).join(', ')}${uniqueImports.length > 30 ? ', ...' : ''}`);
  }

  const topLevel = doc.info.symbols.filter((sym) => !sym.container && !sym.generated);
  if (topLevel.length === 0) {
    lines.push('(no declarations)');
    return lines.join('\n');
  }

  const firstDocLine = (summary: string | undefined): string => {
    if (!summary) {
      return '';
    }
    const line = summary.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length > 0);
    return line ? ` // ${line.slice(0, 100)}` : '';
  };

  for (const sym of topLevel) {
    const startLine = lineOf(sym.start) + 1;
    const endLine = lineOf(sym.end) + 1;
    lines.push(`L${startLine}-L${endLine}: ${formatSymbolSignature(sym)}${firstDocLine(sym.summary)}`);
    if (sym.traits?.length) {
      lines.push(`  use ${sym.traits.join(', ')};`);
    }
    for (const member of sym.members ?? []) {
      if (member.generated || member.name === '') {
        continue;
      }
      const mStart = lineOf(member.start) + 1;
      const mEnd = lineOf(member.end) + 1;
      const range = mStart === mEnd ? `L${mStart}` : `L${mStart}-L${mEnd}`;
      lines.push(`  ${range}: ${formatSymbolSignature(member)}${firstDocLine(member.summary)}`);
    }
  }
  return truncateOutput(lines.join('\n'));
}

export interface TypeHierarchyResult {
  target: Sym;
  parents: Sym[];
  interfaces: Sym[];
  traits: Sym[];
  subtypes: Sym[];
  totalSubtypes: number;
}

/** Computes ancestors, interfaces, traits, and subclasses/implementors for a class/interface/trait/enum FQN. */
export function typeHierarchyOf(
  index: Index,
  fqn: string,
  options: { includeVendor?: boolean; limit?: number } = {},
): TypeHierarchyResult | undefined {
  const clean = fqn.trim().replace(/^\\/, '');
  const target = index.lookup('class', clean)[0];
  if (!target) {
    return undefined;
  }
  const includeVendor = options.includeVendor ?? false;
  const limit = Math.max(1, Math.min(options.limit ?? 50, 200));
  const chain = index.hierarchy(target.fqn).slice(1);
  const parents: Sym[] = [];
  const interfaces: Sym[] = [];
  const traits: Sym[] = [];
  for (const anc of chain) {
    if (anc.kind === 'interface') {
      interfaces.push(anc);
    } else if (anc.kind === 'trait') {
      traits.push(anc);
    } else {
      parents.push(anc);
    }
  }
  const allSubtypes = index.descendants(target.fqn).filter((s) => includeVendor || !isVendorUri(s.uri));
  allSubtypes.sort((a, b) => Number(isVendorUri(a.uri)) - Number(isVendorUri(b.uri)) || a.fqn.localeCompare(b.fqn));
  return {
    target,
    parents,
    interfaces,
    traits,
    subtypes: allSubtypes.slice(0, limit),
    totalSubtypes: allSubtypes.length,
  };
}

export interface InspectTypeResult {
  resolvedType?: string;
  hoverCode?: string;
  docSummary?: string;
  symbol?: Sym;
  classSym?: Sym;
  members: Sym[];
  totalMembers: number;
}

/** Resolves type information at a document offset or for a class FQN, including available members. */
export function inspectType(
  service: Service,
  target: { doc?: Doc; offset?: number; fqn?: string },
  options: { includeInherited?: boolean; limit?: number } = {},
): InspectTypeResult | undefined {
  const limit = Math.max(1, Math.min(options.limit ?? 60, 200));
  const includeInherited = options.includeInherited ?? true;
  let resolvedType: string | undefined;
  let hoverCode: string | undefined;
  let docSummary: string | undefined;
  let symbol: Sym | undefined;
  let classFqn: string | undefined;

  if (target.doc && target.offset !== undefined) {
    const hover = service.hover(target.doc, target.offset);
    if (hover) {
      hoverCode = hover.code;
      docSummary = hover.docs?.summary;
      symbol = hover.sym;
    }
    const resolved = service.resolveAt(target.doc, target.offset);
    if (!symbol && resolved?.syms[0]) {
      symbol = resolved.syms[0];
    }
    const path = pathAt(target.doc.program, target.offset);
    const leaf = path.at(-1);
    const parent = path.length >= 2 ? path[path.length - 2] : undefined;
    const grand = path.length >= 3 ? path[path.length - 3] : undefined;
    // Evaluate typeOf on the enclosing Call/Member/Static/New expression rather than a bare Ident/Name leaf.
    const exprNode = leaf && (leaf.kind === 'Ident' || leaf.kind === 'Name')
      ? (grand?.kind === 'Call' && grand.callee === parent ? grand
        : parent?.kind === 'Call' && parent.callee === leaf ? parent
          : parent?.kind === 'New' && parent.class === leaf ? parent
            : parent?.kind === 'Member' || parent?.kind === 'Static' ? parent : leaf)
      : leaf;
    const inferred = resolved?.type ?? (exprNode ? service.typeOf(target.doc, exprNode) : undefined);
    if (inferred) {
      resolvedType = inferred;
    }
    if (symbol && !symbol.container && (symbol.kind === 'class' || symbol.kind === 'interface' || symbol.kind === 'trait' || symbol.kind === 'enum')) {
      classFqn = symbol.fqn;
      resolvedType = `\\${symbol.fqn}`;
    } else if (!resolvedType && symbol?.type) {
      resolvedType = symbol.type;
    }
    // Extract class name from resolved type via classParts (handles unions, intersections, DNF, generics, skips arrays).
    if (!classFqn && resolvedType) {
      classFqn = classParts(resolvedType)[0];
    }
  } else if (target.fqn) {
    classFqn = target.fqn.trim().replace(/^\\/, '');
    resolvedType = `\\${classFqn}`;
  }

  const classSym = classFqn ? service.index.lookup('class', classFqn)[0] : undefined;
  if (!hoverCode && !symbol && !classSym) {
    return undefined;
  }

  let members: Sym[] = [];
  if (classSym) {
    const all = includeInherited ? service.index.members(classSym.fqn) : (classSym.members ?? []);
    members = all.filter((m) => m.name !== '');
  }

  return {
    resolvedType,
    hoverCode,
    docSummary,
    symbol,
    classSym,
    members: members.slice(0, limit),
    totalMembers: members.length,
  };
}

export interface FrameworkEntry {
  kind: string;
  name: string;
  detail: string;
  uri: string;
  span?: Span;
}

/** Queries indexed framework string keys (WordPress hooks, Symfony routes, Laravel bindings/gates/events) and Magento DI. */
export function frameworkMap(
  index: Index,
  options: { kind?: KeyKind | 'magento-preference' | 'magento-plugin' | 'all'; query?: string; limit?: number } = {},
): FrameworkEntry[] {
  const kind = options.kind ?? 'all';
  const query = options.query?.trim().toLowerCase() ?? '';
  const limit = Math.max(1, Math.min(options.limit ?? 50, 200));
  const out: FrameworkEntry[] = [];

  const keyKinds: KeyKind[] = kind === 'all'
    ? ['hook', 'route', 'binding', 'gate', 'event']
    : (['hook', 'route', 'binding', 'gate', 'event'] as const).includes(kind as KeyKind)
      ? [kind as KeyKind]
      : [];

  for (const k of keyKinds) {
    const names = index.allKeys(k);
    for (const name of names) {
      if (query && !name.toLowerCase().includes(query)) {
        continue;
      }
      for (const entry of index.keys(k, name)) {
        const use: KeyUse = entry.use;
        const role = use.declares ? 'declares' : 'uses';
        const extra = [use.path ? `path=${use.path}` : '', use.target ? `target=${use.target}` : ''].filter(Boolean).join(' ');
        out.push({
          kind: k,
          name,
          detail: `${role}${extra ? ` (${extra})` : ''}`,
          uri: entry.uri,
          span: { start: use.start, end: use.end },
        });
        if (out.length >= limit) {
          return out;
        }
      }
    }
  }

  if (kind === 'magento-preference' || kind === 'all') {
    for (const pref of index.allPreferences()) {
      if (query && !pref.for.toLowerCase().includes(query) && !pref.type.toLowerCase().includes(query)) {
        continue;
      }
      out.push({
        kind: 'magento-preference',
        name: pref.for,
        detail: `-> ${pref.type}`,
        uri: pref.uri,
        span: { start: pref.start, end: pref.end },
      });
      if (out.length >= limit) {
        return out;
      }
    }
  }

  if (kind === 'magento-plugin' || kind === 'all') {
    for (const plug of index.allPlugins()) {
      if (query && !plug.target.toLowerCase().includes(query) && !plug.plugin.toLowerCase().includes(query) && !plug.name.toLowerCase().includes(query)) {
        continue;
      }
      out.push({
        kind: 'magento-plugin',
        name: plug.target,
        detail: `plugin ${plug.name} (${plug.plugin})`,
        uri: plug.uri,
        span: { start: plug.start, end: plug.end },
      });
      if (out.length >= limit) {
        return out;
      }
    }
  }

  return out;
}

/** Summarizes an Xdebug Cachegrind profile into a compact Markdown table for performance diagnosis. */
export function formatProfileSummary(
  profile: Profile,
  options: { sortBy?: 'inclusive' | 'self'; limit?: number; filter?: string } = {},
): string {
  const sortBy = options.sortBy ?? 'inclusive';
  const limit = Math.max(1, Math.min(options.limit ?? 20, 100));
  const filter = options.filter?.trim().toLowerCase() ?? '';
  const total = profile.functions.reduce((most, fn) => Math.max(most, fn.inclusive[0] ?? 0), 1);
  const memIdx = profile.events.findIndex((e) => /^Memory/i.test(e));

  const sorted = [...profile.functions]
    .filter((fn) => !filter || fn.name.toLowerCase().includes(filter) || (fn.file?.toLowerCase().includes(filter) ?? false))
    .sort((a, b) => (b[sortBy][0] ?? 0) - (a[sortBy][0] ?? 0));

  const shown: ProfiledFunction[] = sorted.slice(0, limit);
  const header = [
    `Profile: ${profile.command ?? '(unknown command)'}`,
    `Total time: ${formatCost(total, profile.nanoseconds)} | Functions: ${profile.functions.length} | Sorted by: ${sortBy}`,
    '',
    memIdx >= 0
      ? '| Function | Inclusive | Share | Self | Mem (incl) | Calls | Location |'
      : '| Function | Inclusive | Share | Self | Calls | Location |',
    memIdx >= 0
      ? '| --- | ---: | ---: | ---: | ---: | ---: | --- |'
      : '| --- | ---: | ---: | ---: | ---: | --- |',
  ];

  for (const fn of shown) {
    const incl = formatCost(fn.inclusive[0] ?? 0, profile.nanoseconds);
    const share = `${(((fn.inclusive[0] ?? 0) / total) * 100).toFixed(1)}%`;
    const self = formatCost(fn.self[0] ?? 0, profile.nanoseconds);
    const loc = fn.file ? `${fn.file}${fn.line ? `:${fn.line}` : ''}` : '(internal)';
    if (memIdx >= 0) {
      const mem = formatBytes(fn.inclusive[memIdx] ?? 0);
      header.push(`| \`${fn.name}\` | ${incl} | ${share} | ${self} | ${mem} | ${fn.calls} | ${loc} |`);
    } else {
      header.push(`| \`${fn.name}\` | ${incl} | ${share} | ${self} | ${fn.calls} | ${loc} |`);
    }
  }
  return truncateOutput(header.join('\n'));
}
