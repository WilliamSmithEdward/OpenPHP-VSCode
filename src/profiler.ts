/**
 * The Profile view: an Xdebug profile as a tree of functions, the costliest
 * first, each with what called it and what it called. Selecting a function
 * opens it where the workspace has its file.
 */
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import * as vscode from 'vscode';
import { formatBytes, formatCost, parseProfile, type Profile, type ProfiledCall, type ProfiledFunction } from './core/profile';

const gunzipAsync = promisify(gunzip);

/** The view shows this many functions, the costliest first; the rest cost less than any shown. */
const SHOWN = 300;

type Row =
  | { fn: ProfiledFunction }
  | { group: 'callers' | 'callees'; of: ProfiledFunction }
  | { call: ProfiledCall; fn?: ProfiledFunction; direction: 'callers' | 'callees' };

type Order = 'inclusive' | 'self';

/** Cap uncompressed profile size to prevent OOM on malformed or bomb `.gz` files. */
const MAX_PROFILE_BYTES = 128 * 1024 * 1024;

/** Reads a profile file, gzip or not, without blocking the extension host thread. */
async function readProfile(uri: vscode.Uri): Promise<Profile> {
  const st = await vscode.workspace.fs.stat(uri);
  if (st.size > MAX_PROFILE_BYTES) {
    throw new Error(`Profile exceeds ${MAX_PROFILE_BYTES} bytes`);
  }
  const bytes = await vscode.workspace.fs.readFile(uri);
  const plain = bytes[0] === 0x1f && bytes[1] === 0x8b
    ? await gunzipAsync(bytes, { maxOutputLength: MAX_PROFILE_BYTES })
    : bytes;
  if (plain.byteLength > MAX_PROFILE_BYTES) {
    throw new Error(`Profile exceeds ${MAX_PROFILE_BYTES} bytes`);
  }
  return parseProfile(new TextDecoder().decode(plain));
}

/**
 * The editor's copy of a file the profile names by PHP's path: the path itself
 * when it exists here, else the workspace file whose path shares the longest
 * tail with it, as when PHP ran in a container.
 */
async function localFile(path: string): Promise<vscode.Uri | undefined> {
  const direct = vscode.Uri.file(path);
  if (await vscode.workspace.fs.stat(direct).then(() => true, () => false)) {
    return direct;
  }
  const parts = path.replace(/\\/g, '/').split('/').filter((part) => part !== '');
  const name = parts[parts.length - 1];
  if (!name) {
    return undefined;
  }
  let best: { uri: vscode.Uri; shared: number } | undefined;
  for (const uri of await vscode.workspace.findFiles(`**/${name}`, undefined, 50)) {
    const theirs = uri.path.split('/');
    let shared = 0;
    while (shared < parts.length && shared < theirs.length && parts[parts.length - 1 - shared] === theirs[theirs.length - 1 - shared]) {
      shared++;
    }
    if (!best || shared > best.shared) {
      best = { uri, shared };
    }
  }
  return best?.uri;
}

/** A function's share of the run from which its cost in the source is shown as hot. */
const HOT_SHARE = 0.1;

export interface Profiler {
  disposables: vscode.Disposable[];
  shown: ReadonlyMap<string, string[]>;
  onDidChange: vscode.Event<void>;
  current(): { profile: Profile; source: vscode.Uri } | undefined;
  read(uri: vscode.Uri): Promise<Profile>;
}

export function registerProfiler(): Profiler {
  const changed = new vscode.EventEmitter<void>();
  /** What each editor's document shows of the open profile, as `line: text`, for the integration suite. */
  const shown = new Map<string, string[]>();
  const costStyle = (hot: boolean): vscode.TextEditorDecorationType => vscode.window.createTextEditorDecorationType({
    after: { margin: '0 0 0 2em', color: new vscode.ThemeColor(hot ? 'charts.orange' : 'editorCodeLens.foreground'), fontWeight: hot ? 'bold' : undefined },
    overviewRulerColor: hot ? new vscode.ThemeColor('charts.orange') : undefined,
    overviewRulerLane: vscode.OverviewRulerLane.Center,
    isWholeLine: true,
  });
  const cool = costStyle(false);
  const hot = costStyle(true);
  let profile: Profile | undefined;
  let source: vscode.Uri | undefined;
  let order: Order = 'inclusive';
  let byName = new Map<string, ProfiledFunction>();
  let byFile = new Map<string, ProfiledFunction[]>();

  const cost = (values: number[]): string => formatCost(values[0] ?? 0, profile?.nanoseconds);
  const times = (n: number): string => (n === 1 ? vscode.l10n.t('1 call') : vscode.l10n.t('{0} calls', n.toLocaleString('en-US')));
  // The whole run's cost is the costliest function's, callees included: the entry point's.
  let total = 1;
  const share = (value: number): string => `${((value / total) * 100).toFixed(1)}%`;
  const memoryIndex = (): number => profile?.events.findIndex((event) => /^Memory/i.test(event)) ?? -1;
  /** A function's costs as a table, for the view's tooltip and the hover on its line. */
  const summary = (fn: ProfiledFunction): vscode.MarkdownString => {
    const safeName = fn.name.replace(/`/g, "'");
    const memIdx = memoryIndex();
    const memoryRows = memIdx >= 0 ? [
      `| ${vscode.l10n.t('Memory (with callees)')} | ${formatBytes(fn.inclusive[memIdx] ?? 0)} |`,
      `| ${vscode.l10n.t('Memory (itself)')} | ${formatBytes(fn.self[memIdx] ?? 0)} |`,
    ] : [];
    return new vscode.MarkdownString([
      `\`${safeName}\``, '',
      `| | |`, `| --- | ---: |`,
      `| ${vscode.l10n.t('With callees')} | ${cost(fn.inclusive)} (${share(fn.inclusive[0] ?? 0)}) |`,
      `| ${vscode.l10n.t('Itself')} | ${cost(fn.self)} (${share(fn.self[0] ?? 0)}) |`,
      ...memoryRows,
      `| ${vscode.l10n.t('Calls')} | ${fn.calls.toLocaleString('en-US')} |`,
      ...(fn.file ? ['', `\`${fn.file.replace(/`/g, "'")}${fn.line ? `:${fn.line}` : ''}\``] : ['', vscode.l10n.t('Built into PHP')]),
    ].join('\n'));
  };

  /** Puts each profiled function's cost at the end of its line in an editor, the costliest in the hot color. */
  const mark = (editor: vscode.TextEditor): void => {
    const { document } = editor;
    const byLine = new Map<number, ProfiledFunction>();
    if (profile && document.languageId === 'php' && byFile.size > 0) {
      const own = document.uri.fsPath.replace(/\\/g, '/').toLowerCase();
      const hasRel = vscode.workspace.getWorkspaceFolder(document.uri) !== undefined;
      const relative = hasRel ? vscode.workspace.asRelativePath(document.uri, false).replace(/\\/g, '/') : '';
      const relTail = `/${process.platform === 'win32' ? relative.toLowerCase() : relative}`;
      for (const [fileKey, fns] of byFile) {
        const cmpKey = process.platform === 'win32' ? fileKey.toLowerCase() : fileKey;
        if (fileKey.toLowerCase() !== own && !(hasRel && cmpKey.endsWith(relTail))) {
          continue;
        }
        for (const fn of fns) {
          const line = (fn.line ?? 0) - 1;
          if (line >= 0 && line < document.lineCount && (fn[order][0] ?? 0) > (byLine.get(line)?.[order][0] ?? -1)) {
            byLine.set(line, fn);
          }
        }
      }
    }
    const marks = [...byLine].sort(([a], [b]) => a - b).map(([line, fn]) => ({
      line, fn, hot: (fn[order][0] ?? 0) / total >= HOT_SHARE,
      text: vscode.l10n.t('{0} ({1}), {2}', cost(fn[order]), share(fn[order][0] ?? 0), times(fn.calls)),
    }));
    const options = (wanted: boolean): vscode.DecorationOptions[] => marks.filter((made) => made.hot === wanted).map((made) => ({
      range: new vscode.Range(made.line, 0, made.line, 0), hoverMessage: summary(made.fn), renderOptions: { after: { contentText: made.text } },
    }));
    editor.setDecorations(hot, options(true));
    editor.setDecorations(cool, options(false));
    if (marks.length === 0) {
      shown.delete(document.uri.toString());
    } else {
      shown.set(document.uri.toString(), marks.map((made) => `${made.line + 1}: ${made.text}${made.hot ? ' hot' : ''}`));
    }
  };
  const markAll = (): void => vscode.window.visibleTextEditors.forEach(mark);

  const provider: vscode.TreeDataProvider<Row> = {
    onDidChangeTreeData: changed.event,
    getChildren(row) {
      if (!profile) {
        return [];
      }
      if (!row) {
        return [...profile.functions].sort((a, b) => (b[order][0] ?? 0) - (a[order][0] ?? 0)).slice(0, SHOWN).map((fn) => ({ fn }));
      }
      if ('fn' in row && !('call' in row)) {
        return (['callers', 'callees'] as const).filter((group) => row.fn[group].length > 0).map((group) => ({ group, of: row.fn }));
      }
      if ('group' in row) {
        return [...row.of[row.group]].sort((a, b) => (b.cost[0] ?? 0) - (a.cost[0] ?? 0))
          .map((call) => ({ call, fn: byName.get(call.name), direction: row.group }));
      }
      // A call opens out into the same groups as the function at its other end.
      return row.fn ? (['callers', 'callees'] as const).filter((group) => row.fn![group].length > 0).map((group) => ({ group, of: row.fn! })) : [];
    },
    getTreeItem(row) {
      if ('group' in row) {
        const item = new vscode.TreeItem(row.group === 'callers' ? vscode.l10n.t('Called by') : vscode.l10n.t('Calls'), vscode.TreeItemCollapsibleState.Collapsed);
        item.iconPath = new vscode.ThemeIcon(row.group === 'callers' ? 'call-incoming' : 'call-outgoing');
        return item;
      }
      const fn = row.fn;
      const expandable = fn && (fn.callers.length > 0 || fn.callees.length > 0);
      const item = new vscode.TreeItem('call' in row ? row.call.name : row.fn.name, expandable ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
      if ('call' in row) {
        const callVal = row.call.cost[0] ?? 0;
        const isHot = callVal / total >= HOT_SHARE;
        item.description = `${cost(row.call.cost)} (${share(callVal)}), ${times(row.call.calls)}`;
        item.tooltip = row.direction === 'callers'
          ? vscode.l10n.t('{0} called this {1}, costing {2} with what it called.', row.call.name, times(row.call.calls), cost(row.call.cost))
          : vscode.l10n.t('This called {0} {1}, costing {2} with what it called.', row.call.name, times(row.call.calls), cost(row.call.cost));
        item.iconPath = new vscode.ThemeIcon('symbol-method', isHot ? new vscode.ThemeColor('charts.orange') : undefined);
      } else {
        const shown = order === 'inclusive' ? row.fn.inclusive : row.fn.self;
        const isHot = (shown[0] ?? 0) / total >= HOT_SHARE;
        item.description = `${cost(shown)} (${share(shown[0] ?? 0)}), ${times(row.fn.calls)}`;
        item.tooltip = summary(row.fn);
        item.iconPath = new vscode.ThemeIcon(
          row.fn.file ? 'symbol-function' : 'symbol-constant',
          isHot ? new vscode.ThemeColor('charts.orange') : undefined,
        );
      }
      if (fn?.file) {
        item.command = { command: 'openphp.profile.reveal', title: vscode.l10n.t('Open'), arguments: [fn] };
      }
      return item;
    },
  };

  const view = vscode.window.createTreeView('openphp.profile', { treeDataProvider: provider, showCollapseAll: true });
  const updateViewHeader = (): void => {
    if (!profile || !source) {
      return;
    }
    const base = profile.command ?? source.path.slice(source.path.lastIndexOf('/') + 1);
    const modeLabel = order === 'inclusive' ? vscode.l10n.t('with callees') : vscode.l10n.t('own time');
    view.description = `${base} · ${cost([total])} · ${modeLabel}`;
    view.message = profile.functions.length === 0
      ? vscode.l10n.t('The profile holds no function calls.')
      : profile.functions.length > SHOWN
        ? vscode.l10n.t('Showing top {0} of {1} functions.', SHOWN.toLocaleString('en-US'), profile.functions.length.toLocaleString('en-US'))
        : undefined;
  };
  /** Shows a profile in the view, and returns it. */
  const show = async (uri: vscode.Uri): Promise<Profile | undefined> => {
    try {
      profile = await vscode.window.withProgress({ location: { viewId: 'openphp.profile' } }, () => readProfile(uri));
    } catch (error) {
      void vscode.window.showErrorMessage(vscode.l10n.t('Could not read the profile {0}: {1}', vscode.workspace.asRelativePath(uri), (error as Error).message));
      return undefined;
    }
    source = uri;
    byName = new Map(profile.functions.map((fn) => [fn.name, fn]));
    byFile = new Map<string, ProfiledFunction[]>();
    for (const fn of profile.functions) {
      if (!fn.file) {
        continue;
      }
      const key = fn.file.replace(/\\/g, '/');
      const list = byFile.get(key);
      if (list) {
        list.push(fn);
      } else {
        byFile.set(key, [fn]);
      }
    }
    total = profile.functions.reduce((most, fn) => Math.max(most, fn.inclusive[0] ?? 0), 1);
    view.title = vscode.l10n.t('Profile');
    updateViewHeader();
    await vscode.commands.executeCommand('setContext', 'openphp.profileOpen', true);
    changed.fire();
    markAll();
    await vscode.commands.executeCommand('openphp.profile.focus');
    return profile;
  };
  const sortBy = (next: Order) => async (): Promise<void> => {
    order = next;
    await vscode.commands.executeCommand('setContext', 'openphp.profileOrder', order);
    updateViewHeader();
    changed.fire();
    markAll();
  };
  void vscode.commands.executeCommand('setContext', 'openphp.profileOrder', order);

  return {
    shown,
    onDidChange: changed.event,
    current: () => (profile && source ? { profile, source } : undefined),
    read: readProfile,
    disposables: [
    changed,
    view,
    cool,
    hot,
    vscode.window.onDidChangeVisibleTextEditors(markAll),
    vscode.workspace.onDidCloseTextDocument((document) => shown.delete(document.uri.toString())),
    vscode.commands.registerCommand('openphp.openProfile', async (uri?: vscode.Uri) => {
      const chosen = uri ?? (await vscode.window.showOpenDialog({
        title: vscode.l10n.t('Open Xdebug Profile'), openLabel: vscode.l10n.t('Open Profile'), canSelectMany: false,
        filters: { [vscode.l10n.t('Xdebug profiles')]: ['*', 'gz'] },
      }))?.[0];
      return chosen && show(chosen);
    }),
    vscode.commands.registerCommand('openphp.profile.reload', () => source && show(source)),
    vscode.commands.registerCommand('openphp.profile.sortBySelf', sortBy('self')),
    vscode.commands.registerCommand('openphp.profile.sortByInclusive', sortBy('inclusive')),
    vscode.commands.registerCommand('openphp.profile.close', async () => {
      profile = undefined;
      source = undefined;
      byName.clear();
      byFile.clear();
      shown.clear();
      view.description = undefined;
      view.message = undefined;
      await vscode.commands.executeCommand('setContext', 'openphp.profileOpen', false);
      changed.fire();
      markAll();
    }),
    vscode.commands.registerCommand('openphp.profile.reveal', async (fn: ProfiledFunction) => {
      const uri = fn.file && await localFile(fn.file);
      if (!uri) {
        void vscode.window.showInformationMessage(vscode.l10n.t('{0} is not in the workspace. If PHP ran in a container, open the folder it was mapped from.', fn.file ?? ''));
        return;
      }
      const line = Math.max((fn.line ?? 1) - 1, 0);
      await vscode.window.showTextDocument(uri, { selection: new vscode.Range(line, 0, line, 0), preview: true });
    }),
  ] };
}
