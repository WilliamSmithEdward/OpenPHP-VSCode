/**
 * Paste with imports. Copying PHP code notes the class names it writes and
 * what each stands for in the file copied from; pasting it into a PHP file
 * adds the `use` lines that keep those meanings, as one edit with the paste.
 * The paste menu beside the pasted text offers plain text instead.
 *
 * VS Code has the paste API from 1.97 on. The extension supports older
 * versions too, so the API is looked up at run time and its shape declared
 * here; where it is missing, paste is the editor's own.
 */
import * as vscode from 'vscode';
import { namesUsed, pasteImports } from './core/paste';
import { openDoc } from './core/service';
import type { Workspace } from './workspace';

/** The class names a copy writes, and the text copied with them, on the copy's data transfer. */
const MIME = 'application/vnd.code.openphp.names';

interface EditKind {
  append(...parts: string[]): EditKind;
}

/** The part of VS Code 1.97's paste API this file uses. */
interface PasteApi {
  DocumentDropOrPasteEditKind?: { Text: EditKind };
  DocumentPasteEdit?: new (insertText: string, title: string, kind: EditKind) => { additionalEdit?: vscode.WorkspaceEdit };
  languages: {
    registerDocumentPasteEditProvider?(selector: vscode.DocumentSelector, provider: {
      prepareDocumentPaste(document: vscode.TextDocument, ranges: readonly vscode.Range[], data: vscode.DataTransfer): void;
      provideDocumentPasteEdits(document: vscode.TextDocument, ranges: readonly vscode.Range[], data: vscode.DataTransfer): Promise<unknown[] | undefined>;
    }, metadata: { providedPasteEditKinds: readonly EditKind[]; copyMimeTypes: readonly string[]; pasteMimeTypes: readonly string[] }): vscode.Disposable;
  };
}

export interface PasteImports {
  disposables: vscode.Disposable[];
  /** The `use` lines a copy of `range` in `from` needs pasted at `at` in `to`, as an edit; for the integration suite. */
  imports(from: vscode.TextDocument, range: vscode.Range, to: vscode.TextDocument, at: vscode.Position): vscode.WorkspaceEdit | undefined;
}

export function registerPaste(workspace: Workspace): PasteImports {
  const enabled = (uri: vscode.Uri): boolean => vscode.workspace.getConfiguration('openphp.paste', uri).get<boolean>('addImports', true);
  const copy = (document: vscode.TextDocument, range: vscode.Range): Record<string, string> =>
    namesUsed(workspace.doc(document), document.offsetAt(range.start), document.offsetAt(range.end));
  const imports = (names: Record<string, string>, to: vscode.TextDocument, at: vscode.Position): vscode.WorkspaceEdit | undefined => {
    const doc = workspace.doc(to);
    const insert = pasteImports(doc.info, to.offsetAt(at), names, (fqn) => workspace.index.lookup('class', fqn).length > 0);
    if (!insert) {
      return undefined;
    }
    const edit = new vscode.WorkspaceEdit();
    edit.insert(to.uri, to.positionAt(insert.offset), insert.text);
    return edit;
  };

  const api = vscode as unknown as PasteApi;
  const disposables: vscode.Disposable[] = [];
  const Kind = api.DocumentDropOrPasteEditKind;
  const Edit = api.DocumentPasteEdit;
  if (api.languages.registerDocumentPasteEditProvider && Kind && Edit) {
    const kind = Kind.Text.append('updateImports', 'openphp');
    disposables.push(api.languages.registerDocumentPasteEditProvider({ language: 'php' }, {
      prepareDocumentPaste(document, ranges, data) {
        // One stretch copied from a PHP file; several cursors' copies are left to the editor.
        if (ranges.length !== 1 || ranges[0].isEmpty || !enabled(document.uri)) {
          return;
        }
        const names = copy(document, ranges[0]);
        if (Object.keys(names).length > 0) {
          data.set(MIME, new vscode.DataTransferItem(JSON.stringify({ text: document.getText(ranges[0]), names })));
        }
      },
      async provideDocumentPasteEdits(document, ranges, data) {
        const noted = await data.get(MIME)?.asString();
        const text = await data.get('text/plain')?.asString();
        if (text === undefined || ranges.length !== 1 || !enabled(document.uri)) {
          return undefined;
        }
        let names: Record<string, string> | undefined;
        if (noted) {
          // Another extension could put anything under this type: what does not read as a copy's names is ignored.
          let copied: { text?: unknown; names?: unknown };
          try {
            copied = JSON.parse(noted) as { text?: unknown; names?: unknown };
          } catch {
            return undefined;
          }
          // What is pasted must be what was copied, line endings aside.
          if (typeof copied.text !== 'string' || copied.text.replace(/\r\n/g, '\n') !== text.replace(/\r\n/g, '\n') || !copied.names || typeof copied.names !== 'object') {
            return undefined;
          }
          names = copied.names as Record<string, string>;
        } else if (text.length <= 20_000 && /[A-Z]/.test(text)) {
          // External snippet (from docs, browser, PR, or another editor): try statements, bare expression, then class member fragment.
          const hasTag = /^\s*<\?php\b/i.test(text);
          const candidates = hasTag
            ? [{ src: text, from: 0, to: text.length }]
            : [
              { src: `<?php\n${text}`, from: 6, to: 6 + text.length },
              { src: `<?php\n${text};`, from: 6, to: 6 + text.length },
              { src: `<?php\nclass _ {\n${text}\n}`, from: 16, to: 16 + text.length },
            ];
          let matched: { parsed: ReturnType<typeof openDoc>; from: number; to: number } | undefined;
          for (const candidate of candidates) {
            const parsed = openDoc('file:///openphp-paste.php', candidate.src);
            if (parsed.errors.length === 0) {
              matched = { parsed, from: candidate.from, to: candidate.to };
              break;
            }
          }
          if (matched && !matched.parsed.program.body.some((stmt) => stmt.kind === 'Namespace')) {
            const used = namesUsed(matched.parsed, matched.from, matched.to);
            const resolved: Record<string, string> = {};
            for (const short of Object.keys(used)) {
              const wanted = short.toLowerCase();
              const fqns = new Set<string>();
              workspace.index.eachInitial('class', wanted.charCodeAt(0), (sym) => {
                if (sym.name.toLowerCase() === wanted) {
                  fqns.add(sym.fqn);
                }
                return fqns.size < 2;
              });
              if (fqns.size === 1) {
                resolved[short] = [...fqns][0];
              }
            }
            if (Object.keys(resolved).length > 0) {
              names = resolved;
            }
          }
        }
        if (!names) {
          return undefined;
        }
        const additionalEdit = imports(names, document, ranges[0].start);
        if (!additionalEdit) {
          return undefined;
        }
        const added = additionalEdit.get(document.uri)
          .flatMap((e) => [...e.newText.matchAll(/\buse\s+([^;]+);/g)].map((m) => m[1].trim()));
        const title = added.length === 1
          ? vscode.l10n.t("Paste with import '{0}'", added[0].split('\\').pop() ?? added[0])
          : added.length > 1
            ? vscode.l10n.t('Paste with {0} imports', added.length)
            : vscode.l10n.t('Paste with imports');
        const paste = new Edit(text, title, kind);
        paste.additionalEdit = additionalEdit;
        return [paste];
      },
    }, { providedPasteEditKinds: [kind], copyMimeTypes: [MIME], pasteMimeTypes: [MIME, 'text/plain'] }));
  }
  return { disposables, imports: (from, range, to, at) => imports(copy(from, range), to, at) };
}
