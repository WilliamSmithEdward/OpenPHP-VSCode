/**
 * Keeps the index in step with the workspace: a scan at start, a watcher for
 * files changing on disk, and the open documents, whose unsaved text wins.
 */
import { mkdir, open, readdir, readFile, realpath, rename, stat } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { Worker } from 'node:worker_threads';
import * as vscode from 'vscode';
import type { ColumnEvent } from './core/eloquent';
import { globToRegExp, matchesAny } from './core/glob';
import { Index } from './core/index';
import type { KeyUse } from './core/keys';
import { magentoXml, type ExtensionAttribute, type MagentoPlugin, type MagentoPreference } from './core/magento';
import type { MetaOverride } from './core/meta';
import { indexDoc, openDoc, Service, type Doc, type Span } from './core/service';
import type { FileInfo, NameContext, Sym } from './core/symbols';
import { lineAtOffset, lineStartsOf, mayMentionHash, wordFilter, wordFilterAndLines, wordHashes } from './core/words';
import type { WorkerInput, WorkerMessage } from './index-worker';
import { archives, PHAR, pharUri } from './phar';

const CONCURRENCY = 24;
/** Minimum number of uncached local files before spawning worker threads for parallel indexing. */
const WORKER_THRESHOLD = 250;
/** Maximum number of parsed closed-file ASTs kept in memory for repeated reference/call queries. */
const CLOSED_DOC_CACHE = 64;
const CACHE_SCHEMA = 'v3';
const CACHE_MAGIC = Buffer.from('OPHP');
/** Number of files per serialized chunk so saving and loading yield to the event loop on huge workspaces. */
const CACHE_CHUNK = 1024;

interface CachedFileEntry {
  mtimeMs: number;
  size: number;
  length: number;
  lines: Int32Array;
  words: Uint32Array;
  symbols: Sym[];
  contexts: NameContext[];
  keys: KeyUse[];
  columns?: ColumnEvent[];
  extensions?: ExtensionAttribute[];
  preferences?: MagentoPreference[];
  plugins?: MagentoPlugin[];
  meta?: MetaOverride[];
}

const yieldTick = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** Runs `fn` over `items` with at most `limit` in flight, without batch barriers. */
async function runPool<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>, stop?: () => boolean): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length && !stop?.()) {
      await fn(items[next++]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
/** What is read into the index: PHP files, and Magento's di.xml, extension_attributes.xml and events.xml. */
const INDEXED = '**/{*.php,di.xml,extension_attributes.xml,events.xml}';
const isMagentoXml = (key: string): boolean => /(?:^|[\\/])(di|extension_attributes|events)\.xml$/i.test(key);
/** A file no name is searched for in. */
const NO_WORDS = wordFilter('');
/** How long the file system must be quiet before new and deleted folders are dealt with, so a copy or an install is handled once, whole. */
const FOLDER_SETTLE_MS = 1000;
const decoder = new TextDecoder();
/** A file's text, which is all a range is worked out from. A `Doc` is one. */
export type Text = Pick<Doc, 'src'>;
const lineStarts = new WeakMap<Text, Int32Array>();

export { lineStartsOf };

/** Normalizes a URI string for case-insensitive comparison on Windows. */
export const uriKey = (uri: string): string => (process.platform === 'win32' ? uri.toLowerCase() : uri);

/** Cached line-start offsets for a document. */
export function lineStartsFor(doc: Text): Int32Array {
  let starts = lineStarts.get(doc);
  if (!starts) {
    starts = lineStartsOf(doc.src);
    lineStarts.set(doc, starts);
  }
  return starts;
}

/** Extracts a single 0-based line's text (without trailing CR/LF) without splitting the whole file. */
export function lineTextAt(doc: Text, line: number): string {
  const starts = lineStartsFor(doc);
  if (line < 0 || line >= starts.length) {
    return '';
  }
  const start = starts[line];
  const end = line + 1 < starts.length ? starts[line + 1] - 1 : doc.src.length;
  return doc.src.slice(start, end > start && doc.src.charCodeAt(end - 1) === 13 ? end - 1 : end);
}

function rangeFromLines(starts: ArrayLike<number>, span: Span): vscode.Range {
  const position = (offset: number): vscode.Position => {
    const low = lineAtOffset(starts, offset);
    return new vscode.Position(low, offset - starts[low]);
  };
  return new vscode.Range(position(span.start), position(span.end));
}

/** A span of a file as an editor range. The file need not be open, or parsed. */
export function rangeOf(doc: Text, span: Span): vscode.Range {
  return rangeFromLines(lineStartsFor(doc), span);
}

export class Workspace implements vscode.Disposable {
  readonly index = new Index();
  readonly service = new Service(this.index);
  /** Settles when the first scan has finished. */
  ready: Promise<void> = Promise.resolve();
  indexing = false;
  /** Whether a scan has finished, so the index holds every file. */
  indexed = false;
  private readonly open = new Map<string, { version: number; doc: Doc }>();
  /** Open documents edited since they were last parsed. */
  private readonly stale = new Set<vscode.TextDocument>();
  private readonly stubs = new Set<string>();
  /** A word filter for each file indexed from disk; an open document is searched by its text. */
  private readonly words = new Map<string, Uint32Array>();
  /** Line-start offsets for every indexed file so pointing into a closed file needs no disk read. */
  private readonly lines = new Map<string, Int32Array>();
  /** Bounded LRU cache of parsed closed-file Docs for repeated reference and call-hierarchy lookups. */
  private readonly closedDocs = new Map<string, Doc>();
  /** Last indexed mtime/size for local files, used to persist and validate the workspace index cache. */
  private readonly fileStats = new Map<string, { mtimeMs: number; size: number }>();
  /** How many times each file was read or forgotten: a read lands only if nothing came after it. */
  private readonly reads = new Map<string, number>();
  private readonly excludes = new Map<string, RegExp[]>();
  private readonly workers = new Set<Worker>();
  private disposed = false;
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;
  private readonly declarationsChanged = new vscode.EventEmitter<string>();
  /** Fires with a document's URI when an edit changes its declarations, keys, columns, or extensions. */
  readonly onDidChangeDeclarations = this.declarationsChanged.event;
  private readonly deletedPath = new vscode.EventEmitter<vscode.Uri>();
  /** Fires when any non-ignored file or folder in the workspace is deleted, sharing the single wildcard watcher. */
  readonly onDidDeletePath = this.deletedPath.event;
  private readonly disposables: vscode.Disposable[] = [this.changed, this.declarationsChanged, this.deletedPath];
  private readonly cacheKey: string;
  private savingCache: Promise<void> | undefined;
  private saveCacheAgain = false;
  private cachedStats?: { revision: number; files: number; symbols: number; stubFiles: number; stubSymbols: number };

  constructor(
    private readonly stubsFolder: vscode.Uri,
    private readonly log: vscode.LogOutputChannel,
    private readonly stubsCache?: vscode.Uri,
    private readonly storageDir?: vscode.Uri,
    extensionVersion = '0',
    private readonly workerPath?: string,
  ) {
    this.cacheKey = `${extensionVersion}:${CACHE_SCHEMA}`;
    const watcher = vscode.workspace.createFileSystemWatcher(INDEXED);
    const fromDisk = (uri: vscode.Uri): void => {
      // An open document is indexed from its text, which may be ahead of the disk.
      if (!this.open.has(uri.toString()) && this.indexable(uri) && !this.excluded(uri)) {
        void this.indexFile(uri, this.maxFileSize(uri)).then(() => this.changed.fire());
      }
    };
    const pharWatcher = vscode.workspace.createFileSystemWatcher('**/*.phar');
    const archiveChanged = (archive: vscode.Uri): void => {
      if (!this.excluded(archive)) {
        void this.indexArchive(archive, this.maxFileSize(archive)).catch(() => undefined).then(() => this.changed.fire());
      }
    };
    // On Linux the watcher can leave a folder made a moment before unwatched, missing the files written into it
    // and their deletion. So once the file system has been quiet for a moment, a deleted folder takes what was
    // indexed under it, and a new folder is searched for what it holds. A file found both ways is read twice,
    // to no harm.
    const created = new Set<string>();
    const deleted = new Set<string>();
    let settle: ReturnType<typeof setTimeout> | undefined;
    /** Whether a folder in the set holds the URI. */
    const within = (folders: Set<string>, uri: string): boolean => {
      const normalized = uriKey(uri);
      for (let slash = normalized.lastIndexOf('/'); slash > 0; slash = normalized.lastIndexOf('/', slash - 1)) {
        if (folders.has(normalized.slice(0, slash))) {
          return true;
        }
      }
      return false;
    };
    const settled = async (): Promise<void> => {
      const gone = new Set(deleted);
      const goneNorm = new Set([...gone].map(uriKey));
      deleted.clear();
      const uris = new Set(created);
      created.clear();
      let changed = false;
      if (goneNorm.size > 0) {
        for (const key of [...this.index.files.keys()]) {
          if (within(goneNorm, key) && !this.open.has(key)) {
            this.forget(key);
            changed = true;
          }
        }
      }
      // If a deleted folder already exists again on disk (for example `composer update` replacing a vendor
      // package in place), re-scan it even if the OS watcher coalesced or dropped its create event.
      for (const text of gone) {
        if (!text.startsWith(`${PHAR}:`)) {
          uris.add(text);
        }
      }
      // A folder inside another new one is searched with it.
      const urisNorm = new Set([...uris].map(uriKey));
      for (const uri of [...uris].filter((text) => !within(urisNorm, text)).map((text) => vscode.Uri.parse(text))) {
        const stat = await Promise.resolve(vscode.workspace.fs.stat(uri)).catch(() => undefined);
        if (stat && stat.type & vscode.FileType.Directory) {
          const maxSize = this.maxFileSize(uri);
          const files = uri.scheme === 'file'
            ? (await this.walkLocalFiles(uri.fsPath)).filter((file) => !this.open.has(file.toString()))
            : (await vscode.workspace.findFiles(new vscode.RelativePattern(uri, INDEXED), this.excludeGlob())).filter((file) => !this.open.has(file.toString()));
          if (files.length > 0) {
            if (uri.scheme === 'file') {
              await this.indexLocalWithWorkers(files, maxSize);
            } else {
              await runPool(files, CONCURRENCY, (file) => this.indexFile(file, maxSize));
            }
            changed = true;
          }
          const archives = await vscode.workspace.findFiles(new vscode.RelativePattern(uri, '**/*.phar'), this.excludeGlob());
          for (const archive of archives) {
            await this.indexArchive(archive, maxSize).catch(() => undefined);
            changed = true;
          }
        }
      }
      if (changed) {
        this.changed.fire();
      }
    };
    const later = (): void => {
      clearTimeout(settle);
      settle = setTimeout(() => void settled().catch((error) => this.log.debug(`Folders not updated: ${String(error)}`)), FOLDER_SETTLE_MS);
    };
    // Composer writes vendor/composer/installed.json at the end of install, update, require and remove.
    // Reconciling vendor/ here catches packages replaced from zip archives (including older zip mtimes
    // and burst watcher drops on Windows/Linux).
    const composerWatcher = vscode.workspace.createFileSystemWatcher('**/composer/installed.json');
    const pendingVendors = new Map<string, ReturnType<typeof setTimeout>>();
    const reconcileComposer = (installedUri: vscode.Uri): void => {
      if (installedUri.scheme !== 'file') {
        return;
      }
      const vendorUri = vscode.Uri.joinPath(installedUri, '..', '..');
      const key = vendorUri.toString();
      clearTimeout(pendingVendors.get(key));
      pendingVendors.set(key, setTimeout(() => {
        pendingVendors.delete(key);
        void this.reconcileFolder(vendorUri).catch((error) => this.log.debug(`Vendor reconcile failed: ${String(error)}`));
      }, 800));
    };
    const anyWatcher = vscode.workspace.createFileSystemWatcher('**', false, true, false);
    this.disposables.push(
      anyWatcher,
      composerWatcher,
      composerWatcher.onDidCreate(reconcileComposer),
      composerWatcher.onDidChange(reconcileComposer),
      { dispose: () => pendingVendors.forEach((t) => clearTimeout(t)) },
      anyWatcher.onDidCreate((uri) => {
        if (!/\.(php|phar)$/i.test(uri.path) && !/(?:^|\/)(?:\.git|node_modules)(?:\/|$)/i.test(uri.path) && !this.excluded(uri)) {
          created.add(uri.toString());
          later();
        }
      }),
      anyWatcher.onDidDelete((uri) => {
        if (/(?:^|\/)(?:\.git|node_modules)(?:\/|$)/i.test(uri.path)) {
          return;
        }
        this.deletedPath.fire(uri);
        if (!/\.(php|phar)$/i.test(uri.path) && !this.excluded(uri)) {
          // Files inside an archive are keyed by the archive's path under the phar: scheme.
          deleted.add(uri.toString()).add(vscode.Uri.from({ scheme: PHAR, path: uri.path }).toString());
          later();
        }
      }),
      { dispose: () => clearTimeout(settle) },
      pharWatcher,
      pharWatcher.onDidCreate(archiveChanged),
      pharWatcher.onDidChange(archiveChanged),
      pharWatcher.onDidDelete(archiveChanged),
      watcher,
      watcher.onDidCreate(fromDisk),
      watcher.onDidChange(fromDisk),
      watcher.onDidDelete((uri) => {
        this.forget(uri.toString());
        this.changed.fire();
      }),
      vscode.workspace.onDidChangeTextDocument((event) => {
        if ((event.document.languageId === 'php' || event.document.languageId === 'blade') && this.isEditable(event.document.uri)) {
          this.stale.add(event.document);
        }
      }),
      vscode.workspace.onDidCloseTextDocument((document) => {
        this.stale.delete(document);
        const key = document.uri.toString();
        // Unsaved edits are gone with the editor, so the index goes back to what is on disk (or drops untitled docs).
        if (this.open.delete(key)) {
          if (document.uri.scheme === 'untitled') {
            this.forget(key);
            this.changed.fire();
          } else {
            fromDisk(document.uri);
          }
        }
      }),
      vscode.workspace.onDidDeleteFiles((event) => {
        for (const uri of event.files) {
          this.forgetTree(uri);
        }
        this.changed.fire();
      }),
      vscode.workspace.onDidRenameFiles((event) => {
        void (async () => {
          try {
            for (const { oldUri, newUri } of event.files) {
              this.forgetTree(oldUri);
              if (!this.indexable(newUri) || this.excluded(newUri)) {
                continue;
              }
              const stat = await Promise.resolve(vscode.workspace.fs.stat(newUri)).catch(() => undefined);
              if (!stat) {
                continue;
              }
              const maxSize = this.maxFileSize(newUri);
              if (stat.type & vscode.FileType.Directory) {
                const files = (await vscode.workspace.findFiles(new vscode.RelativePattern(newUri, INDEXED), this.excludeGlob()))
                  .filter((file) => !this.open.has(file.toString()));
                await runPool(files, CONCURRENCY, (file) => this.indexFile(file, maxSize));
              } else if (newUri.path.toLowerCase().endsWith('.php') || isMagentoXml(newUri.toString())) {
                await this.indexFile(newUri, maxSize);
              }
            }
            if (!this.disposed) {
              this.changed.fire();
            }
          } catch (error) {
            this.log.debug(`Rename re-index failed: ${String(error)}`);
          }
        })();
      }),
      vscode.workspace.onDidChangeWorkspaceFolders((event) => {
        for (const folder of event.removed) {
          this.forgetTree(folder.uri);
        }
        if (event.added.length > 0) {
          void this.scan();
        } else if (event.removed.length > 0) {
          this.changed.fire();
        }
      }),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('openphp.index.exclude')) {
          this.excludes.clear();
        }
        if (event.affectsConfiguration('openphp.index')) {
          void this.scan();
        }
      }),
    );
  }

  dispose(): void {
    this.disposed = true;
    for (const worker of this.workers) {
      void worker.terminate();
    }
    this.workers.clear();
    vscode.Disposable.from(...this.disposables).dispose();
  }

  isStub(uri: string): boolean {
    return this.stubs.has(uri);
  }

  /** Counts indexed workspace files and symbols (excluding built-in PHP stubs), alongside stub totals. */
  stats(): { files: number; symbols: number; stubFiles: number; stubSymbols: number } {
    const revision = this.index.revision;
    if (this.cachedStats?.revision === revision) {
      return this.cachedStats;
    }
    let stubFiles = 0;
    for (const uri of this.stubs) {
      if (this.index.files.has(uri)) {
        stubFiles++;
      }
    }
    const files = this.index.files.size - stubFiles;
    const symbols = files > 0 ? this.index.countSymbols((uri) => !this.stubs.has(uri)) : 0;
    const stubSymbols = stubFiles > 0 ? this.index.countSymbols((uri) => this.stubs.has(uri)) : 0;
    this.cachedStats = { revision, files, symbols, stubFiles, stubSymbols };
    return this.cachedStats;
  }

  /** Whether a file is one nobody edits here: a stub, a file inside a PHAR, or one of Magento's XML files. It gets no problems and is not renamed. */
  isFixed(uri: string): boolean {
    return this.stubs.has(uri) || uri.startsWith(`${PHAR}:`) || isMagentoXml(uri);
  }

  /**
   * Whether a URI is a real editable document (file, untitled, or workspace folder scheme),
   * excluding virtual diff/snapshot documents such as `git:` or chat-editing snapshots.
   */
  isEditable(uri: vscode.Uri): boolean {
    return uri.scheme === 'file' || uri.scheme === 'untitled' || vscode.workspace.workspaceFolders?.some((folder) => folder.uri.scheme === uri.scheme) === true;
  }

  /**
   * Whether a document's declarations belong in the index. The editor also
   * opens copies of files under other schemes, such as the left side of a
   * diff; indexing those would declare every symbol in them twice.
   */
  private indexable(uri: vscode.Uri): boolean {
    return this.isEditable(uri) || uri.scheme === PHAR;
  }

  private maxFileSize(scope?: vscode.Uri): number {
    return vscode.workspace.getConfiguration('openphp.index', scope).get<number>('maxFileSize', 10_000_000);
  }

  /** Compiled exclude patterns for a scope, cached by pattern list. */
  private excludePatterns(scope?: vscode.Uri): RegExp[] {
    const globs = vscode.workspace.getConfiguration('openphp.index', scope).get<string[]>('exclude', []);
    const key = globs.join('\n');
    let compiled = this.excludes.get(key);
    if (!compiled) {
      this.excludes.set(key, compiled = globs.map(globToRegExp));
    }
    return compiled;
  }

  /** Recursively collects local PHP and Magento XML files under `dir`, respecting `openphp.index.exclude` and following symlinks safely. */
  private async walkLocalFiles(dir: string, seen = new Set<string>(), depth = 0, exclude?: RegExp[], visited = new Set<string>(), found: vscode.Uri[] = []): Promise<vscode.Uri[]> {
    if (depth > 32) {
      return found;
    }
    if (depth === 0) {
      const rootReal = await realpath(dir).catch(() => dir);
      visited.add(process.platform === 'win32' ? rootReal.toLowerCase() : rootReal);
    }
    const patterns = exclude ?? this.excludePatterns(vscode.Uri.file(dir));
    const items = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const item of items) {
      if (item.name === '.git' || item.name === 'node_modules') {
        continue;
      }
      const full = path.join(dir, item.name);
      let isDir = item.isDirectory();
      let isFile = item.isFile();
      const isLink = item.isSymbolicLink();
      if (isLink) {
        const target = await stat(full).catch(() => undefined);
        if (!target) {
          continue;
        }
        isDir = target.isDirectory();
        isFile = target.isFile();
      }
      if (isDir) {
        if (patterns.length > 0) {
          const rel = vscode.workspace.asRelativePath(vscode.Uri.file(full), false);
          if (matchesAny(rel, patterns) || matchesAny(`${rel}/\0`, patterns)) {
            continue;
          }
        }
        if (isLink) {
          const real = await realpath(full).catch(() => undefined);
          const key = real && (process.platform === 'win32' ? real.toLowerCase() : real);
          if (!key || visited.has(key)) {
            continue;
          }
          visited.add(key);
        }
        await this.walkLocalFiles(full, seen, depth + 1, patterns, visited, found);
      } else if (isFile && (item.name.toLowerCase().endsWith('.php') || isMagentoXml(full))) {
        const uri = vscode.Uri.file(full);
        const key = uri.toString();
        if (!seen.has(key) && (patterns.length === 0 || !matchesAny(vscode.workspace.asRelativePath(uri, false), patterns))) {
          seen.add(key);
          found.push(uri);
        }
      }
    }
    return found;
  }

  /** Reconciles a local folder (such as `vendor/` after `composer update`) against the index, handling older zip mtimes. */
  private async reconcileFolder(folderUri: vscode.Uri): Promise<void> {
    if (folderUri.scheme !== 'file') {
      return;
    }
    const prefix = `${uriKey(folderUri.toString())}/`;
    const maxSize = this.maxFileSize(folderUri);
    const onDisk = await this.walkLocalFiles(folderUri.fsPath);
    const diskKeys = new Set(onDisk.map((uri) => uriKey(uri.toString())));
    let changed = false;
    for (const key of [...this.index.files.keys()]) {
      const norm = uriKey(key);
      if (norm.startsWith(prefix) && !this.open.has(key) && !diskKeys.has(norm)) {
        this.forget(key);
        changed = true;
      }
    }
    const toIndex: vscode.Uri[] = [];
    await runPool(onDisk, CONCURRENCY, async (uri) => {
      const key = uri.toString();
      if (this.open.has(key)) {
        return;
      }
      const st = await stat(uri.fsPath).catch(() => undefined);
      if (!st || st.size > maxSize) {
        if (this.index.files.has(key)) {
          this.forget(key);
          changed = true;
        }
        return;
      }
      const prev = this.fileStats.get(key);
      // Use strict inequality so files extracted from a zip with older timestamps are always re-indexed.
      if (!this.index.files.has(key) || !prev || prev.mtimeMs !== st.mtimeMs || prev.size !== st.size) {
        toIndex.push(uri);
      }
    });
    if (toIndex.length > 0) {
      await this.indexLocalWithWorkers(toIndex, maxSize);
      changed = true;
    }
    if (changed) {
      this.changed.fire();
      void this.saveWorkspaceCache();
    }
  }

  /** Collects PHP files from extra folders or files listed in `openphp.index.include`. */
  private async includedFiles(): Promise<vscode.Uri[]> {
    const entries = vscode.workspace.getConfiguration('openphp.index').get<string[]>('include', []);
    if (entries.length === 0) {
      return [];
    }
    const base = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const found: vscode.Uri[] = [];
    const seen = new Set<string>();
    for (const raw of entries) {
      const trimmed = raw.trim();
      if (!trimmed) {
        continue;
      }
      const resolved = path.isAbsolute(trimmed) ? trimmed : base ? path.resolve(base, trimmed) : undefined;
      if (!resolved) {
        continue;
      }
      const st = await stat(resolved).catch(() => undefined);
      if (st?.isDirectory()) {
        await this.walkLocalFiles(resolved, seen, 0, undefined, new Set(), found);
      } else if (st?.isFile() && resolved.toLowerCase().endsWith('.php')) {
        const uri = vscode.Uri.file(resolved);
        const key = uri.toString();
        if (!seen.has(key)) {
          seen.add(key);
          found.push(uri);
        }
      }
    }
    return found;
  }

  /** The `openphp.index.exclude` setting as one glob for a file search. */
  private excludeGlob(): string | null {
    const exclude = vscode.workspace.getConfiguration('openphp.index').get<string[]>('exclude', []);
    return exclude.length > 0 ? `{${exclude.join(',')}}` : null;
  }

  /** Whether the `openphp.index.exclude` setting leaves a workspace file out. */
  private excluded(uri: vscode.Uri): boolean {
    return matchesAny(vscode.workspace.asRelativePath(uri, false), this.excludePatterns(uri));
  }

  /** Reparses every open document edited since the last answer, so the index never lags behind an editor. */
  flush(): void {
    const changed = [...this.stale];
    this.stale.clear();
    for (const document of changed) {
      if (!document.isClosed) {
        this.doc(document);
      }
    }
  }

  /** The current parse of an open document. The index is updated before this returns, so every answer sees the latest text of every open file. */
  doc(document: vscode.TextDocument): Doc {
    this.stale.delete(document);
    this.flush();
    const key = document.uri.toString();
    const cached = this.open.get(key);
    if (cached?.version === document.version) {
      return cached.doc;
    }
    const doc = openDoc(key, document.getText());
    if (!document.isClosed) {
      this.open.set(key, { version: document.version, doc });
      // Invalidate any in-flight disk indexFile() read so stale disk bytes cannot overwrite the open buffer.
      this.reads.set(key, (this.reads.get(key) ?? 0) + 1);
    }
    this.closedDocs.delete(key);
    const starts = lineStartsOf(doc.src);
    lineStarts.set(doc, starts);
    if (this.indexable(document.uri)) {
      this.lines.set(key, starts);
      if (this.index.set(doc.info)) {
        this.declarationsChanged.fire(key);
      }
    }
    return doc;
  }

  /** A local file is read directly; the editor's file system API costs a round trip per file. */
  private bytes(uri: vscode.Uri): Promise<Uint8Array> | Thenable<Uint8Array> {
    return uri.scheme === 'file' ? readFile(uri.fsPath) : uri.scheme === PHAR ? archives.read(uri) : vscode.workspace.fs.readFile(uri);
  }

  /** The PHP files inside an archive, in place of what was indexed of it before. */
  private async indexArchive(archive: vscode.Uri, maxSize: number): Promise<void> {
    archives.forget(archive);
    const prefix = pharUri(archive, '').toString();
    for (const key of [...this.index.files.keys()]) {
      if (key.startsWith(prefix) && !this.open.has(key)) {
        this.forget(key);
      }
    }
    const files = (await archives.list(archive)).filter(({ entry }) => entry.name.toLowerCase().endsWith('.php') && entry.size <= maxSize);
    await runPool(files, CONCURRENCY, ({ uri }) => (this.open.has(uri.toString()) ? Promise.resolve() : this.indexFile(uri)));
  }

  /** Returns a cached closed-file parse (touching LRU order), or undefined. */
  private cachedClosedDoc(uri: string): Doc | undefined {
    const cached = this.closedDocs.get(uri);
    if (cached) {
      this.closedDocs.delete(uri);
      this.closedDocs.set(uri, cached);
    }
    return cached;
  }

  /** Stores a closed-file parse in the bounded LRU cache. */
  private rememberClosedDoc(uri: string, doc: Doc): void {
    this.closedDocs.delete(uri);
    this.closedDocs.set(uri, doc);
    if (this.closedDocs.size > CLOSED_DOC_CACHE) {
      const oldest = this.closedDocs.keys().next().value;
      if (oldest !== undefined) {
        this.closedDocs.delete(oldest);
      }
    }
  }

  /** A parse of any indexed file, for answers that need the tree of a file that is not open. */
  async docAt(uri: string, cache = true): Promise<Doc | undefined> {
    const open = vscode.workspace.textDocuments.find((candidate) => candidate.uri.toString() === uri);
    if (open && !isMagentoXml(uri)) {
      return this.doc(open);
    }
    const cached = this.cachedClosedDoc(uri);
    if (cached) {
      return cached;
    }
    const text = await this.textAt(uri);
    if (!text) {
      return undefined;
    }
    if ('program' in text) {
      return text;
    }
    const parsed = openDoc(uri, text.src, this.index.files.get(uri));
    if (cache) {
      this.rememberClosedDoc(uri, parsed);
    }
    return parsed;
  }

  /**
   * The text of any indexed file, for answers that only point into it. A range needs a file's lines and not its
   * parse, which for a large file is most of what Go to Definition would cost.
   */
  async textAt(uri: string): Promise<Doc | Text | undefined> {
    const document = vscode.workspace.textDocuments.find((candidate) => candidate.uri.toString() === uri);
    // Magento's XML is no PHP document: it is read for where a name stands in it, and never indexed as PHP.
    if (document && !isMagentoXml(uri)) {
      return this.doc(document);
    }
    try {
      return { src: document ? document.getText() : decoder.decode(await this.bytes(vscode.Uri.parse(uri))) };
    } catch {
      return undefined;
    }
  }

  /** A span in an indexed file as an editor range, without reading the file from disk when its line starts are known. */
  rangeAt(uri: string, span: Span): vscode.Range | undefined {
    const starts = this.lines.get(uri);
    return starts && rangeFromLines(starts, span);
  }

  /**
   * Calls `visit` with a parse of every indexed file that mentions one of the
   * names. A file on disk is read only when its word filter lets a name
   * through, and parsed only when its text really holds one.
   */
  async eachMentioning(names: string[], token: vscode.CancellationToken | undefined, visit: (doc: Doc) => void, includeStubs = true): Promise<void> {
    if (names.length === 0) {
      return;
    }
    this.flush();
    const wanted = [...new Set(names.map((name) => name.toLowerCase()))];
    const hashes = wanted.map(wordHashes);
    const ascii = wanted.filter((name) => /^\w+$/.test(name));
    const nonAscii = wanted.filter((name) => !/^\w+$/.test(name));
    const wordPattern = ascii.length > 0 ? new RegExp(`\\b(?:${ascii.join('|')})\\b`, 'i') : undefined;
    const mentions = (src: string): boolean => {
      if (wordPattern?.test(src)) {
        return true;
      }
      if (nonAscii.length === 0) {
        return false;
      }
      const lower = src.toLowerCase();
      return nonAscii.some((name) => lower.includes(name));
    };
    const open = new Map(vscode.workspace.textDocuments.map((document) => [document.uri.toString(), document]));
    const uris = [...this.index.files.keys()].filter((uri) => {
      if ((!includeStubs && this.stubs.has(uri)) || isMagentoXml(uri)) {
        return false;
      }
      const filter = this.words.get(uri);
      return open.has(uri) || !filter || hashes.some((pair) => mayMentionHash(filter, pair));
    });
    await runPool(uris, CONCURRENCY, async (uri) => {
      const document = open.get(uri);
      try {
        if (!document) {
          const cached = this.cachedClosedDoc(uri);
          if (cached) {
            if (mentions(cached.src)) {
              visit(cached);
            }
            return;
          }
        }
        const src = document ? document.getText() : decoder.decode(await this.bytes(vscode.Uri.parse(uri)));
        if (token?.isCancellationRequested) {
          return;
        }
        if (mentions(src)) {
          if (document && !document.isClosed) {
            visit(this.doc(document));
          } else {
            const parsed = openDoc(uri, src, this.index.files.get(uri));
            this.rememberClosedDoc(uri, parsed);
            visit(parsed);
          }
        }
      } catch (error) {
        this.log.debug(`Not searched: ${uri}: ${String(error)}`);
      }
    }, () => token?.isCancellationRequested === true);
  }

  private forget(key: string): void {
    this.reads.set(key, (this.reads.get(key) ?? 0) + 1);
    this.index.delete(key);
    this.words.delete(key);
    this.lines.delete(key);
    this.closedDocs.delete(key);
    this.fileStats.delete(key);
  }

  /** Removes a file or every indexed file (including PHAR entries) under a moved/deleted/removed folder. */
  private forgetTree(uri: vscode.Uri): void {
    const key = uri.toString();
    const target = uriKey(key).replace(/\/+$/, '');
    const prefix = `${target}/`;
    const pharTarget = uri.scheme === 'file' ? uriKey(vscode.Uri.from({ scheme: PHAR, path: uri.path }).toString()).replace(/\/+$/, '') : undefined;
    const pharPrefix = pharTarget ? `${pharTarget}/` : undefined;
    const matches = (candidate: string): boolean => {
      const norm = uriKey(candidate);
      return norm === target || norm.startsWith(prefix) || (pharTarget !== undefined && (norm === pharTarget || norm.startsWith(pharPrefix!)));
    };
    this.open.delete(key);
    this.forget(key);
    for (const candidate of [...this.open.keys()]) {
      if (matches(candidate)) {
        this.open.delete(candidate);
      }
    }
    for (const candidate of [...this.index.files.keys()]) {
      if (matches(candidate)) {
        this.forget(candidate);
      }
    }
  }

  private async indexFile(uri: vscode.Uri, maxSize = Infinity): Promise<void> {
    const key = uri.toString();
    // A read still going when the file is deleted, or read again, must not land after it.
    const read = (this.reads.get(key) ?? 0) + 1;
    this.reads.set(key, read);
    try {
      let fileStat: { mtimeMs: number; size: number } | undefined;
      let bytes: Uint8Array;
      if (uri.scheme === 'file' && !this.stubs.has(key)) {
        // One open handle serves both stat and readFile, halving file-system round trips on Windows.
        const fh = await open(uri.fsPath, 'r');
        try {
          const st = await fh.stat();
          if (st.size > maxSize) {
            if (!this.open.has(key) && this.reads.get(key) === read) {
              this.forget(key);
            }
            return;
          }
          fileStat = { mtimeMs: st.mtimeMs, size: st.size };
          bytes = await fh.readFile();
        } finally {
          await fh.close();
        }
      } else {
        bytes = await this.bytes(uri);
      }
      if (this.open.has(key) || this.reads.get(key) !== read) {
        return;
      }
      if (bytes.length > maxSize) {
        this.forget(key);
        return;
      }
      const src = decoder.decode(bytes);
      const xml = isMagentoXml(key) ? magentoXml(key, src) : undefined;
      this.index.set(xml ?? indexDoc(key, src));
      if (xml || this.stubs.has(key)) {
        this.words.set(key, NO_WORDS);
        this.lines.set(key, lineStartsOf(src));
      } else {
        const { words, lines } = wordFilterAndLines(src);
        this.words.set(key, words);
        this.lines.set(key, lines);
      }
      this.closedDocs.delete(key);
      if (fileStat) {
        this.fileStats.set(key, fileStat);
      }
    } catch (error) {
      if (!this.open.has(key) && this.reads.get(key) === read) {
        this.forget(key);
      }
      this.log.debug(`Not indexed: ${key}: ${String(error)}`);
    }
  }

  /** Indexes a large batch of local files across worker threads, falling back to in-process indexing on error. */
  private async indexLocalWithWorkers(files: vscode.Uri[], maxSize: number): Promise<void> {
    if (!this.workerPath || files.length < WORKER_THRESHOLD) {
      await runPool(files, CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
      return;
    }
    const cpus = os.cpus().length;
    const workerCount = Math.min(4, cpus - 1, Math.floor(files.length / 100));
    if (workerCount < 2) {
      await runPool(files, CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
      return;
    }
    const buckets: vscode.Uri[][] = Array.from({ length: workerCount }, () => []);
    for (let i = 0; i < files.length; i++) {
      buckets[i % workerCount].push(files[i]);
    }
    await Promise.all(buckets.map(async (bucket) => {
      const expectedReads = new Map<string, number>();
      const input: WorkerInput = {
        files: bucket.map((uri) => {
          const key = uri.toString();
          const read = (this.reads.get(key) ?? 0) + 1;
          this.reads.set(key, read);
          expectedReads.set(key, read);
          return { uri: key, fsPath: uri.fsPath };
        }),
        maxSize,
      };
      const completed = new Set<string>();
      try {
        if (this.disposed) {
          return;
        }
        await new Promise<void>((resolve, reject) => {
          const worker = new Worker(this.workerPath!, { workerData: input });
          this.workers.add(worker);
          let settled = false;
          const finish = (err?: Error): void => {
            if (settled) {
              return;
            }
            settled = true;
            if (err) {
              void worker.terminate();
              reject(err);
            } else {
              resolve();
            }
          };
          worker.on('message', (msg: WorkerMessage) => {
            if (this.disposed) {
              return;
            }
            if (msg.type === 'batch') {
              for (const item of msg.items) {
                completed.add(item.uri);
                if (this.open.has(item.uri) || this.reads.get(item.uri) !== expectedReads.get(item.uri)) {
                  continue;
                }
                this.index.set(item.info);
                this.words.set(item.uri, item.words ?? NO_WORDS);
                this.lines.set(item.uri, item.lines);
                this.closedDocs.delete(item.uri);
                this.fileStats.set(item.uri, { mtimeMs: item.mtimeMs, size: item.size });
              }
            } else if (msg.type === 'done') {
              finish();
            }
          });
          worker.on('error', (err) => finish(err instanceof Error ? err : new Error(String(err))));
          worker.on('exit', (code) => {
            this.workers.delete(worker);
            if (code !== 0) {
              finish(new Error(`Index worker exited with code ${code}`));
            } else {
              finish();
            }
          });
        });
        // Remove stale entries for files the worker skipped (oversized or vanished mid-scan).
        for (const [uri, expected] of expectedReads) {
          if (!completed.has(uri) && !this.open.has(uri) && this.reads.get(uri) === expected) {
            this.forget(uri);
          }
        }
      } catch (error) {
        if (this.disposed) {
          return;
        }
        this.log.debug(`Worker indexing fallback: ${String(error)}`);
        const remaining = bucket.filter((uri) => !this.open.has(uri.toString()) && !completed.has(uri.toString()));
        await runPool(remaining, CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
      }
    }));
  }

  /** Loads persisted workspace FileInfo/words/lines from storageDir in chunks when the schema version matches. */
  private async loadWorkspaceCache(): Promise<Map<string, CachedFileEntry> | undefined> {
    if (this.storageDir?.scheme !== 'file') {
      return undefined;
    }
    try {
      const buf = await readFile(path.join(this.storageDir.fsPath, 'index-cache.bin'));
      if (buf.length < 12 || !buf.subarray(0, 4).equals(CACHE_MAGIC)) {
        return undefined;
      }
      let offset = 4;
      const versionLen = buf.readUInt32LE(offset);
      offset += 4;
      if (offset + versionLen + 4 > buf.length) {
        return undefined;
      }
      const version = buf.subarray(offset, offset + versionLen).toString('utf8');
      offset += versionLen;
      if (version !== this.cacheKey) {
        return undefined;
      }
      const chunkCount = buf.readUInt32LE(offset);
      offset += 4;
      const files = new Map<string, CachedFileEntry>();
      for (let c = 0; c < chunkCount; c++) {
        if (offset + 4 > buf.length) {
          return undefined;
        }
        const len = buf.readUInt32LE(offset);
        offset += 4;
        if (offset + len > buf.length) {
          return undefined;
        }
        const chunk = deserialize(buf.subarray(offset, offset + len)) as [string, CachedFileEntry][];
        offset += len;
        for (let i = 0; i < chunk.length; i++) {
          const [key, entry] = chunk[i];
          files.set(key, entry);
        }
        if (c + 1 < chunkCount) {
          await yieldTick();
        }
      }
      return files;
    } catch {
      return undefined;
    }
  }

  /** Restores one local workspace file from the persisted cache if its mtime and size are unchanged. */
  private async restoreCachedFile(uri: vscode.Uri, entry: CachedFileEntry, maxSize: number): Promise<boolean> {
    if (uri.scheme !== 'file' || entry.size > maxSize) {
      return false;
    }
    const key = uri.toString();
    const st = await stat(uri.fsPath).catch(() => undefined);
    if (this.open.has(key)) {
      return true;
    }
    if (!st || st.mtimeMs !== entry.mtimeMs || st.size !== entry.size) {
      return false;
    }
    const info: FileInfo = {
      uri: key,
      length: entry.length,
      symbols: entry.symbols,
      contexts: entry.contexts,
      byStart: new Map(),
      keys: entry.keys,
      ...(entry.columns ? { columns: entry.columns } : {}),
      ...(entry.extensions ? { extensions: entry.extensions } : {}),
      ...(entry.preferences ? { preferences: entry.preferences } : {}),
      ...(entry.plugins ? { plugins: entry.plugins } : {}),
      ...(entry.meta ? { meta: entry.meta } : {}),
    };
    this.index.set(info);
    this.words.set(key, entry.words);
    this.lines.set(key, entry.lines);
    this.fileStats.set(key, { mtimeMs: st.mtimeMs, size: st.size });
    return true;
  }

  /** Persists the current local workspace index to storageDir in binary chunks, coalescing concurrent saves. */
  private async saveWorkspaceCache(): Promise<void> {
    if (this.storageDir?.scheme !== 'file') {
      return;
    }
    if (this.savingCache) {
      this.saveCacheAgain = true;
      return this.savingCache;
    }
    const run = (async () => {
      do {
        this.saveCacheAgain = false;
        await this.writeWorkspaceCache();
      } while (this.saveCacheAgain);
    })();
    this.savingCache = run;
    try {
      await run;
    } finally {
      if (this.savingCache === run) {
        this.savingCache = undefined;
      }
    }
  }

  private async writeWorkspaceCache(): Promise<void> {
    if (this.storageDir?.scheme !== 'file') {
      return;
    }
    try {
      const entries: [string, CachedFileEntry][] = [];
      for (const [key, st] of this.fileStats) {
        if (this.stubs.has(key) || this.open.has(key)) {
          continue;
        }
        const info = this.index.files.get(key);
        const words = this.words.get(key);
        const lines = this.lines.get(key);
        if (!info || !words || !lines) {
          continue;
        }
        entries.push([key, {
          mtimeMs: st.mtimeMs,
          size: st.size,
          length: info.length ?? 0,
          lines,
          words,
          symbols: info.symbols,
          contexts: info.contexts,
          keys: info.keys,
          ...(info.columns ? { columns: info.columns } : {}),
          ...(info.extensions ? { extensions: info.extensions } : {}),
          ...(info.preferences ? { preferences: info.preferences } : {}),
          ...(info.plugins ? { plugins: info.plugins } : {}),
          ...(info.meta ? { meta: info.meta } : {}),
        }]);
      }
      await mkdir(this.storageDir.fsPath, { recursive: true });
      const target = path.join(this.storageDir.fsPath, 'index-cache.bin');
      const temp = path.join(this.storageDir.fsPath, `index-cache.${process.pid}.tmp`);
      const versionBuf = Buffer.from(this.cacheKey, 'utf8');
      const chunkCount = Math.ceil(entries.length / CACHE_CHUNK);
      const header = Buffer.allocUnsafe(12 + versionBuf.length);
      CACHE_MAGIC.copy(header, 0);
      header.writeUInt32LE(versionBuf.length, 4);
      versionBuf.copy(header, 8);
      header.writeUInt32LE(chunkCount, 8 + versionBuf.length);
      const lenBuf = Buffer.allocUnsafe(4);
      const fh = await open(temp, 'w');
      try {
        await fh.write(header);
        for (let i = 0; i < entries.length; i += CACHE_CHUNK) {
          const payload = serialize(entries.slice(i, i + CACHE_CHUNK));
          lenBuf.writeUInt32LE(payload.byteLength, 0);
          await fh.write(lenBuf);
          await fh.write(payload);
          if (i + CACHE_CHUNK < entries.length) {
            await yieldTick();
          }
        }
      } finally {
        await fh.close();
      }
      await rename(temp, target);
    } catch (error) {
      this.log.debug(`Workspace cache not saved: ${String(error)}`);
    }
  }

  /** Loads the prebuilt stub index when present, avoiding lexing and parsing the stubs at startup. */
  private async loadStubsCache(): Promise<boolean> {
    if (!this.stubsCache) {
      return false;
    }
    try {
      const entries = JSON.parse(decoder.decode(await this.bytes(this.stubsCache))) as { file: string; length: number; lines: number[]; symbols: Sym[] }[];
      const stamp = (syms: Sym[], uri: string): void => {
        for (const sym of syms) {
          sym.uri = uri;
          if (sym.members) {
            stamp(sym.members, uri);
          }
        }
      };
      for (const entry of entries) {
        const uri = vscode.Uri.joinPath(this.stubsFolder, entry.file).toString();
        this.stubs.add(uri);
        stamp(entry.symbols, uri);
        const info: FileInfo = { uri, length: entry.length, symbols: entry.symbols, contexts: [], byStart: new Map(), keys: [] };
        this.index.set(info);
        this.words.set(uri, NO_WORDS);
        this.lines.set(uri, Int32Array.from(entry.lines));
      }
      return entries.length > 0;
    } catch {
      return false;
    }
  }

  /** Indexes the stubs and every PHP file in the workspace, replacing what was indexed before. */
  scan(): Promise<void> {
    this.ready = this.ready.catch(() => undefined).then(async () => {
      const started = Date.now();
      this.indexing = true;
      this.changed.fire();
      try {
        for (const key of [...this.index.files.keys()]) {
          if (!this.open.has(key)) {
            this.forget(key);
          }
        }
        for (const key of this.reads.keys()) {
          if (!this.index.files.has(key) && !this.open.has(key)) {
            this.reads.delete(key);
          }
        }
        const filesPromise = vscode.workspace.findFiles(INDEXED, this.excludeGlob());
        const [stubsLoaded, cachedWorkspace, extraFiles] = await Promise.all([this.loadStubsCache(), this.loadWorkspaceCache(), this.includedFiles()]);
        const seen = new Set<string>();
        const files = [...await filesPromise, ...extraFiles].filter((uri) => {
          const key = uri.toString();
          if (this.open.has(key) || seen.has(key)) {
            return false;
          }
          seen.add(key);
          return true;
        });
        const maxSize = this.maxFileSize();
        const uncachedLocal: vscode.Uri[] = [];
        const uncachedOther: vscode.Uri[] = [];
        if (cachedWorkspace) {
          await runPool(files, CONCURRENCY, async (uri) => {
            const cached = cachedWorkspace.get(uri.toString());
            if (cached && await this.restoreCachedFile(uri, cached, maxSize)) {
              return;
            }
            if (uri.scheme === 'file') {
              uncachedLocal.push(uri);
            } else {
              uncachedOther.push(uri);
            }
          });
        } else {
          for (const uri of files) {
            if (uri.scheme === 'file') {
              uncachedLocal.push(uri);
            } else {
              uncachedOther.push(uri);
            }
          }
        }
        // Workspace files go first when stubs must be parsed from PHP so cross-file project symbols arrive sooner.
        await this.indexLocalWithWorkers(uncachedLocal, maxSize);
        if (uncachedOther.length > 0) {
          await runPool(uncachedOther, CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
        }
        if (!stubsLoaded) {
          const stubs = (await vscode.workspace.fs.readDirectory(this.stubsFolder)).map(([name]) => vscode.Uri.joinPath(this.stubsFolder, name));
          stubs.forEach((uri) => this.stubs.add(uri.toString()));
          await runPool(stubs, CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
        }
        // A tool shipped as a PHAR, PHPUnit's for one, declares classes the code uses.
        for (const archive of await vscode.workspace.findFiles('**/*.phar', this.excludeGlob())) {
          await this.indexArchive(archive, maxSize);
        }
        this.indexed = true;
        const { files: workspaceFiles, symbols: workspaceSymbols, stubFiles, stubSymbols } = this.stats();
        this.log.info(`Indexed ${workspaceFiles} files, ${workspaceSymbols} symbols (+ ${stubSymbols} built-in PHP symbols from ${stubFiles} stubs), in ${Date.now() - started} ms.`);
        void this.saveWorkspaceCache();
      } catch (error) {
        this.log.error(`Indexing failed: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        this.indexing = false;
        this.changed.fire();
      }
    });
    return this.ready;
  }
}
