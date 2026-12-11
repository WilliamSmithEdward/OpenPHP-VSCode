# Changelog

## Unreleased

- **Pass-4 DX/QoL wins, bug fixes, and performance optimizations (`src/core/symbols.ts`, `src/core/parser.ts`, `src/core/service.ts`, `src/core/twig.ts`, `src/twig.ts`, `src/settings.ts`, `src/core/actions.ts`, `src/core/signature.ts`, `src/core/move.ts`, `src/core/keys.ts`, `src/blade.ts`, `src/paste.ts`, `src/providers.ts`):**
  - Exact PHP 8.1+ Enum typing: pure enums implement `UnitEnum` without `$value`/`from`/`tryFrom`, backed enums type `$value` as `string` or `int` (not `int|string`), hover displays the backing type (`enum App\Status: string`), and `Status::cases()` returns `\App\Status[]`.
  - Support native PHP 8.4 `#[\Deprecated]` attributes across completion, Outline, Workspace Symbols, semantic tokens, hover deprecation messages, and `deprecated` diagnostic hints.
  - Add PHPDoc type completion with auto-import (`@param`, `@return`, `@var`, `@property`, `@method`, `@extends`, `@implements`, `@use`, `@mixin`, `@see`, `@phpstan-*`, `@psalm-*`), `@` auto-trigger, and `@param <type> $var` parameter completion.
  - Capture PHPDoc (`@var`, summary, `@deprecated`, `@param` fallback) and default values on promoted constructor properties.
  - Add Twig block/comment folding ranges and workspace template-path completion (`extends`, `include`, `embed`, `from`, `import`, `source`).
  - Fix Settings webview search splitting on `s` instead of whitespace (`/\s+/` -> `/\\s+/`), fix `highlightText()` corrupting HTML entities (`&amp;`), prevent `unused-private` quick fix from deleting a private constructor on an unused promoted parameter, fix Change Signature on first-class callables `fn(...)` and empty bodies with `)` in comments, fix `.env` link line offset after blank lines, enable Symfony `$this->generateUrl()` in files without `Route`, support `self::`/`static::`/`parent::` in typo quick fixes, fix tab-aligned PHPDoc rewrites and sibling imports in `move.ts`, and use `eachInitial` for external paste-with-imports.
- **Pass-5 bug and performance fixes (`src/core/service.ts`, `src/core/twig.ts`, `src/twig.ts`, `src/core/phpdoc.ts`, `src/core/phar.ts`, `src/settings.ts`):**
  - Fix single-space PHPDoc type completion (`@param Foo`, `@return Foo`, `@var Foo`) and prune the AST walk for `@param $var` completions.
  - Fix unclosed multi-line Twig quotes crashing `position.translate()` and prevent plain HTML/JS `include()`/`path()` calls from triggering Twig completions.
  - Normalize tabs in `phpdoc.ts:leadingType()` so tab-aligned `@param string\t$foo` tags parse cleanly, guard `pharContent()` against corrupted/zip-bomb deflate streams with `try/catch` and `maxOutputLength`, and pass `windowsHide: true` to `execFile` in `settings.ts:testExecutable`.
- **Pass-6 security, bug, and performance fixes (`src/core/codegen.ts`, `src/codegen.ts`, `src/testing.ts`, `src/core/profile.ts`, `src/workspace.ts`, `src/core/phpunit.ts`, `src/tools.ts`, `src/launchpad.ts`):**
  - Reject path-traversal (`..`, `\`, `:`) in `ide.json` stub paths and enforce workspace-root containment in `codegen.ts:stubAt()`.
  - Fix Windows Pest test matching for relative backslash paths, guard `parseClover()` against `num="0"` lines, and pass `windowsHide: true` to `spawn`/`execFile` in `testing.ts`, `tools.ts`, and `launchpad.ts`.
  - Eliminate `O(N*K)` linear edge scans in `profile.ts` Callgrind parsing with a `WeakMap` index, and track completed URIs in `workspace.ts:indexLocalWithWorkers()` so worker fallbacks do not skip modified files already in the index.
- **Pass-7 security, bug, and performance fixes (`src/launchpad.ts`, `src/profiler.ts`, `src/core/dbgp.ts`, `src/debugger.ts`, `src/workspace.ts`, `src/phar.ts`, `src/core/actions.ts`, `src/core/checks.ts`, `src/core/index.ts`, `src/core/twig.ts`, `src/core/format.ts`, `src/core/compile.ts`, `src/blade.ts`):**
  - Enforce `vscode.workspace.isTrusted` in `runFile`, `startServer`, and `composer`, and sanitize `composer.json` package hover text and URLs (`http:`/`https:` only) so crafted `installed.json` files cannot inject command links.
  - Cap `gunzipSync` output size in `profiler.ts`, bound DBGp `PacketReader` buffer size with chunked `O(N)` assembly, and add an LRU byte cap to `Archives` in `phar.ts` (using `vscode.workspace.fs.stat`).
  - Fix infinite paging loop in `debugger.ts` when `xdebugSettings.max_children` is `-1`, guard pathless breakpoint sources, prevent `Engine.queue` and `Workspace.ready` promise-chain poisoning on errors.
  - Fix `Flip ternary` / `invertCondition()` precedence and parenthesized-condition edits, prevent `inlineMethod()` from corrupting calls on other instances (`$other->helper()`), `?->`, or first-class callables, stop `missingEnumCases()` from falsely flagging enum/external constants, invalidate shallow-copied `memberCache` and `generatedClasses` on body-only `Index.set()` edits, and restrict `twigRefs()` function scans to Twig `{{ ... }}`/`{% ... %}` delimiters.
  - Eliminate quadratic hotspots in `format.ts:align()`, `compile.ts` (memoized constant/truth/fold queries and O(1) class constant lookup), and `blade.ts` hover lookups (local snippet window instead of full-file scan).
- **Pass-3 DX/QoL, bug fixes, and performance optimizations (`src/providers.ts`, `src/paste.ts`, `src/profiler.ts`, `src/launchpad.ts`, `src/move.ts`, `src/codegen.ts`, `src/settings.ts`, `src/testing.ts`, `src/idejson.ts`, `src/core/actions.ts`, `src/core/dbgp.ts`, `src/core/embedded.ts`, `src/core/service.ts`, `src/core/twig.ts`, `src/core/magento.ts`, `src/core/psr4.ts`, `src/core/fold.ts`, `src/core/versions.ts`):**
  - Show inline namespace descriptions on auto-import completion rows and `SymbolTag.Deprecated` strike-through in Outline and Workspace Symbols.
  - Extend Paste with Imports to external `text/plain` PHP snippets (importing only uniquely resolved classes).
  - Sync Xdebug Profiler inline editor heat decorations with the active Self/Inclusive sort order.
  - Add Quick Fixes for `unreachable` (`Remove unreachable code`, preferred), `unused-private`, and did-you-mean typos on `undefined-variable`, `undefined-method`, and `undefined-constant`.
  - Add command previews and `scripts-descriptions` to Composer `Run Script...` QuickPick plus a missing-binary guard, add a `Never` option and singular grammar to PSR-4 move prompts, flush open docs in `codegen.ts`, and add inline `Browse...` and `Test` buttons for PHP and Composer executables in OpenPHP Settings.
  - Fix infinite loop/OOM on unclosed XML comments and prototype/out-of-range entity handling in `dbgp.ts`, fix dead `pattern.lastIndex` with `matchAll` and prototype lookup + `O(N*L)` masking in `embedded.ts`, fix `controlFlowHighlights` on multi-modifier methods in `service.ts`, fix short block/macro `nameStart` offsets in `twig.ts`, guard `Object.hasOwn` in `magento.ts`, filter non-string PSR-4 entries in `psr4.ts`, stop caching rejected `findFiles` promises in `idejson.ts`, skip per-file `Uri.parse` in `testing.ts:sync()`, eliminate `O(N^2)` slicing in `fold.ts:unquote()`, precompute `sinceNum` in `versions.ts`, and fix Linux inotify flake in Magento integration test.
- **Developer experience and quality-of-life improvements (`src/testing.ts`, `src/providers.ts`, `src/tools.ts`, `src/launchpad.ts`, `src/core/actions.ts`):**
  - Show PHPUnit and Pest gutter Run/Debug icons immediately when opening a test file without needing to expand it in the Testing sidebar first.
  - Add one-click inline ignore Quick Fixes for `PHPStan` (`@phpstan-ignore`), `Psalm` (`@psalm-suppress`), and `PHP_CodeSniffer` (`phpcs:ignore`) diagnostics.
  - Mark unambiguous Quick Fixes as `isPreferred` so VS Code's Auto Fix (`Alt+Shift+.`) works for single-match class imports, unused imports, missing interface methods, missing enum cases, and `$this->`/`self::` method typos.
  - Add a live Language Status Bar item for project analyzers (`PHPStan`, `Psalm`, `PHP_CodeSniffer`) showing running progress, active tools, and failure links to the log.
  - Replace the PHP Version status bar link with an interactive `OpenPHP: Select PHP Version` QuickPick (also fixing standalone PHP files outside a workspace folder), and route `Open Settings` warning buttons to the OpenPHP Settings page.
  - Surface `Change signature...` in the `Ctrl+.` Refactor menu, add cancellable progress and `{ isRefactoring: true }` metadata, and include subclass `new` calls and `parent::__construct()` when updating constructors.
  - Add a file-wide `source.addMissingImports` Source Action to import unambiguous missing classes from anywhere in a file, and add `match-enum` to `openphp.diagnostics.severity` schema.
  - Make Signature Help named-argument-aware (with `:` as a trigger character), add live inlay-hint refresh (`onDidChangeInlayHints`), clickable type inlay hints (`InlayHintLabelPart.location`), double-click insertion tooltips, and `foreach` variable type inlay hints.
  - Show `@param` documentation (including inherited docs) when hovering parameters, add Laravel hover for `config()` and `__()` keys, add document links for class-based `<x-...>` components, `<livewire:...>` tags, `env()` keys, and `dirname(__DIR__)` includes, add Blade block/comment folding and PHP colon-syntax folding (`if (...): ... endif;`), and allow nested subfolder paths (`Admin/UserRepository`) with a live PSR-4 namespace preview in `New PHP File`.
- **Bug fixes and performance improvements (`src/workspace.ts`, `src/core/index.ts`, `src/core/service.ts`, `src/providers.ts`, `src/tools.ts`, `src/debugger.ts`, `src/blade.ts`, `src/core/eloquent.ts`, `src/core/checks.ts`, `src/core/signature.ts`, `src/core/symbols.ts`, `src/core/format.ts`, `src/profiler.ts`, `src/move.ts`, `src/index-worker.ts`):**
  - Guard `Object.prototype` keys (`toString`, `constructor`, `valueOf`) in `eloquent.ts`, `Index.columnsOf()`, `Service.metaReturnType()`, and `codegen.ts`; fix `return-type` diagnostics on unqualified/relative class return types; stop `missingArguments()` from flagging valid PHP 8 named-argument calls skipping optional parameters; emit default expressions in `changeSignatureEdits()` when a new optional parameter precedes an existing argument; preserve `@template` parameters and `@phpstan-type` expansion in `@property`/`@method` docblock members; fix `Index.member()` mixed-kind uppercase lookups and `Index.members()` `try/finally` cleanup; normalize Windows paths in `profiler.ts`; expire stale `followed` rename entries in `move.ts`.
  - Eliminate O(N^2) string slicing in `format.ts:addCommas()`, short-circuit `Service.seeReferences()` when no `@see` tag exists, and transfer `Uint32Array`/`Int32Array` buffers zero-copy from `index-worker.ts`.
  - Fix Windows `walkLocalFiles` skipping Magento XML files, fix `walkLocalFiles` directory-pruning sentinel, stop `onDidRenameFiles` from indexing arbitrary `.xml` files as PHP, serialize concurrent `saveWorkspaceCache()` writes, and re-check `open` after `stat()` in `restoreCachedFile()`.
  - Refresh `Index.metaTable` when `.phpstorm.meta.php` files are edited, include Magento DI preferences and plugins in `Service.implemented()`, and short-circuit `Service.metaReturnType()` when no `.phpstorm.meta.php` rules are indexed.
  - Avoid opening every referencing document in VS Code during `provideRenameEdits`, memoize `bladeView()` and `embedded()` per document version, clear diagnostic debounce timers on dispose, fix workspace-relative paths in `localFile()`, fix Windows drive-letter comparison in `blade.ts:nearest()`, and fix Xdebug socket close/proxy/dispose leaks in `src/debugger.ts`.
- **Fix CodeLens reference counts in diff views and reduce background work (`src/providers.ts`, `src/workspace.ts`, `src/tools.ts`):**
  - Exclude indexed working-tree declarations when resolving reference CodeLenses on virtual diff/snapshot documents (`git:`, chat-editing snapshots) so counts are no longer inflated by +1, and note VS Code's `diffEditor.codeLens` setting in `openphp.codeLens.references`.
  - Fast-path `private` class/enum member reference lookups to their declaring file(s) instead of scanning the entire workspace.
  - Cache compiled `openphp.diagnostics.exclude` and `openphp.index.exclude` globs (including pruning excluded directory subtrees during `walkLocalFiles`), guard worker indexing batches against concurrent file deletes/edits via `reads` generations, and prevent `lines`, `htmlText`, and `todo` timer/map leaks on closed or non-PHP documents.
  - Re-check open PHP files and existing problem files when an analyzer config (`phpstan.neon`, `psalm.xml`, `phpcs.xml`, etc.) is saved so level or rule changes take effect immediately.

## 1.1.3

- **Fix dropped `vendor/` symbols after `composer update` (`src/workspace.ts`):**
  re-scan directories that still exist on disk after a delete+recreate burst in
  `settled()` (using direct `readdir` traversal so gitignored `vendor/` folders
  are never skipped), and reconcile `vendor/` whenever `composer/installed.json`
  changes using strict `mtimeMs`/`size` inequality so packages extracted from ZIP
  archives with older timestamps are always re-indexed.

## 1.1.2

- **Fix stale PHPStan/Psalm/PHP_CodeSniffer problems after external or cross-file edits (`src/tools.ts`, `src/core/tools.ts`, `src/providers.ts`):**
  - Re-check files currently holding diagnostics alongside saved or disk-modified PHP files so cross-file fixes and direct disk edits by AI agents or `git` clear stale problems automatically.
  - Accept empty `files: []` JSON reports from PHPStan 1.x / PHPCS (when `totals` is present) and trailing `[]` after leading stdout noise in Psalm so clean runs always clear stale diagnostics.
  - Canonicalize Windows file paths via `realpathSync.native` to prevent case-mismatch orphans, clear diagnostics recursively on file or folder deletes/renames (including external disk folder deletes), prune expired save timestamps, reset tool warning state on config changes, and cancel pending diagnostic timers on tab close.

## 1.1.1

- **Dedicated OpenPHP Settings page (`src/settings.ts`, `src/core/settings.ts`):**
  full-tab, theme-native Settings UI launched from the OpenPHP sidebar header
  gear button, the Launchpad's **Open Settings** action, or the Command Palette.
  Driven directly from `package.json`, with User/Workspace scope switching,
  instant search (`/` and `Ctrl/Cmd+K`) with match highlighting, Modified-only
  filtering, clickable `#openphp.*#` setting jump links, category rail with
  modified indicators, dedicated controls for every type (switches, segmented
  controls, human-readable numeric hints, chip lists for arrays, and a
  21-code autocomplete rule editor with severity dots for `diagnostics.severity`),
  one-click key copy, per-setting/section/scope reset, live two-way sync with
  `settings.json`, and quick jump to JSON or VS Code's built-in Settings.
- **`openphp.inlayHints.closingBraces` default changed to `false`:** closing-brace
  inlay hints (` // function ...`, ` // foreach`, etc.) are now opt-in rather than
  enabled by default.
- **Fix stale `undefined-class` diagnostics during diff review & file moves (`src/providers.ts`, `src/workspace.ts`):**
  stop reporting diagnostics on non-editable virtual/diff snapshot documents (such
  as Git or AI inline diff review snapshots), refresh workspace diagnostics when
  declarations change in open editors, and clear stale index/diagnostic entries
  immediately on file or folder renames and deletes.
- **Fix hovers in side-by-side Source Control diff view (`src/core/service.ts`):**
  fall back to local symbols and members in `doc.info` for non-indexed documents
  (such as `git:` diff snapshots) so hovering renamed or removed classes,
  methods, properties, constants, and functions works on both sides of a diff.

## 1.1.0

- **Change Signature refactoring (`openphp.changeSignature`, `src/core/signature.ts`):**
  add, remove, reorder, rename, or retype parameters on a function or method
  and update every call site across the workspace (including named arguments
  and local parameter renames inside the body) as one atomic undoable edit.
- **Inline Method refactoring (`src/core/actions.ts`):** inline a `private`
  single-return helper method into every call site in the class with safe
  parenthesization and remove its declaration.
- **UI/UX polish:** postfix completions render with Snippet icons and sort
  cleanly below object members on `.` → `->`, and closing-brace inlay hints
  render as subtle padded inline labels without a `Type` badge tint.
- Twig template support, closing-brace inlay hints, and micro-refactorings:
  - **Twig support (`src/core/twig.ts`, `src/twig.ts`, `assets/twig/`):**
    syntax highlighting, tag/filter/function and Symfony route completions,
    `block`/`macro` document outline, and clickable template/route links. Stands
    down automatically when Wicker (`WilliamSmithE.wicker`) is installed and
    enabled so the two never duplicate completions, symbols, or links.
  - **Closing-brace inlay hints (`openphp.inlayHints.closingBraces`):** subtle
    inline label (` // function save`, ` // foreach`, ` // class Order`) after
    the closing `}` of blocks spanning 15 or more lines.
  - **Micro-refactorings:** **Invert 'if'**, **Convert to early return**,
    **Flip ternary**, and **Inline constant** (for `private const` with a
    literal value).
- Ergonomic editing, modern PHP 8 intelligence, and `.phpstorm.meta.php` support:
  - **`.` → `->` smart object completion & postfix completions:** typing `.`
    after an object expression offers its members (replacing `.` with `->` on
    accept), plus postfix templates (`if`, `ifn`, `null`, `notnull`, `foreach`,
    `return`, `throw`, `isset`, `empty`, `count`, `var`) that expand in place.
  - **Control-flow exit highlighting:** placing the cursor on `function`/`fn`,
    `return`, `throw`, `yield`, `switch`, `for`, `foreach`, `while`, `do`,
    `break`, or `continue` highlights all matching exits of that function or
    loop (respecting `break N;` / `continue N;`).
  - **Enum `match` exhaustiveness & quick fix:** warns when a `match` on a
    known `enum` without a `default` arm misses cases (`match-enum`), and offers
    an **Add missing enum cases** quick fix.
  - **Bulk constructor property promotion:** placing the cursor on
    `__construct` (or any eligible parameter) offers **Promote N constructor
    properties** to convert all eligible property assignments at once while
    preserving property declaration order.
  - **`.phpstorm.meta.php` return-type overrides (`src/core/meta.ts`):** reads
    `override(..., map(...))`, `type(N)`, and `elementType(N)` so container
    locators and factories resolve to exact types, and silences placeholder-call
    argument warnings inside `.phpstorm.meta.php` directives.
- Faster cold workspace indexing and lower index memory:
  - **Outline parse mode (`indexDoc`):** skips balanced `{ ... }` function,
    method, and property-hook bodies during background indexing unless a file
    mentions framework hooks, container bindings, routes, casts, or migrations.
  - **Parallel cold indexing (`src/index-worker.ts`):** fans out uncached local
    files (>= 250) across up to 4 Node `worker_threads` workers with automatic
    fallback, cutting cold index time on Shopware 6 (12,986 files) from 6.60 s
    to 1.31 s and on Moodle (56,356 files) from 26.46 s to 5.78 s (~4.6–5x
    faster).
  - **Single-pass word filter & line starts (`wordFilterAndLines`)** and
    single-handle `open()` + `fh.stat()` + `fh.readFile()` for local files.
  - **Lean closed-file `FileInfo` and `Index.resetCaches()`:** skips eager
    `byStart` maps on closed/cached/stub files (lazily populated when opened)
    and avoids allocating empty cache maps during bulk `Index.set()` inserts
    (saving ~26 MB heap on Moodle).
  - **Chunked binary workspace cache (`index-cache.bin`):** replaces single-blob
    `index-cache.json` with chunked `node:v8` serialization (`CACHE_CHUNK = 1024`)
    that preserves `Int32Array`, `Uint32Array`, and `Map` natively and yields
    between chunks via `setImmediate` (1.4x faster save and zero main-thread
    stalls on large workspaces).
  - **Faster AST walking and diagnostics (`CHILD_FIELDS` + fewer passes):**
    replaces megamorphic `for..in` in `eachChild`/`pathAt` with a data-driven
    `CHILD_FIELDS` table, skips comment re-lexing in `unusedImports()` when all
    imports are used in code, guards `unreachable()`'s `goto` scan, and folds
    `unusedVariables`/`undefinedVariables` into the main `check()` walk (~23–26%
    faster diagnostics on 138–517 KB files).
- More of PHP's own constants show the manual's description in hover and in
  completion: those of the core, such as `PHP_EOL` and `PHP_INT_MAX`, and
  those the manual lists in a table, such as the `PREG_` flags and PDO's
  fetch modes.
- The properties and enum cases of PHP's own classes show the manual's
  description too, such as `$node->nodeName` and `RoundingMode::HalfEven`.
- More of PHP's own methods are described: those of `PharData`, which the
  manual describes on `Phar`, an enum's `cases()`, `from()` and `tryFrom()`,
  and many of the newer `Dom\` classes, which take the summary of the older
  class the manual names as their equivalent. A magic method of one of
  PHP's classes, such as `__serialize()` or `__debugInfo()`, says what the
  manual says of that method. A `T_` token constant shows the syntax it
  stands for, and a constant the manual describes only among the values a
  parameter takes shows those words.
- Every function, class, method, property, constant and enum case of PHP
  now has a description. Where the manual has none, as for the `SODIUM_`
  lengths, the older `CURLE_` names, `SEEK_SET`, `LOCK_EX` and `ENT_QUOTES`,
  the words are OpenPHP's own, written by hand in `scripts/descriptions.php`.
- `$interval->` on a `DateInterval` offers `y`, `m`, `d`, `days` and its
  other properties, which PHP keeps from reflection and the manual declares.
- A variable in the completion list shows what its hover shows, such as
  `(local variable) User $user`, and the description of one of PHP's own
  names in the list links to its page in the manual. A WordPress hook, a
  Symfony route, a gate or a binding in the list is described as its hover
  describes it: what it is, and in how many places it is declared and used.
- A project opened before its dependencies are installed is no longer full
  of "Undefined class": a namespace counts as known by its vendor and
  package, so `Symfony\Component\Console` in the project says nothing about
  `Symfony\Component\Yaml`. A class under a namespace that composer.json's
  PSR-4 map keeps in the project is still reported wherever it is missing.
- Fixed 3-segment package roots (`Symfony\Component\*`, `Symfony\Bridge\*`,
  `Symfony\Bundle\*`, `Symfony\Contracts\*`, `Google\Cloud\*`) in
  `Index.declaresNamespace()`, found by running the corpus harness over Drupal
  core (eliminating 6,387 false `undefined-class` and 7 `undefined-function`
  reports caused by a single `Symfony\Component\ExpressionLanguage` test stub).
- Fewer false reports, found by running the checks over Laravel, Symfony and
  WordPress (docs/corpus-runs.md): a Blade template that ends in a directive,
  CSS at-rules such as `@media` in a template's `<style>`, an abstract method
  of a `@mixin` class, the argument count of `$this->method()` inside a
  closure that may be bound to another object, a superglobal assigned and
  read elsewhere, `name::class` of a function, and `Pdo\Mysql` on a PHP that
  lacks it.
- Checking a file of long functions that work one variable out of another is
  two to three times faster.
- In a Magento project, a class Magento generates when the code first asks
  for it is no longer reported as undefined: `ProductFactory`,
  `Session\Proxy`, `Product\Interceptor`, `ProductExtensionInterface` and
  the like, wherever the class they are generated from is declared.
- Magento's generated factories, proxies and interceptors have types: a
  factory's `create()` returns the class it is named after, so
  `$this->productFactory->create()->` completes, and a proxy or interceptor
  is the class it stands in for. Go to Definition goes to that class.
- A virtual type that a Magento `di.xml` declares is a class with
  everything its type has, and Go to Definition on it goes to its name in
  the `di.xml`.
- Magento `di.xml` `<preference>` bindings and `<plugin>` interceptors are
  now indexed: Go to Implementation on an interface or method finds preferred
  implementations and active `before*`/`after*`/`around*` plugin methods, and
  Go to Declaration on a plugin method jumps to the intercepted target method.
- Magento `events.xml` observers are now indexed alongside `->dispatch()`
  calls for Hover, References, and completion, and generated
  `*SearchResults` / `*SearchResultsInterface` types expose typed `getItems()`
  and `setItems()` methods.
- Magento's extension attributes have types: each `<attribute>` of an
  `extension_attributes.xml` is a getter and a setter on the generated
  `ProductExtensionInterface` and `ProductExtension`, and Go to Definition
  on one goes to the attribute in the XML.
- A factory Magento generates is offered in completion once the word typed
  has gone past the class's own name: `ProductF` lists `ProductFactory`.
- A plain call in a namespace that may reach PHP's function or one another
  file declares under the same name there, as a test does to stand in for
  PHP's, is no longer held to either's parameters.
- Go to Definition, Find All References and the type hierarchy no longer
  parse a file that is not open to say where in it a name is. In a project
  whose functions sit in large files, going to one took several milliseconds
  and now takes about one.
- Faster editor responses across the hot paths: pure PHP files skip the HTML
  lexer on hover and completion; closed-file locations resolve from indexed
  line starts without reading the file from disk; workspace symbol search
  caches lower-cased names and stops early once higher tiers fill the limit;
  Find All References skips stubs for workspace symbols, filters by whole
  words and reuses the indexed `FileInfo` instead of re-analyzing files;
  body-only edits keep cross-file inheritance and member caches warm; and
  startup loads a prebuilt stub index (`out/stubs.json`) with a concurrency
  pool instead of re-parsing the stubs on every launch.
- Additional hot-path optimizations: unqualified completion buckets
  declarations by initial letter and memoizes `describe(sym)` per symbol;
  word filters use three hash probes at twice the bit budget and closed-file
  ASTs are cached in a bounded LRU for repeated reference searches; typing
  re-checks only the edited file unless its declarations changed; and the
  workspace index is persisted in VS Code's workspace storage by file mtime
  and size for faster cold reopens.
- Dynamic WordPress hooks built with interpolated strings or `.`
  concatenation (such as `do_action("save_post_{$post->post_type}")` or
  `apply_filters('manage_' . $post_type . '_posts_columns')`) now resolve
  bidirectionally against concrete listeners (`add_action('save_post_product')`)
  in Go to Definition, Hover, Find All References, and completion.
- Raised the default `openphp.index.maxFileSize` to 10 MB so large Composer
  stub packages (such as `php-stubs/wordpress-stubs`) index out of the box,
  and added `openphp.index.include` to index extra folders or PHP files
  outside the workspace (such as a local WordPress core install).
- Moving a file or renaming a namespace now also updates moved class names
  inside PHPDoc type tags (`@param`, `@return`, `@var`, `@throws`, `@mixin`,
  `@property`, `@extends`, `@implements`, `@use`), including generic types.
- Promoted constructor parameter uses inside `__construct` are now linked to
  the promoted property for Go to Definition, Find All References, Document
  Highlight, and Rename.
- PHPDoc comments with multiple block tags on one line (such as
  `/** @param int $a @return string */`) are now parsed as separate tags.
- The throwaway variable `$_` is no longer reported as an unused variable.
- Qualified completion (`use Aws\Ar`, `GuzzleHttp\Ps`) now buckets
  declarations by top-level namespace (`Index.eachRoot`), and `@throws`
  completion iterates `Index.descendants('Throwable')` directly — cutting
  completion p99 on Moodle (56,354 PHP files) from 3.89 ms to 0.83 ms.
- A file moved to another namespace keeps the meaning of `Sub\helper()`,
  `Sub\LIMIT` and `namespace\helper()`, which are written in full as
  `Sub\Thing` already was; they used to be left to name the new namespace.
  `namespace\Thing` is written in full too, where the move used to be
  refused. The question asked before a folder's move counts only the files
  that take a new namespace.
- A file renamed in the Explorer offers to rename the class it was named
  after, and every name of that class in the project.
  `openphp.files.renameClass` decides whether it asks first.
- The quick fix for a namespace composer.json's PSR-4 map would not find
  now updates the files that name the class too; it used to change the
  `namespace` line alone and leave them naming a class that was gone. A file
  not named after its class has a fix that renames it.
- Rename on a `namespace` line renames the namespace and every namespace
  below it, in the files that declare them and wherever their classes are
  named, and offers to move the files to the folder composer.json maps to
  the new name. `openphp.files.moveWithNamespace` decides whether it asks
  first.
- Classes moved together keep reading each other as `Sub\Thing` and
  `namespace\Thing`, which used to be written in full.

## 1.0.1

- PHP's own functions, methods, classes and constants show the PHP manual's
  description of them in hover, in completion and in signature help: what
  each is for, what each parameter means and what is returned. The text is
  the PHP Documentation Group's, under the Creative Commons Attribution 3.0
  License; README.md credits it.
- Hover describes the constructs written like functions, from the manual
  too: `array(`, `list(`, `isset(`, `unset(`, `empty(`, `echo`, `print`,
  `eval(`, `clone`, and `include` and `require` with their `_once` forms.
- Hover on a magic constant or on `Name::class` says what it holds, with the
  value PHP compiles in where the file settles it: `__CLASS__`,
  `__METHOD__`, `__FUNCTION__`, `__NAMESPACE__`, `__TRAIT__`, `__LINE__`.
- Fixed: `self::assertSame()` and every other inherited method were reported
  as undefined, and had no hover or completion, in a project where a class
  above was declared twice, as when a tool in `vendor` ships its own empty
  `PHPUnit\Framework\TestCase`. A class declared more than once is now all
  of its declarations, and no member of a class below it is called missing.
- A doc comment's words are laid out for a hover. A line of `=====` or
  `-----` no longer turns the line above it into a heading, a banner such as
  `===== Title =====` and a Markdown heading are bold at the size of the
  words around them, a table drawn with `+---+` keeps its columns, and
  `<b>`, `<code>`, `<pre>`, lists, `{@see}` and `{@link}` are shown as what
  they mean. Markdown tables, lists and code are shown as before.
- Hover and a completion's documentation list what a doc comment says of
  each parameter, under `Parameters:`.
- Completion names the parameters a call has yet to be given, as `name:`,
  where an argument starts, in projects for PHP 8.0 and later.
- Completion offers the keys of an array shape inside the brackets after an
  array of that type.
- A quick fix on an undefined class creates it: a class, an interface after
  `implements` or a trait where one is used, in the file composer.json's
  PSR-4 map gives the name.
- **Add missing match arms**, a refactoring on a `match` over an enum, adds
  an arm for each case the match leaves out.
- **Go to Test or Tested Class** opens `UserTest.php` from `User.php` and
  back, and offers to create a test that is not there, for PHPUnit or Pest.
- The launchpad's groups start collapsed. A group stays as it was left, open
  or closed.
- **Remove and Sort Imports** in the editor's context menu sorts the `use`
  lines and drops the unused ones, as Organize Imports does.

## 1.0.0

The first release. README.md describes each feature and how it was checked.

### Language

- A PHP 8.x lexer and parser written for this project, which keep working on
  unfinished code, and an index of the workspace's declarations kept current
  as files and editors change.
- Completion, hover, signature help, Go to Definition, Declaration, Type
  Definition and Implementation, Find All References, highlights, rename,
  the outline, workspace symbols, call and type hierarchies, code lenses,
  inlay hints, semantic colors, folding and Smart Select.
- Types from declarations, doc comments, generics, array shapes and type
  aliases, narrowed by `instanceof`, `is_*()` and `null` tests.
- Stubs for PHP's built-in functions, classes and constants, generated from
  PHP 8.5's reflection.

### Problems and changes to code

- Syntax errors as you type, what PHP's compiler refuses in code that parses,
  and syntax newer than the project's PHP version.
- Problems beyond syntax, each reported only where OpenPHP can stand behind
  it, with quick fixes and line comments that silence them.
- The project's own PHPStan, Psalm and PHP_CodeSniffer, run on save and by
  **Analyse Workspace**.
- Refactorings, among them extract method, function and interface, inline
  variable, and convert to `match`.
- Organize imports, imports added to pasted code, and namespaces updated when
  files move between PSR-4 folders.
- A formatter that moves only whitespace and proves the tokens unchanged, with
  optional brace styles, alignment, trailing commas and wrapping. The
  project's PHP CS Fixer or phpcbf can format instead.

### Running, testing and debugging

- The OpenPHP launchpad: run, debug and profile files, PHP's built-in web
  server, Composer, tests and new PSR-4 classes.
- PHPUnit and Pest tests in the Testing view, with debug, coverage, profile
  and watch runs.
- A step debugger for Xdebug 3, with path mappings for PHP in a container and
  DBGp proxy registration.
- A Profile view for Xdebug's profiles, with costs shown in the editor.
- Composer: script lenses, and installed versions in hovers and hints.

### Frameworks

- Blade templates, with Livewire components.
- Laravel's Eloquent columns, container bindings, facades, gates and
  policies, and `ide.json` files.
- WordPress hooks, Symfony routes and CodeIgniter 3's loaded models.
