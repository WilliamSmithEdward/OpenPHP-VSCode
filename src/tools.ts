/**
 * A project's own PHP tools, run as the project runs them: the problems
 * PHPStan, Psalm and PHP_CodeSniffer report after each save, and PHP CS Fixer
 * or phpcbf as the formatter when the settings choose one. Each runs only in a
 * trusted workspace, with the command its setting gives, else the project's own
 * copy in vendor/bin run by the configured PHP, so a command that runs PHP in a
 * container works as it does for the tests. One table lists the analyzers and
 * one the formatters; the code below is the same for each.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as vscode from 'vscode';
import type { Edit } from './core/actions';
import { openDoc } from './core/service';
import { fixerEdits, phpcsReport, phpstanReport, psalmReport, rewriteEdits, type ToolReport } from './core/tools';

/** A command line split into its words. Double quotes keep a word with spaces together. */
export function words(command: string): string[] {
  return [...command.matchAll(/"([^"]*)"|(\S+)/g)].map((match) => match[1] ?? match[2]);
}

/** The command for a tool in a folder: `openphp.<section>.command`, else the project's `vendor/bin/<bin>` run by the configured PHP. */
export function toolCommand(folder: vscode.WorkspaceFolder, section: string, bin: string): string[] {
  const configured = vscode.workspace.getConfiguration(`openphp.${section}`, folder).get<string>('command', '').trim();
  return configured
    ? words(configured).map((word) => word.replaceAll('${workspaceFolder}', folder.uri.fsPath))
    : [vscode.workspace.getConfiguration('openphp.php', folder).get<string>('executable', 'php'), `vendor/bin/${bin}`];
}

/**
 * The file here that a tool names by its path as PHP saw it. Inside a container the folder is mounted somewhere
 * else: the longest tail of the path that is a file here is the file.
 */
export function localFile(name: string, folder: vscode.WorkspaceFolder): vscode.Uri | undefined {
  if (existsSync(name)) {
    return vscode.Uri.file(name);
  }
  const parts = name.split(/[\\/]/).filter(Boolean);
  return parts.map((_, n) => vscode.Uri.joinPath(folder.uri, ...parts.slice(n + 1))).find((candidate, n) => n < parts.length - 1 && existsSync(candidate.fsPath));
}

interface Analyzer {
  /** As the Problems panel names it. */
  name: string;
  /** The settings' section: `openphp.<section>.command` and `openphp.<section>.run`. */
  section: string;
  bin: string;
  /**
   * The project's configuration files, one of which the project's own copy needs before it is run: without one,
   * PHP_CodeSniffer checks PEAR's rules and Psalm stops, and a project that has a tool only as another package's
   * dependency has not chosen to use it.
   */
  configs: string[];
  /** The arguments for these paths from the folder, or for the whole project when there are none. */
  args(paths: string[]): string[];
  read(output: string): ToolReport | undefined;
}

export const ANALYZERS: Analyzer[] = [
  {
    name: 'PHPStan', section: 'phpstan', bin: 'phpstan', configs: ['phpstan.neon', 'phpstan.neon.dist', 'phpstan.dist.neon'],
    args: (paths) => ['analyse', '--error-format=json', '--no-progress', '--no-interaction', ...paths], read: phpstanReport,
  },
  {
    name: 'Psalm', section: 'psalm', bin: 'psalm', configs: ['psalm.xml', 'psalm.xml.dist'],
    args: (paths) => ['--output-format=json', '--no-progress', ...paths], read: psalmReport,
  },
  {
    name: 'PHP_CodeSniffer', section: 'phpcs', bin: 'phpcs', configs: ['phpcs.xml', 'phpcs.xml.dist', '.phpcs.xml', '.phpcs.xml.dist'],
    args: (paths) => ['--report=json', '-q', ...paths], read: phpcsReport,
  },
];

interface Formatter {
  name: string;
  section: string;
  bin: string;
  /** The arguments that have it read the file at this path from the folder on stdin and write nothing itself. */
  args(path: string): string[];
  /** The exit codes of a run that did what it was asked; another means its output is not to be read. */
  codes?: number[];
  read(output: string, src: string): Edit[] | undefined;
}

/** The formatters `openphp.format.engine` may choose, by its value. */
const FORMATTERS: Record<string, Formatter> = {
  // Without a configuration PHP CS Fixer asks questions and writes one; given `-` it only reports a diff.
  phpCsFixer: {
    name: 'PHP CS Fixer', section: 'phpCsFixer', bin: 'php-cs-fixer',
    args: () => ['fix', '--no-interaction', '--using-cache=no', '--show-progress=none', '--diff', '--format=json', '-'], read: fixerEdits,
  },
  // phpcbf writes the file back on stdout, and an error there too, so only a run that exits with 0 is read.
  phpcbf: {
    name: 'phpcbf', section: 'phpcbf', bin: 'phpcbf', codes: [0],
    args: (path) => ['-q', `--stdin-path=${path}`, '-'], read: (output, src) => rewriteEdits(src, output),
  },
};

/** Whether a folder has an analyzer to run: a command set for it, or the project's own copy and its configuration. */
function hasAnalyzer(folder: vscode.WorkspaceFolder, tool: Analyzer): boolean {
  return vscode.workspace.getConfiguration(`openphp.${tool.section}`, folder).get<string>('command', '').trim() !== ''
    || (existsSync(join(folder.uri.fsPath, 'vendor', 'bin', tool.bin)) && tool.configs.some((name) => existsSync(join(folder.uri.fsPath, name))));
}

interface Ran {
  stdout: string;
  stderr: string;
  code: number | null;
  /** Why the command did not start, when it did not. */
  failed?: string;
}

/** Runs a command in a folder to its end, with what to read on stdin. */
function run(command: string[], args: string[], cwd: string, input: string | undefined, token?: vscode.CancellationToken): Promise<Ran> {
  return new Promise((resolve) => {
    const child = spawn(command[0], [...command.slice(1), ...args], { cwd });
    // Kept as bytes until the end, so a character split between two chunks is read whole.
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    const cancel = token?.onCancellationRequested(() => child.kill());
    child.stdout.on('data', (chunk: Buffer) => void out.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => void err.push(chunk));
    const text = (chunks: Buffer[]): string => Buffer.concat(chunks).toString('utf8');
    child.on('error', (error: NodeJS.ErrnoException) => {
      cancel?.dispose();
      resolve({ stdout: text(out), stderr: text(err), code: null, failed: error.code === 'ENOENT' ? `'${command[0]}' was not found` : error.message });
    });
    child.on('close', (code) => {
      cancel?.dispose();
      resolve({ stdout: text(out), stderr: text(err), code });
    });
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}

/** A path from the folder, as a tool started in the folder reads it, here or in a container. */
const fromFolder = (uri: vscode.Uri): string => vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');

const SEVERITY = { error: vscode.DiagnosticSeverity.Error, warning: vscode.DiagnosticSeverity.Warning, information: vscode.DiagnosticSeverity.Information };

export interface Tools {
  disposables: vscode.Disposable[];
  /** The chosen formatter's edits to a document; undefined when `openphp.format.engine` chooses OpenPHP's own. */
  format(document: vscode.TextDocument, token?: vscode.CancellationToken): Promise<vscode.TextEdit[] | undefined>;
}

export function registerTools(log: vscode.LogOutputChannel): Tools {
  const collections = new Map(ANALYZERS.map((tool) => [tool, vscode.languages.createDiagnosticCollection(tool.section)]));
  /** For each analyzer and folder that has a run going, the files saved meanwhile, or undefined for the whole project. */
  const running = new Map<string, Set<string> | undefined>();
  /** Tools and folders already told a formatter or analyzer did not run, so a save does not say it every time. */
  const told = new Set<string>();

  /** Analyses files, or the whole project when none are given, and says how many problems the tool reported. */
  const analyse = async (tool: Analyzer, folder: vscode.WorkspaceFolder, files?: vscode.Uri[]): Promise<number | undefined> => {
    if (!vscode.workspace.isTrusted || !hasAnalyzer(folder, tool)) {
      return undefined;
    }
    const key = `${tool.section} ${folder.uri.toString()}`;
    if (running.has(key)) {
      // One run at a time for a tool in a folder: what is saved meanwhile is analysed when it ends, and a
      // whole-project run waiting takes in any file.
      const queued = running.get(key);
      if (queued && files) {
        files.forEach((uri) => queued.add(uri.toString()));
      } else {
        running.set(key, undefined);
      }
      // Nothing is wrong: the run waiting will report.
      return 0;
    }
    running.set(key, new Set());
    const problems = collections.get(tool)!;
    try {
      const command = toolCommand(folder, tool.section, tool.bin);
      const args = tool.args((files ?? []).map(fromFolder));
      log.info(`> ${[...command, ...args].join(' ')}`);
      const ran = await run(command, args, folder.uri.fsPath, undefined);
      const report = ran.failed ? undefined : tool.read(ran.stdout);
      if (!report) {
        log.warn(`${tool.name} gave no report${ran.failed ? `: ${ran.failed}` : ''}. ${ran.stderr.trim()} ${ran.stdout.trim()}`.trim());
        return undefined;
      }
      report.general.forEach((error) => log.warn(`${tool.name}: ${error}`));
      const found = new Map<string, vscode.Diagnostic[]>();
      for (const problem of report.problems) {
        const uri = localFile(problem.file, folder);
        if (!uri) {
          log.debug(`${tool.name} named a file not in ${folder.name}: ${problem.file}`);
          continue;
        }
        const line = Math.max(problem.line - 1, 0);
        // A column marks where the problem starts; without one the whole line is marked.
        const range = new vscode.Range(line, problem.column ? problem.column - 1 : 0, line, Number.MAX_SAFE_INTEGER);
        const diagnostic = new vscode.Diagnostic(range, problem.message, SEVERITY[problem.severity]);
        diagnostic.source = tool.name;
        diagnostic.code = problem.identifier;
        found.set(uri.toString(), [...found.get(uri.toString()) ?? [], diagnostic]);
      }
      // The files analysed lose the problems they no longer have; a whole-project run settles every file.
      const settled = new Set(files ? files.map((uri) => uri.toString()) : [...problems].map(([uri]) => uri.toString()));
      for (const uri of settled) {
        problems.set(vscode.Uri.parse(uri), found.get(uri) ?? []);
      }
      for (const [uri, list] of found) {
        if (!settled.has(uri)) {
          problems.set(vscode.Uri.parse(uri), list);
        }
      }
      return report.problems.length;
    } finally {
      const queued = running.get(key);
      running.delete(key);
      if (queued === undefined) {
        void analyse(tool, folder);
      } else if (queued.size > 0) {
        void analyse(tool, folder, [...queued].map((uri) => vscode.Uri.parse(uri)));
      }
    }
  };

  const format = async (document: vscode.TextDocument, token?: vscode.CancellationToken): Promise<vscode.TextEdit[] | undefined> => {
    const tool = FORMATTERS[vscode.workspace.getConfiguration('openphp.format', document).get<string>('engine', 'openphp')];
    if (!tool) {
      return undefined;
    }
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    const src = document.getText();
    // A file that does not parse is left as it is, as OpenPHP's own formatter leaves it.
    if (!folder || !vscode.workspace.isTrusted || openDoc(document.uri.toString(), src).errors.length > 0) {
      return [];
    }
    const command = toolCommand(folder, tool.section, tool.bin);
    const ran = await run(command, tool.args(fromFolder(document.uri)), folder.uri.fsPath, src, token);
    const edits = ran.failed || (tool.codes && !tool.codes.includes(ran.code ?? -1)) ? undefined : tool.read(ran.stdout, src);
    // What comes back must still be PHP that parses, or none of it is taken.
    const result = edits && [...edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), src);
    if (!edits || (edits.length > 0 && openDoc(document.uri.toString(), result!).errors.length > 0)) {
      log.warn(`${tool.name} gave no changes to read${ran.failed ? `: ${ran.failed}` : ` (exit ${ran.code})`}. ${ran.stderr.trim()} ${edits ? '' : ran.stdout.trim().slice(0, 500)}`.trim());
      if (!token?.isCancellationRequested && !told.has(`${tool.section} ${folder.uri.toString()}`)) {
        told.add(`${tool.section} ${folder.uri.toString()}`);
        const open = vscode.l10n.t('Open Settings');
        void vscode.window.showWarningMessage(vscode.l10n.t('{0} did not format the file with {1}. Set openphp.{2}.command to the command that runs it; the log says what it printed.', tool.name, command.join(' '), tool.section), open)
          .then((chosen) => chosen === open && vscode.commands.executeCommand('workbench.action.openSettings', `openphp.${tool.section}.command`));
      }
      return [];
    }
    return edits.map((edit) => vscode.TextEdit.replace(new vscode.Range(document.positionAt(edit.start), document.positionAt(edit.end)), edit.text));
  };

  const onSave = (document: vscode.TextDocument): void => {
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (document.languageId !== 'php' || document.uri.scheme !== 'file' || !folder) {
      return;
    }
    for (const tool of ANALYZERS) {
      if (vscode.workspace.isTrusted && hasAnalyzer(folder, tool)
        && vscode.workspace.getConfiguration(`openphp.${tool.section}`, document).get<string>('run', 'onSave') === 'onSave') {
        // A tool set up that gives no report says so once for the folder, not at every save.
        void analyse(tool, folder, [document.uri]).then((count) => {
          const key = `${tool.section} ${folder.uri.toString()}`;
          if (count === undefined && !told.has(key)) {
            told.add(key);
            const show = vscode.l10n.t('Show Log');
            void vscode.window.showWarningMessage(vscode.l10n.t('{0} gave no report. The log says what it printed.', tool.name), show)
              .then((chosen) => chosen === show && log.show());
          }
        });
      }
    }
  };

  return {
    format,
    disposables: [
      ...collections.values(),
      vscode.workspace.onDidSaveTextDocument(onSave),
      // A file gone, or moved, takes its problems with it; the next save of the moved file brings them back.
      vscode.workspace.onDidDeleteFiles((event) => event.files.forEach((uri) => collections.forEach((problems) => problems.delete(uri)))),
      vscode.workspace.onDidRenameFiles((event) => event.files.forEach(({ oldUri }) => collections.forEach((problems) => problems.delete(oldUri)))),
      vscode.commands.registerCommand('openphp.analyseWorkspace', async () => {
        const runs = (vscode.workspace.workspaceFolders ?? []).flatMap((folder) => ANALYZERS.filter((tool) => hasAnalyzer(folder, tool)).map((tool) => ({ tool, folder })));
        if (runs.length === 0) {
          void vscode.window.showWarningMessage(vscode.l10n.t("No analyzer to run: PHPStan, Psalm and PHP_CodeSniffer are run from vendor/bin when the project has the tool's configuration file, or with the command openphp.phpstan.command, openphp.psalm.command or openphp.phpcs.command sets."));
          return;
        }
        const counts = await vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title: vscode.l10n.t('Analysing the workspace') },
          () => Promise.all(runs.map(({ tool, folder }) => analyse(tool, folder).then((count) => ({ tool, count })))));
        const failed = [...new Set(counts.filter(({ count }) => count === undefined).map(({ tool }) => tool.name))];
        const total = counts.reduce((sum, { count }) => sum + (count ?? 0), 0);
        if (failed.length > 0) {
          const show = vscode.l10n.t('Show Log');
          void vscode.window.showWarningMessage(vscode.l10n.t('{0} gave no report. The log says what it printed.', failed.join(', ')), show)
            .then((chosen) => chosen === show && log.show());
        }
        vscode.window.setStatusBarMessage(total === 1 ? vscode.l10n.t('The analyzers reported 1 problem.') : vscode.l10n.t('The analyzers reported {0} problems.', total), 5000);
      }),
    ],
  };
}
