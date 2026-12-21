/**
 * Moving and renaming PHP files or folders in the Explorer, which PSR-4 ties
 * to the names in them. Where composer.json maps the old and the new folder
 * to namespaces, each moved class takes the new one and every name of it in
 * the project follows (src/core/move.ts); a file given another name gives it
 * to the class it was named after. Each is one edit once the move is done, as
 * VS Code's own TypeScript support updates imports.
 * `openphp.files.updateNamespaces` and `openphp.files.renameClass` say
 * whether to ask first.
 *
 * The edit comes after the move rather than with it: a rename participant
 * holds up every rename in the editor while it works, and a question asked
 * from one holds up the move itself.
 */
import * as vscode from 'vscode';
import { folderOf, namespaceOf } from './launchpad';
import type { Name } from './core/ast';
import { movable, moveEdits, type Moved } from './core/move';
import type { Doc } from './core/service';
import { rangeOf, type Workspace } from './workspace';

type When = 'prompt' | 'always' | 'never';
type Setting = 'updateNamespaces' | 'renameClass' | 'moveWithNamespace';

const setting = (uri: vscode.Uri, name: Setting): When => vscode.workspace.getConfiguration('openphp.files', uri).get<When>(name, 'prompt');
const exists = (uri: vscode.Uri): Thenable<boolean> => vscode.workspace.fs.stat(uri).then(() => true, () => false);
const isPhp = (uri: vscode.Uri): boolean => /\.php$/i.test(uri.path) && !/\.blade\.php$/i.test(uri.path);
/** A file's folder, as the file system names it: the editor may report one drive letter in either case. */
const parent = (uri: vscode.Uri): string => vscode.Uri.joinPath(uri, '..').fsPath;
/** A file's name without `.php`: the class PSR-4 looks for in it. */
const stem = (uri: vscode.Uri): string => uri.path.slice(uri.path.lastIndexOf('/') + 1).replace(/\.php$/i, '');

/** The files and folders a rename of a class or a namespace is taking with it, by their new names: the names in them follow already, and nothing is asked. Entries expire if a previewed rename is cancelled. */
class ExpiringSet extends Set<string> {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  override add(value: string): this {
    const existing = this.timers.get(value);
    if (existing) {
      clearTimeout(existing);
    }
    super.add(value);
    const timer = setTimeout(() => {
      this.timers.delete(value);
      super.delete(value);
    }, 30_000);
    timer.unref();
    this.timers.set(value, timer);
    return this;
  }

  override delete(value: string): boolean {
    const existing = this.timers.get(value);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(value);
    }
    return super.delete(value);
  }

  override clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    super.clear();
  }
}
export const followed: Set<string> = new ExpiringSet();

export function registerMove(workspace: Workspace): vscode.Disposable[] {
  return [vscode.workspace.onDidRenameFiles(async (event) => {
    try {
      const files = event.files.filter(({ newUri }) => !followed.delete(newUri.toString()));
      let updated = 0;
      const edit = await update(workspace, files);
      if (edit && await vscode.workspace.applyEdit(edit, { isRefactoring: true })) {
        updated += edit.size;
      }
      for (const { oldUri, newUri } of files) {
        const renamed = await classRenamed(workspace, oldUri, newUri);
        if (renamed && await vscode.workspace.applyEdit(renamed, { isRefactoring: true })) {
          updated += renamed.size;
        }
      }
      if (updated > 0) {
        vscode.window.setStatusBarMessage(
          updated === 1 ? vscode.l10n.t('Updated references in 1 file.') : vscode.l10n.t('Updated references in {0} files.', updated),
          4000,
        );
      }
    } catch {
      // Ignore transient filesystem/editor errors during rename refactoring.
    }
  })];
}

/** Whether to go on: the setting says so, or the user does when asked. Always and Never are kept as the setting. */
async function agreed(uri: vscode.Uri, name: Setting, message: string, yes: string): Promise<boolean> {
  if (setting(uri, name) !== 'prompt') {
    return setting(uri, name) === 'always';
  }
  const always = vscode.l10n.t('Always');
  const never = vscode.l10n.t('Never');
  const answer = await vscode.window.showInformationMessage(message, { modal: true }, yes, always, never);
  if (answer === always) {
    await vscode.workspace.getConfiguration('openphp.files').update(name, 'always', vscode.ConfigurationTarget.Global);
  } else if (answer === never) {
    await vscode.workspace.getConfiguration('openphp.files').update(name, 'never', vscode.ConfigurationTarget.Global);
  }
  return answer === yes || answer === always;
}

/**
 * The edit that gives each file its new namespace and keeps every name of its classes, with the number of classes
 * and of files it changes; undefined where a name could not keep its meaning. `gone` holds what the index may
 * still know the files as.
 */
async function namespaced(workspace: Workspace, moves: Moved[], gone = new Set<string>(), place = (uri: string): vscode.Uri => vscode.Uri.parse(uri)):
Promise<{ edit: vscode.WorkspaceEdit; classes: number; files: number } | undefined> {
  const names = moves.flatMap(({ doc }) => doc.info.symbols.filter((sym) => sym.members && !sym.container).map((sym) => sym.name));
  const docs = new Map<string, Doc>(moves.map(({ doc }) => [doc.uri, doc]));
  await workspace.eachMentioning(names, undefined, (doc) => {
    if (!workspace.isFixed(doc.uri) && !docs.has(doc.uri) && !gone.has(doc.uri)) {
      docs.set(doc.uri, doc);
    }
  });
  // A recently moved or deleted file may still be in the index while its rename event is in flight.
  const movedUris = new Set(moves.map(({ doc }) => doc.uri));
  await Promise.all([...docs.keys()].map(async (uri) => {
    if (!movedUris.has(uri)) {
      const parsed = vscode.Uri.parse(uri);
      if (parsed.scheme === 'file' && !(await exists(parsed))) {
        docs.delete(uri);
      }
    }
  }));
  const edits = moveEdits(moves, [...docs.values()], (kind, fqn) => workspace.index.lookup(kind, fqn).length > 0);
  if (!edits) {
    return undefined;
  }
  const edit = new vscode.WorkspaceEdit();
  for (const each of edits) {
    edit.replace(place(each.uri), rangeOf(docs.get(each.uri)!, each), each.text);
  }
  return { edit, classes: names.length, files: new Set(edits.map((each) => each.uri)).size };
}

/** The name on a `namespace` line that holds an offset: what F2 renames there. */
export function namespaceAt(doc: Doc, offset: number): Name | undefined {
  return doc.program.body.flatMap((stmt) => (stmt.kind === 'Namespace' && stmt.name ? [stmt.name] : [])).find((name) => name.start <= offset && offset <= name.end);
}

/**
 * The edit that renames a namespace and every namespace below it, in the files that declare them and wherever
 * the project names their classes, as a move of those files would (src/core/move.ts). Where the files are where
 * composer.json's PSR-4 map says and it maps a folder to the new name, they move there too, the whole folder
 * when the new one is not there yet: `openphp.files.moveWithNamespace` says whether to ask. `at` is the file
 * the rename was asked in. Throws, with the reason, where the rename cannot be made; empty when the user says no.
 */
const PHP_NAMESPACE = /^[A-Za-z_\x80-\uffff][\w\x80-\uffff]*(\\[A-Za-z_\x80-\uffff][\w\x80-\uffff]*)*$/;
const PHP_IDENT = /^[A-Za-z_\x80-\uffff][\w\x80-\uffff]*$/;

export async function namespaceRenamed(workspace: Workspace, at: vscode.Uri, was: string, written: string): Promise<vscode.WorkspaceEdit> {
  const will = written.replace(/^\\/, '');
  const edit = new vscode.WorkspaceEdit();
  if (!PHP_NAMESPACE.test(will)) {
    throw new Error(vscode.l10n.t("'{0}' is not a valid PHP namespace.", written));
  }
  if (will.toLowerCase() === was.toLowerCase()) {
    if (will !== was) {
      throw new Error(vscode.l10n.t('Only the case differs, which PHP does not tell apart in a namespace: edit the line itself.'));
    }
    return edit;
  }
  const under = (namespace: string): boolean => namespace.toLowerCase() === was.toLowerCase() || namespace.toLowerCase().startsWith(`${was.toLowerCase()}\\`);
  workspace.flush();
  const moves: Moved[] = [];
  for (const [uri, info] of [...workspace.index.files]) {
    if (workspace.isFixed(uri) || !info.contexts.some((context) => under(context.namespace))) {
      continue;
    }
    const parsed = vscode.Uri.parse(uri);
    if (parsed.scheme === 'file' && !(await exists(parsed))) {
      continue;
    }
    const doc = await workspace.docAt(uri);
    if (doc) {
      const declared = movable(doc);
      if (declared === undefined || !under(declared)) {
        throw new Error(vscode.l10n.t('{0} declares more than classes under one namespace, so the namespace cannot be renamed with a plain edit.', vscode.workspace.asRelativePath(parsed)));
      }
      moves.push({ doc, namespace: will + declared.slice(was.length) });
    }
  }

  // The folders the map gives the old name and the new: the files move when each is where the map says.
  // A folder is cut off a name by its length, as above: the drive letter may be in either case.
  const inside = (root: vscode.Uri, uri: string): boolean => uri.toLowerCase().startsWith(`${root.toString().toLowerCase()}/`);
  const [oldRoot, newRoot] = await Promise.all([folderOf(vscode.Uri.joinPath(at, '..'), was), folderOf(vscode.Uri.joinPath(at, '..'), will)]);
  const mapped = oldRoot !== undefined && (await Promise.all(moves.map(async ({ doc }) =>
    inside(oldRoot, doc.uri) && (await namespaceOf(vscode.Uri.joinPath(vscode.Uri.parse(doc.uri), '..')))?.toLowerCase() === movable(doc)!.toLowerCase()))).every(Boolean);
  const placed = mapped && newRoot !== undefined && (await namespaceOf(newRoot))?.toLowerCase() === will.toLowerCase();
  const moved = (uri: string): vscode.Uri => vscode.Uri.parse(newRoot!.toString() + uri.slice(oldRoot!.toString().length));
  // A folder not there yet takes the old one whole; one that is, or that lies inside the old one, takes its files one by one.
  const whole = placed && !(await exists(newRoot)) && !inside(oldRoot, newRoot.toString());
  let moving = false;
  if (mapped && !placed) {
    void vscode.window.showInformationMessage(vscode.l10n.t('composer.json maps no folder to {0}, so the files stay where they are.', will));
  } else if (placed && setting(at, 'moveWithNamespace') !== 'never') {
    for (const { doc } of whole ? [] : moves) {
      if (await exists(moved(doc.uri))) {
        throw new Error(vscode.l10n.t('{0} is there already, so the files cannot move with the namespace.', vscode.workspace.asRelativePath(moved(doc.uri))));
      }
    }
    moving = setting(at, 'moveWithNamespace') === 'always';
    if (!moving) {
      const both = vscode.l10n.t('Rename and Move');
      const only = vscode.l10n.t('Rename Only');
      const always = vscode.l10n.t('Always');
      const never = vscode.l10n.t('Never');
      const answer = await vscode.window.showInformationMessage(
        vscode.l10n.t('Rename the namespace {0} to {1} in {2} files, and move {3} to {4}?', was, will, moves.length, vscode.workspace.asRelativePath(oldRoot), vscode.workspace.asRelativePath(newRoot)),
        { modal: true }, both, only, always, never);
      if (answer === undefined) {
        return edit;
      }
      if (answer === always) {
        await vscode.workspace.getConfiguration('openphp.files').update('moveWithNamespace', 'always', vscode.ConfigurationTarget.Global);
      } else if (answer === never) {
        await vscode.workspace.getConfiguration('openphp.files').update('moveWithNamespace', 'never', vscode.ConfigurationTarget.Global);
      }
      moving = answer === both || answer === always;
    }
  }

  const going = new Set(moving ? moves.map(({ doc }) => doc.uri) : []);
  const made = await namespaced(workspace, moves, undefined, (uri) => (going.has(uri) || (moving && whole && inside(oldRoot!, uri)) ? moved(uri) : vscode.Uri.parse(uri)));
  if (!made) {
    throw new Error(vscode.l10n.t('The namespace cannot be renamed: a name in the project could not keep its meaning with a plain edit (a group `use`, or a `use` line a block in braces has no place for).'));
  }
  // The editor applies the moves before the text edits, which address each file by its new name.
  for (const [from, to] of !moving ? [] : whole ? [[oldRoot!, newRoot!]] : [...going].map((uri) => [vscode.Uri.parse(uri), moved(uri)])) {
    followed.add(to.toString());
    edit.renameFile(from, to, { overwrite: false });
  }
  for (const [uri, edits] of made.edit.entries()) {
    edit.set(uri, edits);
  }
  return edit;
}

/**
 * The edit that gives one file the namespace its folder has and keeps every name of its classes, for the fix of a
 * namespace PSR-4 would not find; undefined where the file is not one PSR-4 places or a name could not keep its meaning.
 */
export async function namespaceFix(workspace: Workspace, uri: vscode.Uri, namespace: string): Promise<vscode.WorkspaceEdit | undefined> {
  const clean = namespace.trim().replace(/^\\/, '');
  if (!PHP_NAMESPACE.test(clean)) {
    return undefined;
  }
  workspace.flush();
  const doc = await workspace.docAt(uri.toString());
  const made = doc && await namespaced(workspace, [{ doc, namespace: clean }]);
  return made && made.files > 0 ? made.edit : undefined;
}

/** The edit that keeps the moved classes' names, once the files are in their new places; nothing when no class changes namespace or the user says no. */
async function update(workspace: Workspace, files: readonly { oldUri: vscode.Uri; newUri: vscode.Uri }[]): Promise<vscode.WorkspaceEdit | undefined> {
  // A folder brings every PHP file now below it. A file that stays in its folder, renamed in place, keeps its namespace.
  const pairs: { from: vscode.Uri; to: vscode.Uri }[] = [];
  for (const { oldUri, newUri } of files.filter(({ newUri }) => setting(newUri, 'updateNamespaces') !== 'never')) {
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
    const declared = doc && movable(doc)?.toLowerCase();
    // Only a file that was where composer.json says it should be follows the map to its new place.
    if (doc && was !== undefined && will && declared === was.toLowerCase() && declared !== will.toLowerCase()) {
      moves.push({ doc, namespace: will });
    }
  }
  if (moves.length === 0) {
    return undefined;
  }
  // The index may still hold a moved file under its old name.
  const made = await namespaced(workspace, moves, new Set(moving.map(({ from }) => from.toString())));
  const first = moves[0];
  const shown = vscode.workspace.asRelativePath(vscode.Uri.parse(first.doc.uri));
  if (!made) {
    void vscode.window.showWarningMessage(vscode.l10n.t('{0} keeps its namespace: a name in the project could not keep its meaning with a plain edit (a group `use`, or a function the old namespace declares).', shown));
    return undefined;
  }
  const refs = made.files - moves.length;
  const message = moves.length === 1
    ? (refs === 0
      ? vscode.l10n.t('Move {0} to the namespace {1}?', shown, first.namespace)
      : refs === 1
        ? vscode.l10n.t('Move {0} to the namespace {1} and update the 1 file that names it?', shown, first.namespace)
        : vscode.l10n.t('Move {0} to the namespace {1} and update the {2} files that name it?', shown, first.namespace, refs))
    : (refs === 0
      ? vscode.l10n.t('Move {0} classes to their new folders\' namespaces?', made.classes)
      : refs === 1
        ? vscode.l10n.t('Move {0} classes to their new folders\' namespaces and update the 1 file that names them?', made.classes)
        : vscode.l10n.t('Move {0} classes to their new folders\' namespaces and update the {1} files that name them?', made.classes, refs));
  return made.files > 0 && await agreed(vscode.Uri.parse(first.doc.uri), 'updateNamespaces', message, vscode.l10n.t('Update')) ? made.edit : undefined;
}

/**
 * The edit that gives a class the new name of its file, wherever the project names it: only for a file that
 * declared that one class and nothing else and was named after it, as PSR-4 has it, and only when the new name
 * can name a class. Nothing when the user says no.
 */
async function classRenamed(workspace: Workspace, oldUri: vscode.Uri, newUri: vscode.Uri): Promise<vscode.WorkspaceEdit | undefined> {
  const [was, will] = [stem(oldUri), stem(newUri)];
  if (!isPhp(oldUri) || !isPhp(newUri) || was === will || !PHP_IDENT.test(will)
    || setting(newUri, 'renameClass') === 'never') {
    return undefined;
  }
  workspace.flush();
  const doc = await workspace.docAt(newUri.toString());
  const declared = doc?.info.symbols.filter((sym) => !sym.container) ?? [];
  const [cls] = declared;
  if (!doc || declared.length !== 1 || !cls.members || cls.name !== was) {
    return undefined;
  }
  const message = vscode.l10n.t('Rename the class {0} to {1}, as its file was renamed, and update every name of it in the project?', was, will);
  if (!(await agreed(newUri, 'renameClass', message, vscode.l10n.t('Rename')))) {
    return undefined;
  }
  // The editor's own rename, which goes through the rename provider: one way to rename a class.
  const position = rangeOf(doc, { start: cls.nameStart, end: cls.nameEnd }).start;
  // The command takes the new name only for a file the editor has a document of ("Unexpected type" otherwise).
  await vscode.workspace.openTextDocument(newUri);
  const found = await vscode.commands.executeCommand<vscode.WorkspaceEdit | undefined>('vscode.executeDocumentRenameProvider', newUri, position, will);
  // The index may still hold the file under its old name.
  const edit = new vscode.WorkspaceEdit();
  for (const [uri, edits] of found?.entries() ?? []) {
    if (uri.toString() !== oldUri.toString()) {
      edit.set(uri, edits);
    }
  }
  return edit.size > 0 ? edit : undefined;
}
