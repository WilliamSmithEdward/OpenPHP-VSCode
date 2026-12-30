/**
 * Native VS Code Language Model tools (`contributes.languageModelTools`) for
 * AI coding agents such as GitHub Copilot Agent. Each tool is a thin adapter
 * over OpenPHP's live Workspace, Index, Service, Providers, Testing and
 * Profiler instances.
 */
import { existsSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { actions, importMissingClasses, organizeImports } from './core/actions';
import type { KeyKind } from './core/keys';
import {
  findSymbols, formatOutline, formatProfileSummary, formatSymbolSignature,
  frameworkMap, inspectType, truncateOutput, typeHierarchyOf,
} from './core/lm';
import type { Doc } from './core/service';
import type { Sym } from './core/symbols';
import { lineAtOffset } from './core/words';
import { phpVersionOf } from './launchpad';
import { namespaceAt, namespaceFix } from './move';
import type { Profiler } from './profiler';
import { callNames, privateMemberFiles, type Providers } from './providers';
import type { Testing } from './testing';
import { lineStartsFor, lineTextAt, rangeOf, type Workspace } from './workspace';

export interface LmToolDeps {
  workspace: Workspace;
  providers: Providers;
  testing: Testing;
  profiler: Profiler;
}

const PHP_NAMESPACE = /^[A-Za-z_\x80-\uffff][\w\x80-\uffff]*(\\[A-Za-z_\x80-\uffff][\w\x80-\uffff]*)*$/;
const PROFILES_DIR = path.resolve(os.tmpdir(), 'openphp-profiles');

const textResult = (text: string): vscode.LanguageModelToolResult =>
  new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(truncateOutput(text))]);

/** Whether `fsPath` is inside `root` (case-insensitive on Windows). */
function isWithinDir(fsPath: string, root: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(fsPath));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Resolves a workspace-relative path, multi-root `<folder>/path`, absolute path,
 * or URI string to a `vscode.Uri`, strictly confined to workspace folders
 * (or indexed files for read-only PHP lookups, or the profiles temp dir when allowed).
 */
function resolveFileUri(
  workspace: Workspace,
  input: string,
  options: { allowIndexed?: boolean; allowProfilesDir?: boolean } = {},
): vscode.Uri | undefined {
  const trimmed = input.trim();
  if (!trimmed) {
    return undefined;
  }
  const folders = vscode.workspace.workspaceFolders ?? [];
  const inWorkspace = (uri: vscode.Uri): boolean => {
    if (vscode.workspace.getWorkspaceFolder(uri) !== undefined) {
      return true;
    }
    if (uri.scheme === 'file' && folders.some((f) => isWithinDir(uri.fsPath, f.uri.fsPath))) {
      return true;
    }
    if (options.allowIndexed && workspace.index.files.has(uri.toString())) {
      return true;
    }
    if (options.allowProfilesDir && uri.scheme === 'file' && isWithinDir(uri.fsPath, PROFILES_DIR)) {
      return true;
    }
    return false;
  };

  let candidate: vscode.Uri | undefined;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    try {
      candidate = vscode.Uri.parse(trimmed);
    } catch {
      return undefined;
    }
    return inWorkspace(candidate) ? candidate : undefined;
  }
  if (path.isAbsolute(trimmed)) {
    candidate = vscode.Uri.file(path.resolve(trimmed));
    return inWorkspace(candidate) ? candidate : undefined;
  }

  const normalized = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');
  const segments = normalized.split('/').filter(Boolean);
  // Multi-root: match explicit `<folderName>/...` prefix first.
  if (folders.length > 1 && segments.length > 1) {
    const named = folders.find((f) => f.name === segments[0]);
    if (named) {
      const joined = vscode.Uri.joinPath(named.uri, ...segments.slice(1));
      if (inWorkspace(joined)) {
        return joined;
      }
    }
  }
  // Search all workspace folders for an existing/indexed file before defaulting to the first folder.
  for (const folder of folders) {
    const joined = vscode.Uri.joinPath(folder.uri, ...segments);
    if (!inWorkspace(joined)) {
      continue;
    }
    if (workspace.index.files.has(joined.toString()) || (joined.scheme === 'file' && existsSync(joined.fsPath))) {
      return joined;
    }
  }
  if (folders[0]) {
    const joined = vscode.Uri.joinPath(folders[0].uri, ...segments);
    if (inWorkspace(joined)) {
      return joined;
    }
  }
  return undefined;
}

const relPath = (uri: string | vscode.Uri): string => {
  const parsed = typeof uri === 'string' ? vscode.Uri.parse(uri) : uri;
  return vscode.workspace.asRelativePath(parsed).replace(/\\/g, '/');
};

/** 1-based line number for a symbol or span in an indexed file. */
function lineOfUri(workspace: Workspace, uri: string, start: number): number | undefined {
  const range = workspace.rangeAt(uri, { start, end: start });
  return range ? range.start.line + 1 : undefined;
}

/** Converts 1-based (line, column) to a character offset using cached line starts. */
function offsetAtLineCol(doc: Doc, line1: number, col1 = 1): number {
  const starts = lineStartsFor(doc);
  const idx = Math.max(0, Math.min(line1 - 1, starts.length - 1));
  const lineStart = starts[idx];
  const lineEnd = idx + 1 < starts.length ? starts[idx + 1] - 1 : doc.src.length;
  return Math.max(lineStart, Math.min(lineStart + Math.max(0, col1 - 1), lineEnd));
}

/** Finds a top-level symbol or class member whose name sits on 1-based `line1`. */
function symbolOnLine(doc: Doc, line1: number, kindFilter?: (sym: Sym) => boolean): Sym | undefined {
  const starts = lineStartsFor(doc);
  const want = line1 - 1;
  for (const sym of doc.info.symbols) {
    for (const member of sym.members ?? []) {
      if (!member.generated && member.name !== '' && lineAtOffset(starts, member.nameStart) === want && (!kindFilter || kindFilter(member))) {
        return member;
      }
    }
    if (!sym.generated && lineAtOffset(starts, sym.nameStart) === want && (!kindFilter || kindFilter(sym))) {
      return sym;
    }
  }
  return undefined;
}

/** Formats a symbol with its workspace-relative file:line and signature. */
function formatSymLocation(workspace: Workspace, sym: Sym): string {
  const line = lineOfUri(workspace, sym.uri, sym.nameStart);
  const where = workspace.isStub(sym.uri) ? '(PHP stub)' : `${relPath(sym.uri)}${line ? `:${line}` : ''}`;
  return `- ${formatSymbolSignature(sym)} (${where})`;
}

/** Resolves a PHP file path to a parsed `Doc` via `workspace.docAt` (never indexing non-PHP or Magento XML as PHP). */
async function resolvePhpDoc(
  workspace: Workspace,
  file: string,
  options: { editable?: boolean } = {},
): Promise<{ uri: vscode.Uri; doc: Doc } | { error: string }> {
  const uri = resolveFileUri(workspace, file, { allowIndexed: !options.editable });
  if (!uri) {
    return { error: `Could not resolve workspace file path "${file}".` };
  }
  if (options.editable && (!workspace.isEditable(uri) || workspace.isFixed(uri.toString()))) {
    return { error: `File "${relPath(uri)}" is read-only or not editable.` };
  }
  const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
  if (open ? open.languageId !== 'php' : !/\.php$/i.test(uri.path)) {
    return { error: `File "${relPath(uri)}" is not a PHP file.` };
  }
  if (options.editable) {
    try {
      const document = open ?? await vscode.workspace.openTextDocument(uri);
      if (document.languageId !== 'php') {
        return { error: `File "${relPath(uri)}" is not a PHP file.` };
      }
      return { uri, doc: workspace.doc(document) };
    } catch {
      return { error: `Could not read PHP file "${file}".` };
    }
  }
  const doc = await workspace.docAt(uri.toString(), false);
  if (!doc) {
    return { error: `Could not read PHP file "${file}".` };
  }
  return { uri, doc };
}

/** Resolves a target symbol either from (file, line, column) or from a symbol query string. */
async function resolveTarget(
  workspace: Workspace,
  input: { file?: string; line?: number; column?: number; symbol?: string },
): Promise<{ sym: Sym; doc?: Doc; offset?: number } | undefined> {
  if (input.file && input.line !== undefined) {
    const loaded = await resolvePhpDoc(workspace, input.file);
    if ('error' in loaded) {
      return undefined;
    }
    const { doc } = loaded;
    const offset = offsetAtLineCol(doc, input.line, input.column ?? 1);
    const resolved = workspace.service.resolveAt(doc, offset);
    if (resolved?.syms[0]) {
      return { sym: resolved.syms[0], doc, offset };
    }
    if (input.column === undefined) {
      const onLine = symbolOnLine(doc, input.line);
      if (onLine) {
        return { sym: onLine, doc, offset: onLine.nameStart };
      }
    }
    const enc = workspace.service.enclosing(doc, offset);
    if (enc) {
      return { sym: enc, doc, offset };
    }
    const decl = workspace.service.declarationAt(doc, offset);
    if (decl) {
      return { sym: decl, doc, offset };
    }
    return undefined;
  }
  if (input.symbol) {
    const hits = findSymbols(workspace.index, input.symbol, {
      includeVendor: true, includeStubs: true, isStub: (u) => workspace.isStub(u), limit: 5,
    });
    if (hits[0]) {
      return { sym: hits[0] };
    }
  }
  return undefined;
}

export function registerLmTools(deps: LmToolDeps): vscode.Disposable[] {
  if (typeof vscode.lm?.registerTool !== 'function') {
    return [];
  }
  const { workspace, providers, testing, profiler } = deps;
  const { index, service } = workspace;

  const reg = <T extends object>(
    name: string,
    opts: { ready?: boolean; trusted?: boolean },
    tool: vscode.LanguageModelTool<T>,
  ): vscode.Disposable => vscode.lm.registerTool<T>(name, {
    prepareInvocation: tool.prepareInvocation?.bind(tool),
    async invoke(options, token) {
      if (opts.trusted && !vscode.workspace.isTrusted) {
        return textResult('This OpenPHP action requires a trusted workspace.');
      }
      if (opts.ready !== false) {
        await workspace.ready;
        workspace.flush();
      }
      return tool.invoke(options, token);
    },
  });

  return [
    // 1. Project Context
    reg<Record<string, never>>('openphp_project_context', {}, {
      prepareInvocation: () => ({ invocationMessage: vscode.l10n.t('Inspecting PHP project context') }),
      async invoke() {
        const folders = vscode.workspace.workspaceFolders ?? [];
        const { files, symbols, stubFiles, stubSymbols } = workspace.stats();
        const lines: string[] = [
          `Indexed: ${files} files, ${symbols} symbols (+ ${stubSymbols} built-in PHP symbols from ${stubFiles} stubs)`,
        ];
        for (const folder of folders) {
          const cfg = vscode.workspace.getConfiguration('openphp', folder.uri);
          const phpVersion = await phpVersionOf(folder.uri);
          const configuredVer = cfg.get<string>('php.version', '').trim();
          const versionNote = phpVersion
            ? `${phpVersion} (${configuredVer ? 'openphp.php.version' : 'composer.json'})`
            : 'auto (unspecified)';
          lines.push(`\nWorkspace folder: ${folder.name} (${folder.uri.fsPath})`);
          lines.push(`- Target PHP version: ${versionNote}`);

          // Read composer.json for PSR-4 mappings and framework packages.
          try {
            const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(folder.uri, 'composer.json'));
            const json = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
            const maps: string[] = [];
            for (const section of ['autoload', 'autoload-dev'] as const) {
              const psr4 = (json[section] as { 'psr-4'?: Record<string, string | string[]> } | undefined)?.['psr-4'];
              if (psr4 && typeof psr4 === 'object') {
                for (const [prefix, dirs] of Object.entries(psr4)) {
                  const list = Array.isArray(dirs) ? dirs : [dirs];
                  maps.push(`${prefix || '(global)'} -> ${list.join(' | ')}`);
                }
              }
            }
            if (maps.length > 0) {
              lines.push(`- PSR-4 autoload roots: ${maps.join(', ')}`);
            }
            const req = { ...(json.require as Record<string, string> | undefined), ...(json['require-dev'] as Record<string, string> | undefined) };
            const frameworks: string[] = [];
            if (req['laravel/framework'] || req['illuminate/support']) { frameworks.push('Laravel'); }
            if (req['symfony/framework-bundle'] || req['symfony/http-kernel']) { frameworks.push('Symfony'); }
            if (req['magento/framework'] || req['magento/product-community-edition']) { frameworks.push('Magento'); }
            if (req['codeigniter4/framework']) { frameworks.push('CodeIgniter'); }
            if (req['roots/wordpress'] || req['johnpbloch/wordpress'] || index.allKeys('hook').length > 0) { frameworks.push('WordPress'); }
            if (req['pestphp/pest']) { frameworks.push('Pest'); }
            if (req['phpunit/phpunit']) { frameworks.push('PHPUnit'); }
            if (req['phpstan/phpstan']) { frameworks.push('PHPStan'); }
            if (req['vimeo/psalm']) { frameworks.push('Psalm'); }
            if (req['squizlabs/php_codesniffer']) { frameworks.push('PHP_CodeSniffer'); }
            if (req['friendsofphp/php-cs-fixer']) { frameworks.push('PHP-CS-Fixer'); }
            if (frameworks.length > 0) {
              lines.push(`- Detected frameworks/tools: ${frameworks.join(', ')}`);
            }
          } catch {
            // No composer.json in this folder.
          }

          const configuredTools = [
            ['php', cfg.get<string>('php.executable', '')],
            ['phpunit', cfg.get<string>('phpunit.command', '')],
            ['pest', cfg.get<string>('pest.command', '')],
            ['phpstan', cfg.get<string>('phpstan.command', '')],
            ['psalm', cfg.get<string>('psalm.command', '')],
            ['phpcs', cfg.get<string>('phpcs.command', '')],
          ].filter(([, v]) => Boolean(v && v.trim()));
          if (configuredTools.length > 0) {
            lines.push(`- Configured commands: ${configuredTools.map(([k, v]) => `${k}=\`${v}\``).join(', ')}`);
          }
        }
        const testIds = testing.listIds();
        if (testIds.length > 0) {
          lines.push(`\nDiscovered test suites (${testIds.length}): ${testIds.slice(0, 15).join(', ')}${testIds.length > 15 ? ', ...' : ''}`);
        }
        return textResult(lines.join('\n'));
      },
    }),

    // 2. Find Symbol
    reg<{ query: string; kind?: string; includeVendor?: boolean; includeStubs?: boolean; limit?: number }>('openphp_find_symbol', {}, {
      prepareInvocation: ({ input }) => ({ invocationMessage: vscode.l10n.t('Searching PHP symbols for {0}', input.query) }),
      async invoke({ input }) {
        const hits = findSymbols(index, input.query, {
          kind: input.kind,
          includeVendor: input.includeVendor,
          includeStubs: input.includeStubs,
          isStub: (u) => workspace.isStub(u),
          limit: input.limit,
        });
        if (hits.length === 0) {
          return textResult(`No PHP symbols found matching "${input.query}".`);
        }
        const lines = [`Found ${hits.length} symbol(s) for "${input.query}":`];
        for (const sym of hits) {
          lines.push(formatSymLocation(workspace, sym));
        }
        return textResult(lines.join('\n'));
      },
    }),

    // 3. Symbol Outline
    reg<{ file: string }>('openphp_symbol_outline', {}, {
      prepareInvocation: ({ input }) => ({ invocationMessage: vscode.l10n.t('Reading PHP outline of {0}', input.file) }),
      async invoke({ input }) {
        const loaded = await resolvePhpDoc(workspace, input.file);
        if ('error' in loaded) {
          return textResult(loaded.error);
        }
        const starts = lineStartsFor(loaded.doc);
        return textResult(formatOutline(loaded.doc, (offset) => lineAtOffset(starts, offset), relPath(loaded.uri)));
      },
    }),

    // 4. Type Hierarchy
    reg<{ className: string; includeVendor?: boolean; limit?: number }>('openphp_type_hierarchy', {}, {
      prepareInvocation: ({ input }) => ({ invocationMessage: vscode.l10n.t('Inspecting PHP type hierarchy of {0}', input.className) }),
      async invoke({ input }) {
        const result = typeHierarchyOf(index, input.className, { includeVendor: input.includeVendor, limit: input.limit });
        if (!result) {
          return textResult(`Class, interface, trait, or enum "${input.className}" not found in index.`);
        }
        const lines: string[] = [
          `Target: ${formatSymLocation(workspace, result.target).slice(2)}`,
        ];
        if (result.parents.length > 0) {
          lines.push('\nParents:');
          result.parents.forEach((p) => lines.push(formatSymLocation(workspace, p)));
        }
        if (result.interfaces.length > 0) {
          lines.push('\nInterfaces:');
          result.interfaces.forEach((i) => lines.push(formatSymLocation(workspace, i)));
        }
        if (result.traits.length > 0) {
          lines.push('\nTraits:');
          result.traits.forEach((t) => lines.push(formatSymLocation(workspace, t)));
        }
        if (result.subtypes.length > 0) {
          lines.push(`\nSubtypes / Implementors (${result.subtypes.length} of ${result.totalSubtypes}):`);
          result.subtypes.forEach((s) => lines.push(formatSymLocation(workspace, s)));
        } else {
          lines.push('\nSubtypes / Implementors: none found');
        }
        return textResult(lines.join('\n'));
      },
    }),

    // 5. Find References
    reg<{ file?: string; line?: number; column?: number; symbol?: string; limit?: number }>('openphp_find_references', {}, {
      prepareInvocation: ({ input }) => ({
        invocationMessage: vscode.l10n.t('Finding PHP references for {0}', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async invoke({ input }, token) {
        const resolved = await resolveTarget(workspace, input);
        if (!resolved) {
          return textResult('Could not resolve target symbol. Provide either `symbol` (FQN or Class::member) or `file` + `line` (+ optional `column`).');
        }
        const { sym } = resolved;
        const limit = Math.max(1, Math.min(input.limit ?? 50, 200));
        const target = { kind: sym.kind, syms: [sym], start: sym.nameStart, end: sym.nameEnd };
        const hits: string[] = [];
        let total = 0;

        const collectDoc = (doc: Doc): void => {
          if (token.isCancellationRequested) {
            return;
          }
          const refs = service.references(doc, target);
          if (refs.length === 0) {
            return;
          }
          const starts = lineStartsFor(doc);
          for (const ref of refs) {
            total++;
            if (hits.length < limit) {
              const lineIdx = lineAtOffset(starts, ref.start);
              const snippet = lineTextAt(doc, lineIdx).trim().slice(0, 120);
              hits.push(`- ${relPath(doc.uri)}:${lineIdx + 1} [${ref.write ? 'write' : 'read'}] \`${snippet}\``);
            }
          }
        };

        const privateFiles = privateMemberFiles(index, [sym]);
        if (privateFiles) {
          for (const uri of privateFiles) {
            if (token.isCancellationRequested) {
              break;
            }
            const doc = await workspace.docAt(uri, false);
            if (doc) {
              collectDoc(doc);
            }
          }
        } else {
          await workspace.eachMentioning([sym.name], token, collectDoc, false);
        }

        const header = `References to ${formatSymbolSignature(sym)} (${hits.length} of ${total}):`;
        return textResult(hits.length > 0 ? `${header}\n${hits.join('\n')}` : `${header}\n(no references found)`);
      },
    }),

    // 6. Call Hierarchy
    reg<{ file?: string; line?: number; column?: number; symbol?: string; direction?: 'incoming' | 'outgoing' | 'both'; limit?: number }>('openphp_call_hierarchy', {}, {
      prepareInvocation: ({ input }) => ({
        invocationMessage: vscode.l10n.t('Computing PHP call hierarchy for {0}', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async invoke({ input }, token) {
        const resolved = await resolveTarget(workspace, input);
        if (!resolved || (resolved.sym.kind !== 'function' && resolved.sym.kind !== 'method')) {
          return textResult('Could not resolve a PHP function or method. Provide `symbol` (e.g. `App\\Service::method`) or `file` + `line`.');
        }
        const { sym } = resolved;
        const direction = input.direction ?? 'both';
        const limit = Math.max(1, Math.min(input.limit ?? 40, 150));
        const lines: string[] = [`Target: ${formatSymLocation(workspace, sym).slice(2)}`];

        if (direction === 'incoming' || direction === 'both') {
          const incoming: string[] = [];
          const stop = new vscode.CancellationTokenSource();
          const link = token.onCancellationRequested(() => stop.cancel());
          try {
            await workspace.eachMentioning(callNames(index, sym), stop.token, (doc) => {
              if (stop.token.isCancellationRequested) {
                return;
              }
              const calls = service.callsTo(doc, sym);
              if (calls.length === 0) {
                return;
              }
              const starts = lineStartsFor(doc);
              for (const call of calls) {
                if (incoming.length >= limit) {
                  stop.cancel();
                  return;
                }
                const lineNo = lineAtOffset(starts, call.span.start) + 1;
                const caller = call.from ? formatSymbolSignature(call.from) : '(top-level)';
                incoming.push(`- ${caller} at ${relPath(doc.uri)}:${lineNo}`);
              }
            }, false);
          } finally {
            link.dispose();
            stop.dispose();
          }
          lines.push(`\nIncoming callers (${incoming.length}):`);
          lines.push(...(incoming.length > 0 ? incoming : ['- (none)']));
        }

        if ((direction === 'outgoing' || direction === 'both') && !token.isCancellationRequested) {
          const outgoing: string[] = [];
          // Outgoing calls must always be walked in the symbol's declaring document, not a call-site document.
          const declDoc = resolved.doc?.uri === sym.uri ? resolved.doc : await workspace.docAt(sym.uri, false);
          if (declDoc) {
            const calls = service.callsFrom(declDoc, sym);
            if (calls.length > 0) {
              const starts = lineStartsFor(declDoc);
              for (const call of calls) {
                if (outgoing.length >= limit) {
                  break;
                }
                const lineNo = lineAtOffset(starts, call.span.start) + 1;
                outgoing.push(`- ${formatSymbolSignature(call.to)} (called at ${relPath(declDoc.uri)}:${lineNo})`);
              }
            }
          }
          lines.push(`\nOutgoing calls (${outgoing.length}):`);
          lines.push(...(outgoing.length > 0 ? outgoing : ['- (none)']));
        }

        return textResult(lines.join('\n'));
      },
    }),

    // 7. Inspect Type
    reg<{ file?: string; line?: number; column?: number; className?: string; includeInherited?: boolean; limit?: number }>('openphp_inspect_type', {}, {
      prepareInvocation: ({ input }) => ({
        invocationMessage: vscode.l10n.t('Inspecting PHP type for {0}', input.className ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async invoke({ input }) {
        let doc: Doc | undefined;
        let offset: number | undefined;
        if (input.file && input.line !== undefined) {
          const loaded = await resolvePhpDoc(workspace, input.file);
          if ('error' in loaded) {
            return textResult(loaded.error);
          }
          doc = loaded.doc;
          offset = offsetAtLineCol(doc, input.line, input.column ?? 1);
        }
        const info = inspectType(service, { doc, offset, fqn: input.className }, {
          includeInherited: input.includeInherited,
          limit: input.limit,
        });
        if (!info) {
          return textResult('Could not resolve type information at the given location or class name.');
        }
        const lines: string[] = [];
        if (info.resolvedType) {
          lines.push(`Resolved type: ${info.resolvedType}`);
        }
        if (info.hoverCode) {
          lines.push(`Signature:\n\`\`\`php\n${info.hoverCode}\n\`\`\``);
        }
        if (info.docSummary) {
          lines.push(`Summary: ${info.docSummary}`);
        }
        if (info.classSym) {
          lines.push(`Class: ${formatSymLocation(workspace, info.classSym).slice(2)}`);
          lines.push(`\nMembers (${info.members.length} of ${info.totalMembers}):`);
          for (const m of info.members) {
            const origin = m.container && m.container !== info.classSym.fqn ? ` [from ${m.container}]` : '';
            lines.push(`- ${formatSymbolSignature(m)}${origin}`);
          }
        }
        return textResult(lines.join('\n'));
      },
    }),

    // 8. Diagnostics (flushed, cross-file, includes external analyzers)
    reg<{ files?: string[]; includeExternal?: boolean; maxFiles?: number }>('openphp_diagnostics', {}, {
      prepareInvocation: () => ({ invocationMessage: vscode.l10n.t('Checking PHP diagnostics') }),
      async invoke({ input }, token) {
        const includeExternal = input.includeExternal ?? true;
        const maxFiles = Math.max(1, Math.min(input.maxFiles ?? 30, 100));
        const unresolved: string[] = [];
        let uris: vscode.Uri[] = [];
        if (input.files && input.files.length > 0) {
          for (const raw of input.files.slice(0, maxFiles)) {
            const uri = resolveFileUri(workspace, raw, { allowIndexed: true });
            if (uri) {
              uris.push(uri);
            } else {
              unresolved.push(raw);
            }
          }
        } else {
          const openPhp = vscode.workspace.textDocuments
            .filter((d) => d.languageId === 'php' && providers.isDiagnosed(d.uri))
            .map((d) => d.uri);
          if (openPhp.length > 0) {
            uris = openPhp.slice(0, maxFiles);
          } else {
            for (const key of index.files.keys()) {
              if (!workspace.isFixed(key) && !/(?:^|\/)vendor\//i.test(key)) {
                const parsed = vscode.Uri.parse(key);
                if (providers.isDiagnosed(parsed)) {
                  uris.push(parsed);
                  if (uris.length >= maxFiles) {
                    break;
                  }
                }
              }
            }
          }
        }

        const sevLabel = (s: vscode.DiagnosticSeverity): string =>
          s === vscode.DiagnosticSeverity.Error ? 'error'
            : s === vscode.DiagnosticSeverity.Warning ? 'warning'
              : s === vscode.DiagnosticSeverity.Information ? 'info' : 'hint';

        const lines: string[] = [];
        let totalProblems = 0;
        for (const uri of uris) {
          if (token.isCancellationRequested) {
            break;
          }
          const openPhpDiags = await providers.diagnoseFile(uri, false);
          const externalDiags = includeExternal
            ? vscode.languages.getDiagnostics(uri).filter((d) => d.source !== 'OpenPHP')
            : [];
          const all = [...openPhpDiags, ...externalDiags];
          if (all.length === 0) {
            continue;
          }
          totalProblems += all.length;
          lines.push(`\n${relPath(uri)} (${all.length}):`);
          for (const d of all) {
            const lineNo = d.range.start.line + 1;
            const colNo = d.range.start.character + 1;
            const code = typeof d.code === 'object' && d.code !== null ? String(d.code.value) : d.code !== undefined ? String(d.code) : '';
            const tag = [d.source, code].filter(Boolean).join(':');
            lines.push(`- L${lineNo}:${colNo} [${sevLabel(d.severity)}]${tag ? ` (${tag})` : ''} ${d.message}`);
            for (const rel of d.relatedInformation ?? []) {
              const rLine = rel.location.range.start.line + 1;
              lines.push(`    -> ${rel.message} (${relPath(rel.location.uri)}:${rLine})`);
            }
          }
        }

        const warnUnresolved = unresolved.length > 0 ? `\nUnresolved path(s): ${unresolved.join(', ')}` : '';
        if (totalProblems === 0) {
          return textResult(`No diagnostics found across ${uris.length} checked file(s).${warnUnresolved}`);
        }
        return textResult(`Found ${totalProblems} diagnostic(s) across ${uris.length} checked file(s):${lines.join('\n')}${warnUnresolved}`);
      },
    }),

    // 9. Framework Map
    reg<{ kind?: KeyKind | 'magento-preference' | 'magento-plugin' | 'all'; query?: string; limit?: number }>('openphp_framework_map', {}, {
      prepareInvocation: ({ input }) => ({
        invocationMessage: vscode.l10n.t('Querying PHP framework map ({0})', input.kind ?? 'all'),
      }),
      async invoke({ input }) {
        const entries = frameworkMap(index, { kind: input.kind, query: input.query, limit: input.limit });
        if (entries.length === 0) {
          return textResult(`No framework entries found (kind=${input.kind ?? 'all'}${input.query ? `, query="${input.query}"` : ''}).`);
        }
        const lines = [`Found ${entries.length} framework entry/entries:`];
        for (const e of entries) {
          const line = e.span ? lineOfUri(workspace, e.uri, e.span.start) : undefined;
          lines.push(`- [${e.kind}] ${e.name}: ${e.detail} (${relPath(e.uri)}${line ? `:${line}` : ''})`);
        }
        return textResult(lines.join('\n'));
      },
    }),

    // 10. Profile Summary
    reg<{ path?: string; sortBy?: 'inclusive' | 'self'; limit?: number; filter?: string }>('openphp_profile_summary', { ready: false }, {
      prepareInvocation: () => ({ invocationMessage: vscode.l10n.t('Summarizing Xdebug profile') }),
      async invoke({ input }) {
        let profile = profiler.current()?.profile;
        if (input.path) {
          const uri = resolveFileUri(workspace, input.path, { allowProfilesDir: true });
          if (!uri) {
            return textResult(`Could not resolve profile path "${input.path}" inside the workspace or profile directory.`);
          }
          try {
            profile = await profiler.read(uri);
          } catch (error) {
            return textResult(`Could not read Xdebug profile "${input.path}": ${(error as Error).message}`);
          }
        }
        if (!profile) {
          return textResult('No Xdebug profile is currently open. Pass `path` to a cachegrind.out file or open a profile in OpenPHP first.');
        }
        return textResult(formatProfileSummary(profile, { sortBy: input.sortBy, limit: input.limit, filter: input.filter }));
      },
    }),

    // 11. Run Tests (workspace-trusted)
    reg<{ ids?: string[]; mode?: 'run' | 'coverage' }>('openphp_run_tests', { trusted: true }, {
      prepareInvocation: ({ input }) => ({
        invocationMessage: vscode.l10n.t('Running PHP tests'),
        confirmationMessages: {
          title: vscode.l10n.t('Run PHP tests with OpenPHP'),
          message: new vscode.MarkdownString(
            input.ids && input.ids.length > 0
              ? vscode.l10n.t('Run {0} PHP test(s) using the project test runner?', input.ids.join(', '))
              : vscode.l10n.t('Run all discovered PHP tests using the project test runner?'),
          ),
        },
      }),
      async invoke({ input }, token) {
        const normalizedIds = input.ids && input.ids.length > 0
          ? input.ids.map((id) => id.trim().replace(/^\\/, '')).filter(Boolean)
          : undefined;
        const details = await testing.runDetailed(normalizedIds?.length ? normalizedIds : undefined, input.mode ?? 'run', token);
        if (details.size === 0) {
          const known = testing.listIds();
          return textResult(`No tests ran. Discovered test suites (${known.length}): ${known.slice(0, 20).join(', ') || '(none)'}`);
        }
        // When a test uses @dataProvider, exclude its parent aggregate entry so dataset rows are not double-counted.
        const parentsWithRows = new Set<string>();
        for (const id of details.keys()) {
          const cut = id.indexOf(' with data set ');
          if (cut > 0) {
            parentsWithRows.add(id.slice(0, cut));
          }
        }
        const counts = { passed: 0, failed: 0, skipped: 0, errored: 0 };
        const failures: string[] = [];
        let total = 0;
        for (const [id, info] of details) {
          if (parentsWithRows.has(id)) {
            continue;
          }
          total++;
          counts[info.outcome]++;
          if (info.outcome === 'failed' || info.outcome === 'errored') {
            const parts = [`- [${info.outcome}] ${id}`];
            if (info.message) {
              parts.push(`  ${info.message.split(/\r?\n/).slice(0, 6).join('\n  ')}`);
            }
            if (info.expected !== undefined && info.actual !== undefined) {
              parts.push(`  Expected: ${info.expected.slice(0, 200)}`);
              parts.push(`  Actual:   ${info.actual.slice(0, 200)}`);
            }
            failures.push(parts.join('\n'));
          }
        }
        const lines = [
          `Test results: ${counts.passed} passed, ${counts.failed} failed, ${counts.skipped} skipped, ${counts.errored} errored (${total} total)`,
        ];
        if (failures.length > 0) {
          lines.push('\nFailures / Errors:', ...failures);
        }
        return textResult(lines.join('\n'));
      },
    }),

    // 12. Refactor (workspace-trusted, deterministic AST edits)
    reg<{
      action: 'organize_imports' | 'import_missing_classes' | 'rename_symbol' | 'move_namespace' | 'implement_interface' | 'add_return_type';
      file: string;
      line?: number;
      column?: number;
      newName?: string;
      namespace?: string;
    }>('openphp_refactor', { trusted: true }, {
      prepareInvocation: ({ input }) => ({
        invocationMessage: vscode.l10n.t('Applying PHP refactor {0} on {1}', input.action, input.file),
        confirmationMessages: {
          title: vscode.l10n.t('Apply OpenPHP refactor'),
          message: new vscode.MarkdownString(vscode.l10n.t('Apply `{0}` to `{1}`?', input.action, input.file)),
        },
      }),
      async invoke({ input }) {
        const loaded = await resolvePhpDoc(workspace, input.file, { editable: true });
        if ('error' in loaded) {
          return textResult(loaded.error);
        }
        const { uri, doc } = loaded;

        const applyEdits = async (edits: { start: number; end: number; text: string }[]): Promise<string> => {
          if (edits.length === 0) {
            return `No edits needed for ${input.action} on ${relPath(uri)}.`;
          }
          const wsEdit = new vscode.WorkspaceEdit();
          wsEdit.set(uri, edits.map((e) => vscode.TextEdit.replace(rangeOf(doc, e), e.text)));
          const ok = await vscode.workspace.applyEdit(wsEdit);
          return ok ? `Applied ${input.action} (${edits.length} edit(s)) to ${relPath(uri)}.` : `Failed to apply ${input.action} to ${relPath(uri)}.`;
        };

        switch (input.action) {
          case 'organize_imports':
            return textResult(await applyEdits(organizeImports(doc)));
          case 'import_missing_classes': {
            const act = importMissingClasses(service, doc, 1);
            return textResult(act ? await applyEdits(act.edits) : `No unambiguous missing classes to import in ${relPath(uri)}.`);
          }
          case 'move_namespace': {
            const ns = input.namespace?.trim().replace(/^\\/, '') ?? '';
            if (!ns || !PHP_NAMESPACE.test(ns)) {
              return textResult(`Invalid or missing PHP namespace "${input.namespace ?? ''}" for \`move_namespace\`.`);
            }
            const edit = await namespaceFix(workspace, uri, ns);
            if (!edit) {
              return textResult(`Could not compute namespace move for ${relPath(uri)} to ${ns}.`);
            }
            const ok = await vscode.workspace.applyEdit(edit);
            const fileCount = edit.entries().length;
            return textResult(ok ? `Moved namespace to ${ns} across ${fileCount} file(s).` : 'Failed to apply namespace move.');
          }
          case 'rename_symbol': {
            if (input.line === undefined || !input.newName) {
              return textResult('`line` and `newName` are required for `rename_symbol`.');
            }
            const starts = lineStartsFor(doc);
            const onNamespace = input.column !== undefined
              ? namespaceAt(doc, offsetAtLineCol(doc, input.line, input.column)) !== undefined
              : doc.program.body.some((stmt) => stmt.kind === 'Namespace' && stmt.name && lineAtOffset(starts, stmt.name.start) + 1 === input.line);
            if (onNamespace) {
              return textResult('Use `action: "move_namespace"` to rename a file namespace.');
            }
            const pos = input.column === undefined
              ? (() => {
                const sym = symbolOnLine(doc, input.line);
                return sym ? rangeOf(doc, { start: sym.nameStart, end: sym.nameStart }).start : new vscode.Position(Math.max(0, input.line - 1), 0);
              })()
              : new vscode.Position(Math.max(0, input.line - 1), Math.max(0, input.column - 1));
            try {
              const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', uri, pos, input.newName);
              if (!edit || edit.size === 0) {
                return textResult(`Rename at ${relPath(uri)}:${input.line}:${input.column ?? 1} produced no edits.`);
              }
              const ok = await vscode.workspace.applyEdit(edit);
              return textResult(ok ? `Renamed symbol to "${input.newName}" across ${edit.entries().length} file(s).` : 'Failed to apply rename.');
            } catch (error) {
              return textResult(`Cannot rename symbol at ${relPath(uri)}:${input.line}: ${(error as Error).message}`);
            }
          }
          case 'implement_interface':
          case 'add_return_type': {
            if (input.line === undefined) {
              return textResult(`\`line\` is required for \`${input.action}\`.`);
            }
            let span: { start: number; end: number };
            if (input.column === undefined) {
              const wanted = input.action === 'implement_interface'
                ? (s: Sym): boolean => s.kind === 'class' || s.kind === 'enum'
                : (s: Sym): boolean => s.kind === 'function' || s.kind === 'method';
              const sym = symbolOnLine(doc, input.line, wanted);
              const off = sym ? sym.nameStart : offsetAtLineCol(doc, input.line, 1);
              span = sym ? { start: sym.nameStart, end: sym.nameEnd } : { start: off, end: off };
            } else {
              const off = offsetAtLineCol(doc, input.line, input.column);
              span = { start: off, end: off };
            }
            const offered = await actions(service, doc, span, (u) => workspace.docAt(u));
            const match = input.action === 'implement_interface'
              ? offered.find((a) => a.fixes === 'unimplemented')
              : offered.find((a) => /^Add return type /i.test(a.title));
            if (!match) {
              return textResult(`No "${input.action}" quick fix available at ${relPath(uri)}:${input.line}.`);
            }
            return textResult(await applyEdits(match.edits));
          }
        }
      },
    }),
  ];
}
