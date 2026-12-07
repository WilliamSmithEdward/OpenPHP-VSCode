/**
 * Moving PHP files or folders in the Explorer: where composer.json maps the
 * old and the new folder to namespaces, each moved class takes the new one
 * and every name of it in the project follows (src/core/move.ts), as one edit
 * once the move is done, as VS Code's own TypeScript support updates imports.
 * `openphp.files.updateNamespaces` says whether to ask first.
 *
 * The edit comes after the move rather than with it: a rename participant
 * holds up every rename in the editor while it works, and a question asked
 * from one holds up the move itself.
 */
import * as vscode from 'vscode';
import { namespaceOf } from './launchpad';
import { moveEdits, type Moved } from './core/move';
import type { Doc } from './core/service';
import { rangeOf, type Workspace } from './workspace';

type When = 'prompt' | 'always' | 'never';

const setting = (uri: vscode.Uri): When => vscode.workspace.getConfiguration('openphp.files', uri).get<When>('updateNamespaces', 'prompt');
const isPhp = (uri: vscode.Uri): boolean => /\.php$/i.test(uri.path) && !/\.blade\.php$/i.test(uri.path);
/** A file's folder, as the file system names it: the editor may report one drive letter in either case. */
const parent = (uri: vscode.Uri): string => vscode.Uri.joinPath(uri, '..').fsPath;

export function registerMove(workspace: Workspace): vscode.Disposable[] {
  return [vscode.workspace.onDidRenameFiles(async (event) => {
    const edit = await update(workspace, event.files);
    if (edit) {
      await vscode.workspace.applyEdit(edit, { isRefactoring: true });
    }
  })];
}

/** The edit that keeps the moved classes' names, once the files are in their new places; nothing when no class changes namespace or the user says no. */
async function update(workspace: Workspace, files: readonly { oldUri: vscode.Uri; newUri: vscode.Uri }[]): Promise<vscode.WorkspaceEdit | undefined> {
  // A folder brings every PHP file now below it. A file that stays in its folder, renamed in place, keeps its namespace.
  const pairs: { from: vscode.Uri; to: vscode.Uri }[] = [];
  for (const { oldUri, newUri } of files.filter(({ newUri }) => setting(newUri) !== 'never')) {
    if (isPhp(oldUri) && isPhp(newUri)) {
      pairs.push({ from: oldUri, to: newUri });
    } else if (await vscode.workspace.fs.stat(newUri).then((stat) => (stat.type & vscode.FileType.Directory) !== 0, () => false)) {
      // The found files' names may spell the drive letter differently, but each is as long, so the rest is cut by length.
      const below = await vscode.workspace.findFiles(new vscode.RelativePattern(newUri, '**/*.php'), null, 2000);
      pairs.push(...below.filter(isPhp).map((to) => ({ from: vscode.Uri.parse(oldUri.toString() + to.toString().slice(newUri.toString().length)), to })));
    }
  }
  const moving = pairs.filter(({ from, to }) => parent(from) !== parent(to));
  if (moving.length === 0) {
    return undefined;
  }
  workspace.flush();
  const moves: Moved[] = [];
  for (const { from, to } of moving) {
    const doc = await workspace.docAt(to.toString());
    const [was, will] = await Promise.all([namespaceOf(vscode.Uri.joinPath(from, '..')), namespaceOf(vscode.Uri.joinPath(to, '..'))]);
    const declared = doc?.program.body.find((stmt) => stmt.kind === 'Namespace');
    // Only a file that was where composer.json says it should be follows the map to its new place.
    if (doc && was !== undefined && will && declared?.kind === 'Namespace' && declared.name?.name.toLowerCase() === was.toLowerCase()) {
      moves.push({ doc, namespace: will });
    }
  }
  if (moves.length === 0) {
    return undefined;
  }
  const names = moves.flatMap(({ doc }) => doc.info.symbols.filter((sym) => sym.members && !sym.container).map((sym) => sym.name));
  const docs = new Map<string, Doc>(moves.map(({ doc }) => [doc.uri, doc]));
  // The index may still hold a moved file under its old name.
  const gone = new Set(moving.map(({ from }) => from.toString()));
  await workspace.eachMentioning(names, undefined, (doc) => {
    if (!workspace.isFixed(doc.uri) && !docs.has(doc.uri) && !gone.has(doc.uri)) {
      docs.set(doc.uri, doc);
    }
  });
  const edits = moveEdits(moves, [...docs.values()], (kind, fqn) => workspace.index.lookup(kind, fqn).length > 0);
  const first = moves[0];
  const shown = vscode.workspace.asRelativePath(vscode.Uri.parse(first.doc.uri));
  if (!edits) {
    void vscode.window.showWarningMessage(vscode.l10n.t('{0} keeps its namespace: a name in the project could not keep its meaning with a plain edit (a group `use`, or a function the old namespace declares).', shown));
    return undefined;
  }
  if (edits.length === 0) {
    return undefined;
  }
  const touched = new Set(edits.map((edit) => edit.uri));
  if (setting(vscode.Uri.parse(first.doc.uri)) === 'prompt') {
    const message = moves.length === 1
      ? vscode.l10n.t('Move {0} to the namespace {1} and update the {2} files that name it?', shown, first.namespace, touched.size - 1)
      : vscode.l10n.t('Move {0} classes to their new folders\' namespaces and update the {1} files that name them?', moves.length, touched.size - moves.length);
    const yes = vscode.l10n.t('Update');
    const always = vscode.l10n.t('Always');
    const answer = await vscode.window.showInformationMessage(message, { modal: true }, yes, always);
    if (answer === always) {
      await vscode.workspace.getConfiguration('openphp.files').update('updateNamespaces', 'always', vscode.ConfigurationTarget.Global);
    } else if (answer !== yes) {
      return undefined;
    }
  }
  const edit = new vscode.WorkspaceEdit();
  for (const each of edits) {
    edit.replace(vscode.Uri.parse(each.uri), rangeOf(docs.get(each.uri)!, each), each.text);
  }
  return edit;
}
