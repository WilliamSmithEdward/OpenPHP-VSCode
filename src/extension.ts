import * as vscode from 'vscode';
import { registerBlade } from './blade';
import { registerCodegen } from './codegen';
import { registerPaste } from './paste';
import { registerDebugger } from './debugger';
import { registerLaunchpad } from './launchpad';
import { createAgentCatalog, registerLmTools } from './lmTools';
import { registerMcpServer } from './mcp';
import { registerMove } from './move';
import { registerPhar } from './phar';
import { registerProfiler } from './profiler';
import { registerProviders, registerTodos } from './providers';
import { registerSettings } from './settings';
import { registerTesting, type Mode, type Outcome } from './testing';
import { registerTools } from './tools';
import { registerTwig } from './twig';
import { Workspace } from './workspace';

/** What the integration suite reads: when the first index is ready, and what it holds. */
export interface OpenPhpApi {
  ready(): Promise<void>;
  stats(): { files: number; symbols: number; workspaceFiles: number; workspaceSymbols: number };
  /** Runs the tests with these ids (`Ns\Class` or `Ns\Class::method`), or all of them, and says how each ended. */
  runTests(ids?: string[], mode?: Mode): Promise<Map<string, Outcome>>;
  /** The lines that ran in the last coverage run, by file URI. */
  covered(): ReadonlyMap<string, number[]>;
  /** How many test runs have ended, watch mode's included. */
  testRuns(): number;
  /** The TODO and FIXME words marked in a document shown in an editor. */
  todos(uri: vscode.Uri): vscode.Range[];
  /** What the open profile shows at the end of lines of a document shown in an editor, as `line: cost`. */
  profileCosts(uri: vscode.Uri): string[];
  /** The `use` lines a copy of `range` in `from` needs pasted at `at` in `to`. */
  pasteImports(from: vscode.TextDocument, range: vscode.Range, to: vscode.TextDocument, at: vscode.Position): vscode.WorkspaceEdit | undefined;
  /** Whether this VS Code has the paste API, so that paste adds imports. */
  pasteProvided: boolean;
  /** Whether the OpenPHP Settings page is currently open. */
  settingsOpen(): boolean;
  /** Starts the in-process loopback MCP server (if enabled) and returns its URL and Bearer token. */
  mcpEndpoint(): Promise<{ url: string; token: string } | undefined>;
}

export function activate(context: vscode.ExtensionContext): OpenPhpApi {
  const log = vscode.window.createOutputChannel('OpenPHP', { log: true });
  // Before the workspace: its scan reads the files inside archives through this.
  context.subscriptions.push(...registerPhar());
  const version = typeof context.extension.packageJSON?.version === 'string' ? context.extension.packageJSON.version : '0';
  const workspace = new Workspace(
    vscode.Uri.joinPath(context.extensionUri, 'stubs'),
    log,
    vscode.Uri.joinPath(context.extensionUri, 'out', 'stubs.json'),
    context.storageUri,
    version,
    vscode.Uri.joinPath(context.extensionUri, 'out', 'index-worker.js').fsPath,
  );
  const testing = registerTesting(workspace);
  const todos = registerTodos();
  const profiler = registerProfiler();
  const paste = registerPaste(workspace);
  const tools = registerTools(log, workspace.onDidDeletePath);
  const providers = registerProviders(workspace, tools);
  const settings = registerSettings(context);
  const agentCatalog = createAgentCatalog({ workspace, providers, tools, testing, profiler });
  const lmTools = registerLmTools(agentCatalog);
  const mcp = registerMcpServer(agentCatalog, version, log, {
    onWorkspaceChange: workspace.onDidChange,
    onProfileChange: profiler.onDidChange,
  });
  context.subscriptions.push(log, workspace, ...providers.disposables, ...tools.disposables, ...todos.disposables, ...registerLaunchpad(workspace, log), ...settings.disposables, ...registerDebugger(), ...profiler.disposables,
    ...registerBlade(workspace), ...registerTwig(workspace), ...registerCodegen(workspace), ...paste.disposables, ...testing.disposables, ...registerMove(workspace), ...lmTools, ...mcp.disposables);
  // Providers answer from the open document at once; the rest of the workspace arrives as the scan runs.
  void workspace.scan();
  return {
    ready: () => workspace.ready,
    stats: () => {
      const { files: workspaceFiles, symbols: workspaceSymbols } = workspace.stats();
      return { files: workspace.index.files.size, symbols: workspace.index.symbolCount, workspaceFiles, workspaceSymbols };
    },
    runTests: testing.run,
    covered: () => testing.covered,
    testRuns: () => testing.runs(),
    todos: (uri) => todos.shown.get(uri.toString()) ?? [],
    profileCosts: (uri) => profiler.shown.get(uri.toString()) ?? [],
    pasteImports: paste.imports,
    pasteProvided: paste.disposables.length > 0,
    settingsOpen: settings.isOpen,
    mcpEndpoint: mcp.endpoint,
  };
}
