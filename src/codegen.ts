/**
 * New from Package Template: the code generations the project's ide.json
 * files declare. It asks for the template, a class name and each parameter,
 * then writes the template's files as one edit, which Undo takes back. A file
 * already there is overwritten only when the user says so.
 */
import * as vscode from 'vscode';
import { fill, fillStub, plan, type Generation, type Parameter } from './core/codegen';
import { ideSources } from './idejson';
import type { Workspace } from './workspace';

/** What a caller already knows; anything missing is asked for. The integration suite answers everything this way. */
export interface TemplateRequest {
  /** The generation's id. */
  template?: string;
  name?: string;
  /** Parameter values, by variable. */
  values?: Record<string, string>;
  /** Whether to overwrite a file already there, instead of asking. */
  overwrite?: boolean;
}

/** The workspace folder to generate in: the active file's, or the first. */
function projectRoot(): vscode.WorkspaceFolder | undefined {
  const active = vscode.window.activeTextEditor?.document.uri;
  return (active && vscode.workspace.getWorkspaceFolder(active)) ?? vscode.workspace.workspaceFolders?.[0];
}

const exists = (uri: vscode.Uri): Thenable<boolean> => vscode.workspace.fs.stat(uri).then(() => true, () => false);

async function readText(uri: vscode.Uri): Promise<string | undefined> {
  const bytes = await vscode.workspace.fs.readFile(uri).then((data) => data, () => undefined);
  return bytes && bytes.length < 1 << 20 ? new TextDecoder().decode(bytes) : undefined;
}

/** The value of one parameter, asked for; undefined when the user cancels. An optional one left empty is the empty string. */
async function ask(workspace: Workspace, parameter: Parameter, values: Record<string, string>, step: string): Promise<string | undefined> {
  const title = `${step}: ${parameter.name}`;
  const skip = { label: vscode.l10n.t('(none)'), value: '' };
  const pick = async (items: { label: string; description?: string; value: string }[]): Promise<string | undefined> =>
    (await vscode.window.showQuickPick(parameter.optional ? [skip, ...items] : items, { title, placeHolder: parameter.name, matchOnDescription: true }))?.value;
  switch (parameter.type) {
    case 'checkbox':
    {
      // The default comes first, so Enter takes it.
      const yes = { label: vscode.l10n.t('Yes'), value: 'true' };
      const no = { label: vscode.l10n.t('No'), value: 'false' };
      return pick(parameter.defaultValue === 'false' ? [no, yes] : [yes, no]);
    }
    case 'combobox':
      return pick(Object.entries(parameter.options ?? {}).map(([value, label]) => ({ label, description: value === label ? undefined : value, value })));
    case 'class':
    case 'eloquent_class': {
      workspace.flush();
      const classes: { label: string; description?: string; value: string }[] = [];
      const add = (fqn: string): void => {
        const cut = fqn.lastIndexOf('\\');
        classes.push({ label: fqn.slice(cut + 1), description: cut > 0 ? fqn.slice(0, cut) : undefined, value: fqn });
      };
      if (parameter.type === 'eloquent_class') {
        workspace.index.descendants('Illuminate\\Database\\Eloquent\\Model').forEach((sym) => add(sym.fqn));
      } else {
        workspace.index.each('class', (sym) => void (sym.kind === 'class' && add(sym.fqn)));
      }
      if (classes.length === 0 && !parameter.optional) {
        void vscode.window.showWarningMessage(vscode.l10n.t('No matching classes are indexed for {0}.', parameter.name));
        return undefined;
      }
      return pick(classes.sort((a, b) => a.value.localeCompare(b.value)));
    }
    case 'calculated': {
      const value = parameter.template !== undefined ? fill(parameter.template, values) ?? '' : '';
      return parameter.hidden ? value : vscode.window.showInputBox({ title, value, prompt: parameter.name });
    }
    default:
      return vscode.window.showInputBox({
        title, prompt: parameter.name, value: parameter.defaultValue,
        validateInput: (value) => (!parameter.optional && value.trim() === '' ? vscode.l10n.t('{0} is required.', parameter.name) : undefined),
      });
  }
}

/** Creates the files of one of the project's code templates. Returns those written. */
async function newFromTemplate(workspace: Workspace, request: TemplateRequest = {}): Promise<vscode.Uri[]> {
  const root = projectRoot();
  if (!root) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a folder to create files from a template in it.'));
    return [];
  }
  const sources = await ideSources(root);
  const choices = sources.flatMap((source) => (source.generations ?? []).map((generation) => ({ generation, folder: source.folder })));
  if (choices.length === 0) {
    void vscode.window.showInformationMessage(vscode.l10n.t('No ide.json in this project declares a code template.'));
    return [];
  }
  const chosen = request.template !== undefined
    ? choices.find((choice) => choice.generation.id === request.template)
    : (await vscode.window.showQuickPick(choices.map((choice) => ({
      label: choice.generation.name, description: vscode.workspace.asRelativePath(choice.folder), choice,
    })), { title: vscode.l10n.t('New from Package Template'), placeHolder: vscode.l10n.t('Template to create files from'), matchOnDescription: true }))?.choice;
  if (!chosen) {
    return [];
  }
  const generation: Generation = chosen.generation;
  const totalSteps = 1 + generation.parameters.filter((p) => !p.hidden).length;
  const stepTitle = (step: number): string => (totalSteps > 1 ? vscode.l10n.t('{0} ({1}/{2})', generation.name, step, totalSteps) : generation.name);
  const namePrompt = generation.inputFilter === 'migration'
    ? vscode.l10n.t('Migration name in snake_case, such as create_orders_table')
    : generation.inputFilter === 'className'
      ? (generation.classSuffix
        ? vscode.l10n.t('Class name without folders; {0} is added to it', generation.classSuffix)
        : vscode.l10n.t('Class name without folders, such as Report'))
      : (generation.classSuffix
        ? vscode.l10n.t('Name of the new class, with folders as Admin/Report; {0} is added to it', generation.classSuffix)
        : vscode.l10n.t('Name of the new class, with folders as Admin/Report'));
  const nameError = generation.inputFilter === 'migration'
    ? vscode.l10n.t('Use lowercase letters, digits, and underscores only (e.g. create_orders_table).')
    : generation.inputFilter === 'className'
      ? vscode.l10n.t('Use a valid PHP class name without slashes.')
      : vscode.l10n.t('This template does not take that name.');
  const name = request.name ?? await vscode.window.showInputBox({
    title: stepTitle(1),
    prompt: namePrompt,
    validateInput: (value) => (generation.pattern.test(value) ? undefined : nameError),
  });
  if (!name || !generation.pattern.test(name)) {
    return [];
  }
  const values: Record<string, string> = {};
  let step = 1;
  for (const parameter of generation.parameters) {
    if (!parameter.hidden) {
      step++;
    }
    const value = request.values?.[parameter.variable] ?? await ask(workspace, parameter, values, stepTitle(step));
    if (value === undefined) {
      return [];
    }
    values[parameter.variable] = value;
  }

  const edit = new vscode.WorkspaceEdit();
  const written: vscode.Uri[] = [];
  const failed: string[] = [];
  for (const file of generation.files) {
    const base = [file.baseClass, file.fallbackBaseClass].flatMap((fqn) => fqn ? workspace.index.lookup('class', fqn.replace(/^\\/, '')) : [])[0];
    const planned = plan(generation, file, name, values, base ? { fqn: `\\${base.fqn}`, isInterface: base.kind === 'interface' } : undefined);
    // A stub written from the project's root, `/stubs/x.stub`, is the project's own copy when it has one, else the package's.
    const rootPrefix = `${root.uri.path.replace(/\/+$/, '')}/`;
    const withinRoot = (candidate: vscode.Uri): boolean => (process.platform === 'win32'
      ? candidate.path.toLowerCase().startsWith(rootPrefix.toLowerCase())
      : candidate.path.startsWith(rootPrefix));
    const stubAt = (path: string): vscode.Uri[] => (path.startsWith('/')
      ? [vscode.Uri.joinPath(root.uri, path), vscode.Uri.joinPath(chosen.folder, path.slice(1))]
      : [vscode.Uri.joinPath(chosen.folder, path)]).filter(withinRoot);
    let stub: string | undefined;
    for (const uri of file.stub ? [...stubAt(file.stub.path), ...(file.stub.fallbackPath ? stubAt(file.stub.fallbackPath) : [])] : []) {
      stub = await readText(uri);
      if (stub !== undefined) {
        break;
      }
    }
    const contents = planned && stub !== undefined && file.stub ? fillStub(stub, file.stub.parameters, planned.values) : undefined;
    if (!planned || contents === undefined) {
      failed.push(planned?.path ?? file.name ?? generation.name);
      continue;
    }
    const uri = vscode.Uri.joinPath(root.uri, planned.path);
    if (await exists(uri)) {
      const overwrite = vscode.l10n.t('Overwrite');
      const answer = request.overwrite ?? (await vscode.window.showWarningMessage(
        vscode.l10n.t('{0} already exists. Overwrite it?', planned.path), { modal: true }, overwrite)) === overwrite;
      if (!answer) {
        continue;
      }
    }
    edit.createFile(uri, { overwrite: true, contents: new TextEncoder().encode(contents) });
    written.push(uri);
  }
  if (failed.length > 0) {
    void vscode.window.showWarningMessage(vscode.l10n.t('The template could not make {0}: its stub is missing or a value it needs was not given.', failed.join(', ')));
  }
  if (written.length === 0 || !await vscode.workspace.applyEdit(edit)) {
    return [];
  }
  await vscode.window.showTextDocument(written[0]);
  if (written.length > 1) {
    vscode.window.setStatusBarMessage(
      vscode.l10n.t('Created {0} files: {1}', written.length, written.map((u) => vscode.workspace.asRelativePath(u, false)).join(', ')),
      5000,
    );
  }
  return written;
}

export function registerCodegen(workspace: Workspace): vscode.Disposable[] {
  return [vscode.commands.registerCommand('openphp.newFromTemplate', (request?: TemplateRequest) => newFromTemplate(workspace, request))];
}
