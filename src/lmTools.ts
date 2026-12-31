/**
 * Shared agent tool catalog powering both VS Code's native Language Model tools
 * (`contributes.languageModelTools`) and OpenPHP's in-process MCP server
 * (`src/mcp.ts`). Every tool is a thin adapter over OpenPHP's live Workspace,
 * Index, Service, Providers, Tools, Testing and Profiler instances.
 */
import { existsSync, realpathSync } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { actions, importMissingClasses, organizeImports } from './core/actions';
import type { KeyKind } from './core/keys';
import {
  findSymbols, formatOutline, formatProfileSummary, formatSymbolSignature,
  frameworkMap, inspectType, truncateOutput, typeHierarchyOf,
} from './core/lm';
import type {
  McpCompletionRef, McpCompletionResult, McpPromptDef, McpPromptResult,
  McpResourceContent, McpResourceDef, McpResourceTemplateDef,
  McpToolAnnotations, McpToolCallResult, McpToolDef,
} from './core/mcp';
import { testSource } from './core/phpunit';
import { classSource, type ClassKind } from './core/psr4';
import { openDoc, type Doc } from './core/service';
import { changeSignatureEdits, functionDeclOf, parseSignatureInput } from './core/signature';
import type { Sym } from './core/symbols';
import { lineAtOffset } from './core/words';
import { folderOf, namespaceOf, phpVersionOf } from './launchpad';
import { namespaceAt, namespaceFix } from './move';
import type { Profiler } from './profiler';
import { callNames, privateMemberFiles, type Providers } from './providers';
import type { Testing } from './testing';
import type { Tools } from './tools';
import { lineStartsFor, lineTextAt, rangeOf, type Workspace } from './workspace';

export interface LmToolDeps {
  workspace: Workspace;
  providers: Providers;
  tools: Tools;
  testing: Testing;
  profiler: Profiler;
}

export interface AgentToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: McpToolAnnotations;
  ready?: boolean;
  trusted?: boolean;
  prepareInvocation?: (input: Record<string, unknown>) => vscode.PreparedToolInvocation;
  run: (input: Record<string, unknown>, token: vscode.CancellationToken) => Promise<McpToolCallResult>;
}

export interface AgentCatalog {
  tools: readonly AgentToolSpec[];
  listMcpTools(): McpToolDef[];
  callTool(name: string, input: Record<string, unknown>, token: vscode.CancellationToken): Promise<McpToolCallResult>;
  listResources(): McpResourceDef[];
  listResourceTemplates(): McpResourceTemplateDef[];
  readResource(uri: string, token: vscode.CancellationToken): Promise<McpResourceContent | undefined>;
  listPrompts(): McpPromptDef[];
  getPrompt(name: string, args: Record<string, string>, token: vscode.CancellationToken): Promise<McpPromptResult | undefined>;
  complete(ref: McpCompletionRef, argument: { name: string; value: string }): Promise<McpCompletionResult>;
}

const PHP_NAMESPACE = /^[A-Za-z_\x80-\uffff][\w\x80-\uffff]*(\\[A-Za-z_\x80-\uffff][\w\x80-\uffff]*)*$/;
const PHP_IDENT = /^[A-Za-z_\x80-\uffff][\w\x80-\uffff]*$/;
const PROFILES_DIR = path.resolve(os.tmpdir(), 'openphp-profiles');
const EXTENSION_ID = 'WilliamSmithE.openphp';

const ok = (text: string, structuredContent?: Record<string, unknown>): McpToolCallResult =>
  structuredContent ? { text: truncateOutput(text), structuredContent } : { text: truncateOutput(text) };
const fail = (text: string): McpToolCallResult => ({ text: truncateOutput(text), isError: true });

const textResult = (text: string): vscode.LanguageModelToolResult =>
  new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(truncateOutput(text))]);

/** Resolves symlinks for `fsPath`, walking up to the nearest existing ancestor when the leaf does not exist yet. */
function resolveRealPath(fsPath: string): string {
  const abs = path.resolve(fsPath);
  try {
    return realpathSync.native(abs);
  } catch {
    const tail: string[] = [];
    let cur = abs;
    for (;;) {
      const parent = path.dirname(cur);
      if (parent === cur) {
        return abs;
      }
      tail.unshift(path.basename(cur));
      cur = parent;
      try {
        return path.join(realpathSync.native(cur), ...tail);
      } catch {
        // Keep walking up until an existing ancestor is found.
      }
    }
  }
}

/** Whether `fsPath` (after resolving symlinks) is inside `root` (case-insensitive on Windows). */
function isWithinDir(fsPath: string, root: string): boolean {
  const logicalRel = path.relative(path.resolve(root), path.resolve(fsPath));
  if (logicalRel !== '' && (logicalRel.startsWith('..') || path.isAbsolute(logicalRel))) {
    return false;
  }
  const realRel = path.relative(resolveRealPath(root), resolveRealPath(fsPath));
  return realRel === '' || (!realRel.startsWith('..') && !path.isAbsolute(realRel));
}

/** Blocks write/create tools from modifying protected VCS or dependency folders (case-insensitive). */
function isProtectedWritePath(uri: vscode.Uri): boolean {
  return /(?:^|\/)(?:\.git|node_modules)(?:\/|$)/i.test(uri.path);
}

/** Captures open editor versions for a set of URIs to detect concurrent edits before `applyEdit`. */
function snapshotOpenVersions(uris: readonly vscode.Uri[]): Map<string, number> {
  const wanted = new Set(uris.map((u) => u.toString()));
  const snap = new Map<string, number>();
  for (const doc of vscode.workspace.textDocuments) {
    const key = doc.uri.toString();
    if (wanted.has(key)) {
      snap.set(key, doc.version);
    }
  }
  return snap;
}

/** Returns true if every open editor recorded in `snap` still has the same document version. */
function versionsUnchanged(snap: ReadonlyMap<string, number>): boolean {
  for (const [key, version] of snap) {
    const doc = vscode.workspace.textDocuments.find((d) => d.uri.toString() === key);
    if (doc && doc.version !== version) {
      return false;
    }
  }
  return true;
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
    if (uri.scheme === 'file') {
      if (folders.some((f) => isWithinDir(uri.fsPath, f.uri.fsPath))) {
        return true;
      }
      if (options.allowProfilesDir && isWithinDir(uri.fsPath, PROFILES_DIR)) {
        return true;
      }
      return Boolean(options.allowIndexed && workspace.index.files.has(uri.toString()));
    }
    if (vscode.workspace.getWorkspaceFolder(uri) !== undefined) {
      return true;
    }
    if (options.allowIndexed && workspace.index.files.has(uri.toString())) {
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
  if (folders.length > 1 && segments.length > 1) {
    const named = folders.find((f) => f.name === segments[0]);
    if (named) {
      const joined = vscode.Uri.joinPath(named.uri, ...segments.slice(1));
      if (inWorkspace(joined)) {
        return joined;
      }
    }
  }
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
  if (options.editable && (!workspace.isEditable(uri) || workspace.isFixed(uri.toString()) || isProtectedWritePath(uri))) {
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

/** Finds the start offset of a docblock immediately preceding `start` (allowing only whitespace between them). */
function leadingDocStart(src: string, start: number): number {
  let i = start;
  while (i > 0 && /\s/.test(src[i - 1])) {
    i--;
  }
  if (i >= 2 && src.slice(i - 2, i) === '*/') {
    const open = src.lastIndexOf('/**', i - 2);
    if (open >= 0 && !src.slice(open + 3, i - 2).includes('*/')) {
      return open;
    }
  }
  return start;
}

/** Reads tool descriptions and JSON input schemas directly from `package.json` so there is one source of truth. */
function manifestSchemas(): Map<string, { description: string; inputSchema: Record<string, unknown> }> {
  const out = new Map<string, { description: string; inputSchema: Record<string, unknown> }>();
  const raw = (vscode.extensions.getExtension(EXTENSION_ID)?.packageJSON as
    { contributes?: { languageModelTools?: { name: string; modelDescription?: string; inputSchema?: Record<string, unknown> }[] } } | undefined)
    ?.contributes?.languageModelTools ?? [];
  for (const entry of raw) {
    out.set(entry.name, {
      description: entry.modelDescription ?? entry.name,
      inputSchema: entry.inputSchema ?? { type: 'object', properties: {} },
    });
  }
  return out;
}

/** Formats a WorkspaceEdit summary for dry-run previews and applied edit reports. */
function summarizeWorkspaceEdit(edit: vscode.WorkspaceEdit): { files: number; edits: number; uris: vscode.Uri[]; filePaths: string[]; preview: string[] } {
  const entries = edit.entries();
  let edits = 0;
  const uris: vscode.Uri[] = [];
  const filePaths: string[] = [];
  const preview: string[] = [];
  for (const [uri, list] of entries) {
    edits += list.length;
    uris.push(uri);
    const rel = relPath(uri);
    filePaths.push(rel);
    const lines = list.slice(0, 5).map((e) => `L${e.range.start.line + 1}`).join(', ');
    preview.push(`- ${rel} (${list.length} edit(s): ${lines}${list.length > 5 ? ', ...' : ''})`);
  }
  return { files: entries.length, edits, uris, filePaths, preview };
}

/** Saves modified open documents to disk when requested by a write tool (`save: true`). */
async function saveTouched(uris: readonly vscode.Uri[], save?: boolean): Promise<number> {
  if (!save) {
    return 0;
  }
  let saved = 0;
  const wanted = new Set(uris.map((u) => u.toString()));
  for (const doc of vscode.workspace.textDocuments) {
    if (wanted.has(doc.uri.toString()) && doc.isDirty) {
      if (await doc.save()) {
        saved++;
      }
    }
  }
  return saved;
}

/** Returns a note listing workspace PHP editors with unsaved changes that external CLI runners will not see on disk. */
function dirtyPhpWarning(): string {
  const dirty = vscode.workspace.textDocuments
    .filter((d) => d.isDirty && (d.languageId === 'php' || d.languageId === 'blade')
      && vscode.workspace.getWorkspaceFolder(d.uri) !== undefined
      && (d.uri.scheme !== 'file' || existsSync(d.uri.fsPath)))
    .map((d) => relPath(d.uri));
  if (dirty.length === 0) {
    return '';
  }
  const shown = dirty.slice(0, 10).join(', ');
  return `\nNote: ${dirty.length} PHP file(s) have unsaved editor changes that external CLI tools will not see on disk (${shown}${dirty.length > 10 ? ', ...' : ''}). Save them (or pass \`save: true\` on edit tools) before running external tools.`;
}

const sevLabel = (s: vscode.DiagnosticSeverity): string =>
  s === vscode.DiagnosticSeverity.Error ? 'error'
    : s === vscode.DiagnosticSeverity.Warning ? 'warning'
      : s === vscode.DiagnosticSeverity.Information ? 'info' : 'hint';

function formatDiagnosticsBlock(uri: vscode.Uri, all: readonly vscode.Diagnostic[]): string[] {
  const lines = [`\n${relPath(uri)} (${all.length}):`];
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
  return lines;
}

export function createAgentCatalog(deps: LmToolDeps): AgentCatalog {
  const { workspace, providers, tools, testing, profiler } = deps;
  const { index, service } = workspace;
  const schemas = manifestSchemas();

  const def = <T extends object>(
    name: string,
    opts: {
      ready?: boolean;
      trusted?: boolean;
      annotations?: McpToolAnnotations;
      outputSchema?: Record<string, unknown>;
      fallbackDescription?: string;
      fallbackSchema?: Record<string, unknown>;
      prepareInvocation?: (input: T) => vscode.PreparedToolInvocation;
      run: (input: T, token: vscode.CancellationToken) => Promise<McpToolCallResult>;
    },
  ): AgentToolSpec => {
    const meta = schemas.get(name);
    return {
      name,
      description: meta?.description ?? opts.fallbackDescription ?? name,
      inputSchema: meta?.inputSchema ?? opts.fallbackSchema ?? { type: 'object', properties: {} },
      outputSchema: opts.outputSchema,
      annotations: opts.annotations,
      ready: opts.ready,
      trusted: opts.trusted,
      prepareInvocation: opts.prepareInvocation
        ? (input) => opts.prepareInvocation!(input as T)
        : undefined,
      run: (input, token) => opts.run(input as T, token),
    };
  };

  /** Shared rename implementation used by both `openphp_rename` and `openphp_refactor(action: 'rename_symbol')`. */
  const performRename = async (
    input: { symbol?: string; file?: string; line?: number; column?: number; newName?: string; dryRun?: boolean; save?: boolean },
    allowNamespaceLine: boolean,
  ): Promise<McpToolCallResult> => {
    const newName = input.newName?.trim() ?? '';
    if (!newName) {
      return fail('`newName` is required for rename.');
    }
    let uri: vscode.Uri;
    let doc: Doc;
    let pos: vscode.Position;
    let locationLabel: string;

    if (input.file && input.line !== undefined) {
      const loaded = await resolvePhpDoc(workspace, input.file, { editable: true });
      if ('error' in loaded) {
        return fail(loaded.error);
      }
      uri = loaded.uri;
      doc = loaded.doc;
      const starts = lineStartsFor(doc);
      const nsNode = input.column !== undefined
        ? namespaceAt(doc, offsetAtLineCol(doc, input.line, input.column))
        : doc.program.body.find((stmt) => stmt.kind === 'Namespace' && stmt.name && lineAtOffset(starts, stmt.name.start) + 1 === input.line);
      if (nsNode) {
        if (!allowNamespaceLine) {
          return fail('Use `action: "move_namespace"` to rename a file namespace.');
        }
        const targetNs = newName.replace(/^\\/, '');
        if (!PHP_NAMESPACE.test(targetNs)) {
          return fail(`Invalid PHP namespace "${newName}".`);
        }
        const nsSnap = snapshotOpenVersions([uri]);
        const edit = await namespaceFix(workspace, uri, targetNs);
        if (!edit || edit.size === 0) {
          return fail(`Could not compute namespace rename for ${relPath(uri)} to ${targetNs}.`);
        }
        const summary = summarizeWorkspaceEdit(edit);
        if (input.dryRun) {
          return ok(`Dry run: would rename namespace to "${targetNs}" across ${summary.files} file(s) (${summary.edits} edit(s)):\n${summary.preview.join('\n')}`, {
            dryRun: true, applied: false, newName: targetNs, filesAffected: summary.files, editsCount: summary.edits, files: summary.filePaths,
          });
        }
        if (!versionsUnchanged(nsSnap)) {
          return fail(`Aborting namespace rename because ${relPath(uri)} was modified concurrently.`);
        }
        const applied = await vscode.workspace.applyEdit(edit, { isRefactoring: true });
        if (applied) {
          await saveTouched(summary.uris, input.save);
        }
        return applied
          ? ok(`Renamed namespace to "${targetNs}" across ${summary.files} file(s) (${summary.edits} edit(s)).`, {
            dryRun: false, applied: true, newName: targetNs, filesAffected: summary.files, editsCount: summary.edits, files: summary.filePaths,
          })
          : fail('Failed to apply namespace rename.');
      }
      pos = input.column === undefined
        ? (() => {
          const sym = symbolOnLine(doc, input.line);
          return sym ? rangeOf(doc, { start: sym.nameStart, end: sym.nameStart }).start : new vscode.Position(Math.max(0, input.line - 1), 0);
        })()
        : new vscode.Position(Math.max(0, input.line - 1), Math.max(0, input.column - 1));
      locationLabel = `${relPath(uri)}:${input.line}`;
    } else if (input.symbol) {
      const hits = findSymbols(index, input.symbol, {
        includeVendor: false, includeStubs: false, isStub: (u) => workspace.isStub(u), limit: 5,
      });
      const sym = hits.find((s) => !workspace.isFixed(s.uri) && !s.generated);
      if (!sym) {
        return fail(`Could not find an editable project symbol matching "${input.symbol}".`);
      }
      const loaded = await resolvePhpDoc(workspace, sym.uri, { editable: true });
      if ('error' in loaded) {
        return fail(loaded.error);
      }
      uri = loaded.uri;
      doc = loaded.doc;
      pos = rangeOf(doc, { start: sym.nameStart, end: sym.nameStart }).start;
      locationLabel = input.symbol;
    } else {
      return fail('Provide either `symbol` (FQN or Class::member) or `file` + `line` (+ optional `column`).');
    }

    try {
      const renameSnap = snapshotOpenVersions([uri]);
      const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', uri, pos, newName);
      if (!edit || edit.size === 0) {
        return fail(`Rename at ${locationLabel} produced no edits.`);
      }
      const summary = summarizeWorkspaceEdit(edit);
      // Detect PSR-4 class file rename (`OldClass.php` -> `NewClass.php`) even when triggered from a reference site.
      const cleanName = newName.replace(/^\$/, '');
      const resolvedTarget = service.resolveAt(doc, offsetAtLineCol(doc, pos.line + 1, pos.character + 1));
      const declUri = resolvedTarget?.syms[0] ? vscode.Uri.parse(resolvedTarget.syms[0].uri) : uri;
      const origDir = vscode.Uri.joinPath(declUri, '..').toString();
      const expectedRenamed = vscode.Uri.joinPath(declUri, '..', `${cleanName}.php`);
      const renamedTo = expectedRenamed.toString() !== declUri.toString()
        && summary.uris.some((u) => u.toString() === expectedRenamed.toString())
        && !summary.uris.some((u) => u.toString() === declUri.toString())
        && vscode.Uri.joinPath(expectedRenamed, '..').toString() === origDir
        ? { from: relPath(declUri), to: relPath(expectedRenamed) }
        : undefined;
      const moveNote = renamedTo ? `\nFile rename: ${renamedTo.from} -> ${renamedTo.to}` : '';
      if (input.dryRun) {
        return ok(`Dry run: would rename ${locationLabel} to "${newName}" across ${summary.files} file(s) (${summary.edits} edit(s)):${moveNote}\n${summary.preview.join('\n')}`, {
          dryRun: true, applied: false, newName, filesAffected: summary.files, editsCount: summary.edits, files: summary.filePaths,
          ...(renamedTo ? { renamedFile: renamedTo } : {}),
        });
      }
      if (!versionsUnchanged(renameSnap)) {
        return fail(`Aborting rename because ${relPath(uri)} was modified concurrently.`);
      }
      const applied = await vscode.workspace.applyEdit(edit, { isRefactoring: true });
      if (applied) {
        await saveTouched(summary.uris, input.save);
      }
      return applied
        ? ok(`Renamed symbol to "${newName}" across ${summary.files} file(s) (${summary.edits} edit(s)).${moveNote}`, {
          dryRun: false, applied: true, newName, filesAffected: summary.files, editsCount: summary.edits, files: summary.filePaths,
          ...(renamedTo ? { renamedFile: renamedTo } : {}),
        })
        : fail('Failed to apply rename.');
    } catch (error) {
      return fail(`Cannot rename symbol at ${locationLabel}: ${(error as Error).message}`);
    }
  };

  const catalog: AgentToolSpec[] = [
    // 1. Project Context
    def<Record<string, never>>('openphp_project_context', {
      annotations: { title: 'PHP Project Context', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          workspaceFiles: { type: 'integer' },
          workspaceSymbols: { type: 'integer' },
          stubFiles: { type: 'integer' },
          stubSymbols: { type: 'integer' },
          testSuitesCount: { type: 'integer' },
        },
        required: ['workspaceFiles', 'workspaceSymbols', 'stubFiles', 'stubSymbols', 'testSuitesCount'],
      },
      prepareInvocation: () => ({ invocationMessage: vscode.l10n.t('Inspecting PHP project context') }),
      async run() {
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
        return ok(lines.join('\n'), {
          workspaceFiles: files,
          workspaceSymbols: symbols,
          stubFiles,
          stubSymbols,
          testSuitesCount: testIds.length,
        });
      },
    }),

    // 2. Find Symbol
    def<{ query: string; kind?: string; includeVendor?: boolean; includeStubs?: boolean; limit?: number }>('openphp_find_symbol', {
      annotations: { title: 'Find PHP Symbol', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          count: { type: 'integer' },
          symbols: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                fqn: { type: 'string' },
                kind: { type: 'string' },
                file: { type: 'string' },
                line: { type: 'integer' },
                signature: { type: 'string' },
              },
              required: ['name', 'fqn', 'kind', 'file', 'signature'],
            },
          },
        },
        required: ['query', 'count', 'symbols'],
      },
      prepareInvocation: (input) => ({ invocationMessage: vscode.l10n.t('Searching PHP symbols for {0}', input.query) }),
      async run(input) {
        const hits = findSymbols(index, input.query, {
          kind: input.kind,
          includeVendor: input.includeVendor,
          includeStubs: input.includeStubs,
          isStub: (u) => workspace.isStub(u),
          limit: input.limit,
        });
        if (hits.length === 0) {
          return ok(`No PHP symbols found matching "${input.query}".`, { query: input.query, count: 0, symbols: [] });
        }
        const lines = [`Found ${hits.length} symbol(s) for "${input.query}":`];
        const structured = hits.map((sym) => {
          lines.push(formatSymLocation(workspace, sym));
          const line = lineOfUri(workspace, sym.uri, sym.nameStart);
          return {
            name: sym.name,
            fqn: sym.container ? `${sym.container}::${sym.name}` : sym.fqn,
            kind: sym.kind,
            file: workspace.isStub(sym.uri) ? '(PHP stub)' : relPath(sym.uri),
            ...(line !== undefined ? { line } : {}),
            signature: formatSymbolSignature(sym),
          };
        });
        return ok(lines.join('\n'), { query: input.query, count: hits.length, symbols: structured });
      },
    }),

    // 3. Symbol Outline
    def<{ file: string }>('openphp_symbol_outline', {
      annotations: { title: 'PHP File Outline', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      prepareInvocation: (input) => ({ invocationMessage: vscode.l10n.t('Reading PHP outline of {0}', input.file) }),
      async run(input) {
        const loaded = await resolvePhpDoc(workspace, input.file);
        if ('error' in loaded) {
          return fail(loaded.error);
        }
        const starts = lineStartsFor(loaded.doc);
        return ok(formatOutline(loaded.doc, (offset) => lineAtOffset(starts, offset), relPath(loaded.uri)));
      },
    }),

    // 4. Read Symbol Source (definition + PHPDoc in one call, including vendor/PHAR/stubs)
    def<{ symbol?: string; file?: string; line?: number; column?: number; maxLines?: number }>('openphp_read_symbol', {
      annotations: { title: 'Read PHP Symbol Source', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Reading PHP symbol source for {0}', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async run(input) {
        const resolved = await resolveTarget(workspace, input);
        if (!resolved) {
          return fail('Could not resolve target symbol. Provide either `symbol` (FQN or Class::member) or `file` + `line` (+ optional `column`).');
        }
        const { sym } = resolved;
        const text = resolved.doc?.uri === sym.uri ? resolved.doc : await workspace.textAt(sym.uri);
        if (!text) {
          return fail(`Could not read source for ${formatSymbolSignature(sym)}.`);
        }
        const starts = lineStartsFor(text);
        const startOffset = leadingDocStart(text.src, sym.start);
        const startLine = lineAtOffset(starts, startOffset);
        const endLine = lineAtOffset(starts, Math.max(sym.start, sym.end > sym.start ? sym.end - 1 : sym.end));
        const maxLines = Math.max(1, Math.min(input.maxLines ?? 150, 400));
        const shownEnd = Math.min(endLine, startLine + maxLines - 1);
        const body: string[] = [];
        for (let line = startLine; line <= shownEnd; line++) {
          body.push(`${line + 1}: ${lineTextAt(text, line)}`);
        }
        const where = workspace.isStub(sym.uri) ? `(PHP stub: ${path.basename(vscode.Uri.parse(sym.uri).path)})` : relPath(sym.uri);
        const note = shownEnd < endLine ? `\n... (${endLine - shownEnd} more line(s) omitted; raise maxLines to see more)` : '';
        return ok(`${formatSymbolSignature(sym)}\nLocation: ${where}:${startLine + 1}-${endLine + 1}\n\`\`\`php\n${body.join('\n')}${note}\n\`\`\``);
      },
    }),

    // 5. Type Hierarchy
    def<{ className: string; includeVendor?: boolean; limit?: number }>('openphp_type_hierarchy', {
      annotations: { title: 'PHP Type Hierarchy', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          found: { type: 'boolean' },
          target: { type: 'string' },
          parents: { type: 'array', items: { type: 'string' } },
          interfaces: { type: 'array', items: { type: 'string' } },
          traits: { type: 'array', items: { type: 'string' } },
          totalSubtypes: { type: 'integer' },
          subtypes: {
            type: 'array',
            items: {
              type: 'object',
              properties: { fqn: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' } },
              required: ['fqn', 'file'],
            },
          },
        },
        required: ['found', 'parents', 'interfaces', 'traits', 'totalSubtypes', 'subtypes'],
      },
      prepareInvocation: (input) => ({ invocationMessage: vscode.l10n.t('Inspecting PHP type hierarchy of {0}', input.className) }),
      async run(input) {
        const result = typeHierarchyOf(index, input.className, { includeVendor: input.includeVendor, limit: input.limit });
        if (!result) {
          return ok(`Class, interface, trait, or enum "${input.className}" not found in index.`, {
            found: false, parents: [], interfaces: [], traits: [], totalSubtypes: 0, subtypes: [],
          });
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
        return ok(lines.join('\n'), {
          found: true,
          target: result.target.fqn,
          parents: result.parents.map((p) => p.fqn),
          interfaces: result.interfaces.map((i) => i.fqn),
          traits: result.traits.map((t) => t.fqn),
          totalSubtypes: result.totalSubtypes,
          subtypes: result.subtypes.map((s) => {
            const line = lineOfUri(workspace, s.uri, s.nameStart);
            return { fqn: s.fqn, file: workspace.isStub(s.uri) ? '(PHP stub)' : relPath(s.uri), ...(line !== undefined ? { line } : {}) };
          }),
        });
      },
    }),

    // 6. Find References
    def<{ file?: string; line?: number; column?: number; symbol?: string; limit?: number }>('openphp_find_references', {
      annotations: { title: 'Find PHP References', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          symbol: { type: 'string' },
          total: { type: 'integer' },
          returned: { type: 'integer' },
          references: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                file: { type: 'string' },
                line: { type: 'integer' },
                access: { type: 'string' },
                snippet: { type: 'string' },
              },
              required: ['file', 'line', 'access', 'snippet'],
            },
          },
        },
        required: ['symbol', 'total', 'returned', 'references'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Finding PHP references for {0}', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async run(input, token) {
        const resolved = await resolveTarget(workspace, input);
        if (!resolved) {
          return fail('Could not resolve target symbol. Provide either `symbol` (FQN or Class::member) or `file` + `line` (+ optional `column`).');
        }
        const { sym } = resolved;
        const limit = Math.max(1, Math.min(input.limit ?? 50, 200));
        const target = { kind: sym.kind, syms: [sym], start: sym.nameStart, end: sym.nameEnd };
        const hits: string[] = [];
        const structuredRefs: { file: string; line: number; access: 'read' | 'write'; snippet: string }[] = [];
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
          const file = relPath(doc.uri);
          for (const ref of refs) {
            total++;
            if (hits.length < limit) {
              const lineIdx = lineAtOffset(starts, ref.start);
              const snippet = lineTextAt(doc, lineIdx).trim().slice(0, 120);
              const access: 'read' | 'write' = ref.write ? 'write' : 'read';
              hits.push(`- ${file}:${lineIdx + 1} [${access}] \`${snippet}\``);
              structuredRefs.push({ file, line: lineIdx + 1, access, snippet });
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

        const sig = formatSymbolSignature(sym);
        const header = `References to ${sig} (${hits.length} of ${total}):`;
        return ok(hits.length > 0 ? `${header}\n${hits.join('\n')}` : `${header}\n(no references found)`, {
          symbol: sig, total, returned: structuredRefs.length, references: structuredRefs,
        });
      },
    }),

    // 7. Call Hierarchy
    def<{ file?: string; line?: number; column?: number; symbol?: string; direction?: 'incoming' | 'outgoing' | 'both'; limit?: number }>('openphp_call_hierarchy', {
      annotations: { title: 'PHP Call Hierarchy', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          target: { type: 'string' },
          incoming: {
            type: 'array',
            items: {
              type: 'object',
              properties: { caller: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' } },
              required: ['caller', 'file', 'line'],
            },
          },
          outgoing: {
            type: 'array',
            items: {
              type: 'object',
              properties: { callee: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' } },
              required: ['callee', 'file', 'line'],
            },
          },
        },
        required: ['target', 'incoming', 'outgoing'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Computing PHP call hierarchy for {0}', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async run(input, token) {
        const resolved = await resolveTarget(workspace, input);
        if (!resolved || (resolved.sym.kind !== 'function' && resolved.sym.kind !== 'method')) {
          return fail('Could not resolve a PHP function or method. Provide `symbol` (e.g. `App\\Service::method`) or `file` + `line`.');
        }
        const { sym } = resolved;
        const direction = input.direction ?? 'both';
        const limit = Math.max(1, Math.min(input.limit ?? 40, 150));
        const lines: string[] = [`Target: ${formatSymLocation(workspace, sym).slice(2)}`];
        const structuredIncoming: { caller: string; file: string; line: number }[] = [];
        const structuredOutgoing: { callee: string; file: string; line: number }[] = [];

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
              const file = relPath(doc.uri);
              for (const call of calls) {
                if (incoming.length >= limit) {
                  stop.cancel();
                  return;
                }
                const lineNo = lineAtOffset(starts, call.span.start) + 1;
                const caller = call.from ? formatSymbolSignature(call.from) : '(top-level)';
                incoming.push(`- ${caller} at ${file}:${lineNo}`);
                structuredIncoming.push({ caller, file, line: lineNo });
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
          const declDoc = resolved.doc?.uri === sym.uri ? resolved.doc : await workspace.docAt(sym.uri, false);
          if (declDoc) {
            const calls = service.callsFrom(declDoc, sym);
            if (calls.length > 0) {
              const starts = lineStartsFor(declDoc);
              const file = relPath(declDoc.uri);
              for (const call of calls) {
                if (outgoing.length >= limit) {
                  break;
                }
                const lineNo = lineAtOffset(starts, call.span.start) + 1;
                const callee = formatSymbolSignature(call.to);
                outgoing.push(`- ${callee} (called at ${file}:${lineNo})`);
                structuredOutgoing.push({ callee, file, line: lineNo });
              }
            }
          }
          lines.push(`\nOutgoing calls (${outgoing.length}):`);
          lines.push(...(outgoing.length > 0 ? outgoing : ['- (none)']));
        }

        return ok(lines.join('\n'), {
          target: formatSymbolSignature(sym),
          incoming: structuredIncoming,
          outgoing: structuredOutgoing,
        });
      },
    }),

    // 8. Dependencies (class/file outgoing dependencies and incoming dependants)
    def<{ file?: string; className?: string; direction?: 'outgoing' | 'incoming' | 'both'; includeVendor?: boolean; limit?: number }>('openphp_dependencies', {
      annotations: { title: 'PHP Dependencies', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          target: { type: 'string' },
          dependsOn: {
            type: 'array',
            items: {
              type: 'object',
              properties: { fqn: { type: 'string' }, kind: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' } },
              required: ['fqn', 'kind', 'file'],
            },
          },
          dependedOnBy: {
            type: 'array',
            items: {
              type: 'object',
              properties: { symbol: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' } },
              required: ['symbol', 'file', 'line'],
            },
          },
        },
        required: ['target', 'dependsOn', 'dependedOnBy'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Inspecting PHP dependencies for {0}', input.className ?? input.file ?? ''),
      }),
      async run(input, token) {
        const direction = input.direction ?? 'both';
        const includeVendor = input.includeVendor ?? false;
        const limit = Math.max(1, Math.min(input.limit ?? 50, 200));
        let doc: Doc | undefined;
        let targetSyms: Sym[] = [];
        let span: { start: number; end: number };
        let except: Sym | undefined;
        let label: string;

        if (input.className) {
          const clean = input.className.trim().replace(/^\\/, '');
          const exact = index.lookup('class', clean)[0]
            ?? findSymbols(index, clean, { includeVendor: true, includeStubs: false, isStub: (u) => workspace.isStub(u), limit: 1 })[0];
          if (!exact) {
            return fail(`Symbol "${input.className}" not found in index.`);
          }
          doc = await workspace.docAt(exact.uri, false);
          if (!doc) {
            return fail(`Could not read declaring file for "${input.className}".`);
          }
          targetSyms = [exact];
          span = { start: exact.start, end: exact.end };
          except = exact;
          label = formatSymLocation(workspace, exact).slice(2);
        } else if (input.file) {
          const loaded = await resolvePhpDoc(workspace, input.file);
          if ('error' in loaded) {
            return fail(loaded.error);
          }
          doc = loaded.doc;
          targetSyms = doc.info.symbols.filter((s) => !s.container && !s.generated);
          span = { start: 0, end: doc.src.length };
          label = relPath(loaded.uri);
        } else {
          return fail('Provide either `className` or `file`.');
        }

        const lines: string[] = [`Target: ${label}`];
        const structuredDependsOn: { fqn: string; kind: string; file: string; line?: number }[] = [];
        const structuredDependedOnBy: { symbol: string; file: string; line: number }[] = [];

        if (direction === 'outgoing' || direction === 'both') {
          const depsFound = service.dependencies(doc, span, except).filter((s) => {
            if (workspace.isStub(s.uri)) {
              return false;
            }
            if (!includeVendor && /(?:^|\/)vendor\//i.test(s.uri)) {
              return false;
            }
            return true;
          });
          lines.push(`\nDepends on (${Math.min(depsFound.length, limit)} of ${depsFound.length}):`);
          if (depsFound.length === 0) {
            lines.push('- (none)');
          } else {
            for (const dep of depsFound.slice(0, limit)) {
              lines.push(formatSymLocation(workspace, dep));
              const line = lineOfUri(workspace, dep.uri, dep.nameStart);
              structuredDependsOn.push({ fqn: dep.fqn, kind: dep.kind, file: relPath(dep.uri), ...(line !== undefined ? { line } : {}) });
            }
          }
        }

        if ((direction === 'incoming' || direction === 'both') && !token.isCancellationRequested) {
          const incoming: string[] = [];
          const seen = new Set<string>();
          if (targetSyms.length > 0) {
            const names = [...new Set(targetSyms.map((s) => s.name))];
            const resolvedTarget = { syms: targetSyms, start: targetSyms[0].nameStart, end: targetSyms[0].nameEnd };
            const stop = new vscode.CancellationTokenSource();
            const link = token.onCancellationRequested(() => stop.cancel());
            try {
              await workspace.eachMentioning(names, stop.token, (otherDoc) => {
                if (stop.token.isCancellationRequested) {
                  return;
                }
                if (!includeVendor && /(?:^|\/)vendor\//i.test(otherDoc.uri)) {
                  return;
                }
                const found = service.dependants(otherDoc, resolvedTarget);
                if (found.length === 0) {
                  return;
                }
                const starts = lineStartsFor(otherDoc);
                const file = relPath(otherDoc.uri);
                for (const dep of found) {
                  const dedupKey = dep.from ? `${dep.from.uri}:${dep.from.fqn}` : otherDoc.uri;
                  if (seen.has(dedupKey)) {
                    continue;
                  }
                  seen.add(dedupKey);
                  const lineNo = lineAtOffset(starts, dep.span.start) + 1;
                  const who = dep.from ? formatSymbolSignature(dep.from) : '(top-level)';
                  incoming.push(`- ${who} (${file}:${lineNo})`);
                  structuredDependedOnBy.push({ symbol: who, file, line: lineNo });
                  if (incoming.length >= limit) {
                    stop.cancel();
                    return;
                  }
                }
              }, false);
            } finally {
              link.dispose();
              stop.dispose();
            }
          }
          lines.push(`\nDepended on by (${incoming.length}):`);
          lines.push(...(incoming.length > 0 ? incoming : ['- (none)']));
        }

        return ok(lines.join('\n'), {
          target: label,
          dependsOn: structuredDependsOn,
          dependedOnBy: structuredDependedOnBy,
        });
      },
    }),

    // 9. Inspect Type
    def<{ file?: string; line?: number; column?: number; className?: string; includeInherited?: boolean; limit?: number }>('openphp_inspect_type', {
      annotations: { title: 'Inspect PHP Type', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Inspecting PHP type for {0}', input.className ?? `${input.file ?? ''}:${input.line ?? ''}`),
      }),
      async run(input) {
        let doc: Doc | undefined;
        let offset: number | undefined;
        if (input.file && input.line !== undefined) {
          const loaded = await resolvePhpDoc(workspace, input.file);
          if ('error' in loaded) {
            return fail(loaded.error);
          }
          doc = loaded.doc;
          offset = offsetAtLineCol(doc, input.line, input.column ?? 1);
        }
        const info = inspectType(service, { doc, offset, fqn: input.className }, {
          includeInherited: input.includeInherited,
          limit: input.limit,
        });
        if (!info) {
          return ok('Could not resolve type information at the given location or class name.');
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
        return ok(lines.join('\n'));
      },
    }),

    // 10. Diagnostics (flushed, cross-file, includes external analyzers)
    def<{ files?: string[]; includeExternal?: boolean; maxFiles?: number }>('openphp_diagnostics', {
      annotations: { title: 'PHP Diagnostics', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          checkedFiles: { type: 'integer' },
          totalProblems: { type: 'integer' },
          diagnostics: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                file: { type: 'string' },
                line: { type: 'integer' },
                column: { type: 'integer' },
                severity: { type: 'string' },
                source: { type: 'string' },
                code: { type: 'string' },
                message: { type: 'string' },
              },
              required: ['file', 'line', 'column', 'severity', 'message'],
            },
          },
        },
        required: ['checkedFiles', 'totalProblems', 'diagnostics'],
      },
      prepareInvocation: () => ({ invocationMessage: vscode.l10n.t('Checking PHP diagnostics') }),
      async run(input, token) {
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

        const lines: string[] = [];
        const structuredDiags: { file: string; line: number; column: number; severity: string; source?: string; code?: string; message: string }[] = [];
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
          lines.push(...formatDiagnosticsBlock(uri, all));
          const fileRel = relPath(uri);
          for (const d of all) {
            const code = typeof d.code === 'object' && d.code !== null ? String(d.code.value) : d.code !== undefined ? String(d.code) : undefined;
            structuredDiags.push({
              file: fileRel,
              line: d.range.start.line + 1,
              column: d.range.start.character + 1,
              severity: sevLabel(d.severity),
              ...(d.source ? { source: d.source } : {}),
              ...(code ? { code } : {}),
              message: d.message,
            });
          }
        }

        const warnUnresolved = unresolved.length > 0 ? `\nUnresolved path(s): ${unresolved.join(', ')}` : '';
        const structured = { checkedFiles: uris.length, totalProblems, diagnostics: structuredDiags };
        if (totalProblems === 0) {
          return ok(`No diagnostics found across ${uris.length} checked file(s).${warnUnresolved}`, structured);
        }
        return ok(`Found ${totalProblems} diagnostic(s) across ${uris.length} checked file(s):${lines.join('\n')}${warnUnresolved}`, structured);
      },
    }),

    // 11. External Analyzers on demand (PHPStan, Psalm, PHP_CodeSniffer)
    def<{ files?: string[]; tools?: ('phpstan' | 'psalm' | 'phpcs')[] }>('openphp_analyse', {
      trusted: true,
      annotations: { title: 'Run PHP Analyzers', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          analyzers: {
            type: 'array',
            items: {
              type: 'object',
              properties: { tool: { type: 'string' }, folder: { type: 'string' }, count: { type: ['integer', 'null'] } },
              required: ['tool', 'folder', 'count'],
            },
          },
          totalProblems: { type: 'integer' },
          diagnostics: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                file: { type: 'string' },
                line: { type: 'integer' },
                column: { type: 'integer' },
                severity: { type: 'string' },
                source: { type: 'string' },
                code: { type: 'string' },
                message: { type: 'string' },
              },
              required: ['file', 'line', 'column', 'severity', 'message'],
            },
          },
        },
        required: ['analyzers', 'totalProblems', 'diagnostics'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Running external PHP analyzers'),
        confirmationMessages: {
          title: vscode.l10n.t('Run PHP analyzers with OpenPHP'),
          message: new vscode.MarkdownString(
            input.files && input.files.length > 0
              ? vscode.l10n.t('Run configured PHP analyzers (PHPStan/Psalm/PHPCS) on {0} file(s)?', String(input.files.length))
              : vscode.l10n.t('Run configured PHP analyzers (PHPStan/Psalm/PHPCS) across the workspace?'),
          ),
        },
      }),
      async run(input) {
        const unresolved: string[] = [];
        let uris: vscode.Uri[] | undefined;
        if (input.files && input.files.length > 0) {
          uris = [];
          for (const raw of input.files.slice(0, 100)) {
            const uri = resolveFileUri(workspace, raw);
            if (uri) {
              uris.push(uri);
            } else {
              unresolved.push(raw);
            }
          }
          if (uris.length === 0) {
            return fail(`No valid workspace files resolved from: ${unresolved.join(', ')}`);
          }
        }
        const results = await tools.analyseFiles(uris, input.tools);
        if (results.length === 0) {
          return ok(`No configured external analyzers (PHPStan, Psalm, or PHP_CodeSniffer) were found in the workspace.${dirtyPhpWarning()}`, {
            analyzers: [], totalProblems: 0, diagnostics: [],
          });
        }
        const ranSources = new Set(results.map((r) => r.tool));
        const summary = results.map((r) =>
          `${r.tool} (${r.folder}): ${r.count === undefined ? 'failed (see OpenPHP log)' : `${r.count} problem(s)`}`);
        const lines: string[] = [`Analyzers finished: ${summary.join('; ')}`];
        const targetEntries: [vscode.Uri, readonly vscode.Diagnostic[]][] = uris
          ? uris.map((u) => [u, vscode.languages.getDiagnostics(u).filter((d) => d.source && ranSources.has(d.source))])
          : vscode.languages.getDiagnostics()
            .map(([u, list]): [vscode.Uri, vscode.Diagnostic[]] => [u, list.filter((d) => d.source && ranSources.has(d.source))])
            .filter(([, list]) => list.length > 0);
        const structuredDiags: { file: string; line: number; column: number; severity: string; source?: string; code?: string; message: string }[] = [];
        for (const [uri, list] of targetEntries) {
          if (list.length > 0) {
            lines.push(...formatDiagnosticsBlock(uri, list));
            const fileRel = relPath(uri);
            for (const d of list) {
              const code = typeof d.code === 'object' && d.code !== null ? String(d.code.value) : d.code !== undefined ? String(d.code) : undefined;
              structuredDiags.push({
                file: fileRel,
                line: d.range.start.line + 1,
                column: d.range.start.character + 1,
                severity: sevLabel(d.severity),
                ...(d.source ? { source: d.source } : {}),
                ...(code ? { code } : {}),
                message: d.message,
              });
            }
          }
        }
        if (unresolved.length > 0) {
          lines.push(`\nUnresolved path(s): ${unresolved.join(', ')}`);
        }
        const dirtyNote = dirtyPhpWarning();
        if (dirtyNote) {
          lines.push(dirtyNote);
        }
        return ok(lines.join('\n'), {
          analyzers: results.map((r) => ({ tool: r.tool, folder: r.folder, count: r.count ?? null })),
          totalProblems: structuredDiags.length,
          diagnostics: structuredDiags,
        });
      },
    }),

    // 12. Framework Map
    def<{ kind?: KeyKind | 'magento-preference' | 'magento-plugin' | 'all'; query?: string; limit?: number }>('openphp_framework_map', {
      annotations: { title: 'PHP Framework Map', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Querying PHP framework map ({0})', input.kind ?? 'all'),
      }),
      async run(input) {
        const entries = frameworkMap(index, { kind: input.kind, query: input.query, limit: input.limit });
        if (entries.length === 0) {
          return ok(`No framework entries found (kind=${input.kind ?? 'all'}${input.query ? `, query="${input.query}"` : ''}).`);
        }
        const lines = [`Found ${entries.length} framework entry/entries:`];
        for (const e of entries) {
          const line = e.span ? lineOfUri(workspace, e.uri, e.span.start) : undefined;
          lines.push(`- [${e.kind}] ${e.name}: ${e.detail} (${relPath(e.uri)}${line ? `:${line}` : ''})`);
        }
        return ok(lines.join('\n'));
      },
    }),

    // 13. Profile Summary
    def<{ path?: string; sortBy?: 'inclusive' | 'self'; limit?: number; filter?: string }>('openphp_profile_summary', {
      ready: false,
      annotations: { title: 'Xdebug Profile Summary', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      prepareInvocation: () => ({ invocationMessage: vscode.l10n.t('Summarizing Xdebug profile') }),
      async run(input) {
        let profile = profiler.current()?.profile;
        if (input.path) {
          const uri = resolveFileUri(workspace, input.path, { allowProfilesDir: true });
          if (!uri) {
            return fail(`Could not resolve profile path "${input.path}" inside the workspace or profile directory.`);
          }
          try {
            profile = await profiler.read(uri);
          } catch (error) {
            return fail(`Could not read Xdebug profile "${input.path}": ${(error as Error).message}`);
          }
        }
        if (!profile) {
          return ok('No Xdebug profile is currently open. Pass `path` to a cachegrind.out file or open a profile in OpenPHP first.');
        }
        return ok(formatProfileSummary(profile, { sortBy: input.sortBy, limit: input.limit, filter: input.filter }));
      },
    }),

    // 14. Run Tests (workspace-trusted)
    def<{ ids?: string[]; mode?: 'run' | 'coverage' }>('openphp_run_tests', {
      trusted: true,
      annotations: { title: 'Run PHP Tests', readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          passed: { type: 'integer' },
          failed: { type: 'integer' },
          skipped: { type: 'integer' },
          errored: { type: 'integer' },
        },
        required: ['total', 'passed', 'failed', 'skipped', 'errored'],
      },
      prepareInvocation: (input) => ({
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
      async run(input, token) {
        const normalizedIds = input.ids && input.ids.length > 0
          ? input.ids.map((id) => id.trim().replace(/^\\/, '')).filter(Boolean)
          : undefined;
        const details = await testing.runDetailed(normalizedIds?.length ? normalizedIds : undefined, input.mode ?? 'run', token);
        if (details.size === 0) {
          const known = testing.listIds();
          return ok(`No tests ran. Discovered test suites (${known.length}): ${known.slice(0, 20).join(', ') || '(none)'}`, {
            total: 0, passed: 0, failed: 0, skipped: 0, errored: 0,
          });
        }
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
        const dirtyNote = dirtyPhpWarning();
        if (dirtyNote) {
          lines.push(dirtyNote);
        }
        return ok(lines.join('\n'), { total, ...counts });
      },
    }),

    // 15. Dedicated Rename (symbols, local variables, classes + PSR-4 files, or namespaces)
    def<{ symbol?: string; file?: string; line?: number; column?: number; newName: string; dryRun?: boolean; save?: boolean }>('openphp_rename', {
      trusted: true,
      annotations: { title: 'Rename PHP Symbol', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          dryRun: { type: 'boolean' },
          applied: { type: 'boolean' },
          newName: { type: 'string' },
          filesAffected: { type: 'integer' },
          editsCount: { type: 'integer' },
          files: { type: 'array', items: { type: 'string' } },
          renamedFile: {
            type: 'object',
            properties: { from: { type: 'string' }, to: { type: 'string' } },
            required: ['from', 'to'],
          },
        },
        required: ['dryRun', 'applied', 'newName', 'filesAffected', 'editsCount', 'files'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Renaming PHP symbol to {0}', input.newName),
        confirmationMessages: input.dryRun ? undefined : {
          title: vscode.l10n.t('Rename PHP symbol'),
          message: new vscode.MarkdownString(
            vscode.l10n.t('Rename `{0}` to `{1}` across the workspace?', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`, input.newName),
          ),
        },
      }),
      run: (input) => performRename(input, true),
    }),

    // 16. Change Signature (declaration, overrides, and all call sites including `new Class(...)`)
    def<{
      symbol?: string;
      file?: string;
      line?: number;
      column?: number;
      parameters: string;
      callDefaults?: Record<string, string>;
      dryRun?: boolean;
      save?: boolean;
    }>('openphp_change_signature', {
      trusted: true,
      annotations: { title: 'Change PHP Signature', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          dryRun: { type: 'boolean' },
          applied: { type: 'boolean' },
          filesAffected: { type: 'integer' },
          editsCount: { type: 'integer' },
          files: { type: 'array', items: { type: 'string' } },
        },
        required: ['dryRun', 'applied', 'filesAffected', 'editsCount', 'files'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Changing PHP signature of {0}', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`),
        confirmationMessages: input.dryRun ? undefined : {
          title: vscode.l10n.t('Change PHP signature'),
          message: new vscode.MarkdownString(
            vscode.l10n.t('Update signature of `{0}` to `({1})` across all call sites?', input.symbol ?? `${input.file ?? ''}:${input.line ?? ''}`, input.parameters),
          ),
        },
      }),
      async run(input, token) {
        const resolved = await resolveTarget(workspace, input);
        if (!resolved || (resolved.sym.kind !== 'function' && resolved.sym.kind !== 'method')) {
          return fail('Could not resolve a PHP function or method. Provide `symbol` (e.g. `App\\Service::method`) or `file` + `line`.');
        }
        const { sym } = resolved;
        if (workspace.isFixed(sym.uri) || sym.generated) {
          return fail(`Cannot change signature of read-only or generated symbol ${formatSymbolSignature(sym)}.`);
        }
        const loaded = await resolvePhpDoc(workspace, sym.uri, { editable: true });
        if ('error' in loaded) {
          return fail(loaded.error);
        }
        const declDoc = loaded.doc;
        const fn = functionDeclOf(declDoc, sym);
        if (!fn) {
          return fail(`Could not locate function declaration node for ${formatSymbolSignature(sym)}.`);
        }
        const parsed = parseSignatureInput(fn, input.parameters ?? '');
        if (!parsed) {
          return fail(`Invalid PHP parameter list: "${input.parameters ?? ''}".`);
        }
        for (const param of parsed) {
          if (param.originalIndex === -1 && !param.hasDefault) {
            const rawDefault = input.callDefaults?.[param.name] ?? input.callDefaults?.[`$${param.name}`] ?? 'null';
            const expr = rawDefault.trim() || 'null';
            if (openDoc('file:///arg.php', `<?php f(${expr});`).errors.length > 0) {
              return fail(`Invalid PHP default call expression "${expr}" for new required parameter $${param.name}.`);
            }
            param.callDefault = expr;
          }
        }
        const callDocs: Doc[] = [declDoc];
        const seen = new Set<string>([declDoc.uri]);
        await workspace.eachMentioning(callNames(index, sym), token, (other) => {
          if (!seen.has(other.uri) && !workspace.isFixed(other.uri)) {
            seen.add(other.uri);
            callDocs.push(other);
          }
        }, false);
        if (token.isCancellationRequested) {
          return fail('Signature change was cancelled.');
        }
        const snap = snapshotOpenVersions(callDocs.map((d) => vscode.Uri.parse(d.uri)));
        const allEdits = changeSignatureEdits(service, declDoc, fn, sym, parsed, callDocs);
        if (allEdits.length === 0) {
          return ok('No signature changes needed.', { dryRun: Boolean(input.dryRun), applied: false, filesAffected: 0, editsCount: 0, files: [] });
        }
        const wsEdit = new vscode.WorkspaceEdit();
        for (const file of allEdits) {
          const fileUri = vscode.Uri.parse(file.uri);
          const fileDoc = callDocs.find((d) => d.uri === file.uri);
          if (!fileDoc) {
            continue;
          }
          for (const e of file.edits) {
            wsEdit.replace(fileUri, rangeOf(fileDoc, e), e.text);
          }
        }
        const summary = summarizeWorkspaceEdit(wsEdit);
        if (input.dryRun) {
          return ok(`Dry run: would update signature across ${summary.files} file(s) (${summary.edits} edit(s)):\n${summary.preview.join('\n')}`, {
            dryRun: true, applied: false, filesAffected: summary.files, editsCount: summary.edits, files: summary.filePaths,
          });
        }
        if (!versionsUnchanged(snap)) {
          return fail('Aborting signature change because one or more target files were modified concurrently.');
        }
        const applied = await vscode.workspace.applyEdit(wsEdit, { isRefactoring: true });
        if (applied) {
          await saveTouched(summary.uris, input.save);
        }
        return applied
          ? ok(`Updated signature across ${summary.files} file(s) (${summary.edits} edit(s)).`, {
            dryRun: false, applied: true, filesAffected: summary.files, editsCount: summary.edits, files: summary.filePaths,
          })
          : fail('Failed to apply signature changes.');
      },
    }),

    // 17. Create Class / Interface / Trait / Enum / Test (PSR-4 aware)
    def<{ fqn?: string; folder?: string; name?: string; kind?: ClassKind | 'test'; overwrite?: boolean }>('openphp_create_class', {
      trusted: true,
      annotations: { title: 'Create PHP Class File', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          fqn: { type: 'string' },
          file: { type: 'string' },
        },
        required: ['kind', 'fqn', 'file'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Creating PHP {0} {1}', input.kind ?? 'class', input.fqn ?? input.name ?? ''),
        confirmationMessages: {
          title: vscode.l10n.t('Create PHP file'),
          message: new vscode.MarkdownString(
            vscode.l10n.t('Create PHP `{0}` file for `{1}`?', input.kind ?? 'class', input.fqn ?? `${input.folder ?? ''}/${input.name ?? ''}`),
          ),
        },
      }),
      async run(input) {
        const kind = input.kind ?? 'class';
        if (!['class', 'interface', 'trait', 'enum', 'test'].includes(kind)) {
          return fail(`Unsupported kind "${String(kind)}". Expected class, interface, trait, enum, or test.`);
        }
        let targetUri: vscode.Uri | undefined;
        let namespace: string | undefined;
        let shortName: string;
        let rootFolder: vscode.WorkspaceFolder | undefined;

        if (input.fqn) {
          const clean = input.fqn.trim().replace(/^\\/, '');
          const cut = clean.lastIndexOf('\\');
          shortName = cut >= 0 ? clean.slice(cut + 1) : clean;
          namespace = cut >= 0 ? clean.slice(0, cut) : undefined;
          if (!PHP_IDENT.test(shortName) || (namespace && !PHP_NAMESPACE.test(namespace))) {
            return fail(`Invalid PHP class FQN "${input.fqn}".`);
          }
          for (const folder of vscode.workspace.workspaceFolders ?? []) {
            const dir = await folderOf(folder.uri, namespace ?? '');
            if (dir) {
              targetUri = vscode.Uri.joinPath(dir, `${shortName}.php`);
              rootFolder = folder;
              break;
            }
          }
          if (!targetUri) {
            return fail(`No PSR-4 autoload mapping in composer.json matches "${clean}". Provide \`folder\` and \`name\` explicitly.`);
          }
        } else if (input.folder && input.name) {
          shortName = input.name.trim().replace(/\.php$/i, '');
          if (!PHP_IDENT.test(shortName)) {
            return fail(`Invalid PHP identifier "${input.name}".`);
          }
          const dir = resolveFileUri(workspace, input.folder);
          if (!dir) {
            return fail(`Could not resolve workspace folder path "${input.folder}".`);
          }
          targetUri = vscode.Uri.joinPath(dir, `${shortName}.php`);
          rootFolder = vscode.workspace.getWorkspaceFolder(targetUri);
          namespace = await namespaceOf(dir);
        } else {
          return fail('Provide either `fqn` (e.g. `App\\Service\\Billing`) or `folder` + `name`.');
        }

        if (isProtectedWritePath(targetUri) || (targetUri.scheme === 'file' && !(vscode.workspace.workspaceFolders ?? []).some((f) => isWithinDir(targetUri!.fsPath, f.uri.fsPath)))) {
          return fail(`Refused to create file outside the workspace or in a protected folder: "${targetUri.fsPath}".`);
        }

        const alreadyExists = await Promise.resolve(vscode.workspace.fs.stat(targetUri)).then(() => true, () => false);
        if (alreadyExists && !input.overwrite) {
          return fail(`File "${relPath(targetUri)}" already exists. Pass \`overwrite: true\` to replace it.`);
        }

        let source: string;
        if (kind === 'test') {
          const root = rootFolder?.uri ?? vscode.Uri.joinPath(targetUri, '..');
          const hasPest = await Promise.resolve(vscode.workspace.fs.stat(vscode.Uri.joinPath(root, 'tests', 'Pest.php'))).then(() => true, () => false)
            || await Promise.resolve(vscode.workspace.fs.stat(vscode.Uri.joinPath(root, 'vendor', 'pestphp', 'pest'))).then(() => true, () => false);
          source = testSource(shortName, namespace, hasPest);
        } else {
          source = classSource(kind, shortName, namespace);
        }
        await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(targetUri, '..'));
        const existingOpen = vscode.workspace.textDocuments.find((d) => d.uri.toString() === targetUri!.toString());
        if (existingOpen && alreadyExists) {
          const replace = new vscode.WorkspaceEdit();
          replace.replace(targetUri, new vscode.Range(new vscode.Position(0, 0), existingOpen.positionAt(existingOpen.getText().length)), source);
          if (!(await vscode.workspace.applyEdit(replace))) {
            return fail(`Failed to overwrite open file "${relPath(targetUri)}".`);
          }
          await existingOpen.save();
          workspace.doc(existingOpen);
        } else {
          await vscode.workspace.fs.writeFile(targetUri, new TextEncoder().encode(source));
          const document = await vscode.workspace.openTextDocument(targetUri);
          workspace.doc(document);
        }
        const fqn = namespace ? `${namespace}\\${shortName}` : shortName;
        const createdRel = relPath(targetUri);
        return ok(`Created ${kind} ${fqn} at ${createdRel}.`, { kind, fqn, file: createdRel });
      },
    }),

    // 18. Format PHP / Blade files using the configured formatter
    def<{ files: string[]; save?: boolean }>('openphp_format', {
      trusted: true,
      annotations: { title: 'Format PHP Files', readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          formatted: { type: 'array', items: { type: 'string' } },
          unchanged: { type: 'array', items: { type: 'string' } },
          skipped: { type: 'array', items: { type: 'string' } },
        },
        required: ['formatted', 'unchanged', 'skipped'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Formatting {0} PHP file(s)', String(input.files?.length ?? 0)),
        confirmationMessages: {
          title: vscode.l10n.t('Format PHP files'),
          message: new vscode.MarkdownString(vscode.l10n.t('Format {0} PHP file(s) with the configured formatter?', String(input.files?.length ?? 0))),
        },
      }),
      async run(input, token) {
        if (!Array.isArray(input.files) || input.files.length === 0) {
          return fail('`files` must be a non-empty array of workspace PHP file paths.');
        }
        const formatted: string[] = [];
        const unchanged: string[] = [];
        const skipped: string[] = [];
        for (const raw of input.files.slice(0, 50)) {
          if (token.isCancellationRequested) {
            break;
          }
          const uri = resolveFileUri(workspace, raw);
          if (!uri || !workspace.isEditable(uri) || workspace.isFixed(uri.toString()) || isProtectedWritePath(uri) || !/\.(?:php|blade\.php)$/i.test(uri.path)) {
            skipped.push(raw);
            continue;
          }
          try {
            const document = await vscode.workspace.openTextDocument(uri);
            const versionBefore = document.version;
            const edits = await providers.formatDocument(document, token);
            if (edits.length === 0) {
              unchanged.push(relPath(uri));
              continue;
            }
            if (document.version !== versionBefore) {
              skipped.push(raw);
              continue;
            }
            const wsEdit = new vscode.WorkspaceEdit();
            wsEdit.set(uri, edits);
            if (await vscode.workspace.applyEdit(wsEdit)) {
              if (input.save && document.isDirty) {
                await document.save();
              }
              formatted.push(relPath(uri));
            } else {
              skipped.push(raw);
            }
          } catch {
            skipped.push(raw);
          }
        }
        const parts: string[] = [`Formatted ${formatted.length} file(s), ${unchanged.length} unchanged${skipped.length > 0 ? `, ${skipped.length} skipped` : ''}.`];
        if (formatted.length > 0) {
          parts.push(`Formatted: ${formatted.join(', ')}`);
        }
        if (skipped.length > 0) {
          parts.push(`Skipped: ${skipped.join(', ')}`);
        }
        return ok(parts.join('\n'), { formatted, unchanged, skipped });
      },
    }),

    // 19. Code Actions (discover or apply any OpenPHP Quick Fix or Refactoring at a location)
    def<{
      mode?: 'list' | 'apply';
      file: string;
      line: number;
      column?: number;
      endLine?: number;
      endColumn?: number;
      title?: string;
      save?: boolean;
    }>('openphp_code_actions', {
      trusted: true,
      annotations: { title: 'PHP Code Actions', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      outputSchema: {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          actions: {
            type: 'array',
            items: {
              type: 'object',
              properties: { title: { type: 'string' }, kind: { type: 'string' }, preferred: { type: 'boolean' } },
              required: ['title', 'preferred'],
            },
          },
          applied: { type: 'string' },
          filesAffected: { type: 'integer' },
        },
        required: ['mode', 'actions'],
      },
      prepareInvocation: (input) => ({
        invocationMessage: input.mode === 'apply'
          ? vscode.l10n.t('Applying PHP code action in {0}', input.file)
          : vscode.l10n.t('Listing PHP code actions in {0}', input.file),
        confirmationMessages: input.mode === 'apply' ? {
          title: vscode.l10n.t('Apply PHP code action'),
          message: new vscode.MarkdownString(
            vscode.l10n.t('Apply code action `{0}` in `{1}`?', input.title ?? '(preferred)', input.file),
          ),
        } : undefined,
      }),
      async run(input) {
        const mode = input.mode ?? 'list';
        if (mode !== 'list' && mode !== 'apply') {
          return fail(`Invalid \`mode\` "${String(mode)}": expected "list" or "apply".`);
        }
        const loaded = await resolvePhpDoc(workspace, input.file, { editable: true });
        if ('error' in loaded) {
          return fail(loaded.error);
        }
        const { uri, doc } = loaded;
        const startOffset = input.column === undefined
          ? (symbolOnLine(doc, input.line)?.nameStart ?? offsetAtLineCol(doc, input.line, 1))
          : offsetAtLineCol(doc, input.line, input.column);
        const startPos = rangeOf(doc, { start: startOffset, end: startOffset }).start;
        const endPos = input.endLine !== undefined
          ? rangeOf(doc, { start: offsetAtLineCol(doc, input.endLine, input.endColumn ?? 1), end: offsetAtLineCol(doc, input.endLine, input.endColumn ?? 1) }).start
          : startPos;
        const range = new vscode.Range(startPos, endPos);
        const snap = snapshotOpenVersions([uri]);
        // Ensure OpenPHP diagnostics exist for this file before querying Quick Fixes.
        await providers.diagnoseFile(uri, false);
        const offered = (await vscode.commands.executeCommand<vscode.CodeAction[]>(
          'vscode.executeCodeActionProvider', uri, range, undefined, 20,
        )) ?? [];
        const applicable = offered.filter((a) => a && typeof a.title === 'string' && a.edit && a.edit.size > 0);
        const structuredActions = applicable.map((a) => ({
          title: a.title,
          ...(a.kind?.value ? { kind: a.kind.value } : {}),
          preferred: Boolean(a.isPreferred),
        }));
        if (mode === 'list') {
          if (applicable.length === 0) {
            return ok(`No edit-backed code actions available at ${relPath(uri)}:${input.line}.`, { mode, actions: [] });
          }
          const lines = [`Available code actions at ${relPath(uri)}:${input.line} (${applicable.length}):`];
          for (const a of structuredActions) {
            lines.push(`- ${a.title}${a.kind ? ` [${a.kind}]` : ''}${a.preferred ? ' (preferred)' : ''}`);
          }
          return ok(lines.join('\n'), { mode, actions: structuredActions });
        }
        const query = input.title?.trim().toLowerCase();
        const chosen = query
          ? applicable.find((a) => a.title.toLowerCase() === query)
            ?? applicable.find((a) => a.title.toLowerCase().includes(query))
          : applicable.find((a) => a.isPreferred) ?? applicable[0];
        if (!chosen?.edit) {
          return fail(`No matching code action${input.title ? ` "${input.title}"` : ''} available at ${relPath(uri)}:${input.line}.`);
        }
        if (!versionsUnchanged(snap)) {
          return fail(`Aborting code action "${chosen.title}" because ${relPath(uri)} was modified concurrently.`);
        }
        const summary = summarizeWorkspaceEdit(chosen.edit);
        const applied = await vscode.workspace.applyEdit(chosen.edit, { isRefactoring: true });
        if (!applied) {
          return fail(`Failed to apply code action "${chosen.title}".`);
        }
        await saveTouched(summary.uris, input.save);
        return ok(`Applied "${chosen.title}" across ${summary.files} file(s) (${summary.edits} edit(s)).`, {
          mode, actions: structuredActions, applied: chosen.title, filesAffected: summary.files,
        });
      },
    }),

    // 20. Refactor (workspace-trusted, deterministic AST edits)
    def<{
      action: 'organize_imports' | 'import_missing_classes' | 'rename_symbol' | 'move_namespace' | 'implement_interface' | 'add_return_type';
      file: string;
      line?: number;
      column?: number;
      newName?: string;
      namespace?: string;
      save?: boolean;
    }>('openphp_refactor', {
      trusted: true,
      annotations: { title: 'Apply PHP Refactor', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      prepareInvocation: (input) => ({
        invocationMessage: vscode.l10n.t('Applying PHP refactor {0} on {1}', input.action, input.file),
        confirmationMessages: {
          title: vscode.l10n.t('Apply OpenPHP refactor'),
          message: new vscode.MarkdownString(vscode.l10n.t('Apply `{0}` to `{1}`?', input.action, input.file)),
        },
      }),
      async run(input) {
        if (input.action === 'rename_symbol') {
          if (input.line === undefined || !input.newName) {
            return fail('`line` and `newName` are required for `rename_symbol`.');
          }
          return performRename(input, false);
        }
        const loaded = await resolvePhpDoc(workspace, input.file, { editable: true });
        if ('error' in loaded) {
          return fail(loaded.error);
        }
        const { uri, doc } = loaded;
        const snap = snapshotOpenVersions([uri]);

        const applyEdits = async (edits: { start: number; end: number; text: string }[]): Promise<McpToolCallResult> => {
          if (edits.length === 0) {
            return ok(`No edits needed for ${input.action} on ${relPath(uri)}.`);
          }
          if (!versionsUnchanged(snap)) {
            return fail(`Aborting ${input.action} because ${relPath(uri)} was modified concurrently.`);
          }
          const wsEdit = new vscode.WorkspaceEdit();
          wsEdit.set(uri, edits.map((e) => vscode.TextEdit.replace(rangeOf(doc, e), e.text)));
          const applied = await vscode.workspace.applyEdit(wsEdit);
          if (applied) {
            await saveTouched([uri], input.save);
          }
          return applied
            ? ok(`Applied ${input.action} (${edits.length} edit(s)) to ${relPath(uri)}.`)
            : fail(`Failed to apply ${input.action} to ${relPath(uri)}.`);
        };

        switch (input.action) {
          case 'organize_imports':
            return applyEdits(organizeImports(doc));
          case 'import_missing_classes': {
            const act = importMissingClasses(service, doc, 1);
            return act ? applyEdits(act.edits) : ok(`No unambiguous missing classes to import in ${relPath(uri)}.`);
          }
          case 'move_namespace': {
            const ns = input.namespace?.trim().replace(/^\\/, '') ?? '';
            if (!ns || !PHP_NAMESPACE.test(ns)) {
              return fail(`Invalid or missing PHP namespace "${input.namespace ?? ''}" for \`move_namespace\`.`);
            }
            const edit = await namespaceFix(workspace, uri, ns);
            if (!edit) {
              return fail(`Could not compute namespace move for ${relPath(uri)} to ${ns}.`);
            }
            if (!versionsUnchanged(snap)) {
              return fail(`Aborting move_namespace because ${relPath(uri)} was modified concurrently.`);
            }
            const applied = await vscode.workspace.applyEdit(edit);
            if (applied) {
              await saveTouched(summarizeWorkspaceEdit(edit).uris, input.save);
            }
            const fileCount = edit.entries().length;
            return applied ? ok(`Moved namespace to ${ns} across ${fileCount} file(s).`) : fail('Failed to apply namespace move.');
          }
          case 'implement_interface':
          case 'add_return_type': {
            if (input.line === undefined) {
              return fail(`\`line\` is required for \`${input.action}\`.`);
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
              return ok(`No "${input.action}" quick fix available at ${relPath(uri)}:${input.line}.`);
            }
            return applyEdits(match.edits);
          }
        }
      },
    }),
  ];

  const byName = new Map(catalog.map((tool) => [tool.name, tool]));

  const callTool = async (
    name: string,
    input: Record<string, unknown>,
    token: vscode.CancellationToken,
  ): Promise<McpToolCallResult> => {
    const tool = byName.get(name);
    if (!tool) {
      return fail(`Unknown OpenPHP tool: ${name}`);
    }
    if (tool.trusted && !vscode.workspace.isTrusted) {
      return fail('This OpenPHP action requires a trusted workspace.');
    }
    if (tool.ready !== false) {
      await workspace.ready;
      workspace.flush();
    }
    return tool.run(input, token);
  };

  const resources: McpResourceDef[] = [
    {
      uri: 'openphp://project/context',
      name: 'project_context',
      title: 'OpenPHP Project Context',
      description: 'Live target PHP version, Composer PSR-4 roots, detected frameworks/tools, and workspace index stats.',
      mimeType: 'text/markdown',
    },
    {
      uri: 'openphp://diagnostics/workspace',
      name: 'workspace_diagnostics',
      title: 'OpenPHP Workspace Diagnostics',
      description: 'Flushed cross-file OpenPHP diagnostics and external analyzer problems (PHPStan, Psalm, PHPCS).',
      mimeType: 'text/markdown',
    },
    {
      uri: 'openphp://profile/latest',
      name: 'latest_profile',
      title: 'OpenPHP Latest Xdebug Profile',
      description: 'Hotspot summary of the currently open Xdebug Cachegrind profile.',
      mimeType: 'text/markdown',
    },
  ];

  const resourceTemplates: McpResourceTemplateDef[] = [
    {
      uriTemplate: 'openphp://symbol/{fqn}',
      name: 'symbol_source',
      title: 'PHP Symbol Source',
      description: 'Declaration source code and PHPDoc for a PHP class, method, function, property, or constant (including vendor, PHAR, and PHP stubs).',
      mimeType: 'text/x-php',
    },
  ];

  const prompts: McpPromptDef[] = [
    {
      name: 'php_diagnose_and_fix',
      title: 'Diagnose and Fix PHP Issues',
      description: 'Loads live OpenPHP and external analyzer diagnostics and guides an end-to-end verified fix.',
      arguments: [
        { name: 'file', description: 'Optional workspace PHP file path to focus on (defaults to open editors/project).', required: false },
      ],
    },
    {
      name: 'php_refactor_plan',
      title: 'Plan Safe PHP Refactor',
      description: 'Preloads a symbol definition, references, dependencies, and type hierarchy before refactoring.',
      arguments: [
        { name: 'symbol', description: 'Fully qualified PHP symbol name or Class::method to plan refactoring for.', required: true },
      ],
    },
    {
      name: 'php_code_review',
      title: 'Review PHP File',
      description: 'Preloads a PHP file outline, live diagnostics, dependencies, and project PHP version for review.',
      arguments: [
        { name: 'file', description: 'Workspace PHP file path to review.', required: true },
      ],
    },
    {
      name: 'php_write_tests',
      title: 'Write PHPUnit or Pest Tests',
      description: 'Preloads target symbol source, dependencies, and project test runner setup to write and run tests.',
      arguments: [
        { name: 'symbol', description: 'Fully qualified PHP class or method to write tests for.', required: true },
      ],
    },
  ];

  const readResource = async (uri: string, token: vscode.CancellationToken): Promise<McpResourceContent | undefined> => {
    if (uri === 'openphp://project/context') {
      const res = await callTool('openphp_project_context', {}, token);
      return { uri, mimeType: 'text/markdown', text: res.text };
    }
    if (uri === 'openphp://diagnostics/workspace') {
      const res = await callTool('openphp_diagnostics', {}, token);
      return { uri, mimeType: 'text/markdown', text: res.text };
    }
    if (uri === 'openphp://profile/latest') {
      const res = await callTool('openphp_profile_summary', {}, token);
      return { uri, mimeType: 'text/markdown', text: res.text };
    }
    if (uri.startsWith('openphp://symbol/')) {
      let fqn: string;
      try {
        fqn = decodeURIComponent(uri.slice('openphp://symbol/'.length)).trim();
      } catch {
        return undefined;
      }
      if (!fqn) {
        return undefined;
      }
      const res = await callTool('openphp_read_symbol', { symbol: fqn }, token);
      if (res.isError) {
        return undefined;
      }
      return { uri, mimeType: 'text/x-php', text: res.text };
    }
    return undefined;
  };

  const getPrompt = async (
    name: string,
    args: Record<string, string>,
    token: vscode.CancellationToken,
  ): Promise<McpPromptResult | undefined> => {
    switch (name) {
      case 'php_diagnose_and_fix': {
        const file = args.file?.trim();
        const [ctx, diags] = await Promise.all([
          callTool('openphp_project_context', {}, token),
          callTool('openphp_diagnostics', file ? { files: [file] } : {}, token),
        ]);
        return {
          description: file ? `Diagnose and fix PHP issues in ${file}` : 'Diagnose and fix PHP workspace issues',
          messages: [{
            role: 'user',
            content: {
              type: 'text',
              text: [
                'Fix the PHP diagnostics below cleanly at their root cause, preserving compatibility with the target PHP version.',
                'Prefer deterministic OpenPHP tools (`openphp_refactor`, `openphp_rename`, `openphp_change_signature`, `openphp_format`) where applicable, then re-run `openphp_diagnostics` and `openphp_run_tests` to confirm zero regressions.',
                '',
                '## Project Context',
                ctx.text,
                '',
                '## Current Diagnostics',
                diags.text,
              ].join('\n'),
            },
          }],
        };
      }
      case 'php_refactor_plan': {
        const symbol = args.symbol?.trim();
        if (!symbol) {
          return undefined;
        }
        const [src, refs, deps] = await Promise.all([
          callTool('openphp_read_symbol', { symbol }, token),
          callTool('openphp_find_references', { symbol, limit: 50 }, token),
          callTool('openphp_dependencies', { className: symbol.split('::')[0], limit: 40 }, token),
        ]);
        return {
          description: `Refactor impact analysis for ${symbol}`,
          messages: [{
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Analyze the blast radius and propose a safe, step-by-step refactor plan for \`${symbol}\`.`,
                'Use `openphp_rename` (with `dryRun: true` first), `openphp_change_signature`, or `openphp_refactor` for mechanical edits, and verify afterward with `openphp_diagnostics` and `openphp_run_tests`.',
                '',
                '## Target Symbol',
                src.text,
                '',
                '## Workspace References',
                refs.text,
                '',
                '## Dependencies',
                deps.text,
              ].join('\n'),
            },
          }],
        };
      }
      case 'php_code_review': {
        const file = args.file?.trim();
        if (!file) {
          return undefined;
        }
        const [ctx, outline, diags, deps] = await Promise.all([
          callTool('openphp_project_context', {}, token),
          callTool('openphp_symbol_outline', { file }, token),
          callTool('openphp_diagnostics', { files: [file] }, token),
          callTool('openphp_dependencies', { file, limit: 40 }, token),
        ]);
        return {
          description: `Review PHP file ${file}`,
          messages: [{
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Review \`${file}\` for PHP correctness, type safety, edge cases, security, and maintainability against the project's target PHP version.`,
                '',
                '## Project Context',
                ctx.text,
                '',
                '## File Outline',
                outline.text,
                '',
                '## Diagnostics',
                diags.text,
                '',
                '## Dependencies',
                deps.text,
              ].join('\n'),
            },
          }],
        };
      }
      case 'php_write_tests': {
        const symbol = args.symbol?.trim();
        if (!symbol) {
          return undefined;
        }
        const [ctx, src, deps] = await Promise.all([
          callTool('openphp_project_context', {}, token),
          callTool('openphp_read_symbol', { symbol }, token),
          callTool('openphp_dependencies', { className: symbol.split('::')[0], direction: 'outgoing', limit: 30 }, token),
        ]);
        return {
          description: `Write tests for ${symbol}`,
          messages: [{
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Write focused, thorough tests for \`${symbol}\` matching this repository's test framework (PHPUnit or Pest) and PSR-4 test namespace.`,
                'Use `openphp_create_class` (`kind: "test"`) if no test file exists yet, and verify with `openphp_run_tests`.',
                '',
                '## Project Context',
                ctx.text,
                '',
                '## Target Source',
                src.text,
                '',
                '## Outgoing Dependencies',
                deps.text,
              ].join('\n'),
            },
          }],
        };
      }
      default:
        return undefined;
    }
  };

  const complete = async (
    ref: McpCompletionRef,
    argument: { name: string; value: string },
  ): Promise<McpCompletionResult> => {
    await workspace.ready;
    workspace.flush();
    const prefix = argument.value.trim();
    if (ref.type === 'ref/resource' && ref.uri === 'openphp://symbol/{fqn}' && argument.name === 'fqn') {
      const hits = prefix
        ? findSymbols(index, prefix, { includeVendor: true, includeStubs: true, isStub: (u) => workspace.isStub(u), limit: 25 })
        : index.search('', 25, (u) => workspace.isStub(u));
      const values = [...new Set(hits.map((s) => (s.container ? `${s.container}::${s.name}` : s.fqn)))];
      return { values: values.slice(0, 25), total: values.length, hasMore: values.length > 25 };
    }
    if (ref.type === 'ref/prompt') {
      if (argument.name === 'symbol') {
        const hits = prefix
          ? findSymbols(index, prefix, { includeVendor: false, includeStubs: false, isStub: (u) => workspace.isStub(u), limit: 25 })
          : index.search('', 25, (u) => workspace.isStub(u) || /(?:^|\/)vendor\//i.test(u));
        const values = [...new Set(hits.map((s) => (s.container ? `${s.container}::${s.name}` : s.fqn)))];
        return { values: values.slice(0, 25), total: values.length, hasMore: values.length > 25 };
      }
      if (argument.name === 'file') {
        const needle = prefix.toLowerCase();
        const matches: string[] = [];
        for (const key of index.files.keys()) {
          if (workspace.isFixed(key) || /(?:^|\/)vendor\//i.test(key)) {
            continue;
          }
          const rel = relPath(key);
          if (!needle || rel.toLowerCase().includes(needle)) {
            matches.push(rel);
          }
        }
        matches.sort();
        return { values: matches.slice(0, 25), total: matches.length, hasMore: matches.length > 25 };
      }
    }
    return { values: [], total: 0, hasMore: false };
  };

  return {
    tools: catalog,
    listMcpTools: () => catalog.map((tool) => ({
      name: tool.name,
      ...(tool.annotations?.title ? { title: tool.annotations.title } : {}),
      description: tool.description,
      inputSchema: tool.inputSchema,
      ...(tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
      ...(tool.annotations ? { annotations: tool.annotations } : {}),
    })),
    callTool,
    listResources: () => [...resources],
    listResourceTemplates: () => [...resourceTemplates],
    readResource,
    listPrompts: () => [...prompts],
    getPrompt,
    complete,
  };
}

export function registerLmTools(catalog: AgentCatalog): vscode.Disposable[] {
  if (typeof vscode.lm?.registerTool !== 'function') {
    return [];
  }
  return catalog.tools.map((tool) => vscode.lm.registerTool<Record<string, unknown>>(tool.name, {
    prepareInvocation: tool.prepareInvocation
      ? ({ input }) => tool.prepareInvocation!(input)
      : undefined,
    async invoke({ input }, token) {
      const res = await catalog.callTool(tool.name, input, token);
      return textResult(res.text);
    },
  }));
}
