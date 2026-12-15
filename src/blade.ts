/**
 * Blade templates in the editor: directives completed after `@`, sections in
 * the outline, and the views, components, config values, translations and
 * routes a template or a PHP file names as links, and their names completed. The HTML around the Blade is answered with the PHP
 * files' HTML, in providers.ts.
 */
import * as vscode from 'vscode';
import {
  appLocale, arrayKeys, bladeFolds, bladeSymbols, componentClass, componentNameAt, cssClasses, namedArrayKeys, signatureParameters, componentOfClass, componentOfView, componentProps, componentTagAt, configKeyOffset, DIRECTIVES, directivePrefix, envNames, namedPrefix, namedReferences, routeNameOffsets, routeNames,
  kebab, livewireClasses, livewireOfView, viewFiles, viewReferences, wireValueAt, type NamedReference, type RouteFile,
} from './core/blade';
import { CAST_TYPES, fieldNames, matches, MIDDLEWARE_ALIASES, readDataStrings, VALIDATION_RULES, type IdeCompletion, type IdeKind } from './core/idejson';
import { foldLiteral } from './core/fold';
import type { StringArgument } from './core/service';
import type { Sym } from './core/symbols';
import { ideSources, watchIdeSources } from './idejson';
import type { Workspace } from './workspace';

const SELECTOR: vscode.DocumentSelector = { language: 'blade' };
const DIRECTIVE_BY_NAME = new Map(DIRECTIVES.map((d) => [d.name.toLowerCase(), d]));

const exists = (uri: vscode.Uri): Thenable<boolean> => vscode.workspace.fs.stat(uri).then(() => true, () => false);

/** The nearest folder at or above the document, within its workspace folder, that holds `inside`: Laravel's `resources/views` or `config`. */
const sameUriPath = (a: string, b: string): boolean => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);

async function nearest(document: vscode.TextDocument, ...inside: string[]): Promise<vscode.Uri | undefined> {
  const top = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
  for (let at = vscode.Uri.joinPath(document.uri, '..'); top; at = vscode.Uri.joinPath(at, '..')) {
    const found = vscode.Uri.joinPath(at, ...inside);
    if (await exists(found)) {
      return found;
    }
    if (sameUriPath(at.path, top.path) || sameUriPath(at.path, vscode.Uri.joinPath(at, '..').path)) {
      return undefined;
    }
  }
  return undefined;
}

/** The files that name routes: those under `routes/`, and Laravel Folio's pages under `resources/views/pages`. */
async function routeSources(document: vscode.TextDocument): Promise<{ file: vscode.Uri; kind: RouteFile }[]> {
  const routes = await nearest(document, 'routes');
  const pages = await nearest(document, 'resources', 'views', 'pages');
  return [
    ...(routes ? await vscode.workspace.findFiles(new vscode.RelativePattern(routes, '**/*.php')) : []).map((file) => ({ file, kind: 'routes' as const })),
    ...(pages ? await vscode.workspace.findFiles(new vscode.RelativePattern(pages, '**/*.blade.php')) : []).map((file) => ({ file, kind: 'page' as const })),
  ];
}

/** Links from the views, components, Livewire tags, env keys, routes and config values a file names to the files that hold them. Each link is made only when its target exists. */
async function laravelLinks(workspace: Workspace, document: vscode.TextDocument): Promise<vscode.DocumentLink[]> {
  const text = document.getText();
  const links: vscode.DocumentLink[] = [];
  const link = (start: number, end: number, target: vscode.Uri, file: vscode.Uri): void => {
    const made = new vscode.DocumentLink(new vscode.Range(document.positionAt(start), document.positionAt(end)), target);
    made.tooltip = vscode.l10n.t('Open {0}', vscode.workspace.asRelativePath(file));
    links.push(made);
  };
  const existsMemo = new Map<string, Thenable<boolean>>();
  const hasFile = (target: vscode.Uri): Thenable<boolean> => {
    const key = target.toString();
    let pending = existsMemo.get(key);
    if (!pending) {
      pending = exists(target);
      existsMemo.set(key, pending);
    }
    return pending;
  };
  const views = viewReferences(text);
  const folder = views.length ? await nearest(document, 'resources', 'views') : undefined;
  for (const reference of views) {
    let matched = false;
    if (folder) {
      for (const file of viewFiles(reference.view)) {
        const target = vscode.Uri.joinPath(folder, ...file.split('/'));
        if (await hasFile(target)) {
          link(reference.start, reference.end, target, target);
          matched = true;
          break;
        }
      }
    }
    // Class-based `<x-alert>` components without a matching view file link to `App\View\Components\Alert`.
    if (!matched && reference.view.startsWith('components.')) {
      const cls = workspace.index.lookup('class', componentClass(reference.view.slice('components.'.length)))[0];
      if (cls) {
        const target = vscode.Uri.parse(cls.uri);
        const pos = workspace.rangeAt(cls.uri, { start: cls.nameStart, end: cls.nameEnd })?.start;
        link(reference.start, reference.end, pos ? target.with({ fragment: `L${pos.line + 1}` }) : target, target);
      }
    }
  }
  // `<livewire:counter>` component tags link to the Livewire component class, or fallback to its Blade view.
  if (text.includes('<livewire:')) {
    const viewsRoot = folder ?? await nearest(document, 'resources', 'views');
    for (const match of text.matchAll(/<livewire:([\w\-.]+)/g)) {
      const name = match[1];
      const start = match.index + '<livewire:'.length;
      const end = start + name.length;
      const cls = livewireClasses(name).map((fqn) => workspace.index.lookup('class', fqn)[0]).find(Boolean);
      if (cls) {
        const target = vscode.Uri.parse(cls.uri);
        const pos = workspace.rangeAt(cls.uri, { start: cls.nameStart, end: cls.nameEnd })?.start;
        link(start, end, pos ? target.with({ fragment: `L${pos.line + 1}` }) : target, target);
      } else if (viewsRoot) {
        const parts = name.split('.');
        const viewUri = vscode.Uri.joinPath(viewsRoot, 'livewire', ...parts.slice(0, -1), `${parts[parts.length - 1]}.blade.php`);
        if (await hasFile(viewUri)) {
          link(start, end, viewUri, viewUri);
        }
      }
    }
  }
  const read = new Map<string, Promise<string | undefined>>();
  const source = (file: vscode.Uri): Promise<string | undefined> => {
    const key = file.toString();
    if (!read.has(key)) {
      read.set(key, Promise.resolve(vscode.workspace.fs.readFile(file).then((bytes) => new TextDecoder().decode(bytes), () => undefined)));
    }
    return read.get(key)!;
  };
  // `env('APP_NAME')` links to the key line in `.env` (falling back to `.env.example`), without ever exposing values.
  if (/\benv\s*\(/.test(text)) {
    const envFile = (await nearest(document, '.env')) ?? (await nearest(document, '.env.example'));
    const envText = envFile && await source(envFile);
    if (envFile && envText !== undefined) {
      for (const match of text.matchAll(/(?<![\w$>:])env\s*\(\s*(['"])([A-Z][A-Z0-9_]*)\1/g)) {
        const key = match[2];
        const keyStart = match.index + match[0].lastIndexOf(key);
        const keyLine = new RegExp(`^[ \\t]*(?:export[ \\t]+)?${key}[ \\t]*=`, 'm').exec(envText);
        if (keyLine) {
          const lineNo = envText.slice(0, keyLine.index).split('\n').length;
          link(keyStart, keyStart + key.length, envFile.with({ fragment: `L${lineNo}` }), envFile);
        }
      }
    }
  }
  const named = namedReferences(text);
  if (!named.length) {
    return links;
  }
  /** Links to the line of `at` in `file`. */
  const linkAt = (reference: NamedReference, file: vscode.Uri, text: string, at: number): void =>
    link(reference.start, reference.end, file.with({ fragment: `L${text.slice(0, at).split('\n').length}` }), file);
  const hasConfig = named.some((reference) => reference.kind === 'config');
  const hasLang = named.some((reference) => reference.kind === 'lang');
  const config = hasConfig || hasLang ? await nearest(document, 'config') : undefined;
  // Translations live in lang/<locale>, or resources/lang before Laravel 9, under the locale config/app.php sets.
  const locale = hasLang && config ? appLocale((await source(vscode.Uri.joinPath(config, 'app.php'))) ?? '') : undefined;
  const lang = hasLang && locale
    ? (await nearest(document, 'lang', locale)) ?? (await nearest(document, 'resources', 'lang', locale)) : undefined;
  const routeFiles = named.some((reference) => reference.kind === 'route') ? await routeSources(document) : [];
  const routeTexts = routeFiles.length > 0
    ? await Promise.all(routeFiles.map(async ({ file, kind }) => ({ file, kind, text: (await source(file)) ?? '' })))
    : [];
  const routeCache = new Map<string, { file: vscode.Uri; text: string; at: number }[]>();
  for (const reference of named) {
    if (reference.kind === 'route') {
      // A name written in more than one place, or not at all, is left without a link.
      let places = routeCache.get(reference.name);
      if (!places) {
        places = routeTexts.flatMap(({ file, kind, text }) => routeNameOffsets(text, reference.name, kind).map((at) => ({ file, text, at })));
        routeCache.set(reference.name, places);
      }
      if (places.length === 1) {
        linkAt(reference, places[0].file, places[0].text, places[0].at);
      }
      continue;
    }
    const folder = reference.kind === 'config' ? config : lang;
    const [name, ...keys] = reference.name.split('.');
    const file = folder && vscode.Uri.joinPath(folder, `${name}.php`);
    const text = file && await source(file);
    if (file && text !== undefined) {
      // The link opens the file at the key when the key is written there as a plain string; at the top otherwise.
      linkAt(reference, file, text, configKeyOffset(text, keys) ?? 0);
    }
  }
  return links;
}

const decode = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);
const readText = (file: vscode.Uri): Thenable<string> => vscode.workspace.fs.readFile(file).then(decode, () => '');

/** The PHP files under a folder, each with its dotted name: `config/services/mail.php` is `services.mail`. */
async function dottedFiles(folder: vscode.Uri): Promise<[string, vscode.Uri][]> {
  const files = await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '**/*.php'));
  return files.map((file) => [file.path.slice(folder.path.length + 1, -'.php'.length).replace(/\//g, '.'), file]);
}

/**
 * The names a Laravel call takes, completed in its string: `config('app.name')`, `__('messages.welcome')`,
 * `route('users.show')`, `env('APP_NAME')`. Config keys and translations come from the arrays their files return,
 * route names from the routes folder, and environment names from `.env` and `.env.example`, whose values are not shown.
 */
async function laravelCompletions(workspace: Workspace, document: vscode.TextDocument, position: vscode.Position): Promise<vscode.CompletionItem[] | undefined> {
  const offset = document.offsetAt(position);
  const named = namedPrefix(document.getText(), offset);
  if (named) {
    return laravelNames(workspace, document, position, { kind: named.kind, start: named.start });
  }
  // In PHP, a string a package's or the project's ide.json says names something.
  const argument = document.languageId === 'php' || document.languageId === 'blade' ? workspace.service.stringArgument(workspace.doc(document), offset) : undefined;
  if (!argument) {
    return undefined;
  }
  const lists = await Promise.all((await ideSources(document)).flatMap((source) => source.completions
    .filter((entry) => entry.conditions.some((condition) => matches(condition, argument)))
    .map((entry) => laravelNames(workspace, document, position, { ...IDE_KINDS[entry.complete], start: argument.start, entry, folder: source.folder, argument }))));
  return lists.length > 0 ? lists.flat() : undefined;
}

/** What each kind of ide.json entry lists, in terms of the lists below. */
const IDE_KINDS: Record<IdeKind, Pick<Wanted, 'kind' | 'directories' | 'named' | 'fixed'>> = {
  configKey: { kind: 'config' }, translationKey: { kind: 'lang' }, routeName: { kind: 'route' }, environmentVariable: { kind: 'env' },
  viewName: { kind: 'view' }, staticStrings: { kind: 'strings' }, directoryFiles: { kind: 'files' },
  // What `asset()` takes: a path in the public folder.
  assetPath: { kind: 'files', directories: ['/public'] },
  bladeComponent: { kind: 'component' }, livewireComponent: { kind: 'livewire' },
  validationRule: { kind: 'fixed', fixed: VALIDATION_RULES }, validationRules: { kind: 'fixed', fixed: VALIDATION_RULES }, eloquentCasts: { kind: 'fixed', fixed: CAST_TYPES },
  classFields: { kind: 'fields' }, eloquentFields: { kind: 'fields' }, gate: { kind: 'gate' },
  routeMiddleware: { kind: 'middleware' }, artisanCommandParameter: { kind: 'parameters' }, routeAction: { kind: 'actions' },
  cssClassName: { kind: 'css' }, cssClassNames: { kind: 'css' }, moduleName: { kind: 'modules' }, passportScopeId: { kind: 'scopes' }, bladeIcon: { kind: 'icons' },
  // An Inertia page by its path under `resources/js/Pages`, without the extension: `Users/Index`.
  inertiaPage: { kind: 'files', directories: ['/resources/js/Pages'], named: (path) => /^(.+)\.(vue|jsx|tsx|js|ts|svelte)$/.exec(path)?.[1] },
  // What `Vite::asset()` takes: a path from the project's root, to a file under `resources` that is no view or translation.
  viteAsset: { kind: 'files', directories: ['/resources'], named: (path) => (/^(views|lang)\//.test(path) ? undefined : `resources/${path}`) },
  artisanCommandName: { kind: 'commands' },
};

/** The names of the project's Artisan commands: the first word of each command class's `$signature`, or its `$name`. */
function commandNames(workspace: Workspace): { name: string; file: vscode.Uri; cls: string }[] {
  const out: { name: string; file: vscode.Uri; cls: string }[] = [];
  for (const cls of workspace.index.descendants('Illuminate\\Console\\Command')) {
    const property = (cls.members ?? []).find((member) => member.kind === 'property' && /^(signature|name)$/.test(member.name) && member.value);
    const name = property && /^['"]([\w:\-.]+)/.exec(property.value!)?.[1];
    if (name) {
      out.push({ name, file: vscode.Uri.parse(cls.uri), cls: cls.fqn });
    }
  }
  return out;
}

/**
 * The components a project has, by the name a tag gives them: the views under `components` (or `livewire`) in
 * `resources/views`, and the classes Laravel (or Livewire) finds by that name, which a view of the same name defers to.
 */
async function componentNames(workspace: Workspace, document: vscode.TextDocument, livewire: boolean): Promise<{ name: string; file: vscode.Uri; cls?: string }[]> {
  const found = new Map<string, { name: string; file: vscode.Uri; cls?: string }>();
  const views = await nearest(document, 'resources', 'views');
  for (const file of views ? await vscode.workspace.findFiles(new vscode.RelativePattern(views, `${livewire ? 'livewire' : 'components'}/**/*.blade.php`), undefined, 2000) : []) {
    const name = (livewire ? livewireOfView : componentOfView)(file.path.slice(views!.path.length + 1));
    if (name && !found.has(name)) {
      found.set(name, { name, file });
    }
  }
  workspace.index.each('class', (sym) => {
    const name = sym.kind === 'class' && !sym.modifiers.includes('abstract') && sym.fqn.startsWith('App\\') ? componentOfClass(sym.fqn, livewire) : undefined;
    if (name) {
      found.set(name, { name, file: vscode.Uri.parse(sym.uri), cls: sym.fqn });
    }
  });
  return [...found.values()];
}

/** A component's name after `<x-` or `<livewire:`. */
async function componentTags(workspace: Workspace, document: vscode.TextDocument, position: vscode.Position): Promise<vscode.CompletionItem[] | undefined> {
  const at = componentNameAt(document.getText(), document.offsetAt(position));
  return at && laravelNames(workspace, document, position, { kind: at.livewire ? 'livewire' : 'component', start: at.start });
}

interface Wanted {
  kind: 'config' | 'lang' | 'route' | 'env' | 'view' | 'strings' | 'files' | 'component' | 'livewire' | 'fixed' | 'fields' | 'gate' | 'commands'
    | 'middleware' | 'parameters' | 'actions' | 'css' | 'modules' | 'scopes' | 'icons';
  /** Where the name being typed starts. */
  start: number;
  /** The ide.json entry that asked for the list, the folder its file is in, and the string argument it was asked for in. */
  entry?: IdeCompletion;
  folder?: vscode.Uri;
  argument?: StringArgument;
  /** The folders a kind always lists, where its entry names none. */
  directories?: string[];
  /** What a kind calls a file in one of those folders, from its path there; none to leave it out. */
  named?: (path: string) => string | undefined;
  /** A kind's own list of names, each with the parameters it is written with after a `:`. */
  fixed?: [string, string?][];
}

/** The names of one kind, each with the file it comes from, to replace what is typed from `start` to the caret. */
async function laravelNames(workspace: Workspace, document: vscode.TextDocument, position: vscode.Position, at: Wanted): Promise<vscode.CompletionItem[]> {
  // Where a string holds several names, `required|max:255`, the one being typed starts after the last separator.
  const separator = at.entry?.delimiter;
  const typed = document.getText(new vscode.Range(document.positionAt(at.start), position));
  const start = separator && typed.includes(separator) ? at.start + typed.lastIndexOf(separator) + separator.length : at.start;
  const range = new vscode.Range(document.positionAt(start), position);
  const items: vscode.CompletionItem[] = [];
  // A config entry's prefix names the array its keys are in: `database.connections` lists `mysql`, not the whole path.
  const prefix = at.kind === 'config' && at.entry?.prefix ? `${at.entry.prefix}.` : '';
  const add = (name: string, kind: vscode.CompletionItemKind, detail: string | undefined, file?: vscode.Uri): void => {
    if (!name.startsWith(prefix) || name === prefix) {
      return;
    }
    const item = new vscode.CompletionItem({ label: name.slice(prefix.length), description: file && vscode.workspace.asRelativePath(file) }, kind);
    item.detail = detail;
    item.range = range;
    items.push(item);
  };
  const top = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
  /** The text of the files a pattern finds in the project, a few hundred at most. */
  const texts = async (pattern: string): Promise<[vscode.Uri, string][]> => {
    const files = top ? await vscode.workspace.findFiles(new vscode.RelativePattern(top, pattern), '**/node_modules/**', 300) : [];
    return Promise.all(files.map(async (file): Promise<[vscode.Uri, string]> => [file, await readText(file)]));
  };
  if (at.kind === 'fixed') {
    // A rule or cast that takes parameters is written with them as placeholders to fill in.
    for (const [rule, params] of at.fixed ?? []) {
      const item = new vscode.CompletionItem({ label: rule, description: params && `${rule}:${params}` }, vscode.CompletionItemKind.Keyword);
      item.insertText = params ? new vscode.SnippetString(`${rule}:${params.split(',').map((param, n) => `\${${n + 1}:${param}}`).join(',')}`) : rule;
      item.range = range;
      items.push(item);
    }
  } else if (at.kind === 'middleware') {
    // Laravel's own aliases, then the project's: `->alias([...])` in bootstrap/app.php, or an older Kernel's properties.
    MIDDLEWARE_ALIASES.forEach((name) => add(name, vscode.CompletionItemKind.Reference, 'Laravel'));
    for (const [file, text] of [...await texts('bootstrap/app.php'), ...await texts('app/Http/Kernel.php')]) {
      namedArrayKeys(text, /^alias$/, /^(middlewareAliases|routeMiddleware)$/).forEach((name) => add(name, vscode.CompletionItemKind.Reference, undefined, file));
    }
  } else if (at.kind === 'scopes') {
    for (const [file, text] of await texts('app/Providers/**/*.php')) {
      namedArrayKeys(text, /^tokensCan$/, /(?!)/).forEach((name) => add(name, vscode.CompletionItemKind.Reference, undefined, file));
    }
  } else if (at.kind === 'parameters') {
    // The parameters of the command the argument before names.
    const command = commandNames(workspace).find(({ name }) => name === at.argument?.previous);
    const signature = command && /\$signature\s*=\s*(['"])([\s\S]*?)\1/.exec(await readText(command.file))?.[2];
    signatureParameters(signature ?? '').forEach((name) => add(name, name.startsWith('--') ? vscode.CompletionItemKind.Property : vscode.CompletionItemKind.Variable, command?.cls, command?.file));
  } else if (at.kind === 'actions') {
    // A controller's public methods as `action()` takes them by name; an invokable controller by its class alone.
    workspace.index.each('class', (cls) => {
      if (cls.kind !== 'class' || cls.modifiers.includes('abstract') || !cls.fqn.startsWith('App\\Http\\Controllers\\')) {
        return;
      }
      for (const method of cls.members ?? []) {
        if (method.kind === 'method' && !method.magic && !method.modifiers.some((modifier) => /^(private|protected|static|abstract)$/.test(modifier))
          && (method.name === '__invoke' || !method.name.startsWith('__'))) {
          add(method.name === '__invoke' ? cls.fqn : `${cls.fqn}@${method.name}`, vscode.CompletionItemKind.Method, undefined, vscode.Uri.parse(cls.uri));
        }
      }
    });
  } else if (at.kind === 'css') {
    const seen = new Set<string>();
    for (const [file, text] of await texts('{resources,public}/**/*.{css,scss,sass,less}')) {
      cssClasses(text).filter((name) => !seen.has(name)).forEach((name) => {
        seen.add(name);
        add(name, vscode.CompletionItemKind.Color, undefined, file);
      });
    }
  } else if (at.kind === 'icons') {
    // The icon sets the project configures in config/blade-icons.php, each a folder and a prefix written as plain strings:
    // `<prefix>-<file>` for each SVG at the top of the folder.
    const config = top && vscode.Uri.joinPath(top, 'config', 'blade-icons.php');
    const settings = new Map((config ? arrayKeys(await readText(config)) : []).map(({ key, value }) => [key, value && foldLiteral('string', value)?.value]));
    for (const [key, path] of settings) {
      const set = /^sets\.([\w-]+)\.path$/.exec(key)?.[1];
      const prefix = set && settings.get(`sets.${set}.prefix`);
      if (typeof path !== 'string' || typeof prefix !== 'string' || !top) {
        continue;
      }
      const folder = vscode.Uri.joinPath(top, path);
      for (const file of await vscode.workspace.findFiles(new vscode.RelativePattern(folder, '*.svg'), undefined, 2000)) {
        add(`${prefix}-${file.path.slice(folder.path.length + 1, -'.svg'.length)}`, vscode.CompletionItemKind.File, undefined, file);
      }
    }
  } else if (at.kind === 'modules') {
    // A module is a folder under `Modules`, as the modules package lays a project out.
    const folder = top && vscode.Uri.joinPath(top, 'Modules');
    const entries = folder ? await vscode.workspace.fs.readDirectory(folder).then((found) => found, () => []) : [];
    entries.filter(([, type]) => type === vscode.FileType.Directory).forEach(([name]) => add(name, vscode.CompletionItemKind.Module, undefined, vscode.Uri.joinPath(folder!, name)));
  } else if (at.kind === 'commands') {
    commandNames(workspace).forEach(({ name, file, cls }) => add(name, vscode.CompletionItemKind.Function, cls, file));
  } else if (at.kind === 'gate') {
    // What `Gate::define` names and the abilities of the project's policies.
    workspace.index.definedKeys('gate').forEach((name) => add(name, vscode.CompletionItemKind.Reference, undefined));
  } else if (at.kind === 'fields') {
    for (const sym of at.entry && at.argument ? fieldNames(workspace.index, at.entry, at.argument) : []) {
      add(sym.name.replace(/^\$/, ''), sym.kind === 'method' ? vscode.CompletionItemKind.Method : vscode.CompletionItemKind.Field, sym.type?.replace(/^\\/, ''), vscode.Uri.parse(sym.uri));
    }
  } else if (at.kind === 'strings') {
    at.entry?.strings?.forEach((name) => add(name, vscode.CompletionItemKind.Value, undefined));
    // A data file is beside the ide.json, or in the project's root when written with a leading `/`.
    const top = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
    const written = at.entry?.dataFile;
    const data = written && (written.startsWith('/') ? top && vscode.Uri.joinPath(top, written) : at.folder && vscode.Uri.joinPath(at.folder, written));
    if (data) {
      readDataStrings(await readText(data)).forEach((name) => add(name, vscode.CompletionItemKind.Value, undefined, data));
    }
  } else if (at.kind === 'component' || at.kind === 'livewire') {
    for (const { name, file, cls } of await componentNames(workspace, document, at.kind === 'livewire')) {
      add(name, vscode.CompletionItemKind.Class, cls, file);
    }
  } else if (at.kind === 'view') {
    const views = await nearest(document, 'resources', 'views');
    for (const file of views ? await vscode.workspace.findFiles(new vscode.RelativePattern(views, '**/*.php')) : []) {
      add(file.path.slice(views!.path.length + 1).replace(/(\.blade)?\.php$/, '').replace(/\//g, '.'), vscode.CompletionItemKind.File, undefined, file);
    }
  } else if (at.kind === 'files') {
    // A folder starting with `/` is in the project's root; any other is beside the ide.json that names it.
    const top = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
    for (const written of at.entry?.directories ?? at.directories ?? []) {
      const folder = written.startsWith('/') ? top && vscode.Uri.joinPath(top, written) : at.folder && vscode.Uri.joinPath(at.folder, written);
      const files = folder ? await vscode.workspace.findFiles(new vscode.RelativePattern(folder, at.entry?.recursive === false ? '*' : '**/*'), undefined, 2000) : [];
      for (const file of files) {
        const path = file.path.slice(folder!.path.length + 1);
        const name = at.named ? at.named(path) : path;
        const suffix = at.entry?.suffix;
        if (name !== undefined && (!suffix || name.endsWith(suffix))) {
          add(suffix ? name.slice(0, -suffix.length) : name, vscode.CompletionItemKind.File, undefined, file);
        }
      }
    }
  } else if (at.kind === 'config' || at.kind === 'lang') {
    const config = await nearest(document, 'config');
    const locale = at.kind === 'lang' && config ? appLocale(await readText(vscode.Uri.joinPath(config, 'app.php'))) : undefined;
    const folder = at.kind === 'config' ? config
      : locale && ((await nearest(document, 'lang', locale)) ?? (await nearest(document, 'resources', 'lang', locale)));
    for (const [name, file] of folder ? await dottedFiles(folder) : []) {
      // A whole config file is a value too; a translation is a string in one.
      if (at.kind === 'config') {
        add(name, vscode.CompletionItemKind.Module, undefined, file);
      }
      for (const { key, value } of arrayKeys(await readText(file))) {
        add(`${name}.${key}`, at.kind === 'config' ? vscode.CompletionItemKind.Property : vscode.CompletionItemKind.Text, value, file);
      }
    }
  } else if (at.kind === 'route') {
    for (const { file, kind } of await routeSources(document)) {
      new Set(routeNames(await readText(file), kind)).forEach((name) => add(name, vscode.CompletionItemKind.Reference, undefined, file));
    }
  } else {
    const top = vscode.workspace.getWorkspaceFolder(document.uri)?.uri;
    const seen = new Set<string>();
    for (const file of top ? [vscode.Uri.joinPath(top, '.env'), vscode.Uri.joinPath(top, '.env.example')] : []) {
      envNames(await readText(file)).filter((name) => !seen.has(name)).forEach((name) => {
        seen.add(name);
        add(name, vscode.CompletionItemKind.Variable, undefined, file);
      });
    }
  }
  return items;
}

/**
 * The attributes a component tag takes, completed where one is being typed: a class component's constructor
 * parameters, as Laravel passes them, or an anonymous component's `@props`. Those already written are left out.
 */
async function componentAttributes(workspace: Workspace, document: vscode.TextDocument, position: vscode.Position): Promise<vscode.CompletionItem[] | undefined> {
  const at = componentTagAt(document.getText(), document.offsetAt(position));
  if (!at) {
    return undefined;
  }
  workspace.flush();
  const cls = componentClass(at.component);
  const constructor = !at.livewire && workspace.index.lookup('class', cls).length ? workspace.index.member(cls, ['method'], '__construct') : undefined;
  let props: { name: string; detail?: string }[] | undefined = constructor?.params?.map((param) => ({
    name: kebab(param.name.replace(/^\$/, '')), detail: [param.type, param.default !== undefined ? `= ${param.default}` : ''].filter(Boolean).join(' ') || undefined,
  }));
  if (at.livewire) {
    // Livewire hands a tag's attributes to the component's public properties of the same name.
    const livewire = livewireClass(workspace, at.component);
    props = livewire ? livewireMembers(workspace, livewire, 'property').map((sym) => ({ name: kebab(sym.name), detail: sym.type })) : [];
  } else if (!props) {
    const folder = await nearest(document, 'resources', 'views');
    for (const file of folder ? viewFiles(`components.${at.component}`) : []) {
      const text = await readText(vscode.Uri.joinPath(folder!, ...file.split('/')));
      if (text) {
        props = componentProps(text).map((prop) => ({ name: prop.name, detail: prop.value && `= ${prop.value}` }));
        break;
      }
    }
  }
  const range = new vscode.Range(document.positionAt(at.start), position);
  // `:name` binds a PHP expression and `name` a string; what was typed says which.
  const bound = at.typed.startsWith(':');
  return (props ?? []).filter((prop) => !at.written.includes(prop.name)).map((prop) => {
    const label = `${bound ? ':' : ''}${prop.name}`;
    const item = new vscode.CompletionItem({ label, description: at.component }, vscode.CompletionItemKind.Property);
    item.detail = prop.detail;
    item.insertText = new vscode.SnippetString(`${label}="$1"`);
    item.range = range;
    // Listed before the HTML attributes the editor offers in the same tag.
    item.sortText = `!${prop.name}`;
    return item;
  });
}

/** The class of a Livewire component, by its name, when the index holds it. */
const livewireClass = (workspace: Workspace, component: string): string | undefined =>
  livewireClasses(component).find((cls) => workspace.index.lookup('class', cls).length > 0);

/** Methods Livewire calls itself, at points of a component's life, which a view does not call. */
const LIFECYCLE = /^(mount|boot|booted|render|rendering|rendered|exception|hydrate\w*|dehydrate\w*|updating\w*|updated\w*|__\w+)$/i;

/**
 * What a Livewire component's view can reach: its public properties, or the public methods it can call, the
 * component's own and those of its traits and parents, Livewire's base class left out.
 */
function livewireMembers(workspace: Workspace, cls: string, kind: 'property' | 'method'): Sym[] {
  return workspace.index.members(cls).filter((sym) => sym.kind === kind && !sym.magic
    && !sym.modifiers.some((modifier) => /^(private|protected|static)$/.test(modifier))
    && !/^Livewire\\/i.test(sym.container ?? '') && !(kind === 'method' && LIFECYCLE.test(sym.name)));
}

/**
 * The names a `wire:` attribute takes in a Livewire component's view: a property for `wire:model`, a method for
 * `wire:click`, `wire:submit` and the other events. The component is the one Livewire's convention gives the view.
 */
async function wireValues(workspace: Workspace, document: vscode.TextDocument, position: vscode.Position): Promise<vscode.CompletionItem[] | undefined> {
  const at = wireValueAt(document.getText(), document.offsetAt(position));
  const views = at && await nearest(document, 'resources', 'views');
  const inViews = views && (process.platform === 'win32'
    ? document.uri.path.toLowerCase().startsWith(`${views.path.toLowerCase()}/`)
    : document.uri.path.startsWith(`${views.path}/`));
  const component = inViews ? livewireOfView(document.uri.path.slice(views.path.length + 1)) : undefined;
  if (!at || !component || /^(key|ignore|loading|target|poll|init|dirty|offline|transition|stream|replace|cloak|navigate|current|show|text)$/.test(at.directive)) {
    return undefined;
  }
  workspace.flush();
  const cls = livewireClass(workspace, component);
  const kind = /^model$/.test(at.directive) ? 'property' : 'method';
  const range = new vscode.Range(document.positionAt(at.start), position);
  return (cls ? livewireMembers(workspace, cls, kind) : []).map((sym) => {
    const item = new vscode.CompletionItem({ label: sym.name, description: cls }, kind === 'property' ? vscode.CompletionItemKind.Property : vscode.CompletionItemKind.Method);
    item.detail = kind === 'property' ? sym.type : `(${(sym.params ?? []).map((param) => param.name).join(', ')})${sym.type ? `: ${sym.type}` : ''}`;
    item.range = range;
    return item;
  });
}

export function registerBlade(workspace: Workspace): vscode.Disposable[] {
  return [
    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      provideCompletionItems: (document, position) => wireValues(workspace, document, position),
    }, '"', "'"),
    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      provideCompletionItems: (document, position) => componentAttributes(workspace, document, position),
    }, ' ', ':'),
    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      provideCompletionItems: (document, position) => componentTags(workspace, document, position),
    }, '-', ':', '.'),
    vscode.languages.registerCompletionItemProvider([{ language: 'blade' }, { language: 'php' }], {
      provideCompletionItems: (document, position) => laravelCompletions(workspace, document, position),
    }, "'", '"', '.'),
    vscode.languages.registerCompletionItemProvider(SELECTOR, {
      async provideCompletionItems(document, position) {
        const offset = document.offsetAt(position);
        const prefix = directivePrefix(document.getText(), offset);
        if (prefix === undefined) {
          return undefined;
        }
        const range = new vscode.Range(position.translate(0, -prefix.length), position);
        const item = (name: string, snippet: string, description: string): vscode.CompletionItem => {
          const made = new vscode.CompletionItem({ label: `@${name}`, description }, vscode.CompletionItemKind.Keyword);
          made.insertText = new vscode.SnippetString(snippet);
          made.filterText = name;
          made.range = range;
          return made;
        };
        // Blade's own directives, then those the project's packages add, each under the package's folder.
        const own = new Set(DIRECTIVES.map((directive) => directive.name));
        return [
          ...DIRECTIVES.map((directive) => Object.assign(item(directive.name, directive.snippet, 'Blade'), { documentation: directive.summary })),
          ...(await ideSources(document)).flatMap((source) => source.directives.filter((directive) => !own.has(directive.name))
            .map((directive) => item(directive.name, directive.snippet, vscode.workspace.asRelativePath(source.folder)))),
        ];
      },
    }, '@'),
    ...watchIdeSources(),
    vscode.languages.registerDocumentSymbolProvider(SELECTOR, {
      provideDocumentSymbols(document) {
        const kinds: Record<string, vscode.SymbolKind> = { yield: vscode.SymbolKind.Field, stack: vscode.SymbolKind.Field, slot: vscode.SymbolKind.Property, component: vscode.SymbolKind.Class };
        return bladeSymbols(document.getText()).map((symbol) => new vscode.DocumentSymbol(
          symbol.name, `@${symbol.kind}`, kinds[symbol.kind] ?? vscode.SymbolKind.Namespace,
          new vscode.Range(document.positionAt(symbol.start), document.positionAt(symbol.end)),
          new vscode.Range(document.positionAt(symbol.nameStart), document.positionAt(symbol.nameEnd)),
        ));
      },
    }),
    vscode.languages.registerFoldingRangeProvider(SELECTOR, {
      provideFoldingRanges(document) {
        return bladeFolds(document.getText()).map((fold) => new vscode.FoldingRange(
          document.positionAt(fold.start).line,
          document.positionAt(fold.end).line,
          fold.kind === 'comment' ? vscode.FoldingRangeKind.Comment : undefined,
        ));
      },
    }),
    vscode.languages.registerHoverProvider([{ language: 'blade' }, { language: 'php' }], {
      async provideHover(document, position) {
        if (document.languageId === 'blade') {
          const wordRange = document.getWordRangeAtPosition(position, /(?<![@\w])@[A-Za-z_]\w*/);
          if (wordRange) {
            const raw = document.getText(wordRange);
            const directive = DIRECTIVE_BY_NAME.get(raw.slice(1).toLowerCase());
            if (directive) {
              const hasArgs = directive.snippet.includes('(');
              const endTag = /@(end\w+)/.exec(directive.snippet)?.[1];
              const md = new vscode.MarkdownString();
              md.appendMarkdown(`\`@${directive.name}${hasArgs ? '(...)' : ''}\`${endTag ? ` ... \`@${endTag}\`` : ''}\n\n`);
              md.appendText(directive.summary);
              return new vscode.Hover(md, wordRange);
            }
          }
        }
        const offset = document.offsetAt(position);
        const startLine = Math.max(0, position.line - 1);
        const windowStart = document.offsetAt(new vscode.Position(startLine, 0));
        const windowEnd = document.offsetAt(document.lineAt(position.line).range.end);
        const snippet = document.getText(new vscode.Range(document.positionAt(windowStart), document.positionAt(windowEnd)));
        if (!/['"]/.test(snippet) || !/(?:config|Config::|__|trans|trans_choice|Lang::|@lang|@choice)/.test(snippet)) {
          return undefined;
        }
        const localOffset = offset - windowStart;
        const ref = namedReferences(snippet).find((r) => (r.kind === 'config' || r.kind === 'lang') && r.start <= localOffset && localOffset <= r.end);
        if (!ref) {
          return undefined;
        }
        const config = await nearest(document, 'config');
        const locale = ref.kind === 'lang' && config ? appLocale(await readText(vscode.Uri.joinPath(config, 'app.php'))) : undefined;
        const root = ref.kind === 'config' ? config
          : locale ? (await nearest(document, 'lang', locale)) ?? (await nearest(document, 'resources', 'lang', locale)) : undefined;
        if (!root) {
          return undefined;
        }
        const [filePart, ...rest] = ref.name.split('.');
        if (rest.length === 0) {
          return undefined;
        }
        const file = vscode.Uri.joinPath(root, `${filePart}.php`);
        const src = await readText(file);
        if (!src) {
          return undefined;
        }
        const dotted = rest.join('.');
        const entry = arrayKeys(src).find((item) => item.key === dotted);
        if (!entry) {
          return undefined;
        }
        const md = new vscode.MarkdownString();
        md.appendMarkdown(`\`${ref.name}\``);
        if (entry.value !== undefined) {
          md.appendMarkdown(` = \`${entry.value}\``);
        }
        md.appendMarkdown(`\n\n*${vscode.workspace.asRelativePath(file)}*`);
        return new vscode.Hover(md, new vscode.Range(document.positionAt(windowStart + ref.start), document.positionAt(windowStart + ref.end)));
      },
    }),
    vscode.languages.registerDocumentLinkProvider([{ language: 'blade' }, { language: 'php' }], { provideDocumentLinks: (document) => laravelLinks(workspace, document) }),
  ];
}
