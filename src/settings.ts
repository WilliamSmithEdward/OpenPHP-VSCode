/**
 * OpenPHP's full Settings page, launched from the sidebar and Command Palette.
 * Driven directly from package.json's contributes.configuration so every setting
 * stays in sync automatically, with native VS Code theme variables and zero
 * third-party runtime dependencies.
 */
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import { PROBLEM_CODES } from './core/checks';
import { coerceSettingValue, escapeHtml, extractSections, valuesEqual, type SettingSchema } from './core/settings';

type Scope = 'user' | 'workspace';

interface SettingState {
  value: unknown;
  definedInScope: boolean;
  inheritedFromUser: boolean;
  modified: boolean;
}

export interface SettingsHandle {
  disposables: vscode.Disposable[];
  isOpen(): boolean;
}

export function registerSettings(context: vscode.ExtensionContext): SettingsHandle {
  const sections = extractSections(context.extension.packageJSON?.contributes?.configuration);
  const byKey = new Map<string, SettingSchema>();
  for (const section of sections) {
    for (const item of section.settings) {
      byKey.set(item.key, item);
    }
  }
  const version = typeof context.extension.packageJSON?.version === 'string' ? context.extension.packageJSON.version : '';

  let panel: vscode.WebviewPanel | undefined;
  let scope: Scope = (vscode.workspace.workspaceFolders?.length ?? 0) > 0 ? 'workspace' : 'user';
  let pendingQuery = '';

  const hasWorkspace = (): boolean => (vscode.workspace.workspaceFolders?.length ?? 0) > 0;
  const targetFor = (s: Scope): vscode.ConfigurationTarget =>
    s === 'workspace' && hasWorkspace() ? vscode.ConfigurationTarget.Workspace : vscode.ConfigurationTarget.Global;

  const readValues = (s: Scope): Record<string, SettingState> => {
    const config = vscode.workspace.getConfiguration('openphp');
    const out: Record<string, SettingState> = {};
    for (const [key, schema] of byKey) {
      const inspected = config.inspect(schema.subKey);
      const userVal = inspected?.globalValue;
      const wsVal = inspected?.workspaceValue;
      const defVal = inspected?.defaultValue !== undefined ? inspected.defaultValue : schema.defaultValue;
      const definedInScope = s === 'workspace' ? wsVal !== undefined : userVal !== undefined;
      const inheritedFromUser = s === 'workspace' && wsVal === undefined && userVal !== undefined;
      const value = s === 'workspace'
        ? (wsVal !== undefined ? wsVal : userVal !== undefined ? userVal : defVal)
        : (userVal !== undefined ? userVal : defVal);
      out[key] = {
        value,
        definedInScope,
        inheritedFromUser,
        modified: !valuesEqual(value, defVal),
      };
    }
    return out;
  };

  const postState = (focusQuery?: string): void => {
    if (!panel) {
      return;
    }
    if (scope === 'workspace' && !hasWorkspace()) {
      scope = 'user';
    }
    void panel.webview.postMessage({
      type: 'state',
      scope,
      hasWorkspace: hasWorkspace(),
      version,
      sections,
      values: readValues(scope),
      problemCodes: PROBLEM_CODES,
      query: focusQuery,
      strings: uiStrings(),
    });
  };

  const open = (query?: string): void => {
    const q = typeof query === 'string' ? query : '';
    if (panel) {
      panel.reveal(vscode.ViewColumn.Active);
      if (q) {
        postState(q);
      }
      return;
    }
    pendingQuery = q;
    panel = vscode.window.createWebviewPanel(
      'openphp.settings',
      vscode.l10n.t('OpenPHP Settings'),
      vscode.ViewColumn.Active,
      { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [] },
    );
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'assets', 'openphp-activity.svg');
    panel.webview.html = renderHtml(panel.webview, version);

    panel.webview.onDidReceiveMessage(async (msg: Record<string, unknown>) => {
      if (!msg || typeof msg.type !== 'string') {
        return;
      }
      try {
      switch (msg.type) {
        case 'ready':
          postState(pendingQuery || undefined);
          pendingQuery = '';
          break;
        case 'setScope':
          if (msg.scope === 'user' || (msg.scope === 'workspace' && hasWorkspace())) {
            scope = msg.scope;
            postState();
          }
          break;
        case 'update': {
          const key = typeof msg.key === 'string' ? msg.key : '';
          const schema = byKey.get(key);
          if (!schema) {
            return;
          }
          const checked = coerceSettingValue(schema, msg.value);
          if (!checked.ok) {
            void panel?.webview.postMessage({ type: 'saved', key, ok: false, error: checked.error });
            return;
          }
          try {
            await vscode.workspace.getConfiguration('openphp').update(schema.subKey, checked.value, targetFor(scope));
            void panel?.webview.postMessage({ type: 'saved', key, ok: true });
            postState();
          } catch (err) {
            void panel?.webview.postMessage({ type: 'saved', key, ok: false, error: String(err) });
          }
          break;
        }
        case 'reset': {
          const key = typeof msg.key === 'string' ? msg.key : '';
          const schema = byKey.get(key);
          if (!schema) {
            return;
          }
          try {
            await vscode.workspace.getConfiguration('openphp').update(schema.subKey, undefined, targetFor(scope));
            void panel?.webview.postMessage({ type: 'saved', key, ok: true });
            postState();
          } catch (err) {
            void panel?.webview.postMessage({ type: 'saved', key, ok: false, error: err instanceof Error ? err.message : String(err) });
          }
          break;
        }
        case 'resetSection': {
          const id = typeof msg.sectionId === 'string' ? msg.sectionId : '';
          const section = sections.find((s) => s.id === id);
          if (!section) {
            return;
          }
          const resetBtn = vscode.l10n.t('Reset Section');
          const scopeLabel = scope === 'workspace' ? vscode.l10n.t('Workspace') : vscode.l10n.t('User');
          const chosen = await vscode.window.showWarningMessage(
            vscode.l10n.t('Reset all settings in "{0}" ({1} scope) to their defaults?', section.title, scopeLabel),
            { modal: true },
            resetBtn,
          );
          if (chosen !== resetBtn) {
            return;
          }
          try {
            const cfg = vscode.workspace.getConfiguration('openphp');
            const target = targetFor(scope);
            for (const item of section.settings) {
              await cfg.update(item.subKey, undefined, target);
            }
            void panel?.webview.postMessage({ type: 'saved', key: id, ok: true });
            postState();
          } catch (err) {
            void panel?.webview.postMessage({ type: 'saved', key: id, ok: false, error: err instanceof Error ? err.message : String(err) });
          }
          break;
        }
        case 'resetAll': {
          const resetBtn = vscode.l10n.t('Reset Settings');
          const scopeLabel = scope === 'workspace' ? vscode.l10n.t('Workspace') : vscode.l10n.t('User');
          const chosen = await vscode.window.showWarningMessage(
            vscode.l10n.t('Reset all OpenPHP settings in {0} scope to their defaults?', scopeLabel),
            { modal: true },
            resetBtn,
          );
          if (chosen !== resetBtn) {
            return;
          }
          try {
            const cfg = vscode.workspace.getConfiguration('openphp');
            const target = targetFor(scope);
            for (const schema of byKey.values()) {
              await cfg.update(schema.subKey, undefined, target);
            }
            void panel?.webview.postMessage({ type: 'saved', key: '*', ok: true });
            postState();
          } catch (err) {
            void panel?.webview.postMessage({ type: 'saved', key: '*', ok: false, error: err instanceof Error ? err.message : String(err) });
          }
          break;
        }
        case 'openJson':
          await vscode.commands.executeCommand(
            scope === 'workspace' && hasWorkspace()
              ? 'workbench.action.openWorkspaceSettingsFile'
              : 'workbench.action.openSettingsJson',
          );
          break;
        case 'openNative':
          await vscode.commands.executeCommand('workbench.action.openSettings', '@ext:WilliamSmithE.openphp');
          break;
        case 'copyKey':
          if (typeof msg.key === 'string') {
            await vscode.env.clipboard.writeText(msg.key);
          }
          break;
        case 'browseExecutable': {
          const schema = typeof msg.key === 'string' ? byKey.get(msg.key) : undefined;
          if (!schema || (schema.key !== 'openphp.php.executable' && schema.key !== 'openphp.composer.executable')) {
            return;
          }
          const picked = await vscode.window.showOpenDialog({
            canSelectMany: false,
            canSelectFiles: true,
            openLabel: vscode.l10n.t('Select Executable'),
          });
          if (picked?.[0]) {
            try {
              await vscode.workspace.getConfiguration('openphp').update(schema.subKey, picked[0].fsPath, targetFor(scope));
              void panel?.webview.postMessage({ type: 'saved', key: schema.key, ok: true });
              postState();
            } catch (err) {
              void panel?.webview.postMessage({ type: 'saved', key: schema.key, ok: false, error: err instanceof Error ? err.message : String(err) });
            }
          }
          break;
        }
        case 'testExecutable': {
          const schema = typeof msg.key === 'string' ? byKey.get(msg.key) : undefined;
          if (!schema || (schema.key !== 'openphp.php.executable' && schema.key !== 'openphp.composer.executable')) {
            return;
          }
          if (!vscode.workspace.isTrusted) {
            void panel?.webview.postMessage({ type: 'tested', key: schema.key, ok: false, output: vscode.l10n.t('Trust the workspace to test executables.') });
            return;
          }
          const exe = (typeof msg.value === 'string' ? msg.value : '').trim() || String(schema.defaultValue ?? '');
          execFile(exe, ['--version'], { timeout: 5000, windowsHide: true }, (error, stdout, stderr) => {
            const firstLine = (stdout || stderr || '').split(/\r?\n/).find((line) => line.trim().length > 0)?.trim();
            if (error) {
              const code = (error as NodeJS.ErrnoException).code;
              const out = code === 'ENOENT' ? vscode.l10n.t("'{0}' was not found", exe) : (firstLine || error.message);
              void panel?.webview.postMessage({ type: 'tested', key: schema.key, ok: false, output: out });
            } else {
              void panel?.webview.postMessage({ type: 'tested', key: schema.key, ok: true, output: firstLine || vscode.l10n.t('Executable ran successfully.') });
            }
          });
          break;
        }
      }
      } catch {
        // Ignore transient VS Code UI/clipboard/command rejections from webview messages.
      }
    });

    panel.onDidDispose(() => {
      panel = undefined;
    });
  };

  const configListener = vscode.workspace.onDidChangeConfiguration((event) => {
    if (panel && event.affectsConfiguration('openphp')) {
      postState();
    }
  });
  const folderListener = vscode.workspace.onDidChangeWorkspaceFolders(() => {
    if (panel) {
      postState();
    }
  });
  const command = vscode.commands.registerCommand('openphp.openSettings', (query?: unknown) => {
    open(typeof query === 'string' ? query : undefined);
  });

  return {
    disposables: [
      command,
      configListener,
      folderListener,
      { dispose: () => panel?.dispose() },
    ],
    isOpen: () => panel !== undefined,
  };
}

function uiStrings(): Record<string, string> {
  return {
    title: vscode.l10n.t('OpenPHP Settings'),
    user: vscode.l10n.t('User'),
    workspace: vscode.l10n.t('Workspace'),
    noWorkspaceTip: vscode.l10n.t('Open a folder to configure Workspace settings'),
    openJson: vscode.l10n.t('Open JSON'),
    openNative: vscode.l10n.t('VS Code Settings'),
    resetAll: vscode.l10n.t('Reset All'),
    resetSection: vscode.l10n.t('Reset section'),
    reset: vscode.l10n.t('Reset to default'),
    searchPlaceholder: vscode.l10n.t('Search settings by name, key, or description...'),
    modifiedOnly: vscode.l10n.t('Modified'),
    allSettings: vscode.l10n.t('All Settings'),
    inheritedFromUser: vscode.l10n.t('Inherited from User'),
    modifiedInScope: vscode.l10n.t('Modified'),
    saved: vscode.l10n.t('Saved'),
    copied: vscode.l10n.t('Copied'),
    addItem: vscode.l10n.t('Add'),
    addItemPlaceholder: vscode.l10n.t('Add item and press Enter...'),
    addRulePlaceholder: vscode.l10n.t('Diagnostic code (e.g. unused-import)'),
    noMatchesTitle: vscode.l10n.t('No matching settings'),
    noMatchesBody: vscode.l10n.t('Try a different search term or clear your active filters.'),
    clearFilters: vscode.l10n.t('Clear filters'),
    emptyList: vscode.l10n.t('No items configured'),
    emptyRules: vscode.l10n.t('No severity overrides configured'),
    defaultPrefix: vscode.l10n.t('Default:'),
    browse: vscode.l10n.t('Browse...'),
    test: vscode.l10n.t('Test'),
    testing: vscode.l10n.t('Testing...'),
    wrappingDisabled: vscode.l10n.t('wrapping disabled'),
    columns: vscode.l10n.t('columns'),
    alreadyInList: vscode.l10n.t('Already in list'),
  };
}

function renderHtml(webview: vscode.Webview, version: string): string {
  const nonce = randomBytes(16).toString('hex');
  const csp = `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src ${webview.cspSource} data:;`;
  const title = escapeHtml(vscode.l10n.t('OpenPHP Settings'));
  const badge = version ? `<span class="version-pill">v${escapeHtml(version)}</span>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<style nonce="${nonce}">
  :root {
    --radius-sm: 5px;
    --radius-md: 8px;
    --radius-lg: 10px;
    --surface: var(--vscode-editor-background);
    --surface-subtle: color-mix(in srgb, var(--vscode-sideBar-background) 60%, var(--vscode-editor-background));
    --surface-card: color-mix(in srgb, var(--vscode-sideBar-background) 42%, var(--vscode-editor-background));
    --surface-hover: color-mix(in srgb, var(--vscode-list-hoverBackground) 55%, transparent);
    --border: var(--vscode-panel-border, color-mix(in srgb, var(--vscode-foreground) 12%, transparent));
    --border-strong: color-mix(in srgb, var(--vscode-foreground) 22%, transparent);
    --fg: var(--vscode-foreground);
    --fg-muted: var(--vscode-descriptionForeground);
    --accent: var(--vscode-focusBorder, var(--vscode-button-background));
    --btn-bg: var(--vscode-button-background);
    --btn-fg: var(--vscode-button-foreground);
    --btn-hover: var(--vscode-button-hoverBackground);
    --input-bg: var(--vscode-input-background);
    --input-fg: var(--vscode-input-foreground);
    --input-border: var(--vscode-input-border, var(--border));
    --modified: var(--vscode-settings-modifiedItemIndicator, var(--accent));
    --danger: var(--vscode-errorForeground, #f14c4c);
    --code-bg: var(--vscode-textCodeBlock-background, color-mix(in srgb, var(--fg) 8%, transparent));
  }

  body.vscode-high-contrast,
  body.vscode-high-contrast-light {
    --border: var(--vscode-contrastBorder, var(--fg));
    --border-strong: var(--vscode-contrastBorder, var(--fg));
    --input-border: var(--vscode-contrastBorder, var(--fg));
  }
  body.vscode-high-contrast .card,
  body.vscode-high-contrast-light .card,
  body.vscode-high-contrast .switch-track,
  body.vscode-high-contrast-light .switch-track,
  body.vscode-high-contrast .segmented,
  body.vscode-high-contrast-light .segmented,
  body.vscode-high-contrast .btn,
  body.vscode-high-contrast-light .btn,
  body.vscode-high-contrast .chip,
  body.vscode-high-contrast-light .chip {
    border-color: var(--vscode-contrastBorder, var(--fg));
  }
  body.vscode-high-contrast .segmented button.active,
  body.vscode-high-contrast-light .segmented button.active {
    outline: 1px solid var(--vscode-contrastActiveBorder, var(--vscode-contrastBorder, var(--fg)));
  }

  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    background: var(--surface);
    color: var(--fg);
    font-family: var(--vscode-font-family, system-ui, -apple-system, sans-serif);
    font-size: var(--vscode-font-size, 13px);
    line-height: 1.5;
  }

  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
    overflow: hidden;
  }

  /* Sticky Header */
  .topbar {
    flex: 0 0 auto;
    border-bottom: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 92%, var(--vscode-sideBar-background));
    padding: 16px 24px 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .topbar-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .brand-mark {
    width: 24px;
    height: 24px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: var(--accent);
    flex-shrink: 0;
  }

  .brand h1 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .version-pill {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 7px;
    border-radius: 999px;
    background: var(--code-bg);
    color: var(--fg-muted);
    border: 1px solid var(--border);
  }

  .status-pill {
    font-size: 11px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 999px;
    color: var(--vscode-testing-iconPassed, #3fb950);
    background: color-mix(in srgb, var(--vscode-testing-iconPassed, #3fb950) 14%, transparent);
    opacity: 0;
    transform: translateY(-2px);
    transition: opacity 160ms ease, transform 160ms ease;
    pointer-events: none;
  }
  .status-pill.show { opacity: 1; transform: translateY(0); }
  .status-pill.error {
    color: var(--danger);
    background: color-mix(in srgb, var(--danger) 14%, transparent);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .segmented {
    display: inline-flex;
    padding: 2px;
    border-radius: var(--radius-sm);
    background: var(--code-bg);
    border: 1px solid var(--border);
    gap: 2px;
  }
  .segmented button {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--fg-muted);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    padding: 4px 10px;
    border-radius: 4px;
    cursor: pointer;
    transition: background 120ms ease, color 120ms ease;
  }
  .segmented button:hover:not(:disabled) { color: var(--fg); }
  .segmented button.active {
    background: var(--btn-bg);
    color: var(--btn-fg);
  }
  .segmented button:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn {
    appearance: none;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--fg);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    padding: 5px 10px;
    border-radius: var(--radius-sm);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .btn:hover { background: var(--surface-hover); border-color: var(--border-strong); }
  .btn:focus-visible, input:focus-visible, select:focus-visible, button:focus-visible {
    outline: 1.5px solid var(--accent);
    outline-offset: 1px;
  }
  .btn-primary {
    background: var(--btn-bg);
    color: var(--btn-fg);
    border-color: transparent;
  }
  .btn-primary:hover { background: var(--btn-hover); border-color: transparent; }
  .btn-ghost { border-color: transparent; color: var(--fg-muted); }
  .btn-ghost:hover { color: var(--fg); background: var(--surface-hover); border-color: transparent; }
  .btn-danger { color: var(--danger); }
  .btn-danger:hover { background: color-mix(in srgb, var(--danger) 12%, transparent); border-color: color-mix(in srgb, var(--danger) 40%, transparent); }

  /* Search Bar */
  .search-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .search-wrap {
    position: relative;
    flex: 1 1 280px;
    display: flex;
    align-items: center;
  }
  .search-icon {
    position: absolute;
    left: 10px;
    color: var(--fg-muted);
    pointer-events: none;
    display: flex;
  }
  .search-input {
    width: 100%;
    padding: 7px 32px 7px 32px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--input-border);
    background: var(--input-bg);
    color: var(--input-fg);
    font: inherit;
    font-size: 13px;
    transition: border-color 120ms ease;
  }
  .search-input:focus { border-color: var(--accent); outline: none; }
  .search-kbd {
    position: absolute;
    right: 8px;
    font-family: var(--vscode-editor-font-family, ui-monospace, monospace);
    font-size: 11px;
    line-height: 1;
    padding: 3px 6px;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--code-bg);
    color: var(--fg-muted);
    pointer-events: none;
  }
  .search-wrap:focus-within .search-kbd,
  .search-kbd.hidden { display: none; }
  .search-clear {
    position: absolute;
    right: 6px;
    border: none;
    background: transparent;
    color: var(--fg-muted);
    cursor: pointer;
    width: 22px;
    height: 22px;
    border-radius: 4px;
    display: none;
    align-items: center;
    justify-content: center;
    font-size: 14px;
  }
  .search-clear.visible { display: flex; }
  .search-clear:hover { color: var(--fg); background: var(--surface-hover); }

  .filter-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 11px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: transparent;
    color: var(--fg-muted);
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: all 120ms ease;
  }
  .filter-pill:hover { color: var(--fg); background: var(--surface-hover); }
  .filter-pill.active {
    color: var(--btn-fg);
    background: var(--btn-bg);
    border-color: transparent;
  }
  .pill-count {
    font-size: 11px;
    padding: 0 5px;
    border-radius: 999px;
    background: color-mix(in srgb, currentColor 16%, transparent);
  }
  .result-meta {
    font-size: 12px;
    color: var(--fg-muted);
    white-space: nowrap;
  }

  /* Two-column Workspace */
  .body {
    flex: 1 1 auto;
    min-height: 0;
    display: grid;
    grid-template-columns: 224px minmax(0, 1fr);
  }

  .nav {
    border-right: 1px solid var(--border);
    background: var(--surface-subtle);
    padding: 14px 10px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .nav-item {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--fg-muted);
    font: inherit;
    font-size: 13px;
    text-align: left;
    padding: 7px 10px;
    border-radius: var(--radius-sm);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    transition: background 110ms ease, color 110ms ease;
  }
  .nav-item:hover { background: var(--surface-hover); color: var(--fg); }
  .nav-item.active {
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    color: var(--fg);
    font-weight: 600;
  }
  .nav-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .nav-left span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nav-icon {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
    opacity: 0.85;
  }
  .nav-right {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .mod-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--modified);
  }
  .nav-count {
    font-size: 11px;
    color: var(--fg-muted);
    min-width: 16px;
    text-align: right;
  }

  .content {
    overflow-y: auto;
    padding: 20px 28px 48px;
  }
  .content-inner {
    max-width: 880px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 28px;
  }

  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 12px;
  }
  .section-title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .section-head h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .section-count {
    font-size: 11px;
    color: var(--fg-muted);
    background: var(--code-bg);
    padding: 1px 7px;
    border-radius: 999px;
  }

  .cards {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .card {
    position: relative;
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--surface-card);
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    transition: border-color 120ms ease, background 120ms ease;
  }
  .card:hover { border-color: var(--border-strong); }
  .card.modified {
    border-left: 3px solid var(--modified);
    padding-left: 14px;
  }
  .card.pulse {
    border-color: var(--accent);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 28%, transparent);
  }
  mark.hl {
    background: color-mix(in srgb, var(--accent) 28%, transparent);
    color: inherit;
    border-radius: 2px;
    padding: 0 1px;
  }
  .setting-link {
    appearance: none;
    border: none;
    background: var(--code-bg);
    color: var(--vscode-textLink-foreground, var(--accent));
    font-family: var(--vscode-editor-font-family, ui-monospace, monospace);
    font-size: 11.5px;
    padding: 1px 5px;
    border-radius: 3px;
    cursor: pointer;
    text-decoration: none;
    transition: background 110ms ease;
  }
  .setting-link:hover {
    text-decoration: underline;
    background: color-mix(in srgb, var(--accent) 16%, var(--code-bg));
  }
  .sev-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .sev-error { background: var(--vscode-editorError-foreground, #f14c4c); }
  .sev-warning { background: var(--vscode-editorWarning-foreground, #cca700); }
  .sev-information { background: var(--vscode-editorInfo-foreground, #3794ff); }
  .sev-hint { background: var(--fg-muted); }
  .sev-off { background: transparent; border: 1.5px solid var(--fg-muted); }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { transition: none !important; scroll-behavior: auto !important; }
  }

  .card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }
  .card-info {
    flex: 1 1 auto;
    min-width: 0;
  }
  .card-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 4px;
  }
  .card-title {
    font-weight: 600;
    font-size: 13.5px;
    color: var(--fg);
  }
  .key-chip {
    font-family: var(--vscode-editor-font-family, ui-monospace, monospace);
    font-size: 11px;
    color: var(--fg-muted);
    background: var(--code-bg);
    border: 1px solid transparent;
    border-radius: 4px;
    padding: 1px 6px;
    cursor: pointer;
    transition: border-color 110ms ease, color 110ms ease;
  }
  .key-chip:hover { color: var(--fg); border-color: var(--border-strong); }

  .badge {
    font-size: 10.5px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--modified) 16%, transparent);
    color: var(--modified);
  }
  .badge-inherited {
    background: var(--code-bg);
    color: var(--fg-muted);
  }

  .card-desc {
    margin: 0;
    color: var(--fg-muted);
    font-size: 12.5px;
    line-height: 1.5;
  }
  .card-desc code {
    font-family: var(--vscode-editor-font-family, ui-monospace, monospace);
    font-size: 11.5px;
    background: var(--code-bg);
    padding: 1px 4px;
    border-radius: 3px;
    color: var(--fg);
  }

  .card-right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .reset-btn {
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: var(--fg-muted);
    width: 26px;
    height: 26px;
    border-radius: var(--radius-sm);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: background 110ms ease, color 110ms ease;
  }
  .reset-btn:hover { background: var(--surface-hover); color: var(--fg); border-color: var(--border); }

  /* Toggle Switch */
  .switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    cursor: pointer;
  }
  .switch input {
    position: absolute;
    opacity: 0;
    width: 0;
    height: 0;
  }
  .switch-track {
    width: 38px;
    height: 22px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--fg) 22%, transparent);
    transition: background 140ms ease;
    position: relative;
  }
  .switch-track::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--vscode-editor-background);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
    transition: transform 140ms ease;
  }
  .switch input:checked + .switch-track { background: var(--btn-bg); }
  .switch input:checked + .switch-track::after { transform: translateX(16px); }
  .switch input:focus-visible + .switch-track { outline: 2px solid var(--accent); outline-offset: 2px; }

  /* Inputs & Selects */
  .control-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .text-input, .select-input, .num-input {
    border-radius: var(--radius-sm);
    border: 1px solid var(--input-border);
    background: var(--input-bg);
    color: var(--input-fg);
    font: inherit;
    font-size: 12.5px;
    padding: 6px 9px;
  }
  .text-input { width: 100%; max-width: 460px; }
  .num-input { width: 120px; }
  .select-input { min-width: 170px; cursor: pointer; }
  .text-input:focus, .select-input:focus, .num-input:focus { border-color: var(--accent); outline: none; }

  .enum-desc {
    font-size: 11.5px;
    color: var(--fg-muted);
    margin-top: 2px;
  }
  .field-error {
    font-size: 11.5px;
    color: var(--danger);
  }
  .default-hint {
    font-size: 11.5px;
    color: var(--fg-muted);
  }

  /* Chip List (Array) */
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 8px;
    border-radius: var(--radius-sm);
    background: var(--code-bg);
    border: 1px solid var(--border);
    font-family: var(--vscode-editor-font-family, ui-monospace, monospace);
    font-size: 11.5px;
  }
  .chip button {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--fg-muted);
    cursor: pointer;
    padding: 0 2px;
    font-size: 13px;
    line-height: 1;
    border-radius: 3px;
  }
  .chip button:hover { color: var(--danger); }
  .add-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    flex-wrap: wrap;
  }
  .add-row .text-input { max-width: 320px; }

  /* Key-Value Map (Object) */
  .kv-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .kv-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .kv-key {
    font-family: var(--vscode-editor-font-family, ui-monospace, monospace);
    font-size: 12px;
    padding: 4px 8px;
    border-radius: var(--radius-sm);
    background: var(--code-bg);
    border: 1px solid var(--border);
    min-width: 180px;
  }

  /* Empty State */
  .empty-state {
    text-align: center;
    padding: 48px 20px;
    color: var(--fg-muted);
    border: 1px dashed var(--border);
    border-radius: var(--radius-lg);
  }
  .empty-state h3 { margin: 0 0 6px; font-size: 14px; color: var(--fg); }
  .empty-state p { margin: 0 0 14px; font-size: 12.5px; }

  @media (max-width: 740px) {
    .topbar { padding: 12px 14px; }
    .body { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
    .nav {
      border-right: none;
      border-bottom: 1px solid var(--border);
      flex-direction: row;
      overflow-x: auto;
      overflow-y: hidden;
      padding: 8px 12px;
    }
    .nav-item { flex-shrink: 0; }
    .content { padding: 16px 14px 36px; }
  }
</style>
</head>
<body>
<div class="app">
  <header class="topbar">
    <div class="topbar-row">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="8 6 2 12 8 18"></polyline>
            <polyline points="16 6 22 12 16 18"></polyline>
            <line x1="14" y1="4" x2="10" y2="20"></line>
          </svg>
        </span>
        <h1 id="pageTitle">${title}</h1>
        ${badge}
        <span id="statusPill" class="status-pill" role="status" aria-live="polite"></span>
      </div>
      <div class="header-actions">
        <div class="segmented" role="tablist" aria-label="Settings Scope">
          <button id="scopeUser" role="tab" type="button">User</button>
          <button id="scopeWorkspace" role="tab" type="button">Workspace</button>
        </div>
        <button id="openJsonBtn" class="btn" type="button">Open JSON</button>
        <button id="openNativeBtn" class="btn btn-ghost" type="button">VS Code Settings</button>
        <button id="resetAllBtn" class="btn btn-danger" type="button" hidden>Reset All</button>
      </div>
    </div>
    <div class="search-row">
      <div class="search-wrap">
        <span class="search-icon" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
        </span>
        <input id="searchInput" class="search-input" type="search" autocomplete="off" spellcheck="false" />
        <kbd id="searchKbd" class="search-kbd" aria-hidden="true">/</kbd>
        <button id="searchClear" class="search-clear" type="button" aria-label="Clear search">&times;</button>
      </div>
      <button id="modifiedFilter" class="filter-pill" type="button">
        <span id="modifiedFilterLabel">Modified</span>
        <span id="modifiedFilterCount" class="pill-count">0</span>
      </button>
      <span id="resultMeta" class="result-meta"></span>
    </div>
  </header>
  <div class="body">
    <nav id="nav" class="nav" aria-label="Settings categories"></nav>
    <main id="content" class="content">
      <div id="contentInner" class="content-inner"></div>
    </main>
  </div>
</div>

<script nonce="${nonce}">
(function () {
  const vscode = acquireVsCodeApi();

  let state = {
    scope: 'user',
    hasWorkspace: false,
    sections: [],
    values: {},
    problemCodes: [],
    strings: {},
    activeSection: 'all',
    query: '',
    modifiedOnly: false,
    errors: {},
    pulseKey: '',
  };

  const els = {
    pageTitle: document.getElementById('pageTitle'),
    statusPill: document.getElementById('statusPill'),
    scopeUser: document.getElementById('scopeUser'),
    scopeWorkspace: document.getElementById('scopeWorkspace'),
    openJsonBtn: document.getElementById('openJsonBtn'),
    openNativeBtn: document.getElementById('openNativeBtn'),
    resetAllBtn: document.getElementById('resetAllBtn'),
    searchInput: document.getElementById('searchInput'),
    searchKbd: document.getElementById('searchKbd'),
    searchClear: document.getElementById('searchClear'),
    modifiedFilter: document.getElementById('modifiedFilter'),
    modifiedFilterLabel: document.getElementById('modifiedFilterLabel'),
    modifiedFilterCount: document.getElementById('modifiedFilterCount'),
    resultMeta: document.getElementById('resultMeta'),
    nav: document.getElementById('nav'),
    content: document.getElementById('content'),
    contentInner: document.getElementById('contentInner'),
  };

  let statusTimer;
  function flashStatus(text, isError) {
    clearTimeout(statusTimer);
    els.statusPill.textContent = text;
    els.statusPill.className = 'status-pill show' + (isError ? ' error' : '');
    statusTimer = setTimeout(() => {
      els.statusPill.classList.remove('show');
    }, isError ? 3200 : 1400);
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDescription(text) {
    let html = esc(text);
    // VS Code setting links #openphp.foo.bar# (with or without backticks) -> clickable in-page jump button
    html = html.replace(/\`?#(openphp\\.[a-zA-Z0-9_.]+)#\`?/g, (_, key) =>
      '<button type="button" class="setting-link" data-jump="' + key + '">' + key.replace(/^openphp\\./, '') + '</button>'
    );
    html = html.replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
    html = html.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
    const terms = state.query.trim().split(/\\s+/).filter(Boolean);
    if (terms.length > 0) {
      const pattern = terms.map((t) => t.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&')).join('|');
      const re = new RegExp(pattern, 'gi');
      html = html.replace(/(<[^>]+>)|([^<]+)/g, (match, tag, plain) => {
        if (tag) return tag;
        return plain.replace(re, (m) => '<mark class="hl">' + m + '</mark>');
      });
    }
    return html;
  }

  function highlightText(text) {
    const raw = String(text ?? '');
    const terms = state.query.trim().split(/\\s+/).filter(Boolean);
    if (terms.length === 0) return esc(raw);
    const pattern = terms.map((t) => t.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&')).join('|');
    const re = new RegExp(pattern, 'gi');
    let out = '';
    let last = 0;
    for (let m = re.exec(raw); m; m = re.exec(raw)) {
      if (m[0].length === 0) break;
      out += esc(raw.slice(last, m.index)) + '<mark class="hl">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return out + esc(raw.slice(last));
  }

  function formatIntHint(schema, value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    if (schema.key === 'openphp.index.maxFileSize') {
      if (n >= 1000000) return (n / 1000000).toFixed(1) + ' MB';
      if (n >= 1000) return (n / 1000).toFixed(0) + ' KB';
      return n + ' B';
    }
    if (schema.key === 'openphp.format.wrapAt') {
      return n === 0 ? (state.strings.wrappingDisabled || 'wrapping disabled') : n + ' ' + (state.strings.columns || 'columns');
    }
    return '';
  }

  function jumpToSetting(key) {
    state.query = '';
    state.modifiedOnly = false;
    state.activeSection = 'all';
    state.pulseKey = key;
    els.searchInput.value = '';
    render();
    const target = els.contentInner.querySelector('[data-setting-card="' + CSS.escape(key) + '"]');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstControl = target.querySelector('input, select, button');
      if (firstControl && typeof firstControl.focus === 'function') {
        firstControl.focus();
      }
      setTimeout(() => {
        if (state.pulseKey === key) {
          state.pulseKey = '';
          target.classList.remove('pulse');
        }
      }, 1500);
    }
  }

  function sectionIconSvg(id) {
    const icons = {
      all: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
      php: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
      index: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
      problems: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
      formatting: '<line x1="21" y1="6" x2="3" y2="6"/><line x1="15" y1="12" x2="3" y2="12"/><line x1="17" y1="18" x2="3" y2="18"/>',
      'code-lens-and-inlay-hints': '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
      testing: '<path d="M9 3h6"/><path d="M10 3v5.4L4.7 17.7A2 2 0 0 0 6.4 21h11.2a2 2 0 0 0 1.7-3.3L14 8.4V3"/>',
      'web-server': '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
      'mcp-server': '<rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/><line x1="6" y1="7" x2="6.01" y2="7"/><line x1="6" y1="17" x2="6.01" y2="17"/>',
    };
    const path = icons[id] || '<circle cx="12" cy="12" r="9"/>';
    return '<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function resetIconSvg() {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>';
  }

  function matchesFilter(item, section) {
    const val = state.values[item.key];
    if (state.modifiedOnly && !(val && (val.definedInScope || val.modified))) {
      return false;
    }
    const q = state.query.trim().toLowerCase();
    if (!q) return true;
    const hay = (item.title + ' ' + item.key + ' ' + item.description + ' ' + section.title).toLowerCase();
    return q.split(/\\s+/).every((part) => hay.includes(part));
  }

  const debounceTimers = new Map();
  const testResults = Object.create(null);
  function sendUpdate(key, value, immediate) {
    delete state.errors[key];
    if (immediate) {
      clearTimeout(debounceTimers.get(key));
      vscode.postMessage({ type: 'update', key, value });
      return;
    }
    clearTimeout(debounceTimers.get(key));
    debounceTimers.set(key, setTimeout(() => {
      vscode.postMessage({ type: 'update', key, value });
    }, 280));
  }

  const ruleSeverities = {};
  function renderControl(schema, st, cardRight, cardBody) {
    const value = st ? st.value : schema.defaultValue;
    const err = state.errors[schema.key];

    if (schema.kind === 'boolean') {
      const label = document.createElement('label');
      label.className = 'switch';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.dataset.focusId = 'bool:' + schema.key;
      input.setAttribute('role', 'switch');
      input.checked = Boolean(value);
      input.setAttribute('aria-label', schema.title);
      input.addEventListener('change', () => sendUpdate(schema.key, input.checked, true));
      const track = document.createElement('span');
      track.className = 'switch-track';
      label.append(input, track);
      cardRight.prepend(label);
      return;
    }

    if (schema.kind === 'enum' && Array.isArray(schema.enumValues)) {
      const labelOf = (opt, i) => (Array.isArray(schema.enumItemLabels) && schema.enumItemLabels[i]) ? schema.enumItemLabels[i] : opt;
      const shortEnough = schema.enumValues.length <= 4 && schema.enumValues.every((v, i) => labelOf(v, i).length <= 16);
      const wrap = document.createElement('div');
      wrap.className = 'control-row';
      if (shortEnough) {
        const seg = document.createElement('div');
        seg.className = 'segmented';
        schema.enumValues.forEach((opt, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.focusId = 'enum:' + schema.key + ':' + opt;
          btn.textContent = labelOf(opt, i);
          if (String(value) === opt) btn.className = 'active';
          btn.addEventListener('click', () => sendUpdate(schema.key, opt, true));
          seg.appendChild(btn);
        });
        wrap.appendChild(seg);
      } else {
        const sel = document.createElement('select');
        sel.className = 'select-input';
        sel.dataset.focusId = 'sel:' + schema.key;
        sel.setAttribute('aria-label', schema.title);
        schema.enumValues.forEach((opt, i) => {
          const o = document.createElement('option');
          o.value = opt;
          o.textContent = labelOf(opt, i);
          if (String(value) === opt) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener('change', () => sendUpdate(schema.key, sel.value, true));
        wrap.appendChild(sel);
      }
      cardBody.appendChild(wrap);
      const idx = schema.enumValues.indexOf(String(value));
      if (idx >= 0 && schema.enumDescriptions && schema.enumDescriptions[idx]) {
        const d = document.createElement('div');
        d.className = 'enum-desc';
        d.innerHTML = formatDescription(schema.enumDescriptions[idx]);
        cardBody.appendChild(d);
      }
      return;
    }

    if (schema.kind === 'integer') {
      const wrap = document.createElement('div');
      wrap.className = 'control-row';
      const input = document.createElement('input');
      input.type = 'number';
      input.className = 'num-input';
      input.dataset.focusId = 'num:' + schema.key;
      input.step = '1';
      if (schema.minimum !== undefined) input.min = String(schema.minimum);
      if (schema.maximum !== undefined) input.max = String(schema.maximum);
      input.value = value !== undefined && value !== null ? String(value) : '';
      input.setAttribute('aria-label', schema.title);
      input.addEventListener('input', () => sendUpdate(schema.key, input.value, false));
      input.addEventListener('change', () => sendUpdate(schema.key, input.value, true));
      wrap.appendChild(input);
      if (schema.defaultValue !== undefined) {
        const hint = document.createElement('span');
        hint.className = 'default-hint';
        const extra = formatIntHint(schema, value);
        hint.textContent = (extra ? extra + ' · ' : '') + (state.strings.defaultPrefix || 'Default:') + ' ' + String(schema.defaultValue);
        wrap.appendChild(hint);
      }
      cardBody.appendChild(wrap);
      if (err) {
        const e = document.createElement('div');
        e.className = 'field-error';
        e.textContent = err;
        cardBody.appendChild(e);
      }
      return;
    }

    if (schema.kind === 'string') {
      const wrap = document.createElement('div');
      wrap.className = 'control-row';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'text-input';
      input.dataset.focusId = 'str:' + schema.key;
      const initialText = typeof value === 'string' ? value : '';
      input.value = initialText;
      input.placeholder = typeof schema.defaultValue === 'string' && schema.defaultValue
        ? schema.defaultValue
        : '';
      input.setAttribute('aria-label', schema.title);
      input.addEventListener('input', () => sendUpdate(schema.key, input.value, false));
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') sendUpdate(schema.key, input.value, true);
      });
      input.addEventListener('blur', () => {
        if (input.value !== initialText) sendUpdate(schema.key, input.value, true);
      });
      wrap.appendChild(input);
      if (schema.key === 'openphp.php.executable' || schema.key === 'openphp.composer.executable') {
        const browse = document.createElement('button');
        browse.type = 'button';
        browse.className = 'btn';
        browse.textContent = state.strings.browse || 'Browse...';
        browse.addEventListener('click', () => vscode.postMessage({ type: 'browseExecutable', key: schema.key }));
        const test = document.createElement('button');
        test.type = 'button';
        test.className = 'btn';
        test.textContent = state.strings.test || 'Test';
        test.addEventListener('click', () => {
          testResults[schema.key] = { pending: true };
          render();
          vscode.postMessage({ type: 'testExecutable', key: schema.key, value: input.value });
        });
        wrap.appendChild(browse);
        wrap.appendChild(test);
      }
      cardBody.appendChild(wrap);
      if (err) {
        const e = document.createElement('div');
        e.className = 'field-error';
        e.textContent = err;
        cardBody.appendChild(e);
      }
      const tested = testResults[schema.key];
      if (tested) {
        const note = document.createElement('div');
        note.className = 'default-hint';
        note.style.marginTop = '6px';
        if (tested.pending) {
          note.textContent = state.strings.testing || 'Testing...';
        } else {
          note.style.color = tested.ok ? 'var(--vscode-testing-iconPassed, var(--vscode-charts-green))' : 'var(--vscode-errorForeground)';
          note.textContent = (tested.ok ? '✓ ' : '✗ ') + (tested.output || '');
        }
        cardBody.appendChild(note);
      }
      return;
    }

    if (schema.kind === 'array') {
      const items = Array.isArray(value) ? value.slice() : [];
      const chips = document.createElement('div');
      chips.className = 'chips';
      if (items.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'default-hint';
        empty.textContent = state.strings.emptyList || 'No items configured';
        chips.appendChild(empty);
      } else {
        items.forEach((item, idx) => {
          const chip = document.createElement('span');
          chip.className = 'chip';
          const text = document.createElement('span');
          text.textContent = String(item);
          const rm = document.createElement('button');
          rm.type = 'button';
          rm.textContent = '×';
          rm.setAttribute('aria-label', 'Remove ' + item);
          rm.addEventListener('click', () => {
            const next = items.filter((_, i) => i !== idx);
            sendUpdate(schema.key, next, true);
          });
          chip.append(text, rm);
          chips.appendChild(chip);
        });
      }
      const addRow = document.createElement('div');
      addRow.className = 'add-row';
      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'text-input';
      input.dataset.focusId = 'arr-add:' + schema.key;
      input.setAttribute('aria-label', schema.title);
      input.placeholder = state.strings.addItemPlaceholder || 'Add item and press Enter...';
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'btn';
      addBtn.textContent = state.strings.addItem || 'Add';
      const commit = () => {
        const v = input.value.trim();
        if (!v) return;
        if (!items.includes(v)) {
          sendUpdate(schema.key, [...items, v], true);
        } else {
          flashStatus(state.strings.alreadyInList || 'Already in list', false);
        }
        input.value = '';
      };
      addBtn.addEventListener('click', commit);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
        }
      });
      addRow.append(input, addBtn);
      cardBody.append(chips, addRow);
      if (err) {
        const e = document.createElement('div');
        e.className = 'field-error';
        e.textContent = err;
        cardBody.appendChild(e);
      }
      return;
    }

    if (schema.kind === 'object') {
      const map = value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : {};
      const entries = Object.entries(map);
      const list = document.createElement('div');
      list.className = 'kv-list';
      const options = schema.valueEnum || ['error', 'warning', 'information', 'hint', 'off'];
      if (entries.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'default-hint';
        empty.textContent = state.strings.emptyRules || 'No severity overrides configured';
        list.appendChild(empty);
      } else {
        for (const [k, v] of entries) {
          const row = document.createElement('div');
          row.className = 'kv-row';
          const dot = document.createElement('span');
          dot.className = 'sev-dot sev-' + String(v);
          dot.setAttribute('aria-hidden', 'true');
          const keyEl = document.createElement('span');
          keyEl.className = 'kv-key';
          keyEl.textContent = k;
          const sel = document.createElement('select');
          sel.className = 'select-input';
          sel.dataset.focusId = 'obj-sel:' + schema.key + ':' + k;
          sel.setAttribute('aria-label', k);
          for (const opt of options) {
            const o = document.createElement('option');
            o.value = opt;
            o.textContent = opt;
            if (String(v) === opt) o.selected = true;
            sel.appendChild(o);
          }
          sel.addEventListener('change', () => {
            const next = { ...map, [k]: sel.value };
            sendUpdate(schema.key, next, true);
          });
          const rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'reset-btn';
          rm.textContent = '×';
          rm.setAttribute('aria-label', 'Remove ' + k);
          rm.addEventListener('click', () => {
            const next = { ...map };
            delete next[k];
            sendUpdate(schema.key, next, true);
          });
          row.append(dot, keyEl, sel, rm);
          list.appendChild(row);
        }
      }
      const addRow = document.createElement('div');
      addRow.className = 'add-row';
      const datalistId = 'dl-' + schema.subKey.replace(/[^a-z0-9]/gi, '-');
      const keyInput = document.createElement('input');
      keyInput.type = 'text';
      keyInput.className = 'text-input';
      keyInput.dataset.focusId = 'obj-add:' + schema.key;
      keyInput.setAttribute('aria-label', schema.title);
      keyInput.setAttribute('list', datalistId);
      keyInput.placeholder = state.strings.addRulePlaceholder || 'Diagnostic code (e.g. unused-import)';
      const dl = document.createElement('datalist');
      dl.id = datalistId;
      for (const code of state.problemCodes || []) {
        if (!Object.prototype.hasOwnProperty.call(map, code)) {
          const opt = document.createElement('option');
          opt.value = code;
          dl.appendChild(opt);
        }
      }
      const valSel = document.createElement('select');
      valSel.className = 'select-input';
      valSel.setAttribute('aria-label', schema.title);
      const savedSeverity = ruleSeverities[schema.key] || 'off';
      for (const opt of options) {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        if (opt === savedSeverity) o.selected = true;
        valSel.appendChild(o);
      }
      valSel.addEventListener('change', () => { ruleSeverities[schema.key] = valSel.value; });
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'btn';
      addBtn.textContent = state.strings.addItem || 'Add';
      const commit = () => {
        const k = keyInput.value.trim();
        if (!k) return;
        sendUpdate(schema.key, { ...map, [k]: valSel.value }, true);
        keyInput.value = '';
      };
      addBtn.addEventListener('click', commit);
      keyInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
        }
      });
      addRow.append(keyInput, dl, valSel, addBtn);
      cardBody.append(list, addRow);
      if (err) {
        const e = document.createElement('div');
        e.className = 'field-error';
        e.textContent = err;
        cardBody.appendChild(e);
      }
    }
  }

  function render() {
    const active = document.activeElement;
    const focusId = active && active.dataset ? active.dataset.focusId : undefined;
    const selStart = active && typeof active.selectionStart === 'number' ? active.selectionStart : null;
    const selEnd = active && typeof active.selectionEnd === 'number' ? active.selectionEnd : null;

    const s = state.strings;
    if (s.title) els.pageTitle.textContent = s.title;
    if (s.user) els.scopeUser.textContent = s.user;
    if (s.workspace) els.scopeWorkspace.textContent = s.workspace;
    if (s.openJson) els.openJsonBtn.textContent = s.openJson;
    if (s.openNative) els.openNativeBtn.textContent = s.openNative;
    if (s.resetAll) els.resetAllBtn.textContent = s.resetAll;
    if (s.searchPlaceholder) els.searchInput.placeholder = s.searchPlaceholder;
    if (s.modifiedOnly) els.modifiedFilterLabel.textContent = s.modifiedOnly;

    els.scopeUser.classList.toggle('active', state.scope === 'user');
    els.scopeUser.setAttribute('aria-selected', String(state.scope === 'user'));
    els.scopeWorkspace.classList.toggle('active', state.scope === 'workspace');
    els.scopeWorkspace.setAttribute('aria-selected', String(state.scope === 'workspace'));
    els.scopeWorkspace.disabled = !state.hasWorkspace;
    els.scopeWorkspace.title = state.hasWorkspace ? '' : (s.noWorkspaceTip || '');

    els.searchClear.classList.toggle('visible', state.query.length > 0);
    els.searchKbd.classList.toggle('hidden', state.query.length > 0);
    els.modifiedFilter.classList.toggle('active', state.modifiedOnly);

    let totalSettings = 0;
    let totalModified = 0;
    let totalInScope = 0;
    let totalMatching = 0;
    const perSection = state.sections.map((section) => {
      const matched = section.settings.filter((item) => matchesFilter(item, section));
      const modCount = section.settings.filter((item) => {
        const v = state.values[item.key];
        return v && (v.definedInScope || v.modified);
      }).length;
      const inScopeCount = section.settings.filter((item) => state.values[item.key]?.definedInScope).length;
      totalSettings += section.settings.length;
      totalModified += modCount;
      totalInScope += inScopeCount;
      totalMatching += matched.length;
      return { section, matched, modCount, inScopeCount };
    });

    els.modifiedFilterCount.textContent = String(totalModified);
    els.resetAllBtn.hidden = totalInScope === 0;
    els.resultMeta.textContent = totalMatching + ' / ' + totalSettings;

    // Render left navigation
    els.nav.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'nav-item' + (state.activeSection === 'all' ? ' active' : '');
    allBtn.innerHTML =
      '<span class="nav-left">' + sectionIconSvg('all') + '<span>' + esc(s.allSettings || 'All Settings') + '</span></span>' +
      '<span class="nav-right">' + (totalModified > 0 ? '<span class="mod-dot"></span>' : '') + '<span class="nav-count">' + totalMatching + '</span></span>';
    allBtn.addEventListener('click', () => {
      state.activeSection = 'all';
      els.content.scrollTop = 0;
      render();
    });
    els.nav.appendChild(allBtn);

    for (const entry of perSection) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-item' + (state.activeSection === entry.section.id ? ' active' : '');
      btn.innerHTML =
        '<span class="nav-left">' + sectionIconSvg(entry.section.id) + '<span>' + esc(entry.section.title) + '</span></span>' +
        '<span class="nav-right">' + (entry.modCount > 0 ? '<span class="mod-dot"></span>' : '') + '<span class="nav-count">' + entry.matched.length + '</span></span>';
      btn.addEventListener('click', () => {
        state.activeSection = entry.section.id;
        els.content.scrollTop = 0;
        render();
      });
      els.nav.appendChild(btn);
    }

    // Render main content
    els.contentInner.innerHTML = '';
    const visibleSections = perSection.filter((entry) =>
      (state.activeSection === 'all' || state.activeSection === entry.section.id) && entry.matched.length > 0
    );

    if (visibleSections.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const h3 = document.createElement('h3');
      h3.textContent = s.noMatchesTitle || 'No matching settings';
      const p = document.createElement('p');
      p.textContent = s.noMatchesBody || 'Try a different search term or clear your active filters.';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary';
      btn.textContent = s.clearFilters || 'Clear filters';
      btn.addEventListener('click', () => {
        state.query = '';
        state.modifiedOnly = false;
        state.activeSection = 'all';
        els.searchInput.value = '';
        render();
      });
      empty.append(h3, p, btn);
      els.contentInner.appendChild(empty);
      return;
    }

    for (const { section, matched, inScopeCount } of visibleSections) {
      const secEl = document.createElement('section');
      const head = document.createElement('div');
      head.className = 'section-head';
      const titleWrap = document.createElement('div');
      titleWrap.className = 'section-title-wrap';
      const h2 = document.createElement('h2');
      h2.textContent = section.title;
      const count = document.createElement('span');
      count.className = 'section-count';
      count.textContent = String(matched.length);
      titleWrap.append(h2, count);
      head.appendChild(titleWrap);

      if (inScopeCount > 0) {
        const resetSec = document.createElement('button');
        resetSec.type = 'button';
        resetSec.className = 'btn btn-ghost';
        resetSec.textContent = s.resetSection || 'Reset section';
        resetSec.addEventListener('click', () => vscode.postMessage({ type: 'resetSection', sectionId: section.id }));
        head.appendChild(resetSec);
      }
      secEl.appendChild(head);

      const cards = document.createElement('div');
      cards.className = 'cards';

      for (const schema of matched) {
        const st = state.values[schema.key];
        const card = document.createElement('div');
        card.className = 'card' +
          (st && (st.definedInScope || st.modified) ? ' modified' : '') +
          (state.pulseKey === schema.key ? ' pulse' : '');
        card.dataset.settingCard = schema.key;

        const top = document.createElement('div');
        top.className = 'card-top';

        const info = document.createElement('div');
        info.className = 'card-info';

        const titleRow = document.createElement('div');
        titleRow.className = 'card-title-row';

        const titleEl = document.createElement('span');
        titleEl.className = 'card-title';
        titleEl.innerHTML = highlightText(schema.title);
        titleRow.appendChild(titleEl);

        const keyChip = document.createElement('button');
        keyChip.type = 'button';
        keyChip.className = 'key-chip';
        keyChip.innerHTML = highlightText(schema.subKey);
        keyChip.title = schema.key;
        keyChip.addEventListener('click', () => {
          vscode.postMessage({ type: 'copyKey', key: schema.key });
          keyChip.textContent = s.copied || 'Copied';
          setTimeout(() => { keyChip.innerHTML = highlightText(schema.subKey); }, 900);
        });
        titleRow.appendChild(keyChip);

        if (st && st.definedInScope) {
          const b = document.createElement('span');
          b.className = 'badge';
          b.textContent = s.modifiedInScope || 'Modified';
          titleRow.appendChild(b);
        } else if (st && st.inheritedFromUser) {
          const b = document.createElement('span');
          b.className = 'badge badge-inherited';
          b.textContent = s.inheritedFromUser || 'Inherited from User';
          titleRow.appendChild(b);
        }

        const desc = document.createElement('p');
        desc.className = 'card-desc';
        desc.innerHTML = formatDescription(schema.description);

        info.append(titleRow, desc);

        const right = document.createElement('div');
        right.className = 'card-right';

        if (st && st.definedInScope) {
          const resetBtn = document.createElement('button');
          resetBtn.type = 'button';
          resetBtn.className = 'reset-btn';
          resetBtn.title = s.reset || 'Reset to default';
          resetBtn.setAttribute('aria-label', (s.reset || 'Reset to default') + ': ' + schema.title);
          resetBtn.innerHTML = resetIconSvg();
          resetBtn.addEventListener('click', () => vscode.postMessage({ type: 'reset', key: schema.key }));
          right.appendChild(resetBtn);
        }

        top.append(info, right);
        card.appendChild(top);

        const body = document.createElement('div');
        renderControl(schema, st, right, body);
        if (body.childNodes.length > 0) {
          card.appendChild(body);
        }

        cards.appendChild(card);
      }

      secEl.appendChild(cards);
      els.contentInner.appendChild(secEl);
    }

    if (focusId) {
      const nextEl = document.querySelector('[data-focus-id="' + CSS.escape(focusId) + '"]');
      if (nextEl) {
        nextEl.focus();
        if (selStart !== null && typeof nextEl.setSelectionRange === 'function') {
          try { nextEl.setSelectionRange(selStart, selEnd ?? selStart); } catch {}
        }
      }
    }
  }

  // Event wiring
  els.scopeUser.addEventListener('click', () => vscode.postMessage({ type: 'setScope', scope: 'user' }));
  els.scopeWorkspace.addEventListener('click', () => {
    if (state.hasWorkspace) vscode.postMessage({ type: 'setScope', scope: 'workspace' });
  });
  els.openJsonBtn.addEventListener('click', () => vscode.postMessage({ type: 'openJson' }));
  els.openNativeBtn.addEventListener('click', () => vscode.postMessage({ type: 'openNative' }));
  els.resetAllBtn.addEventListener('click', () => vscode.postMessage({ type: 'resetAll' }));
  els.searchInput.addEventListener('input', () => {
    const prev = state.query;
    state.query = els.searchInput.value;
    if (!prev && state.query.trim()) {
      state.activeSection = 'all';
    }
    render();
  });
  els.contentInner.addEventListener('click', (ev) => {
    const link = ev.target && ev.target.closest ? ev.target.closest('[data-jump]') : null;
    if (link) {
      jumpToSetting(link.getAttribute('data-jump'));
    }
  });
  els.searchClear.addEventListener('click', () => {
    state.query = '';
    els.searchInput.value = '';
    els.searchInput.focus();
    render();
  });
  els.modifiedFilter.addEventListener('click', () => {
    state.modifiedOnly = !state.modifiedOnly;
    render();
  });

  window.addEventListener('keydown', (ev) => {
    if (((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') ||
        (ev.key === '/' && document.activeElement !== els.searchInput &&
        document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT')) {
      ev.preventDefault();
      els.searchInput.focus();
      els.searchInput.select();
    } else if (ev.key === 'Escape' && document.activeElement === els.searchInput && state.query) {
      state.query = '';
      els.searchInput.value = '';
      render();
    }
  });

  window.addEventListener('message', (event) => {
    const msg = event.data;
    if (!msg) return;
    if (msg.type === 'state') {
      state.scope = msg.scope;
      state.hasWorkspace = msg.hasWorkspace;
      state.sections = msg.sections || [];
      state.values = msg.values || {};
      state.problemCodes = msg.problemCodes || [];
      state.strings = msg.strings || {};
      if (typeof msg.query === 'string' && msg.query.length > 0) {
        state.query = msg.query;
        els.searchInput.value = msg.query;
        state.activeSection = 'all';
      }
      render();
    } else if (msg.type === 'tested' && msg.key) {
      testResults[msg.key] = { ok: !!msg.ok, output: msg.output || '' };
      render();
    } else if (msg.type === 'saved') {
      if (msg.ok) {
        flashStatus(state.strings.saved || 'Saved', false);
      } else if (msg.key) {
        state.errors[msg.key] = msg.error || 'Invalid value';
        flashStatus(msg.error || 'Invalid value', true);
        render();
      }
    }
  });

  vscode.postMessage({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
