/** The editor's language features. Each provider is a thin adapter: the answers come from the core service. */
import { existsSync } from 'node:fs';
import * as vscode from 'vscode';
import { actions, docTemplate, fixAll, importMissingClasses } from './core/actions';
import { check as runChecks, unsilenced } from './core/checks';
import { compile } from './core/compile';
import { bladeView, embedded, indentBlade, layout, layoutEdits } from './core/embedded';
import { format, FORMAT_PRESETS, type FormatOptions } from './core/format';
import { globToRegExp, matchesAny } from './core/glob';
import { keyAt, type KeyKind, type KeyUse } from './core/keys';
import { folds, includes, selections, todos } from './core/ranges';
import { manualPage, openDoc, TOKEN_MODIFIERS, TOKEN_TYPES, type Completion, type Doc, type Docs, type Resolved, type Span } from './core/service';
import { changeSignatureEdits, functionDeclOf, paramListSpan, parseSignatureInput } from './core/signature';
import type { Sym, SymKind } from './core/symbols';
import { prose } from './core/phpdoc';
import { classSource } from './core/psr4';
import { autoloadsOf, classFileOf, clearComposerCache, namespaceOf, phpVersionOf } from './launchpad';
import type { Tools } from './tools';
import { followed, namespaceAt, namespaceFix, namespaceRenamed } from './move';
import { rangeOf, uriKey, type Workspace } from './workspace';

const SELECTOR: vscode.DocumentSelector = { language: 'php' };
const LEGEND = new vscode.SemanticTokensLegend([...new Set(Object.values(TOKEN_TYPES))], [...TOKEN_MODIFIERS]);
/** PHP files and Blade templates: both have HTML around their PHP, a template in its echoes, directives and @php blocks. */
const WITH_BLADE: vscode.DocumentSelector = [{ language: 'php' }, { language: 'blade' }];
const HTML_SCHEME = 'openphp-html';
const HTML_REFRESH_MS = 500;
const REMOVE_UNUSED = vscode.CodeActionKind.Source.append('removeUnusedImports');
const ADD_MISSING_IMPORTS = vscode.CodeActionKind.Source.append('addMissingImports');
const FIX_ALL = vscode.CodeActionKind.SourceFixAll.append('openphp');
const SEVERITIES = { error: vscode.DiagnosticSeverity.Error, warning: vscode.DiagnosticSeverity.Warning, information: vscode.DiagnosticSeverity.Information, hint: vscode.DiagnosticSeverity.Hint };
const TAGS = { unnecessary: vscode.DiagnosticTag.Unnecessary, deprecated: vscode.DiagnosticTag.Deprecated };
const DIAGNOSTIC_DELAY_MS = 250;

/**
 * A doc comment's words as a hover, a completion item and signature help show them, laid out as Visual Studio shows
 * XML documentation: whether it is deprecated, the summary, then what it returns and what it throws. A parameter's
 * words are shown by signature help, against the parameter being typed.
 */
function documentation(docs: Docs | undefined, into = new vscode.MarkdownString(), parameters = true): vscode.MarkdownString {
  const { summary, notes, deprecated } = docs ?? {};
  const parts: string[] = [];
  if (deprecated) {
    parts.push(`**${vscode.l10n.t('Deprecated.')}**${notes?.deprecated ? ` ${prose(notes.deprecated)}` : ''}`);
  }
  if (summary) {
    parts.push(prose(summary));
  }
  // As Visual Studio lays out Quick Info: each section's name on its own line, what it says below it.
  // Signature help leaves the parameters out, since it shows the one being typed beside its own words.
  const params = Object.entries(parameters ? notes?.params ?? {} : {});
  if (params.length > 0) {
    parts.push(`${vscode.l10n.t('Parameters:')}  \n${params.map(([name, words]) => `\`${name}\` ${prose(words)}`).join('  \n')}`);
  }
  if (notes?.returns) {
    parts.push(`${vscode.l10n.t('Returns:')}  \n${prose(notes.returns)}`);
  }
  if (notes?.throws?.length) {
    parts.push(`${vscode.l10n.t('Exceptions:')}  \n${notes.throws.map((thrown) => `\`${thrown.type.replace(/^\\/, '')}\`${thrown.text ? ` ${prose(thrown.text)}` : ''}`).join('  \n')}`);
  }
  return into.appendMarkdown(parts.join('\n\n'));
}

/** What `openphp.format.preset` says a file is formatted with, before the settings written anywhere, which win over it. */
const presetOf = (document: vscode.TextDocument): (typeof FORMAT_PRESETS)[string] =>
  FORMAT_PRESETS[vscode.workspace.getConfiguration('openphp.format', document).get<string>('preset', 'none')] ?? {};

/** A formatting setting for a file: as written in any settings, else as its preset has it, else its default. */
function formatSetting<K extends 'braces' | 'align' | 'trailingCommas'>(document: vscode.TextDocument, name: K, fallback: NonNullable<FormatOptions[K]>): NonNullable<FormatOptions[K]> {
  const set = vscode.workspace.getConfiguration('openphp.format', document).inspect<NonNullable<FormatOptions[K]>>(name);
  return set?.workspaceFolderLanguageValue ?? set?.workspaceLanguageValue ?? set?.globalLanguageValue
    ?? set?.workspaceFolderValue ?? set?.workspaceValue ?? set?.globalValue ?? presetOf(document)[name] ?? fallback;
}
/** How long the files on disk wait after a change before the whole workspace is checked again. */
const WORKSPACE_CHECK_DELAY_MS = 1500;
/** How long the background check of the workspace works before it lets the editor run. */
const WORKSPACE_CHECK_SLICE_MS = 16;
const FOLDS = { comment: vscode.FoldingRangeKind.Comment, imports: vscode.FoldingRangeKind.Imports, region: vscode.FoldingRangeKind.Region };

const LENSES = ['references', 'implementations', 'overrides'] as const;

/** A lens that counts references or implementations, or names the method a method overrides. It is worked out only when the editor shows it, and it remembers which document it is in. */
class CountLens extends vscode.CodeLens {
  constructor(range: vscode.Range, readonly document: vscode.TextDocument, readonly counts: typeof LENSES[number], readonly sym: Sym) {
    super(range);
  }
}

const KINDS: Record<SymKind | 'variable' | 'keyword', [vscode.SymbolKind, vscode.CompletionItemKind]> = {
  class: [vscode.SymbolKind.Class, vscode.CompletionItemKind.Class],
  interface: [vscode.SymbolKind.Interface, vscode.CompletionItemKind.Interface],
  trait: [vscode.SymbolKind.Class, vscode.CompletionItemKind.Class],
  enum: [vscode.SymbolKind.Enum, vscode.CompletionItemKind.Enum],
  function: [vscode.SymbolKind.Function, vscode.CompletionItemKind.Function],
  const: [vscode.SymbolKind.Constant, vscode.CompletionItemKind.Constant],
  method: [vscode.SymbolKind.Method, vscode.CompletionItemKind.Method],
  property: [vscode.SymbolKind.Property, vscode.CompletionItemKind.Property],
  classConst: [vscode.SymbolKind.Constant, vscode.CompletionItemKind.Constant],
  case: [vscode.SymbolKind.EnumMember, vscode.CompletionItemKind.EnumMember],
  variable: [vscode.SymbolKind.Variable, vscode.CompletionItemKind.Variable],
  keyword: [vscode.SymbolKind.Key, vscode.CompletionItemKind.Keyword],
};

/** How often a hook is fired and listened to, a route declared and used, or a binding bound and made, in a sentence of its own for each. */
function keyCounts(kind: KeyKind, defined: number, used: number): string {
  const places = (n: number): string => (n === 1 ? vscode.l10n.t('1 place') : vscode.l10n.t('{0} places', n.toLocaleString()));
  if (kind === 'hook') {
    return defined ? vscode.l10n.t('Fired in {0}; listened to in {1}.', places(defined), places(used))
      : vscode.l10n.t('Fired nowhere the index holds; listened to in {0}.', places(used));
  }
  if (kind === 'binding') {
    return defined ? vscode.l10n.t('Bound in {0}; used in {1}.', places(defined), places(used))
      : vscode.l10n.t('Bound nowhere the index holds; used in {0}.', places(used));
  }
  if (kind === 'gate') {
    return defined ? vscode.l10n.t('Defined in {0}; checked in {1}.', places(defined), places(used))
      : vscode.l10n.t('Defined nowhere the index holds; checked in {0}.', places(used));
  }
  if (kind === 'event') {
    return defined ? vscode.l10n.t('Dispatched in {0}; observed in {1}.', places(defined), places(used))
      : vscode.l10n.t('Dispatched nowhere the index holds; observed in {0}.', places(used));
  }
  return defined ? vscode.l10n.t('Declared in {0}; used in {1}.', places(defined), places(used))
    : vscode.l10n.t('Declared nowhere the index holds; used in {0}.', places(used));
}

/**
 * Whether Symfony route names are another extension's to answer in this document: Wicker, by the same publisher,
 * reads every route from Symfony's console, where OpenPHP sees only `#[Route]` attributes, and both answering
 * would list each route twice. Only its completion, hover, definition and references stand down.
 */
const routesYielded = (document: vscode.TextDocument): boolean =>
  vscode.extensions.getExtension('WilliamSmithE.wicker') !== undefined && vscode.workspace.getConfiguration('wicker', document.uri).get('enable', true);

/** The name of a kind of key, as a hover starts with it. */
const keyTitle = (kind: KeyKind): string => (kind === 'hook' ? vscode.l10n.t('Hook') : kind === 'route' ? vscode.l10n.t('Route')
  : kind === 'gate' ? vscode.l10n.t('Gate') : kind === 'event' ? vscode.l10n.t('Event') : vscode.l10n.t('Binding'));

/** What a key's definitions say of it beside its name: a route's path, the class a binding makes, when every definition agrees. */
function keyDetail(defined: readonly { use: KeyUse }[]): string | undefined {
  const details = new Set(defined.map(({ use }) => use.path ?? (use.target ? `\\${use.target}` : undefined)));
  return details.size === 1 ? [...details][0] : undefined;
}

/** The names a file must mention to call a function or method (including classes for `__construct`). */
export function callNames(index: Workspace['index'], sym: Sym): string[] {
  return sym.name.toLowerCase() === '__construct' && sym.container
    ? [sym.name, ...[...index.lookup('class', sym.container), ...index.descendants(sym.container)].map((cls) => cls.name)]
    : [sym.name];
}

/** If every symbol in `syms` is a private member of non-trait classes, returns those declaring file URIs. */
export function privateMemberFiles(index: Workspace['index'], syms: readonly Sym[]): string[] | undefined {
  if (syms.length === 0 || !syms.every((sym) => {
    if (!sym.container || !sym.modifiers.includes('private')) {
      return false;
    }
    const owners = index.lookup('class', sym.container);
    return owners.length > 0 && owners.every((owner) => owner.kind !== 'trait');
  })) {
    return undefined;
  }
  return [...new Set(syms.flatMap((sym) => index.lookup('class', sym.container!).map((owner) => owner.uri)))];
}

export interface Providers {
  disposables: vscode.Disposable[];
  /** Diagnoses a single PHP URI using the same rules as the Problems pane. */
  diagnoseFile(uri: vscode.Uri, flush?: boolean): Promise<vscode.Diagnostic[]>;
  /** Whether a file is eligible for OpenPHP diagnostics (respecting `openphp.diagnostics.exclude`). */
  isDiagnosed(uri: vscode.Uri): boolean;
  /** Formats a PHP or Blade document with the configured formatter (OpenPHP, PHP CS Fixer, or phpcbf). */
  formatDocument(document: vscode.TextDocument, token?: vscode.CancellationToken): Promise<vscode.TextEdit[]>;
}

export function registerProviders(workspace: Workspace, tools: Tools): Providers {
  const { service, index } = workspace;
  const offsetOf = (document: vscode.TextDocument, position: vscode.Position): [Doc, number] => [workspace.doc(document), document.offsetAt(position)];
  const bladeCache = new WeakMap<vscode.TextDocument, { version: number; regions: ReturnType<typeof bladeView>['regions'] }>();
  const embeddedCache = new WeakMap<vscode.TextDocument, { version: number; found: ReturnType<typeof embedded> }>();
  /** Whether a position in a Blade template is outside its PHP, in the HTML or on a directive's name: nothing to answer for. */
  const inBladeHtml = (document: vscode.TextDocument, position: vscode.Position): boolean => {
    if (document.languageId !== 'blade') {
      return false;
    }
    let cached = bladeCache.get(document);
    if (!cached || cached.version !== document.version) {
      cached = { version: document.version, regions: bladeView(document.getText()).regions };
      bladeCache.set(document, cached);
    }
    const offset = document.offsetAt(position);
    return !cached.regions.some((region) => region.start <= offset && offset <= region.end);
  };

  /** The hook or route named at a position, when it has a name. */
  const keyIn = (doc: Doc, offset: number): KeyUse | undefined => {
    const use = keyAt(doc.info.keys, offset);
    return use?.name ? use : undefined;
  };
  /** Where a hook or route is used, all of it or only where it is defined. */
  const keyLocations = async (key: KeyUse, defined: boolean): Promise<vscode.Location[]> => {
    const uses = index.keys(key.kind, key.name).filter(({ use }) => !defined || use.declares);
    const missing = [...new Set(uses.filter(({ uri, use }) => !workspace.rangeAt(uri, use)).map(({ uri }) => uri))];
    const docs = missing.length > 0
      ? new Map(await Promise.all(missing.map(async (uri) => [uri, await workspace.textAt(uri)] as const)))
      : undefined;
    return uses.flatMap(({ uri, use }) => {
      const range = workspace.rangeAt(uri, use) ?? (docs?.get(uri) ? rangeOf(docs.get(uri)!, use) : undefined);
      return range ? [new vscode.Location(vscode.Uri.parse(uri), range)] : [];
    });
  };

  /** The text of each HTML copy that has been asked about, by its URI. */
  const htmlText = new Map<string, string>();
  const htmlChanged = new vscode.EventEmitter<vscode.Uri>();
  const htmlUri = (document: vscode.TextDocument): vscode.Uri => vscode.Uri.from({ scheme: HTML_SCHEME, path: `/${encodeURIComponent(document.uri.toString())}.html` });
  /** The HTML copy of a PHP file, brought up to date, when the position is in HTML. */
  const htmlAt = async (document: vscode.TextDocument, position: vscode.Position): Promise<vscode.Uri | undefined> => {
    let cached = embeddedCache.get(document);
    if (!cached || cached.version !== document.version) {
      cached = { version: document.version, found: embedded(document.getText(), document.languageId === 'blade') };
      embeddedCache.set(document, cached);
    }
    if (!cached.found.covers(document.offsetAt(position))) {
      return undefined;
    }
    const uri = htmlUri(document);
    await serve(uri, cached.found.html);
    return uri;
  };
  /** Makes a copy's text what it is asked about, and waits for the editor to read it again if it holds an older one. */
  const serve = async (uri: vscode.Uri, html: string): Promise<void> => {
    const stale = vscode.workspace.textDocuments.find((open) => open.uri.toString() === uri.toString() && open.getText() !== html);
    htmlText.set(uri.toString(), html);
    if (stale) {
      // The editor reads the copy again when told it changed; the answer waits for that, and not for long.
      await new Promise<void>((done) => {
        const timer = setTimeout(() => finish(), HTML_REFRESH_MS);
        const changed = vscode.workspace.onDidChangeTextDocument((event) => (event.document === stale ? finish() : undefined));
        const finish = (): void => {
          clearTimeout(timer);
          changed.dispose();
          done();
        };
        htmlChanged.fire(uri);
      });
    }
  };

  const locationOf = async (sym: Sym): Promise<vscode.Location | undefined> => {
    const span = { start: sym.nameStart, end: sym.nameEnd };
    const cached = workspace.rangeAt(sym.uri, span);
    if (cached) {
      return new vscode.Location(vscode.Uri.parse(sym.uri), cached);
    }
    const doc = await workspace.textAt(sym.uri);
    return doc && new vscode.Location(vscode.Uri.parse(sym.uri), rangeOf(doc, span));
  };

  /** Shows locations in the peek view at the cursor, or says `empty` when there are none, and returns them. */
  const peek = async (editor: vscode.TextEditor, located: (vscode.Location | undefined)[], empty: string): Promise<vscode.Location[]> => {
    const found = located.filter((location) => location !== undefined);
    if (found.length === 0) {
      void vscode.window.showInformationMessage(empty);
    } else {
      await vscode.commands.executeCommand('editor.action.peekLocations', editor.document.uri, editor.selection.active, found, 'peek');
    }
    return found;
  };

  /**
   * The editor's HTML formatter's edits to the HTML around the PHP, or a Blade template's: it formats a copy in which
   * each stretch of code is one word, and only the white space it changes comes back, each change proved to be no
   * more than that. In a Blade template the lines inside block directives are indented a step too.
   */
  const htmlFormatEdits = async (document: vscode.TextDocument, options: vscode.FormattingOptions): Promise<vscode.TextEdit[]> => {
    const blade = document.languageId === 'blade';
    const laid = layout(document.getText(), blade);
    if (!laid.hasHtml || !vscode.workspace.getConfiguration('openphp.format', document).get<boolean>('html', true)) {
      return [];
    }
    const uri = vscode.Uri.from({ scheme: HTML_SCHEME, path: `/${encodeURIComponent(document.uri.toString())}.format.html` });
    await serve(uri, laid.text);
    try {
      const copy = await vscode.workspace.openTextDocument(uri);
      const edits = await vscode.commands.executeCommand<vscode.TextEdit[] | undefined>('vscode.executeFormatDocumentProvider', uri, options) ?? [];
      let formatted = [...edits].sort((a, b) => copy.offsetAt(b.range.start) - copy.offsetAt(a.range.start))
        .reduce((text, edit) => text.slice(0, copy.offsetAt(edit.range.start)) + edit.newText + text.slice(copy.offsetAt(edit.range.end)), copy.getText());
      if (blade) {
        formatted = indentBlade(formatted, laid, options.insertSpaces ? ' '.repeat(options.tabSize) : '\t');
      }
      return (layoutEdits(laid, formatted) ?? [])
        .map((edit) => vscode.TextEdit.replace(new vscode.Range(document.positionAt(edit.start), document.positionAt(edit.end)), edit.text));
    } finally {
      htmlText.delete(uri.toString());
    }
  };

  /**
   * The formatter's edits, for the whole file or the lines of a range: the PHP's, and unless it is a line being typed,
   * the HTML's around it, which win where the two would change the same white space. A file with a syntax error is
   * left as it is.
   */
  const formatEdits = async (document: vscode.TextDocument, options: vscode.FormattingOptions, range?: vscode.Range, typing = false, token?: vscode.CancellationToken): Promise<vscode.TextEdit[]> => {
    const html = typing ? [] : await htmlFormatEdits(document, options);
    const inRange = (edit: vscode.TextEdit): boolean => !range || (edit.range.start.line >= range.start.line && edit.range.end.line <= range.end.line);
    if (document.languageId === 'blade') {
      return html.filter(inRange);
    }
    const php = (await phpFormatEdits(document, options, typing, token)).filter((edit) => !html.some((other) => other.range.intersection(edit.range)));
    return [...php, ...html].filter(inRange);
  };

  const phpFormatEdits = async (document: vscode.TextDocument, options: vscode.FormattingOptions, typing = false, token?: vscode.CancellationToken): Promise<vscode.TextEdit[]> => {
    const config = vscode.workspace.getConfiguration('openphp.format', document);
    // The project's PHP CS Fixer or phpcbf, when the settings choose one, formats the PHP instead; a line being typed
    // is left to it at the next format.
    if (config.get<string>('engine', 'openphp') !== 'openphp') {
      return typing ? [] : await tools.format(document, token) ?? [];
    }
    const preset = presetOf(document);
    const trailingCommas = formatSetting(document, 'trailingCommas', false);
    // Which lists may end in a comma depends on the PHP version the project is for.
    const phpVersion = trailingCommas && document.uri.scheme === 'file' ? await phpVersionOf(vscode.Uri.joinPath(document.uri, '..')).catch(() => undefined) : undefined;
    const doc = workspace.doc(document);
    const edits = doc.errors.length > 0 ? undefined : format(doc.src, {
      tabSize: preset.tabSize ?? options.tabSize, insertSpaces: preset.insertSpaces ?? options.insertSpaces, braces: formatSetting(document, 'braces', 'keep'),
      align: formatSetting(document, 'align', false), trailingCommas, phpVersion, wrapAt: config.get<number>('wrapAt', 0),
    });
    return (edits ?? []).map((edit) => vscode.TextEdit.replace(rangeOf(doc, edit), edit.text));
  };

  /** A class as the type hierarchy shows it. Its detail is the full name, which is how the class is found again. */
  const hierarchyItem = async (sym: Sym): Promise<vscode.TypeHierarchyItem | undefined> => {
    const nameSpan = { start: sym.nameStart, end: sym.nameEnd };
    const range = workspace.rangeAt(sym.uri, sym);
    const nameRange = workspace.rangeAt(sym.uri, nameSpan);
    const make = (r: vscode.Range, nr: vscode.Range): vscode.TypeHierarchyItem => {
      const item = new vscode.TypeHierarchyItem(KINDS[sym.kind][0], sym.name, sym.fqn, vscode.Uri.parse(sym.uri), r, nr);
      if (sym.deprecated) {
        item.tags = [vscode.SymbolTag.Deprecated];
      }
      return item;
    };
    if (range && nameRange) {
      return make(range, nameRange);
    }
    const doc = await workspace.textAt(sym.uri);
    return doc && make(rangeOf(doc, sym), rangeOf(doc, nameSpan));
  };
  const related = async (item: vscode.TypeHierarchyItem, of: (sym: Sym) => Sym[]): Promise<vscode.TypeHierarchyItem[]> => {
    const sym = index.lookup('class', item.detail ?? '').find((candidate) => candidate.uri === item.uri.toString());
    return (await Promise.all((sym ? of(sym) : []).map(hierarchyItem))).filter((made) => made !== undefined);
  };

  /** Every reference to a target, across the workspace. Files that do not mention the name are never parsed. */
  const referencesTo = async (doc: Doc, target: Resolved, token: vscode.CancellationToken): Promise<vscode.Location[]> => {
    const inDoc = (other: Doc): vscode.Location[] =>
      service.references(other, target).map((span) => new vscode.Location(vscode.Uri.parse(other.uri), rangeOf(other, span)));
    if (target.variable) {
      return inDoc(doc);
    }
    // A private member of a class or enum (not a trait, which other files may use) can only be referenced in its declaring file.
    const privateFiles = privateMemberFiles(index, target.syms);
    if (privateFiles) {
      const found: vscode.Location[] = [];
      for (const uri of privateFiles) {
        const other = uri === doc.uri ? doc : await workspace.docAt(uri);
        if (other) {
          for (const loc of inDoc(other)) {
            found.push(loc);
          }
        }
      }
      return found;
    }
    const found: vscode.Location[] = [];
    const includeStubs = target.syms.some((sym) => workspace.isStub(sym.uri));
    await workspace.eachMentioning(target.syms.map((sym) => sym.name), token, (other) => {
      for (const loc of inDoc(other)) {
        found.push(loc);
      }
    }, includeStubs);
    return found;
  };

  /** What fills in the rest of a completion item, its documentation or a variable's type, worked out only when the item is shown. */
  const chosen = new WeakMap<vscode.CompletionItem, () => void>();

  /** A hook, route, gate or binding as its hover and its completion describe it: what it is, and where it is declared and used. */
  const keyText = (kind: KeyKind, name: string): vscode.MarkdownString => {
    const uses = index.keys(kind, name);
    const defined = uses.filter(({ use }) => use.declares);
    const detail = keyDetail(defined);
    return new vscode.MarkdownString()
      .appendMarkdown(`${keyTitle(kind)} \`${name}\`${detail ? ` \`${detail}\`` : ''}\n\n`)
      .appendMarkdown(keyCounts(kind, defined.length, uses.length - defined.length));
  };

  /** A function or method as the call hierarchy shows it. The editor hands the item back, and the map says what it stands for. */
  const callables = new WeakMap<vscode.CallHierarchyItem, Sym>();
  const searched = new WeakMap<vscode.SymbolInformation, Sym>();
  const callItem = (doc: Doc, sym: Sym | undefined): vscode.CallHierarchyItem => {
    const uri = vscode.Uri.parse(doc.uri);
    // Calls made outside any function belong to the file.
    const item = sym
      ? new vscode.CallHierarchyItem(KINDS[sym.kind][0], sym.name, sym.container ?? '', uri, rangeOf(doc, sym), rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd }))
      : new vscode.CallHierarchyItem(vscode.SymbolKind.File, vscode.workspace.asRelativePath(uri), '', uri, rangeOf(doc, doc.program), new vscode.Range(0, 0, 0, 0));
    if (sym) {
      if (sym.deprecated) {
        item.tags = [vscode.SymbolTag.Deprecated];
      }
      callables.set(item, sym);
    }
    return item;
  };
  const callNamesFor = (sym: Sym): string[] => callNames(index, sym);

  /** Document context hoisted once per completion request so building hundreds of items avoids repeated editor API calls. */
  interface CompletionContext {
    document: vscode.TextDocument;
    range: vscode.Range | undefined;
    qualifiedWord: boolean;
    followedByParen: boolean;
    atLineEnd: boolean;
    sameLineBraces: () => boolean;
  }

  const completionContext = (document: vscode.TextDocument, position: vscode.Position): CompletionContext => {
    const range = document.getWordRangeAtPosition(position, /\$?[\w\\]+/);
    let sameLine: boolean | undefined;
    return {
      document,
      range,
      qualifiedWord: range !== undefined && document.getText(range).includes('\\'),
      followedByParen: document.getText(new vscode.Range(position, position.translate(0, 1))) === '(',
      atLineEnd: document.lineAt(position.line).text.slice(position.character).trim() === '',
      sameLineBraces: () => (sameLine ??= formatSetting(document, 'braces', 'keep') === 'k&r'),
    };
  };

  const escapeSnippet = (snippet: string): string => snippet.replace(/[$}\\]/g, '\\$&');

  const completionItem = (ctx: CompletionContext, completion: Completion): vscode.CompletionItem => {
    const kind = completion.snippet !== undefined ? vscode.CompletionItemKind.Snippet : KINDS[completion.kind][1];
    const cut = completion.importEdit && completion.detail ? completion.detail.lastIndexOf('\\') : -1;
    const label: string | vscode.CompletionItemLabel = cut > 0
      ? { label: completion.label, description: completion.detail!.slice(0, cut) }
      : completion.label;
    const item = new vscode.CompletionItem(label, kind);
    item.detail = completion.detail;
    if (completion.snippet !== undefined) {
      item.sortText = `z_${completion.label}`;
    }
    const { sym, detailOf } = completion;
    if (sym) {
      chosen.set(item, () => {
        const docs = documentation(service.docsOf(sym));
        // PHP's own names are explained in its manual, as their hovers say.
        const page = workspace.isStub(sym.uri) ? manualPage(sym) : undefined;
        if (page) {
          docs.appendMarkdown(`${docs.value ? '\n\n' : ''}[${vscode.l10n.t('PHP manual')}](${page})`);
        }
        item.documentation = docs.value ? docs : undefined;
      });
    } else if (detailOf) {
      chosen.set(item, () => {
        item.detail = detailOf();
      });
    }
    item.range = ctx.range;
    item.tags = completion.deprecated ? [vscode.CompletionItemTag.Deprecated] : undefined;
    const text = completion.insert ?? completion.label;
    // A method's braces go where the brace style puts them, when nothing follows on the line to collide with them.
    if (completion.snippet !== undefined) {
      item.insertText = new vscode.SnippetString(completion.snippet);
    } else if (completion.body !== undefined && ctx.atLineEnd) {
      item.insertText = new vscode.SnippetString(`${escapeSnippet(text)}${ctx.sameLineBraces() ? ' {' : '\n{'}\n\t${completion.body ? `${escapeSnippet(completion.body)}$0` : '$0'}\n}`);
    } else if (completion.call === 'args' && !ctx.followedByParen) {
      item.insertText = new vscode.SnippetString(`${escapeSnippet(text)}($0)`);
      item.command = { command: 'editor.action.triggerParameterHints', title: vscode.l10n.t('Show parameters') };
    } else {
      item.insertText = completion.call === 'none' && !ctx.followedByParen ? `${text}()` : text;
    }
    // The editor filters on what was typed: a qualified name matches the full name, a short one the label.
    item.filterText = ctx.qualifiedWord ? text : completion.label;
    const extraEdits: vscode.TextEdit[] = [];
    if (completion.importEdit) {
      extraEdits.push(vscode.TextEdit.insert(ctx.document.positionAt(completion.importEdit.offset), completion.importEdit.text));
    }
    if (completion.edits) {
      for (const edit of completion.edits) {
        extraEdits.push(vscode.TextEdit.replace(new vscode.Range(ctx.document.positionAt(edit.start), ctx.document.positionAt(edit.end)), edit.text));
      }
    }
    if (extraEdits.length > 0) {
      item.additionalTextEdits = extraEdits;
    }
    return item;
  };

  const shortType = (type: string): string =>
    type.replace(/(^|[|&(<,\s?])\\(?:[A-Za-z_\x80-\xff][A-Za-z0-9_\x80-\xff]*\\)*/g, '$1');

  const symbolDetail = (sym: Sym): string => {
    if (sym.kind === 'function' || sym.kind === 'method') {
      const params = (sym.params ?? []).map((p) => `${p.type ? `${shortType(p.type)} ` : ''}${p.byRef ? '&' : ''}${p.variadic ? '...' : ''}${p.name}`).join(', ');
      return `(${params})${sym.type ? `: ${shortType(sym.type)}` : ''}`;
    }
    if (sym.kind === 'property') {
      return sym.type ? shortType(sym.type) : '';
    }
    if (sym.kind === 'const' || sym.kind === 'classConst' || sym.kind === 'case') {
      if (sym.type && sym.value !== undefined) {
        return `${shortType(sym.type)} = ${sym.value}`;
      }
      if (sym.value !== undefined) {
        return `= ${sym.value}`;
      }
      return sym.type ? shortType(sym.type) : '';
    }
    const parts: string[] = [];
    if (sym.extends?.length) {
      parts.push(`extends ${sym.extends.map((e) => e.slice(e.lastIndexOf('\\') + 1)).join(', ')}`);
    }
    if (sym.implements?.length) {
      parts.push(`implements ${sym.implements.map((e) => e.slice(e.lastIndexOf('\\') + 1)).join(', ')}`);
    }
    if (parts.length === 0 && sym.modifiers.length > 0) {
      parts.push(sym.modifiers.join(' '));
    }
    return parts.join(' ');
  };

  const documentSymbol = (doc: Doc, sym: Sym): vscode.DocumentSymbol => {
    const made = new vscode.DocumentSymbol(sym.name, symbolDetail(sym), KINDS[sym.kind][0], rangeOf(doc, sym), rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd }));
    if (sym.deprecated) {
      made.tags = [vscode.SymbolTag.Deprecated];
    }
    // Members a class only documents have no place of their own in the file, and one still being typed has no name yet.
    made.children = (sym.members ?? []).filter((member) => member.nameStart !== sym.nameStart && member.name !== '').map((member) => documentSymbol(doc, member));
    return made;
  };

  const diagnostics = vscode.languages.createDiagnosticCollection('openphp');
  const timers = new Map<string, NodeJS.Timeout>();
  // The namespace composer.json gives each folder and the PHP version it is for, read once and again when a
  // composer.json or the setting changes.
  const folders = new Map<string, Promise<unknown>>();
  const foldersSettled = new Set<string>();
  const autoloaded = new Map<string, string | undefined>();
  const owned = new Map<string, ((fqn: string) => boolean) | undefined>();
  const versions = new Map<string, string | undefined>();
  const versionSources = new Map<string, string | undefined>();
  // The text that puts a problem right, for the quick fix the light bulb shows on it.
  const replacements = new WeakMap<vscode.Diagnostic, string>();
  // The name a file should have, for the quick fix that renames it.
  const fileNames = new WeakMap<vscode.Diagnostic, string>();
  // A fix whose edit takes a search of the project, worked out when it is chosen.
  const resolving = new WeakMap<vscode.CodeAction, () => Promise<vscode.WorkspaceEdit>>();
  /** Reads the namespace and PHP version of a file's folder once; settles when they are known. */
  const readFolder = (uri: vscode.Uri): Promise<unknown> => {
    const folder = vscode.Uri.joinPath(uri, '..').toString();
    if (uri.scheme === 'file' && !folders.has(folder)) {
      const at = vscode.Uri.parse(folder);
      const configured = vscode.workspace.getConfiguration('openphp.php', at).get<string>('version', '').trim();
      folders.set(folder, Promise.all([namespaceOf(at).catch(() => undefined), phpVersionOf(at).catch(() => undefined), autoloadsOf(at).catch(() => undefined)]).then(([namespace, version, own]) => {
        autoloaded.set(folder, namespace);
        owned.set(folder, own);
        versions.set(folder, version);
        versionSources.set(folder, version ? (configured ? 'openphp.php.version' : 'composer.json') : undefined);
        foldersSettled.add(folder);
      }));
    }
    return folders.get(folder) ?? Promise.resolve();
  };
  const diagnosticExcludes = new Map<string, RegExp[]>();
  /** Whether a file's problems are shown at all: editable scheme, setting is on, and `openphp.diagnostics.exclude` does not leave it out. */
  const diagnosed = (uri: vscode.Uri): boolean => {
    if (!workspace.isEditable(uri)) {
      return false;
    }
    const config = vscode.workspace.getConfiguration('openphp.diagnostics', uri);
    if (!config.get('enable', true)) {
      return false;
    }
    const globs = config.get<string[]>('exclude', []);
    const key = globs.join('\n');
    let compiled = diagnosticExcludes.get(key);
    if (!compiled) {
      diagnosticExcludes.set(key, compiled = globs.map(globToRegExp));
    }
    return !matchesAny(vscode.workspace.asRelativePath(uri, false), compiled);
  };
  let disposed = false;
  const checkNow = (document: vscode.TextDocument): void => {
    if (disposed || document.languageId !== 'php') {
      return;
    }
    const folder = vscode.Uri.joinPath(document.uri, '..').toString();
    if (document.uri.scheme === 'file' && !foldersSettled.has(folder)) {
      void readFolder(document.uri).then(() => !disposed && !document.isClosed && checkNow(document));
    }
    const key = document.uri.toString();
    clearTimeout(timers.get(key));
    timers.delete(key);
    if (document.isClosed || !diagnosed(document.uri) || (document.uri.scheme === 'file' && !existsSync(document.uri.fsPath))) {
      diagnostics.delete(document.uri);
      fromDisk.delete(key);
      return;
    }
    diagnostics.set(document.uri, diagnose(workspace.doc(document), document.uri));
  };
  const check = (document: vscode.TextDocument): void => {
    if (disposed || document.languageId !== 'php') {
      return;
    }
    const folder = vscode.Uri.joinPath(document.uri, '..').toString();
    if (document.uri.scheme === 'file' && !folders.has(folder)) {
      void readFolder(document.uri).then(() => !disposed && check(document));
    }
    const key = document.uri.toString();
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => {
      timers.delete(key);
      checkNow(document);
    }, DIAGNOSTIC_DELAY_MS));
  };
  /** The problems of a parsed file, as the editor shows them. */
  const diagnose = (doc: Doc, uri: vscode.Uri): vscode.Diagnostic[] => {
    const key = uri.toString();
    const folder = vscode.Uri.joinPath(uri, '..').toString();
    const config = vscode.workspace.getConfiguration('openphp.diagnostics', uri);
    const diagnostic = (span: Span, message: string, severity: vscode.DiagnosticSeverity, code?: string, tag?: vscode.DiagnosticTag): vscode.Diagnostic => {
      const made = new vscode.Diagnostic(rangeOf(doc, span), message, severity);
      made.source = 'OpenPHP';
      made.code = code;
      made.tags = tag === undefined ? undefined : [tag];
      return made;
    };
    // A name is only known to be missing once every file has been read.
    // A stub is generated and never run. PHP reports `exit`, `die` and `clone` as functions, and no file may declare those.
    const stub = workspace.isFixed(key);
    const problems = config.get('problems', true) && !stub
      ? runChecks(service, doc, {
        undefinedNames: workspace.indexed && !workspace.indexing && config.get('undefinedSymbols', true),
        builtin: (uri) => workspace.isStub(uri),
        autoloadNamespace: autoloaded.get(folder),
        autoloads: owned.get(folder),
        phpVersion: versions.get(folder),
        phpVersionSource: versionSources.get(folder),
      }) : [];
    // What PHP's compiler refuses in a file that parses. It knows what a built-in function takes and what a
    // built-in constant holds, so the stubs are asked. A deprecated constant is one PHP leaves by its name.
    const builtin = (table: 'function' | 'const' | 'class', name: string): Sym | undefined => index.lookup(table, name).find((sym) => workspace.isStub(sym.uri));
    // How two of PHP's own classes stand to each other is said only where no file of the project declares either again.
    const native = (name: string, of?: string): boolean | undefined => {
      if (of === undefined || !builtin('class', name) || !builtin('class', of)) {
        return builtin('class', name) !== undefined;
      }
      const above = index.hierarchy(name);
      return above.every((cls) => workspace.isStub(cls.uri) && index.lookup('class', cls.fqn).length === 1) ? above.includes(builtin('class', of)!) : undefined;
    };
    const { errors, deprecations } = stub || doc.errors.length > 0 ? { errors: doc.errors, deprecations: [] }
      : compile(doc.program, doc.src, (name) => builtin('function', name)?.params,
        (name) => (builtin('const', name)?.deprecated ? undefined : builtin('const', name)?.value), native);
    // `openphp.diagnostics.severity` sets a problem's severity by its code, or turns it off. Syntax errors keep theirs.
    const chosen = config.get<Record<string, string>>('severity', {});
    // A `// openphp-ignore` comment silences what is reported on its line.
    const reported = unsilenced(doc.src, [
      ...deprecations.map((item) => ({ ...item, code: 'deprecated', severity: 'hint' as const, tag: 'deprecated' as const })),
      ...problems,
    ]).filter((problem) => chosen[problem.code] !== 'off');
    return stub ? [] : [
      ...errors.map((error) => diagnostic(error, error.message, vscode.DiagnosticSeverity.Error)),
      ...reported.map((problem) => {
        const made = diagnostic(problem, problem.message, SEVERITIES[chosen[problem.code] as keyof typeof SEVERITIES] ?? SEVERITIES[problem.severity],
          problem.code, problem.tag && TAGS[problem.tag]);
        if ('replacement' in problem && problem.replacement !== undefined) {
          replacements.set(made, problem.replacement);
        }
        if ('fileName' in problem && problem.fileName !== undefined) {
          fileNames.set(made, problem.fileName);
        }
        if ('related' in problem && problem.related && problem.related.length > 0) {
          const info: vscode.DiagnosticRelatedInformation[] = [];
          for (const rel of problem.related) {
            const relRange = rel.uri === key ? rangeOf(doc, rel) : workspace.rangeAt(rel.uri, rel);
            if (relRange) {
              info.push(new vscode.DiagnosticRelatedInformation(new vscode.Location(vscode.Uri.parse(rel.uri), relRange), rel.message));
            }
          }
          if (info.length > 0) {
            made.relatedInformation = info;
          }
        }
        return made;
      }),
    ];
  };

  // With `openphp.diagnostics.scope` set to `workspace`, every indexed file's problems are shown, not only open
  // files'. The files on disk are checked in the background, a batch at a time, and again after files change;
  // a newer run stops an older one.
  const fromDisk = new Set<string>();
  let run = 0;
  let rerun: NodeJS.Timeout | undefined;
  const checkWorkspace = async (): Promise<void> => {
    const mine = ++run;
    const wide = vscode.workspace.getConfiguration('openphp.diagnostics').get<string>('scope', 'open') === 'workspace';
    const open = new Set(vscode.workspace.textDocuments.map((document) => document.uri.toString()));
    if (!wide) {
      fromDisk.forEach((key) => !open.has(key) && diagnostics.delete(vscode.Uri.parse(key)));
      fromDisk.clear();
      return;
    }
    await workspace.ready;
    if (disposed || mine !== run) {
      return;
    }
    const keys = [...index.files.keys()].filter((key) => !workspace.isFixed(key) && !open.has(key));
    for (const key of [...fromDisk].filter((key) => !index.files.has(key))) {
      diagnostics.delete(vscode.Uri.parse(key));
      fromDisk.delete(key);
    }
    for (const [existing] of diagnostics) {
      if (existing.scheme === 'file' && !existsSync(existing.fsPath)) {
        diagnostics.delete(existing);
        fromDisk.delete(existing.toString());
      }
    }
    let since = Date.now();
    for (let i = 0; i < keys.length; i++) {
      const uri = vscode.Uri.parse(keys[i]);
      if (uri.scheme !== 'file' || !diagnosed(uri)) {
        if (fromDisk.delete(keys[i])) {
          diagnostics.delete(uri);
        }
        continue;
      }
      await readFolder(uri);
      const doc = await workspace.docAt(keys[i], false);
      if (mine !== run) {
        return;
      }
      if (!doc) {
        fromDisk.delete(keys[i]);
        diagnostics.delete(uri);
        continue;
      }
      if (!vscode.workspace.textDocuments.some((document) => document.uri.toString() === keys[i])) {
        diagnostics.set(uri, diagnose(doc, uri));
        fromDisk.add(keys[i]);
      }
      // The editor stays responsive: other work runs whenever a frame's worth of checking has been done.
      if (Date.now() - since > WORKSPACE_CHECK_SLICE_MS) {
        await new Promise((resolve) => setImmediate(resolve));
        if (disposed || mine !== run) {
          return;
        }
        since = Date.now();
      }
    }
  };
  const checkWorkspaceSoon = (): void => {
    if (disposed) {
      return;
    }
    clearTimeout(rerun);
    rerun = setTimeout(() => void checkWorkspace().catch(() => undefined), WORKSPACE_CHECK_DELAY_MS);
  };
  // What one file reports depends on the others: a class it uses may have just been declared, renamed or removed.
  const checkAll = (): void => vscode.workspace.textDocuments.forEach(check);
  checkAll();
  checkWorkspaceSoon();
  const lensesChanged = new vscode.EventEmitter<void>();
  const inlayHintsChanged = new vscode.EventEmitter<void>();
  const manifests = vscode.workspace.createFileSystemWatcher('**/composer.json');
  const reread = (): void => {
    clearComposerCache();
    folders.clear();
    foldersSettled.clear();
    autoloaded.clear();
    owned.clear();
    versions.clear();
    versionSources.clear();
    checkAll();
    checkWorkspaceSoon();
  };

  const clearTree = (uri: vscode.Uri): void => {
    const target = uriKey(uri.toString());
    const prefix = `${target}/`;
    if (timers.size > 0) {
      for (const [key, timer] of [...timers]) {
        const norm = uriKey(key);
        if (norm === target || norm.startsWith(prefix)) {
          clearTimeout(timer);
          timers.delete(key);
        }
      }
    }
    if (fromDisk.size > 0) {
      for (const key of [...fromDisk]) {
        const norm = uriKey(key);
        if (norm === target || norm.startsWith(prefix)) {
          fromDisk.delete(key);
        }
      }
    }
    if (folders.size > 0) {
      for (const key of [...folders.keys()]) {
        const norm = uriKey(key);
        if (norm === target || norm.startsWith(prefix)) {
          folders.delete(key);
          foldersSettled.delete(key);
          autoloaded.delete(key);
          owned.delete(key);
          versions.delete(key);
          versionSources.delete(key);
        }
      }
    }
    for (const [existing] of diagnostics) {
      const norm = uriKey(existing.toString());
      if (norm === target || norm.startsWith(prefix)) {
        diagnostics.delete(existing);
      }
    }
  };

  const diagnoseFile = async (uri: vscode.Uri, flush = true): Promise<vscode.Diagnostic[]> => {
    if (flush) {
      workspace.flush();
    }
    const open = vscode.workspace.textDocuments.find((d) => d.uri.toString() === uri.toString());
    if (open ? open.languageId !== 'php' : !/\.php$/i.test(uri.path)) {
      return [];
    }
    await readFolder(uri);
    const doc = await workspace.docAt(uri.toString(), false);
    if (!doc) {
      return [];
    }
    return diagnose(doc, uri);
  };

  const formatDocument = (document: vscode.TextDocument, token?: vscode.CancellationToken): Promise<vscode.TextEdit[]> => {
    const editorCfg = vscode.workspace.getConfiguration('editor', document.uri);
    const tabSize = editorCfg.get<number>('tabSize', 4);
    const insertSpaces = editorCfg.get<boolean>('insertSpaces', true);
    return formatEdits(document, { tabSize, insertSpaces }, undefined, false, token);
  };

  return {
    diagnoseFile,
    isDiagnosed: diagnosed,
    formatDocument,
    disposables: [
    diagnostics,
    manifests,
    manifests.onDidChange(reread),
    manifests.onDidCreate(reread),
    manifests.onDidDelete(reread),
    workspace.onDidDeletePath(clearTree),
    lensesChanged,
    inlayHintsChanged,
    workspace.onDidChange(() => {
      lensesChanged.fire();
      inlayHintsChanged.fire();
    }),
    vscode.workspace.onDidOpenTextDocument(check),
    vscode.workspace.onDidChangeTextDocument((event) => (event.document.languageId === 'php' ? check(event.document) : undefined)),
    // Flush diagnostics immediately on save so multi-file agent edits see fresh problems without debounce lag.
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.languageId === 'php') {
        checkNow(document);
      }
    }),
    // Other open documents and workspace diagnostics are re-checked (debounced) when declarations change.
    workspace.onDidChangeDeclarations((changedUri) => {
      lensesChanged.fire();
      for (const document of vscode.workspace.textDocuments) {
        if (document.uri.toString() !== changedUri) {
          check(document);
        }
      }
      checkWorkspaceSoon();
    }),
    // Clear diagnostics immediately when files or folders are renamed or deleted.
    vscode.workspace.onDidDeleteFiles((event) => event.files.forEach(clearTree)),
    vscode.workspace.onDidRenameFiles((event) => event.files.forEach(({ oldUri }) => clearTree(oldUri))),
    vscode.workspace.onDidChangeWorkspaceFolders((event) => {
      for (const removed of event.removed) {
        clearTree(removed.uri);
      }
    }),
    // A closed file keeps its problems only when the whole workspace is checked, from what is on disk.
    vscode.workspace.onDidCloseTextDocument((document) => {
      const key = document.uri.toString();
      clearTimeout(timers.get(key));
      timers.delete(key);
      diagnostics.delete(document.uri);
      checkWorkspaceSoon();
    }),
    workspace.onDidChange(checkAll),
    workspace.onDidChange(checkWorkspaceSoon),
    {
      dispose: () => {
        disposed = true;
        run++;
        clearTimeout(rerun);
        timers.forEach(clearTimeout);
        timers.clear();
        folders.clear();
        foldersSettled.clear();
        autoloaded.clear();
        owned.clear();
        versions.clear();
        versionSources.clear();
        diagnosticExcludes.clear();
      },
    },
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('openphp.diagnostics.exclude')) {
        diagnosticExcludes.clear();
      }
      if (event.affectsConfiguration('openphp.php.version')) {
        reread();
      } else if (event.affectsConfiguration('openphp.diagnostics')) {
        checkAll();
        checkWorkspaceSoon();
      }
      if (event.affectsConfiguration('openphp.codeLens')) {
        lensesChanged.fire();
      }
      if (event.affectsConfiguration('openphp.inlayHints')) {
        inlayHintsChanged.fire();
      }
    }),

    vscode.languages.registerCodeActionsProvider(SELECTOR, {
      async provideCodeActions(document, range, context) {
        const doc = workspace.doc(document);
        const span = { start: document.offsetAt(range.start), end: document.offsetAt(range.end) };
        // Fix All, and `source.fixAll` in `editor.codeActionsOnSave`, ask for this alone.
        if (context.only && vscode.CodeActionKind.SourceFixAll.contains(context.only)) {
          const edits = fixAll(doc);
          const made = new vscode.CodeAction(vscode.l10n.t('Fix all: remove unused imports'), FIX_ALL);
          made.edit = new vscode.WorkspaceEdit();
          made.edit.set(document.uri, edits.map((edit) => vscode.TextEdit.replace(rangeOf(doc, edit), edit.text)));
          return edits.length > 0 ? [made] : [];
        }
        // `source.addMissingImports` imports every unambiguous missing class in the file.
        if (context.only && ADD_MISSING_IMPORTS.contains(context.only)) {
          const missing = importMissingClasses(service, doc, 1);
          if (!missing) {
            return [];
          }
          const made = new vscode.CodeAction(missing.title, ADD_MISSING_IMPORTS);
          made.edit = new vscode.WorkspaceEdit();
          made.edit.set(document.uri, missing.edits.map((edit) => vscode.TextEdit.replace(rangeOf(doc, edit), edit.text)));
          return [made];
        }
        // A problem that says what it should read gets a fix that writes that.
        const replacing = context.diagnostics.flatMap((diagnostic) => {
          const text = replacements.get(diagnostic);
          const fileName = fileNames.get(diagnostic);
          if (text === undefined && fileName === undefined) {
            return [];
          }
          const made = new vscode.CodeAction(text === undefined ? vscode.l10n.t('Rename the file to {0}', fileName!) : vscode.l10n.t('Change to {0}', text), vscode.CodeActionKind.QuickFix);
          const edit = new vscode.WorkspaceEdit();
          if (text === undefined) {
            edit.renameFile(document.uri, vscode.Uri.joinPath(document.uri, '..', fileName!), { overwrite: false });
          } else {
            edit.replace(document.uri, diagnostic.range, text);
          }
          if (text !== undefined && diagnostic.code === 'psr4') {
            // A namespace put right takes the files that name the class with it, where they can follow.
            resolving.set(made, async () => (await namespaceFix(workspace, document.uri, text)) ?? edit);
          } else {
            made.edit = edit;
          }
          made.diagnostics = [diagnostic];
          made.isPreferred = true;
          return [made];
        });
        // Any coded OpenPHP diagnostic or external analyzer diagnostic (PHPStan, Psalm, PHPCS) can be ignored on its line.
        const silencing = context.diagnostics.flatMap((diagnostic) => {
          const code = typeof diagnostic.code === 'string' ? diagnostic.code : undefined;
          let comment: string | undefined;
          let title: string | undefined;
          if (diagnostic.source === 'OpenPHP' && code) {
            comment = `// openphp-ignore-next-line ${code}`;
            title = vscode.l10n.t("Ignore '{0}' on this line", code);
          } else if (diagnostic.source === 'PHPStan') {
            comment = code ? `/** @phpstan-ignore ${code} */` : '// @phpstan-ignore-next-line';
            title = code ? vscode.l10n.t("Ignore PHPStan '{0}' on this line", code) : vscode.l10n.t('Ignore PHPStan error on this line');
          } else if (diagnostic.source === 'Psalm' && code) {
            comment = `/** @psalm-suppress ${code} */`;
            title = vscode.l10n.t("Suppress Psalm '{0}' on this line", code);
          } else if (diagnostic.source === 'PHP_CodeSniffer' && code) {
            comment = `// phpcs:ignore ${code}`;
            title = vscode.l10n.t("Ignore PHP_CodeSniffer '{0}' on this line", code);
          }
          if (!comment || !title) {
            return [];
          }
          const line = document.lineAt(diagnostic.range.start.line);
          const made = new vscode.CodeAction(title, vscode.CodeActionKind.QuickFix);
          made.edit = new vscode.WorkspaceEdit();
          made.edit.insert(document.uri, line.range.start, `${line.text.slice(0, line.firstNonWhitespaceCharacterIndex)}${comment}\n`);
          made.diagnostics = [diagnostic];
          return [made];
        });
        // A guess at a misspelt name is offered only on the problem it answers.
        const reported = (action: { fixes?: string }): boolean => context.diagnostics.some((diagnostic) => diagnostic.source === 'OpenPHP' && diagnostic.code === action.fixes);
        const offered = (await actions(service, doc, span, (uri) => workspace.docAt(uri))).filter((action) => !action.guess || reported(action));
        // A class to be written goes where composer.json's PSR-4 map puts it, and is not offered where no map holds it.
        const placed = new Map<(typeof offered)[number], vscode.Uri>();
        for (const action of offered) {
          const file = action.declares && await classFileOf(vscode.Uri.joinPath(document.uri, '..'), action.declares.fqn);
          if (file) {
            placed.set(action, file);
          }
        }
        const extra: vscode.CodeAction[] = [];
        // Surface Change Signature in the Refactor menu when the cursor is on a project function or method.
        if (!context.only || context.only.intersects(vscode.CodeActionKind.RefactorRewrite)) {
          const resolved = service.resolveAt(doc, span.start);
          const targetSym = resolved?.syms.length === 1 && (resolved.syms[0].kind === 'function' || resolved.syms[0].kind === 'method') ? resolved.syms[0] : undefined;
          if (targetSym && !workspace.isFixed(targetSym.uri) && !targetSym.generated) {
            const change = new vscode.CodeAction(vscode.l10n.t('Change signature...'), vscode.CodeActionKind.RefactorRewrite);
            change.command = { command: 'openphp.changeSignature', title: change.title };
            extra.push(change);
          }
        }
        // Offer file-wide "Import missing classes" in the Source Action menu without scanning the whole index on every cursor move.
        if (context.only?.intersects(vscode.CodeActionKind.Source) && !offered.some((action) => action.wholeFile && action.fixes === 'undefined-class')) {
          const missing = importMissingClasses(service, doc, 1);
          if (missing) {
            const made = new vscode.CodeAction(missing.title, ADD_MISSING_IMPORTS);
            made.edit = new vscode.WorkspaceEdit();
            made.edit.set(document.uri, missing.edits.map((edit) => vscode.TextEdit.replace(rangeOf(doc, edit), edit.text)));
            extra.push(made);
          }
        }
        return [...replacing, ...offered.filter((action) => !action.declares || placed.has(action)).map((action) => {
          const kind = action.organize ? vscode.CodeActionKind.SourceOrganizeImports : action.refactor === 'extract' ? vscode.CodeActionKind.RefactorExtract
            : action.refactor === 'inline' ? vscode.CodeActionKind.RefactorInline
            : action.refactor ? vscode.CodeActionKind.RefactorRewrite
            : action.wholeFile && !action.fixes ? REMOVE_UNUSED : vscode.CodeActionKind.QuickFix;
          const made = new vscode.CodeAction(action.title, kind);
          made.edit = new vscode.WorkspaceEdit();
          if (action.created) {
            // An empty file, then its text: a file's contents in the edit itself are refused when the edit is applied.
            const created = vscode.Uri.joinPath(document.uri, '..', action.created.name);
            made.edit.createFile(created);
            made.edit.insert(created, new vscode.Position(0, 0), action.created.text);
            made.command = { command: 'openphp.openCreated', title: made.title, arguments: [created] };
          }
          const file = placed.get(action);
          if (action.declares && file) {
            const cut = action.declares.fqn.lastIndexOf('\\');
            made.edit.createFile(file);
            made.edit.insert(file, new vscode.Position(0, 0), classSource(action.declares.kind, action.declares.fqn.slice(cut + 1), cut < 0 ? undefined : action.declares.fqn.slice(0, cut)));
            made.command = { command: 'openphp.openCreated', title: made.title, arguments: [file] };
          }
          for (const edit of action.edits) {
            made.edit.replace(document.uri, rangeOf(doc, edit), edit.text);
          }
          made.diagnostics = context.diagnostics.filter((diagnostic) => diagnostic.source === 'OpenPHP' && diagnostic.code === action.fixes);
          made.isPreferred = action.preferred;
          if (!made.command && action.renameAt !== undefined) {
            made.command = { command: 'openphp.renameAt', title: made.title, arguments: [document.uri, action.renameAt] };
          }
          return made;
        }), ...extra, ...silencing];
      },
      async resolveCodeAction(action) {
        action.edit ??= await resolving.get(action)?.();
        return action;
      },
    }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix, vscode.CodeActionKind.RefactorRewrite, vscode.CodeActionKind.RefactorExtract, vscode.CodeActionKind.RefactorInline, REMOVE_UNUSED, ADD_MISSING_IMPORTS, vscode.CodeActionKind.SourceOrganizeImports, FIX_ALL] }),

    vscode.languages.registerCompletionItemProvider(WITH_BLADE, {
      provideCompletionItems(document, position) {
        if (inBladeHtml(document, position)) {
          return undefined;
        }
        const [doc, offset] = offsetOf(document, position);
        // In the name of a hook, the hooks the workspace fires; in a route's or a binding's, those it declares. A route or
        // binding being declared is a new name.
        const key = keyAt(doc.info.keys, offset);
        if (key?.kind === 'route' && routesYielded(document)) {
          return undefined;
        }
        if (key) {
          const range = new vscode.Range(document.positionAt(key.start), document.positionAt(key.end));
          return key.kind !== 'hook' && key.kind !== 'event' && key.declares ? [] : index.definedKeys(key.kind).map((name) => {
            const item = new vscode.CompletionItem(name, key.kind === 'hook' || key.kind === 'event' ? vscode.CompletionItemKind.Event : vscode.CompletionItemKind.Reference);
            item.range = range;
            item.detail = key.kind === 'hook' ? vscode.l10n.t('hook')
              : key.kind === 'event' ? vscode.l10n.t('event')
                : keyDetail(index.keys(key.kind, name).filter(({ use }) => use.declares))
                  ?? (key.kind === 'route' ? vscode.l10n.t('route') : key.kind === 'gate' ? vscode.l10n.t('gate') : vscode.l10n.t('binding'));
            chosen.set(item, () => {
              item.documentation = keyText(key.kind, name);
            });
            return item;
          });
        }
        const ctx = completionContext(document, position);
        const items = service.complete(doc, offset, versions.get(vscode.Uri.joinPath(document.uri, '..').toString())).map((completion) => completionItem(ctx, completion));
        // A long list was cut short, so the editor asks again as more is typed.
        return new vscode.CompletionList(items, items.length >= 200);
      },
      // The documentation of the item chosen in the list, worked out for that one item.
      resolveCompletionItem(item) {
        chosen.get(item)?.();
        return item;
      },
    }, '>', ':', '$', '\\', '\'', '"', '.', '@'),

    // `/**` above a declaration offers its doc comment: a summary to type, and the parameters, return type and throws it has.
    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      provideCompletionItems(document, position) {
        const line = document.lineAt(position.line).text;
        const before = /\/\*\*$/.exec(line.slice(0, position.character));
        const after = /^\s*(\*\/)?\s*$/.exec(line.slice(position.character));
        if (!before || !after) {
          return undefined;
        }
        // Unless the editor closed the comment as it was typed, the rest of the file is inside it, so it is read as if closed.
        const lineEnd = document.offsetAt(new vscode.Position(position.line, line.length));
        const doc = after[1] ? workspace.doc(document) : openDoc(document.uri.toString(), `${document.getText().slice(0, lineEnd)} */${document.getText().slice(lineEnd)}`);
        const template = docTemplate(doc, after[1] ? lineEnd : lineEnd + 3);
        if (!template) {
          return undefined;
        }
        const escape = (text: string): string => text.replace(/[$}\\]/g, '\\$&');
        let stop = 1;
        const tags = [
          ...template.params.map((param) => `@param ${param.type ? escape(param.type) : `\${${++stop}:mixed}`} ${escape(param.name)}`),
          ...(template.returns ? [`@return ${escape(template.returns)}`] : []),
          ...template.throws.map((name) => `@throws ${escape(name)}`),
        ];
        const body = ['/**', ' * ${1}', ...(tags.length ? [' *', ...tags.map((tag) => ` * ${tag}`)] : []), ' */'].join('\n');
        const description = ({
          function: vscode.l10n.t('Doc comment for this function'), class: vscode.l10n.t('Doc comment for this class'),
          property: vscode.l10n.t('Doc comment for this property'), const: vscode.l10n.t('Doc comment for this constant'),
        } as Record<string, string>)[template.kind] ?? vscode.l10n.t('Doc comment');
        const item = new vscode.CompletionItem({ label: '/** */', description }, vscode.CompletionItemKind.Snippet);
        item.insertText = new vscode.SnippetString(body);
        item.range = new vscode.Range(position.line, position.character - 3, position.line, line.length);
        item.filterText = '/**';
        item.sortText = '\0';
        item.preselect = true;
        return [item];
      },
    }, '*'),

    // The HTML around the PHP is the editor's to answer for: the same positions are asked of an HTML copy of the file.
    htmlChanged,
    vscode.workspace.registerTextDocumentContentProvider(HTML_SCHEME, { onDidChange: htmlChanged.event, provideTextDocumentContent: (uri) => htmlText.get(uri.toString()) ?? '' }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      htmlText.delete(htmlUri(document).toString());
      htmlText.delete(vscode.Uri.from({ scheme: HTML_SCHEME, path: `/${encodeURIComponent(document.uri.toString())}.format.html` }).toString());
    }),
    vscode.languages.registerCompletionItemProvider(WITH_BLADE, {
      async provideCompletionItems(document, position, _token, context) {
        const uri = await htmlAt(document, position);
        return uri && vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', uri, position, context.triggerCharacter);
      },
    }, '<', '/', '"', '=', '.', ':'),
    vscode.languages.registerHoverProvider(WITH_BLADE, {
      async provideHover(document, position) {
        const uri = await htmlAt(document, position);
        return uri && (await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', uri, position))[0];
      },
    }),
    vscode.languages.registerLinkedEditingRangeProvider(WITH_BLADE, {
      async provideLinkedEditingRanges(document, position) {
        const uri = await htmlAt(document, position);
        return uri && vscode.commands.executeCommand<vscode.LinkedEditingRanges>('vscode.executeLinkedEditingRangeProvider', uri, position);
      },
    }),

    vscode.languages.registerHoverProvider(WITH_BLADE, {
      provideHover(document, position) {
        if (inBladeHtml(document, position)) {
          return undefined;
        }
        const [doc, offset] = offsetOf(document, position);
        const key = keyIn(doc, offset);
        if (key?.kind === 'route' && routesYielded(document)) {
          return undefined;
        }
        if (key) {
          return new vscode.Hover(keyText(key.kind, key.name), rangeOf(doc, key));
        }
        const hover = service.hover(doc, offset);
        if (!hover) {
          return undefined;
        }
        // The editor's PHP grammar colours nothing before `<?php`; the manifest's openphp-code grammar starts in PHP.
        const text = documentation(hover.docs, new vscode.MarkdownString().appendCodeblock(hover.code, 'openphp-code'));
        // PHP's own functions and classes are explained in its manual.
        const page = hover.sym && workspace.isStub(hover.sym.uri) ? manualPage(hover.sym) : undefined;
        if (page) {
          text.appendMarkdown(`\n\n[${vscode.l10n.t('PHP manual')}](${page})`);
        }
        return new vscode.Hover(text, rangeOf(doc, hover.span));
      },
    }),

    vscode.languages.registerSignatureHelpProvider(WITH_BLADE, {
      provideSignatureHelp(document, position) {
        if (inBladeHtml(document, position)) {
          return undefined;
        }
        const signature = service.signature(...offsetOf(document, position));
        if (!signature) {
          return undefined;
        }
        const info = new vscode.SignatureInformation(signature.label, documentation(signature.docs, undefined, false));
        const words = signature.docs.notes?.params;
        // Each parameter by where it is in the label, which starts with the return type: a search for its text could stop there.
        let from = signature.label.indexOf('(') + 1;
        info.parameters = signature.params.map((label, at) => {
          const start = signature.label.indexOf(label, from);
          from = start + label.length;
          return new vscode.ParameterInformation([start, start + label.length], words?.[signature.names[at]]
            ? new vscode.MarkdownString(`\`${signature.names[at]}\` ${prose(words[signature.names[at]])}`) : undefined);
        });
        const help = new vscode.SignatureHelp();
        help.signatures = [info];
        help.activeParameter = signature.active;
        return help;
      },
    }, '(', ',', ':'),

    vscode.languages.registerDefinitionProvider(WITH_BLADE, {
      async provideDefinition(document, position) {
        if (inBladeHtml(document, position)) {
          return undefined;
        }
        const [doc, offset] = offsetOf(document, position);
        // A hook is defined where it is fired, a route where it is declared.
        const key = keyIn(doc, offset);
        if (key?.kind === 'route' && routesYielded(document)) {
          return undefined;
        }
        if (key) {
          return keyLocations(key, true);
        }
        const target = service.resolveAt(doc, offset);
        if (target?.variable) {
          // A variable has no declaration: its first appearance in the function stands in for one.
          const [first] = service.references(doc, target);
          return first && new vscode.Location(document.uri, rangeOf(doc, first));
        }
        return (await Promise.all((target?.syms ?? []).map(locationOf))).filter((location) => location !== undefined);
      },
    }),

    vscode.languages.registerImplementationProvider(SELECTOR, {
      async provideImplementation(document, position) {
        return (await Promise.all(service.implementations(...offsetOf(document, position)).map(locationOf))).filter((location) => location !== undefined);
      },
    }),

    vscode.languages.registerTypeHierarchyProvider(SELECTOR, {
      async prepareTypeHierarchy(document, position) {
        const syms = service.resolveAt(...offsetOf(document, position))?.syms.filter((sym) => sym.members && !sym.container) ?? [];
        return (await Promise.all(syms.map(hierarchyItem))).filter((item) => item !== undefined);
      },
      provideTypeHierarchySupertypes: (item) => related(item, (sym) =>
        [...(sym.extends ?? []), ...(sym.implements ?? []), ...(sym.traits ?? [])].flatMap((name) => index.lookup('class', name).slice(0, 1))),
      provideTypeHierarchySubtypes: (item) => related(item, (sym) => index.subtypes(sym.fqn)),
    }),

    vscode.languages.registerCallHierarchyProvider(SELECTOR, {
      async prepareCallHierarchy(document, position) {
        // A class stands for its constructor, as `new` calls it.
        const callable = (service.resolveAt(...offsetOf(document, position))?.syms ?? [])
          .map((sym) => (sym.members && !sym.container ? index.member(sym.fqn, ['method'], '__construct') : sym))
          .filter((sym): sym is Sym => sym !== undefined && (sym.kind === 'function' || sym.kind === 'method') && !sym.magic);
        const items = await Promise.all(callable.map(async (sym) => {
          const doc = await workspace.docAt(sym.uri);
          return doc && callItem(doc, sym);
        }));
        return items.filter((item) => item !== undefined);
      },
      async provideCallHierarchyIncomingCalls(item, token) {
        const target = callables.get(item);
        const callers = new Map<string, vscode.CallHierarchyIncomingCall>();
        await workspace.eachMentioning(target ? callNamesFor(target) : [], token, (doc) => {
          for (const call of target ? service.callsTo(doc, target) : []) {
            const key = `${doc.uri}#${call.from?.nameStart ?? ''}`;
            const caller = callers.get(key) ?? new vscode.CallHierarchyIncomingCall(callItem(doc, call.from), []);
            caller.fromRanges.push(rangeOf(doc, call.span));
            callers.set(key, caller);
          }
        });
        return [...callers.values()];
      },
      async provideCallHierarchyOutgoingCalls(item) {
        const from = callables.get(item);
        const doc = from && await workspace.docAt(from.uri);
        const callees = new Map<Sym, vscode.Range[]>();
        for (const call of doc ? service.callsFrom(doc, from) : []) {
          callees.set(call.to, [...(callees.get(call.to) ?? []), rangeOf(doc!, call.span)]);
        }
        const calls = await Promise.all([...callees].map(async ([to, ranges]) => {
          const target = await workspace.docAt(to.uri);
          return target && new vscode.CallHierarchyOutgoingCall(callItem(target, to), ranges);
        }));
        return calls.filter((call) => call !== undefined);
      },
    }),

    vscode.languages.registerCodeLensProvider(SELECTOR, {
      onDidChangeCodeLenses: lensesChanged.event,
      provideCodeLenses(document) {
        const config = vscode.workspace.getConfiguration('openphp.codeLens', document);
        const shown = LENSES.filter((counts) => config.get(counts, true));
        if (shown.length === 0 || workspace.isStub(document.uri.toString())) {
          return [];
        }
        const doc = workspace.doc(document);
        const declared = (syms: Sym[]): Sym[] => syms.flatMap((sym) => [
          ...(sym.members || sym.kind === 'function' || sym.kind === 'method' ? [sym] : []),
          ...declared((sym.members ?? []).filter((member) => !member.magic)),
        ]);
        // What is there to be implemented always says how often it is; anything else only when something overrides it.
        const owners = new Map(doc.info.symbols.map((sym) => [sym.fqn, sym]));
        const demanding = (sym: Sym): boolean => sym.kind === 'interface' || sym.kind === 'trait' || sym.modifiers.includes('abstract')
          || (sym.kind === 'method' && owners.get(sym.container ?? '')?.kind === 'interface');
        const wanted = (counts: typeof LENSES[number], sym: Sym): boolean => counts === 'references'
          || (counts === 'overrides' ? service.base(sym) !== undefined
            : sym.name.toLowerCase() !== '__construct' && (demanding(sym) || service.implemented(sym)));
        return declared(doc.info.symbols).flatMap((sym) => {
          const range = rangeOf(doc, { start: sym.nameStart, end: sym.nameEnd });
          return shown.filter((counts) => wanted(counts, sym)).map((counts) => new CountLens(range, document, counts, sym));
        });
      },
      async resolveCodeLens(lens: CountLens, token) {
        const { document } = lens;
        if (lens.counts === 'overrides') {
          // The nearest method above, as `parent::` would reach it: implements when that is an interface's.
          const base = service.base(lens.sym);
          const location = base && await locationOf(base);
          const member = `${base?.container?.slice(base.container.lastIndexOf('\\') + 1)}::${base?.name}`;
          const title = index.lookup('class', base?.container ?? '')[0]?.kind === 'interface'
            ? vscode.l10n.t('implements {0}', member) : vscode.l10n.t('overrides {0}', member);
          lens.command = base && location
            ? { title, command: 'editor.action.showReferences', arguments: [document.uri, lens.range.start, [location]] }
            : { title: '', command: '' };
          return lens;
        }
        const doc = workspace.doc(document);
        const target = lens.counts === 'references' ? service.resolveAt(doc, document.offsetAt(lens.range.start)) : undefined;
        // The declaration is a reference to itself, and it is not counted. Also match indexed declarations of the same
        // symbol so virtual diff documents (git:, snapshot) do not count the working-tree declaration.
        const indexedDecls = lens.counts === 'references'
          ? (lens.sym.container
            ? index.lookup('class', lens.sym.container).flatMap((cls) => (cls.members ?? []).filter((m) => m.kind === lens.sym.kind && m.fqn.toLowerCase() === lens.sym.fqn.toLowerCase()))
            : lens.sym.members ? index.lookup('class', lens.sym.fqn)
              : lens.sym.kind === 'function' ? index.lookup('function', lens.sym.fqn) : [])
          : [];
        const decls = indexedDecls.map((sym) => ({ uri: sym.uri, range: workspace.rangeAt(sym.uri, { start: sym.nameStart, end: sym.nameEnd }) }));
        const isDeclaration = (location: vscode.Location): boolean => {
          const uri = location.uri.toString();
          return (uri === doc.uri && location.range.isEqual(lens.range))
            || decls.some((decl) => decl.uri === uri && decl.range?.isEqual(location.range));
        };
        const found = lens.counts === 'implementations'
          ? (await Promise.all(service.implementationsOf(lens.sym).map(locationOf))).filter((location) => location !== undefined)
          : target ? (await referencesTo(doc, target, token)).filter((location) => !isDeclaration(location)) : undefined;
        const n = found?.length ?? 0;
        lens.command = found ? {
          title: lens.counts === 'references'
            ? (n === 1 ? vscode.l10n.t('1 reference') : vscode.l10n.t('{0} references', n))
            // A trait is not implemented: classes use it.
            : lens.sym.kind === 'trait' ? (n === 1 ? vscode.l10n.t('used by 1 class') : vscode.l10n.t('used by {0} classes', n))
              : (n === 1 ? vscode.l10n.t('1 implementation') : vscode.l10n.t('{0} implementations', n)),
          command: found.length > 0 ? 'editor.action.showReferences' : '',
          arguments: [document.uri, lens.range.start, found],
        } : { title: '', command: '' };
        return lens;
      },
    }),

    vscode.languages.registerInlayHintsProvider(SELECTOR, {
      onDidChangeInlayHints: inlayHintsChanged.event,
      provideInlayHints(document, range) {
        const config = vscode.workspace.getConfiguration('openphp.inlayHints', document);
        const show = {
          names: config.get<'none' | 'literals' | 'all'>('parameterNames', 'literals'),
          variables: config.get('variableTypes', false),
          returns: config.get('returnTypes', false),
          closingBraces: config.get('closingBraces', false),
        };
        if (show.names === 'none' && !show.variables && !show.returns && !show.closingBraces) {
          return [];
        }
        const doc = workspace.doc(document);
        return service.inlayHints(doc, { start: document.offsetAt(range.start), end: document.offsetAt(range.end) }, show).map((hint) => {
          const position = document.positionAt(hint.offset);
          const braceHint = hint.label.startsWith(' // ');
          const text = braceHint ? hint.label.trimStart() : hint.label;
          const targetRange = hint.target && workspace.rangeAt(hint.target.uri, { start: hint.target.nameStart, end: hint.target.nameEnd });
          let label: string | vscode.InlayHintLabelPart[] = text;
          if (hint.target && targetRange) {
            const part = new vscode.InlayHintLabelPart(text);
            part.location = new vscode.Location(vscode.Uri.parse(hint.target.uri), targetRange);
            label = [part];
          } else if (hint.jumpOffset !== undefined) {
            const part = new vscode.InlayHintLabelPart(text);
            const jumpPos = document.positionAt(hint.jumpOffset);
            part.location = new vscode.Location(document.uri, new vscode.Range(jumpPos, jumpPos));
            label = [part];
          }
          const made = new vscode.InlayHint(position, label,
            braceHint ? undefined : hint.kind === 'type' ? vscode.InlayHintKind.Type : vscode.InlayHintKind.Parameter);
          made.paddingLeft = braceHint;
          made.paddingRight = hint.kind === 'parameter';
          const tipParts: string[] = [];
          if (hint.tooltip) {
            tipParts.push(hint.tooltip);
          }
          if (hint.insert !== undefined) {
            made.textEdits = [vscode.TextEdit.insert(position, hint.insert)];
            tipParts.push(vscode.l10n.t('Double-click to insert `{0}`', hint.insert.trim()));
          }
          if (tipParts.length > 0) {
            made.tooltip = new vscode.MarkdownString(tipParts.join('\n\n'));
          }
          return made;
        });
      },
    }),

    // Colors by what a name is, asked for the lines in view, as inlay hints are, so a long file costs no more than a short one.
    vscode.languages.registerDocumentRangeSemanticTokensProvider(SELECTOR, {
      provideDocumentRangeSemanticTokens(document, range) {
        const doc = workspace.doc(document);
        const builder = new vscode.SemanticTokensBuilder(LEGEND);
        const builtin = (uri: string): boolean => workspace.isStub(uri);
        for (const token of service.semanticTokens(doc, { start: document.offsetAt(range.start), end: document.offsetAt(range.end) }, builtin)) {
          builder.push(rangeOf(doc, token), token.type, token.modifiers);
        }
        return builder.build();
      },
    }, LEGEND),

    // The editor's Organize Imports under the name Visual Studio gives it, so it can sit in the editor's context menu.
    vscode.commands.registerCommand('openphp.organizeImports', () => vscode.commands.executeCommand('editor.action.organizeImports')),

    vscode.commands.registerTextEditorCommand('openphp.copyQualifiedName', async (editor) => {
      const name = service.qualifiedName(...offsetOf(editor.document, editor.selection.active));
      if (name) {
        await vscode.env.clipboard.writeText(name);
        vscode.window.setStatusBarMessage(vscode.l10n.t('Copied {0}', name), 3000);
      } else {
        void vscode.window.showInformationMessage(vscode.l10n.t('Put the cursor on a class, function, constant or member to copy its name.'));
      }
    }),

    // Formats the PHP files of a folder, the Explorer's selection, or the workspace, after asking whether to review the
    // changes first or make them at once, as one edit Undo takes back. `review` answers that for a caller. Files
    // `openphp.diagnostics.exclude` leaves out (vendor/) are not the project's, and stay as they are.
    vscode.commands.registerCommand('openphp.formatFiles', async (resource?: vscode.Uri, selected?: vscode.Uri[], review?: boolean) => {
      const exclude = vscode.workspace.getConfiguration('openphp.diagnostics').get<string[]>('exclude', []);
      const roots = selected?.length ? selected : resource ? [resource] : vscode.workspace.workspaceFolders?.map((folder) => folder.uri) ?? [];
      const pending: [vscode.Uri, vscode.TextEdit[]][] = [];
      const skipped: string[] = [];
      const changed = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Formatting PHP files'), cancellable: true }, async (progress, token) => {
        const found = await Promise.all(roots.map(async (root) => ((await vscode.workspace.fs.stat(root)).type & vscode.FileType.Directory
          ? vscode.workspace.findFiles(new vscode.RelativePattern(root, '**/*.php'), exclude.length > 0 ? `{${exclude.join(',')}}` : null, undefined, token)
          : [root])));
        const files = [...new Map(found.flat().map((uri) => [uri.toString(), uri])).values()];
        for (const uri of files) {
          if (token.isCancellationRequested) {
            return undefined;
          }
          progress.report({ message: vscode.workspace.asRelativePath(uri), increment: 100 / files.length });
          const document = await vscode.workspace.openTextDocument(uri);
          const editor = vscode.workspace.getConfiguration('editor', { uri, languageId: 'php' });
          const edits = await formatEdits(document, { tabSize: editor.get<number>('tabSize', 4), insertSpaces: editor.get<boolean>('insertSpaces', true) }, undefined, false, token);
          if (workspace.doc(document).errors.length > 0) {
            skipped.push(vscode.workspace.asRelativePath(uri));
          }
          if (edits.length > 0) {
            pending.push([uri, edits]);
          }
        }
        return pending.length;
      });
      if (changed === undefined) {
        return undefined;
      }
      if (skipped.length > 0) {
        void vscode.window.showWarningMessage(vscode.l10n.t('{0} files have syntax errors and were left as they are: {1}', skipped.length, skipped.slice(0, 5).join(', ')));
      }
      if (changed === 0) {
        void vscode.window.showInformationMessage(vscode.l10n.t('Every PHP file is already formatted.'));
        return 0;
      }
      const reviewChanges = vscode.l10n.t('Review Changes');
      const formatAll = vscode.l10n.t('Format All');
      const chosen = review === undefined
        ? await vscode.window.showInformationMessage(vscode.l10n.t('{0} PHP files would change.', changed), reviewChanges, formatAll)
        : review ? reviewChanges : formatAll;
      if (!chosen) {
        return undefined;
      }
      // Reviewed, each file waits for a tick in the Refactor Preview, and the preview stays open until it is applied or
      // discarded: the command does not wait for that.
      const edit = new vscode.WorkspaceEdit();
      for (const [uri, edits] of pending) {
        const metadata = { label: vscode.workspace.asRelativePath(uri), needsConfirmation: chosen === reviewChanges };
        edits.forEach((made) => edit.replace(uri, made.range, made.newText, metadata));
      }
      const applied = vscode.workspace.applyEdit(edit, { isRefactoring: true });
      if (chosen === formatAll && !(await applied)) {
        void vscode.window.showWarningMessage(vscode.l10n.t('The files changed while they were being formatted. Run the command again.'));
        return undefined;
      }
      return changed;
    }),

    // What the class or function at the cursor needs, and what needs it, in the peek view. Each command also returns its list.
    vscode.commands.registerCommand('openphp.showDependencies', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        return [];
      }
      const [doc, offset] = offsetOf(editor.document, editor.selection.active);
      // A class or function named at the cursor, else the one the cursor is in, else the file.
      const owner = service.resolveAt(doc, offset)?.syms.find((sym) => !sym.container && (sym.members || sym.kind === 'function'))
        ?? service.declarationAt(doc, offset);
      const home = owner ? await workspace.docAt(owner.uri) : doc;
      const needs = home ? service.dependencies(home, owner ?? home.program, owner).filter((sym) => !workspace.isStub(sym.uri)) : [];
      return peek(editor, await Promise.all(needs.map(locationOf)), owner
        ? vscode.l10n.t('{0} needs nothing else declared in the workspace.', owner.name)
        : vscode.l10n.t('This file needs nothing else declared in the workspace.'));
    }),
    vscode.commands.registerCommand('openphp.showDependants', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        return [];
      }
      const [doc, offset] = offsetOf(editor.document, editor.selection.active);
      // A class, function or constant named at the cursor, else the class or function the cursor is in.
      const named = service.resolveAt(doc, offset);
      const around = service.declarationAt(doc, offset);
      const target = named && !named.variable && named.syms.some((sym) => !sym.container) ? named : around && service.resolveAt(doc, around.nameStart);
      if (!target) {
        void vscode.window.showInformationMessage(vscode.l10n.t('Put the cursor on a class, function or constant to see what needs it.'));
        return [];
      }
      const found: Promise<vscode.Location | undefined>[] = [];
      // Every file that mentions the name is read, which takes a while in a large workspace: say so, and let it be stopped.
      const scanned = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Finding what needs it'), cancellable: true }, async (_, token) => {
        await workspace.eachMentioning(target.syms.map((sym) => sym.name), token, (other) => {
          for (const { from, span } of workspace.isStub(other.uri) ? [] : service.dependants(other, target)) {
            found.push(from ? locationOf(from) : Promise.resolve(new vscode.Location(vscode.Uri.parse(other.uri), rangeOf(other, span))));
          }
        });
        return !token.isCancellationRequested;
      });
      if (!scanned) {
        return [];
      }
      return peek(editor, await Promise.all(found), vscode.l10n.t('Nothing in the workspace needs {0}.', target.syms[0].name));
    }),

    vscode.languages.registerDeclarationProvider(SELECTOR, {
      // A method's declaration is the one it overrides or implements, as far up as that goes.
      async provideDeclaration(document, position) {
        const bases = service.resolveAt(...offsetOf(document, position))?.syms.flatMap((sym) => service.bases(sym)) ?? [];
        return (await Promise.all(bases.map(locationOf))).filter((location) => location !== undefined);
      },
    }),

    vscode.languages.registerTypeDefinitionProvider(SELECTOR, {
      async provideTypeDefinition(document, position) {
        return (await Promise.all(service.typeTargets(...offsetOf(document, position)).map(locationOf))).filter((location) => location !== undefined);
      },
    }),

    vscode.languages.registerFoldingRangeProvider(SELECTOR, {
      provideFoldingRanges(document) {
        const doc = workspace.doc(document);
        return folds(doc).flatMap((fold) => {
          const start = document.positionAt(fold.start).line;
          const end = document.positionAt(fold.end).line;
          return end > start ? [new vscode.FoldingRange(start, end, fold.kind && FOLDS[fold.kind])] : [];
        });
      },
    }),

    vscode.languages.registerSelectionRangeProvider(SELECTOR, {
      provideSelectionRanges(document, positions) {
        const doc = workspace.doc(document);
        return positions.map((position) => selections(doc, document.offsetAt(position))
          .reduceRight<vscode.SelectionRange | undefined>((parent, span) => new vscode.SelectionRange(rangeOf(doc, span), parent), undefined)
          ?? new vscode.SelectionRange(new vscode.Range(position, position)));
      },
    }),

    vscode.languages.registerDocumentLinkProvider(SELECTOR, {
      async provideDocumentLinks(document) {
        const doc = workspace.doc(document);
        const links = await Promise.all(includes(doc).map(async ({ span, path }) => {
          const target = vscode.Uri.joinPath(document.uri, '..', path);
          const exists = await Promise.resolve(vscode.workspace.fs.stat(target)).then(() => true, () => false);
          if (!exists) {
            return undefined;
          }
          const link = new vscode.DocumentLink(rangeOf(doc, span), target);
          link.tooltip = vscode.l10n.t('Open {0}', vscode.workspace.asRelativePath(target));
          return link;
        }));
        // `@see` in a doc comment links to the declaration it names, opened at its line.
        const seen = await Promise.all(service.seeReferences(doc).map(async (see) => {
          const location = await locationOf(see.sym);
          const start = location?.range.start;
          const link = location && new vscode.DocumentLink(rangeOf(doc, see), location.uri.with({ fragment: `L${start!.line + 1},${start!.character + 1}` }));
          if (link) {
            link.tooltip = vscode.l10n.t('Go to {0}', see.sym.kind === 'method' || see.sym.kind === 'function' ? `${see.sym.fqn}()` : see.sym.fqn);
          }
          return link;
        }));
        return [...links, ...seen].filter((link) => link !== undefined);
      },
    }),

    // While a debug session is paused, the values of the variables the function has used so far are shown beside the code.
    vscode.languages.registerInlineValuesProvider(SELECTOR, {
      provideInlineValues(document, viewPort, context) {
        const doc = workspace.doc(document);
        const stop = document.offsetAt(document.lineAt(context.stoppedLocation.end.line).range.end);
        return service.inlineValues(doc, document.offsetAt(viewPort.start), stop)
          .map(({ span, name }) => new vscode.InlineValueVariableLookup(rangeOf(doc, span), name, false));
      },
    }),

    // While debugging, hovering over `$user->profile->name`, `Config::$host`, or `$arr['key']` evaluates the full side-effect-free expression.
    vscode.languages.registerEvaluatableExpressionProvider(SELECTOR, {
      provideEvaluatableExpression(document, position) {
        const doc = workspace.doc(document);
        const found = service.evaluatableExpression(doc, document.offsetAt(position));
        return found ? new vscode.EvaluatableExpression(rangeOf(doc, found.span), found.expression) : undefined;
      },
    }),

    vscode.languages.registerDocumentFormattingEditProvider([{ language: 'php' }, { language: 'blade' }], {
      provideDocumentFormattingEdits: (document, options, token) => formatEdits(document, options, undefined, false, token),
    }),
    vscode.languages.registerDocumentRangeFormattingEditProvider([{ language: 'php' }, { language: 'blade' }], {
      provideDocumentRangeFormattingEdits: (document, range, options, token) => formatEdits(document, options, range, false, token),
    }),

    // With editor.formatOnType on, the line a `}` or `;` ends is formatted as it is typed.
    vscode.languages.registerOnTypeFormattingEditProvider(SELECTOR, {
      provideOnTypeFormattingEdits: (document, position, _typed, options) => formatEdits(document, options, new vscode.Range(position, position), true),
    }, '}', ';'),

    vscode.languages.registerReferenceProvider(WITH_BLADE, {
      async provideReferences(document, position, _context, token) {
        if (inBladeHtml(document, position)) {
          return undefined;
        }
        const [doc, offset] = offsetOf(document, position);
        const key = keyIn(doc, offset);
        if (key?.kind === 'route' && routesYielded(document)) {
          return undefined;
        }
        if (key) {
          return keyLocations(key, false);
        }
        const target = service.resolveAt(doc, offset);
        return target ? referencesTo(doc, target, token) : [];
      },
    }),

    vscode.languages.registerDocumentHighlightProvider(WITH_BLADE, {
      provideDocumentHighlights(document, position) {
        if (inBladeHtml(document, position)) {
          return undefined;
        }
        const [doc, offset] = offsetOf(document, position);
        const key = keyIn(doc, offset);
        if (key) {
          return doc.info.keys.filter((use) => use.kind === key.kind && use.name === key.name)
            .map((use) => new vscode.DocumentHighlight(rangeOf(doc, use), use.declares ?vscode.DocumentHighlightKind.Write : vscode.DocumentHighlightKind.Read));
        }
        const target = service.resolveAt(doc, offset);
        if (target) {
          return service.references(doc, target).map((span) =>
            new vscode.DocumentHighlight(rangeOf(doc, span), span.write ? vscode.DocumentHighlightKind.Write : vscode.DocumentHighlightKind.Read));
        }
        const flow = service.controlFlowHighlights(doc, offset);
        return flow.length > 0 ? flow.map((span) => new vscode.DocumentHighlight(rangeOf(doc, span), vscode.DocumentHighlightKind.Text)) : undefined;
      },
    }),

    vscode.languages.registerRenameProvider(SELECTOR, (() => {
      const validateRenameTarget = (doc: Doc, target: ReturnType<typeof service.resolveAt>): NonNullable<ReturnType<typeof service.resolveAt>> => {
        if (!target) {
          throw new Error(vscode.l10n.t('This cannot be renamed.'));
        }
        const raw = doc.src.slice(target.start, target.end);
        if (/^(?:\$this|self|static|parent)$/i.test(raw) || /^\$(?:_(?:GET|POST|FILES|COOKIE|SESSION|REQUEST|SERVER|ENV)|GLOBALS)$/.test(raw)) {
          throw new Error(vscode.l10n.t("'{0}' is a reserved PHP name and cannot be renamed.", raw));
        }
        if (target.syms.some((sym) => sym.kind === 'method' && /^__(?:construct|destruct|call|callstatic|get|set|isset|unset|sleep|wakeup|serialize|unserialize|tostring|invoke|set_state|clone|debuginfo)$/i.test(sym.name))) {
          throw new Error(vscode.l10n.t('PHP magic methods cannot be renamed.'));
        }
        if (target.syms.some((sym) => workspace.isFixed(sym.uri))) {
          throw new Error(vscode.l10n.t('Built-in PHP symbols cannot be renamed.'));
        }
        // A class Magento generates stands where the class it comes from is declared, which is not its to rename.
        if (target.syms.some((sym) => sym.generated)) {
          throw new Error(vscode.l10n.t('This cannot be renamed.'));
        }
        return target;
      };
      return {
        prepareRename(document, position) {
          const [doc, offset] = offsetOf(document, position);
          // On a `namespace` line the whole name is renamed, in every file that declares it or one below it.
          const namespace = namespaceAt(doc, offset);
          const target = namespace ? undefined : validateRenameTarget(doc, service.resolveAt(doc, offset));
          return rangeOf(doc, namespace ?? target!);
        },
        async provideRenameEdits(document, position, newName, token) {
          const [doc, offset] = offsetOf(document, position);
          const namespace = namespaceAt(doc, offset);
          if (namespace) {
            return namespaceRenamed(workspace, document.uri, namespace.name, newName);
          }
          const name = newName.replace(/^\$/, '');
          if (!/^[A-Za-z_\x80-\uffff][\w\x80-\uffff]*$/.test(name)) {
            throw new Error(vscode.l10n.t("'{0}' is not a valid PHP name.", newName));
          }
          const target = validateRenameTarget(doc, service.resolveAt(doc, offset));
          const edit = new vscode.WorkspaceEdit();
          // A class in a file of its own name, as PSR-4 has it, takes the file with it: only when the file declares nothing else.
          // The editor applies a move before the text edits that follow it, so those address the file by its new name.
          const [renamed] = target.syms;
          const from = renamed && vscode.Uri.parse(renamed.uri);
          const declared = renamed && index.files.get(renamed.uri)?.symbols.filter((sym) => sym.members || sym.kind === 'function');
          const to = from && renamed.members && !renamed.container && target.syms.length === 1 && declared?.length === 1
            && from.path.endsWith(`/${renamed.name}.php`) && name !== renamed.name ? vscode.Uri.joinPath(from, '..', `${name}.php`) : undefined;
          if (from && to) {
            followed.add(to.toString());
            edit.renameFile(from, to, { overwrite: false });
          }
          // A file inside a PHAR cannot be changed, so its uses keep the old name.
          // Only variables and property declarations can start with `$`; avoid opening every referencing file in VS Code.
          const mayHaveDollar = Boolean(target.variable) || target.syms.some((sym) => sym.kind === 'property');
          const linesByUri = new Map<string, string[]>();
          const startsWithDollar = async (location: vscode.Location): Promise<boolean> => {
            if (!mayHaveDollar) {
              return false;
            }
            const key = location.uri.toString();
            let lines = linesByUri.get(key);
            if (!lines) {
              const other = key === doc.uri ? doc : await workspace.docAt(key);
              lines = other ? other.src.split(/\r?\n/) : [];
              linesByUri.set(key, lines);
            }
            return (lines[location.range.start.line]?.[location.range.start.character] ?? '') === '$';
          };
          for (const location of (await referencesTo(doc, target, token)).filter((found) => !workspace.isFixed(found.uri.toString()))) {
            const moved = to && location.uri.toString() === from!.toString() ? to : location.uri;
            edit.replace(moved, location.range, (await startsWithDollar(location) ? '$' : '') + name);
          }
          return edit;
        },
      };
    })()),

    vscode.commands.registerCommand('openphp.changeSignature', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'php') {
        return;
      }
      const [doc, offset] = offsetOf(editor.document, editor.selection.active);
      const target = service.resolveAt(doc, offset);
      const sym = target?.syms.length === 1 && (target.syms[0].kind === 'function' || target.syms[0].kind === 'method') ? target.syms[0] : undefined;
      if (!sym || workspace.isFixed(sym.uri) || sym.generated) {
        void vscode.window.showInformationMessage(vscode.l10n.t('Place the cursor on a project function or method to change its signature.'));
        return;
      }
      const declDoc = sym.uri === doc.uri ? doc : await workspace.docAt(sym.uri);
      const fn = declDoc && functionDeclOf(declDoc, sym);
      const span = declDoc && fn ? paramListSpan(declDoc.src, fn) : undefined;
      if (!declDoc || !fn || !span) {
        return;
      }
      const label = sym.container ? `${sym.container}::${sym.name}` : sym.fqn;
      const edited = await vscode.window.showInputBox({
        title: vscode.l10n.t('Change Signature: {0}', label),
        prompt: vscode.l10n.t('Edit, reorder, rename, add, or remove parameters (comma-separated).'),
        value: span.text.replace(/\s+/g, ' ').trim(),
        validateInput: (value) => (parseSignatureInput(fn, value) ? undefined : vscode.l10n.t('Enter a valid PHP parameter list.')),
      });
      if (edited === undefined) {
        return;
      }
      const parsed = parseSignatureInput(fn, edited);
      if (!parsed) {
        return;
      }
      for (const param of parsed) {
        if (param.originalIndex === -1 && !param.hasDefault) {
          const callVal = await vscode.window.showInputBox({
            title: vscode.l10n.t('Default Value for ${0}', param.name),
            prompt: vscode.l10n.t('Expression to pass at existing call sites for the new required parameter ${0}.', param.name),
            value: 'null',
            validateInput: (value) => {
              const trimmed = value.trim();
              if (!trimmed) {
                return undefined;
              }
              return openDoc('file:///arg.php', `<?php f(${trimmed});`).errors.length === 0
                ? undefined
                : vscode.l10n.t('Enter a valid PHP expression.');
            },
          });
          if (callVal === undefined) {
            return;
          }
          param.callDefault = callVal.trim() || 'null';
        }
      }
      const callDocs: Doc[] = [declDoc];
      const seen = new Set<string>([declDoc.uri]);
      const cancelled = await vscode.window.withProgress(
        { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Updating call sites for {0}', label), cancellable: true },
        async (_progress, token) => {
          await workspace.eachMentioning(callNamesFor(sym), token, (other) => {
            if (!seen.has(other.uri) && !workspace.isFixed(other.uri)) {
              seen.add(other.uri);
              callDocs.push(other);
            }
          }, false);
          return token.isCancellationRequested;
        },
      );
      if (cancelled) {
        return;
      }
      const allEdits = changeSignatureEdits(service, declDoc, fn, sym, parsed, callDocs);
      if (allEdits.length === 0) {
        vscode.window.setStatusBarMessage(vscode.l10n.t('No signature changes to apply.'), 3000);
        return;
      }
      let preview = false;
      if (allEdits.length > 1) {
        const previewBtn = vscode.l10n.t('Preview Changes');
        const applyBtn = vscode.l10n.t('Apply');
        const picked = await vscode.window.showInformationMessage(
          vscode.l10n.t('Update signature of {0} across {1} files?', label, allEdits.length),
          { modal: true },
          previewBtn,
          applyBtn,
        );
        if (!picked) {
          return;
        }
        preview = picked === previewBtn;
      }
      const wsEdit = new vscode.WorkspaceEdit();
      for (const file of allEdits) {
        const fileUri = vscode.Uri.parse(file.uri);
        const fileDoc = callDocs.find((d) => d.uri === file.uri);
        if (!fileDoc) {
          continue;
        }
        const meta = preview ? { label: vscode.workspace.asRelativePath(fileUri), needsConfirmation: true } : undefined;
        for (const e of file.edits) {
          wsEdit.replace(fileUri, rangeOf(fileDoc, e), e.text, meta);
        }
      }
      if (await vscode.workspace.applyEdit(wsEdit, { isRefactoring: true })) {
        const n = allEdits.length;
        vscode.window.setStatusBarMessage(
          n === 1 ? vscode.l10n.t('Updated signature in 1 file.') : vscode.l10n.t('Updated signature in {0} files.', n),
          4000,
        );
      }
    }),

    vscode.commands.registerCommand('openphp.openCreated', async (uri?: vscode.Uri) => {
      if (!uri) {
        return;
      }
      const editor = await vscode.window.showTextDocument(uri);
      const brace = editor.document.getText().indexOf('{');
      if (brace >= 0) {
        const line = Math.min(editor.document.positionAt(brace).line + 1, editor.document.lineCount - 1);
        const pos = new vscode.Position(line, editor.document.lineAt(line).text.length);
        editor.selection = new vscode.Selection(pos, pos);
      }
    }),

    vscode.commands.registerCommand('openphp.renameAt', async (uri?: vscode.Uri, offset?: number) => {
      if (!uri || offset === undefined) {
        return;
      }
      const editor = await vscode.window.showTextDocument(uri);
      const pos = editor.document.positionAt(offset);
      editor.selection = new vscode.Selection(pos, pos);
      await vscode.commands.executeCommand('editor.action.rename');
    }),

    vscode.languages.registerDocumentSymbolProvider(SELECTOR, {
      provideDocumentSymbols(document) {
        const doc = workspace.doc(document);
        return doc.info.symbols.filter((sym) => sym.name !== '').map((sym) => documentSymbol(doc, sym));
      },
    }),

    vscode.languages.registerWorkspaceSymbolProvider({
      provideWorkspaceSymbols(query) {
        workspace.flush();
        return index.search(query, 200, (uri) => workspace.isStub(uri)).map((sym) => {
          const container = sym.container ?? sym.fqn.slice(0, Math.max(0, sym.fqn.length - sym.name.length - 1));
          const symbol = new vscode.SymbolInformation(sym.name, KINDS[sym.kind][0], container, new vscode.Location(vscode.Uri.parse(sym.uri), new vscode.Position(0, 0)));
          if (sym.deprecated) {
            symbol.tags = [vscode.SymbolTag.Deprecated];
          }
          searched.set(symbol, sym);
          return symbol;
        });
      },
      async resolveWorkspaceSymbol(symbol) {
        const sym = searched.get(symbol);
        symbol.location = (sym && await locationOf(sym)) ?? symbol.location;
        return symbol;
      },
    }),
  ] };
}

/**
 * TODO, FIXME and the other words of `openphp.todo.keywords` in comments stand out in the editors that show PHP, and
 * mark the scroll bar. `shown` holds what each editor's document has marked, for the integration suite.
 */
export function registerTodos(): { disposables: vscode.Disposable[]; shown: ReadonlyMap<string, vscode.Range[]> } {
  const shown = new Map<string, vscode.Range[]>();
  const color = new vscode.ThemeColor('openphp.todoForeground');
  const decoration = vscode.window.createTextEditorDecorationType({
    color, fontWeight: 'bold', overviewRulerColor: color, overviewRulerLane: vscode.OverviewRulerLane.Right,
  });
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const mark = (editor: vscode.TextEditor): void => {
    const { document } = editor;
    if (document.languageId !== 'php') {
      return;
    }
    const words = vscode.workspace.getConfiguration('openphp.todo', document.uri).get<string[]>('keywords', []);
    const ranges = todos(document.getText(), words).map((span) => new vscode.Range(document.positionAt(span.start), document.positionAt(span.end)));
    shown.set(document.uri.toString(), ranges);
    editor.setDecorations(decoration, ranges);
  };
  const markAll = (): void => vscode.window.visibleTextEditors.forEach(mark);
  markAll();
  return {
    shown,
    disposables: [
      decoration,
      vscode.window.onDidChangeVisibleTextEditors(markAll),
      vscode.workspace.onDidChangeConfiguration((event) => (event.affectsConfiguration('openphp.todo') ? markAll() : undefined)),
      // Typing moves the marks with the text until the pause after it, when they are worked out again.
      vscode.workspace.onDidChangeTextDocument(({ document }) => {
        if (document.languageId !== 'php') {
          return;
        }
        const key = document.uri.toString();
        clearTimeout(timers.get(key));
        timers.set(key, setTimeout(() => {
          timers.delete(key);
          vscode.window.visibleTextEditors.filter((editor) => editor.document === document).forEach(mark);
        }, DIAGNOSTIC_DELAY_MS));
      }),
      vscode.workspace.onDidCloseTextDocument((document) => {
        const key = document.uri.toString();
        clearTimeout(timers.get(key));
        timers.delete(key);
        shown.delete(key);
      }),
      { dispose: () => timers.forEach(clearTimeout) },
    ],
  };
}
