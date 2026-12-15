/**
 * The files inside a PHP archive, as a read-only file system the editor opens
 * like any other: `phar:/path/to/tool.phar/src/File.php`. The workspace index
 * reads them through `archives` too, so a definition in a PHAR opens there.
 */
import * as vscode from 'vscode';
import { pharContent, pharEntries, type PharEntry } from './core/phar';

export const PHAR = 'phar';

/** The URI of a file inside an archive on disk. */
export function pharUri(archive: vscode.Uri, inner: string): vscode.Uri {
  return vscode.Uri.from({ scheme: PHAR, path: `${archive.path}/${inner}` });
}

/** The archive a `phar:` URI is inside, and the path within it: the path up to its first `.phar`. */
function split(uri: vscode.Uri): { archive: vscode.Uri; inner: string } | undefined {
  const found = /^(.*?\.phar)(?:\/(.*))?$/i.exec(uri.path);
  return found ? { archive: vscode.Uri.from({ scheme: 'file', path: found[1] }), inner: found[2] ?? '' } : undefined;
}

interface Archive {
  mtime: number;
  bytes: Uint8Array;
  entries: Map<string, PharEntry>;
}

/** Total raw PHAR bytes kept in memory across recently opened archives. */
const MAX_CACHE_BYTES = 64 * 1024 * 1024;

/** Archives read from disk, kept while they are unchanged there up to an LRU byte cap. */
class Archives {
  private readonly cache = new Map<string, Archive>();
  private readonly pending = new Map<string, Promise<Archive | undefined>>();
  private cachedBytes = 0;

  /** The archive, read again when it changed on disk; undefined when it is not a PHAR this can read. */
  open(archive: vscode.Uri): Promise<Archive | undefined> {
    const key = archive.toString();
    const inflight = this.pending.get(key);
    if (inflight) {
      return inflight;
    }
    const task = this.load(key, archive).finally(() => {
      if (this.pending.get(key) === task) {
        this.pending.delete(key);
      }
    });
    this.pending.set(key, task);
    return task;
  }

  private async load(key: string, archive: vscode.Uri): Promise<Archive | undefined> {
    const { mtime } = await vscode.workspace.fs.stat(archive);
    const cached = this.cache.get(key);
    if (cached?.mtime === mtime) {
      this.cache.delete(key);
      this.cache.set(key, cached);
      return cached;
    }
    if (cached) {
      this.cache.delete(key);
      this.cachedBytes -= cached.bytes.byteLength;
    }
    const bytes = await vscode.workspace.fs.readFile(archive);
    const entries = pharEntries(bytes);
    if (!entries) {
      return undefined;
    }
    const opened = { mtime, bytes, entries: new Map(entries.map((entry) => [entry.name, entry])) };
    if (bytes.byteLength <= MAX_CACHE_BYTES) {
      const existing = this.cache.get(key);
      if (existing) {
        this.cache.delete(key);
        this.cachedBytes -= existing.bytes.byteLength;
      }
      this.cache.set(key, opened);
      this.cachedBytes += bytes.byteLength;
      while (this.cachedBytes > MAX_CACHE_BYTES) {
        const oldest = this.cache.entries().next().value;
        if (!oldest) {
          break;
        }
        this.cache.delete(oldest[0]);
        this.cachedBytes -= oldest[1].bytes.byteLength;
      }
    }
    return opened;
  }

  /** The files of an archive, as `phar:` URIs with their sizes. */
  async list(archive: vscode.Uri): Promise<{ uri: vscode.Uri; entry: PharEntry }[]> {
    const opened = await this.open(archive).catch(() => undefined);
    return [...opened?.entries.values() ?? []].map((entry) => ({ uri: pharUri(archive, entry.name), entry }));
  }

  /** The contents of a file inside an archive. */
  async read(uri: vscode.Uri): Promise<Uint8Array> {
    const where = split(uri);
    const opened = where && await this.open(where.archive).catch(() => undefined);
    const entry = opened?.entries.get(where!.inner);
    if (!opened || !entry) {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
    const content = pharContent(opened.bytes, entry);
    if (!content) {
      throw vscode.FileSystemError.Unavailable(vscode.l10n.t('{0} is stored as bzip2, which OpenPHP cannot read.', entry.name));
    }
    return content;
  }

  forget(archive: vscode.Uri): void {
    const key = archive.toString();
    const cached = this.cache.get(key);
    if (cached) {
      this.cache.delete(key);
      this.cachedBytes -= cached.bytes.byteLength;
    }
  }

  /** What is at a path inside an archive: a file, a folder (a prefix of some file's path), or nothing. */
  async stat(uri: vscode.Uri): Promise<vscode.FileStat> {
    const where = split(uri);
    const opened = where && await this.open(where.archive).catch(() => undefined);
    if (!opened) {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
    const entry = opened.entries.get(where!.inner);
    if (entry) {
      return { type: vscode.FileType.File, ctime: opened.mtime, mtime: opened.mtime, size: entry.size, permissions: vscode.FilePermission.Readonly };
    }
    const folder = where!.inner === '' ? '' : `${where!.inner}/`;
    if ([...opened.entries.keys()].some((name) => name.startsWith(folder))) {
      return { type: vscode.FileType.Directory, ctime: opened.mtime, mtime: opened.mtime, size: 0, permissions: vscode.FilePermission.Readonly };
    }
    throw vscode.FileSystemError.FileNotFound(uri);
  }

  async readDirectory(uri: vscode.Uri): Promise<[string, vscode.FileType][]> {
    const where = split(uri);
    const opened = where && await this.open(where.archive).catch(() => undefined);
    const folder = where?.inner ? `${where.inner}/` : '';
    const children = new Map<string, vscode.FileType>();
    for (const name of opened?.entries.keys() ?? []) {
      if (name.startsWith(folder)) {
        const [first, ...rest] = name.slice(folder.length).split('/');
        children.set(first, rest.length > 0 ? vscode.FileType.Directory : vscode.FileType.File);
      }
    }
    return [...children];
  }
  clear(): void {
    this.cache.clear();
    this.pending.clear();
    this.cachedBytes = 0;
  }
}

export const archives = new Archives();

const readOnly = (uri: vscode.Uri): never => {
  throw vscode.FileSystemError.NoPermissions(uri);
};

export function registerPhar(): vscode.Disposable[] {
  const fileChanged = new vscode.EventEmitter<vscode.FileChangeEvent[]>();
  const provider: vscode.FileSystemProvider = {
    onDidChangeFile: fileChanged.event,
    watch: () => new vscode.Disposable(() => undefined),
    stat: (uri) => archives.stat(uri),
    readDirectory: (uri) => archives.readDirectory(uri),
    readFile: (uri) => archives.read(uri),
    createDirectory: readOnly,
    writeFile: readOnly,
    delete: readOnly,
    rename: readOnly,
  };
  return [
    fileChanged,
    { dispose: () => archives.clear() },
    vscode.workspace.registerFileSystemProvider(PHAR, provider, { isReadonly: true, isCaseSensitive: true }),
    vscode.commands.registerCommand('openphp.browsePhar', browse),
  ];
}

/** Lists the files of an archive, the one given or one picked from the workspace's, and opens the file chosen. */
async function browse(archive?: vscode.Uri): Promise<void> {
  if (!archive) {
    const found = await vscode.workspace.findFiles('**/*.phar');
    if (found.length === 0) {
      void vscode.window.showInformationMessage(vscode.l10n.t('The workspace holds no .phar file.'));
      return;
    }
    archive = found.length === 1 ? found[0] : (await vscode.window.showQuickPick(
      found.map((uri) => ({ label: vscode.workspace.asRelativePath(uri), uri })),
      { title: vscode.l10n.t('Browse PHAR'), placeHolder: vscode.l10n.t('Archive to browse') },
    ))?.uri;
    if (!archive) {
      return;
    }
  }
  const files = await archives.list(archive);
  if (files.length === 0) {
    void vscode.window.showWarningMessage(vscode.l10n.t(
      '{0} is not a PHAR OpenPHP can read. Archives PHP writes as tar or zip are not read.', vscode.workspace.asRelativePath(archive)));
    return;
  }
  const chosen = await vscode.window.showQuickPick(
    files.map(({ uri, entry }) => {
      const size = entry.size === 1 ? vscode.l10n.t('1 byte') : vscode.l10n.t('{0} bytes', entry.size.toLocaleString());
      return { label: entry.name, description: entry.compression === 'none' ? size : `${size}, ${entry.compression}`, uri };
    }),
    {
      title: vscode.l10n.t('Browse {0}', vscode.workspace.asRelativePath(archive)),
      placeHolder: files.length === 1 ? vscode.l10n.t('1 file') : vscode.l10n.t('{0} files', files.length.toLocaleString()),
      matchOnDescription: false,
    },
  );
  if (chosen) {
    await vscode.window.showTextDocument(chosen.uri, { preview: true });
  }
}
