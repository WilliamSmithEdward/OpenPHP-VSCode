# Notes for agents

OpenPHP is a VS Code extension for PHP as a general language. README.md says
what works and what is planned. This file is what to know before editing.

## Rules that do not bend

- **Never name another PHP extension**, in code, comments, commits, docs or
  the marketplace listing. Their features are fair to study; their names,
  source and documentation text do not appear here.
- **No third-party code at run time.** The lexer, parser and stubs were
  written for this project. Build and test tooling is exempt. If a runtime
  dependency looks necessary, write the subset and say why in the code. The
  one thing that is someone else's is text: the stubs' doc comments are the
  PHP manual's words, under CC BY 3.0, credited in README.md and in each stub.
  Where the manual describes a name nowhere, the words are this project's,
  one line a name in `scripts/descriptions.php`; the generator fails on an
  entry there it does not use, which is then deleted.
- **More code is a liability.** Add a mechanism once and drive it from data:
  the AST walker is generic (`children`, `walk`, `pathAt`), every name lookup
  goes through `Service.resolve`, and the launchpad tree and its commands share
  one table. A new feature that needs its own copy of one of these is a sign
  the shared one is missing something.
- **Say nothing rather than guess.** An unresolved name gets no hover, no
  definition and no diagnostic. A confident wrong answer costs the user more
  than a missing one.
- **Confirm a package exists before adding it**, and pin it exactly.

## Commands

    npm run check             type check, build, unit tests (the gate)
    npm test                  unit tests only (vitest, src/core/*.test.ts)
    npm run test:integration  builds, then drives a real VS Code
    npm run l10n              rewrites l10n/bundle.l10n.json from src/

`test:integration` is what proves a feature works: a unit test cannot tell
that a provider is registered, selected for PHP files, or not shadowed. Its
first run downloads VS Code into `.vscode-test/`, which takes minutes. It runs
against a copy of `fixtures/workspace`, so tests may edit and create files.

## Layout

    src/core/       the engine: no `vscode` import, offsets in and out
      lexer.ts      source to tokens
      parser.ts     tokens to tree; tolerant, records syntax errors
      compile.ts    what PHP's compiler refuses in code that parses
      fold.ts       the values PHP works out while it compiles
      ast.ts        node types and the generic walkers
      phpdoc.ts     doc comment tags
      symbols.ts    declarations and name resolution of one file
      index.ts      all declarations by fully qualified name
      service.ts    types, resolution, completion, hover, references, calls, hints
      checks.ts     problems beyond syntax
      versions.ts   syntax a project's PHP version does not have yet
      actions.ts    quick fixes and generated code, as edits
      signature.ts  Change Signature refactoring: parameter list parsing and cross-file call-site rewrites
      format.ts     the whitespace-only formatter
      ranges.ts     folding ranges, selection ranges, include links
      words.ts      the per-file word filter reference searches consult
      embedded.ts   the HTML of a PHP file, with the PHP blanked out
      phpunit.ts    which classes are tests, the run filter, TeamCity and Clover output
      glob.ts       the exclude setting's patterns
      psr4.ts       namespace of a folder, new-file source
      dbgp.ts       Xdebug's wire format: packets, XML, commands, path mapping
      profile.ts    Xdebug's profiles (the Callgrind format), function by function
      blade.ts      Blade's directives, the sections a template declares, the views it names
      twig.ts       Twig's tags, filters, functions, block/macro outline, template and route refs
      phar.ts       PHP archives: the manifest, and a file's contents, stored or gzip
      keys.ts       names plain strings stand for: WordPress hooks, Symfony routes
      idejson.ts    what an ide.json declares: completions by place, Blade directives
      meta.ts       .phpstorm.meta.php override() return-type rules (map, type, elementType)
      magento.ts    Magento's classes no file declares: generated factories and proxies, di.xml's virtual types, extension attributes
      codegen.ts    an ide.json's code templates: where each file goes, the stub filled
      paste.ts      the class names copied code writes, the imports a paste needs
      move.ts       the edits a move to another PSR-4 namespace needs, in every file
      tools.ts      PHPStan's, Psalm's and phpcs's JSON reports; the fixers' output as edits
    src/workspace.ts   keeps the index in step with files and open editors
    src/index-worker.ts worker-thread entry point for parallel cold workspace indexing
    src/providers.ts   thin adapters from VS Code providers to the service
    src/launchpad.ts   the side bar tree and its commands
    src/tools.ts       a project's own tools, from two tables: the analyzers run on save, the formatters
    src/debugger.ts    the debug adapter: VS Code's protocol to Xdebug's
    src/testing.ts     the test explorer: runs, debugs and covers with PHPUnit
    src/profiler.ts    the Profile view of an Xdebug profile
    src/blade.ts       Blade's completion, outline and view links
    src/twig.ts        Twig's completion, outline and template/route links (yields when Wicker is active)
    src/phar.ts        the read-only phar: file system the index and the editor read archives through
    src/idejson.ts     the ide.json files of a workspace folder, read once and watched
    src/codegen.ts     New from Package Template: asks, then writes the files as one edit
    src/paste.ts       paste with imports, through VS Code's paste API where it has one
    src/move.ts        what PSR-4 ties together: a file or folder moved or renamed in the Explorer takes the
                       namespace or the class with it, a namespace renamed takes its folder; asks, edits
    assets/blade/      Blade's grammar and language configuration, written for this project
    assets/twig/       Twig's grammar and language configuration, written for this project
    src/test/          the integration suite (needs the VS Code host)
    stubs/             PHP declarations for built-ins, parsed like any file, with the
                       PHP manual's description of each as its doc comment;
                       generated, never edited (npm run generate:stubs)
    scripts/           the stub generator and the pinned PHP image it runs in;
                       descriptions.php holds our words for names the manual does not describe;
                       icon.js draws assets/openphp.png (256 px) from the activity bar mark;
                       l10n.js writes l10n/bundle.l10n.json
    fixtures/workspace the project the integration suite and F5 open
    fixtures/compile   snippets `php -l` refused and accepted, which compile.test.ts replays
    fixtures/versions  snippets and the PHP version that first accepts each, which versions.test.ts replays
    fixtures/profile   a profile Xdebug 3.5 wrote of fixtures/workspace/public/debug.php
    fixtures/phar      an archive PHP wrote (scripts/phar-fixture.php), one file plain and one gzip
    docs/              records of work on the engine: corpus-runs.md (detailed runs over Laravel, Symfony,
                       WordPress, Magento 2, Drupal core, MediaWiki, Nextcloud Server, Moodle and Shopware 6),
                       corpus-summary.md (overview table and status), and comparison.md (editor speed
                       and feature comparison)

## Conventions that carry weight

- **Keep all documentation up to date.** Whenever a change adds or alters
  features, settings, performance characteristics, corpus runs, or releases,
  update `README.md`, `CHANGELOG.md`, `AGENTS.md`, and the relevant files in
  `docs/` (`docs/corpus-runs.md`, `docs/corpus-summary.md`, `docs/comparison.md`)
  in the same PR.
- **The manifest's text is in `package.nls.json`.** A title, description or
  label in package.json is written as `%key%` and the text goes in
  package.nls.json, which a translation (`package.nls.<locale>.json`)
  mirrors. The integration suite fails on a placeholder left unresolved.
- **What the extension says at run time goes through `vscode.l10n.t`.** The
  first argument is a string literal with `{0}` for what varies, never a
  template string, so `npm run l10n` can copy it into `l10n/bundle.l10n.json`,
  which a translation (`bundle.l10n.<locale>.json`) mirrors. The launchpad's
  labels and tips are the one exception: they stay English in `GROUPS` and
  are translated where they are shown. `npm run check` fails when the bundle
  is out of date, or when a translation, shipped or a draft in
  `l10n-review/<locale>/`, lacks an entry or changes a placeholder, link or
  setting name. The extension is English only for now: there is no
  translation and no draft. The core has no `vscode` import, so its messages
  (problems, quick fix titles) are English, as PHP's own are.

- **The core works in character offsets.** `rangeOf` in `workspace.ts` is the
  one place offsets become editor positions.
- **Files are keyed by `uri.toString()`.** Never `uri.path`, which is not a
  usable file path on Windows.
- **Resolved types write a class as `\Fully\Qualified`**; scalars have no
  backslash. `classParts` relies on that to tell them apart.
- **`Workspace.doc(document)` reparses every edited open document before
  answering**, not only the one asked about, so no provider sees stale text in
  any file and nothing on the response path waits on a timer. A provider that
  reads the index without calling `doc` calls `Workspace.flush()` first. Only
  diagnostics are debounced.
- **A check reports only what it can stand behind.** Each rule in `checks.ts`
  was run over PHP's own test suite and its reports compared with what PHP
  does with the same file. A new check gets the same treatment before it
  ships: a false warning is worse than a missing one.
- **A stub file gets no diagnostics.** PHP reports `exit`, `die` and `clone`
  as functions, which no file may declare, so the stubs would be full of
  errors that mean nothing.
- **Parentheses are kept as a flag.** The tree has no node for them; `paren`
  on an expression says it was written in them. `(A::B)()` calls a constant's
  value and is not a method call, so anything that reads a callee checks it.
- **No walk may be quadratic in a file's length.** `pathAt` halves its way
  through a long list, `Index.member` and a variable's events are looked up by
  name, and what a class inherits is worked out once, parents first, without
  recursion (`Index.lineage`). Generated files have a hundred thousand
  statements; the corpus does not, so a new lookup is tried on such a file
  before it ships. `index.test.ts` keeps ten such files under a time limit.
- **Speed has budgets.** README.md lists them under Speed: 16 ms at the 99th
  percentile for what is answered while typing, one second for a generated
  file of a megabyte or two. A change to the engine is measured against them,
  not judged by eye.
- **The parser reports what PHP refuses, and PHP is asked.** A new error rule
  is tried on snippets either side of the line it draws, with `php -l` in the
  image giving the verdict on each, then on the corpus. The two lists in
  `parser.test.ts` ("one token away from valid") were checked that way; keep
  them true when adding to them. Where PHP's verdict depends on context the
  file does not hold, nothing is said: the order of arguments to `clone()`,
  the `<?` short tag.
- **The parser reports grammar; `compile.ts` reports the rest.** `Doc.errors`
  is the parser's alone. `compileErrors` runs over a tree that parsed with no
  errors, for diagnostics only, and holds the rules that need more than the
  next token: whether `$a[]` is read or written, which depends on whether the
  function called takes the argument by reference, what a class inherits from
  one above it in the file, what PHP folds to a constant. It follows PHP's
  order: a function's signature is known only below its declaration, and the
  right side of `false &&` is not compiled. A rule that needs another file
  says nothing. The lists in `compile.test.ts` were checked with `php -l`
  like the parser's.
- **PHP links a class as it compiles, or not at all.** `link` in `compile.ts`
  follows it: a class is linked to a parent above it in the file, and each
  member is held to the one it overrides. PHP first goes through what the
  parent hands down, methods and then properties, in the parent's order. If
  the first that does not plainly fit turns on a class PHP has not linked,
  it puts the whole class off until the code runs and reports nothing about
  it, and neither does `link`: `putOff` and the two places `unsettled` and
  `wrong` are that rule. A class put off is unknown to every class below it.
  How two of PHP's own classes stand to each other comes from the stubs,
  through the `natives` callback.
- **`A::{$b}` is a constant.** The tree keeps it as a `Static` with `braced`
  set, and anything that takes a `Static` whose member is a variable for a
  static property checks the flag.
- **Depth is counted, not discovered.** The parser and every walker recurse.
  Whatever nests (an expression, an `elseif`, a string inside a string's
  braces) goes through `deepen`, and a file past the limit is left without
  analysis and without a complaint, unless so many brackets are open at once
  that PHP's parser surely runs out of stack (`PARSER_STACK`, measured with
  `php -l`).
- **A template name stays unresolved.** `resolveType` leaves `T` as written
  when a `@template` declares it, and `bind` in `service.ts` replaces it at
  the use. A template nothing bound yields no type.
- **The formatter proves its output.** `format` returns nothing unless the
  formatted text lexes to the same tokens. Keep that check, and keep it the
  last step. Apart from `placeBraces`, which moves a brace, `else`, `catch`
  or `finally` across a line break when a brace style asks, and `wrap`, which
  breaks a list wider than `wrapAt` one item to a line, it never joins or
  splits lines, so every rule is a column for a line or a single space
  between two tokens. `addCommas` is the one step that adds a token, a list's
  trailing comma, and `gapEdits` allows only that difference when it turns
  the result back into edits, one per gap between tokens.
- **`fixtures/workspace/src/Syntax/Zoo.php` must parse with no errors.** When
  valid PHP is reported as an error, add the construct there first, watch the
  parser test fail, then fix the parser.
- **VS Code picks one completion provider group.** `php.suggest.basic` is off
  by default in the manifest so the editor's basic PHP provider does not list
  built-ins a second time. Check for a competing built-in before adding a
  feature that the editor already half-provides.
- **A parser gap is a false error in someone's editor.** Syntax diagnostics
  are only as trustworthy as the parser is complete.
- **The debug adapter runs inside the extension** (an inline adapter), one
  `Session` per debug session and one `Engine` per connection from Xdebug.
  Xdebug reads commands only while paused, so nothing may wait on an engine
  that is running; `Engine.running` and `Engine.queue` exist for that.
- **The debugger listens on 127.0.0.1 unless a launch configuration says
  otherwise.** Do not widen the default.

## Writing files

Use the Write and Edit tools for anything containing PHP. PHP source is full
of backslashes and dollar signs, and a shell heredoc or `node -e` string
mangles them.

## Known limits worth knowing before debugging

- There is no PHP on the development machine's PATH; PHP runs in Docker, from
  the image `npm run generate:stubs` builds and tags `openphp-php`. The
  integration suite checks the task Run Current File launches, not its output.
  To check PHP's own verdict, mount the folder and run it there, for example
  `docker run --rm -v ./fixtures/workspace:/app -w /app openphp-php php -l src/Syntax/Zoo.php`.
  Real PHP is the oracle for the parser: Zoo.php must lint clean there too.
- A rule in `versions.ts` is checked against the official `php:7.4-cli-alpine`
  to `php:8.4-cli-alpine` images and this one for 8.5: a snippet in
  `fixtures/versions` is labelled with the version after the last that
  refuses it. PHP 7.4 reads `#[` as a comment, so it accepts attribute lines.
- The image has Xdebug installed and switched off, so the stubs do not gain
  its declarations; a run that wants it adds `-dzend_extension=xdebug`. The
  debugger's integration test does that, and is skipped without the image.
- Real PHP rejects the stubs with "Cannot redeclare", which is expected of
  declarations of built-ins. `function clone` in core.php is PHP 8.5 reporting
  `clone` as a function.
- The image also has PHPUnit, as a PHAR checked against its release signature.
  The test explorer's integration suite runs the fixture's tests in it;
  `tests/GreeterTest.php` fails one test on purpose.
- The image has PHPStan and PHP CS Fixer as `phpstan` and `php-cs-fixer`,
  PHARs checked against the digests GitHub records. Without a configuration
  PHP CS Fixer asks questions and writes one; anything that runs it passes
  `--no-interaction`. Given `-` it reads stdin and only reports a diff.
- The image has Psalm as `psalm`, and PHP_CodeSniffer as `phpcs` and
  `phpcbf`, checked the same way. Psalm refuses a folder with a
  composer.json and no `vendor/autoload.php`, as the fixture is, so its test
  writes an empty one. phpcbf prints the fixed file on stdout with exit 0,
  changed or not, but prints its errors on stdout too, with exit 16, and
  reformats a file that does not parse: the exit code and a parse of the
  result guard what is applied.
- The test host's file watcher often misses the deletion of a file that a
  test opened in an editor, even after the editors are closed, so the class
  in it stays in the index and later tests see it. A test that deletes a
  class it made waits for it to be indexed from disk rather than opening it,
  and gives a class a name no other test uses.
- The image has Pest in `/opt/pest`, installed from `.github/test/php/pest/composer.lock`.
  Run from there against the fixture it names tests by their full paths
  (`pest_qn:///app/tests/...`), as a project's own Pest in a container may;
  a project's own Pest run where it is installed names them from the folder.
- PHPUnit rewrites backslashes in `--filter`, and a filter that holds one
  matches nothing. `testFilter` writes namespace separators as `.`.
- `fixtures/workspace/src/Service/Problems.php` is wrong on purpose: it holds
  one of each problem the checks report.
- A variable's type is the last assignment before the caret in source order.
  Branches are not tracked, except that an `instanceof`, `is_*()` or null test
  narrows the code it guards.
- `<?php` opens PHP only before white space, as it does to PHP. `<?php(` is
  text when short tags are off and code when they are on; the lexer leaves it
  as text either way. The image has no php.ini, so short tags are on there:
  lint with `-d short_open_tag=0` to see what most installations see.
- A `goto` label is not a node of the tree, so nothing resolves it.
- A closure or a `match` takes no `->`, `[` or `(` after it without
  parentheses around it, and nothing follows `$a++`. The parser returns such
  an expression as it is and the statement around it reports what follows.
- HTML completion and hover are forwarded to the editor's HTML support through
  a virtual document (`openphp-html:`). The integration host has that built-in
  extension; a unit test cannot see it.
- A debug or coverage test run passes Xdebug its settings in the environment.
  A container gets them only if the configured command hands them on (`-e`).
- A `class_alias()` or `define()` call declares a name only at the top level
  of a file, not inside a function.
- PHP's parser runs out of stack ("memory exhausted") a few brackets sooner
  when the brackets sit inside other code than when they are the whole
  statement. `PARSER_STACK` is the line for the bare statement, which holds
  anywhere, so near ten thousand open brackets the editor can say nothing
  where PHP refuses. Exact counting would need PHP's grammar in the
  extension, and was left out on purpose.

## Releasing

1. `npm run check` and `npm run test:integration`, both green.
2. Bump the version in package.json and turn the CHANGELOG's Unreleased
   section into a `## X.Y.Z` section: Publish takes the release notes from it
   and fails without one. Merge that to `main`.
3. Tag the merged commit `vX.Y.Z` and push the tag. Publish builds the VSIX in
   CI, scans it, signs its provenance, creates the GitHub release, and
   publishes that exact VSIX to the VS Code Marketplace via OIDC Trusted
   Publishing (`environment: marketplace`) and to Open VSX via OIDC Trusted
   Publishing (`environment: open-vsx`, while the `OPEN_VSX_PUBLISH`
   repository variable is `true`).
4. Never publish a local build. If a manual fallback upload is ever needed,
   download the VSIX from the GitHub release and publish it with
   `--packagePath`.

### Open VSX

VSCodium, Gitpod, Theia and other VS Code builds install from
[Open VSX](https://open-vsx.org). The `open-vsx` job in Publish uploads the
release's VSIX there with `ovsx`, installed from `package-lock.json`. It stores
no token: Open VSX exchanges the run's OIDC token for a short-lived publishing
token (trusted publishing). The job uploads only on a `v*` tag while the
`OPEN_VSX_PUBLISH` repository variable is `true`; otherwise, and on every dry
run, it installs `ovsx`, locates the VSIX, and stops cleanly.

- The `open-vsx` environment admits only `main` (for dry runs) and `v*` tags,
  so a copy of the workflow on any other branch cannot publish.
- Never add an `OVSX_PAT` secret: `ovsx` would use it in place of trusted
  publishing.
- To pause Open VSX uploads, set `OPEN_VSX_PUBLISH` to anything other than
  `true`. A missed release can be uploaded by hand from the GitHub release:

      gh release download vX.Y.Z --pattern '*.vsix'
      npx ovsx publish --packagePath openphp-X.Y.Z.vsix -p <token>

<!-- repo-standards:begin. Copied from WilliamSmithEdward/repo-standards, templates/agents/AGENTS-block.md. Change it there; the weekly rescan fails a copy that differs. -->
## Releases, CI and security

These rules are the same in every WilliamSmithEdward repository.

- **How a release happens here:** pushing a `vX.Y.Z` tag runs Publish, which builds the release files in CI and creates the GitHub release with them, their signed provenance and the security reports. Any other step, such as a marketplace upload, is described elsewhere in this file.
- **Starting a workflow by hand never releases anything.** Publish and every
  release report are dry runs when started with `gh workflow run` or the Run
  workflow button. They build, scan and assemble the release files exactly
  as a release would, and upload them as the `release-preview` artifact
  instead. Run one after changing anything on the release path:
  `gh workflow run <file> --ref main`, then
  `gh run download <run-id> -n release-preview`.
- **Do not create, publish, edit or delete a release or a `v*` tag** unless
  the owner asks for it. A `v*` tag cannot be moved or deleted once pushed.
- **Every change to `main` goes through a pull request** that passes CI
  passed, Security passed and Malware scan passed. No one can push to `main`
  directly or skip the checks, admins included. Push a branch, open a pull
  request, and let it merge itself: `gh pr merge --auto --squash <number>`.
- **Pins.** Actions by full commit SHA with the version as a comment. Images
  by digest, in `.github/security/<tool>/Dockerfile`. Python tools from the
  hash-locked `.github/requirements/<purpose>.txt`, compiled from the `.in`
  beside it with
  `uv pip compile <purpose>.in --universal --generate-hashes --python-version 3.12 -o <purpose>.txt`.
  Runners are named releases, never `-latest`.
- **Updates merge themselves.** Dependabot and the Update YARA rules workflow
  open pull requests that merge once the three checks pass, except a
  third-party major version, which waits for the owner. Leave them alone
  unless asked.
- **A scanner finding is fixed or accepted with a written reason** in the
  repository's accepted list. Never silence a scanner without one.
<!-- repo-standards:end -->
