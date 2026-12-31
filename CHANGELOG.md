# Changelog

## 1.4.1

- **Fix MCP server connection errors and list visibility (`src/mcp.ts`, `src/launchpad.ts`, `package.json`, `package.nls.json`, `README.md`):**
  - Bind the loopback MCP server (`127.0.0.1:0`) and return the live `http://127.0.0.1:<port>/mcp` URI and `Authorization: Bearer <token>` header directly from `provideMcpServerDefinitions()` (in addition to `resolveMcpServerDefinition()`), fixing `POST http://127.0.0.1/mcp` port-80 errors in Agent Host / Copilot Chat forwarding and cached MCP definitions.
  - Add `onStartupFinished` and `workspaceContains:**/*.php` to `activationEvents` so OpenPHP appears immediately in VS Code's `Customizations -> MCP Servers` list, while deferring `php --version` probing and PHP version status resolution in `src/launchpad.ts` until PHP files are open/indexed or the Launchpad view is opened.
  - Add `openphp.mcp.enabled` to `capabilities.untrustedWorkspaces.restrictedConfigurations`.
- **MCP protocol, HTTP transport, symlink, and concurrent-edit hardening (`src/core/mcp.ts`, `src/mcp.ts`, `src/lmTools.ts`):**
  - Return HTTP `202` for client JSON-RPC responses (`result`/`error` without `method`), allow-list `prompts/get` argument keys strictly from `promptDef.arguments`, and accept `vscode-file://` renderer origins alongside `vscode-webview://`.
  - Enforce HTTP `415` on non-JSON `POST`, upfront `Content-Length` `413` with `Connection: close`, a `429` concurrency limit (16), and immediate `req` `aborted`/`close` cleanup.
  - Enforce `realpathSync` symlink containment in `isWithinDir()`, block writes inside `.git/` and `node_modules/` case-insensitively, and verify open editor document versions before `vscode.workspace.applyEdit` across edit and refactor tools.

## 1.4.0

- **In-process VS Code MCP server (`src/core/mcp.ts`, `src/mcp.ts`, `src/extension.ts`, `src/profiler.ts`, `src/settings.ts`, `package.json`, `package.nls.json`, `README.md`):**
  - Contribute `mcpServerDefinitionProviders` (`openphp.mcp`, runtime-guarded for VS Code `^1.95.0` and native on `1.101+`), controlled by `openphp.mcp.enabled` (with a dedicated `MCP Server` section and icon in OpenPHP Settings).
  - Speak MCP Streamable HTTP (JSON-RPC 2.0 and SSE, revisions `2024-11-05` through `2026-07-28`, defaulting to `2025-11-25`) over `127.0.0.1` on an ephemeral port, starting lazily on first client connection with a per-session 32-byte random Bearer token, `Host`/`Origin` loopback checks, per-request `MCP-Protocol-Version` validation (`400` on unsupported revisions), HTTP timeouts, and zero third-party runtime dependencies.
  - Expose live MCP Resources (`openphp://project/context`, `openphp://diagnostics/workspace`, `openphp://profile/latest`, and `openphp://symbol/{fqn}`), debounced `resources/subscribe` updates for diagnostics, workspace index, and Xdebug profile changes, 4 PHP workflow Prompts (`php_diagnose_and_fix`, `php_refactor_plan`, `php_code_review`, `php_write_tests`), live PHP symbol and workspace file argument completions (`completion/complete`), `logging/setLevel`, and embedded SVG server icon metadata.
- **Expanded 20-tool shared PHP agent catalog (`src/lmTools.ts`, `src/tools.ts`, `src/providers.ts`):**
  - Add 8 new semantic PHP tools alongside the existing 12 (shared across both MCP and native Language Model tools): `openphp_read_symbol`, `openphp_dependencies`, `openphp_analyse`, `openphp_rename` (with `dryRun` preview and PSR-4 class file-rename reporting), `openphp_change_signature` (with `dryRun`), `openphp_create_class` (PSR-4 class, interface, trait, enum, and PHPUnit/Pest test scaffolding), `openphp_format`, and `openphp_code_actions` (list and apply edit-backed Quick Fixes and refactorings).
  - Add optional `save: true` disk flushing on edit tools, unsaved PHP editor warnings on CLI test and analyzer tools, typed `outputSchema` and `structuredContent` across read, analysis, and edit tools, and in-flight external analyzer tracking in `src/tools.ts` so on-demand `openphp_analyse` awaits active and queued passes instead of returning stale diagnostics.
- **Development dependency security update (`package.json`, `package-lock.json`):**
  - Update the dev-dependency override for `glob` to `15.0.20` (`GHSA-c2rc-mfgr-7g6v`, `GHSA-hp5p-9wvv-f553`, `GHSA-ph72-6qx5-m2gq`).

## 1.3.1

- **Exclude built-in PHP stubs from displayed index counts and evict removed-folder PHAR entries (`src/core/index.ts`, `src/workspace.ts`, `src/launchpad.ts`, `src/lmTools.ts`, `src/extension.ts`):**
  - Separate workspace file and symbol totals from built-in PHP stub totals (`Index.countSymbols()`, `Index.revision`, and cached `Workspace.stats()`).
  - Show `no folder open` in the Launchpad `Index` row when no folder is open and no workspace/open PHP files are indexed, moving built-in PHP stub symbol counts into tooltips, status detail, logs, and `openphp_project_context`.
  - Evict matching `phar:` URIs inside `Workspace.forgetTree()` so removing or deleting a workspace folder clears indexed PHAR symbols under it, and refresh the Launchpad and Index status bar on workspace folder changes.

## 1.3.0

- **Native Language Model tools for AI coding agents (`src/lmTools.ts`, `src/core/lm.ts`, `package.json`, `package.nls.json`):**
  - Register 12 VS Code Language Model tools (`openphp_project_context`, `openphp_find_symbol`, `openphp_symbol_outline`, `openphp_type_hierarchy`, `openphp_find_references`, `openphp_call_hierarchy`, `openphp_inspect_type`, `openphp_diagnostics`, `openphp_framework_map`, `openphp_profile_summary`, `openphp_run_tests`, and `openphp_refactor`) backed by OpenPHP's AST, symbol index, type solver, test runner, and profiler.
  - Enforce workspace path confinement across single-root and multi-root workspaces, workspace trust gating for test execution and code edits, and deterministic AST refactors (`organize_imports`, `import_missing_classes`, `rename_symbol`, `move_namespace`, `implement_interface`, and `add_return_type`).
- **Actionable diagnostic related information and immediate save validation (`src/core/checks.ts`, `src/providers.ts`):**
  - Attach `DiagnosticRelatedInformation` linking diagnostics directly to relevant declarations, interface requirements, and overridden signatures, and trigger immediate re-validation on file save.
- **Core engine and VS Code host fixes, performance, and cleanup (`src/core/`, `src/`):**
  - Fix PHPDoc class-constant type resolution (`Status::ACTIVE`), `@method` parsing for DNF/callable return types and nested parameter parentheses, bare `exit;`/`die;` handling in `leaves()`, control-flow highlights on PHP 8 `#[Attribute]` functions, `__construct` `new Class(...)` call-site rewrites and positional-after-named argument guards in `signature.ts`, and edge cases in "Convert to closure", `inlineMethod`, "Convert to early return", and "Add missing enum cases".
  - Fix inter-token multi-docblock scanning and constant/array-shape skips in `move.ts`, Blade single-quoted component attributes and directive stack matching, multi-line attribute/constant brace placement in `format.ts`, open-document race protection and single-core worker bounds in `workspace.ts`, `openphp.pest` configuration sync in `testing.ts`, async profile gunzip and Windows path handling in `profiler.ts` and `launchpad.ts`, and `setVariable` paging in `debugger.ts`.
  - Restore debounced declaration re-checking on the typing path, eliminate redundant lex/scan/split passes across `embedded.ts`, `format.ts`, `blade.ts`, `service.ts`, `actions.ts`, `index.ts`, `lmTools.ts`, and `providers.ts`, remove dead helpers and unused exports, and consolidate shared line-offset, URI, type, and call-name utilities.

## 1.2.3

- **OIDC Trusted Publishing for VS Code Marketplace and Open VSX (`.github/workflows/publish.yml`):**
  - Publish the CI-built, scanned, and attested release VSIX directly to the VS Code Marketplace (`environment: marketplace`) and Open VSX (`environment: open-vsx`) via OIDC Trusted Publishing with no stored long-lived publishing tokens.
  - Pin `ovsx@1.5.0` in `devDependencies` and update CI GitHub Actions pins.

## 1.2.2

- **Memory leak, resource cleanup, and Extension Host crash guards (`src/debugger.ts`, `src/tools.ts`, `src/workspace.ts`, `src/testing.ts`, `src/profiler.ts`, `src/providers.ts`, `src/move.ts`, `src/settings.ts`, `src/phar.ts`, `src/launchpad.ts`, `src/core/parser.ts`, `src/core/fold.ts`, `src/core/symbols.ts`, `src/core/service.ts`, `src/core/embedded.ts`, `src/core/format.ts`, `src/core/dbgp.ts`, `src/core/checks.ts`):**
  - Attach a persistent `net.Server` `'error'` listener after debugger startup, dispose `Session`'s `EventEmitter`, resolve `configured`, and track/destroy accepted TCP sockets on teardown.
  - Cap external analyzer/formatter stdout/stderr buffering at 32 MiB, add execution timeouts, kill active tool processes on dispose, skip post-dispose queued runs, and forward formatting `CancellationToken`s to `tools.format()`.
  - Track and terminate `worker_threads` workers on `Workspace.dispose()` and worker errors, guard `Workspace.open` against caching already-closed documents, prune `Workspace.reads` on scan, evict removed workspace folders on `onDidChangeWorkspaceFolders`, and clear exclude-regex caches on config changes.
  - Track and kill active PHPUnit/Pest child processes and watch-mode listeners on dispose, close `readline` interfaces on finish, dispose `CancellationTokenSource` in `run()`, prune `profiler.ts` `shown` entries on close, dispose `phar.ts` `EventEmitter` and cache on dispose, retain `launchpad.ts` `installed.json` watcher listener disposables, stop in-flight `checkWorkspace()` on dispose, and guard async listeners in `move.ts`, `workspace.ts`, `settings.ts`, and `testing.ts` against unhandled promise rejections.
  - Guard `Parser.primary()` chained `$` recursion with `deepen()`, cap folded string concatenation (`fold.ts`) and `@phpstan-type`/template expansion (`symbols.ts`, `service.ts`) against exponential OOM, eliminate exponential ReDoS in `embedded.ts:indentBlade()`, replace `Math.max(...candidates)` argument spread in `format.ts:align()` with a loop, cap `parseXml()` recursion depth in `dbgp.ts`, and catch malformed `%` URIs in `checks.ts:autoloadProblems()`.
  - Thread `depth` through `passedType()`, `callee()`, `resolve()`, and `callableMethod()` in `service.ts` to prevent infinite recursion on cyclic arrow-function parameters, replace large array spreads (`union(...)`, `push(...)`) across `service.ts`, `checks.ts`, `embedded.ts`, and `phpdoc.ts` with loops, fix quadratic ReDoS in `service.ts:brief()` and exponential `**/` backtracking in `glob.ts:globToRegExp()`.
  - Bound `debugger.ts:ask()` socket buffers (1 MiB) with a `settled` guard, guard `listen()` and `toProxy()` against startup-vs-dispose leaks, safely decode Xdebug `fileuri` and catch fire-and-forget debugger promises, prevent post-dispose diagnostic rescheduling in `providers.ts`, wrap `testing.ts` `startDebugging` listener disposal in `try/finally`, and track/clear `ExpiringSet` timers in `move.ts`.
  - Eliminate remaining large-array argument spreads (`compile.ts:loop()`, `parser.ts:stringParts()`, `tools.ts:fixerEdits()`, `phpdoc.ts:prose()`, `index.ts:keys()`/`lineage()`, and `workspace.ts:walkLocalFiles()`), fix cubic/quadratic ReDoS in `phpdoc.ts` (`bannerTitle`/`headingTitle`/`TABLE_RULE`/`@method`), `blade.ts` (`signatureParameters`, `@includeWhen`), `symbols.ts`, and `service.ts`, release temporary `.format.html` entries in `providers.ts:htmlFormatEdits()`, and guard `settings.ts` webview message handling against unhandled rejections.
  - Eliminate remaining runtime spreads and retention edge cases (`providers.ts:referencesTo()` and folder cache eviction on `onDidChangeWorkspaceFolders`/`clearTree`/`dispose`, `launchpad.ts` composer cache eviction on folder removal, `debugger.ts` `variables` paging loop, and `testing.ts:addProfile()` `try/catch` guards), and fix remaining O(N^2) regexes in `format.ts` trailing whitespace, `phpdoc.ts:inline()`, and unclosed-delimiter scans across `twig.ts`, `blade.ts`, `magento.ts`, and `service.ts`.

## 1.2.1

- **Clear diagnostics immediately when files or folders are deleted (`src/providers.ts`, `src/tools.ts`):**
  - Watch external file/folder deletions (terminal, `git`, AI agents) in `registerDiagnostics`, cancel pending debounce timers on delete/rename, use case-insensitive Windows prefix matching, and refuse to publish OpenPHP diagnostics for `file:` documents that no longer exist on disk (even while their editor tab remains open).
  - Guard `tools.ts:analyse()` against resurrecting PHPStan, Psalm, or PHP_CodeSniffer diagnostics for files deleted while an analyzer run was in flight, and prune missing files when their tabs close.
- **UI/UX polish, PHP 8.x correctness, and editor performance (`src/core/service.ts`, `src/core/actions.ts`, `src/core/signature.ts`, `src/core/settings.ts`, `src/settings.ts`, `src/profiler.ts`, `src/providers.ts`, `src/tools.ts`, `src/launchpad.ts`, `src/testing.ts`, `src/workspace.ts`, `src/blade.ts`, `package.nls.json`):**
  - Support PHP 8.1/8.2 intersection (`A&B`) and DNF (`(A&B)|null`) types in member completion, hover, and type inference, and type PHP 8.1 first-class callables (`fn(...)`, `$obj->m(...)`) as `\Closure`.
  - Fix Change Signature parameter renaming inside closure `use ($param)` bodies, ignore shadowed arrow-function parameters, and compose nested call-site edits (`foo(foo(1, 2), 3)`) without overlapping ranges.
  - Eliminate duplicate full-file AST walks/lexes and O(N_classes) index scans on every cursor move in `provideCodeActions` / `actions.ts`, deduplicate `exists()` and route scans in `laravelLinks()`, avoid churning `closedDocs` during background `checkWorkspace()` sweeps, and normalize Windows URI casing in `Workspace.forgetTree()` / `within()` / `reconcileFolder()` and `blade.ts:wireValues()`.
  - Surface silent non-zero test runner startup failures in the Test Explorer when PHPUnit/Pest exits before emitting TeamCity events.
  - Polish OpenPHP Settings webview: fix silent config dirty-write on input blur, display manifest `enumItemLabels`, enforce string `pattern` regex validation with inline errors, add High Contrast theme borders, highlight search terms in descriptions, guard `Reset section` with a confirmation modal, and route all remaining labels through `vscode.l10n.t`.
  - Polish Xdebug Profile view (code-formatted tooltips so underscores do not mangle Markdown, orange heat icons in the tree, total cost + sort mode + truncation notice in the view header), localize Quick Fix titles, show live analyzer problem counts in the Language Status Bar with an `Open Settings` button on missing-analyzer warnings, show the resolved `composer.json` PHP version in `Auto` for `openphp.selectPhpVersion`, and point walkthrough links to OpenPHP Settings.
- **Debugger Exception Widget, Blade/Twig/Refactor UX, and incremental indexing fixes (`src/core/service.ts`, `src/core/index.ts`, `src/core/ranges.ts`, `src/workspace.ts`, `src/debugger.ts`, `src/blade.ts`, `src/twig.ts`, `src/providers.ts`, `src/move.ts`, `src/launchpad.ts`):**
  - Prevent `dotCompletions` from hijacking spaced PHP string concatenation (`$a . tr`) or triggering inside `//`, `#`, and `/*` comments.
  - Ignore `start`/`end` offsets on framework `keys`, `columns`, `loads`, `extensions`, `preferences`, and `plugins` in `sameFileDeclarations()` (syncing their offsets in place) so body-only edits in Laravel/Symfony/WordPress/CodeIgniter files keep incremental indexing fast without wiping cross-file caches.
  - Guard `Workspace.eachMentioning()` against parsing open Magento XML files as PHP, and route non-local workspace URIs in `settled()` to `indexFile()` instead of local `worker_threads`.
  - Short-circuit `todos()` before lexing when no TODO keyword appears in the file and skip comment-free inter-token gaps in `todos()` and `folds()`.
  - Implement DAP `exceptionInfo` (`supportsExceptionInfoRequest: true`) for VS Code's native Exception Widget and add an `Open Settings` prompt when the configured PHP executable is missing (`ENOENT`).
  - Add Blade `@directive` hovers, Twig route completion replacement ranges, Twig block tag snippets, and Twig document link tooltips.
  - Add multi-file Refactor Preview and a no-op guard to `Change Signature`, automatically open files created by `Create class/interface/trait` and `Extract interface`, add `Always`/`Never` options and status-bar summaries to PSR-4 moves, and select the generated placeholder line when `Go to Test` creates a new test file.
- **Symlinked workspaces, `composer.json` caching, PER class braces, and editor/test/server UX (`src/workspace.ts`, `src/tools.ts`, `src/core/format.ts`, `src/launchpad.ts`, `src/core/actions.ts`, `src/providers.ts`, `src/paste.ts`, `src/testing.ts`):**
  - Follow symlinks safely (with cycle protection) in `Workspace.walkLocalFiles()` so symlinked Composer path-repository packages are never evicted on `reconcileFolder()`, and preserve `folder.uri` prefixes in `tools.ts:localFile()` so external analyzer diagnostics match open tabs and clear reliably in symlinked workspaces.
  - Stop `Workspace.settled()` from scanning all indexed keys or firing `changed` on unrelated non-PHP file writes/deletes, and cache `composerOf()` lookups in `launchpad.ts` (invalidated on `**/composer.json` changes).
  - Fix `format.ts:placeBraces()` so multi-line `class`/`interface`/`trait`/`enum` headers keep `{` on its own line under `braces: 'per'` (PSR-12 / PER Coding Style).
  - Trigger inline rename (`F2`) immediately after `Extract to method/function`, `Introduce variable`, and `Extract constant` refactorings.
  - Extend external `Paste with Imports` to support bare expressions and class member fragments, and show the imported class name or count in the paste widget title.
  - Populate clickable `TestMessageStackFrame` entries and fallback failure locations in the Test Explorer, coalesce watch-mode reruns during active test runs, and add a `$(globe) <address>` status bar indicator with `Open in Browser` / `Restart Server` / `Stop Server` controls for PHP's built-in web server.
- **Cache race, analyzer batch bounds, spaced PHPDoc unions, Rename guards, and Settings/Codegen UX (`src/launchpad.ts`, `src/providers.ts`, `src/tools.ts`, `src/core/phpdoc.ts`, `src/testing.ts`, `src/profiler.ts`, `src/settings.ts`, `src/core/codegen.ts`, `src/codegen.ts`):**
  - Clear `launchpad.ts`'s `composer.json` cache at the top of `providers.ts:reread()` so `composer.json` edits never re-cache stale PSR-4 or PHP version values, fix `selectPhpVersion` so `Auto` reads `composer.json` directly instead of echoing a pinned `openphp.php.version`, and resolve nested `composer.json` manifests in `composer()`.
  - Filter `tools.ts:onDiskChange()` against `openphp.diagnostics.exclude` (such as `vendor/**`) and fall back to `existingProblemUris()` on bulk writes so `composer update` or branch switches never overflow Windows CLI limits or lint `vendor/`.
  - Parse spaced PHPDoc union and intersection types (`@param int | string $id`, `@return User | null`, `@var Foo & Bar $x`) in `phpdoc.ts:leadingType()`, exclude `serve` launch configurations when debugging tests in `testing.ts`, and group `profiler.ts` functions by normalized file path once on load for O(1) editor tab switches (with Windows case-insensitive matching).
  - Guard `prepareRename` against renaming `$this`, `self`, `static`, `parent`, PHP superglobals, magic methods, and built-in symbols, and validate call-site default expressions in `Change Signature`.
  - Preserve keyboard focus across Settings webview re-renders, remember selected diagnostic severity overrides, add duplicate-item feedback and ARIA labels, and improve `New from Package Template` with `inputFilter`-aware prompts/validation, step progress, empty class-picker warnings, and multi-file status bar summaries.
- **Debugger hover evaluation, inlay/outline/profiler polish, and type/index/watcher fixes (`src/core/service.ts`, `src/core/index.ts`, `src/core/move.ts`, `src/core/profile.ts`, `src/profiler.ts`, `src/providers.ts`, `src/workspace.ts`, `src/blade.ts`):**
  - Strip `null` from the left operand of null-coalescing (`??`) expressions and normalize `?T` inside `union()` so `$a ?? "fallback"` infers `string` instead of `?string|string`, mark synthetic Eloquent/CodeIgniter member copies so body-only edits invalidate `memberCache`, and update `move.ts` PHPDoc rewrites for spaced union/intersection and callable return types.
  - Skip `.git/`, `node_modules/`, and `openphp.index.exclude` paths in `Workspace`'s `anyWatcher` create/delete handlers, and gate `laravelLinks()` filesystem probes (`nearest(document, 'config')` and `config/app.php`) on whether the document actually contains `config()` or `__()`/`trans()` calls.
  - Register `EvaluatableExpressionProvider` for PHP so hovering over `$user->profile->name`, `Config::$host`, `Foo::CONST`, or `$arr['key']` while debugging evaluates the full side-effect-free expression instead of a single word.
  - Render parameter inlay hint tooltips as `MarkdownString` with parameter signature and `@param` docs (fixing literal backticks on `Double-click to insert`), make closing-brace inlay hints Ctrl+Click-navigable to their block header, show compact signatures/values/inheritance in Outline and Breadcrumbs `DocumentSymbol.detail`, and show Xdebug profile memory metrics (`Memory (with callees)` / `Memory (itself)`) and per-caller/callee `% share` with hot-call icons in the Profile view.
- **PHP 8+ attribute intelligence, PHAR/meta/testing/action fixes, and editor/Twig UX (`src/phar.ts`, `src/core/service.ts`, `src/core/ast.ts`, `src/core/parser.ts`, `src/core/actions.ts`, `src/core/checks.ts`, `src/core/index.ts`, `src/core/ranges.ts`, `src/core/symbols.ts`, `src/core/twig.ts`, `src/testing.ts`, `src/workspace.ts`, `src/providers.ts`, `src/tools.ts`, `src/extension.ts`, `src/twig.ts`):**
  - Deduplicate concurrent `Archives.open()` reads and subtract replaced entry sizes from `cachedBytes` so the 64 MB PHAR LRU cache cannot be permanently inflated by concurrent opens.
  - Evaluate `.phpstorm.meta.php` `override()` rules on untyped methods in `memberType()`, use top-level-aware `nonNull()` in `notNullAsOf()` so generic/callable unions are not corrupted, fix PHP 8.3 dynamic class constant `A::{$var}` (`!parent.braced`) in `inlineMethod` and `undefinedVariablesIn`, and scope Test Explorer data-provider `settled` keys by test ID.
  - Guard `unusedPrivates()` and `unreachable()` in `actions()` against full-file scans on every cursor move, consolidate redundant `'**'` wildcard watchers through `Workspace.onDidDeletePath`, fix Windows case-insensitive Twig template completion prefixes, and memoize/parallelize Twig `provideDocumentLinks()`.
  - Add PHP 8+ attribute argument intelligence (`#[Route(...)]`, `#[ORM\Column(...)]`, etc.) across Signature Help, named-argument completion, and parameter inlay hints.
  - Register `LinkedEditingRangeProvider` for embedded HTML tags in PHP and Blade, rank project symbols ahead of `vendor/` with CamelCase acronym scoring in Workspace Symbol Search (`Ctrl+T`), expand selection to inner string contents before quotes, add `SymbolTag.Deprecated` to Call/Type Hierarchy items, add tooltips on `include`/`require` links, add Twig route/tag/filter/function hovers, and add `Convert to closure`, `Add return type`, `Import function`/`Import const`, and duplicate-line removal in `Organize Imports`.

## 1.2.0

- **PHP 8.x language support & PHPDoc intelligence:**
  - Exact PHP 8.1+ Enum typing: pure enums implement `UnitEnum` without `$value`/`from`/`tryFrom`, backed enums type `$value` as `string` or `int`, hover displays the backing type (`enum App\Status: string`), and `Status::cases()` returns `\App\Status[]`.
  - Native PHP 8.4 `#[\Deprecated]` attribute support across completion, Outline, Workspace Symbols, semantic tokens, hover deprecation messages, and `deprecated` diagnostic hints (with `SymbolTag.Deprecated` strike-through in Outline and Workspace Symbols).
  - PHPDoc type completion with auto-import (`@param`, `@return`, `@var`, `@property`, `@method`, `@extends`, `@implements`, `@use`, `@mixin`, `@see`, `@phpstan-*`, `@psalm-*`), `@` auto-trigger, `@param <type> $var` parameter completion, and promoted constructor property PHPDoc/default capture.
  - Inline namespace descriptions on auto-import completion rows, named-argument-aware Signature Help (with `:` trigger), live inlay-hint refresh, clickable type inlay hints, `foreach` variable type inlay hints, and `@param` hover documentation (including inherited docs).

- **Quick fixes, refactorings, and editor DX:**
  - Mark unambiguous Quick Fixes as `isPreferred` for VS Code Auto Fix (`Alt+Shift+.`): single-match class imports, unused imports, missing interface methods, missing enum cases, `$this->`/`self::` method typos, and `Remove unreachable code`.
  - Add one-click inline ignore Quick Fixes for `PHPStan` (`@phpstan-ignore`), `Psalm` (`@psalm-suppress`), and `PHP_CodeSniffer` (`phpcs:ignore`), plus Quick Fixes for `unreachable`, `unused-private`, and did-you-mean typos on `undefined-variable`, `undefined-method`, and `undefined-constant`.
  - Add file-wide `source.addMissingImports` Source Action, surface `Change signature...` in the `Ctrl+.` Refactor menu (with cancellable progress and subclass/constructor propagation), extend Paste with Imports to external `text/plain` PHP snippets, and support nested subfolder paths with live PSR-4 namespace preview in `New PHP File`.
  - Show PHPUnit and Pest gutter Run/Debug icons immediately on file open, add a live Language Status Bar for project analyzers (`PHPStan`, `Psalm`, `PHP_CodeSniffer`), replace the PHP Version status bar link with an interactive `OpenPHP: Select PHP Version` QuickPick, add Composer `Run Script...` command previews and missing-binary guards, sync Xdebug Profiler inline heat decorations with Self/Inclusive sort order, and add inline `Browse...` and `Test` executable buttons in OpenPHP Settings.

- **Laravel, Blade, Symfony, Twig, and Magento:**
  - Add Laravel hover for `config()` and `__()` keys, document links for class-based `<x-...>` components, `<livewire:...>` tags, `env()` keys, and `dirname(__DIR__)` includes, Blade block/comment folding, and PHP colon-syntax folding.
  - Add Twig block/comment folding ranges and workspace template-path completion (`extends`, `include`, `embed`, `from`, `import`, `source`), enable Symfony `$this->generateUrl()` in files without `Route`, and include Magento DI preferences and plugins in `Service.implemented()`.

- **Bug fixes & reliability:**
  - Exclude indexed working-tree declarations from virtual diff/snapshot CodeLens counts (`git:`, chat-editing snapshots) so reference counts are no longer inflated by +1, and re-check open and problem files when an analyzer config (`phpstan.neon`, `psalm.xml`, `phpcs.xml`) is saved.
  - Fix debugger infinite paging loop when `xdebugSettings.max_children` is `-1`, guard pathless breakpoint sources, prevent `Engine.queue` and `Workspace.ready` promise-chain poisoning on errors, and fix Xdebug socket close/proxy/dispose leaks.
  - Fix Windows Pest relative backslash test matching, guard `parseClover()` against non-positive line numbers, pass `windowsHide: true` to background `spawn`/`execFile` calls, and fix Windows `walkLocalFiles` Magento XML skipping and drive-letter comparisons.
  - Fix `Flip ternary` / `invertCondition()` precedence and parenthesized-condition edits, prevent `inlineMethod()` from corrupting calls on other instances (`$other->helper()`), `?->`, or first-class callables, stop `missingEnumCases()` from flagging enum/external constants, restrict `twigRefs()` function scans to Twig `{{ ... }}`/`{% ... %}` delimiters, invalidate shallow-copied `memberCache` and `generatedClasses` on body-only `Index.set()` edits, guard `Object.prototype` keys across core lookups, and fix Settings webview search and entity escaping.

- **Security & resource safety:**
  - Enforce `vscode.workspace.isTrusted` in `runFile`, `startServer`, and `composer`, and sanitize `composer.json` package hover text and URLs (`http:`/`https:` only).
  - Reject path traversal (`..`, `\`, `:`) in `ide.json` stub paths and enforce workspace-root containment in `codegen.ts:stubAt()`.
  - Cap compressed output sizes in `phar.ts` and `profiler.ts`, bound DBGp `PacketReader` memory to 64 MB with NUL-less flood rejection, and add a 64 MB LRU byte cap to the `Archives` PHAR cache.

- **Performance:**
  - Fast-path `private` member reference lookups to their declaring file(s), cache compiled `diagnostics.exclude` / `index.exclude` globs with directory pruning, transfer worker buffers zero-copy from `index-worker.ts`, and short-circuit `seeReferences()` and `metaReturnType()`.
  - Eliminate quadratic hotspots in `format.ts` (`addCommas()`, `align()`), `compile.ts` (memoized constant/truth/fold queries and O(1) class constant lookup), `profile.ts` (O(1) Callgrind edge merging), `dbgp.ts` (chunked O(N) `PacketReader`), `fold.ts:unquote()`, `embedded.ts`, and `blade.ts` hover lookups.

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
