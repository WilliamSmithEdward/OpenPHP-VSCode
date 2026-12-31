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
import { existsSync, realpathSync } from 'node:fs';
import { basename, join } from 'node:path';
import * as vscode from 'vscode';
import type { Edit } from './core/actions';
import { globToRegExp, matchesAny } from './core/glob';
import { openDoc } from './core/service';
import { fixerEdits, phpcsReport, phpstanReport, psalmReport, rewriteEdits, type ToolReport } from './core/tools';
import { uriKey } from './workspace';

/** A command line split into its words. Double quotes keep a word with spaces together. */
function words(command: string): string[] {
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
const realPath = (fsPath: string): string => {
  try {
    return realpathSync.native(fsPath);
  } catch {
    return fsPath;
  }
};

/** Maps a resolved path inside `folder` back onto `folder.uri` so symlinked workspaces keep matching URIs. */
const mapIntoFolder = (fsPath: string, folder: vscode.WorkspaceFolder): vscode.Uri | undefined => {
  const real = realPath(fsPath).replace(/\\/g, '/');
  const rootReal = realPath(folder.uri.fsPath).replace(/\\/g, '/').replace(/\/+$/, '');
  const cmpReal = IS_WIN ? real.toLowerCase() : real;
  const cmpRoot = IS_WIN ? rootReal.toLowerCase() : rootReal;
  if (cmpReal === cmpRoot) {
    return folder.uri;
  }
  if (cmpReal.startsWith(`${cmpRoot}/`)) {
    const rel = real.slice(rootReal.length + 1).split('/').filter(Boolean);
    return vscode.Uri.joinPath(folder.uri, ...rel);
  }
  return undefined;
};

export function localFile(name: string, folder: vscode.WorkspaceFolder): vscode.Uri | undefined {
  if (existsSync(name)) {
    return mapIntoFolder(name, folder) ?? vscode.Uri.file(realPath(name));
  }
  const parts = name.split(/[\\/]/).filter(Boolean);
  const found = parts.map((_, n) => vscode.Uri.joinPath(folder.uri, ...parts.slice(n))).find((candidate) => existsSync(candidate.fsPath));
  return found ? (mapIntoFolder(found.fsPath, folder) ?? found) : undefined;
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

const ANALYZERS: Analyzer[] = [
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

const MAX_TOOL_OUTPUT_BYTES = 32 * 1024 * 1024;
const ANALYZER_TIMEOUT_MS = 300_000;
const FORMATTER_TIMEOUT_MS = 60_000;

/** Runs a command in a folder to its end, with what to read on stdin. */
function run(
  command: string[],
  args: string[],
  cwd: string,
  input: string | undefined,
  token?: vscode.CancellationToken,
  active?: Set<ReturnType<typeof spawn>>,
  timeoutMs?: number,
): Promise<Ran> {
  if (token?.isCancellationRequested) {
    return Promise.resolve({ stdout: '', stderr: '', code: null });
  }
  return new Promise((resolve) => {
    const child = spawn(command[0], [...command.slice(1), ...args], { cwd, windowsHide: true });
    active?.add(child);
    // Kept as bytes until the end, so a character split between two chunks is read whole.
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    let outBytes = 0;
    let errBytes = 0;
    let settled = false;
    let failed: string | undefined;
    const text = (chunks: Buffer[]): string => Buffer.concat(chunks).toString('utf8');
    const finish = (code: number | null, errMsg?: string): void => {
      if (settled) {
        return;
      }
      settled = true;
      cancel?.dispose();
      if (timer) {
        clearTimeout(timer);
      }
      active?.delete(child);
      resolve({ stdout: text(out), stderr: text(err), code, ...(errMsg ?? failed ? { failed: errMsg ?? failed } : {}) });
    };
    const cancel = token?.onCancellationRequested(() => child.kill());
    const timer = timeoutMs ? setTimeout(() => {
      failed = `timed out after ${Math.round(timeoutMs / 1000)}s`;
      child.kill();
    }, timeoutMs) : undefined;
    child.stdout.on('data', (chunk: Buffer) => {
      outBytes += chunk.byteLength;
      if (outBytes > MAX_TOOL_OUTPUT_BYTES) {
        failed = 'output exceeded 32 MiB limit';
        child.kill();
        return;
      }
      out.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      errBytes += chunk.byteLength;
      if (errBytes <= MAX_TOOL_OUTPUT_BYTES) {
        err.push(chunk);
      }
    });
    child.on('error', (error: NodeJS.ErrnoException) =>
      finish(null, error.code === 'ENOENT' ? `'${command[0]}' was not found` : error.message));
    child.on('close', (code) => finish(code));
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}

/** A path from the folder, as a tool started in the folder reads it, here or in a container. */
const fromFolder = (uri: vscode.Uri): string => vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/');

const SEVERITY = { error: vscode.DiagnosticSeverity.Error, warning: vscode.DiagnosticSeverity.Warning, information: vscode.DiagnosticSeverity.Information };
const RECHECK_LIMIT = 25;
const DISK_DEBOUNCE_MS = 400;
const RECENT_SAVE_MS = 1500;
const IS_WIN = process.platform === 'win32';

/** Removes diagnostics for a file or every file under a deleted/moved folder. */
function deleteTree(problems: vscode.DiagnosticCollection, uri: vscode.Uri): void {
  const target = uriKey(uri.toString());
  const prefix = `${target}/`;
  for (const [existing] of problems) {
    const key = uriKey(existing.toString());
    if (key === target || key.startsWith(prefix)) {
      problems.delete(existing);
    }
  }
}

/** Files in `folder` that currently hold diagnostics in `problems` (pruning any already gone from disk). */
function existingProblemUris(problems: vscode.DiagnosticCollection, folder: vscode.WorkspaceFolder, limit = RECHECK_LIMIT): vscode.Uri[] {
  const folderPrefix = `${uriKey(folder.uri.toString())}/`;
  const uris: vscode.Uri[] = [];
  for (const [uri, list] of problems) {
    if (!uriKey(uri.toString()).startsWith(folderPrefix)) {
      continue;
    }
    if (list.length === 0 || (uri.scheme === 'file' && !existsSync(uri.fsPath))) {
      problems.delete(uri);
      continue;
    }
    if (uris.length < limit) {
      uris.push(uri);
    }
  }
  return uris;
}

export interface Tools {
  disposables: vscode.Disposable[];
  /** The chosen formatter's edits to a document; undefined when `openphp.format.engine` chooses OpenPHP's own. */
  format(document: vscode.TextDocument, token?: vscode.CancellationToken): Promise<vscode.TextEdit[] | undefined>;
  /** Runs configured external analyzers (PHPStan, Psalm, PHP_CodeSniffer) on specific files or the whole workspace. */
  analyseFiles(uris?: vscode.Uri[], sections?: readonly string[]): Promise<{ tool: string; folder: string; count: number | undefined }[]>;
}

export function registerTools(log: vscode.LogOutputChannel, onDidDeletePath?: vscode.Event<vscode.Uri>): Tools {
  const collections = new Map(ANALYZERS.map((tool) => [tool, vscode.languages.createDiagnosticCollection(tool.section)]));
  /** For each analyzer and folder that has a run going, the files saved meanwhile, or undefined for the whole project. */
  const running = new Map<string, Set<string> | undefined>();
  /** Active analyzer run promises so explicit callers can await completion of an in-flight run and its queued follow-up. */
  const inFlight = new Map<string, Promise<number | undefined>>();
  /** Tools and folders already told a formatter or analyzer did not run, so a save does not say it every time. */
  const told = new Set<string>();
  /** Tools and folders whose last run failed to produce a report. */
  const failedRuns = new Set<string>();
  /** Currently running analyzer display names, for the Language Status Bar. */
  const runningNames = new Map<string, string>();
  const activeProcesses = new Set<ReturnType<typeof spawn>>();
  let disposed = false;

  const status = vscode.languages.createLanguageStatusItem('openphp.analyzers', { language: 'php' });
  status.name = vscode.l10n.t('OpenPHP Analyzers');
  const updateStatus = (): void => {
    if (runningNames.size > 0) {
      const names = [...new Set(runningNames.values())];
      status.busy = true;
      status.severity = vscode.LanguageStatusSeverity.Information;
      status.text = vscode.l10n.t('Running {0}...', names.join(', '));
      status.detail = undefined;
      status.command = { title: vscode.l10n.t('Show Log'), command: 'openphp.showLog' };
      return;
    }
    status.busy = false;
    const uri = vscode.window.activeTextEditor?.document.uri;
    const folder = (uri && vscode.workspace.getWorkspaceFolder(uri)) ?? vscode.workspace.workspaceFolders?.[0];
    const active = folder ? ANALYZERS.filter((tool) => hasAnalyzer(folder, tool)) : [];
    const broken = folder ? active.filter((tool) => failedRuns.has(`${tool.section} ${folder.uri.toString()}`)) : [];
    if (broken.length > 0) {
      status.severity = vscode.LanguageStatusSeverity.Warning;
      status.text = vscode.l10n.t('{0} failed', broken.map((tool) => tool.name).join(', '));
      status.detail = vscode.l10n.t('Check the OpenPHP output log');
      status.command = { title: vscode.l10n.t('Show Log'), command: 'openphp.showLog' };
    } else if (active.length > 0 && folder) {
      const folderPrefix = `${uriKey(folder.uri.toString())}/`;
      const countFor = (tool: Analyzer): number => {
        let total = 0;
        for (const [entryUri, list] of collections.get(tool)!) {
          if (uriKey(entryUri.toString()).startsWith(folderPrefix)) {
            total += list.length;
          }
        }
        return total;
      };
      const labels = active.map((tool) => {
        const n = countFor(tool);
        return n > 0 ? `${tool.name} (${n})` : tool.name;
      });
      status.severity = vscode.LanguageStatusSeverity.Information;
      status.text = labels.join(', ');
      status.detail = vscode.l10n.t('Project analyzers');
      status.command = { title: vscode.l10n.t('Analyse'), command: 'openphp.analyseWorkspace' };
    } else {
      status.severity = vscode.LanguageStatusSeverity.Information;
      status.text = vscode.l10n.t('No analyzers');
      status.detail = vscode.l10n.t('PHPStan, Psalm, or PHP_CodeSniffer');
      status.command = { title: vscode.l10n.t('Settings'), command: 'openphp.openSettings', arguments: ['phpstan'] };
    }
  };
  updateStatus();

  /** Analyses files, or the whole project when none are given, and says how many problems the tool reported. */
  const analyse = (tool: Analyzer, folder: vscode.WorkspaceFolder, files?: vscode.Uri[]): Promise<number | undefined> => {
    if (!vscode.workspace.isTrusted || !hasAnalyzer(folder, tool)) {
      return Promise.resolve(undefined);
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
      const active = inFlight.get(key);
      return active ? active.then(() => inFlight.get(key) ?? active) : Promise.resolve(0);
    }
    running.set(key, new Set());
    runningNames.set(key, tool.name);
    updateStatus();
    const problems = collections.get(tool)!;
    let task: Promise<number | undefined> | undefined;
    task = (async (): Promise<number | undefined> => {
      try {
        // Include files in this folder that currently hold diagnostics so cross-file fixes clear stale problems in one pass.
        let targetFiles = files;
        if (files) {
          const seen = new Set<string>();
          const merged: vscode.Uri[] = [];
          for (const uri of [...files, ...existingProblemUris(problems, folder)]) {
            if (uri.scheme === 'file' && !existsSync(uri.fsPath)) {
              problems.delete(uri);
              continue;
            }
            const norm = uriKey(uri.toString());
            if (!seen.has(norm)) {
              seen.add(norm);
              merged.push(uri);
            }
          }
          if (merged.length === 0) {
            return 0;
          }
          targetFiles = merged;
        }
        const command = toolCommand(folder, tool.section, tool.bin);
        const args = tool.args((targetFiles ?? []).map(fromFolder));
        log.info(`> ${[...command, ...args].join(' ')}`);
        const ran = await run(command, args, folder.uri.fsPath, undefined, undefined, activeProcesses, ANALYZER_TIMEOUT_MS);
        if (disposed) {
          return undefined;
        }
        const report = ran.failed ? undefined : tool.read(ran.stdout);
        if (!report) {
          failedRuns.add(key);
          log.warn(`${tool.name} gave no report${ran.failed ? `: ${ran.failed}` : ''}. ${ran.stderr.trim()} ${ran.stdout.trim()}`.trim());
          return undefined;
        }
        failedRuns.delete(key);
        report.general.forEach((error) => log.warn(`${tool.name}: ${error}`));
        const found = new Map<string, { uri: vscode.Uri; list: vscode.Diagnostic[] }>();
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
          const norm = uriKey(uri.toString());
          const entry = found.get(norm);
          if (entry) {
            entry.list.push(diagnostic);
          } else {
            found.set(norm, { uri, list: [diagnostic] });
          }
        }
        // The files analysed lose the problems they no longer have; a whole-project run settles every file in this folder.
        const settled = new Map<string, vscode.Uri>();
        if (targetFiles) {
          for (const uri of targetFiles) {
            settled.set(uriKey(uri.toString()), uri);
          }
        } else {
          const folderPrefix = `${uriKey(folder.uri.toString())}/`;
          for (const [uri] of problems) {
            const norm = uriKey(uri.toString());
            if (norm.startsWith(folderPrefix)) {
              settled.set(norm, uri);
            }
          }
        }
        for (const [norm, uri] of settled) {
          if (uri.scheme === 'file' && !existsSync(uri.fsPath)) {
            deleteTree(problems, uri);
            continue;
          }
          const hit = found.get(norm);
          if (hit && hit.list.length > 0) {
            problems.set(uri, hit.list);
          } else {
            problems.delete(uri);
          }
        }
        for (const [norm, { uri, list }] of found) {
          if (!settled.has(norm)) {
            if (uri.scheme === 'file' && !existsSync(uri.fsPath)) {
              deleteTree(problems, uri);
            } else {
              problems.set(uri, list);
            }
          }
        }
        return report.problems.length;
      } finally {
        const queued = running.get(key);
        running.delete(key);
        runningNames.delete(key);
        if (task && inFlight.get(key) === task) {
          inFlight.delete(key);
        }
        if (!disposed) {
          updateStatus();
          if (queued === undefined) {
            void analyse(tool, folder);
          } else if (queued.size > 0) {
            void analyse(tool, folder, [...queued].map((uri) => vscode.Uri.parse(uri)));
          }
        }
      }
    })();
    if (running.has(key)) {
      inFlight.set(key, task);
    }
    return task;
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
    const ran = await run(command, tool.args(fromFolder(document.uri)), folder.uri.fsPath, src, token, activeProcesses, FORMATTER_TIMEOUT_MS);
    const edits = ran.failed || (tool.codes && !tool.codes.includes(ran.code ?? -1)) ? undefined : tool.read(ran.stdout, src);
    // What comes back must still be PHP that parses, or none of it is taken.
    const result = edits && [...edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), src);
    if (!edits || (edits.length > 0 && openDoc(document.uri.toString(), result!).errors.length > 0)) {
      log.warn(`${tool.name} gave no changes to read${ran.failed ? `: ${ran.failed}` : ` (exit ${ran.code})`}. ${ran.stderr.trim()} ${edits ? '' : ran.stdout.trim().slice(0, 500)}`.trim());
      if (!token?.isCancellationRequested && !told.has(`${tool.section} ${folder.uri.toString()}`)) {
        told.add(`${tool.section} ${folder.uri.toString()}`);
        const open = vscode.l10n.t('Open Settings');
        void vscode.window.showWarningMessage(vscode.l10n.t('{0} did not format the file with {1}. Set openphp.{2}.command to the command that runs it; the log says what it printed.', tool.name, command.join(' '), tool.section), open)
          .then((chosen) => chosen === open && vscode.commands.executeCommand('openphp.openSettings', `openphp.${tool.section}.command`));
      }
      return [];
    }
    return edits.map((edit) => vscode.TextEdit.replace(new vscode.Range(document.positionAt(edit.start), document.positionAt(edit.end)), edit.text));
  };

  const recentSaves = new Map<string, number>();
  const diskPending = new Map<string, { folder: vscode.WorkspaceFolder; uris: Map<string, vscode.Uri>; timer: NodeJS.Timeout }>();

  const runOnSave = (tool: Analyzer, folder: vscode.WorkspaceFolder, uris: vscode.Uri[]): void => {
    void analyse(tool, folder, uris).then((count) => {
      const key = `${tool.section} ${folder.uri.toString()}`;
      if (count === undefined && !told.has(key)) {
        told.add(key);
        const show = vscode.l10n.t('Show Log');
        void vscode.window.showWarningMessage(vscode.l10n.t('{0} gave no report. The log says what it printed.', tool.name), show)
          .then((chosen) => chosen === show && log.show());
      }
    });
  };

  const onSave = (document: vscode.TextDocument): void => {
    const folder = vscode.workspace.getWorkspaceFolder(document.uri);
    if (document.uri.scheme !== 'file' || !folder) {
      return;
    }
    if (document.languageId !== 'php') {
      // Saving an analyzer's config file (e.g. changing PHPStan's level in phpstan.neon) re-checks open PHP files
      // and existing problem files in that folder so the new rules take effect right away.
      const file = basename(document.uri.fsPath);
      const openPhp = vscode.workspace.textDocuments
        .filter((open) => open.languageId === 'php' && open.uri.scheme === 'file' && vscode.workspace.getWorkspaceFolder(open.uri) === folder)
        .map((open) => open.uri);
      for (const tool of ANALYZERS) {
        if (tool.configs.includes(file) && vscode.workspace.isTrusted && hasAnalyzer(folder, tool)
          && vscode.workspace.getConfiguration(`openphp.${tool.section}`, folder).get<string>('run', 'onSave') === 'onSave') {
          const targets = openPhp.length > 0 ? openPhp : existingProblemUris(collections.get(tool)!, folder);
          if (targets.length > 0) {
            runOnSave(tool, folder, targets);
          }
        }
      }
      return;
    }
    const now = Date.now();
    recentSaves.set(uriKey(document.uri.toString()), now);
    for (const [k, ts] of recentSaves) {
      if (now - ts >= RECENT_SAVE_MS) {
        recentSaves.delete(k);
      }
    }
    for (const tool of ANALYZERS) {
      if (vscode.workspace.isTrusted && hasAnalyzer(folder, tool)
        && vscode.workspace.getConfiguration(`openphp.${tool.section}`, document).get<string>('run', 'onSave') === 'onSave') {
        runOnSave(tool, folder, [document.uri]);
      }
    }
  };

  // External edits (such as AI agents or git writing PHP files directly to disk) do not always fire onDidSaveTextDocument.
  // When any analyzer currently holds diagnostics in that folder, re-analyse the changed file and existing problem files.
  const phpWatcher = vscode.workspace.createFileSystemWatcher('**/*.php');
  const deleteWatcher = onDidDeletePath ? undefined : vscode.workspace.createFileSystemWatcher('**', true, true, false);
  const excludeCache = new Map<string, RegExp[]>();
  const isExcluded = (uri: vscode.Uri, folder: vscode.WorkspaceFolder): boolean => {
    const key = uriKey(folder.uri.toString());
    let patterns = excludeCache.get(key);
    if (!patterns) {
      const globs = vscode.workspace.getConfiguration('openphp.diagnostics', folder).get<string[]>('exclude', []);
      patterns = globs.map(globToRegExp);
      excludeCache.set(key, patterns);
    }
    return patterns.length > 0 && matchesAny(vscode.workspace.asRelativePath(uri, false).replace(/\\/g, '/'), patterns);
  };
  const onDiskChange = (uri: vscode.Uri): void => {
    if (uri.scheme !== 'file') {
      return;
    }
    const norm = uriKey(uri.toString());
    const savedAt = recentSaves.get(norm);
    if (savedAt !== undefined && Date.now() - savedAt < RECENT_SAVE_MS) {
      return;
    }
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (!folder || !vscode.workspace.isTrusted || isExcluded(uri, folder)) {
      return;
    }
    const hasPendingProblems = ANALYZERS.some((tool) => existingProblemUris(collections.get(tool)!, folder, 1).length > 0);
    if (!hasPendingProblems) {
      return;
    }
    const fKey = uriKey(folder.uri.toString());
    const batch = diskPending.get(fKey);
    if (batch) {
      clearTimeout(batch.timer);
      batch.uris.set(norm, uri);
    }
    const uris = batch?.uris ?? new Map([[norm, uri]]);
    const timer = setTimeout(() => {
      diskPending.delete(fKey);
      const changed = [...uris.values()];
      for (const tool of ANALYZERS) {
        if (hasAnalyzer(folder, tool)
          && vscode.workspace.getConfiguration(`openphp.${tool.section}`, folder).get<string>('run', 'onSave') === 'onSave'
          && existingProblemUris(collections.get(tool)!, folder, 1).length > 0) {
          // On bulk disk writes (composer update, branch switch), only re-check existing problem files so CLI args stay bounded.
          const targets = changed.length > RECHECK_LIMIT ? existingProblemUris(collections.get(tool)!, folder) : changed;
          if (targets.length > 0) {
            runOnSave(tool, folder, targets);
          }
        }
      }
    }, DISK_DEBOUNCE_MS);
    diskPending.set(fKey, { folder, uris, timer });
  };

  const analyseFiles = async (
    uris?: vscode.Uri[],
    sections?: readonly string[],
  ): Promise<{ tool: string; folder: string; count: number | undefined }[]> => {
    if (!vscode.workspace.isTrusted) {
      return [];
    }
    const wanted = sections && sections.length > 0 ? new Set(sections.map((s) => s.toLowerCase())) : undefined;
    const tools = ANALYZERS.filter((tool) => !wanted || wanted.has(tool.section));
    const runs: { tool: Analyzer; folder: vscode.WorkspaceFolder; files?: vscode.Uri[] }[] = [];
    if (uris && uris.length > 0) {
      const byFolder = new Map<vscode.WorkspaceFolder, vscode.Uri[]>();
      for (const uri of uris) {
        const folder = vscode.workspace.getWorkspaceFolder(uri);
        if (folder) {
          const list = byFolder.get(folder) ?? [];
          list.push(uri);
          byFolder.set(folder, list);
        }
      }
      for (const [folder, files] of byFolder) {
        for (const tool of tools) {
          if (hasAnalyzer(folder, tool)) {
            runs.push({ tool, folder, files });
          }
        }
      }
    } else {
      for (const folder of vscode.workspace.workspaceFolders ?? []) {
        for (const tool of tools) {
          if (hasAnalyzer(folder, tool)) {
            runs.push({ tool, folder });
          }
        }
      }
    }
    return Promise.all(runs.map(async ({ tool, folder, files }) => ({
      tool: tool.name,
      folder: folder.name,
      count: await analyse(tool, folder, files),
    })));
  };

  return {
    format,
    analyseFiles,
    disposables: [
      status,
      ...collections.values(),
      vscode.window.onDidChangeActiveTextEditor(updateStatus),
      phpWatcher,
      phpWatcher.onDidChange(onDiskChange),
      phpWatcher.onDidCreate(onDiskChange),
      phpWatcher.onDidDelete((uri) => collections.forEach((problems) => deleteTree(problems, uri))),
      ...(deleteWatcher
        ? [deleteWatcher, deleteWatcher.onDidDelete((uri) => collections.forEach((problems) => deleteTree(problems, uri)))]
        : [onDidDeletePath!((uri) => collections.forEach((problems) => deleteTree(problems, uri)))]),
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('openphp.diagnostics.exclude')) {
          excludeCache.clear();
        }
        if (ANALYZERS.some((tool) => event.affectsConfiguration(`openphp.${tool.section}`))
          || Object.values(FORMATTERS).some((tool) => event.affectsConfiguration(`openphp.${tool.section}`))) {
          told.clear();
          failedRuns.clear();
          updateStatus();
        }
      }),
      {
        dispose: () => {
          disposed = true;
          diskPending.forEach((batch) => clearTimeout(batch.timer));
          diskPending.clear();
          activeProcesses.forEach((child) => child.kill());
          activeProcesses.clear();
        },
      },
      vscode.workspace.onDidSaveTextDocument(onSave),
      vscode.workspace.onDidCloseTextDocument((document) => {
        if (document.uri.scheme === 'file' && !existsSync(document.uri.fsPath)) {
          collections.forEach((problems) => deleteTree(problems, document.uri));
        }
      }),
      // A file or folder gone, or moved, takes its problems with it; the next save of the moved file brings them back.
      vscode.workspace.onDidDeleteFiles((event) => event.files.forEach((uri) => collections.forEach((problems) => deleteTree(problems, uri)))),
      vscode.workspace.onDidRenameFiles((event) => event.files.forEach(({ oldUri }) => collections.forEach((problems) => deleteTree(problems, oldUri)))),
      vscode.commands.registerCommand('openphp.analyseWorkspace', async () => {
        const runs = (vscode.workspace.workspaceFolders ?? []).flatMap((folder) => ANALYZERS.filter((tool) => hasAnalyzer(folder, tool)).map((tool) => ({ tool, folder })));
        if (runs.length === 0) {
          const open = vscode.l10n.t('Open Settings');
          void vscode.window.showWarningMessage(vscode.l10n.t("No analyzer to run: PHPStan, Psalm and PHP_CodeSniffer are run from vendor/bin when the project has the tool's configuration file, or with the command openphp.phpstan.command, openphp.psalm.command or openphp.phpcs.command sets."), open)
            .then((chosen) => chosen === open && vscode.commands.executeCommand('openphp.openSettings', 'phpstan'));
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
