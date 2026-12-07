/**
 * Keeps the index in step with the workspace: a scan at start, a watcher for
 * files changing on disk, and the open documents, whose unsaved text wins.
 */
import { readFile } from 'node:fs/promises';
import * as vscode from 'vscode';
import { globToRegExp, matchesAny } from './core/glob';
import { Index } from './core/index';
import { magentoXml } from './core/magento';
import { openDoc, Service, type Doc, type Span } from './core/service';
import type { FileInfo, Sym } from './core/symbols';
import { mayMentionHash, wordFilter, wordHashes } from './core/words';
import { archives, PHAR, pharUri } from './phar';

const CONCURRENCY = 24;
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
/** What is read into the index: PHP files, and Magento's di.xml and extension_attributes.xml for the classes they stand for. */
const INDEXED = '**/{*.php,di.xml,extension_attributes.xml}';
const isMagentoXml = (key: string): boolean => /\/(di|extension_attributes)\.xml$/i.test(key);
/** A file no name is searched for in. */
const NO_WORDS = wordFilter('');
/** How long the file system must be quiet before new and deleted folders are dealt with, so a copy or an install is handled once, whole. */
const FOLDER_SETTLE_MS = 1000;
const decoder = new TextDecoder();
/** A file's text, which is all a range is worked out from. A `Doc` is one. */
export type Text = Pick<Doc, 'src'>;
const lineStarts = new WeakMap<Text, Int32Array>();

/** Offset of the start of each line in `src`. */
export function lineStartsOf(src: string): Int32Array {
  const starts: number[] = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  return Int32Array.from(starts);
}

function rangeFromLines(starts: ArrayLike<number>, span: Span): vscode.Range {
  const position = (offset: number): vscode.Position => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= offset) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    return new vscode.Position(low, offset - starts[low]);
  };
  return new vscode.Range(position(span.start), position(span.end));
}

/** A span of a file as an editor range. The file need not be open, or parsed. */
export function rangeOf(doc: Text, span: Span): vscode.Range {
  let starts = lineStarts.get(doc);
  if (!starts) {
    starts = lineStartsOf(doc.src);
    lineStarts.set(doc, starts);
  }
  return rangeFromLines(starts, span);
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
  /** How many times each file was read or forgotten: a read lands only if nothing came after it. */
  private readonly reads = new Map<string, number>();
  private readonly excludes = new Map<string, RegExp[]>();
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.changed.event;
  private readonly disposables: vscode.Disposable[] = [this.changed];

  constructor(private readonly stubsFolder: vscode.Uri, private readonly log: vscode.LogOutputChannel, private readonly stubsCache?: vscode.Uri) {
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
      for (let slash = uri.lastIndexOf('/'); slash > 0; slash = uri.lastIndexOf('/', slash - 1)) {
        if (folders.has(uri.slice(0, slash))) {
          return true;
        }
      }
      return false;
    };
    const settled = async (): Promise<void> => {
      const gone = new Set(deleted);
      deleted.clear();
      for (const key of [...this.index.files.keys()]) {
        if (within(gone, key) && !this.open.has(key)) {
          this.forget(key);
        }
      }
      const uris = new Set(created);
      created.clear();
      // A folder inside another new one is searched with it.
      for (const uri of [...uris].filter((text) => !within(uris, text)).map((text) => vscode.Uri.parse(text))) {
        const stat = await Promise.resolve(vscode.workspace.fs.stat(uri)).catch(() => undefined);
        if (stat && stat.type & vscode.FileType.Directory) {
          const maxSize = this.maxFileSize(uri);
          const files = (await vscode.workspace.findFiles(new vscode.RelativePattern(uri, INDEXED), this.excludeGlob())).filter((file) => !this.open.has(file.toString()));
          await runPool(files, CONCURRENCY, (file) => this.indexFile(file, maxSize));
          for (const archive of await vscode.workspace.findFiles(new vscode.RelativePattern(uri, '**/*.phar'), this.excludeGlob())) {
            await this.indexArchive(archive, maxSize).catch(() => undefined);
          }
        }
      }
      this.changed.fire();
    };
    const later = (): void => {
      clearTimeout(settle);
      settle = setTimeout(() => void settled().catch((error) => this.log.debug(`Folders not updated: ${String(error)}`)), FOLDER_SETTLE_MS);
    };
    const anyWatcher = vscode.workspace.createFileSystemWatcher('**', false, true, false);
    this.disposables.push(
      anyWatcher,
      anyWatcher.onDidCreate((uri) => {
        if (!/\.(php|phar)$/i.test(uri.path) && !this.excluded(uri)) {
          created.add(uri.toString());
          later();
        }
      }),
      anyWatcher.onDidDelete((uri) => {
        if (!/\.(php|phar)$/i.test(uri.path)) {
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
        if (event.document.languageId === 'php' || event.document.languageId === 'blade') {
          this.stale.add(event.document);
        }
      }),
      vscode.workspace.onDidCloseTextDocument((document) => {
        this.stale.delete(document);
        // Unsaved edits are gone with the editor, so the index goes back to what is on disk.
        if (this.open.delete(document.uri.toString())) {
          fromDisk(document.uri);
        }
      }),
    );
  }

  dispose(): void {
    vscode.Disposable.from(...this.disposables).dispose();
  }

  isStub(uri: string): boolean {
    return this.stubs.has(uri);
  }

  /** Whether a file is one nobody edits here: a stub, a file inside a PHAR, or one of Magento's XML files. It gets no problems and is not renamed. */
  isFixed(uri: string): boolean {
    return this.stubs.has(uri) || uri.startsWith(`${PHAR}:`) || isMagentoXml(uri);
  }

  /**
   * Whether a document's declarations belong in the index. The editor also
   * opens copies of files under other schemes, such as the left side of a
   * diff; indexing those would declare every symbol in them twice.
   */
  private indexable(uri: vscode.Uri): boolean {
    return uri.scheme === 'file' || uri.scheme === 'untitled' || uri.scheme === PHAR || vscode.workspace.workspaceFolders?.some((folder) => folder.uri.scheme === uri.scheme) === true;
  }

  private maxFileSize(scope?: vscode.Uri): number {
    return vscode.workspace.getConfiguration('openphp.index', scope).get<number>('maxFileSize', 1_000_000);
  }

  /** The `openphp.index.exclude` setting as one glob for a file search. */
  private excludeGlob(): string | null {
    const exclude = vscode.workspace.getConfiguration('openphp.index').get<string[]>('exclude', []);
    return exclude.length > 0 ? `{${exclude.join(',')}}` : null;
  }

  /** Whether the `openphp.index.exclude` setting leaves a workspace file out. */
  private excluded(uri: vscode.Uri): boolean {
    const globs = vscode.workspace.getConfiguration('openphp.index', uri).get<string[]>('exclude', []);
    const key = globs.join('\n');
    let compiled = this.excludes.get(key);
    if (!compiled) {
      this.excludes.set(key, compiled = globs.map(globToRegExp));
    }
    return matchesAny(vscode.workspace.asRelativePath(uri, false), compiled);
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
    this.open.set(key, { version: document.version, doc });
    const starts = lineStartsOf(doc.src);
    lineStarts.set(doc, starts);
    this.lines.set(key, starts);
    if (this.indexable(document.uri)) {
      this.index.set(doc.info);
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

  /** A parse of any indexed file, for answers that need the tree of a file that is not open. */
  async docAt(uri: string): Promise<Doc | undefined> {
    const text = await this.textAt(uri);
    return text && ('program' in text ? text : openDoc(uri, text.src));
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
      if (!includeStubs && this.stubs.has(uri)) {
        return false;
      }
      const filter = this.words.get(uri);
      return open.has(uri) || !filter || hashes.some((pair) => mayMentionHash(filter, pair));
    });
    await runPool(uris, CONCURRENCY, async (uri) => {
      const document = open.get(uri);
      try {
        const src = document ? document.getText() : decoder.decode(await this.bytes(vscode.Uri.parse(uri)));
        if (mentions(src)) {
          visit(document && !document.isClosed ? this.doc(document) : openDoc(uri, src, this.index.files.get(uri)));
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
  }

  private async indexFile(uri: vscode.Uri, maxSize = Infinity): Promise<void> {
    const key = uri.toString();
    // A read still going when the file is deleted, or read again, must not land after it.
    const read = (this.reads.get(key) ?? 0) + 1;
    this.reads.set(key, read);
    try {
      const bytes = await this.bytes(uri);
      if (this.reads.get(key) !== read) {
        return;
      }
      if (bytes.length > maxSize) {
        this.forget(key);
        return;
      }
      const src = decoder.decode(bytes);
      const xml = isMagentoXml(key) ? magentoXml(key, src) : undefined;
      this.index.set(xml ?? openDoc(key, src).info);
      this.words.set(key, xml || this.stubs.has(key) ? NO_WORDS : wordFilter(src));
      this.lines.set(key, lineStartsOf(src));
    } catch (error) {
      if (this.reads.get(key) === read) {
        this.forget(key);
      }
      this.log.debug(`Not indexed: ${key}: ${String(error)}`);
    }
  }

  /** Loads the prebuilt stub index when present, avoiding lexing and parsing the stubs at startup. */
  private async loadStubsCache(): Promise<boolean> {
    if (!this.stubsCache) {
      return false;
    }
    try {
      const entries = JSON.parse(decoder.decode(await this.bytes(this.stubsCache))) as { file: string; length: number; lines: number[]; symbols: Sym[] }[];
      const stamp = (syms: Sym[], uri: string, byStart: Map<number, Sym>): void => {
        for (const sym of syms) {
          sym.uri = uri;
          if (!byStart.has(sym.nameStart)) {
            byStart.set(sym.nameStart, sym);
          }
          if (sym.members) {
            stamp(sym.members, uri, byStart);
          }
        }
      };
      for (const entry of entries) {
        const uri = vscode.Uri.joinPath(this.stubsFolder, entry.file).toString();
        this.stubs.add(uri);
        const byStart = new Map<number, Sym>();
        stamp(entry.symbols, uri, byStart);
        const info: FileInfo = { uri, length: entry.length, symbols: entry.symbols, contexts: [], byStart, keys: [] };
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
    this.ready = this.ready.then(async () => {
      const started = Date.now();
      this.indexing = true;
      this.changed.fire();
      for (const key of [...this.index.files.keys()]) {
        if (!this.open.has(key)) {
          this.forget(key);
        }
      }
      const filesPromise = vscode.workspace.findFiles(INDEXED, this.excludeGlob());
      const stubsLoaded = await this.loadStubsCache();
      const files = (await filesPromise).filter((uri) => !this.open.has(uri.toString()));
      const maxSize = this.maxFileSize();
      // Workspace files go first when stubs must be parsed from PHP so cross-file project symbols arrive sooner.
      if (stubsLoaded) {
        await runPool(files, CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
      } else {
        const stubs = (await vscode.workspace.fs.readDirectory(this.stubsFolder)).map(([name]) => vscode.Uri.joinPath(this.stubsFolder, name));
        stubs.forEach((uri) => this.stubs.add(uri.toString()));
        await runPool([...files, ...stubs], CONCURRENCY, (uri) => this.indexFile(uri, maxSize));
      }
      // A tool shipped as a PHAR, PHPUnit's for one, declares classes the code uses.
      for (const archive of await vscode.workspace.findFiles('**/*.phar', this.excludeGlob())) {
        await this.indexArchive(archive, maxSize);
      }
      this.indexing = false;
      this.indexed = true;
      this.log.info(`Indexed ${this.index.files.size} files, ${this.index.symbolCount} symbols, in ${Date.now() - started} ms.`);
      this.changed.fire();
    });
    return this.ready;
  }
}
