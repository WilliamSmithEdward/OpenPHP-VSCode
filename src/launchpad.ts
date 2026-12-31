/**
 * The OpenPHP side bar and the commands behind it. One table lists the
 * actions; the tree draws it, and the same commands are in the Command Palette.
 */
import { execFile } from 'node:child_process';
import * as vscode from 'vscode';
import { counterpart, nearest, testSource } from './core/phpunit';
import { autoloads, classSource, composerKeys, composerScripts, fileFor, installedPackage, namespaceFor, requireProblem, testFileFor, type ClassKind } from './core/psr4';
import { lowestVersion } from './core/versions';
import type { Workspace } from './workspace';

interface Action {
  label: string;
  /** What the action does, in a sentence, for its tooltip. */
  tip?: string;
  icon: string;
  command: string;
  args?: unknown[];
  /** Acts on the PHP file in the editor, which the row names. */
  onFile?: boolean;
}

/**
 * The launchpad's groups and their actions, in the order the tree shows them. A label and a tip are the English
 * text, and are translated where they are shown, so code and tests can name an action by its label. No two actions
 * share an icon, so each can be found again by it.
 */
export const GROUPS: { label: string; actions: Action[] }[] = [
  {
    label: 'Run',
    actions: [
      { label: 'Run Current File', tip: 'Runs the PHP file in the editor with openphp.php.executable, in the Terminal panel.', icon: 'play', command: 'openphp.runFile', onFile: true },
      { label: 'Start Built-in Web Server', tip: "Serves the workspace folder with PHP's built-in web server, at openphp.server.address.", icon: 'globe', command: 'openphp.startServer' },
    ],
  },
  {
    label: 'Debug',
    actions: [
      { label: 'Debug Current File', tip: 'Runs the PHP file in the editor with Xdebug, stopping at breakpoints.', icon: 'debug-alt', command: 'openphp.debugFile', onFile: true },
      { label: 'Debug Built-in Web Server', tip: "Starts PHP's built-in web server with Xdebug, so every request it answers stops at breakpoints.", icon: 'debug', command: 'openphp.debugServer' },
      { label: 'Listen for Xdebug', tip: 'Waits for Xdebug to connect, from a web server, a container or a command line started elsewhere.', icon: 'radio-tower', command: 'openphp.listenForXdebug' },
    ],
  },
  {
    label: 'Profile',
    actions: [
      { label: 'Profile Current File', tip: "Runs the PHP file in the editor with Xdebug's profiler and shows where the time went.", icon: 'dashboard', command: 'openphp.profileFile', onFile: true },
      { label: 'Open Xdebug Profile...', tip: 'Opens a cachegrind.out file Xdebug wrote, in the Profile view below.', icon: 'folder-opened', command: 'openphp.openProfile' },
    ],
  },
  {
    label: 'Test',
    actions: [
      { label: 'Run All Tests', tip: 'Runs every test the Testing view lists, PHPUnit and Pest tests among them.', icon: 'run-all', command: 'testing.runAll' },
      { label: 'Go to Test', tip: 'Opens the test of the class in the editor, or the class a test is of, and offers to create a test that is not there.', icon: 'go-to-file', command: 'openphp.goToTest', onFile: true },
      { label: 'Open Test Explorer', tip: 'Shows the tests in the Testing view, to run, debug or cover them one by one.', icon: 'beaker', command: 'workbench.view.testing.focus' },
    ],
  },
  {
    label: 'Composer',
    actions: [
      { label: 'Install', tip: 'Runs composer install: the packages composer.lock names, at their locked versions.', icon: 'cloud-download', command: 'openphp.composer', args: ['install'] },
      { label: 'Update', tip: 'Runs composer update: the newest versions composer.json allows, written to composer.lock.', icon: 'sync', command: 'openphp.composer', args: ['update'] },
      { label: 'Dump Autoload', tip: "Runs composer dump-autoload, so Composer's autoloader finds classes added or moved.", icon: 'list-tree', command: 'openphp.composer', args: ['dump-autoload'] },
      { label: 'Require Package...', tip: 'Asks for packages and adds them to composer.json with composer require.', icon: 'add', command: 'openphp.composer', args: ['require'] },
      { label: 'Run Script...', tip: 'Runs one of the scripts composer.json declares.', icon: 'terminal', command: 'openphp.composer', args: ['run-script'] },
    ],
  },
  {
    label: 'Create',
    actions: [
      { label: 'New Class...', tip: "Creates a class file in the active file's folder, in the namespace composer.json gives it.", icon: 'symbol-class', command: 'openphp.newFile', args: [{ kind: 'class' }] },
      { label: 'New Interface...', tip: "Creates an interface file in the active file's folder, in the namespace composer.json gives it.", icon: 'symbol-interface', command: 'openphp.newFile', args: [{ kind: 'interface' }] },
      { label: 'New Trait...', tip: "Creates a trait file in the active file's folder, in the namespace composer.json gives it.", icon: 'symbol-structure', command: 'openphp.newFile', args: [{ kind: 'trait' }] },
      { label: 'New Enum...', tip: "Creates an enum file in the active file's folder, in the namespace composer.json gives it.", icon: 'symbol-enum', command: 'openphp.newFile', args: [{ kind: 'enum' }] },
    ],
  },
  {
    label: 'Workspace',
    actions: [
      { label: 'Analyse Workspace', tip: "Runs the project's own PHPStan, Psalm and PHP_CodeSniffer, those it has, over the whole project and lists their problems.", icon: 'checklist', command: 'openphp.analyseWorkspace' },
      { label: 'Reindex Workspace', tip: 'Reads every PHP file in the workspace again, for when the index has missed a change.', icon: 'refresh', command: 'openphp.reindex' },
      { label: 'Open Settings', tip: "Shows OpenPHP's settings.", icon: 'gear', command: 'openphp.openSettings' },
      { label: 'Show Log', tip: "Shows OpenPHP's log in the Output panel.", icon: 'output', command: 'openphp.showLog' },
      { label: 'Get Started', tip: 'Opens the walkthrough: PHP, the PHP version, finding your way around, debugging, tests and the brace style.', icon: 'mortar-board', command: 'workbench.action.openWalkthrough', args: ['WilliamSmithE.openphp#openphp.start', false] },
    ],
  },
];
/** The Composer commands the quick pick offers, named in words. Made when asked for, so each label is in the editor's language. */
const composerCommands = (): (vscode.QuickPickItem & { command: string })[] => [
  ['install', vscode.l10n.t('Install')], ['update', vscode.l10n.t('Update')], ['dump-autoload', vscode.l10n.t('Dump Autoload')],
  ['require', vscode.l10n.t('Require')], ['run-script', vscode.l10n.t('Run Script')], ['validate', vscode.l10n.t('Validate')],
  ['outdated', vscode.l10n.t('Outdated')],
].map(([command, label]) => ({ label, description: `composer ${command}`, command }));
/** The kinds New PHP File creates, with the icon and words each has. */
const classKinds = (): (vscode.QuickPickItem & { classKind: ClassKind })[] => [
  { label: `$(symbol-class) ${vscode.l10n.t('Class')}`, classKind: 'class' },
  { label: `$(symbol-interface) ${vscode.l10n.t('Interface')}`, classKind: 'interface' },
  { label: `$(symbol-structure) ${vscode.l10n.t('Trait')}`, classKind: 'trait' },
  { label: `$(symbol-enum) ${vscode.l10n.t('Enum')}`, classKind: 'enum' },
];

type Row = { group: (typeof GROUPS)[number] } | { action: Action } | { status: string; detail: string; icon: string; tooltip?: string; warn?: boolean; action?: Action };

interface NewFileRequest {
  kind?: ClassKind;
  name?: string;
  folder?: vscode.Uri;
}

const setting = <T>(name: string, scope?: vscode.Uri): T => vscode.workspace.getConfiguration('openphp', scope).get<T>(name)!;

/** The workspace folder an action applies to: the active file's, else the first. */
export function activeFolder(): vscode.WorkspaceFolder | undefined {
  const active = vscode.window.activeTextEditor?.document.uri;
  return (active && vscode.workspace.getWorkspaceFolder(active)) ?? vscode.workspace.workspaceFolders?.[0];
}

async function exists(uri: vscode.Uri): Promise<boolean> {
  return vscode.workspace.fs.stat(uri).then(() => true, () => false);
}

/** Runs a program in the Terminal panel as a task, so its output stays readable and it can be stopped or rerun. */
function runTask(name: string, executable: string, args: string[], folder: vscode.WorkspaceFolder | undefined, cwd = folder?.uri): Thenable<vscode.TaskExecution> {
  const task = new vscode.Task(
    { type: 'openphp', task: name }, folder ?? vscode.TaskScope.Workspace, name, 'OpenPHP',
    new vscode.ShellExecution(executable, args, { cwd: cwd?.fsPath }),
  );
  task.presentationOptions = { reveal: vscode.TaskRevealKind.Always, clear: true };
  return vscode.tasks.executeTask(task);
}

/** The installed PHP version, or undefined when the configured executable does not run. */
function phpVersion(): Promise<string | undefined> {
  if (!vscode.workspace.isTrusted) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    execFile(setting<string>('php.executable'), ['--version'], { timeout: 5000, windowsHide: true }, (error, stdout) => {
      resolve(error ? undefined : /^PHP (\S+)/.exec(stdout)?.[1]);
    });
  });
}

/**
 * Whether the PHP executable can be started at all. When the system finds no
 * such program, says so with a way to the setting, rather than leaving a task
 * to fail in the terminal with the shell's own message. Anything else, a
 * wrapper that does not take `--version` among them, is left to the task.
 */
function executableFound(key: 'php.executable' | 'composer.executable', name: string, scope?: vscode.Uri): Promise<boolean> {
  const executable = setting<string>(key, scope);
  return new Promise((resolve) => {
    execFile(executable, ['--version'], { timeout: 5000, windowsHide: true }, (error) => {
      if ((error as NodeJS.ErrnoException | null)?.code !== 'ENOENT') {
        resolve(true);
        return;
      }
      const open = vscode.l10n.t('Open Settings');
      void vscode.window.showWarningMessage(
        vscode.l10n.t("{0} was not found at '{1}'. Set openphp.{2} to the {0} to run, or to a command that runs {0} in a container.", name, executable, key), open,
      ).then((chosen) => chosen === open && vscode.commands.executeCommand('openphp.openSettings', `openphp.${key}`));
      resolve(false);
    });
  });
}

function phpFound(scope?: vscode.Uri): Promise<boolean> {
  return executableFound('php.executable', 'PHP', scope);
}

/** The file to run, debug or profile: the one the Explorer passes, else the active editor's when it holds PHP on disk. */
export function phpFileOf(resource?: vscode.Uri): vscode.Uri | undefined {
  const document = vscode.window.activeTextEditor?.document;
  const uri = resource ?? (document?.languageId === 'php' ? document.uri : undefined);
  return uri?.scheme === 'file' ? uri : undefined;
}

async function runFile(resource?: vscode.Uri): Promise<void> {
  if (!vscode.workspace.isTrusted) {
    return;
  }
  const uri = phpFileOf(resource);
  if (!uri) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a PHP file to run it.'));
    return;
  }
  await vscode.workspace.textDocuments.find((document) => document.uri.toString() === uri.toString())?.save();
  if (!(await phpFound(uri))) {
    return;
  }
  // The task starts in the workspace folder, and the path is given from there. PHP on this machine reads it the same
  // as a full path, and a PHP executable that is a wrapper around a container finds the file where the folder is mounted.
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  const relative = vscode.workspace.asRelativePath(uri, false);
  await runTask(vscode.l10n.t('Run {0}', relative), setting('php.executable', uri), [folder ? relative : uri.fsPath], folder);
}

let activeServer: { execution: vscode.TaskExecution; address: string; folder: vscode.WorkspaceFolder } | undefined;
let serverStatus: vscode.StatusBarItem | undefined;

function updateServerStatus(): void {
  if (!serverStatus) {
    return;
  }
  if (activeServer) {
    serverStatus.text = `$(globe) ${activeServer.address}`;
    serverStatus.tooltip = vscode.l10n.t('PHP built-in web server running on http://{0} (click to open, restart, or stop)', activeServer.address);
    serverStatus.show();
  } else {
    serverStatus.hide();
  }
}

async function startServer(): Promise<void> {
  if (!vscode.workspace.isTrusted) {
    return;
  }
  if (activeServer) {
    const open = vscode.l10n.t('Open in Browser');
    const restart = vscode.l10n.t('Restart Server');
    const stop = vscode.l10n.t('Stop Server');
    const chosen = await vscode.window.showQuickPick(
      [
        { label: `$(globe) ${open}`, description: `http://${activeServer.address}`, action: 'open' as const },
        { label: `$(debug-restart) ${restart}`, action: 'restart' as const },
        { label: `$(debug-stop) ${stop}`, action: 'stop' as const },
      ],
      { title: vscode.l10n.t('PHP Built-in Web Server ({0})', activeServer.address) },
    );
    if (!chosen) {
      return;
    }
    if (chosen.action === 'open') {
      await vscode.env.openExternal(vscode.Uri.parse(`http://${activeServer.address}`));
      return;
    }
    const prev = activeServer;
    activeServer = undefined;
    updateServerStatus();
    prev.execution.terminate();
    if (chosen.action === 'stop') {
      return;
    }
  }
  const folder = activeFolder();
  if (!folder) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a folder to serve it.'));
    return;
  }
  if (!(await phpFound(folder.uri))) {
    return;
  }
  const address = setting<string>('server.address', folder.uri);
  const execution = await runTask(vscode.l10n.t('Serve {0}', folder.name), setting('php.executable', folder.uri), ['-S', address, '-t', await serverRoot(folder)], folder);
  activeServer = { execution, address, folder };
  updateServerStatus();
  await offerBrowser(vscode.l10n.t("PHP's built-in web server is starting on {0}.", address), address);
}

/** The folder the built-in web server serves, relative to the workspace folder: the setting's, else `public` when there is one. */
export async function serverRoot(folder: vscode.WorkspaceFolder): Promise<string> {
  return setting<string>('server.documentRoot', folder.uri) || (await exists(vscode.Uri.joinPath(folder.uri, 'public')) ? 'public' : '.');
}

/** Says the server is starting, with a button that opens its address in the browser. */
export async function offerBrowser(message: string, address: string): Promise<void> {
  const open = vscode.l10n.t('Open in Browser');
  if (await vscode.window.showInformationMessage(message, open) === open) {
    await vscode.env.openExternal(vscode.Uri.parse(`http://${address}`));
  }
}

/**
 * Runs a Composer command in the folder of a composer.json: the one given, else the active folder's. `require`
 * asks for the package, and `run-script` for the script when none is given.
 */
async function composer(subcommand?: string, script?: string, manifest?: vscode.Uri): Promise<void> {
  if (!vscode.workspace.isTrusted) {
    return;
  }
  const chosen = subcommand ?? (await vscode.window.showQuickPick(composerCommands(), {
    title: vscode.l10n.t('Run Composer Command'), placeHolder: vscode.l10n.t('Composer command to run'),
  }))?.command;
  if (!chosen) {
    return;
  }
  const folder = manifest ? vscode.workspace.getWorkspaceFolder(manifest) : activeFolder();
  const active = vscode.window.activeTextEditor?.document.uri;
  const nearest = !manifest && active?.scheme === 'file' ? await composerOf(vscode.Uri.joinPath(active, '..')) : undefined;
  const json = manifest ?? (nearest ? vscode.Uri.joinPath(nearest.at, 'composer.json') : folder && vscode.Uri.joinPath(folder.uri, 'composer.json'));
  // Without a composer.json Composer has nothing to work on, except `require`, which writes one.
  if (chosen !== 'require' && !(json && await exists(json))) {
    void vscode.window.showWarningMessage(folder ? vscode.l10n.t('There is no composer.json in {0}.', folder.name)
      : vscode.l10n.t('Open a folder with a composer.json to run Composer in it.'));
    return;
  }
  if (!folder && !manifest) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a folder to run Composer in it.'));
    return;
  }
  const args = [chosen];
  if (chosen === 'require') {
    // Composer takes several packages, each with an optional version, and flags such as --dev: each is a word of its own.
    const name = await vscode.window.showInputBox({
      title: vscode.l10n.t('Composer: Require Package'),
      prompt: vscode.l10n.t('Packages to require, each as vendor/package or vendor/package:^1.0, and any flags such as --dev'),
      placeHolder: 'vendor/package',
      validateInput: (value) => requireProblem(value.trim().split(/\s+/).filter(Boolean)),
    });
    if (!name?.trim()) {
      return;
    }
    args.push(...name.trim().split(/\s+/));
  } else if (chosen === 'run-script') {
    const raw = json && await exists(json) ? new TextDecoder().decode(await vscode.workspace.fs.readFile(json)) : '';
    const names = raw ? composerScripts(raw).map((found) => found.name) : [];
    let parsed: { scripts?: Record<string, string | string[]>; 'scripts-descriptions'?: Record<string, string> } | undefined;
    try {
      parsed = raw ? JSON.parse(raw) as typeof parsed : undefined;
    } catch {
      parsed = undefined;
    }
    const preview = (value: string | string[] | undefined): string | undefined => {
      const text = Array.isArray(value) ? value.join(' && ') : typeof value === 'string' ? value : undefined;
      return text && text.length > 80 ? `${text.slice(0, 77)}...` : text;
    };
    const items = names.map((label) => ({
      label,
      description: preview(parsed?.scripts?.[label]),
      detail: typeof parsed?.['scripts-descriptions']?.[label] === 'string' ? parsed['scripts-descriptions'][label] : undefined,
    }));
    const picked = script ? { label: script } : (items.length > 0
      ? await vscode.window.showQuickPick(items, { title: vscode.l10n.t('Composer: Run Script'), placeHolder: vscode.l10n.t('Script to run'), matchOnDescription: true })
      : void vscode.window.showInformationMessage(vscode.l10n.t('composer.json declares no scripts.')));
    if (!picked) {
      return;
    }
    args.push(picked.label);
  }
  if (!(await executableFound('composer.executable', 'Composer', folder?.uri))) {
    return;
  }
  // A composer.json below the workspace folder is run where it is.
  const cwd = json && vscode.Uri.joinPath(json, '..');
  await runTask(`composer ${args.join(' ')}`, setting('composer.executable', folder?.uri), args, folder, cwd);
}

/** The PSR-4 namespace of a folder, from the nearest composer.json at or above it inside the workspace. */
export async function namespaceOf(folder: vscode.Uri): Promise<string | undefined> {
  const manifest = await composerOf(folder);
  return manifest && namespaceFor(folder.path.slice(manifest.at.path.length), manifest.json);
}

/** The folder the PSR-4 map of the nearest composer.json at or above `folder` gives a namespace: where its classes' files go. */
export async function folderOf(folder: vscode.Uri, namespace: string): Promise<vscode.Uri | undefined> {
  const manifest = await composerOf(folder);
  const relative = manifest && fileFor(`${namespace}\\X`, manifest.json);
  return relative ? vscode.Uri.joinPath(manifest.at, relative, '..') : undefined;
}

/** Whether the PSR-4 map of the nearest composer.json keeps a name in the project's own folders. */
export async function autoloadsOf(folder: vscode.Uri): Promise<((fqn: string) => boolean) | undefined> {
  const manifest = await composerOf(folder);
  return manifest && ((fqn) => autoloads(fqn, manifest.json));
}

/**
 * The file the PSR-4 map of the nearest composer.json gives a class that a file in `folder` names, when it is
 * not there yet. Undefined when no map holds the name or the file exists.
 */
export async function classFileOf(folder: vscode.Uri, fqn: string): Promise<vscode.Uri | undefined> {
  const manifest = await composerOf(folder);
  const relative = manifest && fileFor(fqn, manifest.json);
  const file = relative ? vscode.Uri.joinPath(manifest.at, relative) : undefined;
  return file && !(await exists(file)) ? file : undefined;
}

/** The PHP version composer.json declares via `config.platform.php` or `require.php`, ignoring `openphp.php.version`. */
async function composerPhpVersion(folder: vscode.Uri): Promise<string | undefined> {
  const json = (await composerOf(folder))?.json as { config?: { platform?: { php?: unknown } }; require?: { php?: unknown } } | undefined;
  const platform = json?.config?.platform?.php;
  const required = json?.require?.php;
  return typeof platform === 'string' ? lowestVersion(platform) : typeof required === 'string' ? lowestVersion(required) : undefined;
}

/**
 * The PHP version a folder's code is written for: the `openphp.php.version`
 * setting, else composer.json's `config.platform.php`, else the lowest version
 * its `require.php` allows.
 */
export async function phpVersionOf(folder: vscode.Uri): Promise<string | undefined> {
  const set = vscode.workspace.getConfiguration('openphp.php', folder).get<string>('version', '');
  if (/^\d+\.\d+$/.test(set)) {
    return set;
  }
  return composerPhpVersion(folder);
}

const composerCache = new Map<string, Promise<{ at: vscode.Uri; json: unknown } | undefined>>();
const manifestCache = new Map<string, Promise<{ at: vscode.Uri; json: unknown } | undefined>>();

/** Drops cached `composer.json` lookups so subsequent reads see changes on disk immediately. */
export function clearComposerCache(): void {
  composerCache.clear();
  manifestCache.clear();
}

/** The nearest composer.json at or above a folder, inside its workspace folder, and where it is. */
function composerOf(folder: vscode.Uri): Promise<{ at: vscode.Uri; json: unknown } | undefined> {
  const key = folder.toString();
  let cached = composerCache.get(key);
  if (cached) {
    return cached;
  }
  cached = (async () => {
    const top = vscode.workspace.getWorkspaceFolder(folder)?.uri ?? folder;
    for (let at = folder; ; at = vscode.Uri.joinPath(at, '..')) {
      const manifest = vscode.Uri.joinPath(at, 'composer.json');
      const mKey = manifest.toString();
      let entry = manifestCache.get(mKey);
      if (!entry) {
        entry = (async () => {
          if (!(await exists(manifest))) {
            return undefined;
          }
          try {
            return { at, json: JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(manifest))) as unknown };
          } catch {
            return undefined;
          }
        })();
        manifestCache.set(mKey, entry);
      }
      const found = await entry;
      if (found) {
        return found;
      }
      const samePath = (a: string, b: string): boolean => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
      if (samePath(at.path, top.path) || samePath(at.path, vscode.Uri.joinPath(at, '..').path)) {
        return undefined;
      }
    }
  })();
  composerCache.set(key, cached);
  return cached;
}

/** Creates a class-like file. The Explorer passes a folder; the launchpad passes the kind; anything missing is asked for. */
async function newFile(request?: vscode.Uri | NewFileRequest): Promise<vscode.Uri | undefined> {
  const asked: NewFileRequest = request instanceof vscode.Uri ? { folder: request } : request ?? {};
  const active = vscode.window.activeTextEditor?.document.uri;
  const folder = asked.folder ?? (active?.scheme === 'file' ? vscode.Uri.joinPath(active, '..') : vscode.workspace.workspaceFolders?.[0]?.uri);
  if (!folder) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a folder to create a PHP file in it.'));
    return undefined;
  }
  const kind = asked.kind ?? (await vscode.window.showQuickPick(classKinds(), {
    title: vscode.l10n.t('New PHP Class, Interface, Trait or Enum'), placeHolder: vscode.l10n.t('What to create'),
  }))?.classKind;
  if (!kind) {
    return undefined;
  }
  // Each kind has whole sentences of its own, since a translation may need the kind's word in another form.
  const where = vscode.workspace.asRelativePath(folder);
  const baseNs = await namespaceOf(folder);
  const location = baseNs ? `${where} (${baseNs})` : where;
  const words = {
    class: [vscode.l10n.t('New PHP Class'), vscode.l10n.t('Name of the new class in {0} (supports Subfolder/Name)', location)],
    interface: [vscode.l10n.t('New PHP Interface'), vscode.l10n.t('Name of the new interface in {0} (supports Subfolder/Name)', location)],
    trait: [vscode.l10n.t('New PHP Trait'), vscode.l10n.t('Name of the new trait in {0} (supports Subfolder/Name)', location)],
    enum: [vscode.l10n.t('New PHP Enum'), vscode.l10n.t('Name of the new enum in {0} (supports Subfolder/Name)', location)],
  }[kind];
  const splitInput = (value: string): string[] => value.replace(/\\/g, '/').split('/').filter((part) => part.length > 0);
  // A name is checked as it is typed: what PHP accepts, and no file of that name already there.
  const rawName = asked.name ?? await vscode.window.showInputBox({
    title: words[0],
    prompt: words[1],
    placeHolder: { class: 'UserRepository', interface: 'Repository', trait: 'HasTimestamps', enum: 'Status' }[kind],
    validateInput: async (value) => {
      const parts = splitInput(value);
      if (parts.length === 0 || value.startsWith('/') || value.endsWith('/') || !parts.every((part) => /^[A-Za-z_]\w*$/.test(part))) {
        return vscode.l10n.t('Use letters, digits and underscores, not starting with a digit.');
      }
      const target = vscode.Uri.joinPath(folder, ...parts.slice(0, -1), `${parts[parts.length - 1]}.php`);
      return await exists(target) ? vscode.l10n.t('{0}.php is already in this folder.', parts.join('/')) : undefined;
    },
  });
  if (!rawName) {
    return undefined;
  }
  const parts = splitInput(rawName);
  const dirs = parts.slice(0, -1);
  const name = parts[parts.length - 1];
  const targetFolder = dirs.length > 0 ? vscode.Uri.joinPath(folder, ...dirs) : folder;
  const uri = vscode.Uri.joinPath(targetFolder, `${name}.php`);
  if (await exists(uri)) {
    void vscode.window.showErrorMessage(vscode.l10n.t('{0} already exists.', vscode.workspace.asRelativePath(uri)));
    return undefined;
  }
  if (dirs.length > 0) {
    await vscode.workspace.fs.createDirectory(targetFolder);
  }
  const ns = (await namespaceOf(targetFolder)) ?? (baseNs && dirs.length > 0 ? `${baseNs}\\${dirs.join('\\')}` : baseNs);
  const source = classSource(kind, name, ns);
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(source));
  const editor = await vscode.window.showTextDocument(uri);
  // The caret goes on the opening brace's line, ready for the first member.
  const brace = editor.document.positionAt(source.lastIndexOf('{') + 1);
  editor.selection = new vscode.Selection(brace, brace);
  return uri;
}

interface GoToTestRequest {
  /** Create a test that is not there without asking: where the class's place says, or at this path from composer.json's folder. */
  create?: boolean | string;
}

/**
 * Opens the test of the class in the editor, or the class a test is of. The two answer to each other by file name,
 * `User.php` and `UserTest.php`, which holds for Pest's tests too; of several, the one whose folders match wins,
 * and a tie is asked about. A class with no test is offered one, where its place in its namespace puts it.
 */
async function goToTest(request: GoToTestRequest = {}): Promise<vscode.Uri | undefined> {
  const from = phpFileOf();
  if (!from) {
    void vscode.window.showWarningMessage(vscode.l10n.t('Open a PHP file to go to its test.'));
    return undefined;
  }
  const base = from.path.slice(from.path.lastIndexOf('/') + 1).replace(/\.php$/i, '');
  const wanted = counterpart(base);
  const found = await vscode.workspace.findFiles(`**/${wanted.name}.php`, '**/{node_modules,vendor}/**', 50);
  if (found.length > 0) {
    const best = nearest(from.path, found.map((uri) => uri.path)).map((path) => found.find((uri) => uri.path === path)!);
    const target = best.length === 1 ? best[0] : (await vscode.window.showQuickPick(
      best.map((uri) => ({ label: vscode.workspace.asRelativePath(uri), uri })),
      { title: wanted.isTest ? vscode.l10n.t('Go to Test') : vscode.l10n.t('Go to Tested Class'), placeHolder: vscode.l10n.t('More than one file is named {0}.php', wanted.name) },
    ))?.uri;
    if (target) {
      await vscode.window.showTextDocument(target);
    }
    return target;
  }
  if (!wanted.isTest) {
    void vscode.window.showInformationMessage(vscode.l10n.t('No {0}.php was found for this test.', wanted.name));
    return undefined;
  }
  const manifest = await composerOf(vscode.Uri.joinPath(from, '..'));
  const root = manifest?.at ?? vscode.workspace.getWorkspaceFolder(from)?.uri ?? vscode.Uri.joinPath(from, '..');
  const suggested = testFileFor(from.path.slice(root.path.length + 1), manifest?.json);
  let relative = typeof request.create === 'string' ? request.create : request.create ? suggested : undefined;
  if (!request.create) {
    const create = vscode.l10n.t('Create Test');
    if (await vscode.window.showInformationMessage(vscode.l10n.t('{0} has no test: no file is named {1}.php.', base, wanted.name), create) !== create) {
      return undefined;
    }
    relative = await vscode.window.showInputBox({
      title: vscode.l10n.t('New Test'),
      prompt: vscode.l10n.t('Where to create the test, from {0}', vscode.workspace.asRelativePath(root, true)),
      value: suggested,
      // The folders are what a project may place differently; the name is the class's.
      valueSelection: [0, Math.max(suggested.lastIndexOf('/'), 0)],
      validateInput: async (value) => (!/^[^\\:*?"<>|]+\.php$/i.test(value) || value.startsWith('/') || value.split('/').includes('..') ? vscode.l10n.t('Give a path to a .php file inside the project, with forward slashes.')
        : await exists(vscode.Uri.joinPath(root, value)) ? vscode.l10n.t('{0} already exists.', value) : undefined),
    });
  }
  if (!relative) {
    return undefined;
  }
  const uri = vscode.Uri.joinPath(root, relative);
  if (await exists(uri)) {
    void vscode.window.showErrorMessage(vscode.l10n.t('{0} already exists.', vscode.workspace.asRelativePath(uri)));
    return undefined;
  }
  const folder = vscode.Uri.joinPath(uri, '..');
  // A project that has Pest gets a Pest test.
  const pest = await exists(vscode.Uri.joinPath(root, 'tests', 'Pest.php')) || await exists(vscode.Uri.joinPath(root, 'vendor', 'pestphp', 'pest'));
  const name = relative.slice(relative.lastIndexOf('/') + 1).replace(/\.php$/i, '');
  const content = testSource(name, await namespaceOf(folder), pest);
  await vscode.workspace.fs.createDirectory(folder);
  await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(content));
  const editor = await vscode.window.showTextDocument(uri);
  const placeholder = /self::markTestIncomplete\([^)]*\);|->todo\(\)/.exec(content);
  if (placeholder) {
    editor.selection = new vscode.Selection(
      editor.document.positionAt(placeholder.index),
      editor.document.positionAt(placeholder.index + placeholder[0].length),
    );
  }
  return uri;
}

export function registerLaunchpad(workspace: Workspace, log: vscode.LogOutputChannel): vscode.Disposable[] {
  /** The commands the manifest turns off in an untrusted workspace, which the tree shows greyed out. */
  const needsTrust = new Set<string>(((vscode.extensions.getExtension('WilliamSmithE.openphp')?.packageJSON as
    { contributes?: { commands?: { command: string; enablement?: string }[] } } | undefined)?.contributes?.commands ?? [])
    .filter((command) => command.enablement?.includes('isWorkspaceTrusted')).map((command) => command.command));
  const changed = new vscode.EventEmitter<void>();
  let version: string | undefined;
  let probed = false;
  const probe = (): void => {
    probed = true;
    void phpVersion().then((found) => {
      version = found;
      // The walkthrough's first step is done once PHP has answered.
      void vscode.commands.executeCommand('setContext', 'openphp.phpFound', Boolean(found));
      changed.fire();
    });
  };
  const ensureProbed = (): void => {
    if (!probed) {
      probe();
    }
  };
  if (vscode.workspace.textDocuments.some((d) => d.languageId === 'php' || d.languageId === 'blade')) {
    ensureProbed();
  }

  const setExecutable: Action = { label: 'Set openphp.php.executable', icon: 'gear', command: 'openphp.openSettings', args: ['openphp.php.executable'] };
  const manageTrust: Action = { label: 'Manage Workspace Trust', icon: 'shield', command: 'workbench.trust.manage' };
  /** The PHP file the editor shows, which the current-file actions run. */
  const currentFile = (): string | undefined => {
    const uri = phpFileOf();
    return uri && uri.path.slice(uri.path.lastIndexOf('/') + 1);
  };
  /** How much the workspace index holds (excluding built-in PHP stubs), in words: "1,204 symbols in 87 files". */
  const indexed = (): string => {
    const { files, symbols } = workspace.stats();
    if (files === 0 && !(vscode.workspace.workspaceFolders?.length)) {
      return vscode.l10n.t('no folder open');
    }
    return vscode.l10n.t('{0} in {1}',
      symbols === 1 ? vscode.l10n.t('1 symbol') : vscode.l10n.t('{0} symbols', symbols.toLocaleString()),
      files === 1 ? vscode.l10n.t('1 file') : vscode.l10n.t('{0} files', files.toLocaleString()));
  };
  const indexTooltip = (): string => {
    const { stubSymbols } = workspace.stats();
    return stubSymbols > 0
      ? vscode.l10n.t('Workspace classes, functions and constants ({0} built-in PHP symbols also loaded).', stubSymbols.toLocaleString())
      : vscode.l10n.t('Workspace classes, functions and constants.');
  };
  const provider: vscode.TreeDataProvider<Row> = {
    onDidChangeTreeData: changed.event,
    getChildren(row) {
      if (row) {
        return 'group' in row ? row.group.actions.map((action) => ({ action })) : [];
      }
      ensureProbed();
      // The status rows say what OpenPHP is working with. Only a row that needs something done acts when selected;
      // reindexing is the view's title button and the Workspace group's, where it is asked for by name.
      return [
        {
          status: vscode.l10n.t('Index'), detail: workspace.indexing ? vscode.l10n.t('indexing...') : indexed(),
          icon: workspace.indexing ? 'sync~spin' : 'database',
          tooltip: indexTooltip(),
        },
        version
          ? { status: 'PHP', detail: version, icon: 'pass', tooltip: `${setting<string>('php.executable')} --version` }
          : vscode.workspace.isTrusted
            ? { status: 'PHP', detail: vscode.l10n.t('not found'), warn: true, icon: 'warning', action: setExecutable,
                tooltip: vscode.l10n.t("The PHP executable '{0}' did not run. Select to set openphp.php.executable.", setting<string>('php.executable')) }
            : { status: 'PHP', detail: vscode.l10n.t('off in an untrusted workspace'), warn: true, icon: 'shield', action: manageTrust,
                tooltip: vscode.l10n.t('PHP is not run until the workspace is trusted. Select to manage workspace trust.') },
        ...GROUPS.map((group) => ({ group })),
      ];
    },
    getTreeItem(row) {
      if ('group' in row) {
        const group = new vscode.TreeItem(vscode.l10n.t(row.group.label), vscode.TreeItemCollapsibleState.Collapsed);
        // With an id, a group stays as the user left it, open or closed, when the tree is drawn again.
        group.id = `group:${row.group.label}`;
        return group;
      }
      const action = row.action;
      const item = new vscode.TreeItem('status' in row ? row.status : vscode.l10n.t(row.action.label));
      // A label too wide for the side bar ends in an ellipsis, so the tooltip holds the whole of it, says what the
      // row does, and says why a row that is turned off is.
      if ('status' in row) {
        item.description = row.detail;
        item.iconPath = new vscode.ThemeIcon(row.icon, row.warn ? new vscode.ThemeColor('problemsWarningIcon.foreground') : undefined);
        item.tooltip = [`${row.status}: ${row.detail}`, row.tooltip].filter(Boolean).join('\n');
        item.accessibilityInformation = { label: `${row.status}: ${row.detail}` };
      } else {
        const label = item.label as string;
        const locked = needsTrust.has(row.action.command) && !vscode.workspace.isTrusted;
        item.iconPath = new vscode.ThemeIcon(row.action.icon);
        // The current-file actions name the file they would act on, or say there is none.
        const file = row.action.onFile ? currentFile() : undefined;
        item.description = locked ? vscode.l10n.t('needs trust') : row.action.onFile ? file ?? vscode.l10n.t('no PHP file open') : undefined;
        // The side bar may cut the description short, so the tooltip repeats it after the label.
        item.tooltip = [item.description ? `${label} (${item.description as string})` : label, row.action.tip && vscode.l10n.t(row.action.tip),
          locked ? vscode.l10n.t('Turned off until the workspace is trusted.') : ''].filter(Boolean).join('\n');
      }
      if (action) {
        item.command = { command: action.command, title: vscode.l10n.t(action.label), arguments: action.args };
      }
      return item;
    },
  };

  // Beside the language name in the status bar: the PHP version the open file is checked against, and the index.
  const versionStatus = vscode.languages.createLanguageStatusItem('openphp.version', { language: 'php' });
  versionStatus.name = vscode.l10n.t('PHP Version');
  versionStatus.command = { title: vscode.l10n.t('Select'), command: 'openphp.selectPhpVersion' };
  const indexStatus = vscode.languages.createLanguageStatusItem('openphp.index', { language: 'php' });
  indexStatus.name = vscode.l10n.t('OpenPHP Index');
  indexStatus.command = { title: vscode.l10n.t('Reindex'), command: 'openphp.reindex' };
  const showVersion = async (): Promise<void> => {
    const uri = vscode.window.activeTextEditor?.document.uri;
    const configured = vscode.workspace.getConfiguration('openphp.php', uri).get<string>('version', '').trim();
    const fromSetting = /^\d+\.\d+$/.test(configured);
    const version = fromSetting ? configured
      : uri && vscode.workspace.getWorkspaceFolder(uri) ? await phpVersionOf(vscode.Uri.joinPath(uri, '..')) : undefined;
    versionStatus.text = version ? `PHP ${version}` : vscode.l10n.t('PHP version not set');
    versionStatus.detail = !version ? vscode.l10n.t('From openphp.php.version or composer.json')
      : vscode.l10n.t('From {0}; syntax a later PHP added is reported', fromSetting ? 'openphp.php.version' : 'composer.json');
  };
  const showIndex = (): void => {
    indexStatus.busy = workspace.indexing;
    indexStatus.text = workspace.indexing ? vscode.l10n.t('Indexing') : indexed();
    const { stubSymbols } = workspace.stats();
    indexStatus.detail = !workspace.indexing && stubSymbols > 0
      ? vscode.l10n.t('Plus {0} built-in PHP symbols', stubSymbols.toLocaleString())
      : undefined;
  };
  if (vscode.window.activeTextEditor?.document.languageId === 'php') {
    void showVersion();
  }
  showIndex();

  // Above each script in composer.json, a lens that runs it. Composer is not run in an untrusted workspace, so there
  // the lens is left out until trust is granted, rather than shown doing nothing.
  const scriptLenses: vscode.CodeLensProvider = {
    onDidChangeCodeLenses: vscode.workspace.onDidGrantWorkspaceTrust,
    provideCodeLenses: (document) => (!vscode.workspace.isTrusted ? [] : composerScripts(document.getText())).map((script) => new vscode.CodeLens(
      new vscode.Range(document.positionAt(script.start), document.positionAt(script.end)),
      { title: `$(play) ${vscode.l10n.t('Run script')}`, tooltip: `composer run-script ${script.name}`, command: 'openphp.composer', arguments: ['run-script', script.name, document.uri] },
    )),
  };

  /** What Composer installed for a composer.json, read from vendor/composer/installed.json; nothing without an install. */
  const installedFor = async (document: vscode.TextDocument): Promise<{ composerDir: vscode.Uri; installed: unknown } | undefined> => {
    let vendor = 'vendor';
    try {
      const set = (JSON.parse(document.getText()) as { config?: { 'vendor-dir'?: unknown } }).config?.['vendor-dir'];
      vendor = typeof set === 'string' && set !== '' ? set : vendor;
    } catch {
      // An unfinished composer.json still names its packages; the vendor folder is then the usual one.
    }
    const composerDir = vscode.Uri.joinPath(document.uri, '..', vendor, 'composer');
    try {
      return { composerDir, installed: JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(composerDir, 'installed.json')))) };
    } catch {
      return undefined;
    }
  };
  /** The packages composer.json requires by name, `vendor/package`, which leaves out `php` and `ext-*`. */
  const requiredPackages = (text: string): ReturnType<typeof composerKeys> =>
    composerKeys(text, ['require', 'require-dev']).filter((found) => found.name.includes('/'));

  // After each package composer.json requires, the version Composer installed of it, or that none is. An install or update
  // rewrites installed.json, and the hints follow.
  const installs = vscode.workspace.createFileSystemWatcher('**/composer/installed.json');
  const reinstalled = new vscode.EventEmitter<void>();
  const installListeners = [installs.onDidCreate, installs.onDidChange, installs.onDidDelete].map((event) => event(() => reinstalled.fire()));
  const versionHints: vscode.InlayHintsProvider = {
    onDidChangeInlayHints: reinstalled.event,
    provideInlayHints: async (document) => {
      const text = document.getText();
      const install = await installedFor(document);
      if (!install) {
        return [];
      }
      return requiredPackages(text).flatMap((key) => {
        // The hint goes after the constraint, `"^3.0"`, that follows the name.
        const value = /^\s*:\s*"(?:[^"\\]|\\.)*"/.exec(text.slice(key.end, key.end + 200));
        if (!value) {
          return [];
        }
        const found = installedPackage(install.installed, key.name);
        const hint = new vscode.InlayHint(document.positionAt(key.end + value[0].length),
          found ? vscode.l10n.t('installed {0}', found.version) : vscode.l10n.t('not installed'), vscode.InlayHintKind.Type);
        hint.paddingLeft = true;
        return [hint];
      });
    },
  };

  // Over a required package in composer.json, what Composer installed of it. Without an install, nothing is said.
  const packageHover: vscode.HoverProvider = {
    provideHover: async (document, position) => {
      const offset = document.offsetAt(position);
      const key = requiredPackages(document.getText()).find((found) => found.start <= offset && offset < found.end);
      const install = key && await installedFor(document);
      if (!key || !install) {
        return undefined;
      }
      const { composerDir, installed } = install;
      const safeWebUrl = (raw: string | undefined): string | undefined => {
        if (!raw) {
          return undefined;
        }
        try {
          const parsed = new URL(raw);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return undefined;
          }
          return parsed.href.replace(/[()]/g, (ch) => encodeURIComponent(ch));
        } catch {
          return undefined;
        }
      };
      const found = installedPackage(installed, key.name);
      const markdown = new vscode.MarkdownString();
      markdown.appendMarkdown('**').appendText(key.name).appendMarkdown('**');
      markdown.isTrusted = { enabledCommands: vscode.workspace.isTrusted ? ['openphp.composer', 'revealInExplorer'] : ['revealInExplorer'] };
      if (!found) {
        markdown.appendText(` ${vscode.l10n.t('is not installed.')}`);
        if (vscode.workspace.isTrusted) {
          markdown.appendMarkdown(` [${vscode.l10n.t('Run Composer Install')}](command:openphp.composer?${encodeURIComponent(JSON.stringify(['install', undefined, document.uri]))})`);
        }
      } else {
        markdown.appendText(` ${vscode.l10n.t('{0} is installed.', found.version)}`);
        if (found.description) {
          markdown.appendMarkdown('\n\n').appendText(found.description);
        }
        const homepage = safeWebUrl(found.homepage);
        const source = safeWebUrl(found.source);
        const links = [
          homepage && `[${vscode.l10n.t('Home page')}](${homepage})`,
          source && source !== homepage && `[${vscode.l10n.t('Source')}](${source})`,
          found.installPath && `[${vscode.l10n.t('Show in Explorer')}](command:revealInExplorer?${encodeURIComponent(JSON.stringify([vscode.Uri.joinPath(composerDir, found.installPath)]))})`,
        ].filter(Boolean);
        if (links.length > 0) {
          markdown.appendMarkdown(`\n\n${links.join(' | ')}`);
        }
      }
      return new vscode.Hover(markdown, new vscode.Range(document.positionAt(key.start), document.positionAt(key.end)));
    },
  };

  serverStatus = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 97);
  serverStatus.command = 'openphp.startServer';
  updateServerStatus();
  const composerWatcher = vscode.workspace.createFileSystemWatcher('**/composer.json');
  const clearComposerCache = (): void => {
    composerCache.clear();
    manifestCache.clear();
    void showVersion();
  };

  return [
    changed,
    versionStatus,
    indexStatus,
    serverStatus,
    vscode.tasks.onDidEndTask((event) => {
      if (activeServer && event.execution === activeServer.execution) {
        activeServer = undefined;
        updateServerStatus();
      }
    }),
    { dispose: () => { activeServer = undefined; serverStatus = undefined; } },
    composerWatcher,
    composerWatcher.onDidChange(clearComposerCache),
    composerWatcher.onDidCreate(clearComposerCache),
    composerWatcher.onDidDelete(clearComposerCache),
    vscode.workspace.onDidChangeWorkspaceFolders((event) => {
      if (event.removed.length > 0) {
        clearComposerCache();
      }
      showIndex();
      changed.fire();
    }),
    { dispose: () => { composerCache.clear(); manifestCache.clear(); } },
    vscode.languages.registerCodeLensProvider({ language: 'json', pattern: '**/composer.json' }, scriptLenses),
    vscode.languages.registerHoverProvider({ language: 'json', pattern: '**/composer.json' }, packageHover),
    installs,
    ...installListeners,
    reinstalled,
    vscode.languages.registerInlayHintsProvider({ language: 'json', pattern: '**/composer.json' }, versionHints),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      if (editor?.document.languageId === 'php' || editor?.document.languageId === 'blade') {
        ensureProbed();
        void showVersion();
      }
      // The current-file actions name the file the editor now shows.
      changed.fire();
    }),
    vscode.workspace.onDidChangeConfiguration((event) => event.affectsConfiguration('openphp.php.version') && void showVersion()),
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.uri.path.endsWith('/composer.json')) {
        clearComposerCache();
        void showVersion();
      }
    }),
    workspace.onDidChange(() => {
      if (workspace.stats().files > 0) {
        ensureProbed();
      }
      showIndex();
      changed.fire();
    }),
    vscode.workspace.onDidChangeConfiguration((event) => event.affectsConfiguration('openphp.php.executable') && probed && probe()),
    vscode.workspace.onDidGrantWorkspaceTrust(() => {
      if (probed) {
        probe();
      }
    }),
    vscode.window.registerTreeDataProvider('openphp.launchpad', provider),
    vscode.commands.registerCommand('openphp.runFile', runFile),
    vscode.commands.registerCommand('openphp.startServer', startServer),
    vscode.commands.registerCommand('openphp.composer', composer),
    vscode.commands.registerCommand('openphp.newFile', newFile),
    vscode.commands.registerCommand('openphp.goToTest', goToTest),
    vscode.commands.registerCommand('openphp.reindex', () => vscode.window.withProgress({ location: { viewId: 'openphp.launchpad' } }, () => workspace.scan())),
    vscode.commands.registerCommand('openphp.selectPhpVersion', async () => {
      const uri = vscode.window.activeTextEditor?.document.uri;
      const current = vscode.workspace.getConfiguration('openphp.php', uri).get<string>('version', '').trim();
      const folderUri = uri?.scheme === 'file' ? vscode.Uri.joinPath(uri, '..') : vscode.workspace.workspaceFolders?.[0]?.uri;
      const detected = folderUri ? await composerPhpVersion(folderUri) : undefined;
      const autoLabel = detected
        ? vscode.l10n.t('Auto (PHP {0} from composer.json)', detected)
        : vscode.l10n.t('Auto (from composer.json)');
      const picks: (vscode.QuickPickItem & { value: string })[] = [
        { label: autoLabel, description: current === '' ? vscode.l10n.t('current') : undefined, value: '' },
        ...['8.5', '8.4', '8.3', '8.2', '8.1', '8.0', '7.4'].map((ver) => ({
          label: `PHP ${ver}`,
          description: current === ver ? vscode.l10n.t('current') : undefined,
          value: ver,
        })),
      ];
      const chosen = await vscode.window.showQuickPick(picks, { placeHolder: vscode.l10n.t('Select the target PHP version for diagnostics and formatting') });
      if (!chosen) {
        return;
      }
      const target = vscode.workspace.workspaceFolders?.length ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;
      await vscode.workspace.getConfiguration('openphp.php', uri).update('version', chosen.value, target);
      await showVersion();
    }),
    vscode.commands.registerCommand('openphp.showLog', () => log.show()),
  ];
}
