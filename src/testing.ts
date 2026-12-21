/**
 * The test explorer: PHPUnit test classes from the index, and Pest's tests in
 * a project that has Pest, run with `--teamcity` and reported as they finish.
 */
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import * as vscode from 'vscode';
import { parseClover, parseTeamCity, pestFilter, pestTests, testClasses, testFilter, testMethods, type PestTest } from './core/phpunit';
import type { FileInfo } from './core/symbols';
import { localFile, toolCommand } from './tools';
import { rangeOf, type Workspace } from './workspace';

const SYNC_DELAY_MS = 300;
export type Outcome = 'passed' | 'failed' | 'skipped' | 'errored';

/** A plain run, one that Xdebug reports to the debugger, one that measures coverage, or one that Xdebug profiles. */
export type Mode = 'run' | 'debug' | 'coverage' | 'profile';
/** The Clover report a coverage run writes in the workspace folder, where a container that mounts the folder leaves it too. It is read and deleted. */
const COVERAGE_FILE = '.openphp-coverage.xml';
/** How the profiles a profile run writes in the workspace folder begin, for the same reason. They are moved out once the run ends. */
const PROFILE_PREFIX = '.openphp-profile.';

export interface TestDetail {
  outcome: Outcome;
  duration?: number;
  message?: string;
  expected?: string;
  actual?: string;
}

export interface Testing {
  disposables: vscode.Disposable[];
  run(ids?: string[], mode?: Mode): Promise<Map<string, Outcome>>;
  runDetailed(ids?: string[], mode?: Mode, token?: vscode.CancellationToken): Promise<Map<string, TestDetail>>;
  /** Known test suite/file ids currently indexed. */
  listIds(): string[];
  /** The lines that ran in the last coverage run, by file URI. */
  covered: ReadonlyMap<string, number[]>;
  /** How many runs have ended. */
  runs(): number;
}

export function registerTesting(workspace: Workspace): Testing {
  const { index } = workspace;
  const controller = vscode.tests.createTestController('openphp', 'PHP tests');
  /** The parse each class's methods were last read from, so a class is read again only when its file changed. */
  const resolved = new Map<string, FileInfo | undefined>();
  /** The top-level items that are Pest test files, by id: the file's path from its workspace folder, as Pest writes it. */
  const pestFiles = new Set<string>();
  /** The rows a run added under a test for each data set it ran with. A row runs as its test does. */
  const dataSets = new WeakSet<vscode.TestItem>();
  const runnable = (item: vscode.TestItem): vscode.TestItem => (dataSets.has(item) ? item.parent! : item);
  /** The row under a test for one of its data sets, made the first time the data set reports. */
  const rowFor = (test: vscode.TestItem, dataSet: string): vscode.TestItem => {
    const id = `${test.id} with data set ${dataSet}`;
    const known = test.children.get(id);
    if (known) {
      return known;
    }
    const row = controller.createTestItem(id, dataSet, test.uri);
    row.range = test.range;
    dataSets.add(row);
    test.children.add(row);
    return row;
  };
  /** A test or a group anywhere in its class or file. */
  const within = (item: vscode.TestItem, id: string): vscode.TestItem | undefined => (item.id === id ? item
    : [...item.children].map(([, child]) => within(child, id)).find((found) => found !== undefined));

  const activeChildren = new Set<ReturnType<typeof spawn>>();
  const watchCleanups = new Set<() => void>();

  /** A test made again from its file keeps the data set rows the last run gave it. */
  const keepRows = (before: vscode.TestItem | undefined, after: vscode.TestItem): vscode.TestItem => {
    before?.children.forEach((row) => void (dataSets.has(row) && rowFor(after, row.label)));
    return after;
  };
  /** Fills in a class's range and its test methods, or a Pest file's tests and groups. */
  const resolve = async (item: vscode.TestItem): Promise<void> => {
    const doc = item.uri && await workspace.docAt(item.uri.toString());
    if (doc && pestFiles.has(item.id)) {
      resolved.set(item.id, index.files.get(doc.uri));
      const made = (tests: PestTest[]): vscode.TestItem[] => tests.map((test) => {
        const child = controller.createTestItem(`${item.id}::${test.name}`, test.label, item.uri);
        child.range = rangeOf(doc, test);
        child.children.replace(made(test.children ?? []));
        return keepRows(within(item, child.id), child);
      });
      item.children.replace(made(pestTests(doc.program.body, doc.src)));
      return;
    }
    const cls = doc?.info.symbols.find((sym) => sym.fqn === item.id);
    if (!doc || !cls) {
      return;
    }
    resolved.set(item.id, index.files.get(doc.uri));
    item.range = rangeOf(doc, cls);
    item.children.replace(testMethods(doc, cls).map((method) => {
      const child = controller.createTestItem(`${item.id}::${method.name!.name}`, method.name!.name, item.uri);
      child.range = rangeOf(doc, method);
      return keepRows(item.children.get(child.id), child);
    }));
  };
  controller.resolveHandler = (item) => (item ? resolve(item) : undefined);

  /** Whether a folder's tests run with Pest: it is installed there, or a command is set for it. */
  const usesPest = (folder: vscode.WorkspaceFolder): boolean => existsSync(join(folder.uri.fsPath, 'vendor', 'pestphp', 'pest'))
    || vscode.workspace.getConfiguration('openphp.pest', folder).get<string>('command', '').trim() !== '';

  /** Makes the tree match the index: one item per test class, and per Pest test file in a folder that has Pest. */
  const sync = (): void => {
    const seen = new Set<string>();
    const add = (id: string, label: string, uri: vscode.Uri, description: string, info: FileInfo): void => {
      seen.add(id);
      let item = controller.items.get(id);
      if (!item || item.uri?.toString() !== uri.toString()) {
        item = controller.createTestItem(id, label, uri);
        item.description = description;
        item.canResolveChildren = true;
        resolved.delete(id);
        controller.items.add(item);
      } else if (resolved.has(id) && resolved.get(id) !== info) {
        void resolve(item);
      }
    };
    const pest = new Map<vscode.WorkspaceFolder, boolean>();
    for (const info of index.files.values()) {
      if (workspace.isStub(info.uri)) {
        continue;
      }
      for (const cls of testClasses(index, info)) {
        add(cls.fqn, cls.name, vscode.Uri.parse(cls.uri), cls.fqn.slice(0, Math.max(cls.fqn.lastIndexOf('\\'), 0)), info);
      }
      // Pest's tests are calls in a file named like a test that declares no class.
      if (/Test\.php$/i.test(info.uri) && !info.symbols.some((sym) => sym.members)) {
        const uri = vscode.Uri.parse(info.uri);
        const folder = vscode.workspace.getWorkspaceFolder(uri);
        if (folder && (pest.get(folder) ?? pest.set(folder, usesPest(folder)).get(folder))) {
          const path = vscode.workspace.asRelativePath(uri, false);
          pestFiles.add(path);
          add(path, path.slice(path.lastIndexOf('/') + 1), uri, path.slice(0, Math.max(path.lastIndexOf('/'), 0)), info);
        }
      }
    }
    controller.items.forEach((item) => {
      if (!seen.has(item.id)) {
        controller.items.delete(item.id);
        resolved.delete(item.id);
        pestFiles.delete(item.id);
      }
    });
    resolveVisible();
    dirty = false;
  };
  /** Resolves test items for visible editors so gutter Run/Debug icons appear immediately on open. */
  const resolveVisible = (): void => {
    const visible = new Set(vscode.window.visibleTextEditors.map((editor) => editor.document.uri.toString()));
    if (visible.size === 0) {
      return;
    }
    controller.items.forEach((item) => {
      if (item.uri && visible.has(item.uri.toString()) && !resolved.has(item.id)) {
        void resolve(item);
      }
    });
  };
  let dirty = true;
  let timer: NodeJS.Timeout | undefined;
  const ensureSynced = (): void => {
    if (dirty || timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
      sync();
    }
  };
  const changed = workspace.onDidChange(() => {
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      sync();
    }, SYNC_DELAY_MS);
  });
  const configChanged = vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration('openphp.pest')) {
      dirty = true;
      clearTimeout(timer);
      timer = undefined;
      sync();
    }
  });

  /** The PHPUnit or Pest command for a folder: the setting, or the project's own copy run by the configured PHP. */
  const commandFor = (folder: vscode.WorkspaceFolder, runner: 'phpunit' | 'pest'): string[] => toolCommand(folder, runner, runner);

  /** The statements of each file the last coverage run reported, as VS Code shows them. */
  const statements = new WeakMap<vscode.FileCoverage, vscode.StatementCoverage[]>();
  /** The lines that ran in the last coverage run, by file. */
  const covered = new Map<string, number[]>();

  /** Reads the report a coverage run left in a folder and hands it to the run. The report names files as PHP saw them. */
  const addCoverage = async (run: vscode.TestRun, folder: vscode.WorkspaceFolder): Promise<void> => {
    const report = vscode.Uri.joinPath(folder.uri, COVERAGE_FILE);
    const xml = await vscode.workspace.fs.readFile(report).then((bytes) => Buffer.from(bytes).toString('utf8'), () => undefined);
    if (xml === undefined) {
      run.appendOutput('PHPUnit wrote no coverage report. Coverage needs Xdebug or PCOV in the PHP that runs the tests, and a <source> element in phpunit.xml.\r\n');
      return;
    }
    await Promise.resolve(vscode.workspace.fs.delete(report)).catch(() => undefined);
    for (const [name, lines] of parseClover(xml)) {
      const uri = localFile(name, folder);
      if (uri) {
        const details = [...lines].map(([line, count]) => new vscode.StatementCoverage(count, new vscode.Position(line - 1, 0)));
        const file = vscode.FileCoverage.fromDetails(uri, details);
        statements.set(file, details);
        covered.set(uri.toString(), [...lines].filter(([, count]) => count > 0).map(([line]) => line));
        run.addCoverage(file);
      }
    }
  };

  /**
   * Moves the profiles a run left in a folder to the system's temporary folder, and opens the last in the Profile
   * view. A run of several PHP processes leaves one each, and the largest is the one that did the most.
   */
  const addProfile = async (run: vscode.TestRun, folder: vscode.WorkspaceFolder, stamp: string): Promise<void> => {
    let written: string[];
    try {
      written = readdirSync(folder.uri.fsPath).filter((name) => name.startsWith(`${PROFILE_PREFIX}${stamp}.`));
    } catch (error) {
      run.appendOutput(`Could not read Xdebug profiles: ${error instanceof Error ? error.message : String(error)}\r\n`);
      return;
    }
    if (written.length === 0) {
      run.appendOutput('Xdebug wrote no profile. Profiling needs Xdebug in the PHP that runs the tests; in a container, the command must hand on XDEBUG_MODE and XDEBUG_CONFIG (-e).\r\n');
      return;
    }
    const size = (name: string): number => {
      try {
        return statSync(join(folder.uri.fsPath, name)).size;
      } catch {
        return -1;
      }
    };
    const largest = written.reduce((most, name) => (size(name) > size(most) ? name : most));
    const output = join(tmpdir(), 'openphp-profiles');
    const kept = join(output, `cachegrind.out.${largest.slice(PROFILE_PREFIX.length)}`);
    try {
      mkdirSync(output, { recursive: true });
      copyFileSync(join(folder.uri.fsPath, largest), kept);
      written.forEach((name) => {
        try {
          rmSync(join(folder.uri.fsPath, name), { force: true });
        } catch {
          // Ignore transient unlink errors on Windows.
        }
      });
    } catch (error) {
      run.appendOutput(`Could not save Xdebug profile: ${error instanceof Error ? error.message : String(error)}\r\n`);
      return;
    }
    await vscode.commands.executeCommand('openphp.openProfile', vscode.Uri.file(kept));
  };

  let ended = 0;
  const execute = async (request: vscode.TestRunRequest, token: vscode.CancellationToken, mode: Mode = 'run', details?: Map<string, TestDetail>): Promise<Map<string, Outcome>> => {
    const outcomes = new Map<string, Outcome>();
    if (mode === 'coverage') {
      covered.clear();
    }
    const run = controller.createTestRun(request);
    const included: vscode.TestItem[] = [];
    (request.include ?? { forEach: (each: (item: vscode.TestItem) => void) => controller.items.forEach(each) }).forEach((item) => {
      if (!request.exclude?.includes(item)) {
        included.push(item);
      }
    });
    const set = (item: vscode.TestItem | undefined, outcome: Outcome, report: (item: vscode.TestItem) => void, detail?: Omit<TestDetail, 'outcome'>): void => {
      if (item) {
        outcomes.set(item.id, outcome);
        details?.set(item.id, { outcome, ...detail });
        report(item);
      }
    };
    try {
      // Results are matched to methods and tests, so every class and file in the run has them read first.
      const top = (item: vscode.TestItem): vscode.TestItem => (item.parent ? top(item.parent) : item);
      await Promise.all([...new Set(included.map(top))].filter((file) => !resolved.has(file.id)).map(resolve));
      const below = (item: vscode.TestItem): vscode.TestItem[] => (item.children.size === 0 ? [item] : [...item.children].flatMap(([, child]) => below(child)));
      const find = (id: string | undefined): vscode.TestItem | undefined => {
        const at = id?.indexOf('::') ?? -1;
        const path = id?.slice(0, at);
        // Pest names a file from the folder, unless it is run from somewhere else: then the path is whole, as the
        // PHP that ran it sees it, perhaps in a container, and the test file is the one whose path it ends with.
        const whole = path?.replace(/\\/g, '/');
        const exact = path && at >= 0 ? controller.items.get(path) : undefined;
        const known = exact ?? (whole && at >= 0 ? controller.items.get(whole) : undefined);
        const file = known ?? (whole && at >= 0 ? [...pestFiles].filter((rel) => (process.platform === 'win32'
          ? whole.toLowerCase().endsWith(`/${rel.toLowerCase()}`)
          : whole.endsWith(`/${rel}`))).sort((a, b) => b.length - a.length)
          .map((rel) => controller.items.get(rel))[0] : undefined);
        const wanted = file && !exact ? `${file.id}${id!.slice(at)}` : id;
        return file && wanted ? within(file, wanted) : undefined;
      };
      const byFolder = new Map<vscode.WorkspaceFolder, vscode.TestItem[]>();
      for (const item of included) {
        const folder = item.uri && vscode.workspace.getWorkspaceFolder(item.uri);
        if (folder) {
          byFolder.set(folder, [...(byFolder.get(folder) ?? []), item]);
        }
        (item.parent ? below(item) : [...item.children].flatMap(([, child]) => below(child))).forEach((test) => run.enqueued(test));
      }
      for (const [folder, selected] of byFolder) {
        if (token.isCancellationRequested) {
          break;
        }
        const coverage = mode === 'coverage' ? ['--coverage-clover', COVERAGE_FILE] : [];
        const isPest = (item: vscode.TestItem): boolean => pestFiles.has(top(item).id);
        const classes = selected.filter((item) => !isPest(item));
        const pest = selected.filter(isPest);
        // With nothing selected in a folder without Pest, the whole suite runs, as the project's configuration defines it.
        // Pest is given the files to run, and a filter for those it runs only some tests of. It reports a PHPUnit class
        // without its methods' names, so PHPUnit runs those.
        const whole = pest.filter((item) => !item.parent);
        const partial = pest.filter((item) => item.parent && !whole.includes(top(item)));
        const runs: { runner: 'phpunit' | 'pest'; args: string[]; items: vscode.TestItem[] }[] = [
          ...(classes.length > 0 ? [{ runner: 'phpunit' as const, items: classes,
            args: request.include || pest.length > 0 ? ['--filter', testFilter([...new Set(classes.map((item) => runnable(item).id))])] : [] }] : []),
          ...(whole.length > 0 ? [{ runner: 'pest' as const, items: whole, args: whole.map((item) => item.id) }] : []),
          ...(partial.length > 0 ? [{ runner: 'pest' as const, items: partial,
            args: [...new Set(partial.map((item) => top(item).id)), '--filter', pestFilter([...new Set(partial.map((item) => runnable(item).id))].map((id) => id.slice(id.indexOf('::') + 2)))] }] : []),
        ];
        // A debug run listens as the folder's launch configuration says, or on Xdebug's own port, and tells Xdebug to call in.
        const listen: vscode.DebugConfiguration | undefined = mode === 'debug' ? {
          type: 'openphp', request: 'launch', name: 'Debug Tests',
          ...vscode.workspace.getConfiguration('launch', folder).get<vscode.DebugConfiguration[]>('configurations', [])
            .find((configuration) => configuration.type === 'openphp' && configuration.request === 'launch' && !configuration.program && !configuration.serve),
        } : undefined;
        // A profile run names its profiles after the run's start, in the folder the tests run in, as PHP sees it.
        const stamp = `${Date.now()}`;
        const env = mode === 'coverage' ? { XDEBUG_MODE: 'coverage' }
          : mode === 'profile' ? { XDEBUG_MODE: 'profile', XDEBUG_CONFIG: `output_dir=. profiler_output_name=${PROFILE_PREFIX}${stamp}.%p` }
          : listen ?{ XDEBUG_MODE: 'debug', XDEBUG_SESSION: '1', XDEBUG_CONFIG: `client_port=${listen.port ?? 9003}` } : {};
        let session: vscode.DebugSession | undefined;
        if (listen) {
          const once = vscode.debug.onDidStartDebugSession((started) => {
            session = started;
            once.dispose();
          });
          try {
            await vscode.debug.startDebugging(folder, listen);
          } finally {
            once.dispose();
          }
        }
        for (const { runner, args: chosen, items } of runs) {
          if (token.isCancellationRequested) {
            break;
          }
          const [command, ...args] = commandFor(folder, runner);
          const all = [...args, '--teamcity', ...coverage, ...chosen];
          run.appendOutput(`> ${[command, ...all].join(' ')}\r\n`);
          await new Promise<void>((done) => {
            const child = spawn(command, all, { cwd: folder.uri.fsPath, env: { ...process.env, ...env }, windowsHide: true });
            activeChildren.add(child);
            const cancel = token.onCancellationRequested(() => child.kill());
            const names = new Map<string, string>();
            const settled = new Set<string>();
            let sawEvents = false;
            let firstErrorLine = '';
            const captureError = (line: string): void => {
              const trimmed = line.trim();
              if (!firstErrorLine && trimmed) {
                firstErrorLine = trimmed.length > 200 ? `${trimmed.slice(0, 197)}...` : trimmed;
              }
            };
            const rl = createInterface({ input: child.stdout });
            rl.on('line', (line) => {
              const message = parseTeamCity(line);
              if (!message) {
                captureError(line);
                run.appendOutput(`${line}\r\n`);
                return;
              }
              sawEvents = true;
              const { attrs } = message;
              const id = message.id ?? names.get(attrs.name);
              const item = find(id);
              // A data provider's test reports once per data set; each has a row of its own under the test.
              const row = item && message.dataSet !== undefined ? rowFor(item, message.dataSet) : undefined;
              const duration = attrs.duration === undefined ? undefined : Number(attrs.duration);
              switch (message.event) {
                case 'testStarted':
                  // The lines that follow name the test without saying where it is.
                  names.set(attrs.name, id ?? '');
                  if (item) {
                    run.started(item);
                  }
                  if (row) {
                    run.started(row);
                  }
                  break;
                case 'testFailed': {
                  const failure = new vscode.TestMessage([attrs.message, attrs.details].filter(Boolean).join('\n'));
                  if (attrs.expected !== undefined && attrs.actual !== undefined) {
                    failure.expectedOutput = attrs.expected;
                    failure.actualOutput = attrs.actual;
                  }
                  // Parse stack frames from PHPUnit/Pest trace lines (`path:line` or `path(line)`) for clickable Test Results.
                  const frames: vscode.TestMessageStackFrame[] = [];
                  for (const rawLine of (attrs.details ?? '').split(/\r?\n/)) {
                    const match = /^\s*(?:#\d+\s+)?(.+?\.php)(?::(\d+)|\((\d+)\))(?:\s*:\s*(.*))?$/.exec(rawLine);
                    if (!match) {
                      continue;
                    }
                    const uri = localFile(match[1].trim(), folder);
                    const lineNo = Number(match[2] ?? match[3]);
                    if (uri && Number.isInteger(lineNo) && lineNo > 0) {
                      const label = match[4]?.trim() || vscode.workspace.asRelativePath(uri, false);
                      frames.push(new vscode.TestMessageStackFrame(label, uri, new vscode.Position(lineNo - 1, 0)));
                    }
                  }
                  if (frames.length > 0) {
                    failure.stackTrace = frames;
                  }
                  // The trace names the file as the PHP that ran it sees it, which may be inside a container: the line is what carries over.
                  const line = item?.uri && new RegExp(`${item.uri.path.split('/').pop()!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:(\\d+)`).exec(attrs.details ?? '');
                  if (item?.uri && line) {
                    failure.location = new vscode.Location(item.uri, new vscode.Position(Number(line[1]) - 1, 0));
                  } else if (frames[0]?.uri && frames[0].position) {
                    failure.location = new vscode.Location(frames[0].uri, frames[0].position);
                  }
                  const rowKey = `${id ?? ''}\0${attrs.name}`;
                  settled.add(id ?? '');
                  settled.add(rowKey);
                  const failInfo = {
                    duration,
                    message: [attrs.message, attrs.details].filter(Boolean).join('\n'),
                    expected: attrs.expected,
                    actual: attrs.actual,
                  };
                  set(item, 'failed', (test) => run.failed(test, failure, duration), failInfo);
                  set(row, 'failed', (test) => run.failed(test, failure, duration), failInfo);
                  break;
                }
                case 'testIgnored':
                  settled.add(id ?? '');
                  settled.add(`${id ?? ''}\0${attrs.name}`);
                  set(item, 'skipped', (test) => run.skipped(test));
                  set(row, 'skipped', (test) => run.skipped(test));
                  break;
                case 'testFinished':
                  // A method with several data sets passes only when none of them failed.
                  if (!settled.has(id ?? '')) {
                    set(item, 'passed', (test) => run.passed(test, duration), { duration });
                  }
                  if (!settled.has(`${id ?? ''}\0${attrs.name}`)) {
                    set(row, 'passed', (test) => run.passed(test, duration), { duration });
                  }
              }
            });
            child.stderr.on('data', (chunk: Buffer) => {
              const text = chunk.toString();
              if (!firstErrorLine) {
                const line = text.split(/\r?\n/).find((entry) => entry.trim().length > 0);
                if (line) {
                  captureError(line);
                }
              }
              run.appendOutput(text.replace(/\r?\n/g, '\r\n'));
            });
            let finished = false;
            const finish = (problem?: string): void => {
              if (finished) {
                return;
              }
              finished = true;
              cancel.dispose();
              rl.close();
              activeChildren.delete(child);
              if (problem) {
                run.appendOutput(`${problem}\r\n`);
                const failure = new vscode.TestMessage(problem);
                items.forEach((item) => set(item, 'errored', (test) => run.errored(test, failure), { message: problem }));
              }
              done();
            };
            const name = runner === 'pest' ? 'Pest' : 'PHPUnit';
            // A program that is not there says ENOENT, which is the system's word for it, not the user's.
            child.on('error', (error: NodeJS.ErrnoException) => finish(`${name} could not be started with '${command}': ${
              error.code === 'ENOENT' ? `'${error.path ?? command.split(' ')[0]}' was not found` : error.message}. Set openphp.${runner}.command to the command that runs it.`));
            child.on('close', (code) => {
              if (!token.isCancellationRequested && code && code !== 0 && !sawEvents) {
                finish(vscode.l10n.t('{0} exited with code {1}{2}', name, String(code), firstErrorLine ? `: ${firstErrorLine}` : ''));
              } else {
                finish();
              }
            });
          });
          if (mode === 'coverage' && !token.isCancellationRequested) {
            await addCoverage(run, folder);
          }
        }
        if (session) {
          await vscode.debug.stopDebugging(session);
        }
        if (mode === 'profile' && !token.isCancellationRequested) {
          await addProfile(run, folder, stamp);
        }
      }
    } finally {
      run.end();
      ended++;
    }
    return outcomes;
  };

  const profiles = ([
    [vscode.l10n.t('Run'), vscode.TestRunProfileKind.Run, 'run'], [vscode.l10n.t('Debug'), vscode.TestRunProfileKind.Debug, 'debug'],
    [vscode.l10n.t('Coverage'), vscode.TestRunProfileKind.Coverage, 'coverage'], [vscode.l10n.t('Profile'), vscode.TestRunProfileKind.Run, 'profile'],
  ] as const)
    .map(([label, kind, mode]) => controller.createRunProfile(label, kind, (request, token) => {
      if (!vscode.workspace.isTrusted) {
        const manage = vscode.l10n.t('Manage Workspace Trust');
        void vscode.window.showWarningMessage(vscode.l10n.t('OpenPHP runs tests only in a trusted workspace.'), manage)
          .then((chosen) => chosen === manage && vscode.commands.executeCommand('workbench.trust.manage'));
        return;
      }
      if (!request.continuous) {
        return execute(request, token, mode).then(() => undefined);
      }
      // Watch mode: the tests run now, and again each time a PHP file is saved, until the watch is stopped.
      // Multiple saves during an active run coalesce into at most one follow-up rerun.
      return new Promise<void>((stopped) => {
        let rerun: NodeJS.Timeout | undefined;
        let inFlight = false;
        let pending = false;
        const kick = (initial: boolean): void => {
          if (token.isCancellationRequested) {
            return;
          }
          if (inFlight) {
            pending = true;
            return;
          }
          inFlight = true;
          pending = false;
          const next = initial ? request : new vscode.TestRunRequest(request.include, request.exclude, request.profile, true);
          void execute(next, token, mode).catch(() => undefined).finally(() => {
            inFlight = false;
            if (pending && !token.isCancellationRequested) {
              kick(false);
            }
          });
        };
        kick(true);
        const saved = vscode.workspace.onDidSaveTextDocument((document) => {
          if (document.languageId === 'php' && vscode.workspace.getWorkspaceFolder(document.uri)) {
            clearTimeout(rerun);
            rerun = setTimeout(() => kick(false), SYNC_DELAY_MS);
          }
        });
        const stopWatch = (): void => {
          clearTimeout(rerun);
          pending = false;
          saved.dispose();
          watchCleanups.delete(stopWatch);
          stopped();
        };
        watchCleanups.add(stopWatch);
        token.onCancellationRequested(stopWatch);
      });
    // A profile run is the second way to run tests, chosen from the run button's menu, and is not watched.
    }, mode !== 'profile', undefined, mode === 'run'));
  profiles[2].loadDetailedCoverage = async (_run, file) => statements.get(file) ?? [];

  const runSelected = async (
    ids: string[] | undefined,
    mode: Mode | undefined,
    token: vscode.CancellationToken | undefined,
    details?: Map<string, TestDetail>,
  ): Promise<Map<string, Outcome>> => {
    ensureSynced();
    const cleaned = ids && ids.length > 0 ? ids.map((id) => id.trim().replace(/^\\/, '')).filter(Boolean) : undefined;
    const roots = cleaned ? [...new Set(cleaned.map((id) => id.split('::')[0]))] : [];
    if (roots.some((root) => !controller.items.get(root))) {
      sync();
    }
    await Promise.all(roots.flatMap((root) => controller.items.get(root) ?? []).map(resolve));
    const tests = cleaned?.map((id) => {
      const file = controller.items.get(id.split('::')[0]);
      return file && within(file, id);
    }).filter((item) => item !== undefined);
    if (token) {
      return execute(new vscode.TestRunRequest(tests), token, mode, details);
    }
    const cts = new vscode.CancellationTokenSource();
    try {
      return await execute(new vscode.TestRunRequest(tests), cts.token, mode, details);
    } finally {
      cts.dispose();
    }
  };

  return {
    disposables: [
      controller,
      ...profiles,
      changed,
      configChanged,
      vscode.window.onDidChangeVisibleTextEditors(resolveVisible),
      {
        dispose: () => {
          clearTimeout(timer);
          [...watchCleanups].forEach((stop) => stop());
          activeChildren.forEach((child) => child.kill());
          activeChildren.clear();
        },
      },
    ],
    covered,
    runs: () => ended,
    listIds: () => {
      ensureSynced();
      return [...controller.items].map(([id]) => id);
    },
    run: (ids, mode) => runSelected(ids, mode, undefined),
    runDetailed: async (ids, mode, token) => {
      const details = new Map<string, TestDetail>();
      await runSelected(ids, mode, token, details);
      return details;
    },
  };
}
