# OpenPHP vs. Intelephense

> **Release note (v1.0.2):** When cutting the `v1.0.2` release, re-run the VS Code editor speed benchmark harness against OpenPHP `1.0.2` and refresh this document with the newly measured numbers (replacing the *pending re-run* entries below).

A side-by-side comparison of **OpenPHP** (current `main`, post-1.0.1) and **Intelephense** (1.18.5), covering both measured editor latency and built-in capabilities.

## Editor speed

Measured inside VS Code as median milliseconds across three runs (range shown). The 1.0.1 and Intelephense 1.18.5 columns are measured runs; the `main` column notes the hot-path changes landed since 1.0.1 (PR #20, PR #23, and PR #25) and is marked for re-measurement on the same harness for `v1.0.2`.

| Request (median ms, range over three runs) | n | OpenPHP 1.0.1 | OpenPHP (`main` / `v1.0.2`) | Intelephense 1.18.5 |
| --- | ---: | ---: | --- | ---: |
| First open to 40 cross-file symbols found | 1 | 1,280 to 1,400 | *pending re-run* (prebuilt `out/stubs.json`, no stub word filters, worker pool, persistent workspace index cache) | 1,900 to 2,100 |
| Hover | 417 | 1.1 to 1.2 | *pending re-run* (pure-PHP fast path skips HTML lexer, memoized `describe(sym)`) | 3.4 to 3.7 |
| Go to Definition | 417 | 4.8 to 5.4 | *pending re-run* (PR #20 skipped parsing; PR #23 resolves from indexed line starts with zero disk I/O) | 0.9 |
| Completion of a function name | 417 | 3.0 to 3.4 | *pending re-run* (pure-PHP fast path, hoisted document queries, initial-letter buckets, memoized `describe(sym)`) | 3.8 to 4.3 |
| Completion after `$this->` | 94 | 1.3 to 1.6 | *pending re-run* (pure-PHP fast path, hoisted document queries, memoized `describe(sym)`) | 1.2 |
| Find All References | 113 | 112 to 129 | *pending re-run* (skips stubs, 3-probe Bloom filter, whole-word regex, reuses `FileInfo`, closed-file parse LRU) | 184 to 218 |
| Workspace symbol, three letters | 20 | 3.6 to 4.2 | *pending re-run* (cached lower-cased search index + early tier exit) | 9.9 to 10.8 |
| Workspace symbol, full name | 20 | 2.4 to 2.7 | *pending re-run* (cached lower-cased search index + length/first-char pre-filter + early exit) | 1.4 to 1.7 |
| Document symbols | 60 | 0.4 to 0.5 | *pending re-run* | 0.5 |
| Type a line, then completion | 40 | 34 to 47 | *pending re-run* (preserves `Index` caches on body-only edits, scoped typing diagnostics, pure-PHP fast path, initial-letter buckets) | 35 to 40 |

## Features and licensing

| Area | OpenPHP (current `main`) | Intelephense (Free) | Intelephense (Pro / Licence) |
| --- | --- | --- | --- |
| **License & price** | MIT, free, no account, no telemetry, no paid tier | Proprietary, free | Proprietary, paid licence |
| **Runtime architecture** | In-process TypeScript engine, zero third-party runtime dependencies | Separate Node LSP server | Separate Node LSP server |
| **Completion, hover, signature help** | Full (namespaces, `use` auto-import, named args, array shape keys, PHP manual docs + hand-written descriptions for every built-in) | Full | Full |
| **Go to Definition & Document Symbols** | Full (including PHAR archives and zero-I/O closed-file positions) | Full | Full |
| **Workspace Symbols & References** | Full | Workspace symbols only | Full (Find All References) |
| **Type Hierarchy & Call Hierarchy** | Full | — | Full |
| **Go to Implementation & Declaration** | Full | — | Full |
| **Rename (symbols, files, namespaces)** | Full: symbol rename, class rename renames file, Explorer file rename renames class, `namespace` rename updates references and moves PSR-4 folder | — | Symbol rename (with file/PSR-4 support) |
| **Code actions & refactorings** | Quick fixes, Organize Imports, Remove Unused Imports, Extract Function, Inline, Generate Docblock, Override Methods, Paste with Imports, PSR-4 move/rename fixes | Limited | Quick fixes, Organize Imports, refactorings |
| **Code Lens & Inlay Hints** | References / implementations / overrides lenses; parameter names, variable types, return types | — | Inlay hints & Code Lens |
| **Folding & Selection Ranges** | Full | Basic folding | Full |
| **Diagnostics** | Parser + PHP compiler rules + static checks + PHP version compatibility + workspace-wide scope | Syntax + basic checks | Extended checks |
| **External static analyzers & fixers** | Built-in runners for PHPStan, Psalm, PHP_CodeSniffer (`phpcs`/`phpcbf`), PHP CS Fixer | — | — |
| **Formatting** | Built-in whitespace-proved PHP + embedded HTML + Blade formatter (with presets, brace styles, alignment, trailing commas, wrapping) | Built-in formatter | Built-in formatter |
| **Frameworks & templates** | Blade grammar/completion/outline/formatting, Laravel Eloquent columns & facades, Symfony routes, WordPress hooks, CodeIgniter loads, Magento generated classes/virtual types/extension attributes, `ide.json` & code templates | Basic HTML/PHP | Extended framework / stub support |
| **Debugging (Xdebug)** | Built-in inline DBGp debug adapter (breakpoints, logpoints, conditional, watch, inline values, proxy) | — | — |
| **Test Explorer** | Built-in PHPUnit, ParaTest, and Pest test runner, debug, watch mode, and Clover coverage | — | — |
| **Profiler** | Built-in Xdebug Callgrind profile viewer & inline line costs | — | — |
