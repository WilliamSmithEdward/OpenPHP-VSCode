// The integration suite: esbuild bundles this file into out/test/, and
// .vscode-test.mjs hands it to mocha inside a real VS Code that has a copy of
// fixtures/workspace open. Each test calls the command the editor itself calls
// for that feature, so a pass means the feature works in the product: the
// provider is registered, selected for PHP files, and answers correctly.

import * as assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { utimesSync } from 'node:fs';
import * as http from 'node:http';
import * as net from 'node:net';
import * as vscode from 'vscode';
import type { Profile } from '../core/profile';
import type { OpenPhpApi } from '../extension';
import { GROUPS } from '../launchpad';

const EXTENSION_ID = 'WilliamSmithE.openphp';

function fileUri(relative: string): vscode.Uri {
  const folder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(folder, 'the runner should open the fixture workspace');
  return vscode.Uri.joinPath(folder.uri, relative);
}

async function open(relative: string): Promise<vscode.TextDocument> {
  const document = await vscode.workspace.openTextDocument(fileUri(relative));
  await vscode.window.showTextDocument(document, { preview: false });
  return document;
}

/** The position `delta` characters into the first occurrence of `needle`. */
function at(document: vscode.TextDocument, needle: string, delta = 0): vscode.Position {
  const index = document.getText().indexOf(needle);
  assert.ok(index >= 0, `${document.uri.path} should contain ${needle}`);
  return document.positionAt(index + delta);
}

/** How long to wait for the file watcher to report a file written to disk: a busy CI runner has taken more than 15 seconds. */
const WATCHER_MS = 60000;

/** Polls until the check yields a value, failing with what never came. */
async function until<T>(produce: () => T | undefined | Promise<T | undefined>, message: string, timeoutMs = 15000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await produce();
    if (value !== undefined) {
      return value;
    }
    assert.ok(Date.now() < deadline, message);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** Throws away unsaved edits in every open document, so one test's typing does not reach the next. */
async function revertAll(): Promise<void> {
  for (const document of vscode.workspace.textDocuments.filter((candidate) => candidate.isDirty)) {
    await vscode.window.showTextDocument(document);
    await vscode.commands.executeCommand('workbench.action.files.revert');
  }
}

const labelOf = (item: vscode.CompletionItem): string => (typeof item.label === 'string' ? item.label : item.label.label);
const complete = (document: vscode.TextDocument, position: vscode.Position): Thenable<vscode.CompletionList> =>
  vscode.commands.executeCommand('vscode.executeCompletionItemProvider', document.uri, position);
const ourErrors = (uri: vscode.Uri): vscode.Diagnostic[] => vscode.languages.getDiagnostics(uri).filter((diagnostic) => diagnostic.source === 'OpenPHP');

suite('OpenPHP', () => {
  let api: OpenPhpApi;

  suiteSetup(async () => {
    const extension = vscode.extensions.getExtension<OpenPhpApi>(EXTENSION_ID);
    assert.ok(extension, `${EXTENSION_ID} should be loaded in the development host`);
    api = await extension.activate();
    await api.ready();
  });

  teardown(revertAll);

  test('indexes the workspace and the built-in stubs', () => {
    const { files, symbols, workspaceFiles, workspaceSymbols } = api.stats();
    assert.ok(files >= 8, `seven fixture files and the stubs should be indexed, got ${files}`);
    assert.ok(symbols > 300, `the stubs alone declare hundreds of symbols, got ${symbols}`);
    assert.ok(workspaceFiles >= 7 && workspaceFiles < files, `workspace file count (${workspaceFiles}) should exclude built-in stubs (total ${files})`);
    assert.ok(workspaceSymbols > 0 && workspaceSymbols < symbols, `workspace symbol count (${workspaceSymbols}) should exclude built-in stubs (total ${symbols})`);
  });

  test('registers every command the manifest contributes', async () => {
    const contributed: { command: string }[] = vscode.extensions.getExtension(EXTENSION_ID)!.packageJSON.contributes.commands;
    const registered = new Set(await vscode.commands.getCommands(true));
    assert.deepEqual(contributed.map((entry) => entry.command).filter((command) => !registered.has(command)), []);
  });

  test('shows the manifest\'s text from package.nls.json, with no placeholder left', () => {
    const manifest = JSON.stringify(vscode.extensions.getExtension(EXTENSION_ID)!.packageJSON);
    assert.deepEqual([...manifest.matchAll(/"%[^"%]+%"/g)].map((match) => match[0]), []);
    const settings = vscode.extensions.getExtension(EXTENSION_ID)!.packageJSON.contributes.configuration as { title: string }[];
    assert.deepEqual(settings.map((category) => category.title), ['PHP', 'Index', 'Problems', 'Formatting', 'Code Lens and Inlay Hints', 'Testing', 'Web Server', 'MCP Server']);
  });

  test('completes the members of a typed parameter', async () => {
    const document = await open('src/Service/Greeter.php');
    const labels = (await complete(document, at(document, '$user->getName', '$user->'.length))).items.map(labelOf);
    for (const expected of ['getName', 'rename', 'getRoles', 'status']) {
      assert.ok(labels.includes(expected), `${expected} should be offered, got ${labels.join(', ')}`);
    }
    assert.ok(!labels.includes('roles'), 'a private property is not offered outside its class');
  });

  test('completes while a statement is still being typed, and imports the class it inserts', async () => {
    const document = await open('public/index.php');
    const editor = vscode.window.activeTextEditor!;
    const end = document.lineAt(document.lineCount - 1).range.end;
    assert.ok(await editor.edit((edit) => edit.insert(end, '\n$role = new Rol')));
    const typed = document.lineAt(document.lineCount - 1).range.end;
    const role = (await complete(document, typed)).items.find((item) => labelOf(item) === 'Role');
    assert.ok(role, 'Role should be offered after `new Rol`');
    assert.deepEqual(role.additionalTextEdits?.map((edit) => edit.newText), ['\nuse App\\Model\\Role;']);

    // Accepting the suggestion applies its import, as the editor does, and typing goes on.
    const [importEdit] = role.additionalTextEdits!;
    assert.ok(await editor.edit((edit) => {
      edit.insert(importEdit.range.start, importEdit.newText);
      edit.insert(typed, 'e("x");\n$role->');
    }));
    assert.match(document.getText(), /use App\\Service\\Greeter;\r?\nuse App\\Model\\Role;/);
    // The editor adds the words of open files as plain-text suggestions; ours are the typed ones.
    const members = (await complete(document, document.lineAt(document.lineCount - 1).range.end)).items.filter((item) => item.kind !== vscode.CompletionItemKind.Text);
    assert.deepEqual(members.map(labelOf), ['title'], 'the unfinished `$role->` should still know its type');
    assert.equal(members[0].kind, vscode.CompletionItemKind.Property);
  });

  test('hovers a method call with its signature and summary', async () => {
    const document = await open('src/Service/Greeter.php');
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, 'getName', 2));
    const text = hovers.flatMap((hover) => hover.contents).map((content) => (typeof content === 'string' ? content : content.value)).join('\n');
    assert.match(text, /string User::getName\(\)/);
    assert.match(text, /The name shown in the page header\./);
    assert.doesNotMatch(text, /PHP manual/, 'the project\'s own code has no page in the manual');
  });

  test('shows a doc comment as Visual Studio shows XML documentation: hover, signature help and completion', async () => {
    const made = fileUri('src/Service/Area.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from(`<?php
namespace App\\Service;

class Area
{
    /**
     * ===== Measuring =====
     * The area, in square units.
     * ==========================
     *
     * @param float $scale How much to grow it by.
     * @return float The area.
     * @throws \\InvalidArgumentException When the scale is negative.
     */
    public function measure(float $scale): float { return $scale; }

    public function use(): void { $area = new Area(); $ar; strle; $this->measure(2); $this->me }
}
`));
    try {
      const document = await open('src/Service/Area.php');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, 'measure(2', 2));
      const hover = (hovers[0].contents[0] as vscode.MarkdownString).value;
      // Laid out as Visual Studio's Quick Info: the one line, then the summary, then each section under its name.
      assert.ok(hover.trimStart().startsWith('```openphp-code\nfloat Area::measure(float $scale)\n```'), `the declaration is the Quick Info line, got ${hover}`);
      // A banner is bold, and the rule under the summary makes no heading of it.
      assert.match(hover, /\*\*Measuring\*\*\n\nThe area, in square units\.\n\nParameters: {2}\n`\$scale` How much to grow it by\.\n\nReturns: {2}\nThe area\.\n\nExceptions: {2}\n`InvalidArgumentException` When the scale is negative\./);
      const help = await vscode.commands.executeCommand<vscode.SignatureHelp>('vscode.executeSignatureHelpProvider', document.uri, at(document, 'measure(2', 'measure('.length));
      assert.equal(help.signatures[0].label, 'float Area::measure(float $scale)');
      assert.deepEqual(help.signatures[0].parameters[0].label, ['float Area::measure('.length, 'float Area::measure(float $scale'.length], 'the parameter is marked where it is, past the return type');
      const param = help.signatures[0].parameters[0].documentation as vscode.MarkdownString;
      assert.equal(param.value, '`$scale` How much to grow it by.');
      const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, '$this->me', '$this->me'.length), undefined, 50);
      const item = list.items.find((candidate) => candidate.label === 'measure');
      assert.match((item?.documentation as vscode.MarkdownString | undefined)?.value ?? '', /Returns: {2}\nThe area\./, 'the chosen item shows the documentation');
      assert.equal(item?.detail, 'float Area::measure(float $scale)', 'the item\'s detail is the Quick Info line');
      // A variable's detail is its hover's line, and one of PHP's own names links to its page in the manual.
      const complete = async (text: string, label: string): Promise<vscode.CompletionItem | undefined> => (await vscode.commands.executeCommand<vscode.CompletionList>(
        'vscode.executeCompletionItemProvider', document.uri, at(document, text, text.length - 1), undefined, 300)).items.find((candidate) => candidate.label === label);
      assert.equal((await complete('$ar;', '$area'))?.detail, '(local variable) Area $area');
      assert.match(((await complete('strle;', 'strlen'))?.documentation as vscode.MarkdownString | undefined)?.value ?? '',
        /Get string length[^]*\[PHP manual\]\(https:\/\/www\.php\.net\/manual-lookup\.php\?pattern=strlen&scope=quickref\)/);
      // Where an argument starts, the parameter can be passed by name.
      const named = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, 'measure(2', 'measure('.length));
      assert.equal(named.items.find((candidate) => candidate.label === 'scale:')?.insertText, 'scale: ', 'the parameter is offered by name');
    } finally {
      await vscode.workspace.fs.delete(made);
    }
  });

  test('hovers a built-in function from the stubs, once', async () => {
    const document = await open('src/Service/Greeter.php');
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, 'sprintf', 2));
    assert.equal(hovers.length, 1, 'the editor\'s own basic PHP hover is switched off by default');
    const text = (hovers[0].contents[0] as vscode.MarkdownString).value;
    assert.match(text, /string sprintf\(string \$format, mixed \.\.\.\$values\)/);
    // The manual's words for it: what it does, each parameter, and what it returns.
    assert.match(text, /Return a formatted string\n\nParameters: {2}\n`\$format` The format string is composed of[^\n]*\n\nReturns: {2}\nReturns a string produced according to the formatting string \$format\./);
    assert.match(text, /\[PHP manual\]\(https:\/\/www\.php\.net\/manual-lookup\.php\?pattern=sprintf&scope=quickref\)/);
    // A construct written like a function is described as one.
    const made = fileUri('src/Service/Construct.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from('<?php\n$pair = array(1, 2);\n'));
    try {
      const construct = await open('src/Service/Construct.php');
      const [hover] = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', construct.uri, at(construct, 'array(', 2));
      assert.match((hover.contents[0] as vscode.MarkdownString).value, /array array\(mixed \.\.\.\$values\)\n```\n+Create an array\n[^]*pattern=array&scope=quickref/);
    } finally {
      await vscode.workspace.fs.delete(made);
    }
  });

  test('follows a WordPress hook from where it is listened to, to where it is fired', async () => {
    const document = await open('src/Hooks/listeners.php');
    const loaded = at(document, 'openphp_loaded', 3);
    const [fired, ...more] = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, loaded);
    assert.ok(fired && more.length === 0, 'the hook is fired in one place');
    assert.match(fired.uri.path, /src\/Hooks\/events\.php$/);
    const events = await vscode.workspace.openTextDocument(fired.uri);
    assert.equal(events.getText(fired.range), 'openphp_loaded');

    const references = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeReferenceProvider', document.uri, loaded);
    assert.deepEqual(references.map((location) => location.uri.path.replace(/^.*\//, '')).sort(), ['events.php', 'listeners.php']);

    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, 'openphp/title', 3));
    const text = hovers.flatMap((hover) => hover.contents).map((content) => (typeof content === 'string' ? content : content.value)).join('\n');
    assert.match(text, /Hook `openphp\/title`/);
    assert.match(text, /Fired in 1 place; listened to in 1 place\./);

    // In an empty hook name, the hooks the workspace fires, replacing what is between the quotes.
    const empty = at(document, "''", 1);
    const items = (await complete(document, empty)).items.filter((item) => item.kind === vscode.CompletionItemKind.Event);
    assert.deepEqual(items.map(labelOf).sort(), ['openphp/title', 'openphp_loaded']);
    assert.ok((items[0].range as vscode.Range).isEmpty, 'an empty name is replaced from the caret');
    // The hook chosen in the list is described as its hover describes it.
    const described = (await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, empty, undefined, 50))
      .items.find((item) => labelOf(item) === 'openphp/title');
    assert.match((described?.documentation as vscode.MarkdownString | undefined)?.value ?? '', /Hook `openphp\/title`\n\nFired in 1 place; listened to in 1 place\./);
  });

  test('follows a Symfony route from where it is used to its #[Route], under the class\'s name prefix', async () => {
    const document = await open('src/Controller/BlogController.php');
    const used = at(document, "generateUrl('blog_show", "generateUrl('".length + 2);
    const [declared, ...more] = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, used);
    assert.ok(declared && more.length === 0, 'the route is declared in one place');
    assert.equal(document.getText(declared.range), 'show');

    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, used);
    const text = hovers.flatMap((hover) => hover.contents).map((content) => (typeof content === 'string' ? content : content.value)).join('\n');
    assert.match(text, /Route `blog_show` `\/blog\/\{slug\}`/);
    assert.match(text, /Declared in 1 place; used in 1 place\./);

    const items = (await complete(document, at(document, "generateUrl('')", "generateUrl('".length))).items
      .filter((item) => item.kind === vscode.CompletionItemKind.Reference);
    assert.deepEqual(items.map((item) => `${labelOf(item)} ${item.detail}`).sort(), ['blog_list /blog/', 'blog_show /blog/{slug}']);
  });

  test('goes to a definition in another file', async () => {
    const document = await open('src/Service/Greeter.php');
    const [location] = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, at(document, 'getName', 2));
    assert.ok(location, 'getName should resolve');
    assert.equal(location.uri.toString(), fileUri('src/Model/User.php').toString());
    const target = await vscode.workspace.openTextDocument(location.uri);
    assert.equal(target.getText(location.range), 'getName');
    assert.match(target.lineAt(location.range.start.line).text, /public function getName/);
  });

  test('finds references across the workspace', async () => {
    const document = await open('src/Model/User.php');
    const locations = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeReferenceProvider', document.uri, at(document, 'function getName', 'function '.length));
    const files = locations.map((location) => vscode.workspace.asRelativePath(location.uri)).sort();
    assert.deepEqual(files, ['public/index.php', 'src/Model/User.php', 'src/Service/Greeter.php', 'src/Syntax/Zoo.php']);
  });

  test('renames a method everywhere it is used', async () => {
    const document = await open('src/Model/User.php');
    const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', document.uri, at(document, 'function rename', 'function '.length), 'changeName');
    assert.ok(await vscode.workspace.applyEdit(edit));
    assert.match(document.getText(), /public function changeName\(string \$name/);
    const index = await vscode.workspace.openTextDocument(fileUri('public/index.php'));
    assert.match(index.getText(), /\$user->changeName\('Grace'\)->getName\(\)/);
  });

  test('creates a method a class calls on $this but does not have', async () => {
    const made = fileUri('src/Service/Draft.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from('<?php\nnamespace App\\Service;\n\nfinal class Draft\n{\n    public function run(): void\n    {\n        $this->prepare(1);\n    }\n}\n'));
    try {
      const document = await open('src/Service/Draft.php');
      const position = at(document, 'prepare', 2);
      // A slow machine may not have taken in the new file yet when first asked.
      const create = await until(async () => {
        const fixes = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', document.uri, new vscode.Range(position, position), vscode.CodeActionKind.QuickFix.value);
        return fixes.find((fix) => fix.title === "Create method 'prepare()'" && fix.edit);
      }, 'the fix should be offered');
      assert.ok(create.edit);
      await vscode.workspace.applyEdit(create.edit);
      assert.match(document.getText(), /private function prepare\(int \$arg1\)\n    \{\n        throw new \\LogicException\('Not implemented\.'\);\n    \}\n\}\n$/);
    } finally {
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
      await vscode.workspace.fs.delete(made);
    }
  });

  test("renames a method from the string an array callable names it by, and its 'Class::method' strings with it", async () => {
    const made = fileUri('public/callable.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from("<?php\nuse App\\Model\\User;\n$u = new User('a');\n$f = [$u, 'getName'];\n$g = [User::class, \"getName\"];\n$s = 'App\\\\Model\\\\User::getName';\n$h = ['getName', 'getName'];\n"));
    try {
      const document = await open('public/callable.php');
      const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', document.uri, at(document, "'getName'", 2), 'fullName');
      const changes = edit.entries().map(([uri, edits]) => `${vscode.workspace.asRelativePath(uri)}: ${edits.length}`).sort();
      assert.ok(changes.includes('public/callable.php: 3'), `the three callables in the file, and not the plain pair, got ${changes.join(', ')}`);
      assert.ok(changes.some((change) => change.startsWith('src/Model/User.php')), `the declaration is renamed too, got ${changes.join(', ')}`);
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, '"getName"', 2));
      assert.ok(hovers.some((hover) => hover.contents.some((part) => (typeof part === 'string' ? part : part.value).includes('User::getName()'))), 'the string hovers as the method');
    } finally {
      await vscode.workspace.fs.delete(made);
    }
  });

  test('goes from a data provider named in an attribute to its method, and finds it there', async () => {
    const document = await open('tests/GreeterTest.php');
    const targets = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>('vscode.executeDefinitionProvider', document.uri, at(document, "'greetings'", 3));
    const line = targets.map((target) => ('targetRange' in target ? target.targetRange : target.range).start.line);
    assert.deepEqual(line, [at(document, 'function greetings', 0).line]);
    const found = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeReferenceProvider', document.uri, at(document, 'function greetings', 'function '.length));
    assert.ok(found.some((location) => location.range.start.line === at(document, "'greetings'", 0).line), 'the attribute is a reference to the method');
  });

  test('renames a local variable with its dollar sign, inside its function only', async () => {
    const document = await open('src/Service/Greeter.php');
    const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', document.uri, at(document, '$user->getName', 1), 'person');
    assert.ok(await vscode.workspace.applyEdit(edit));
    assert.match(document.getText(), /greet\(User \$person, .*\n.*\n\s+\$name = \$person->getName\(\)/);
    assert.match(document.getText(), /titles\(User \$user\)/, 'the other method\'s $user is a different variable');
  });

  test('shows signature help with the active parameter', async () => {
    const document = await open('public/index.php');
    const position = at(document, 'greet($user', 'greet($user'.length);
    assert.ok(await vscode.window.activeTextEditor!.edit((edit) => edit.insert(position, ', ')));
    const help = await vscode.commands.executeCommand<vscode.SignatureHelp>('vscode.executeSignatureHelpProvider', document.uri, position.translate(0, 2), ',');
    assert.equal(help.signatures[0].label, "string Greeter::greet(User $user, string $greeting = 'Hello')");
    assert.equal(help.activeParameter, 1);
  });

  test('outlines a file and finds symbols across the workspace', async () => {
    const document = await open('src/Model/User.php');
    const [user] = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', document.uri);
    assert.equal(user.name, 'User');
    assert.equal(user.kind, vscode.SymbolKind.Class);
    assert.deepEqual(user.children.map((child) => child.name), ['ADMIN', 'roles', '__construct', 'name', 'status', 'getName', 'rename', 'addRole', 'getRoles']);

    const found = await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', 'Greet');
    const classes = found.filter((symbol) => symbol.kind === vscode.SymbolKind.Class);
    assert.deepEqual(classes.map((symbol) => `${symbol.containerName}\\${symbol.name}`).sort(), ['App\\Service\\Greeter', 'App\\Tests\\GreeterTest']);
    // Members are found too, by the letters of their names in order or by their full name.
    const [method] = await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', 'Greeter::gr');
    assert.equal(`${method.containerName}::${method.name}`, 'App\\Service\\Greeter::greet');
    const abbreviated = await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', 'tGrBN');
    assert.ok(abbreviated.some((symbol) => symbol.name === 'testGreetsByName'), abbreviated.map((symbol) => symbol.name).join(', '));
  });

  test('highlights a variable\'s occurrences, telling writes from reads', async () => {
    const document = await open('src/Service/Greeter.php');
    const highlights = await vscode.commands.executeCommand<vscode.DocumentHighlight[]>('vscode.executeDocumentHighlights', document.uri, at(document, '$titles', 1));
    const { Read, Write } = vscode.DocumentHighlightKind;
    assert.deepEqual(highlights.map((highlight) => highlight.kind), [Write, Write, Read]);
  });

  test('reports a syntax error as it is typed and clears it when fixed', async () => {
    const clean = await open('src/Syntax/Zoo.php');
    const document = await open('public/index.php');
    assert.ok(await vscode.window.activeTextEditor!.edit((edit) => edit.insert(new vscode.Position(document.lineCount, 0), '\n$broken = ;\n')));
    const [error] = await until(() => (ourErrors(document.uri).length > 0 ? ourErrors(document.uri) : undefined), 'the broken statement should be reported');
    assert.equal(error.message, "Unexpected ';'");
    assert.equal(error.range.start.line, document.lineCount - 2);
    // The fixture holds `${...}` in strings, which PHP accepts with a deprecation, and so does the extension.
    const deprecated = (diagnostic: vscode.Diagnostic): boolean => diagnostic.code === 'deprecated' && diagnostic.message.startsWith('Using ${');
    assert.deepEqual(ourErrors(clean.uri).filter((diagnostic) => !deprecated(diagnostic)), [], 'the syntax fixture is valid PHP and must stay clean');
    assert.equal(ourErrors(clean.uri).length, 3, 'each `${...}` in the fixture is deprecated');
    await revertAll();
    await until(() => (ourErrors(document.uri).length === 0 ? true : undefined), 'the error should clear once the text is valid again');
  });

  test('reports what PHP refuses to compile in code that parses', async () => {
    const document = await open('public/index.php');
    // `strlen` takes its argument by value, which the stubs say, so `[]` is read here; `array_push` takes it by reference.
    assert.ok(await vscode.window.activeTextEditor!.edit((edit) => edit.insert(new vscode.Position(document.lineCount, 0), '\narray_push($list[], 1);\n$length = strlen($list[]);\n')));
    const refused = (): vscode.Diagnostic[] => ourErrors(document.uri).filter((diagnostic) => diagnostic.severity === vscode.DiagnosticSeverity.Error);
    const errors = await until(() => (refused().length > 0 ? refused() : undefined), 'reading a new item should be reported');
    assert.deepEqual(errors.map((error) => [error.message.split(':')[0], error.range.start.line]), [['Expected an index', document.lineCount - 2]]);
    await revertAll();
    await until(() => (refused().length === 0 ? true : undefined), 'the error should clear once the text is valid again');
  });

  test('shows a type hierarchy, implementations and parameter name hints', async () => {
    const document = await open('src/Service/Problems.php');
    const [item] = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>('vscode.prepareTypeHierarchy', document.uri, at(document, 'Problems implements', 1));
    assert.equal(item.detail, 'App\\Service\\Problems');
    const parents = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>('vscode.provideSupertypes', item);
    assert.deepEqual(parents.map((parent) => parent.name), ['Countable']);
    const children = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>('vscode.provideSubtypes', parents[0]);
    assert.ok(children.some((child) => child.detail === 'App\\Service\\Problems'), 'the fixture class should be listed under Countable');

    const implementations = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeImplementationProvider', document.uri, at(document, 'Countable', 1));
    assert.ok(implementations.some((location) => location.uri.path.endsWith('/src/Service/Problems.php')), 'the fixture class implements Countable');

    const page = await open('public/index.php');
    const whole = new vscode.Range(new vscode.Position(0, 0), page.positionAt(page.getText().length));
    const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>('vscode.executeInlayHintProvider', page.uri, whole);
    const shown = hints.map((hint) => `${typeof hint.label === 'string' ? hint.label : hint.label.map((part) => part.value).join('')}${page.getText(new vscode.Range(hint.position, hint.position.translate(0, 5)))}`);
    assert.ok(shown.includes("name:'Ada'") && shown.includes("name:'Grac"), `the literal arguments should be named, got ${shown.join(' ')}`);

    // Semantic colors: each name typed by what it resolves to, decoded from the editor's five numbers a token.
    const legend = await vscode.commands.executeCommand<vscode.SemanticTokensLegend>('vscode.provideDocumentRangeSemanticTokensLegend', page.uri);
    const encoded = await vscode.commands.executeCommand<vscode.SemanticTokens>('vscode.provideDocumentRangeSemanticTokens', page.uri, whole);
    const tokens: string[] = [];
    for (let n = 0, line = 0, column = 0; n < encoded.data.length; n += 5) {
      const [lines, columns, length, type, bits] = encoded.data.slice(n, n + 5);
      column = lines === 0 ? column + columns : columns;
      line += lines;
      const modifiers = legend.tokenModifiers.filter((_, bit) => bits & (1 << bit));
      tokens.push([page.getText(new vscode.Range(line, column, line, column + length)), legend.tokenTypes[type], ...modifiers].join('.'));
    }
    for (const expected of ['User.class', 'Greeter.class', 'greet.method', 'PHP_EOL.variable.readonly.defaultLibrary', 'str_replace.function.defaultLibrary']) {
      assert.ok(tokens.includes(expected), `${expected} should be among the semantic tokens, got ${tokens.join(' ')}`);
    }
  });

  test('shows who calls a method and what it calls, and counts references in a code lens', async () => {
    const document = await open('src/Service/Greeter.php');
    const [item] = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>('vscode.prepareCallHierarchy', document.uri, at(document, 'function greet', 'function '.length));
    assert.equal(item.name, 'greet');
    const incoming = await vscode.commands.executeCommand<vscode.CallHierarchyIncomingCall[]>('vscode.provideIncomingCalls', item);
    const callers = incoming.map((call) => `${call.from.name}:${call.fromRanges.length}`).sort();
    assert.deepEqual(callers, ['public/index.php:1', 'testFails:1', 'testGreetsByName:1', 'testGreetsWith:1'].sort());
    const outgoing = await vscode.commands.executeCommand<vscode.CallHierarchyOutgoingCall[]>('vscode.provideOutgoingCalls', item);
    assert.deepEqual(outgoing.map((call) => call.to.name).sort(), ['getName', 'sprintf']);

    const user = await open('src/Model/User.php');
    const [construct] = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>('vscode.prepareCallHierarchy', user.uri, at(user, '__construct', 2));
    const made = await vscode.commands.executeCommand<vscode.CallHierarchyIncomingCall[]>('vscode.provideIncomingCalls', construct);
    assert.ok(made.some((call) => call.from.name === 'public/index.php'), 'a `new User` is a call to the constructor');
    const [byClass] = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>('vscode.prepareCallHierarchy', user.uri, at(user, 'class User', 'class '.length));
    assert.equal(byClass?.name, '__construct', 'the hierarchy of a class is its constructor\'s');

    const titles = async (shown: vscode.TextDocument): Promise<string[]> =>
      (await vscode.commands.executeCommand<vscode.CodeLens[]>('vscode.executeCodeLensProvider', shown.uri, 100)).map((lens) => `${shown.getText(lens.range)}: ${lens.command?.title}`);
    assert.deepEqual((await titles(document)).sort(), ['Greeter: 6 references', 'greet: 4 references', 'titles: 0 references']);
    const zoo = await titles(await open('src/Syntax/Zoo.php'));
    for (const expected of ['Shape: 1 implementation', 'area: 0 implementations', 'Polygon: 0 implementations', 'Describes: used by 1 class',
      'area: implements Shape::area', 'jsonSerialize: implements JsonSerializable::jsonSerialize']) {
      assert.ok(zoo.includes(expected), `${expected} should be among ${zoo.join(', ')}`);
    }
    const config = vscode.workspace.getConfiguration('openphp.codeLens');
    await config.update('references', false, vscode.ConfigurationTarget.Workspace);
    await config.update('implementations', false, vscode.ConfigurationTarget.Workspace);
    try {
      assert.deepEqual(await titles(document), [], 'both counts can be turned off');
    } finally {
      await config.update('references', undefined, vscode.ConfigurationTarget.Workspace);
      await config.update('implementations', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });

  test('goes to the method a method overrides and to the class of a variable, folds, selects, links and organizes imports', async () => {
    const zoo = await open('src/Syntax/Zoo.php');
    const [base] = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDeclarationProvider', zoo.uri, at(zoo, 'abstract public function area', 'abstract public function '.length));
    assert.equal(base?.range.start.line, at(zoo, 'public function area(): float;').line, 'Polygon::area is declared by Shape::area');

    const page = await open('public/index.php');
    const [type] = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeTypeDefinitionProvider', page.uri, at(page, '$user->rename', 1));
    assert.ok(type?.uri.path.endsWith('/src/Model/User.php'), 'the type of $user is User');

    const greeter = await open('src/Service/Greeter.php');
    const folds = await vscode.commands.executeCommand<vscode.FoldingRange[]>('vscode.executeFoldingRangeProvider', greeter.uri);
    const shown = folds.map((fold) => `${fold.start + 1}-${fold.end + 1}`);
    assert.ok(shown.includes('9-24') && shown.includes('11-14') && shown.includes('20-21'), `the class, a method and a loop should fold, got ${shown.join(' ')}`);
    const [selection] = await vscode.commands.executeCommand<vscode.SelectionRange[]>('vscode.executeSelectionRangeProvider', greeter.uri, [at(greeter, '$user->getName', 1)]);
    const grown: string[] = [];
    for (let range: vscode.SelectionRange | undefined = selection; range; range = range.parent) {
      grown.push(greeter.getText(range.range));
    }
    assert.ok(grown.includes('$user->getName()') && grown.includes('$name = $user->getName()'), `the selection should grow through the call, got ${grown.slice(0, 4).join(' | ')}`);

    const made = fileUri('public/linked.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from([
      '<?php', 'use App\\Service\\Greeter;', 'use App\\Model\\Role;', 'use App\\Model\\User;', '',
      "require __DIR__ . '/index.php';", "$g = new Greeter();", "$n = $g->greet(new User('x'));", "function make() { return new User('y'); }", '$list = array(1, 2);', '',
    ].join('\n')));
    const config = vscode.workspace.getConfiguration('openphp.inlayHints');
    try {
      const linked = await open('public/linked.php');
      const links = await vscode.commands.executeCommand<vscode.DocumentLink[]>('vscode.executeLinkProvider', linked.uri);
      assert.ok(links.some((link) => link.target?.path.endsWith('/public/index.php')), 'the required file is a link');

      // Fix All, as `source.fixAll` in `editor.codeActionsOnSave` asks for it, takes out the unused import.
      const whole0 = new vscode.Range(new vscode.Position(0, 0), linked.positionAt(linked.getText().length));
      const [fix] = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', linked.uri, whole0, vscode.CodeActionKind.SourceFixAll.value);
      assert.equal(fix?.title, 'Fix all: remove unused imports');
      await vscode.workspace.applyEdit(fix.edit!);
      assert.ok(!linked.getText().includes('Role'), linked.getText());

      const organize = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', linked.uri, new vscode.Range(0, 0, 0, 0), vscode.CodeActionKind.SourceOrganizeImports.value);
      const action = organize.find((candidate) => candidate.title === 'Organize imports');
      assert.ok(action?.edit, 'Organize Imports should be offered');
      await vscode.workspace.applyEdit(action.edit);
      assert.match(linked.getText(), /^<\?php\nuse App\\Model\\User;\nuse App\\Service\\Greeter;\n\nrequire/);

      await config.update('variableTypes', true, vscode.ConfigurationTarget.Workspace);
      await config.update('returnTypes', true, vscode.ConfigurationTarget.Workspace);
      const whole = new vscode.Range(new vscode.Position(0, 0), linked.positionAt(linked.getText().length));
      const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>('vscode.executeInlayHintProvider', linked.uri, whole);
      const labels = hints.map((hint) => (typeof hint.label === 'string' ? hint.label : hint.label.map((part) => part.value).join('')));
      assert.ok(labels.includes(': string') && labels.includes(': App\\Model\\User'), `the type of $n and what make() returns should be shown, got ${labels.join(' ')}`);
      const returned = hints.find((hint) => hint.kind === vscode.InlayHintKind.Type && hint.textEdits?.length);
      assert.equal(returned?.textEdits?.[0].newText, ': User', 'accepting the hint writes the type as the imports name it');

      // Right-click > Refactor... lists what the selection can be rewritten as.
      const call = new vscode.Range(at(linked, '$g->greet'), at(linked, "$g->greet(new User('x'))", "$g->greet(new User('x'))".length));
      const refactors = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', linked.uri, call, vscode.CodeActionKind.Refactor.value);
      const titles = refactors.map((candidate) => candidate.title);
      assert.ok(titles.includes('Introduce variable $greet'), `the selected call can become a variable, got ${titles.join(', ')}`);
      const short = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', linked.uri, new vscode.Range(at(linked, 'array(', 2), at(linked, 'array(', 2)), vscode.CodeActionKind.Refactor.value);
      const convert = short.find((candidate) => candidate.title === 'Convert to short array syntax');
      assert.ok(convert?.edit && convert.kind?.value === 'refactor.rewrite', 'array() can be written as []');
      await vscode.workspace.applyEdit(convert.edit);
      assert.match(linked.getText(), /\$list = \[1, 2\];/);

      const editor = await vscode.window.showTextDocument(linked);
      editor.selection = new vscode.Selection(at(linked, 'new Greeter', 5), at(linked, 'new Greeter', 5));
      await vscode.commands.executeCommand('openphp.copyQualifiedName');
      assert.equal(await vscode.env.clipboard.readText(), 'App\\Service\\Greeter');
    } finally {
      await config.update('variableTypes', undefined, vscode.ConfigurationTarget.Workspace);
      await config.update('returnTypes', undefined, vscode.ConfigurationTarget.Workspace);
      await revertAll();
      await vscode.workspace.fs.delete(made);
    }
  });

  test('traces what a class needs and what needs it', async () => {
    const document = await open('src/Service/Greeter.php');
    const editor = await vscode.window.showTextDocument(document);
    const named = async (locations: vscode.Location[]): Promise<string[]> => Promise.all(locations.map(async (location) =>
      `${vscode.workspace.asRelativePath(location.uri)}: ${(await vscode.workspace.openTextDocument(location.uri)).getText(location.range)}`));
    try {
      // From inside a method, the class around it; built-ins such as sprintf() are left out.
      editor.selection = new vscode.Selection(at(document, '$titles = '), at(document, '$titles = '));
      const needs = await vscode.commands.executeCommand<vscode.Location[]>('openphp.showDependencies');
      assert.deepEqual(await named(needs), ['src/Model/User.php: User']);

      editor.selection = new vscode.Selection(at(document, 'class Greeter', 6), at(document, 'class Greeter', 6));
      const needed = await vscode.commands.executeCommand<vscode.Location[]>('openphp.showDependants');
      // The test class, and the code at file level in index.php, once each; the `use` lines are only imports.
      // An earlier test leaves another file that names Greeter open, so the list is checked for these, not matched whole.
      const found = await named(needed);
      for (const expected of ['public/index.php: Greeter', 'tests/GreeterTest.php: GreeterTest']) {
        assert.equal(found.filter((entry) => entry === expected).length, 1, `${expected} once in ${found.join(', ')}`);
      }
      const lines = await Promise.all(needed.map(async (location) => (await vscode.workspace.openTextDocument(location.uri)).lineAt(location.range.start.line).text));
      assert.ok(lines.every((line) => !/^use /.test(line)), lines.join('\n'));
    } finally {
      await vscode.commands.executeCommand('closeReferenceSearch');
    }
  });

  test('renames the file of a class named after it, with the class', async () => {
    const folder = fileUri('src/Model/Parts');
    const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, 'Widget.php'), encode('<?php\nnamespace App\\Model\\Parts;\n\nclass Widget\n{\n}\n'));
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, 'make.php'), encode('<?php\nnamespace App\\Model\\Parts;\n\n$w = new Widget();\n'));
    try {
      const widget = await open('src/Model/Parts/Widget.php');
      const edit = await until(async () => {
        const made = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', widget.uri, at(widget, 'class Widget', 'class '.length), 'Gadget');
        return made.entries().some(([uri]) => uri.path.endsWith('/make.php')) && made.entries().some(([uri]) => uri.path.endsWith('/Gadget.php')) ? made : undefined;
      }, 'the use in make.php should be indexed and renamed');
      assert.ok(await vscode.workspace.applyEdit(edit));
      const names = (await vscode.workspace.fs.readDirectory(folder)).map(([name]) => name).sort();
      assert.deepEqual(names, ['Gadget.php', 'make.php']);
      assert.match((await vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder, 'Gadget.php'))).getText(), /class Gadget/);
      assert.match((await vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder, 'make.php'))).getText(), /new Gadget\(\)/);
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
    }
  });

  test('says where composer.json\'s PSR-4 map would not find a class, and puts the namespace right', async () => {
    const folder = fileUri('src/Model/Mapped');
    const namer = vscode.Uri.joinPath(folder, 'namesMappedThing.php');
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, 'Thing.php'), new TextEncoder().encode('<?php\nnamespace App\\Models\\Mapped;\n\nclass Thing\n{\n}\n'));
    await vscode.workspace.fs.writeFile(namer, new TextEncoder().encode('<?php\nuse App\\Models\\Mapped\\Thing;\n\nfunction namesMappedThing(): Thing { return new \\App\\Models\\Mapped\\Thing(); }\n'));
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, 'Misnamed.php'), new TextEncoder().encode('<?php\nnamespace App\\Model\\Mapped;\n\nclass MappedRightly\n{\n}\n'));
    // The edit of a fix that searches the project is worked out when the fix is chosen: the last argument asks for it.
    const fixes = (uri: vscode.Uri, range: vscode.Range): Thenable<vscode.CodeAction[]> =>
      vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', uri, range, vscode.CodeActionKind.QuickFix.value, 10);
    try {
      // Indexed from its text: the watcher can take longer than the wait to see a file in a new folder.
      await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', namer);
      const thing = await open('src/Model/Mapped/Thing.php');
      const found = await until(() => ourErrors(thing.uri).find((diagnostic) => diagnostic.code === 'psr4'), 'the namespace should be reported');
      assert.match(found.message, /maps this folder to the namespace App\\Model\\Mapped, so the autoloader looks here for App\\Model\\Mapped\\Thing/);
      const offered = await fixes(thing.uri, found.range);
      const fix = offered.find((action) => action.title === 'Change to App\\Model\\Mapped');
      assert.ok(fix?.edit, offered.map((action) => action.title).join(', '));
      assert.ok(await vscode.workspace.applyEdit(fix.edit));
      assert.match(thing.getText(), /^namespace App\\Model\\Mapped;$/m);
      // The file that named the class names it still.
      assert.equal((await vscode.workspace.openTextDocument(namer)).getText(), '<?php\nuse App\\Model\\Mapped\\Thing;\n\nfunction namesMappedThing(): Thing { return new \\App\\Model\\Mapped\\Thing(); }\n');
      await until(() => (ourErrors(thing.uri).some((diagnostic) => diagnostic.code === 'psr4') ? undefined : true), 'the problem should clear');
      // A file not named after its class is renamed after it.
      const misnamed = await open('src/Model/Mapped/Misnamed.php');
      const name = await until(() => ourErrors(misnamed.uri).find((diagnostic) => diagnostic.code === 'psr4'), 'the file name should be reported');
      const rename = (await fixes(misnamed.uri, name.range)).find((action) => action.title === 'Rename the file to MappedRightly.php');
      assert.ok(rename?.edit);
      assert.ok(await vscode.workspace.applyEdit(rename.edit));
      assert.ok((await vscode.workspace.fs.readDirectory(folder)).some(([file]) => file === 'MappedRightly.php'));
    } finally {
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
    }
  });

  test('reports syntax newer than the PHP version the project is for', async () => {
    const uri = fileUri('src/Suit.php');
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode('<?php\nnamespace App;\n\nenum Suit\n{\n    case Hearts;\n}\n'));
    const setting = vscode.workspace.getConfiguration('openphp.php');
    try {
      await setting.update('version', '8.0', vscode.ConfigurationTarget.Workspace);
      const suit = await open('src/Suit.php');
      const found = await until(() => ourErrors(suit.uri).find((diagnostic) => diagnostic.code === 'php-version'), 'the enum should be reported');
      assert.strictEqual(found.message, 'An enum needs PHP 8.1, and this project is for PHP 8.0 (openphp.php.version).');
      assert.strictEqual(found.severity, vscode.DiagnosticSeverity.Error);
      await setting.update('version', undefined, vscode.ConfigurationTarget.Workspace);
      await until(() => (ourErrors(suit.uri).some((diagnostic) => diagnostic.code === 'php-version') ? undefined : true), 'the problem should clear');
    } finally {
      await setting.update('version', undefined, vscode.ConfigurationTarget.Workspace);
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(uri);
    }
  });

  test('extracts an interface to a new file beside the class, which the index then knows', async () => {
    const folder = fileUri('src/Model/Shapes');
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folder, 'Square.php'),
      new TextEncoder().encode('<?php\nnamespace App\\Model\\Shapes;\n\nclass Square\n{\n    public function side(): float\n    {\n        return 1.0;\n    }\n}\n'));
    try {
      const square = await open('src/Model/Shapes/Square.php');
      const position = at(square, 'class Square', 'class '.length);
      const offered = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', square.uri, new vscode.Range(position, position), vscode.CodeActionKind.RefactorExtract.value);
      const action = offered.find((candidate) => candidate.title === 'Extract interface SquareInterface');
      assert.ok(action?.edit, `Extract interface should be offered on the class name; got ${offered.map((candidate) => candidate.title).join(', ')}`);
      assert.ok(await vscode.workspace.applyEdit(action.edit));
      assert.match(square.getText(), /class Square implements SquareInterface\n/);
      const made = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(folder, 'SquareInterface.php'));
      // A new file ends its lines as files.eol says.
      assert.equal(made.getText().replace(/\r\n/g, '\n'), '<?php\n\nnamespace App\\Model\\Shapes;\n\ninterface SquareInterface\n{\n    public function side(): float;\n}\n');
      const hierarchy = await until(async () => {
        const items = await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>('vscode.prepareTypeHierarchy', square.uri, position);
        const supers = items?.[0] ? await vscode.commands.executeCommand<vscode.TypeHierarchyItem[]>('vscode.provideSupertypes', items[0]) : [];
        return supers.some((item) => item.name === 'SquareInterface') ? supers : undefined;
      }, 'the new interface should be indexed as the class\'s supertype');
      assert.ok(hierarchy);
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
    }
  });

  test('formats a document, and only the selected lines of a range', async () => {
    const document = await open('src/Service/Greeter.php');
    const original = document.getText();
    const options = { tabSize: 4, insertSpaces: true };
    assert.deepEqual(await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', document.uri, options) ?? [], [], 'the fixture is formatted already');
    const messy = original.replace('        $name = $user->getName();', '$name=$user->getName();   ').replace('        $titles = [];', '  $titles = [];');
    assert.ok(await vscode.window.activeTextEditor!.edit((edit) => edit.replace(new vscode.Range(new vscode.Position(0, 0), document.positionAt(original.length)), messy)));
    const line = at(document, '$name=').line;
    const ranged = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatRangeProvider', document.uri, new vscode.Range(line, 0, line, 5), options);
    assert.ok(ranged.length > 0 && ranged.every((edit) => edit.range.start.line === line), 'a range format should touch its own lines only');
    await vscode.commands.executeCommand('editor.action.formatDocument');
    await until(() => (document.getText() === original ? true : undefined), 'formatting should restore the fixture');
  });

  test('puts braces where the brace style says', async () => {
    const document = await open('src/Service/Greeter.php');
    const setting = vscode.workspace.getConfiguration('openphp.format');
    try {
      await setting.update('braces', 'k&r', vscode.ConfigurationTarget.Workspace);
      const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', document.uri, { tabSize: 4, insertSpaces: true });
      const classLine = at(document, 'class Greeter').line;
      assert.ok(edits.some((edit) => edit.range.start.line === classLine && edit.range.end.line === classLine + 1 && edit.newText === ' '),
        `the class's brace should move up to its line; got ${JSON.stringify(edits.map((edit) => [edit.range.start.line, edit.range.end.line, edit.newText]))}`);
      await setting.update('braces', 'per', vscode.ConfigurationTarget.Workspace);
      assert.deepEqual(await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', document.uri, { tabSize: 4, insertSpaces: true }) ?? [], [],
        'the fixture is written in PER style');
    } finally {
      await setting.update('braces', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });

  test('formats by a coding style preset, a setting written anywhere winning over it', async () => {
    const made = fileUri('public/styled.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from('<?php\nfunction f($a)\n{\n    if ($a) {\n        $x = 1;\n        $long = 2;\n    }\n}\n'));
    const setting = vscode.workspace.getConfiguration('openphp.format');
    const formatted = async (document: vscode.TextDocument): Promise<string> => {
      const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', document.uri, { tabSize: 4, insertSpaces: true }) ?? [];
      return [...edits].sort((a, b) => document.offsetAt(b.range.start) - document.offsetAt(a.range.start))
        .reduce((text, edit) => text.slice(0, document.offsetAt(edit.range.start)) + edit.newText + text.slice(document.offsetAt(edit.range.end)), document.getText());
    };
    try {
      const document = await open('public/styled.php');
      await setting.update('preset', 'wordpress', vscode.ConfigurationTarget.Workspace);
      assert.equal(await formatted(document), '<?php\nfunction f($a) {\n\tif ($a) {\n\t\t$x    = 1;\n\t\t$long = 2;\n\t}\n}\n', 'WordPress: tabs, braces on the line, = lined up');
      await setting.update('braces', 'per', vscode.ConfigurationTarget.Workspace);
      assert.match(await formatted(document), /^<\?php\nfunction f\(\$a\)\n\{\n\tif/, 'the brace style set in the settings wins over the preset');
    } finally {
      await setting.update('preset', undefined, vscode.ConfigurationTarget.Workspace);
      await setting.update('braces', undefined, vscode.ConfigurationTarget.Workspace);
      await vscode.workspace.fs.delete(made);
    }
  });

  test('lines up assignments and ends multi-line lists with a comma where the project\'s PHP allows it', async () => {
    const format = vscode.workspace.getConfiguration('openphp.format');
    await format.update('align', true, vscode.ConfigurationTarget.Workspace);
    await format.update('trailingCommas', true, vscode.ConfigurationTarget.Workspace);
    const php = vscode.workspace.getConfiguration('openphp.php');
    const file = fileUri('src/Formatted.php');
    const src = '<?php\n$a = 1;\n$bcd = 2;\n$e = f(\n    $a\n);\nfunction f(\n    $x\n) {\n    return [\n        $x\n    ];\n}\n';
    await vscode.workspace.fs.writeFile(file, new TextEncoder().encode(src));
    try {
      const document = await vscode.workspace.openTextDocument(file);
      const formatted = async (): Promise<string> => {
        const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', document.uri, { tabSize: 4, insertSpaces: true });
        const edit = new vscode.WorkspaceEdit();
        edit.set(document.uri, edits);
        await vscode.workspace.applyEdit(edit);
        const text = document.getText();
        await vscode.commands.executeCommand('workbench.action.files.revert');
        return text;
      };
      await vscode.window.showTextDocument(document);
      await php.update('version', '7.2', vscode.ConfigurationTarget.Workspace);
      assert.equal(await formatted(), src.replace('$a = 1;', '$a   = 1;').replace('        $x\n    ];', '        $x,\n    ];'));
      await php.update('version', '8.0', vscode.ConfigurationTarget.Workspace);
      assert.equal(await formatted(), src.replace('$a = 1;', '$a   = 1;').replace('        $x\n    ];', '        $x,\n    ];')
        .replace('    $a\n);', '    $a,\n);').replace('    $x\n) {', '    $x,\n) {'));
      // Past the line width, a list is put one item to a line, with its comma.
      await format.update('wrapAt', 20, vscode.ConfigurationTarget.Workspace);
      const document2 = document.getText();
      const edit = new vscode.WorkspaceEdit();
      edit.insert(document.uri, document.positionAt(document2.length), '$g = f($a, $bcd, $e);\n');
      await vscode.workspace.applyEdit(edit);
      await vscode.workspace.save(document.uri);
      assert.match(await formatted(), /\n\$g = f\(\n    \$a,\n    \$bcd,\n    \$e,\n\);\n$/);
    } finally {
      await format.update('wrapAt', undefined, vscode.ConfigurationTarget.Workspace);
      await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
      await vscode.workspace.fs.delete(file);
      await php.update('version', undefined, vscode.ConfigurationTarget.Workspace);
      await format.update('align', undefined, vscode.ConfigurationTarget.Workspace);
      await format.update('trailingCommas', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });

  test('writes a doc comment when /** is typed above a function', async () => {
    for (const comment of ['/** */', '/**']) {
      const document = await vscode.workspace.openTextDocument({ language: 'php', content: `<?php\n${comment}\nfunction f(int $a, $b): string { throw new \\RuntimeException(); }\n` });
      const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, new vscode.Position(1, 3), '*');
      const item = list.items.find((candidate) => labelOf(candidate) === '/** */');
      assert.ok(item, `a doc comment should be offered after ${comment}`);
      assert.equal((item.insertText as vscode.SnippetString).value,
        '/**\n * ${1}\n *\n * @param int \\$a\n * @param ${2:mixed} \\$b\n * @return string\n * @throws \\\\RuntimeException\n */');
    }
  });

  test('writes an override with a body that calls the parent', async () => {
    const uri = fileUri('src/Service/LoudGreeter.php');
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode('<?php\nnamespace App\\Service;\n\nclass LoudGreeter extends Greeter\n{\n    public function \n}\n'));
    try {
      const document = await open('src/Service/LoudGreeter.php');
      const position = new vscode.Position(5, '    public function '.length);
      const items = (await until(async () => {
        const found = (await complete(document, position)).items;
        return found.length > 0 ? found : undefined;
      }, 'the methods of Greeter should be offered')).filter((item) => labelOf(item) === 'greet');
      const snippet = items[0]?.insertText;
      assert.ok(snippet instanceof vscode.SnippetString, `greet should be offered as a snippet, got ${JSON.stringify(snippet)}`);
      // The method being typed has no name yet, and the outline leaves it out rather than failing.
      const outline = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', document.uri);
      assert.deepEqual(outline.map((sym) => [sym.name, sym.children.length]), [['LoudGreeter', 0]]);
      // User is not imported here, so its type is written in full; a snippet doubles the backslashes.
      assert.strictEqual(snippet.value, 'greet(\\\\App\\\\Model\\\\User \\$user, string \\$greeting = \'Hello\'): string\n{\n\treturn parent::greet(\\$user, \\$greeting);$0\n}');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(uri);
    }
  });

  test('runs a composer.json script from the lens above it', async () => {
    const document = await vscode.workspace.openTextDocument(fileUri('composer.json'));
    const lenses = await until(async () => {
      const found = await vscode.commands.executeCommand<vscode.CodeLens[]>('vscode.executeCodeLensProvider', document.uri);
      return found?.length ? found : undefined;
    }, 'composer.json should have a lens over its script');
    assert.deepEqual(lenses.map((lens) => [document.getText(lens.range), lens.command?.command, lens.command?.arguments?.slice(0, 2)]),
      [['"greet"', 'openphp.composer', ['run-script', 'greet']]]);
  });

  test('indexes the classes inside a PHAR and opens them from it', async () => {
    const archive = fileUri('tools/sample.phar');
    // The suite runs in a copy of fixtures/workspace under .vscode-test.
    const source = vscode.Uri.joinPath(fileUri(''), '..', '..', 'fixtures', 'phar', 'sample.phar');
    await vscode.workspace.fs.copy(source, archive, { overwrite: true });
    const user = fileUri('uses-phar.php');
    await vscode.workspace.fs.writeFile(user, new TextEncoder().encode('<?php\n\nnew \\Sample\\Plain();\necho \\Sample\\packed();\n'));
    try {
      const document = await vscode.workspace.openTextDocument(user);
      const definition = async (needle: string): Promise<vscode.Location> => until(async () => {
        const found = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>('vscode.executeDefinitionProvider', document.uri, at(document, needle, needle.length - 1));
        const first = found?.[0];
        return first && ('targetUri' in first ? new vscode.Location(first.targetUri, first.targetRange) : first);
      }, `${needle} should be found inside the archive`);
      // A class stored as it is, and a function stored deflated.
      const plain = await definition('Plain');
      assert.equal(plain.uri.scheme, 'phar');
      assert.ok(plain.uri.path.endsWith('/tools/sample.phar/src/Plain.php'), plain.uri.path);
      const inside = await vscode.workspace.openTextDocument(plain.uri);
      assert.equal(inside.languageId, 'php');
      assert.match(inside.lineAt(plain.range.start.line).text, /class Plain/);
      const packed = await definition('packed');
      assert.match((await vscode.workspace.openTextDocument(packed.uri)).lineAt(packed.range.start.line).text, /function packed/);
      // Nothing inside an archive can be fixed, so nothing there is reported.
      assert.deepEqual(vscode.languages.getDiagnostics(plain.uri), []);
      await assert.rejects(Promise.resolve(vscode.workspace.fs.writeFile(plain.uri, new Uint8Array())));
      assert.deepEqual((await vscode.workspace.fs.readDirectory(vscode.Uri.joinPath(plain.uri, '..', '..'))).sort(), [['src', vscode.FileType.Directory]]);
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(user);
      await vscode.workspace.fs.delete(fileUri('tools'), { recursive: true });
    }
  });

  test('says over a required package what Composer installed of it', async () => {
    const project = fileUri('hovered');
    const json = vscode.Uri.joinPath(project, 'composer.json');
    const write = (uri: vscode.Uri, value: unknown): Thenable<void> => vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(JSON.stringify(value, null, 4)));
    await write(json, { require: { php: '>=8.1', 'acme/clock': '^2.0', 'acme/missing': '^1.0' } });
    try {
      const document = await vscode.workspace.openTextDocument(json);
      const hover = async (needle: string): Promise<string> => {
        const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, needle, 2));
        return hovers.flatMap((found) => found.contents.map((part) => (typeof part === 'string' ? part : part.value))).join('\n').replace(/&nbsp;/g, ' ');
      };
      // The editor's JSON support may say something of its own from composer.json's schema.
      assert.doesNotMatch(await hover('"acme/clock"'), /\*\*acme\/clock\*\*/, 'without an install nothing is said');
      await write(vscode.Uri.joinPath(project, 'vendor', 'composer', 'installed.json'), {
        packages: [{ name: 'acme/clock', version: 'v2.3.1', description: 'Tells the time', homepage: 'https://example.com/clock', 'install-path': '../acme/clock' }],
        dev: true,
      });
      const clock = await hover('"acme/clock"');
      assert.match(clock, /\*\*acme\/clock\*\* v2\.3\.1 is installed\./);
      assert.match(clock, /Tells the time/);
      assert.match(clock, /\[Home page\]\(https:\/\/example\.com\/clock\)/);
      assert.match(clock, /command:revealInExplorer\?.*hovered%2Fvendor%2Facme%2Fclock/);
      assert.match(await hover('"acme/missing"'), /is not installed\. \[Run Composer Install\]\(command:openphp\.composer/);
      assert.doesNotMatch(await hover('"php"'), /\*\*php\*\*/, 'a platform requirement is no package');

      // After each package's constraint, what is installed of it.
      const whole = new vscode.Range(0, 0, document.lineCount, 0);
      const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>('vscode.executeInlayHintProvider', document.uri, whole);
      const shown = hints.map((hint) => `${document.lineAt(hint.position.line).text.slice(0, hint.position.character).trim()} ${typeof hint.label === 'string' ? hint.label : ''}`);
      assert.deepEqual(shown, ['"acme/clock": "^2.0" installed v2.3.1', '"acme/missing": "^1.0" not installed']);
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(project, { recursive: true });
    }
  });

  test('reports problems beyond syntax and fixes them from the light bulb', async () => {
    const document = await open('src/Service/Problems.php');
    const codes = (): string => ourErrors(document.uri).map((diagnostic) => `${diagnostic.range.start.line + 1} ${String(diagnostic.code)}`).sort().join(', ');
    const more = '19 unused-variable, 20 argument-type, 21 not-instantiable, 22 undefined-method, 23 undefined-constant, 24 undefined-property, 25 undefined-variable, 34 return-type';
    const expected = `11 unimplemented, 15 too-few-arguments, 16 too-few-arguments, 17 undefined-class, 18 undefined-class, ${more}, 7 unused-import`;
    await until(() => (codes() === expected ? true : undefined), `the problems should be ${expected}`).catch((error: Error) => assert.fail(`${error.message}; got ${codes()}`));
    const unused = ourErrors(document.uri).find((diagnostic) => diagnostic.code === 'unused-import')!;
    assert.deepEqual(unused.tags, [vscode.DiagnosticTag.Unnecessary]);
    assert.equal(document.getText(unused.range), 'App\\Model\\Role');

    // A problem's severity is set by its code, or the problem turned off.
    const config = vscode.workspace.getConfiguration('openphp.diagnostics');
    await config.update('severity', { 'unused-variable': 'off', 'argument-type': 'error' }, vscode.ConfigurationTarget.Workspace);
    try {
      await until(() => {
        const now = ourErrors(document.uri);
        return !now.some((diagnostic) => diagnostic.code === 'unused-variable')
          && now.find((diagnostic) => diagnostic.code === 'argument-type')?.severity === vscode.DiagnosticSeverity.Error ? true : undefined;
      }, 'the unused variable should be gone and the argument type an error');
    } finally {
      await config.update('severity', undefined, vscode.ConfigurationTarget.Workspace);
    }
    await until(() => (codes() === expected ? true : undefined), 'the problems should come back as they were');

    const fix = async (needle: string, title: string): Promise<void> => {
      const position = at(document, needle, 1);
      const offered = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', document.uri, new vscode.Range(position, position));
      const action = offered.find((candidate) => candidate.title === title);
      assert.ok(action?.edit, `${title} should be offered at ${needle}; got ${offered.map((candidate) => candidate.title).join(', ')}`);
      assert.ok(await vscode.workspace.applyEdit(action.edit));
    };
    const user = await open('src/Model/User.php');
    const onRoles = at(user, '$roles', 1);
    const written = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', user.uri, new vscode.Range(onRoles, onRoles));
    const setter = written.find((candidate) => candidate.title === 'Generate setter for $roles');
    assert.ok(setter?.kind && vscode.CodeActionKind.Refactor.contains(setter.kind),`a setter should be offered as a refactoring; got ${written.map((candidate) => candidate.title).join(', ')}`);

    await fix('Role;', "Remove unused import 'App\\Model\\Role'");
    await fix('Status::', 'Import App\\Model\\Status');
    await fix('Problems', 'Implement count()');
    assert.match(document.getText(), /use App\\Model\\User;\nuse App\\Model\\Status;\n/);
    assert.match(document.getText(), /\n    public function count\(\): int\n    \{\n        throw new \\LogicException\('Not implemented.'\);\n    \}\n\}\n$/);
    const left = `15 too-few-arguments, 16 too-few-arguments, 17 undefined-class, ${more}`;
    await until(() => (codes() === left ? true : undefined), `the problems left should be ${left}`).catch((error: Error) => assert.fail(`${error.message}; got ${codes()}`));
    // A problem is silenced on its line by a comment the light bulb writes above it.
    await fix('$idle', "Ignore 'unused-variable' on this line");
    assert.match(document.getText(), /\n {8}\/\/ openphp-ignore-next-line unused-variable\n {8}\$idle = 5;/);
    await until(() => (codes().includes('unused-variable') ? undefined : true), 'the ignored problem should go');

    await vscode.workspace.getConfiguration('openphp.diagnostics').update('problems', false);
    try {
      await until(() => (codes() === '' ? true : undefined), 'the setting should turn the checks off');
    } finally {
      await vscode.workspace.getConfiguration('openphp.diagnostics').update('problems', undefined);
    }
  });

  test('offers the class a misspelt name was meant to be, on its problem only', async () => {
    const uri = fileUri('src/Misspelt.php');
    await vscode.workspace.fs.writeFile(uri, Buffer.from('<?php\n\nnamespace App\\Service;\n\nnew Gretter();\n'));
    try {
      const document = await vscode.workspace.openTextDocument(uri);
      await until(() => (ourErrors(uri).some((diagnostic) => diagnostic.code === 'undefined-class') ? true : undefined), 'Gretter should be undefined');
      const position = at(document, 'Gretter', 2);
      const offered = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', uri, new vscode.Range(position, position));
      const guess = offered.find((action) => action.title === "Change to 'Greeter'");
      assert.ok(guess?.edit, `the guess should be offered; got ${offered.map((action) => action.title).join(', ')}`);
      assert.ok(await vscode.workspace.applyEdit(guess.edit));
      assert.match(document.getText(), /new Greeter\(\);/);
      await until(() => (ourErrors(uri).length === 0 ? true : undefined), 'the problem should go once the name is right');
    } finally {
      await revertAll();
      await vscode.workspace.fs.delete(uri);
    }
  });

  test('Remove and Sort Imports, from the context menu, sorts the imports and drops the unused', async () => {
    const menu: { command: string }[] = vscode.extensions.getExtension(EXTENSION_ID)!.packageJSON.contributes.menus['editor/context'];
    assert.ok(menu.some((item) => item.command === 'openphp.organizeImports'), 'the command is in the editor\'s context menu');
    const uri = fileUri('public/unsorted.php');
    await vscode.workspace.fs.writeFile(uri, Buffer.from('<?php\nuse App\\Service\\Greeter;\nuse App\\Model\\Role;\nuse App\\Model\\User;\n\nnew Greeter(new User(\'a\'));\n'));
    try {
      const document = await open('public/unsorted.php');
      await vscode.commands.executeCommand('openphp.organizeImports');
      await until(() => (/^<\?php\nuse App\\Model\\User;\nuse App\\Service\\Greeter;\n\nnew/.test(document.getText()) ? true : undefined), 'the imports should be sorted and Role dropped')
        .catch((error: Error) => assert.fail(`${error.message}; got ${document.getText()}`));
    } finally {
      await revertAll();
      await vscode.workspace.fs.delete(uri);
    }
  });

  test('knows the classes Magento generates and the virtual types of a di.xml', async () => {
    const files: Record<string, string> = {
      'magento/Generator.php': '<?php\n\nnamespace Magento\\Framework\\Code\\Generator;\n\nabstract class EntityAbstract\n{\n}\n',
      'magento/Lantern.php': '<?php\n\nnamespace Acme\\Lantern;\n\nclass Lantern\n{\n    public function glow(): int\n    {\n        return 1;\n    }\n}\n',
      'magento/etc/di.xml': '<?xml version="1.0"?>\n<config>\n    <virtualType name="Acme\\Lantern\\DimLantern" type="Acme\\Lantern\\Lantern"/>\n</config>\n',
      'magento/WickInterface.php': '<?php\n\nnamespace Acme\\Lantern;\n\ninterface WickInterface\n{\n    public function getExtensionAttributes(): ?WickExtensionInterface;\n}\n',
      'magento/etc/extension_attributes.xml': '<?xml version="1.0"?>\n<config>\n    <extension_attributes for="Acme\\Lantern\\WickInterface">\n        <attribute code="spare_lantern" type="Acme\\Lantern\\Lantern"/>\n    </extension_attributes>\n</config>\n',
      'magento/Keeper.php': `<?php

namespace Acme\\Lantern;

class Keeper
{
    public function __construct(private LanternFactory $lanterns, private DimLantern $dim, private Lantern\\Proxy $late)
    {
    }

    public function light(): int
    {
        return $this->lanterns->create()->glow() + $this->dim->glow() + $this->late->glow();
    }

    public function spare(WickInterface $wick): int
    {
        return $wick->getExtensionAttributes()->getSpareLantern()->glow();
    }
}
`,
    };
    for (const [path, text] of Object.entries(files)) {
      await vscode.workspace.fs.writeFile(fileUri(path), Buffer.from(text));
    }
    try {
      const document = await vscode.workspace.openTextDocument(fileUri('magento/Keeper.php'));
      const hover = async (needle: string, delta: number): Promise<string> => (await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, needle, delta)))
        .flatMap((found) => found.contents).map((content) => (typeof content === 'string' ? content : content.value)).join('\n');
      // The files on disk are indexed when the watcher reports them: a factory's create() makes the class it is named after.
      await until(async () => (/int Lantern::glow\(\)/.test(await hover('create()->glow', 'create()->gl'.length)) ? true : undefined), 'a factory should make its class', WATCHER_MS);
      await until(async () => (/int Lantern::glow\(\)/.test(await hover('dim->glow', 'dim->gl'.length)) ? true : undefined), 'a virtual type has what its type has', WATCHER_MS);
      assert.match(await hover('late->glow', 'late->gl'.length), /int Lantern::glow\(\)/, 'a proxy is the class it stands in for');
      assert.match(await hover('LanternFactory', 2), /It makes Lantern objects/);
      // An extension attribute is a getter on the generated extension interface, declared at its code in the XML.
      await until(async () => (/int Lantern::glow\(\)/.test(await hover('getSpareLantern()->glow', 'getSpareLantern()->gl'.length)) ? true : undefined), 'an extension attribute has its type', WATCHER_MS);
      const [attribute] = await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, at(document, 'getSpareLantern', 2));
      assert.ok(attribute.uri.path.endsWith('/magento/etc/extension_attributes.xml'), `got ${attribute.uri.path}`);
      assert.equal((await vscode.workspace.openTextDocument(attribute.uri)).getText(attribute.range), 'spare_lantern');
      // A factory no file declares is offered by name.
      const offered = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, 'LanternFactory $lanterns', 'LanternFac'.length));
      assert.ok(offered.items.some((found) => labelOf(found) === 'LanternFactory'), 'the factory is in the list');
      await until(() => (ourErrors(document.uri).length === 0 ? true : undefined), 'none of the three is undefined', WATCHER_MS);
      // A virtual type is declared in the di.xml, at its name; a generated class where the class it comes from is.
      const definition = async (needle: string): Promise<vscode.Location> => (await vscode.commands.executeCommand<vscode.Location[]>('vscode.executeDefinitionProvider', document.uri, at(document, needle, 2)))[0];
      const virtual = await definition('DimLantern');
      assert.ok(virtual.uri.path.endsWith('/magento/etc/di.xml'), `got ${virtual.uri.path}`);
      assert.equal((await vscode.workspace.openTextDocument(virtual.uri)).getText(virtual.range), 'DimLantern');
      assert.ok((await definition('LanternFactory')).uri.path.endsWith('/magento/Lantern.php'));
      await assert.rejects(Promise.resolve(vscode.commands.executeCommand('vscode.prepareRename', document.uri, at(document, 'LanternFactory', 2))), 'a generated class is not renamed');
      await assert.rejects(Promise.resolve(vscode.commands.executeCommand('vscode.prepareRename', document.uri, at(document, 'DimLantern', 2))), 'a virtual type is not renamed from PHP');
    } finally {
      await revertAll();
      await vscode.workspace.fs.delete(fileUri('magento'), { recursive: true }).then(undefined, () => undefined);
    }
  });

  test('creates a class no file declares, where composer.json puts it', async () => {
    const uri = fileUri('src/Unwritten.php');
    await vscode.workspace.fs.writeFile(uri, Buffer.from('<?php\n\nnamespace App\\Service;\n\nuse App\\Ledger\\LedgerEntry;\n\nnew LedgerEntry();\n'));
    try {
      const document = await vscode.workspace.openTextDocument(uri);
      await until(() => (ourErrors(uri).some((diagnostic) => diagnostic.code === 'undefined-class') ? true : undefined), 'LedgerEntry should be undefined');
      const position = at(document, 'LedgerEntry()', 2);
      const offered = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', uri, new vscode.Range(position, position));
      const create = offered.find((action) => action.title === 'Create class App\\Ledger\\LedgerEntry');
      assert.ok(create?.edit, `the class should be offered; got ${offered.map((action) => action.title).join(', ')}`);
      assert.ok(await vscode.workspace.applyEdit(create.edit));
      // The new file is open and unsaved, as any edit leaves a file, and ends its lines as files.eol says.
      const written = (await vscode.workspace.openTextDocument(fileUri('src/Ledger/LedgerEntry.php'))).getText().replace(/\r\n/g, '\n');
      assert.equal(written, '<?php\n\ndeclare(strict_types=1);\n\nnamespace App\\Ledger;\n\nclass LedgerEntry\n{\n}\n');
      await until(() => (ourErrors(uri).length === 0 ? true : undefined), 'the problem should go once the class is there');
    } finally {
      await revertAll();
      await vscode.workspace.fs.delete(uri);
      // The folder goes with the class: what a deleted folder held leaves the index with it.
      await vscode.workspace.fs.delete(fileUri('src/Ledger'), { recursive: true }).then(undefined, () => undefined);
    }
  });

  test('reports problems in files that are not open when the scope is the workspace', async () => {
    const uri = fileUri('src/Unopened.php');
    await vscode.workspace.fs.writeFile(uri, Buffer.from('<?php\n\nfunction unopened(): void\n{\n    $never = 1;\n}\n'));
    const codes = (): string => ourErrors(uri).map((diagnostic) => diagnostic.code).join(', ');
    const config = vscode.workspace.getConfiguration('openphp.diagnostics');
    await config.update('scope', 'workspace', vscode.ConfigurationTarget.Workspace);
    try {
      assert.ok(!vscode.workspace.textDocuments.some((document) => document.uri.toString() === uri.toString()), 'the file should not be open');
      await until(() => (codes() === 'unused-variable' ? true : undefined), 'a file on disk should report its problems')
        .catch((error: Error) => assert.fail(`${error.message}; got '${codes()}'`));
      // An excluded file reports nothing, however it is found.
      await config.update('exclude', ['**/Unopened.php'], vscode.ConfigurationTarget.Workspace);
      await until(() => (codes() === '' ? true : undefined), 'an excluded file should report nothing');
      await config.update('exclude', undefined, vscode.ConfigurationTarget.Workspace);
      await until(() => (codes() === 'unused-variable' ? true : undefined), 'the file should report again once it is not excluded');
    } finally {
      await config.update('exclude', undefined, vscode.ConfigurationTarget.Workspace);
      await config.update('scope', undefined, vscode.ConfigurationTarget.Workspace);
    }
    await until(() => (codes() === '' ? true : undefined), 'a file that is not open should report nothing when the scope is the open files');
    await vscode.workspace.fs.delete(uri);
  });

  test('completes and hovers the HTML around the PHP', async () => {
    const document = await vscode.workspace.openTextDocument({ language: 'php', content: '<?php $title = "x"; ?>\n<section><?= $title ?></section>\n<ta\n' });
    const editor = await vscode.window.showTextDocument(document);
    const tags = async (): Promise<string[]> => (await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, new vscode.Position(2, 3)))
      .items.map((item) => (typeof item.label === 'string' ? item.label : item.label.label));
    await until(async () => ((await tags()).includes('table') ? true : undefined), 'HTML tags should be offered after <ta');
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, new vscode.Position(1, 3));
    assert.match(hovers.map((hover) => hover.contents.map((part) => (typeof part === 'string' ? part : part.value)).join('')).join(''), /section/i);

    // The copy the editor's HTML support reads follows the file.
    await editor.edit((edit) => edit.replace(new vscode.Range(2, 0, 2, 3), '<bu'));
    await until(async () => ((await tags()).includes('button') ? true : undefined), 'the tags offered should follow the edit');
    assert.ok(!(await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, new vscode.Position(0, 8)))
      .items.some((item) => item.label === 'table'), 'inside PHP no HTML is offered');
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  });

  test('completes the CSS and JavaScript in the HTML', async () => {
    const document = await vscode.workspace.openTextDocument({ language: 'php',
      content: '<?php $c = 1; ?>\n<style>p { col }</style>\n<script>const n = <?= $c ?>; document.getEl</script>\n' });
    await vscode.window.showTextDocument(document);
    const labels = async (line: number, character: number): Promise<string[]> => (await vscode.commands.executeCommand<vscode.CompletionList>(
      'vscode.executeCompletionItemProvider', document.uri, new vscode.Position(line, character))).items.map((item) => (typeof item.label === 'string' ? item.label : item.label.label));
    await until(async () => ((await labels(1, 14)).includes('color') ? true : undefined), 'CSS properties should be offered in <style>');
    await until(async () => ((await labels(2, 43)).includes('getElementById') ? true : undefined), 'DOM methods should be offered in <script>');
    await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
  });

  test('reads a Blade template: directives, outline, view links and the HTML around them', async () => {
    const document = await open('resources/views/home.blade.php');
    assert.equal(document.languageId, 'blade');
    const atLine = at(document, '    <section>').line + 1;
    // Directives after @, as snippets that close their block.
    await vscode.window.activeTextEditor!.edit((edit) => edit.insert(new vscode.Position(atLine, 0), '        @fore'));
    const directives = (await complete(document, new vscode.Position(atLine, '        @fore'.length))).items;
    const foreach = directives.find((item) => labelOf(item) === '@foreach');
    assert.ok(foreach, `@foreach should be offered; got ${directives.map(labelOf).slice(0, 10).join(', ')}`);
    assert.match((foreach.insertText as vscode.SnippetString).value, /^foreach\(.*\n\t\$0\n@endforeach$/);
    // HTML is completed around the Blade, as in a PHP file.
    await vscode.window.activeTextEditor!.edit((edit) => edit.replace(new vscode.Range(atLine, 0, atLine, '        @fore'.length), '        <'));
    const tags = (await complete(document, new vscode.Position(atLine, '        <'.length))).items.map(labelOf);
    assert.ok(tags.includes('div'), `HTML tags should be offered in a template; got ${tags.slice(0, 10).join(', ')}`);
    assert.ok(!directives.some((item) => labelOf(item) === 'str_replace'), 'PHP is not offered on a directive\'s name');
    // PHP is completed and explained in an echo, a directive's arguments and a @php block.
    await vscode.window.activeTextEditor!.edit((edit) => edit.replace(new vscode.Range(atLine, 0, atLine, '        <'.length), '        {{ str_repl }}'));
    const functions = (await complete(document, new vscode.Position(atLine, '        {{ str_repl'.length))).items.map(labelOf);
    assert.ok(functions.includes('str_replace'), `PHP functions should be offered in an echo; got ${functions.slice(0, 10).join(', ')}`);
    const hoverText = async (position: vscode.Position): Promise<string> =>
      (await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, position))
        .flatMap((hover) => hover.contents.map((content) => (typeof content === 'string' ? content : content.value))).join('\n');
    assert.match(await hoverText(at(document, "'Home'", 2)), /string\(4\) "Home"/);
    assert.match(await hoverText(at(document, 'count($users)', 1)), /int count\(/);
    await vscode.commands.executeCommand('workbench.action.files.revert');
    const outline = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>('vscode.executeDocumentSymbolProvider', document.uri);
    assert.deepEqual(outline.map((symbol) => `${symbol.detail} ${symbol.name}`), ['@section title', '@section content']);
    const links = await vscode.commands.executeCommand<vscode.DocumentLink[]>('vscode.executeLinkProvider', document.uri);
    assert.deepEqual(links.map((link) => [document.getText(link.range), vscode.workspace.asRelativePath(link.target!)]).sort(),
      [['alert', 'resources/views/components/alert.blade.php'], ['layouts.app', 'resources/views/layouts/app.blade.php']]);
    assert.deepEqual(ourErrors(document.uri), [], 'a template is not checked as PHP');
  });

  test('links each @see in a doc comment to the declaration it names', async () => {
    const made = fileUri('public/see.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from(['<?php', 'use App\\Service\\Greeter;', '', '/**', ' * @see Greeter::greet()', ' * @see https://example.com', ' */', 'function welcome() {}', ''].join('\n')));
    try {
      const document = await open('public/see.php');
      const links = await vscode.commands.executeCommand<vscode.DocumentLink[]>('vscode.executeLinkProvider', document.uri);
      const see = links.find((link) => document.getText(link.range) === 'Greeter::greet()');
      assert.ok(see?.target, `the @see should be a link, got ${links.map((link) => document.getText(link.range)).join(', ')}`);
      assert.equal(vscode.workspace.asRelativePath(see.target.with({ fragment: '' })), 'src/Service/Greeter.php');
      const greeter = await open('src/Service/Greeter.php');
      const name = greeter.positionAt(greeter.getText().indexOf('function greet') + 'function '.length);
      assert.equal(see.target.fragment, `L${name.line + 1},${name.character + 1}`, 'the link opens at the method name');
    } finally {
      await vscode.workspace.fs.delete(made);
    }
  });

  test('formats what is pasted when the editor formats on paste', async () => {
    const made = fileUri('public/paste.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from('<?php\nif (true) {\n    \n}\n'));
    const editor = vscode.workspace.getConfiguration('editor', { languageId: 'php' });
    await editor.update('formatOnPaste', true, vscode.ConfigurationTarget.Workspace, true);
    try {
      const document = await open('public/paste.php');
      const shown = await vscode.window.showTextDocument(document);
      shown.selection = new vscode.Selection(2, 4, 2, 4);
      await vscode.env.clipboard.writeText('echo 1;\necho 2;');
      await vscode.commands.executeCommand('editor.action.clipboardPasteAction');
      await until(() => (document.getText() === '<?php\nif (true) {\n    echo 1;\n    echo 2;\n}\n' ? true : undefined), `the pasted lines should be indented, got ${JSON.stringify(document.getText())}`);
    } finally {
      await editor.update('formatOnPaste', undefined, vscode.ConfigurationTarget.Workspace, true);
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
      await vscode.workspace.fs.delete(made);
    }
  });

  test('formats the PHP files of a folder, for review in the Refactor Preview or at once', async () => {
    const folderUri = fileUri('public/batch');
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folderUri, 'a.php'), Buffer.from('<?php\nif (true) {\necho 1;\n}\n'));
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folderUri, 'b.php'), Buffer.from('<?php\necho 2;\n'));
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(folderUri, 'c.php'), Buffer.from('<?php\nif (true) {\n'));
    try {
      const changed = await vscode.commands.executeCommand<number>('openphp.formatFiles', folderUri, undefined, true);
      assert.equal(changed, 1, 'a.php needs formatting; b.php does not, and c.php has a syntax error');
      const a = vscode.workspace.textDocuments.find((document) => document.uri.path.endsWith('/batch/a.php'))!;
      // Reviewed, nothing changes until the preview is applied; each change waits for a tick there.
      await new Promise((resolve) => setTimeout(resolve, 1000));
      assert.equal(a.getText(), '<?php\nif (true) {\necho 1;\n}\n');
      await vscode.commands.executeCommand('refactorPreview.discard');
      assert.equal(await vscode.commands.executeCommand<number>('openphp.formatFiles', folderUri, undefined, false), 1);
      assert.equal(a.getText(), '<?php\nif (true) {\n    echo 1;\n}\n', 'Format All changes the file at once');
    } finally {
      await vscode.commands.executeCommand('refactorPreview.discard').then(undefined, () => undefined);
      await vscode.workspace.fs.delete(folderUri, { recursive: true });
    }
  });

  test('marks TODO and FIXME in comments of an open editor, and follows edits and the setting', async () => {
    const made = fileUri('public/todo.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from('<?php\n// TODO: tidy\n$todo = "TODO"; # FIXME\n'));
    const config = vscode.workspace.getConfiguration('openphp.todo');
    try {
      const document = await open('public/todo.php');
      const marked = (): string[] => api.todos(document.uri).map((range) => document.getText(range));
      await until(() => (marked().length === 2 ? true : undefined), `TODO: and FIXME should be marked, got ${marked().join(', ')}`);
      assert.deepEqual(marked(), ['TODO:', 'FIXME']);
      const edit = new vscode.WorkspaceEdit();
      edit.insert(document.uri, new vscode.Position(0, 5), '\n/* HACK */');
      await vscode.workspace.applyEdit(edit);
      await until(() => (marked().length === 3 ? true : undefined), `an edit should be marked after the pause, got ${marked().join(', ')}`);
      await config.update('keywords', ['FIXME'], vscode.ConfigurationTarget.Workspace);
      await until(() => (marked().join() === 'FIXME' ? true : undefined), `the setting should narrow the words, got ${marked().join(', ')}`);
    } finally {
      await config.update('keywords', undefined, vscode.ConfigurationTarget.Workspace);
      await vscode.commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
      await vscode.workspace.fs.delete(made);
    }
  });

  test('types a closure parameter by the callable it is passed as, and completes its members', async () => {
    const made = fileUri('public/each.php');
    const src = ['<?php', 'use App\\Model\\User;', '', '/** @param callable(User): void $f */', 'function each(callable $f) {}', '', 'each(function ($user) { $user->; });', ''].join('\n');
    await vscode.workspace.fs.writeFile(made, Buffer.from(src));
    const config = vscode.workspace.getConfiguration('openphp.inlayHints');
    await config.update('variableTypes', true, vscode.ConfigurationTarget.Workspace);
    try {
      const document = await open('public/each.php');
      const whole = new vscode.Range(new vscode.Position(0, 0), document.positionAt(src.length));
      const hints = await vscode.commands.executeCommand<vscode.InlayHint[]>('vscode.executeInlayHintProvider', document.uri, whole);
      const hint = hints.find((candidate) => candidate.position.isEqual(at(document, '$user)')));
      const hintText = hint ? (typeof hint.label === 'string' ? hint.label : hint.label.map((part) => part.value).join('')) : undefined;
      assert.equal(hintText, 'App\\Model\\User ', `the parameter's type should be shown, got ${hints.length} hints`);
      assert.ok(Array.isArray(hint?.label) && hint.label[0].location?.uri.path.endsWith('/User.php'), 'clicking the type inlay hint navigates to User');
      assert.equal(hint?.textEdits?.[0].newText, 'User ', 'accepting the hint declares the type as the import names it');
      const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, '$user->', '$user->'.length));
      assert.ok(list.items.some((item) => (typeof item.label === 'string' ? item.label : item.label.label) === 'getName'), 'the members of User should be offered');
    } finally {
      await config.update('variableTypes', undefined, vscode.ConfigurationTarget.Workspace);
      await vscode.workspace.fs.delete(made);
    }
  });

  test('links view(), config(), __() and route() in code to the view, the config key, the translation and the route', async () => {
    const document = await open('public/home.php');
    const links = await vscode.commands.executeCommand<vscode.DocumentLink[]>('vscode.executeLinkProvider', document.uri);
    const found = links.map((link) => [document.getText(link.range), vscode.workspace.asRelativePath(link.target!.with({ fragment: '' })), link.target!.fragment]).sort();
    assert.deepEqual(found, [
      ['app.name', 'config/app.php', 'L6'], ['home', 'resources/views/home.blade.php', ''], ['home', 'routes/web.php', 'L4'], ['messages.welcome', 'lang/en/messages.php', 'L5'],
    ]);
  });

  test('completes config keys, translations, route names and environment names in their strings', async () => {
    const made = fileUri('public/names.php');
    const env = fileUri('.env.example');
    const page = fileUri('resources/views/pages/users/[User].blade.php');
    await vscode.workspace.fs.writeFile(env, Buffer.from('APP_NAME=Fixture\nAPP_SECRET=not-shown\n'));
    await vscode.workspace.fs.writeFile(page, Buffer.from("<?php\nuse function Laravel\\Folio\\name;\nname('users.show');\n?>\n<h1>{{ $user->name('ignored') }}</h1>\n"));
    await vscode.workspace.fs.writeFile(made, Buffer.from("<?php\nconfig('app.');\n__('messages.');\nroute('');\nenv('APP_');\n$x->config('');\n"));
    try {
      const document = await open('public/names.php');
      const labels = async (before: string): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, before, before.length));
        return list.items.filter((item) => typeof item.label !== 'string' && item.label.description).map((item) => `${(item.label as vscode.CompletionItemLabel).label} ${item.detail ?? ''}`.trim()).sort();
      };
      assert.deepEqual(await labels("config('app."), ['app', 'app.debug false', "app.locale env('APP_LOCALE', 'en')", "app.name 'Fixture'"]);
      assert.deepEqual(await labels("__('messages."), ["messages.welcome 'Welcome, :name.'"]);
      assert.deepEqual(await labels("route('"), ['home', 'users.show'], "a Folio page's name() names a route");
      assert.deepEqual(await labels("env('APP_"), ['APP_NAME', 'APP_SECRET'], 'the names, and none of the values');
      assert.deepEqual(await labels("$x->config('"), [], 'a method called config is something else');
    } finally {
      await vscode.workspace.fs.delete(made);
      await vscode.workspace.fs.delete(env);
      await vscode.workspace.fs.delete(page);
    }
  });

  test("completes an Eloquent model's columns from its migrations and goes to the one that adds it", async () => {
    const migration = fileUri('database/migrations/2024_01_01_000000_create_invoices_table.php');
    const model = fileUri('public/invoice.php');
    await vscode.workspace.fs.writeFile(migration, Buffer.from("<?php\nuse Illuminate\\Support\\Facades\\Schema;\nSchema::create('invoices', function ($table) {\n    $table->id();\n    $table->string('number')->nullable();\n});\n"));
    await vscode.workspace.fs.writeFile(model, Buffer.from("<?php\nnamespace Billing;\nclass Invoice extends \\Illuminate\\Database\\Eloquent\\Model {}\n(new Invoice)->number;\n"));
    try {
      await open('database/migrations/2024_01_01_000000_create_invoices_table.php');
      const document = await open('public/invoice.php');
      const item = await until(async () => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, '(new Invoice)->', 15));
        return list.items.find((candidate) => (typeof candidate.label === 'string' ? candidate.label : candidate.label.label) === 'number');
      }, 'the column is offered');
      assert.ok(item);
      const targets = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>('vscode.executeDefinitionProvider', document.uri, at(document, '->num', 4));
      const target = targets[0];
      const uri = 'targetUri' in target ? target.targetUri : target.uri;
      const range = 'targetUri' in target ? target.targetSelectionRange ?? target.targetRange : target.range;
      assert.equal(uri.toString(), migration.toString());
      assert.equal((await vscode.workspace.openTextDocument(migration)).getText(range), 'number');
    } finally {
      await vscode.workspace.fs.delete(model);
      await vscode.workspace.fs.delete(migration);
    }
  });

  test("completes a component's attributes from its class or its @props", async function () {
    this.timeout(2 * WATCHER_MS);
    const view = fileUri('resources/views/attributes.blade.php');
    const component = fileUri('app/View/Components/Badge.php');
    await vscode.workspace.fs.writeFile(component, Buffer.from('<?php\nnamespace App\\View\\Components;\nclass Badge { public function __construct(public string $label, public int $badgeCount = 0) {} }\n'));
    await vscode.workspace.fs.writeFile(view, Buffer.from('<x-alert  />\n<x-badge label="New" : />\n'));
    try {
      // The class is indexed from disk, not opened: the test host's watcher has missed the deletion of a file open in an editor.
      const document = await open('resources/views/attributes.blade.php');
      const labels = async (before: string): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, before, before.length));
        return list.items.filter((item) => item.kind === vscode.CompletionItemKind.Property && typeof item.label !== 'string' && item.label.description)
          .map((item) => `${(item.label as vscode.CompletionItemLabel).label} ${item.detail ?? ''}`.trim());
      };
      assert.deepEqual(await labels('<x-alert '), ["type = 'info'"]);
      assert.deepEqual(await until(async () => {
        const found = await labels('<x-badge label="New" :');
        return found.length ? found : undefined;
      }, 'the class is indexed', WATCHER_MS), [':badge-count int = 0'], 'the label is already written');
    } finally {
      // An editor left open on a deleted file keeps its class in the index, which later tests would see. The folder
      // made for the class goes, not the class alone: the watcher may not watch a folder made a moment before,
      // but its parent tells of its deletion.
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(view);
      await vscode.workspace.fs.delete(fileUri('app'), { recursive: true });
      // The index hears of the deletion from the file watcher, which may take a while; the next test lists components.
      await until(async () => ((await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', 'Badge'))
        .some((symbol) => symbol.location.uri.path.toLowerCase() === component.path.toLowerCase()) ? undefined : true), 'the deleted component leaves the index', 30000);
    }
  });

  test('completes what an ide.json says a string argument names, and the Blade directives it adds', async () => {
    const ide = fileUri('ide.json');
    const sizes = fileUri('sizes.json');
    const code = fileUri('public/idejson.php');
    const view = fileUri('resources/views/idejson.blade.php');
    await vscode.workspace.fs.writeFile(ide, Buffer.from(JSON.stringify({
      completions: [
        { complete: 'configKey', options: { prefix: 'app' }, condition: [{ methodNames: ['setting'], classFqn: ['\\Acme\\Settings'], parameters: [1] }] },
        { complete: 'staticStrings', options: { strings: ['small', 'large'], dataFile: 'sizes.json' }, condition: [{ newClassFqn: ['Acme\\Badge'], parameterNames: ['size'] }] },
        { complete: 'assetPath', condition: [{ functionNames: ['asset_url'] }] },
        { complete: 'validationRules', condition: [{ functionNames: ['check_with'] }] },
        { complete: 'staticStrings', options: { strings: ['red', 'blue'] }, condition: [{ functionNames: ['paint'], place: 'arrayValueWithKey', keys: ['color'] }, { methodNames: ['color'], place: 'returnString' }] },
      ],
      blade: { directives: [{ name: 'role', prefix: "'", suffix: "'" }] },
    })));
    await vscode.workspace.fs.writeFile(sizes, Buffer.from('["tiny"]'));
    await vscode.workspace.fs.writeFile(code, Buffer.from("<?php\nnamespace Acme;\nclass Settings { public static function setting(string $key) {} }\nclass Badge { public function __construct(string $label = '', string $size = '') {} }\nfunction asset_url(string $path) {}\nfunction paint(array $with) {}\nfunction check_with(string $rules) {}\ncheck_with('required|ma');\nSettings::setting('');\nnew Badge(size: '');\nnew Badge('');\nasset_url('');\npaint(['color' => '', 'shade' => '']);\nclass Theme { public function color(): string { return ''; } }\n"));
    await vscode.workspace.fs.writeFile(view, Buffer.from('@\n'));
    try {
      const document = await open('public/idejson.php');
      const labels = async (target: vscode.TextDocument, position: vscode.Position): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', target.uri, position);
        return list.items.map((item) => (typeof item.label === 'string' ? item.label : item.label.label));
      };
      // The file watcher reports the new ide.json in its own time.
      assert.deepEqual(await until(async () => {
        const found = (await labels(document, at(document, "setting('", 9))).filter((label) => /^(name|locale|debug|app\.name)$/.test(label)).sort();
        return found.length === 3 ? found : undefined;
      }, 'the ide.json is read'), ['debug', 'locale', 'name'], 'config keys under the prefix, without it');
      assert.deepEqual((await labels(document, at(document, "size: '", 7))).filter((label) => /^(small|large|tiny)$/.test(label)).sort(), ['large', 'small', 'tiny']);
      const colors = (before: string) => labels(document, at(document, before, before.length)).then((found) => found.filter((label) => /^(red|blue)$/.test(label)).sort());
      assert.deepEqual(await colors("'color' => '"), ['blue', 'red'], 'the value under the key the entry names');
      assert.deepEqual(await colors("'shade' => '"), [], 'not under another key');
      assert.deepEqual(await colors("return '"), ['blue', 'red'], 'what the method returns');
      const rules = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, "required|ma", 11));
      const max = rules.items.find((item) => typeof item.label !== 'string' && item.label.label === 'max');
      assert.ok(max, 'a rule after the last |');
      assert.equal((max.range as vscode.Range).start.character, at(document, "required|ma", 9).character, 'replacing only the rule being typed');
      assert.equal((max.insertText as vscode.SnippetString).value, 'max:${1:value}');
      const assets = await labels(document, at(document, "asset_url('", 11));
      assert.ok(assets.includes('index.php') && assets.includes('debug.php'), 'the files of the public folder');
      // The editor's own suggestions of words from open files have plain labels; OpenPHP's have a description.
      const other = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, "Badge('", 7));
      assert.deepEqual(other.items.filter((item) => typeof item.label !== 'string' && /^(small|large)$/.test(item.label.label)), [], 'the label is another parameter');
      const template = await open('resources/views/idejson.blade.php');
      assert.ok((await labels(template, new vscode.Position(0, 1))).includes('@role'));
    } finally {
      await vscode.workspace.fs.delete(view);
      await vscode.workspace.fs.delete(code);
      await vscode.workspace.fs.delete(sizes);
      await vscode.workspace.fs.delete(ide);
    }
  });

  test('inlines a temporary variable, offered as an inline refactoring', async () => {
    const made = fileUri('src/Inline.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from('<?php\nfunction inline_total(int $a, int $b): int\n{\n    $total = $a + $b;\n    return $total * 2;\n}\n'));
    try {
      const document = await open('src/Inline.php');
      const caret = at(document, '$total = ', 1);
      const offered = await vscode.commands.executeCommand<vscode.CodeAction[]>('vscode.executeCodeActionProvider', document.uri, new vscode.Range(caret, caret), vscode.CodeActionKind.RefactorInline.value);
      const inline = offered.find((action) => action.title === 'Inline variable $total');
      assert.ok(inline?.edit && inline.kind?.value === 'refactor.inline', 'listed under Inline');
      assert.ok(await vscode.workspace.applyEdit(inline.edit));
      assert.equal(document.getText(), '<?php\nfunction inline_total(int $a, int $b): int\n{\n    return ($a + $b) * 2;\n}\n');
    } finally {
      await revertAll();
      await vscode.workspace.fs.delete(made);
    }
  });

  test('adds the use lines pasted code needs to name the classes it named where it was copied', async () => {
    assert.ok(api.pasteProvided, 'this VS Code has the paste API, so paste adds imports');
    const source = fileUri('src/Paste/Source.php');
    const target = fileUri('src/Pasted/Target.php');
    await vscode.workspace.fs.writeFile(source, Buffer.from('<?php\nnamespace App\\Paste;\n\nuse App\\Model\\User;\n\nfunction make(): User\n{\n    return new User(new Helper());\n}\n'));
    await vscode.workspace.fs.writeFile(target, Buffer.from('<?php\nnamespace App\\Pasted;\n\nfunction other(): void\n{\n}\n'));
    try {
      const from = await vscode.workspace.openTextDocument(source);
      const to = await vscode.workspace.openTextDocument(target);
      const copied = 'return new User(new Helper());';
      const start = from.positionAt(from.getText().indexOf(copied));
      const edit = api.pasteImports(from, new vscode.Range(start, start.translate(0, copied.length)), to, to.positionAt(to.getText().indexOf('{\n}') + 2));
      assert.ok(edit, 'imports are needed');
      assert.ok(await vscode.workspace.applyEdit(edit));
      assert.equal(to.getText(), '<?php\nnamespace App\\Pasted;\n\nuse App\\Model\\User;\nuse App\\Paste\\Helper;\n\nfunction other(): void\n{\n}\n');
      // Pasted where the names already mean the same classes, nothing is added.
      assert.equal(api.pasteImports(from, new vscode.Range(start, start.translate(0, copied.length)), from, start), undefined);
    } finally {
      await revertAll();
      await vscode.workspace.fs.delete(source);
      await vscode.workspace.fs.delete(target);
    }
  });

  test("creates files from a package's ide.json code template, and overwrites only when told", async () => {
    const kit = fileUri('vendor/acme/kit');
    const base = fileUri('src/Actions/BaseAction.php');
    const made = fileUri('src/Actions/Admin/ReportAction.php');
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(kit, 'ide.json'), Buffer.from(JSON.stringify({ codeGenerations: [{
      id: 'acme/kit:action', name: 'Create Action', classSuffix: 'Action',
      parameters: [
        { id: 'model', name: 'Model class', type: 'class', variable: 'MODEL_CLASS' },
        { id: 'table', name: 'Table', type: 'calculated', variable: 'TABLE', template: '${MODEL_CLASS|className|snakeCase|plural}', hidden: true },
      ],
      files: [{
        directory: 'src/Actions', appNamespace: 'App\\Actions', baseClass: '\\App\\Actions\\BaseAction',
        template: { path: '/stubs/action.stub', parameters: {
          '{{ namespace }}': '${INPUT_FQN|namespace}', '{{ class }}': '${INPUT_FQN|className}', '{{ extends }}': '${BASE_EXTENDS_STRING}',
          '{{ uses }}': '${USES}', '{{ table }}': '${TABLE}',
        } },
      }],
    }] })));
    // The project has no stubs folder, so the stub comes from the package's.
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(kit, 'stubs/action.stub'),
      Buffer.from("<?php\nnamespace {{ namespace }};\n{{ uses }}\nclass {{ class }}{{ extends }}\n{\n    protected string $table = '{{ table }}';\n}\n"));
    await vscode.workspace.fs.writeFile(base, Buffer.from('<?php\nnamespace App\\Actions;\n\nabstract class BaseAction\n{\n}\n'));
    const expected = "<?php\nnamespace App\\Actions\\Admin;\n\nuse App\\Actions\\BaseAction;\n\nclass ReportAction extends BaseAction\n{\n    protected string $table = 'blog_posts';\n}\n";
    const run = (request: object): Thenable<vscode.Uri[]> => vscode.commands.executeCommand<vscode.Uri[]>('openphp.newFromTemplate', request);
    const request = { template: 'acme/kit:action', name: 'Admin/Report', values: { MODEL_CLASS: 'App\\Model\\BlogPost' }, overwrite: true };
    try {
      // The watcher reports the new ide.json, and the index the base class, in their own time.
      const written = await until(async () => {
        const uris = await run(request);
        return uris.length === 1 && (await vscode.workspace.fs.readFile(uris[0])).toString() === expected ? uris : undefined;
      }, 'the template writes the file');
      assert.equal(written[0].toString(), made.toString(), 'in the template\'s folder and the folders typed, with the suffix');
      assert.equal(vscode.window.activeTextEditor?.document.uri.toString(), made.toString(), 'and opens it');
      await vscode.workspace.fs.writeFile(made, Buffer.from('kept'));
      assert.deepEqual(await run({ ...request, overwrite: false }), [], 'nothing written when the file is kept');
      assert.equal((await vscode.workspace.fs.readFile(made)).toString(), 'kept');
      assert.deepEqual(await run({ ...request, name: 'not a name' }), [], 'a name the template does not take');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(fileUri('vendor'), { recursive: true });
      await vscode.workspace.fs.delete(fileUri('src/Actions'), { recursive: true });
    }
  });

  test("completes Laravel's gates, Artisan commands and Inertia pages, and hovers a gate", async () => {
    const ide = fileUri('ide.json');
    const code = fileUri('src/Laravelish.php');
    const page = fileUri('resources/js/Pages/Users/Index.vue');
    await vscode.workspace.fs.writeFile(ide, Buffer.from(JSON.stringify({ completions: [
      { complete: 'policy', condition: [{ functionNames: ['can_do'] }] },
      { complete: 'artisanCommandName', condition: [{ functionNames: ['run_cmd'] }] },
      { complete: 'inertiaPage', condition: [{ functionNames: ['page'] }] },
    ] })));
    await vscode.workspace.fs.writeFile(page, Buffer.from('<template></template>\n'));
    await vscode.workspace.fs.writeFile(code, Buffer.from(`<?php
namespace App;
use Illuminate\\Support\\Facades\\Gate;
class SendMail extends \\Illuminate\\Console\\Command { protected $signature = 'mail:send {user} {--queue}'; }
class PostPolicy { public function update($user, $post) { return true; } }
function can_do(string $ability) {}
function run_cmd(string $name) {}
function page(string $name) {}
Gate::define('edit-settings', fn() => true);
Gate::allows('');
can_do('');
run_cmd('');
page('');
Gate::allows('edit-settings');
`));
    try {
      const document = await open('src/Laravelish.php');
      const labels = async (before: string): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, before, before.length));
        return list.items.map((item) => (typeof item.label === 'string' ? item.label : item.label.label));
      };
      const gates = (found: string[]) => found.filter((label) => /^(edit-settings|update)$/.test(label)).sort();
      assert.deepEqual(gates(await labels("Gate::allows('")), ['edit-settings', 'update'], "Gate::define's names and the policy's abilities");
      assert.deepEqual(await until(async () => {
        const found = gates(await labels("can_do('"));
        return found.length === 2 ? found : undefined;
      }, 'the ide.json is read'), ['edit-settings', 'update'], 'the policy kind is the gate kind');
      assert.ok((await labels("run_cmd('")).includes('mail:send'), "a command's signature");
      assert.ok((await labels("page('")).includes('Users/Index'), 'a page without its extension');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, "allows('edit", 9));
      const text = hovers.flatMap((hover) => hover.contents).map((part) => (typeof part === 'string' ? part : part.value)).join('\n');
      assert.match(text, /Gate `edit-settings`/);
      assert.match(text, /Defined in 1 place; checked in 1 place\./);
    } finally {
      await vscode.workspace.fs.delete(code);
      await vscode.workspace.fs.delete(page);
      await vscode.workspace.fs.delete(ide);
    }
  });

  test("completes middleware, a command's parameters, controller actions, casts, CSS classes, modules and Passport scopes", async () => {
    const ide = fileUri('ide.json');
    const code = fileUri('src/Wiring.php');
    const made = ['bootstrap', 'app', 'Modules', 'resources/css', 'resources/svg', 'config/blade-icons.php'].map(fileUri);
    const on = (name: string, extra: Record<string, unknown> = {}) => ({ condition: [{ functionNames: [name], ...extra }] });
    await vscode.workspace.fs.writeFile(ide, Buffer.from(JSON.stringify({ completions: [
      { complete: 'routeMiddleware', ...on('mw') },
      { complete: 'artisanCommandParameter', ...on('artisan_call', { place: 'arrayKey', parameters: [2] }) },
      { complete: 'routeAction', ...on('act') },
      { complete: 'eloquentCasts', ...on('cast') },
      { complete: 'cssClassNames', ...on('classes') },
      { complete: 'moduleName', ...on('module') },
      { complete: 'passportScopeId', ...on('scope') },
      { complete: 'bladeIcon', ...on('icon_of') },
    ] })));
    await vscode.workspace.fs.writeFile(fileUri('config/blade-icons.php'), Buffer.from("<?php\nreturn ['sets' => ['default' => ['path' => 'resources/svg', 'prefix' => 'icon']]];\n"));
    await vscode.workspace.fs.writeFile(fileUri('resources/svg/home.svg'), Buffer.from('<svg/>'));
    await vscode.workspace.fs.writeFile(fileUri('bootstrap/app.php'), Buffer.from("<?php\nreturn Application::configure()->withMiddleware(function ($middleware) { $middleware->alias(['admin' => Admin::class]); });\n"));
    await vscode.workspace.fs.writeFile(fileUri('app/Providers/AuthServiceProvider.php'), Buffer.from("<?php\nPassport::tokensCan(['place-orders' => 'Place orders']);\n"));
    await vscode.workspace.fs.writeFile(fileUri('Modules/Blog/module.json'), Buffer.from('{}'));
    await vscode.workspace.fs.writeFile(fileUri('resources/css/app.css'), Buffer.from('.btn-primary { margin: .5em; }\n'));
    await vscode.workspace.fs.writeFile(code, Buffer.from(`<?php
namespace App\\Http\\Controllers;
class Mailer extends \\Illuminate\\Console\\Command { protected $signature = 'mail:go {user} {--queue}'; }
class UserController { public function index() {} private function hidden() {} }
class ShowPost { public function __invoke() {} }
function mw(string $name) {}
function artisan_call(string $command, array $parameters = []) {}
function act(string $action) {}
function cast(string $type) {}
function classes(string $names) {}
function module(string $name) {}
function scope(string $id) {}
function icon_of(string $name) {}
icon_of('');
mw('');
artisan_call('mail:go', ['']);
act('');
cast('');
classes('card ');
module('');
scope('');
`));
    try {
      const document = await open('src/Wiring.php');
      const labels = async (before: string): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, before, before.length));
        return list.items.map((item) => (typeof item.label === 'string' ? item.label : item.label.label));
      };
      // The editor's own word suggestions may offer `admin` from an open file, so the wait is for a name only OpenPHP gives.
      const middleware = await until(async () => {
        const found = await labels("mw('");
        return found.includes('throttle') ? found : undefined;
      }, 'the ide.json is read');
      assert.ok(middleware.includes('auth'), "Laravel's own aliases");
      assert.ok(middleware.includes('admin'), "the project's, from bootstrap/app.php");
      assert.deepEqual((await labels("['")).filter((label) => /^(user|--queue)$/.test(label)).sort(), ['--queue', 'user'], "the command's parameters");
      const actions = await labels("act('");
      assert.ok(actions.includes('App\\Http\\Controllers\\UserController@index') && actions.includes('App\\Http\\Controllers\\ShowPost'), 'public actions');
      assert.ok(!actions.some((label) => label.endsWith('@hidden')), 'no private method');
      assert.ok((await labels("cast('")).includes('immutable_datetime'));
      assert.ok((await labels("classes('card ")).includes('btn-primary'), 'a class after a space');
      assert.ok((await labels("module('")).includes('Blog'));
      assert.ok((await labels("scope('")).includes('place-orders'));
      assert.ok((await labels("icon_of('")).includes('icon-home'), 'an SVG of a configured set, by its prefix');
    } finally {
      await vscode.workspace.fs.delete(code);
      await vscode.workspace.fs.delete(ide);
      for (const folder of made) {
        await vscode.workspace.fs.delete(folder, { recursive: true });
      }
    }
  });

  test("completes a component's name in its tag, from its view or its class", async function () {
    this.timeout(2 * WATCHER_MS);
    const component = fileUri('src/View/Components/Forms/InputText.php');
    // Named apart from the next test's Counter, which two classes of one name would leave unresolved while the
    // file watcher has not yet told the index this one is gone.
    const live = fileUri('src/Livewire/Ticker.php');
    const page = fileUri('resources/views/tagged.blade.php');
    await vscode.workspace.fs.writeFile(component, Buffer.from('<?php\nnamespace App\\View\\Components\\Forms;\nclass InputText {}\n'));
    await vscode.workspace.fs.writeFile(live, Buffer.from('<?php\nnamespace App\\Livewire;\nclass Ticker {}\n'));
    await vscode.workspace.fs.writeFile(page, Buffer.from('<x-\n<livewire:\n'));
    try {
      // The classes are indexed from disk, not opened: the test host's watcher has missed the deletion of a file open in an editor.
      const document = await open('resources/views/tagged.blade.php');
      const names = async (line: number, character: number): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, new vscode.Position(line, character));
        return list.items.filter((item) => item.kind === vscode.CompletionItemKind.Class).map((item) => (typeof item.label === 'string' ? item.label : item.label.label)).sort();
      };
      assert.deepEqual(await until(async () => {
        const found = await names(0, 3);
        return found.includes('forms.input-text') ? found : undefined;
      }, 'the class is indexed', WATCHER_MS), ['alert', 'forms.input-text'], 'the view under components, and the class');
      assert.deepEqual(await until(async () => {
        const found = await names(1, 10);
        return found.length ? found : undefined;
      }, 'the Livewire class is indexed', WATCHER_MS), ['ticker'], 'a Livewire component');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(page);
      await vscode.workspace.fs.delete(fileUri('src/Livewire'), { recursive: true });
      await vscode.workspace.fs.delete(fileUri('src/View'), { recursive: true });
    }
  });

  test("completes a Livewire component's properties and actions in its tag and its view", async () => {
    const component = fileUri('app/Livewire/Counter.php');
    const view = fileUri('resources/views/livewire/counter.blade.php');
    const page = fileUri('resources/views/counted.blade.php');
    await vscode.workspace.fs.writeFile(component, Buffer.from('<?php\nnamespace App\\Livewire;\nclass Counter {\n    public int $startAt = 0;\n    protected string $hidden = \'\';\n    public function increment(int $by = 1): void {}\n    public function render() {}\n    private function secret(): void {}\n}\n'));
    await vscode.workspace.fs.writeFile(view, Buffer.from('<div>\n    <input wire:model.live="" />\n    <button wire:click="">+</button>\n</div>\n'));
    await vscode.workspace.fs.writeFile(page, Buffer.from('<livewire:counter  />\n'));
    try {
      await open('app/Livewire/Counter.php');
      const names = async (document: vscode.TextDocument, before: string): Promise<string[]> => {
        const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, before, before.length));
        return list.items.filter((item) => typeof item.label !== 'string' && item.label.description === 'App\\Livewire\\Counter' || (typeof item.label !== 'string' && item.label.description === 'counter'))
          .map((item) => (item.label as vscode.CompletionItemLabel).label).sort();
      };
      const tag = await open('resources/views/counted.blade.php');
      assert.deepEqual(await until(async () => {
        const found = await names(tag, '<livewire:counter ');
        return found.length ? found : undefined;
      }, 'the component is indexed'), ['start-at']);
      const own = await open('resources/views/livewire/counter.blade.php');
      assert.deepEqual(await names(own, 'wire:model.live="'), ['startAt']);
      assert.deepEqual(await names(own, 'wire:click="'), ['increment']);
    } finally {
      await vscode.workspace.fs.delete(page);
      await vscode.workspace.fs.delete(view);
      await vscode.workspace.fs.delete(fileUri('app'), { recursive: true });
    }
  });

  test('links a container binding to where it is bound and types what app() makes of it', async () => {
    const made = fileUri('public/container.php');
    await vscode.workspace.fs.writeFile(made, Buffer.from("<?php\nnamespace Shop;\nclass Cart { public function total(): int { return 0; } }\n$this->app->singleton('cart', fn () => new Cart());\napp('cart')->total();\n"));
    try {
      const document = await open('public/container.php');
      const hovers = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', document.uri, at(document, "app('ca", 7));
      const text = hovers.flatMap((hover) => hover.contents).map((part) => (typeof part === 'string' ? part : part.value)).join('\n');
      assert.match(text, /`cart` `\\Shop\\Cart`/);
      const targets = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>('vscode.executeDefinitionProvider', document.uri, at(document, "app('ca", 7));
      const target = targets[0];
      assert.equal(('targetUri' in target ? target.targetRange : target.range).start.line, 3);
      const list = await vscode.commands.executeCommand<vscode.CompletionList>('vscode.executeCompletionItemProvider', document.uri, at(document, "app('cart')->", 13));
      assert.ok(list.items.some((item) => (typeof item.label === 'string' ? item.label : item.label.label) === 'total'));
    } finally {
      await vscode.workspace.fs.delete(made);
    }
  });

  test('formats the HTML around PHP and inside a Blade template with the editor HTML formatter', async () => {
    const formatted = async (language: string, content: string): Promise<string> => {
      const document = await vscode.workspace.openTextDocument({ language, content });
      const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', document.uri, { tabSize: 4, insertSpaces: true });
      return [...edits ?? []].sort((a, b) => document.offsetAt(b.range.start) - document.offsetAt(a.range.start))
        .reduce((text, edit) => text.slice(0, document.offsetAt(edit.range.start)) + edit.newText + text.slice(document.offsetAt(edit.range.end)), content);
    };
    assert.equal(
      await formatted('php', '<ul>\n<?php foreach ($items as $item): ?>\n<li class="<?= $item->css ?>"><?= $item ?></li>\n<?php endforeach; ?>\n</ul>\n'),
      '<ul>\n    <?php foreach ($items as $item): ?>\n    <li class="<?= $item->css ?>"><?= $item ?></li>\n    <?php endforeach; ?>\n</ul>\n',
    );
    assert.equal(
      await formatted('blade', '<div>\n@foreach ($users as $user)\n<p>{{ $user->name }}</p>\n@endforeach\n</div>\n'),
      '<div>\n    @foreach ($users as $user)\n        <p>{{ $user->name }}</p>\n    @endforeach\n</div>\n',
    );
    const php = '<?php\nfunction f() {\nreturn 1;\n}\n';
    assert.equal(await formatted('php', php), '<?php\nfunction f() {\n    return 1;\n}\n', 'a file that is all PHP is the PHP formatter\'s alone');
  });

  test('formats the line a closing brace ends as it is typed', async () => {
    const document = await vscode.workspace.openTextDocument({ language: 'php', content: '<?php\nif ($a) {\n    echo 1;\n        }\n' });
    const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatOnTypeProvider', document.uri, new vscode.Position(3, 9), '}', { tabSize: 4, insertSpaces: true });
    assert.deepEqual(edits.map((edit) => [edit.range.start.line, edit.newText]), [[3, '']]);
  });

  test('goes from a class to its test and back, and creates a test that is not there', async () => {
    const active = (): string => vscode.workspace.asRelativePath(vscode.window.activeTextEditor!.document.uri);
    try {
      await open('src/Service/Greeter.php');
      await vscode.commands.executeCommand('openphp.goToTest');
      assert.equal(active(), 'tests/GreeterTest.php');
      await vscode.commands.executeCommand('openphp.goToTest');
      assert.equal(active(), 'src/Service/Greeter.php');
      // Role has no test: one is written where the class's place in its namespace puts it, and opened.
      await open('src/Model/Role.php');
      const made = await vscode.commands.executeCommand<vscode.Uri>('openphp.goToTest', { create: true });
      assert.equal(vscode.workspace.asRelativePath(made), 'tests/Model/RoleTest.php');
      assert.equal(active(), 'tests/Model/RoleTest.php');
      assert.equal(vscode.window.activeTextEditor!.document.getText(), '<?php\n\ndeclare(strict_types=1);\n\nuse PHPUnit\\Framework\\TestCase;\n\n'
        + "final class RoleTest extends TestCase\n{\n    public function testRole(): void\n    {\n        self::markTestIncomplete('Not written yet.');\n    }\n}\n");
      await open('src/Model/Role.php');
      await vscode.commands.executeCommand('openphp.goToTest');
      assert.equal(active(), 'tests/Model/RoleTest.php', 'the new test is found from its class');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      // The folder goes with the test: what a deleted folder held leaves the index with it.
      await vscode.workspace.fs.delete(fileUri('tests/Model'), { recursive: true }).then(undefined, () => undefined);
    }
  });

  test('creates a class file in its PSR-4 namespace and indexes it', async () => {
    const uri = await vscode.commands.executeCommand<vscode.Uri>('openphp.newFile', { kind: 'enum', name: 'Suit', folder: fileUri('src/Model/Cards') });
    try {
      const text = vscode.window.activeTextEditor!.document.getText();
      assert.equal(vscode.window.activeTextEditor!.document.uri.toString(), uri.toString());
      assert.match(text, /^<\?php\n\ndeclare\(strict_types=1\);\n\nnamespace App\\Model\\Cards;\n\nenum Suit\n\{\n\}\n$/);
      await until(async () => {
        const found = await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', 'Suit');
        return found.some((symbol) => symbol.containerName === 'App\\Model\\Cards') ? true : undefined;
      }, 'the new enum should be indexed without a manual refresh');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
      await vscode.workspace.fs.delete(fileUri('src/Model/Cards'), { recursive: true });
    }
  });

  test('opens the launchpad and runs the current file as a task, and says so instead when PHP is not there', async () => {
    await vscode.commands.executeCommand('openphp.launchpad.focus');
    // Every action in the tree runs a command that exists, the editor's own included.
    const known = new Set(await vscode.commands.getCommands(true));
    const missing = GROUPS.flatMap((group) => group.actions).filter((action) => !known.has(action.command)).map((action) => action.command);
    assert.deepEqual(missing, [], 'every launchpad action should name a registered command');
    await open('public/index.php');
    const php = vscode.workspace.getConfiguration('openphp.php');
    const tasks: vscode.Task[] = [];
    const listener = vscode.tasks.onDidStartTask((event) => tasks.push(event.execution.task));
    try {
      await php.update('executable', 'openphp-no-such-php', vscode.ConfigurationTarget.Workspace);
      await vscode.commands.executeCommand('openphp.runFile');
      assert.equal(tasks.length, 0, 'no task should start for a PHP that is not there');
      // Any program that answers --version stands in for PHP: the task is what is checked, not its output.
      await php.update('executable', 'node', vscode.ConfigurationTarget.Workspace);
      await vscode.commands.executeCommand('openphp.runFile');
      const task = await until(() => tasks[0], 'the run should start a task');
      assert.equal(task.name, 'Run public/index.php');
      assert.equal(task.definition.type, 'openphp');
      const execution = task.execution as vscode.ShellExecution;
      assert.deepEqual(execution.args, ['public/index.php']);
      assert.equal(execution.options?.cwd, fileUri('').fsPath.replace(/[\\/]$/, ''));
    } finally {
      listener.dispose();
      vscode.tasks.taskExecutions.forEach((running) => running.terminate());
      await php.update('executable', undefined, vscode.ConfigurationTarget.Workspace);
    }
  });

  test('a class moved to another folder takes its namespace, and the files that name it follow', async () => {
    // A folder of the test's own, as the class rename test has: what is left in it goes with it.
    const folder = fileUri('src/Moves');
    const moving = fileUri('src/Moves/Old/Moving.php');
    const moved = fileUri('src/Moves/New/Moving.php');
    const user = fileUri('src/Moves/UsesMoving.php');
    const neighbour = fileUri('src/Moves/Old/Neighbour.php');
    await vscode.workspace.fs.writeFile(moving, Buffer.from('<?php\nnamespace App\\Moves\\Old;\n\nclass Moving\n{\n    public function size(): Size { return new Size(); }\n}\n'));
    await vscode.workspace.fs.writeFile(user, Buffer.from('<?php\nnamespace App\\Moves;\n\nuse App\\Moves\\Old\\Moving;\n\nfunction moving(): Moving { return new Moving(); }\n'));
    await vscode.workspace.fs.writeFile(neighbour, Buffer.from('<?php\nnamespace App\\Moves\\Old;\n\nclass Neighbour\n{\n    public Moving $moving;\n}\n'));
    const files = vscode.workspace.getConfiguration('openphp.files');
    await files.update('updateNamespaces', 'always', vscode.ConfigurationTarget.Workspace);
    const read = async (uri: vscode.Uri): Promise<string> => (await vscode.workspace.openTextDocument(uri)).getText();
    try {
      // Indexed from their text: on Linux the watcher can take longer than the wait to see files in a new folder.
      for (const uri of [moving, user, neighbour]) {
        await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri);
      }
      for (const name of ['Moving', 'Neighbour', 'moving']) {
        await until(async () => (await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', name))
          .some((symbol) => symbol.name === name) || undefined, `${name} is indexed`);
      }
      // Two that keep their namespaces: a file that was not where composer.json says, and one renamed where it is.
      const astray = '<?php\nnamespace Somewhere\\Astray;\n\nclass MovesAstray\n{\n}\n';
      const inPlace = '<?php\nnamespace App\\Moves\\Old;\n\nclass MovesKeepsItsName\n{\n}\n';
      await vscode.workspace.fs.writeFile(fileUri('src/Moves/Old/MovesAstray.php'), Buffer.from(astray));
      await vscode.workspace.fs.writeFile(fileUri('src/Moves/Old/MovesInPlace.php'), Buffer.from(inPlace));
      // Moved as the Explorer moves it; the files follow once the move is done.
      const edit = new vscode.WorkspaceEdit();
      edit.renameFile(fileUri('src/Moves/Old/MovesAstray.php'), fileUri('src/Moves/New/MovesAstray.php'));
      edit.renameFile(fileUri('src/Moves/Old/MovesInPlace.php'), fileUri('src/Moves/Old/MovesStayed.php'));
      edit.renameFile(moving, moved);
      assert.ok(await vscode.workspace.applyEdit(edit));
      await until(async () => ((await read(moved)).includes('namespace App\\Moves\\New;') || undefined), 'the moved file takes its namespace');
      assert.equal(await read(fileUri('src/Moves/New/MovesAstray.php')), astray);
      assert.equal(await read(fileUri('src/Moves/Old/MovesStayed.php')), inPlace);
      assert.equal(await read(moved), '<?php\nnamespace App\\Moves\\New;\n\nuse App\\Moves\\Old\\Size;\n\nclass Moving\n{\n    public function size(): Size { return new Size(); }\n}\n');
      assert.equal(await read(user), '<?php\nnamespace App\\Moves;\n\nuse App\\Moves\\New\\Moving;\n\nfunction moving(): Moving { return new Moving(); }\n');
      assert.equal(await read(neighbour), '<?php\nnamespace App\\Moves\\Old;\n\nuse App\\Moves\\New\\Moving;\n\nclass Neighbour\n{\n    public Moving $moving;\n}\n');
      await vscode.workspace.saveAll(false);
      // A folder renamed in place takes every file in it.
      const renamed = fileUri('src/Moves/Renamed');
      const folderEdit = new vscode.WorkspaceEdit();
      folderEdit.renameFile(fileUri('src/Moves/New'), renamed);
      assert.ok(await vscode.workspace.applyEdit(folderEdit));
      const inFolder = vscode.Uri.joinPath(renamed, 'Moving.php');
      await until(async () => ((await read(inFolder)).includes('namespace App\\Moves\\Renamed;') || undefined), 'a folder renamed takes its files');
      assert.match(await read(user), /use App\\Moves\\Renamed\\Moving;/);
      assert.match(await read(neighbour), /use App\\Moves\\Renamed\\Moving;/);
      // The one that was astray went with the folder and still keeps its namespace.
      assert.equal(await read(vscode.Uri.joinPath(renamed, 'MovesAstray.php')), astray);
      await vscode.workspace.saveAll(false);
      // A folder moved into another takes them too.
      const below = fileUri('src/Moves/Deep/Renamed');
      await vscode.workspace.fs.createDirectory(fileUri('src/Moves/Deep'));
      const belowEdit = new vscode.WorkspaceEdit();
      belowEdit.renameFile(renamed, below);
      assert.ok(await vscode.workspace.applyEdit(belowEdit));
      await until(async () => ((await read(vscode.Uri.joinPath(below, 'Moving.php'))).includes('namespace App\\Moves\\Deep\\Renamed;') || undefined), 'a folder moved takes its files');
      assert.match(await read(user), /use App\\Moves\\Deep\\Renamed\\Moving;/);
    } finally {
      await files.update('updateNamespaces', undefined, vscode.ConfigurationTarget.Workspace);
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
    }
  });

  test('a file renamed gives its name to the class it was named after, and the files that name it follow', async () => {
    const folder = fileUri('src/Renames');
    const before = fileUri('src/Renames/RenamesBefore.php');
    const after = fileUri('src/Renames/RenamesAfter.php');
    const user = fileUri('src/Renames/usesRenames.php');
    // One that was not named after its class keeps the class as it is.
    const other = '<?php\nnamespace App\\Renames;\n\nclass RenamesUnrelated\n{\n}\n';
    await vscode.workspace.fs.writeFile(before, Buffer.from('<?php\nnamespace App\\Renames;\n\nclass RenamesBefore\n{\n    public static function make(): self { return new RenamesBefore(); }\n}\n'));
    await vscode.workspace.fs.writeFile(user, Buffer.from('<?php\nnamespace App\\Renames;\n\nfunction usesRenames(): RenamesBefore { return RenamesBefore::make(); }\n'));
    await vscode.workspace.fs.writeFile(fileUri('src/Renames/RenamesOther.php'), Buffer.from(other));
    const files = vscode.workspace.getConfiguration('openphp.files');
    await files.update('renameClass', 'always', vscode.ConfigurationTarget.Workspace);
    const read = async (uri: vscode.Uri): Promise<string> => (await vscode.workspace.openTextDocument(uri)).getText();
    try {
      for (const uri of [before, user]) {
        await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', uri);
      }
      for (const name of ['RenamesBefore', 'usesRenames']) {
        await until(async () => (await vscode.commands.executeCommand<vscode.SymbolInformation[]>('vscode.executeWorkspaceSymbolProvider', name))
          .some((symbol) => symbol.name === name) || undefined, `${name} is indexed`);
      }
      const edit = new vscode.WorkspaceEdit();
      edit.renameFile(fileUri('src/Renames/RenamesOther.php'), fileUri('src/Renames/RenamesElse.php'));
      edit.renameFile(before, after);
      assert.ok(await vscode.workspace.applyEdit(edit));
      await until(async () => ((await read(after)).includes('class RenamesAfter') || undefined), 'the class takes its file\'s name');
      assert.equal(await read(after), '<?php\nnamespace App\\Renames;\n\nclass RenamesAfter\n{\n    public static function make(): self { return new RenamesAfter(); }\n}\n');
      assert.equal(await read(user), '<?php\nnamespace App\\Renames;\n\nfunction usesRenames(): RenamesAfter { return RenamesAfter::make(); }\n');
      assert.equal(await read(fileUri('src/Renames/RenamesElse.php')), other);
      await vscode.workspace.saveAll(false);
      // Renaming the class takes the file with it, and that rename of the file asks for nothing more.
      await files.update('renameClass', undefined, vscode.ConfigurationTarget.Workspace);
      const document = await vscode.workspace.openTextDocument(after);
      const byClass = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', after, at(document, 'class RenamesAfter', 'class '.length), 'RenamesLast');
      assert.ok(await vscode.workspace.applyEdit(byClass));
      assert.match(await read(fileUri('src/Renames/RenamesLast.php')), /class RenamesLast/);
      assert.match(await read(user), /RenamesLast::make/);
    } finally {
      await files.update('renameClass', undefined, vscode.ConfigurationTarget.Workspace);
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
    }
  });

  test('a namespace renamed on its line takes those below it, the files that name its classes, and its folder', async () => {
    const folder = fileUri('src/Spaces');
    const user = fileUri('src/Spaces/usesSpaces.php');
    await vscode.workspace.fs.writeFile(fileUri('src/Spaces/Was/SpacesOne.php'), Buffer.from('<?php\nnamespace App\\Spaces\\Was;\n\nclass SpacesOne\n{\n    public function two(): Deep\\SpacesTwo { return new Deep\\SpacesTwo(); }\n}\n'));
    await vscode.workspace.fs.writeFile(fileUri('src/Spaces/Was/Deep/SpacesTwo.php'), Buffer.from('<?php\nnamespace App\\Spaces\\Was\\Deep;\n\nuse App\\Spaces\\Was\\SpacesOne;\n\nclass SpacesTwo extends SpacesOne\n{\n}\n'));
    await vscode.workspace.fs.writeFile(user, Buffer.from('<?php\nnamespace App\\Spaces;\n\nuse App\\Spaces\\Was\\SpacesOne;\n\nfunction usesSpaces(SpacesOne $one): \\App\\Spaces\\Was\\Deep\\SpacesTwo { return $one->two(); }\n'));
    const files = vscode.workspace.getConfiguration('openphp.files');
    const read = async (path: string): Promise<string> => (await vscode.workspace.openTextDocument(fileUri(path))).getText();
    // Indexed from their text: the watcher can take longer than the wait to see files in a new folder.
    const indexed = async (...paths: string[]): Promise<void> => {
      for (const path of paths) {
        await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider', fileUri(path));
      }
    };
    const rename = async (path: string, from: string, to: string): Promise<void> => {
      const document = await vscode.workspace.openTextDocument(fileUri(path));
      const edit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>('vscode.executeDocumentRenameProvider', document.uri, at(document, `namespace ${from}`, 'namespace '.length + 1), to);
      assert.ok(await vscode.workspace.applyEdit(edit));
      await vscode.workspace.saveAll(false);
    };
    const names = async (path: string): Promise<string[]> => (await vscode.workspace.fs.readDirectory(fileUri(path))).map(([name]) => name).sort();
    try {
      await indexed('src/Spaces/Was/SpacesOne.php', 'src/Spaces/Was/Deep/SpacesTwo.php', 'src/Spaces/usesSpaces.php');
      // A folder not there yet takes the old one whole.
      await files.update('moveWithNamespace', 'always', vscode.ConfigurationTarget.Workspace);
      await rename('src/Spaces/Was/SpacesOne.php', 'App\\Spaces\\Was', 'App\\Spaces\\Now');
      assert.deepEqual(await names('src/Spaces'), ['Now', 'usesSpaces.php']);
      assert.equal(await read('src/Spaces/Now/SpacesOne.php'), '<?php\nnamespace App\\Spaces\\Now;\n\nclass SpacesOne\n{\n    public function two(): Deep\\SpacesTwo { return new Deep\\SpacesTwo(); }\n}\n');
      assert.equal(await read('src/Spaces/Now/Deep/SpacesTwo.php'), '<?php\nnamespace App\\Spaces\\Now\\Deep;\n\nuse App\\Spaces\\Now\\SpacesOne;\n\nclass SpacesTwo extends SpacesOne\n{\n}\n');
      assert.equal(await read('src/Spaces/usesSpaces.php'), '<?php\nnamespace App\\Spaces;\n\nuse App\\Spaces\\Now\\SpacesOne;\n\nfunction usesSpaces(SpacesOne $one): \\App\\Spaces\\Now\\Deep\\SpacesTwo { return $one->two(); }\n');
      // One that is there takes the files one by one.
      await indexed('src/Spaces/Now/SpacesOne.php', 'src/Spaces/Now/Deep/SpacesTwo.php');
      await rename('src/Spaces/Now/Deep/SpacesTwo.php', 'App\\Spaces\\Now\\Deep', 'App\\Spaces\\Now');
      assert.deepEqual(await names('src/Spaces/Now'), ['Deep', 'SpacesOne.php', 'SpacesTwo.php']);
      assert.equal(await read('src/Spaces/Now/SpacesTwo.php'), '<?php\nnamespace App\\Spaces\\Now;\n\nuse App\\Spaces\\Now\\SpacesOne;\n\nclass SpacesTwo extends SpacesOne\n{\n}\n');
      assert.match(await read('src/Spaces/Now/SpacesOne.php'), /two\(\): \\App\\Spaces\\Now\\SpacesTwo \{/);
      assert.match(await read('src/Spaces/usesSpaces.php'), /: \\App\\Spaces\\Now\\SpacesTwo \{/);
      // Told not to move, it renames and leaves the files where they are.
      await indexed('src/Spaces/Now/SpacesTwo.php');
      await files.update('moveWithNamespace', 'never', vscode.ConfigurationTarget.Workspace);
      await rename('src/Spaces/Now/SpacesOne.php', 'App\\Spaces\\Now', 'App\\Spaces\\Later');
      assert.deepEqual(await names('src/Spaces'), ['Now', 'usesSpaces.php']);
      assert.match(await read('src/Spaces/Now/SpacesTwo.php'), /^namespace App\\Spaces\\Later;$/m);
      assert.match(await read('src/Spaces/usesSpaces.php'), /^use App\\Spaces\\Later\\SpacesOne;$/m);
      // A function in the namespace is not a class to move: nothing is renamed, and it says which file.
      await vscode.workspace.fs.writeFile(fileUri('src/Spaces/Now/spacesHelpers.php'), Buffer.from('<?php\nnamespace App\\Spaces\\Later;\n\nfunction spacesHelper(): void {}\n'));
      await indexed('src/Spaces/Now/spacesHelpers.php');
      await assert.rejects(rename('src/Spaces/Now/SpacesOne.php', 'App\\Spaces\\Later', 'App\\Spaces\\Last'), /spacesHelpers\.php declares more than classes/);
      await assert.rejects(rename('src/Spaces/Now/SpacesOne.php', 'App\\Spaces\\Later', 'App\\Spaces\\9'), /not a valid PHP namespace/);
    } finally {
      await files.update('moveWithNamespace', undefined, vscode.ConfigurationTarget.Workspace);
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
    }
  });
});

// PHP with Xdebug runs in the container from scripts/php/Dockerfile, with the
// workspace mounted at /app, so these also cover path mappings. Without that
// image the suite is skipped and says so; `npm run generate:stubs` builds it.
suite('OpenPHP debugger', () => {
  interface Event { event: string; body: any }
  let events: Event[];
  let tracker: vscode.Disposable;
  const folder = (): vscode.WorkspaceFolder => vscode.workspace.workspaceFolders![0];
  const containerPhp = (): string[] => [
    'run', '--rm', '-v', `${folder().uri.fsPath}:/app`, '-w', '/app', '--add-host=host.docker.internal:host-gateway',
    'openphp-php', 'php', '-dzend_extension=xdebug', '-dxdebug.client_host=host.docker.internal',
  ];
  const output = (): string => events.filter((event) => event.event === 'output').map((event) => event.body.output).join('');
  /** The nth `stopped` event, counted from 0. */
  const stopped = (nth: number): Promise<Event> =>
    until(() => events.filter((event) => event.event === 'stopped')[nth], `stop number ${nth + 1} should arrive; output so far: ${output()}`, 90000);
  const ended = (): Promise<Event> => until(() => events.find((event) => event.event === 'terminated'), `the session should end; output so far: ${output()}`, 30000);
  const session = (): vscode.DebugSession => vscode.debug.activeDebugSession!;
  const breakAt = async (relative: string, needle: string, condition?: string): Promise<{ document: vscode.TextDocument; line: number }> => {
    const document = await open(relative);
    const line = at(document, needle).line;
    vscode.debug.addBreakpoints([new vscode.SourceBreakpoint(new vscode.Location(document.uri, new vscode.Position(line, 0)), true, condition)]);
    return { document, line };
  };
  const launch = (config: object): Thenable<boolean> =>
    vscode.debug.startDebugging(folder(), { type: 'openphp', request: 'launch', name: 'Integration', pathMappings: { '/app': folder().uri.fsPath }, ...config });
  /** The top frame of a stopped thread and its local variables by name. */
  const topFrame = async (threadId: number): Promise<{ frames: any[]; locals: Map<string, any> }> => {
    const { stackFrames } = await session().customRequest('stackTrace', { threadId });
    const { scopes } = await session().customRequest('scopes', { frameId: stackFrames[0].id });
    assert.equal(scopes[0].name, 'Locals');
    const { variables } = await session().customRequest('variables', { variablesReference: scopes[0].variablesReference });
    return { frames: stackFrames, locals: new Map(variables.map((variable: any) => [variable.name, variable])) };
  };

  suiteSetup(async function () {
    const hasImage = await new Promise<boolean>((resolve) => execFile('docker', ['image', 'inspect', 'openphp-php'], { timeout: 20000 }, (error) => resolve(!error)));
    if (!hasImage) {
      console.warn('SKIPPED: the openphp-php Docker image is not available, so the debugger was not exercised.');
      this.skip();
    }
  });

  setup(() => {
    events = [];
    tracker = vscode.debug.registerDebugAdapterTrackerFactory('openphp', {
      createDebugAdapterTracker: () => ({ onDidSendMessage: (message) => void (message.type === 'event' && events.push(message)) }),
    });
  });

  teardown(async () => {
    tracker.dispose();
    vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
    await vscode.debug.stopDebugging();
    await vscode.workspace.getConfiguration('openphp').update('php.executable', undefined, vscode.ConfigurationTarget.Workspace);
  });

  test('serves the folder with the built-in web server and stops in a request it answers', async function () {
    this.timeout(120000);
    // Stopping the session ends the docker client, not always the container, so the container is named and removed.
    const name = 'openphp-serve-test';
    const php = containerPhp();
    php.splice(php.indexOf('openphp-php'), 0, '--name', name, '-p', '127.0.0.1:18765:8765');
    const { line } = await breakAt('src/Service/Greeter.php', 'return sprintf');
    try {
      assert.ok(await launch({ serve: '0.0.0.0:8765', port: 0, runtimeExecutable: 'docker', runtimeArgs: php }));
      await until(() => output().includes('Serving on http://0.0.0.0:8765') || undefined, `the console should say where it serves; got ${output()}`);
      // The documentRoot left out is public, as for Start Built-in Web Server, so / is public/index.php.
      let response: Promise<string> | undefined;
      const first = await until(() => {
        response ??= fetch('http://127.0.0.1:18765/').then((reply) => reply.text(), () => (response = undefined, ''));
        return events.find((event) => event.event === 'stopped');
      }, `a request should stop at the breakpoint; output so far: ${output()}`, 90000);
      const { frames } = await topFrame(first.body.threadId);
      assert.equal(frames[0].line, line + 1);
      await session().customRequest('continue', { threadId: first.body.threadId });
      assert.match(await response!, /Hello/);
    } finally {
      await vscode.debug.stopDebugging();
      await new Promise((resolve) => execFile('docker', ['rm', '-f', name], { timeout: 30000 }, resolve));
    }
  });

  test('stops at a breakpoint and shows the stack, variables, hovers and evaluations', async function () {
    this.timeout(120000);
    const { document: greeter, line } = await breakAt('src/Service/Greeter.php', 'return sprintf');
    assert.ok(await launch({ program: fileUri('public/index.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const first = await stopped(0);
    assert.equal(first.body.reason, 'breakpoint');

    const { frames, locals } = await topFrame(first.body.threadId);
    assert.deepEqual(frames.map((frame) => frame.name), ['App\\Service\\Greeter->greet', '{main}']);
    assert.equal(frames[0].line, line + 1);
    assert.equal(frames[0].source.path.toLowerCase(), greeter.uri.fsPath.toLowerCase(), 'the container path should map back to the editor\'s file');
    assert.equal(locals.get('$name').value, '"Ada"');
    assert.equal(locals.get('$greeting').value, '"Hello"');
    assert.equal(locals.get('$user').value, 'App\\Model\\User');
    const members = await session().customRequest('variables', { variablesReference: locals.get('$user').variablesReference });
    assert.ok(members.variables.some((member: any) => member.name === 'name' && member.value === '"Ada"'), 'an object should expand to its properties');

    const typed = await session().customRequest('evaluate', { expression: 'strtoupper($name)', frameId: frames[0].id, context: 'repl' });
    assert.equal(typed.result, '"ADA"');
    const hovered = await session().customRequest('evaluate', { expression: '$greeting', frameId: frames[0].id, context: 'hover' });
    assert.equal(hovered.result, '"Hello"');
    await assert.rejects(async () => session().customRequest('evaluate', { expression: 'sprintf', frameId: frames[0].id, context: 'hover' }), 'a hover on a word that is not a variable shows nothing');

    await session().customRequest('next', { threadId: first.body.threadId });
    assert.equal((await stopped(1)).body.reason, 'step');
    await session().customRequest('continue', { threadId: first.body.threadId });
    await ended();
    assert.match(output(), /Hello, Ada!\r?\nGrace/);
  });

  test('stops on entry, at a conditional breakpoint only when it holds, and on an exception', async function () {
    this.timeout(120000);
    await breakAt('public/debug.php', '$sum += $number', '$number === 3');
    assert.ok(await launch({ program: fileUri('public/debug.php').fsPath, port: 0, stopOnEntry: true, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const entry = await stopped(0);
    assert.equal(entry.body.reason, 'entry');
    const threadId: number = entry.body.threadId;
    await session().customRequest('setExceptionBreakpoints', { filters: ['all'] });

    await session().customRequest('continue', { threadId });
    assert.equal((await stopped(1)).body.reason, 'breakpoint');
    const { locals } = await topFrame(threadId);
    assert.equal(locals.get('$number').value, '3', 'the condition should have skipped the first two rounds');
    assert.equal(locals.get('$sum').value, '3');

    await session().customRequest('continue', { threadId });
    const thrown = await stopped(2);
    assert.equal(thrown.body.reason, 'exception');
    assert.match(thrown.body.description, /RuntimeException/);
    assert.equal(thrown.body.text, 'boom');

    await session().customRequest('continue', { threadId });
    await ended();
    assert.match(output(), /6\r?\ncaught boom/);
  });

  test('profiles a script, opens the profile, and goes to a function in it', async function () {
    this.timeout(120000);
    const profiles = fileUri('.profiles');
    try {
      assert.ok(await launch({
        program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp(), profile: true, profileOutput: profiles.fsPath,
      }));
      await ended();
      const written = (await vscode.workspace.fs.readDirectory(profiles)).map(([name]) => name).filter((name) => name.startsWith('cachegrind.out.'));
      assert.equal(written.length, 1, `one profile should be written; output: ${output()}`);
      const profile = await vscode.commands.executeCommand<Profile>('openphp.openProfile', vscode.Uri.joinPath(profiles, written[0]));
      const total = profile.functions.find((fn) => fn.name === 'total');
      assert.ok(total, `total() should be in the profile; got ${profile.functions.map((fn) => fn.name).join(', ')}`);
      assert.deepEqual([total.file, total.line, total.calls], ['/app/public/debug.php', 4, 1]);
      // PHP's path is /app/public/debug.php; the editor's file is found by the end of the path.
      await vscode.commands.executeCommand('openphp.profile.reveal', total);
      const editor = await until(() => (vscode.window.activeTextEditor?.document.uri.path.endsWith('/public/debug.php') ? vscode.window.activeTextEditor : undefined), 'debug.php should open');
      assert.equal(editor.selection.active.line, 3);
      // Each profiled function's cost stands at the end of its line while the profile is open.
      const api = await vscode.extensions.getExtension<OpenPhpApi>(EXTENSION_ID)!.activate();
      const costs = api.profileCosts(editor.document.uri);
      assert.ok(costs.some((cost) => /^4: .+ \(\d+\.\d%\), 1 call( hot)?$/.test(cost)), `total() should show its cost on line 4, got ${costs.join(' | ')}`);
      await vscode.commands.executeCommand('openphp.profile.close');
      assert.deepEqual(api.profileCosts(editor.document.uri), [], 'closing the profile takes the costs away');
    } finally {
      await vscode.workspace.fs.delete(profiles, { recursive: true }).then(undefined, () => undefined);
    }
  });

  test('prints a logpoint\'s message and goes on, and stops at a breakpoint on the hit it counts', async function () {
    this.timeout(180000);
    const document = await open('public/debug.php');
    const line = (needle: string): vscode.Location => new vscode.Location(document.uri, new vscode.Position(at(document, needle).line, 0));
    vscode.debug.addBreakpoints([
      new vscode.SourceBreakpoint(line('$sum += $number'), true, undefined, undefined, 'number {$number}, sum {$sum}, {nope(}'),
      new vscode.SourceBreakpoint(line('return $sum'), true),
    ]);
    assert.ok(await launch({ program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const first = await stopped(0);
    assert.equal(first.body.reason, 'breakpoint');
    assert.equal((await topFrame(first.body.threadId)).locals.get('$sum').value, '6', 'the logpoint should not have paused the loop');
    assert.match(output(), /number 1, sum 0, \{[^}]+\}\r?\nnumber 2, sum 1, \{[^}]+\}\r?\nnumber 3, sum 3, \{[^}]+\}\r?\n/);
    await session().customRequest('continue', { threadId: first.body.threadId });
    await ended();

    vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
    events = [];
    vscode.debug.addBreakpoints([new vscode.SourceBreakpoint(line('$sum += $number'), true, undefined, '== 2')]);
    assert.ok(await launch({ program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const counted = await stopped(0);
    assert.equal((await topFrame(counted.body.threadId)).locals.get('$number').value, '2', 'the second hit only');
    await session().customRequest('continue', { threadId: counted.body.threadId });
    await ended();
    assert.equal(events.filter((event) => event.event === 'stopped').length, 1);
  });

  test('shows what a function returned after a step out of it', async function () {
    this.timeout(120000);
    await breakAt('public/debug.php', 'return $sum');
    assert.ok(await launch({ program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const first = await stopped(0);
    assert.equal((await topFrame(first.body.threadId)).locals.has('Return value'), false, 'nothing has returned yet');
    // Xdebug pauses once more on the way out of the function, still in it, with what it returns.
    await session().customRequest('stepOut', { threadId: first.body.threadId });
    await stopped(1);
    const { frames, locals } = await topFrame(first.body.threadId);
    assert.deepEqual(frames.map((frame) => frame.name), ['total', '{main}']);
    assert.equal(locals.get('Return value')?.value, '6', `total([1, 2, 3]) returned 6; got ${[...locals.keys()].join(', ')}`);
    await session().customRequest('stepOut', { threadId: first.body.threadId });
    await stopped(2);
    const back = await topFrame(first.body.threadId);
    assert.deepEqual(back.frames.map((frame) => frame.name), ['{main}']);
    assert.equal(back.locals.has('Return value'), false, 'back in the caller, the value is no longer shown');
  });

  test('stops where a function or a method named by a function breakpoint is called', async function () {
    this.timeout(120000);
    vscode.debug.addBreakpoints([new vscode.FunctionBreakpoint('total')]);
    // Xdebug's settings come from the launch configuration; with two children to a page, [1, 2, 3] takes two.
    assert.ok(await launch({
      program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp(), xdebugSettings: { max_children: 2 },
    }));
    const inFunction = await stopped(0);
    const { frames, locals } = await topFrame(inFunction.body.threadId);
    assert.deepEqual(frames.map((frame) => frame.name), ['total', '{main}']);
    const numbers = locals.get('$numbers');
    assert.equal(numbers.indexedVariables, 3);
    const all = await session().customRequest('variables', { variablesReference: numbers.variablesReference, filter: 'indexed', start: 0, count: 3 });
    assert.deepEqual(all.variables.map((variable: any) => variable.value), ['1', '2', '3']);
    await session().customRequest('continue', { threadId: inFunction.body.threadId });
    await ended();
    await until(() => (vscode.debug.activeDebugSession ? undefined : true), 'the first session should be gone');

    events = [];
    vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
    vscode.debug.addBreakpoints([new vscode.FunctionBreakpoint('\\App\\Service\\Greeter::greet')]);
    assert.ok(await launch({ program: fileUri('public/index.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const inMethod = await stopped(0);
    assert.equal((await topFrame(inMethod.body.threadId)).frames[0].name, 'App\\Service\\Greeter->greet');
  });

  test('steps over files skipFiles names and runs on past exceptions ignoreExceptions names', async function () {
    this.timeout(120000);
    await breakAt('public/index.php', 'echo $greeter->greet');
    assert.ok(await launch({ program: fileUri('public/index.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp(), skipFiles: ['**/src/**'] }));
    const first = await stopped(0);
    await session().customRequest('stepIn', { threadId: first.body.threadId });
    await stopped(1);
    const { frames } = await topFrame(first.body.threadId);
    assert.deepEqual(frames.map((frame) => frame.name), ['{main}'], 'a step into Greeter, under src/, should come back out');
    assert.ok(frames[0].source.path.endsWith('index.php'));
    await session().customRequest('continue', { threadId: first.body.threadId });
    await ended();
    await until(() => (vscode.debug.activeDebugSession ? undefined : true), 'the first session should be gone');

    events = [];
    vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
    assert.ok(await launch({
      program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp(), stopOnEntry: true, ignoreExceptions: ['Runtime*'],
    }));
    const entry = await stopped(0);
    await session().customRequest('setExceptionBreakpoints', { filters: ['all'] });
    await session().customRequest('continue', { threadId: entry.body.threadId });
    await ended();
    assert.equal(events.filter((event) => event.event === 'stopped').length, 1, 'the ignored exception should not pause');
    assert.match(output(), /caught boom/);
  });

  // Xdebug pauses through a socket on the machine PHP runs on. PHP in a container is out of its reach, so the editor says
  // why rather than appear to pause.
  test('says why a script in a container cannot be paused', async function () {
    this.timeout(120000);
    assert.ok(await launch({ program: fileUri('public/busy.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const refusal = await until(async () => {
      const threads: { id: number }[] = (await session().customRequest('threads')).threads;
      return threads.length === 0 ? undefined : session().customRequest('pause', { threadId: threads[0].id }).then(() => undefined, (error: Error) => error.message);
    }, 'a pause of the running script should be refused', 60000);
    assert.match(refusal, /Linux machine PHP runs on|reachable only on the machine, or in the container/);
    await ended();
    assert.equal(events.filter((event) => event.event === 'stopped').length, 0);
    assert.match(output(), /done/);
  });

  test('changes a variable\'s value while paused, from the Variables view and by its expression', async function () {
    this.timeout(120000);
    await breakAt('public/debug.php', 'return $sum');
    assert.ok(await launch({ program: fileUri('public/debug.php').fsPath, port: 0, runtimeExecutable: 'docker', runtimeArgs: containerPhp() }));
    const first = await stopped(0);
    const { stackFrames } = await session().customRequest('stackTrace', { threadId: first.body.threadId });
    const { scopes } = await session().customRequest('scopes', { frameId: stackFrames[0].id });
    const set = await session().customRequest('setVariable', { variablesReference: scopes[0].variablesReference, name: '$sum', value: '40 + 2' });
    assert.equal(set.value, '42');
    const list = await session().customRequest('setExpression', { expression: '$numbers[0]', value: '"one"', frameId: stackFrames[0].id });
    assert.equal(list.value, '"one"');
    // A value with more children than Xdebug sends at once is shown in ranges, each read from the pages that hold it.
    const big = await session().customRequest('setVariable', { variablesReference: scopes[0].variablesReference, name: '$numbers', value: 'range(0, 249)' });
    assert.equal(big.value, 'array(250)');
    const { locals } = await topFrame(first.body.threadId);
    const numbers = locals.get('$numbers');
    assert.equal(numbers.indexedVariables, 250);
    const range = async (start: number, count: number): Promise<string> =>
      (await session().customRequest('variables', { variablesReference: numbers.variablesReference, filter: 'indexed', start, count }))
        .variables.map((variable: any) => `${variable.name}=${variable.value}`).join(' ');
    assert.equal(await range(95, 10), [...Array(10).keys()].map((i) => `${95 + i}=${95 + i}`).join(' '), 'a range across two pages');
    assert.equal(await range(240, 10), [...Array(10).keys()].map((i) => `${240 + i}=${240 + i}`).join(' '), 'the last range');
    assert.equal((await session().customRequest('variables', { variablesReference: numbers.variablesReference, filter: 'named' })).variables.length, 0);
    await assert.rejects(async () => session().customRequest('setVariable', { variablesReference: scopes[0].variablesReference, name: '$sum', value: '1 +' }));
    await session().customRequest('continue', { threadId: first.body.threadId });
    await ended();
    assert.match(output(), /^42\r?\ncaught boom/m, 'the script should go on with the value set');
  });

  test('listens for a script started elsewhere, shows its output, and keeps listening after it ends', async function () {
    this.timeout(120000);
    const port = 19003;
    await breakAt('public/debug.php', 'return $sum');
    assert.ok(await launch({ port }));
    const script = execFile('docker', [
      ...containerPhp(), '-dxdebug.mode=debug', '-dxdebug.start_with_request=yes', `-dxdebug.client_port=${port}`, 'public/debug.php',
    ]);
    try {
      const first = await stopped(0);
      assert.equal(first.body.reason, 'breakpoint');
      assert.equal((await topFrame(first.body.threadId)).locals.get('$sum').value, '6');
      await session().customRequest('continue', { threadId: first.body.threadId });
      await until(() => events.find((event) => event.event === 'thread' && event.body.reason === 'exited'), 'the thread should end with the script');
      assert.match(output(), /caught boom/, 'Xdebug should copy the script\'s output to the editor');
      assert.equal(events.some((event) => event.event === 'terminated'), false, 'a listening session waits for the next request');
      assert.deepEqual((await session().customRequest('threads')).threads, []);
    } finally {
      script.kill();
    }
  });

  /**
   * A stand-in for a DBGp proxy, written from the protocol: it answers
   * `proxyinit` and `proxystop` on one port, and hands each connection from
   * Xdebug on another to the port registered for the init packet's IDE key.
   */
  const standInProxy = async (refuse = false): Promise<{ commands: string[]; control: number; engine: number; close: () => void }> => {
    const commands: string[] = [];
    const registered = new Map<string, number>();
    const control = net.createServer((socket) => socket.on('data', (data) => {
      const command = data.toString('utf8').replace(/\0+$/, '');
      commands.push(command);
      const [name, ...rest] = command.split(' ');
      const option = (flag: string): string => rest[rest.indexOf(flag) + 1];
      if (name === 'proxyinit' && !refuse) {
        registered.set(option('-k'), Number(option('-p')));
      } else if (name === 'proxystop') {
        registered.delete(option('-k'));
      }
      const body = refuse
        ? `<${name} success="0"><error id="3"><message>No such key here</message></error></${name}>`
        : `<${name} success="1" idekey="${option('-k')}" address="127.0.0.1" port="${option('-p') ?? ''}"/>`;
      socket.end(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`);
    }));
    const engine = net.createServer((xdebug) => {
      let head = Buffer.alloc(0);
      const first = (data: Buffer): void => {
        head = Buffer.concat([head, data]);
        const key = /idekey="([^"]*)"/.exec(head.toString('utf8'))?.[1];
        if (key === undefined) {
          return;
        }
        xdebug.off('data', first);
        const port = registered.get(key);
        if (port === undefined) {
          xdebug.destroy();
          return;
        }
        const ide = net.connect(port, '127.0.0.1', () => ide.write(head));
        xdebug.pipe(ide).pipe(xdebug);
        ide.on('error', () => xdebug.destroy());
        xdebug.on('error', () => ide.destroy());
      };
      xdebug.on('data', first);
    });
    const listen = (server: net.Server, host: string): Promise<number> => new Promise((resolve) => server.listen(0, host, () => resolve((server.address() as net.AddressInfo).port)));
    // Xdebug in the container reaches the engine port through the host's gateway, so it listens beyond loopback.
    const ports = [await listen(control, '127.0.0.1'), await listen(engine, '0.0.0.0')];
    return { commands, control: ports[0], engine: ports[1], close: () => { control.close(); engine.close(); } };
  };

  test('registers with a DBGp proxy, debugs the connection it hands on, and leaves it when stopped', async function () {
    this.timeout(120000);
    const proxy = await standInProxy();
    try {
      await breakAt('public/debug.php', 'return $sum');
      assert.ok(await launch({ port: 0, proxy: { port: proxy.control, key: 'openphp-test' } }));
      assert.match(proxy.commands[0] ?? '', /^proxyinit -p \d+ -k openphp-test -m 1$/);
      assert.match(output(), /Registered with the DBGp proxy for the key 'openphp-test'/);
      const script = execFile('docker', [
        ...containerPhp(), '-dxdebug.mode=debug', '-dxdebug.start_with_request=yes', `-dxdebug.client_port=${proxy.engine}`, '-dxdebug.idekey=openphp-test', 'public/debug.php',
      ]);
      try {
        const first = await stopped(0);
        assert.equal((await topFrame(first.body.threadId)).locals.get('$sum').value, '6');
        await session().customRequest('continue', { threadId: first.body.threadId });
        await until(() => events.find((event) => event.event === 'thread' && event.body.reason === 'exited'), 'the thread should end with the script');
      } finally {
        script.kill();
      }
      await vscode.debug.stopDebugging();
      await until(() => (proxy.commands.includes('proxystop -k openphp-test') ? true : undefined), `the session should leave the proxy; it sent ${proxy.commands.join(', ')}`);
    } finally {
      proxy.close();
    }
  });

  test('says so when the DBGp proxy refuses the key', async function () {
    const proxy = await standInProxy(true);
    try {
      await assert.rejects(async () => launch({ port: 0, proxy: { port: proxy.control, key: 'taken' } }), /The DBGp proxy refused the key 'taken': No such key here/);
    } finally {
      proxy.close();
    }
  });

  test('refuses a port that is taken with a message that says so', async function () {
    assert.ok(await launch({ port: 19004 }));
    // The editor shows the adapter's message in a dialog, which the test host refuses to open and reports instead.
    await assert.rejects(async () => launch({ port: 19004, name: 'Second' }), /Port 19004 is in use, so Xdebug cannot reach OpenPHP/);
  });

  test('debugs the open file on F5 with no launch.json, and says so when PHP cannot be started', async function () {
    await vscode.workspace.getConfiguration('openphp').update('php.executable', 'openphp-no-such-php', vscode.ConfigurationTarget.Workspace);
    await open('public/debug.php');
    assert.ok(await vscode.debug.startDebugging(folder(), { type: 'openphp', name: '', request: '' }));
    await ended();
    assert.equal(vscode.debug.activeDebugSession, undefined);
    assert.match(output(), /Could not start 'openphp-no-such-php'/);
    await vscode.workspace.getConfiguration('openphp').update('php.executable', undefined, vscode.ConfigurationTarget.Workspace);
  });
});

// PHPUnit runs in the same container, so the paths it reports are not the editor's.
suite('OpenPHP test explorer', () => {
  let api: OpenPhpApi;
  const setCommand = (command: string | undefined): Thenable<void> =>
    vscode.workspace.getConfiguration('openphp').update('phpunit.command', command, vscode.ConfigurationTarget.Workspace);

  suiteSetup(async function () {
    const hasImage = await new Promise<boolean>((resolve) => execFile('docker', ['image', 'inspect', 'openphp-php'], { timeout: 20000 }, (error) => resolve(!error)));
    if (!hasImage) {
      console.warn('SKIPPED: the openphp-php Docker image is not available, so PHPUnit was not run.');
      this.skip();
    }
    api = await vscode.extensions.getExtension<OpenPhpApi>(EXTENSION_ID)!.activate();
    await api.ready();
    await setCommand('docker run --rm -v "${workspaceFolder}:/app" -w /app openphp-php phpunit --do-not-cache-result');
  });
  suiteTeardown(() => setCommand(undefined));

  test('runs every test and reports each outcome', async function () {
    this.timeout(120000);
    const outcomes = await api.runTests();
    assert.deepEqual(Object.fromEntries([...outcomes].sort()), {
      'App\\Tests\\GreeterTest::skipsWhenAsked': 'skipped',
      'App\\Tests\\GreeterTest::testFails': 'failed',
      'App\\Tests\\GreeterTest::testGreetsByName': 'passed',
      'App\\Tests\\GreeterTest::testGreetsWith': 'passed',
      // Each data set of a data provider's test has a row of its own.
      'App\\Tests\\GreeterTest::testGreetsWith with data set "hey"': 'passed',
      'App\\Tests\\GreeterTest::testGreetsWith with data set "hi"': 'passed',
    });
  });

  test('runs one method, and says so when PHPUnit cannot be started', async function () {
    this.timeout(120000);
    const one = Object.fromEntries(await api.runTests(['App\\Tests\\GreeterTest::testGreetsWith']));
    assert.equal(one['App\\Tests\\GreeterTest::testGreetsWith'], 'passed');
    // A data set's row runs as its test does.
    const row = Object.fromEntries(await api.runTests(['App\\Tests\\GreeterTest::testGreetsWith with data set "hi"']));
    assert.equal(row['App\\Tests\\GreeterTest::testGreetsWith with data set "hi"'], 'passed');
    await setCommand('openphp-no-such-phpunit');
    assert.deepEqual([...await api.runTests(['App\\Tests\\GreeterTest'])], [['App\\Tests\\GreeterTest', 'errored']]);
  });

  // The run passes Xdebug its mode in the environment, which `-e NAME` hands on to the container.
  const withXdebug = 'docker run --rm -e XDEBUG_MODE -e XDEBUG_SESSION -e XDEBUG_CONFIG --add-host=host.docker.internal:host-gateway -v "${workspaceFolder}:/app" -w /app openphp-php'
    + ' php -dzend_extension=xdebug -dxdebug.client_host=host.docker.internal /usr/local/bin/phpunit --do-not-cache-result';

  test('measures which lines a test ran', async function () {
    this.timeout(120000);
    await setCommand(withXdebug);
    assert.deepEqual([...await api.runTests(['App\\Tests\\GreeterTest::testGreetsByName'], 'coverage')], [['App\\Tests\\GreeterTest::testGreetsByName', 'passed']]);
    assert.deepEqual([...api.covered()].map(([uri, lines]) => [uri.slice(uri.lastIndexOf('/') + 1), lines]), [['Greeter.php', [13, 14]]]);
    await assert.rejects(async () => vscode.workspace.fs.stat(fileUri('.openphp-coverage.xml')), 'the report should be removed once it is read');
  });

  test('profiles a test and opens the profile', async function () {
    this.timeout(120000);
    await setCommand(withXdebug);
    assert.deepEqual([...await api.runTests(['App\\Tests\\GreeterTest::testGreetsByName'], 'profile')], [['App\\Tests\\GreeterTest::testGreetsByName', 'passed']]);
    const greeter = await vscode.window.showTextDocument(fileUri('src/Service/Greeter.php'));
    await until(() => (api.profileCosts(greeter.document.uri).length > 0 ? true : undefined), 'the profile should show the cost of Greeter\'s methods');
    const left = (await vscode.workspace.fs.readDirectory(vscode.workspace.workspaceFolders![0].uri)).filter(([name]) => name.startsWith('.openphp-profile.'));
    assert.deepEqual(left, [], 'the profiles should be moved out of the folder');
    await vscode.commands.executeCommand('openphp.profile.close');
  });

  test('stops at a breakpoint in the code a test runs', async function () {
    this.timeout(120000);
    await setCommand(withXdebug);
    const folder = vscode.workspace.workspaceFolders![0];
    const launch = vscode.workspace.getConfiguration('launch', folder);
    await launch.update('configurations', [{ type: 'openphp', request: 'launch', name: 'Listen', pathMappings: { '/app': folder.uri.fsPath } }], vscode.ConfigurationTarget.WorkspaceFolder);
    const stops: any[] = [];
    const tracker = vscode.debug.registerDebugAdapterTrackerFactory('openphp', {
      createDebugAdapterTracker: () => ({ onDidSendMessage: (message) => void (message.event === 'stopped' && stops.push(message)) }),
    });
    const greeter = await open('src/Service/Greeter.php');
    vscode.debug.addBreakpoints([new vscode.SourceBreakpoint(new vscode.Location(greeter.uri, new vscode.Position(at(greeter, 'return sprintf').line, 0)))]);
    try {
      const outcomes = api.runTests(['App\\Tests\\GreeterTest::testGreetsByName'], 'debug');
      const stop = await until(() => stops[0], 'the test should stop at the breakpoint', 90000);
      const { stackFrames } = await vscode.debug.activeDebugSession!.customRequest('stackTrace', { threadId: stop.body.threadId });
      assert.equal(stackFrames[0].name, 'App\\Service\\Greeter->greet');
      await vscode.debug.activeDebugSession!.customRequest('continue', { threadId: stop.body.threadId });
      assert.deepEqual([...await outcomes], [['App\\Tests\\GreeterTest::testGreetsByName', 'passed']]);
      await until(() => (vscode.debug.activeDebugSession ? undefined : true), 'the listening session should end with the run');
    } finally {
      tracker.dispose();
      vscode.debug.removeBreakpoints(vscode.debug.breakpoints);
      await vscode.debug.stopDebugging();
      await launch.update('configurations', undefined, vscode.ConfigurationTarget.WorkspaceFolder);
    }
  });

  test('watch mode runs the tests again when a PHP file is saved, until it is stopped', async function () {
    this.timeout(180000);
    const before = api.testRuns();
    await vscode.commands.executeCommand('testing.startContinuousRun');
    try {
      await until(() => (api.testRuns() > before ? true : undefined), 'the watch should run the tests once at the start', 90000);
      const document = await open('src/Service/Greeter.php');
      const editor = vscode.window.activeTextEditor!;
      await editor.edit((edit) => edit.insert(document.positionAt(document.getText().length), '\n'));
      await document.save();
      await until(() => (api.testRuns() > before + 1 ? true : undefined), 'saving a PHP file should run the tests again', 90000);
      await editor.edit((edit) => edit.delete(new vscode.Range(document.positionAt(document.getText().length - 1), document.positionAt(document.getText().length))));
      await document.save();
      await until(() => (api.testRuns() > before + 2 ? true : undefined), 'the second save should run them again', 90000);
    } finally {
      await vscode.commands.executeCommand('testing.stopContinuousRun');
    }
    // Stopped: a save runs nothing more.
    const stopped = api.testRuns();
    const document = await open('src/Service/Greeter.php');
    await document.save();
    await new Promise((resolve) => setTimeout(resolve, 3000));
    assert.equal(api.testRuns(), stopped);
  });

  test('runs tests in parallel with ParaTest, which reports as PHPUnit does', async function () {
    this.timeout(120000);
    await setCommand('docker run --rm -v "${workspaceFolder}:/app" -w /app openphp-php php /opt/pest/vendor/bin/paratest --processes 2');
    assert.deepEqual(Object.fromEntries([...await api.runTests(['App\\Tests\\GreeterTest'])].sort()), {
      'App\\Tests\\GreeterTest::skipsWhenAsked': 'skipped',
      'App\\Tests\\GreeterTest::testFails': 'failed',
      'App\\Tests\\GreeterTest::testGreetsByName': 'passed',
      'App\\Tests\\GreeterTest::testGreetsWith': 'passed',
      'App\\Tests\\GreeterTest::testGreetsWith with data set "hey"': 'passed',
      'App\\Tests\\GreeterTest::testGreetsWith with data set "hi"': 'passed',
    });
    assert.equal(new Map(await api.runTests(['App\\Tests\\GreeterTest::testGreetsWith'])).get('App\\Tests\\GreeterTest::testGreetsWith'), 'passed');
  });

  test('finds and runs Pest tests, all of a file or some of them', async function () {
    this.timeout(180000);
    const uri = fileUri('tests/Pest/CalcTest.php');
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(`<?php

test('adds', function () {
    expect(1 + 1)->toBe(2);
});

it('fails on purpose', function () {
    expect(1)->toBe(2);
});

describe('a group', function () {
    it('takes a data set', function (int $n) {
        expect($n)->toBeInt();
    })->with([1, 2]);

    test('is skipped')->skip();
});
`));
    const pest = vscode.workspace.getConfiguration('openphp.pest');
    try {
      // The project has no vendor folder, so the setting is what says it uses Pest.
      await pest.update('command', 'docker run --rm -v "${workspaceFolder}:/app" -w /app openphp-php php /opt/pest/vendor/bin/pest', vscode.ConfigurationTarget.Workspace);
      await open('tests/Pest/CalcTest.php');
      const file = 'tests/Pest/CalcTest.php';
      const all = await until(async () => {
        const outcomes = await api.runTests([file]);
        return outcomes.size > 1 ? outcomes : undefined;
      }, 'the Pest file should be found and run', 150000);
      assert.deepEqual(Object.fromEntries([...all].sort()), {
        [`${file}::\`a group\` → is skipped`]: 'skipped',
        [`${file}::\`a group\` → it takes a data set`]: 'passed',
        [`${file}::\`a group\` → it takes a data set with data set "(1)"`]: 'passed',
        [`${file}::\`a group\` → it takes a data set with data set "(2)"`]: 'passed',
        [`${file}::adds`]: 'passed',
        [`${file}::it fails on purpose`]: 'failed',
      });
      // Some tests of a file: Pest is given the file and a filter that names them.
      assert.deepEqual(Object.fromEntries([...await api.runTests([`${file}::adds`, `${file}::\`a group\``])].sort()), {
        [`${file}::\`a group\` → is skipped`]: 'skipped',
        [`${file}::\`a group\` → it takes a data set`]: 'passed',
        [`${file}::\`a group\` → it takes a data set with data set "(1)"`]: 'passed',
        [`${file}::\`a group\` → it takes a data set with data set "(2)"`]: 'passed',
        [`${file}::adds`]: 'passed',
      });
    } finally {
      await pest.update('command', undefined, vscode.ConfigurationTarget.Workspace);
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(vscode.Uri.joinPath(uri, '..'), { recursive: true });
    }
  });
});

suite('OpenPHP project tools', () => {
  suiteSetup(async function () {
    const hasImage = await new Promise<boolean>((resolve) => execFile('docker', ['image', 'inspect', 'openphp-php'], { timeout: 20000 }, (error) => resolve(!error)));
    if (!hasImage) {
      console.warn('SKIPPED: the openphp-php Docker image is not available, so the project tools (PHPStan, Psalm, PHP_CodeSniffer, PHP CS Fixer) were not run.');
      this.skip();
    }
  });

  test("lists PHPStan's problems after a save, and formats with PHP CS Fixer, each the project's own, run in a container", async function () {
    this.timeout(180000);
    // The image holds both tools; each command is what a project that runs PHP in a container would set.
    const image = (tool: string): string => `docker run --rm -i -v "\${workspaceFolder}:/app" -w /app openphp-php ${tool}`;
    const folder = fileUri('src/Tools');
    const uri = fileUri('src/Tools/Checked.php');
    const config = fileUri('phpstan.neon');
    // The paths are what Analyse Workspace has PHPStan analyse; a saved file is analysed wherever it is.
    await vscode.workspace.fs.writeFile(config, Buffer.from('parameters:\n    level: 5\n    paths:\n        - src/Tools\n'));
    const other = fileUri('src/Tools/Unsaved.php');
    await vscode.workspace.fs.writeFile(other, Buffer.from('<?php\nnamespace App\\Tools;\n\nfunction unsaved(): int\n{\n    return "no";\n}\n'));
    await vscode.workspace.fs.writeFile(uri, Buffer.from('<?php\nnamespace App\\Tools;\n\nclass Checked\n{\n    public function call(): void\n    {\n        $this->missing();\n        echo  strlen( "a" ) ;\n    }\n}\n'));
    const phpstan = vscode.workspace.getConfiguration('openphp.phpstan');
    const fixer = vscode.workspace.getConfiguration('openphp.phpCsFixer');
    const format = vscode.workspace.getConfiguration('openphp.format');
    await phpstan.update('command', image('phpstan'), vscode.ConfigurationTarget.Workspace);
    await fixer.update('command', image('php-cs-fixer'), vscode.ConfigurationTarget.Workspace);
    try {
      const document = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(document);
      const edit = new vscode.WorkspaceEdit();
      edit.insert(uri, new vscode.Position(document.lineCount - 1, 0), '\n');
      assert.ok(await vscode.workspace.applyEdit(edit));
      assert.ok(await document.save());
      const found = await until(() => {
        const listed = vscode.languages.getDiagnostics(uri).filter((diagnostic) => diagnostic.source === 'PHPStan');
        return listed.length > 0 ? listed : undefined;
      }, "PHPStan's problems should be listed after the save", 120000);
      const missing = found.find((diagnostic) => diagnostic.code === 'method.notFound');
      assert.ok(missing, `PHPStan should report the undefined method, not only: ${found.map((diagnostic) => diagnostic.message).join(' | ')}`);
      assert.equal(missing.range.start.line, 7);
      assert.match(missing.message, /undefined method App\\Tools\\Checked::missing\(\)/);
      // A file nobody saved is analysed only when the whole project is.
      assert.equal(vscode.languages.getDiagnostics(other).filter((diagnostic) => diagnostic.source === 'PHPStan').length, 0);
      await vscode.commands.executeCommand('openphp.analyseWorkspace');
      const returned = vscode.languages.getDiagnostics(other).filter((diagnostic) => diagnostic.source === 'PHPStan');
      assert.deepEqual(returned.map((diagnostic) => [diagnostic.code, diagnostic.range.start.line]), [['return.type', 5]]);
      assert.ok(vscode.languages.getDiagnostics(uri).some((diagnostic) => diagnostic.code === 'method.notFound'), 'the saved file keeps its problem');

      // Fixing a file directly on disk (without an editor save, as an external tool or agent does) clears its stale PHPStan problem.
      await vscode.workspace.fs.writeFile(other, Buffer.from('<?php\n\nnamespace App\\Analysed;\n\nfunction unsaved(): int\n{\n    return 1;\n}\n'));
      await until(() => vscode.languages.getDiagnostics(other).filter((diagnostic) => diagnostic.source === 'PHPStan').length === 0 ? true : undefined,
        'fixing the file on disk should clear its stale PHPStan problem', 150000);

      // With PHP CS Fixer chosen, formatting gives its changes, made to the text in the editor.
      await format.update('engine', 'phpCsFixer', vscode.ConfigurationTarget.Workspace);
      const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', uri, { tabSize: 4, insertSpaces: true });
      assert.ok(edits && edits.length > 0, 'PHP CS Fixer should change the file');
      const fixed = new vscode.WorkspaceEdit();
      fixed.set(uri, edits);
      assert.ok(await vscode.workspace.applyEdit(fixed));
      assert.match(document.getText(), /strlen\("a"\)/);
      assert.doesNotMatch(document.getText(), /strlen\( "a" \)/);
      // PHP CS Fixer read the file from stdin: the file on disk is as it was saved.
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8'), /strlen\( "a" \)/);
    } finally {
      await phpstan.update('command', undefined, vscode.ConfigurationTarget.Workspace);
      await fixer.update('command', undefined, vscode.ConfigurationTarget.Workspace);
      await format.update('engine', undefined, vscode.ConfigurationTarget.Workspace);
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
      await vscode.workspace.fs.delete(config);
    }
  });

  test("lists Psalm's and PHP_CodeSniffer's problems after a save, and formats with phpcbf, each run in a container", async function () {
    this.timeout(240000);
    const image = (tool: string): string => `docker run --rm -i -v "\${workspaceFolder}:/app" -w /app openphp-php ${tool}`;
    const folder = fileUri('src/Sniffed');
    const uri = fileUri('src/Sniffed/Sniffed.php');
    const other = fileUri('src/Sniffed/Unsaved.php');
    const psalmXml = fileUri('psalm.xml');
    const phpcsXml = fileUri('phpcs.xml');
    // Psalm refuses a project with a composer.json and no Composer autoloader, as the fixture is.
    const autoload = fileUri('vendor/autoload.php');
    await vscode.workspace.fs.writeFile(autoload, Buffer.from('<?php\n'));
    await vscode.workspace.fs.writeFile(psalmXml, Buffer.from('<?xml version="1.0"?>\n<psalm errorLevel="4" findUnusedCode="false" findUnusedBaselineEntry="false">\n    <projectFiles>\n        <directory name="src/Sniffed"/>\n    </projectFiles>\n</psalm>\n'));
    await vscode.workspace.fs.writeFile(phpcsXml, Buffer.from('<?xml version="1.0"?>\n<ruleset name="Sniffed">\n    <file>src/Sniffed</file>\n    <rule ref="PSR12"/>\n</ruleset>\n'));
    await vscode.workspace.fs.writeFile(other, Buffer.from('<?php\n\nnamespace App\\Sniffed;\n\nfunction unsaved(): int\n{\n    return "no";\n}\n'));
    await vscode.workspace.fs.writeFile(uri, Buffer.from('<?php\n\nnamespace App\\Sniffed;\n\nclass Sniffed\n{\n    public function call(): void\n    {\n        $this->missing();\n        echo strlen( "a" );\n    }\n}\n'));
    const psalm = vscode.workspace.getConfiguration('openphp.psalm');
    const phpcs = vscode.workspace.getConfiguration('openphp.phpcs');
    const phpcbf = vscode.workspace.getConfiguration('openphp.phpcbf');
    const format = vscode.workspace.getConfiguration('openphp.format');
    await psalm.update('command', image('psalm'), vscode.ConfigurationTarget.Workspace);
    await phpcs.update('command', image('phpcs'), vscode.ConfigurationTarget.Workspace);
    await phpcbf.update('command', image('phpcbf'), vscode.ConfigurationTarget.Workspace);
    const from = (target: vscode.Uri, source: string): vscode.Diagnostic[] =>
      vscode.languages.getDiagnostics(target).filter((diagnostic) => diagnostic.source === source);
    try {
      const document = await vscode.workspace.openTextDocument(uri);
      await vscode.window.showTextDocument(document);
      const edit = new vscode.WorkspaceEdit();
      edit.insert(uri, new vscode.Position(document.lineCount - 1, 0), '\n');
      assert.ok(await vscode.workspace.applyEdit(edit));
      assert.ok(await document.save());
      const undefinedMethod = await until(() => from(uri, 'Psalm').find((diagnostic) => diagnostic.code === 'UndefinedMethod'),
        "Psalm's undefined method should be listed after the save", 150000);
      assert.equal(undefinedMethod.range.start.line, 8);
      const spacing = await until(() => from(uri, 'PHP_CodeSniffer').find((diagnostic) => diagnostic.code === 'PSR2.Methods.FunctionCallSignature.SpaceAfterOpenBracket'),
        "PHP_CodeSniffer's spacing error should be listed after the save", 150000);
      assert.equal(spacing.range.start.line, 9);
      assert.equal(spacing.severity, vscode.DiagnosticSeverity.Error);
      // A file nobody saved is analysed only when the whole project is, by every tool set up.
      assert.equal(from(other, 'Psalm').length, 0);
      await vscode.commands.executeCommand('openphp.analyseWorkspace');
      assert.ok(from(other, 'Psalm').some((diagnostic) => diagnostic.code === 'InvalidReturnType'),
        `Psalm should report the wrong return type, not only: ${from(other, 'Psalm').map((diagnostic) => diagnostic.message).join(' | ')}`);
      assert.ok(from(uri, 'PHP_CodeSniffer').length > 0, 'the saved file keeps its problems');

      // With phpcbf chosen, formatting gives its changes, made to the text in the editor.
      await format.update('engine', 'phpcbf', vscode.ConfigurationTarget.Workspace);
      const edits = await vscode.commands.executeCommand<vscode.TextEdit[]>('vscode.executeFormatDocumentProvider', uri, { tabSize: 4, insertSpaces: true });
      assert.ok(edits && edits.length > 0, 'phpcbf should change the file');
      const fixed = new vscode.WorkspaceEdit();
      fixed.set(uri, edits);
      assert.ok(await vscode.workspace.applyEdit(fixed));
      assert.match(document.getText(), /strlen\("a"\)/);
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8'), /strlen\( "a" \)/);
    } finally {
      await psalm.update('command', undefined, vscode.ConfigurationTarget.Workspace);
      await phpcs.update('command', undefined, vscode.ConfigurationTarget.Workspace);
      await phpcbf.update('command', undefined, vscode.ConfigurationTarget.Workspace);
      await format.update('engine', undefined, vscode.ConfigurationTarget.Workspace);
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(folder, { recursive: true });
      await vscode.workspace.fs.delete(psalmXml);
      await vscode.workspace.fs.delete(phpcsXml);
      await vscode.workspace.fs.delete(fileUri('vendor'), { recursive: true });
    }
  });
});

suite('OpenPHP settings page', () => {
  test('opens the dedicated OpenPHP Settings page from the sidebar command', async () => {
    const api = await vscode.extensions.getExtension<OpenPhpApi>(EXTENSION_ID)!.activate();
    assert.equal(api.settingsOpen(), false);
    try {
      await vscode.commands.executeCommand('openphp.openSettings');
      assert.equal(api.settingsOpen(), true, 'openphp.openSettings should open the Settings webview');
      await vscode.commands.executeCommand('openphp.openSettings', 'closingBraces');
      assert.equal(api.settingsOpen(), true, 're-invoking with a query should keep the singleton panel open');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    }
    assert.equal(api.settingsOpen(), false, 'closing the tab disposes the Settings panel');
  });

  test('does not report diagnostics on virtual diff/snapshot PHP documents, while still serving hovers', async () => {
    const scheme = 'openphp-test-snapshot';
    const provider = vscode.workspace.registerTextDocumentContentProvider(scheme, {
      provideTextDocumentContent: () => [
        '<?php',
        'namespace App\\Service;',
        'class SnapshotOnlyHelper {',
        '    public function legacyCall(): int { return strlen("ok"); }',
        '    public function caller(): int { return $this->legacyCall(); }',
        '}',
        'new \\App\\Service\\GhostSnapshotClass();',
      ].join('\n'),
    });
    const uri = vscode.Uri.from({ scheme, path: '/Snapshot.php' });
    try {
      const doc = await vscode.workspace.openTextDocument(uri);
      await vscode.languages.setTextDocumentLanguage(doc, 'php');
      await vscode.window.showTextDocument(doc);
      // Wait past the 250ms diagnostic debounce to prove no diagnostics are published for snapshot URIs.
      await new Promise((resolve) => setTimeout(resolve, 450));
      const found = vscode.languages.getDiagnostics(uri).filter((d) => d.source === 'OpenPHP');
      assert.deepEqual(found, [], 'virtual diff/snapshot documents should never produce OpenPHP diagnostics');
      // Hovers should still work on both built-ins and local symbols in non-indexed diff snapshots.
      const builtinHover = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', uri, at(doc, 'strlen'));
      assert.ok(builtinHover.length > 0, 'built-in hover should work in diff/snapshot view');
      const localHover = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', uri, at(doc, 'legacyCall();'));
      assert.ok(localHover.length > 0, 'local method hover should work in diff/snapshot view');
    } finally {
      provider.dispose();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    }
  });

  test('code lens reference counts on virtual diff snapshots do not double-count the working-tree declaration', async () => {
    const scheme = 'openphp-test-diff-lens';
    const working = await open('src/Service/Greeter.php');
    const workingLenses = (await vscode.commands.executeCommand<vscode.CodeLens[]>('vscode.executeCodeLensProvider', working.uri, 100))
      .map((lens) => `${working.getText(lens.range)}: ${lens.command?.title}`).sort();
    const provider = vscode.workspace.registerTextDocumentContentProvider(scheme, {
      provideTextDocumentContent: () => working.getText(),
    });
    const diffUri = vscode.Uri.from({ scheme, path: '/Greeter.php' });
    try {
      const diffDoc = await vscode.workspace.openTextDocument(diffUri);
      await vscode.languages.setTextDocumentLanguage(diffDoc, 'php');
      const diffLenses = (await vscode.commands.executeCommand<vscode.CodeLens[]>('vscode.executeCodeLensProvider', diffUri, 100))
        .map((lens) => `${diffDoc.getText(lens.range)}: ${lens.command?.title}`).sort();
      assert.deepEqual(diffLenses, workingLenses);
    } finally {
      provider.dispose();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    }
  });

  test('keeps vendor symbols indexed when a package folder is replaced with older zip timestamps', async function () {
    this.timeout(30000);
    const vendor = fileUri('vendor');
    const pkgDir = fileUri('vendor/symfony/zipdemo');
    const pkgFile = fileUri('vendor/symfony/zipdemo/ZipComponent.php');
    const installed = fileUri('vendor/composer/installed.json');
    const consumer = fileUri('src/UsesZipComponent.php');
    await vscode.workspace.fs.writeFile(pkgFile, Buffer.from('<?php\nnamespace Symfony\\Component\\ZipDemo;\nclass ZipComponent { public function v1(): void {} }\n'));
    await vscode.workspace.fs.writeFile(installed, Buffer.from('{"packages":[{"name":"symfony/zipdemo","version":"1.0.0"}]}'));
    await vscode.workspace.fs.writeFile(consumer, Buffer.from('<?php\nnamespace App;\nuse Symfony\\Component\\ZipDemo\\ZipComponent;\nfunction runZip(ZipComponent $c): void { $c->v2(); }\n'));
    try {
      const doc = await vscode.workspace.openTextDocument(consumer);
      await vscode.window.showTextDocument(doc);
      // Simulate `composer update`: delete the package directory, recreate it with an older zip mtime, and rewrite installed.json.
      await vscode.workspace.fs.delete(pkgDir, { recursive: true });
      await vscode.workspace.fs.writeFile(pkgFile, Buffer.from('<?php\nnamespace Symfony\\Component\\ZipDemo;\nclass ZipComponent { public function v2(): void {} }\n'));
      const older = new Date('2020-01-01T00:00:00Z');
      utimesSync(pkgFile.fsPath, older, older);
      await vscode.workspace.fs.writeFile(installed, Buffer.from('{"packages":[{"name":"symfony/zipdemo","version":"2.0.0"}]}'));
      await until(async () => {
        const hover = await vscode.commands.executeCommand<vscode.Hover[]>('vscode.executeHoverProvider', consumer, at(doc, 'v2();'));
        return hover.length > 0 ? hover : undefined;
      }, 'method from replaced vendor package with older zip timestamp should resolve on hover', 15000);
      await new Promise((resolve) => setTimeout(resolve, 400));
      const diags = vscode.languages.getDiagnostics(consumer).filter((d) => d.source === 'OpenPHP');
      assert.deepEqual(diags, [], 'replaced vendor package should leave no OpenPHP diagnostics');
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(consumer);
      await vscode.workspace.fs.delete(vendor, { recursive: true });
    }
  });

  test('clears OpenPHP diagnostics when a file with problems is deleted externally while open', async function () {
    this.timeout(15000);
    const target = fileUri('src/DeletedWithProblems.php');
    await vscode.workspace.fs.writeFile(target, Buffer.from('<?php\nnamespace App;\nfunction deletedProblem(): void { new MissingDeletedTarget(); }\n'));
    try {
      const doc = await vscode.workspace.openTextDocument(target);
      await vscode.window.showTextDocument(doc);
      await until(async () => {
        const diags = vscode.languages.getDiagnostics(target).filter((d) => d.source === 'OpenPHP');
        return diags.length > 0 ? diags : undefined;
      }, 'diagnostic appears for undefined class before deletion', 8000);
      // Delete directly on disk while the editor tab is still open (simulating git/terminal/agent deletion).
      await vscode.workspace.fs.delete(target);
      await until(async () => {
        const diags = vscode.languages.getDiagnostics(target).filter((d) => d.source === 'OpenPHP');
        return diags.length === 0 ? true : undefined;
      }, 'diagnostics clear after external file deletion', 8000);
      // Wait past the diagnostic debounce to prove workspace.onDidChange does not resurrect diagnostics on the deleted tab.
      await new Promise((resolve) => setTimeout(resolve, 450));
      assert.deepEqual(vscode.languages.getDiagnostics(target).filter((d) => d.source === 'OpenPHP'), []);
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(target).then(() => undefined, () => undefined);
    }
  });

  test('registers and executes OpenPHP Language Model tools for Copilot Agent', async function () {
    this.timeout(15000);
    if (typeof vscode.lm?.invokeTool !== 'function') {
      this.skip();
    }
    const expected = [
      'openphp_project_context', 'openphp_find_symbol', 'openphp_symbol_outline', 'openphp_read_symbol',
      'openphp_type_hierarchy', 'openphp_find_references', 'openphp_call_hierarchy', 'openphp_dependencies',
      'openphp_inspect_type', 'openphp_diagnostics', 'openphp_analyse', 'openphp_framework_map',
      'openphp_profile_summary', 'openphp_run_tests', 'openphp_rename', 'openphp_change_signature',
      'openphp_create_class', 'openphp_format', 'openphp_code_actions', 'openphp_refactor',
    ];
    const registered = new Set(vscode.lm.tools.map((t) => t.name));
    for (const name of expected) {
      assert.ok(registered.has(name), `expected LM tool ${name} to be registered`);
    }

    const textOf = (res: vscode.LanguageModelToolResult): string =>
      res.content.map((part) => (part instanceof vscode.LanguageModelTextPart ? part.value : '')).join('');
    const invoke = async (name: string, input: Record<string, unknown>): Promise<string> =>
      textOf(await vscode.lm.invokeTool(name, { input, toolInvocationToken: undefined }));

    const ctx = await invoke('openphp_project_context', {});
    assert.match(ctx, /Indexed:\s+\d+ files, \d+ symbols \(\+ \d+ built-in PHP symbols from \d+ stubs\)/);
    assert.match(ctx, /PSR-4 autoload roots/);

    const sym = await invoke('openphp_find_symbol', { query: 'Greeter' });
    assert.match(sym, /App\\Service\\Greeter/);

    const outline = await invoke('openphp_symbol_outline', { file: 'src/Service/Greeter.php' });
    assert.match(outline, /class App\\Service\\Greeter/);
    assert.match(outline, /function App\\Service\\Greeter::greet/);

    const refs = await invoke('openphp_find_references', { symbol: 'App\\Service\\Greeter::greet' });
    assert.match(refs, /References to .*Greeter::greet/);

    const typeInfo = await invoke('openphp_inspect_type', { className: 'App\\Service\\Greeter' });
    assert.match(typeInfo, /Members \(/);

    const diags = await invoke('openphp_diagnostics', { files: ['src/Service/Problems.php'] });
    assert.match(diags, /Found \d+ diagnostic/);
    assert.match(diags, /-> /);

    // Reject path traversal outside workspace.
    const escaped = await invoke('openphp_symbol_outline', { file: '../../outside.php' });
    assert.match(escaped, /Could not resolve workspace file path/);

    // Verify openphp_refactor implement_interface works with file + line (no column) and rename_symbol rejects reserved names.
    const implUri = fileUri('src/LmImplTest.php');
    await vscode.workspace.fs.writeFile(implUri, Buffer.from('<?php\nnamespace App;\ninterface LmContract { public function run(int $n): string; }\nclass LmImplTest implements LmContract {\n}\n'));
    try {
      const implResult = await invoke('openphp_refactor', { action: 'implement_interface', file: 'src/LmImplTest.php', line: 4 });
      assert.match(implResult, /Applied implement_interface/);
      const updated = (await vscode.workspace.openTextDocument(implUri)).getText();
      assert.match(updated, /public function run\(int \$n\): string/);

      const badRename = await invoke('openphp_refactor', { action: 'rename_symbol', file: 'src/LmImplTest.php', line: 2, newName: 'Other' });
      assert.match(badRename, /move_namespace/);
    } finally {
      await revertAll();
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(implUri).then(() => undefined, () => undefined);
    }
  });

  test('exposes the in-process loopback MCP server with tools, resources, rename, signature change, scaffolding, and auth guards', async function () {
    this.timeout(20000);
    const api = await vscode.extensions.getExtension<OpenPhpApi>(EXTENSION_ID)!.activate();
    await api.ready();
    const ep = await api.mcpEndpoint();
    assert.ok(ep, 'MCP endpoint should start when openphp.mcp.enabled is true');
    const parsedUrl = new URL(ep.url);
    assert.equal(parsedUrl.hostname, '127.0.0.1');

    const postRaw = (body: string, headers: Record<string, string>): Promise<{ status: number; body: string }> =>
      new Promise((resolve, reject) => {
        const req = http.request({
          hostname: parsedUrl.hostname,
          port: Number(parsedUrl.port),
          path: parsedUrl.pathname,
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)), ...headers },
        }, (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
        });
        req.on('error', reject);
        req.end(body);
      });

    const rpc = async (method: string, params?: Record<string, unknown>): Promise<any> => {
      const payload = JSON.stringify({ jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) });
      const res = await postRaw(payload, { Authorization: `Bearer ${ep.token}` });
      assert.equal(res.status, 200, `MCP ${method} failed (${res.status}): ${res.body}`);
      return JSON.parse(res.body);
    };
    const callToolRaw = async (name: string, args: Record<string, unknown> = {}): Promise<{ text: string; structuredContent?: Record<string, unknown> }> => {
      const reply = await rpc('tools/call', { name, arguments: args });
      assert.equal(reply.error, undefined, `tools/call ${name} returned error: ${JSON.stringify(reply.error)}`);
      return { text: reply.result.content[0].text as string, structuredContent: reply.result.structuredContent };
    };
    const callTool = async (name: string, args: Record<string, unknown> = {}): Promise<string> => (await callToolRaw(name, args)).text;

    // Auth and origin security checks.
    const unauth = await postRaw(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {});
    assert.equal(unauth.status, 401);
    const badOrigin = await postRaw(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
      Authorization: `Bearer ${ep.token}`,
      Origin: 'https://evil.example',
    });
    assert.equal(badOrigin.status, 403);
    const badProto = await postRaw(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
      Authorization: `Bearer ${ep.token}`,
      'MCP-Protocol-Version': '1999-01-01',
    });
    assert.equal(badProto.status, 400);
    const goodProto = await postRaw(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
      Authorization: `Bearer ${ep.token}`,
      'MCP-Protocol-Version': '2025-11-25',
    });
    assert.equal(goodProto.status, 200);
    const badMedia = await postRaw(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }), {
      Authorization: `Bearer ${ep.token}`,
      'Content-Type': 'text/plain',
    });
    assert.equal(badMedia.status, 415);
    const clientResp = await postRaw(JSON.stringify({ jsonrpc: '2.0', id: 77, result: {} }), {
      Authorization: `Bearer ${ep.token}`,
    });
    assert.equal(clientResp.status, 202);

    // Initialize (2025-11-25), server metadata, capabilities, tools/list, resources, prompts, completions, and SSE.
    const init = await rpc('initialize', { protocolVersion: '2025-11-25', clientInfo: { name: 'test', version: '1.0' }, capabilities: {} });
    assert.equal(init.result.protocolVersion, '2025-11-25');
    assert.equal(init.result.serverInfo.name, 'openphp');
    assert.equal(init.result.serverInfo.title, 'OpenPHP Language Server');
    assert.ok(Array.isArray(init.result.serverInfo.icons) && init.result.serverInfo.icons.length > 0);
    assert.ok(init.result.capabilities.tools);
    assert.equal(init.result.capabilities.resources.subscribe, true);
    assert.ok(init.result.capabilities.prompts);
    assert.ok(init.result.capabilities.completions);
    assert.ok(init.result.capabilities.logging);

    const listed = await rpc('tools/list');
    const toolByName = new Map((listed.result.tools as { name: string; title?: string; outputSchema?: unknown }[]).map((t) => [t.name, t]));
    for (const name of [
      'openphp_rename', 'openphp_read_symbol', 'openphp_change_signature', 'openphp_dependencies',
      'openphp_create_class', 'openphp_analyse', 'openphp_format', 'openphp_code_actions',
    ]) {
      assert.ok(toolByName.has(name), `MCP tools/list should expose ${name}`);
    }
    for (const name of [
      'openphp_rename', 'openphp_code_actions', 'openphp_find_references', 'openphp_dependencies',
      'openphp_type_hierarchy', 'openphp_call_hierarchy', 'openphp_analyse',
    ]) {
      assert.ok(toolByName.get(name)?.outputSchema, `${name} should advertise outputSchema`);
    }

    const resources = await rpc('resources/list');
    assert.ok((resources.result.resources as { uri: string }[]).some((r) => r.uri === 'openphp://project/context'));
    const ctxRes = await rpc('resources/read', { uri: 'openphp://project/context' });
    assert.match(ctxRes.result.contents[0].text, /PSR-4 autoload roots/);
    const symRes = await rpc('resources/read', { uri: 'openphp://symbol/App%5CService%5CGreeter%3A%3Agreet' });
    assert.match(symRes.result.contents[0].text, /function greet/);

    // Prompts, completions, subscriptions, logging, and SSE stream.
    const prompts = await rpc('prompts/list');
    assert.ok((prompts.result.prompts as { name: string }[]).some((p) => p.name === 'php_refactor_plan'));
    const refactorPrompt = await rpc('prompts/get', { name: 'php_refactor_plan', arguments: { symbol: 'App\\Service\\Greeter' } });
    assert.match(refactorPrompt.result.messages[0].content.text, /class Greeter/);

    const symComp = await rpc('completion/complete', {
      ref: { type: 'ref/resource', uri: 'openphp://symbol/{fqn}' },
      argument: { name: 'fqn', value: 'Greeter' },
    });
    assert.ok((symComp.result.completion.values as string[]).includes('App\\Service\\Greeter'));

    const fileComp = await rpc('completion/complete', {
      ref: { type: 'ref/prompt', name: 'php_code_review' },
      argument: { name: 'file', value: 'Greeter' },
    });
    assert.ok((fileComp.result.completion.values as string[]).includes('src/Service/Greeter.php'));

    assert.deepEqual((await rpc('resources/subscribe', { uri: 'openphp://project/context' })).result, {});
    assert.deepEqual((await rpc('resources/unsubscribe', { uri: 'openphp://project/context' })).result, {});
    assert.deepEqual((await rpc('logging/setLevel', { level: 'debug' })).result, {});

    const sseStatus = await new Promise<number>((resolve, reject) => {
      const req = http.request({
        hostname: parsedUrl.hostname,
        port: Number(parsedUrl.port),
        path: parsedUrl.pathname,
        method: 'GET',
        headers: { Authorization: `Bearer ${ep.token}`, Accept: 'text/event-stream' },
      }, (res) => {
        const status = res.statusCode ?? 0;
        req.destroy();
        resolve(status);
      });
      req.on('error', reject);
      req.end();
    });
    assert.equal(sseStatus, 200);

    // Structured tool output, read symbol (workspace + stub), references, hierarchies, and dependencies.
    const findRes = await callToolRaw('openphp_find_symbol', { query: 'Greeter' });
    assert.ok((findRes.structuredContent?.count as number) >= 1);
    const readWork = await callTool('openphp_read_symbol', { symbol: 'App\\Service\\Greeter::greet' });
    assert.match(readWork, /function greet/);
    const readStub = await callTool('openphp_read_symbol', { symbol: 'strlen' });
    assert.match(readStub, /PHP stub/);
    const refsRes = await callToolRaw('openphp_find_references', { symbol: 'App\\Service\\Greeter::greet' });
    assert.ok((refsRes.structuredContent?.total as number) >= 1);
    assert.ok(Array.isArray(refsRes.structuredContent?.references));
    const hierRes = await callToolRaw('openphp_type_hierarchy', { className: 'App\\Service\\Greeter' });
    assert.equal(hierRes.structuredContent?.found, true);
    assert.ok(Array.isArray(hierRes.structuredContent?.parents));
    assert.ok(Array.isArray(hierRes.structuredContent?.interfaces));
    assert.ok(Array.isArray(hierRes.structuredContent?.traits));
    assert.ok(Array.isArray(hierRes.structuredContent?.subtypes));
    const callsRes = await callToolRaw('openphp_call_hierarchy', { symbol: 'App\\Service\\Greeter::greet' });
    assert.ok(Array.isArray(callsRes.structuredContent?.incoming));
    assert.ok(Array.isArray(callsRes.structuredContent?.outgoing));
    const deps = await callToolRaw('openphp_dependencies', { className: 'App\\Service\\Greeter' });
    assert.match(deps.text, /App\\Model\\User/);
    assert.ok(Array.isArray(deps.structuredContent?.dependsOn));
    assert.ok(Array.isArray(deps.structuredContent?.dependedOnBy));

    // Scaffold PSR-4 class, dirty-buffer warning, code actions, rename (method + class file + save:true), change signature, and format.
    const createdUri = fileUri('src/Service/McpDemoService.php');
    const renamedClassUri = fileUri('src/Service/McpRenamedService.php');
    const callerUri = fileUri('src/Service/McpDemoCaller.php');
    try {
      const created = await callToolRaw('openphp_create_class', { fqn: 'App\\Service\\McpDemoService', kind: 'class' });
      assert.match(created.text, /Created class App\\Service\\McpDemoService at src\/Service\/McpDemoService\.php/);
      assert.equal(created.structuredContent?.file, 'src/Service/McpDemoService.php');
      const createdDoc = await vscode.workspace.openTextDocument(createdUri);
      const fill = new vscode.WorkspaceEdit();
      fill.replace(
        createdUri,
        new vscode.Range(new vscode.Position(0, 0), createdDoc.positionAt(createdDoc.getText().length)),
        '<?php\nnamespace App\\Service;\n\nuse App\\Model\\User;\n\nclass McpDemoService\n{\n    public function compute(int $a, int $b): int\n    {\n  return $a + $b;\n    }\n}\n',
      );
      assert.ok(await vscode.workspace.applyEdit(fill));

      // Unsaved PHP buffer triggers dirty-buffer warning on CLI analyzer tool.
      const analyseDirty = await callToolRaw('openphp_analyse', {});
      assert.match(analyseDirty.text, /unsaved editor changes/i);
      assert.match(analyseDirty.text, /McpDemoService\.php/);
      assert.deepEqual(analyseDirty.structuredContent?.analyzers, []);

      // Code actions: list and apply unused import removal with save: true.
      const listedActions = await callToolRaw('openphp_code_actions', {
        mode: 'list', file: 'src/Service/McpDemoService.php', line: 4, column: 18,
      });
      const actionsArr = listedActions.structuredContent?.actions as { title: string }[];
      assert.ok(actionsArr.some((a) => /unused import/i.test(a.title)), `Expected unused import action, got: ${listedActions.text}`);
      const appliedAction = await callToolRaw('openphp_code_actions', {
        mode: 'apply', file: 'src/Service/McpDemoService.php', line: 4, column: 18, title: 'unused import', save: true,
      });
      assert.match(appliedAction.text, /Applied/);
      assert.doesNotMatch(Buffer.from(await vscode.workspace.fs.readFile(createdUri)).toString('utf8'), /use App\\Model\\User;/);

      await vscode.workspace.fs.writeFile(callerUri, Buffer.from('<?php\nnamespace App\\Service;\n\nfunction runMcpDemo(McpDemoService $svc): int\n{\n    return $svc->compute(1, 2);\n}\n'));
      // Index both open buffers via outline before running cross-file rename and signature change.
      await callTool('openphp_symbol_outline', { file: 'src/Service/McpDemoService.php' });
      await vscode.workspace.openTextDocument(callerUri);
      await callTool('openphp_symbol_outline', { file: 'src/Service/McpDemoCaller.php' });

      const dryRename = await callToolRaw('openphp_rename', { symbol: 'App\\Service\\McpDemoService::compute', newName: 'sumValues', dryRun: true });
      assert.match(dryRename.text, /Dry run: would rename/);
      assert.equal(dryRename.structuredContent?.dryRun, true);
      assert.equal(dryRename.structuredContent?.applied, false);
      assert.match((await vscode.workspace.openTextDocument(createdUri)).getText(), /function compute/);

      const renamed = await callToolRaw('openphp_rename', { symbol: 'App\\Service\\McpDemoService::compute', newName: 'sumValues', save: true });
      assert.match(renamed.text, /Renamed symbol to "sumValues"/);
      assert.equal(renamed.structuredContent?.applied, true);
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(createdUri)).toString('utf8'), /function sumValues/);
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(callerUri)).toString('utf8'), /\$svc->sumValues\(1, 2\)/);

      const changedSig = await callToolRaw('openphp_change_signature', {
        symbol: 'App\\Service\\McpDemoService::sumValues',
        parameters: 'int $b, int $a, int $scale = 1',
        save: true,
      });
      assert.match(changedSig.text, /Updated signature across 2 file/);
      assert.equal(changedSig.structuredContent?.applied, true);
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(callerUri)).toString('utf8'), /\$svc->sumValues\(2, 1\)/);

      const formatted = await callToolRaw('openphp_format', { files: ['src/Service/McpDemoService.php'], save: true });
      assert.match(formatted.text, /Formatted 1 file/);
      assert.deepEqual(formatted.structuredContent?.formatted, ['src/Service/McpDemoService.php']);
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(createdUri)).toString('utf8'), /        return \$a \+ \$b;/);

      // Renaming a PSR-4 class reports the file rename and persists both files to disk.
      const renamedClass = await callToolRaw('openphp_rename', { symbol: 'App\\Service\\McpDemoService', newName: 'McpRenamedService', save: true });
      assert.match(renamedClass.text, /File rename: src\/Service\/McpDemoService\.php -> src\/Service\/McpRenamedService\.php/);
      assert.deepEqual(renamedClass.structuredContent?.renamedFile, {
        from: 'src/Service/McpDemoService.php',
        to: 'src/Service/McpRenamedService.php',
      });
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(renamedClassUri)).toString('utf8'), /class McpRenamedService/);
      assert.match(Buffer.from(await vscode.workspace.fs.readFile(callerUri)).toString('utf8'), /McpRenamedService \$svc/);

      // Start OpenPHP's MCP server through VS Code's native MCP client and verify all 20 tools are discovered.
      const commands = await vscode.commands.getCommands(true);
      if (commands.includes('workbench.mcp.startServer') && typeof vscode.lm?.tools !== 'undefined') {
        try {
          await vscode.commands.executeCommand('workbench.mcp.startServer', 'williamsmithe.openphp/OpenPHP', { waitForLiveTools: true });
          const discovered = await until(() => {
            const mcpTools = vscode.lm.tools.filter((t) => /^mcp_.*openphp_/.test(t.name));
            return mcpTools.length >= 20 ? mcpTools : undefined;
          }, 'VS Code native MCP client should discover all 20 OpenPHP MCP tools', 10000);
          assert.equal(discovered.length, 20);
        } finally {
          if (commands.includes('workbench.mcp.stopServer')) {
            await vscode.commands.executeCommand('workbench.mcp.stopServer', 'williamsmithe.openphp/OpenPHP');
          }
        }
      }
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      await vscode.workspace.fs.delete(createdUri).then(() => undefined, () => undefined);
      await vscode.workspace.fs.delete(renamedClassUri).then(() => undefined, () => undefined);
      await vscode.workspace.fs.delete(callerUri).then(() => undefined, () => undefined);
    }
  });
});
