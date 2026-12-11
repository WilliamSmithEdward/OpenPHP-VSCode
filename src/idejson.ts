/**
 * The ide.json files of a workspace folder: the project's own, at its root,
 * and those its Composer packages ship, at the root of each in `vendor`. Read
 * once and kept until one of them changes.
 */
import * as vscode from 'vscode';
import { readIdeJson, type IdeFile } from './core/idejson';

export interface IdeSource extends IdeFile {
  /** The folder the file is in, which a `directoryFiles` folder not starting with `/` is relative to. */
  folder: vscode.Uri;
}

const read = new Map<string, Promise<IdeSource[]>>();

/** The ide.json files of the workspace folder a document or folder is in. */
export function ideSources(document: { uri: vscode.Uri }): Promise<IdeSource[]> {
  const top = vscode.workspace.getWorkspaceFolder(document.uri);
  if (!top) {
    return Promise.resolve([]);
  }
  const key = top.uri.toString();
  if (!read.has(key)) {
    const pending = Promise.resolve(vscode.workspace.findFiles(new vscode.RelativePattern(top, '{ide.json,vendor/*/*/ide.json}'), undefined, 500)).then((files) =>
      Promise.all(files.map(async (file) => {
        const bytes = await vscode.workspace.fs.readFile(file).then((data) => data, () => undefined);
        // A file past a megabyte is no description of completions.
        const parsed = bytes && bytes.length < 1 << 20 ? readIdeJson(new TextDecoder().decode(bytes)) : { completions: [], directives: [] };
        return { ...parsed, folder: vscode.Uri.joinPath(file, '..') };
      }))).catch(() => {
      if (read.get(key) === pending) {
        read.delete(key);
      }
      return [] as IdeSource[];
    });
    read.set(key, pending);
  }
  return read.get(key)!;
}

/** Forgets what was read when an ide.json file is created, changed or deleted, or a folder comes or goes. */
export function watchIdeSources(): vscode.Disposable[] {
  const watcher = vscode.workspace.createFileSystemWatcher('**/ide.json');
  const forget = (): void => read.clear();
  return [watcher, watcher.onDidCreate(forget), watcher.onDidChange(forget), watcher.onDidDelete(forget), vscode.workspace.onDidChangeWorkspaceFolders(forget)];
}
