# OpenPHP vs. Intelephense

> **Measured on v1.1.0:** All OpenPHP `1.1.0` editor speed numbers below were measured on the same VS Code harness (WordPress workspace, 2,072 PHP files, three fresh-profile runs) as OpenPHP `1.0.1` and Intelephense `1.18.5`.

A side-by-side comparison of **OpenPHP** (`1.1.0`) and **Intelephense** (1.18.5), covering measured editor latency, large-codebase indexing, and built-in capabilities.

## Editor speed

Measured inside VS Code as median milliseconds across three fresh-profile runs (range shown) on the same WordPress workspace (2,072 PHP files, 0 unresolved probes, 0 failed requests).

| Request (median ms, range over three runs) | n | OpenPHP 1.0.1 | OpenPHP 1.1.0 | Intelephense 1.18.5 |
| --- | ---: | ---: | ---: | ---: |
| First open to 40 cross-file symbols found | 1 | 1,280 to 1,400 | **941 to 1,656** *(941–1,006 warm OS cache)* | 1,900 to 2,100 |
| Hover | 417 | 1.1 to 1.2 | **0.9 to 1.0** | 3.4 to 3.7 |
| Go to Definition | 417 | 4.8 to 5.4 | **0.6 to 0.7** | 0.9 |
| Completion of a function name | 417 | 3.0 to 3.4 | **2.2 to 2.3** | 3.8 to 4.3 |
| Completion after `$this->` | 94 | 1.3 to 1.6 | **1.3** | 1.2 |
| Find All References | 113 | 112 to 129 | **65 to 73** | 184 to 218 |
| Workspace symbol, three letters | 20 | 3.6 to 4.2 | **2.2 to 2.4** | 9.9 to 10.8 |
| Workspace symbol, full name | 20 | 2.4 to 2.7 | **1.1 to 1.2** | 1.4 to 1.7 |
| Document symbols | 60 | 0.4 to 0.5 | **0.4** | 0.5 |
| Type a line, then completion | 40 | 34 to 47 | **31 to 37** | 35 to 40 |

## Large-codebase benchmarks (OpenPHP 1.1.0)

Tested across **15 major open-source PHP codebases** totaling **163,598 PHP files (868.8 MB)** with **0 crashes** and **0 syntax errors** (see [corpus-summary.md](corpus-summary.md)):

- **Cold parallel indexing (`out/index-worker.js`, 4 workers):** **1.31 s** on Shopware 6 (12,986 files, 5.0x faster than single-thread baseline) and **5.78 s** on Moodle (56,356 files / 321.5 MB, 4.6x faster).
- **Warm cache (`index-cache.bin`, chunked `node:v8`):** 313 ms non-blocking save / 274 ms load on Shopware 6.
- **Interactive p99 across all 15 projects:** Hover **0.02–0.05 ms**, Completion **0.37–6.3 ms** (0.83 ms on 56k-file Moodle), Parse **0.8–3.3 ms**, Diagnostics **3.9–12.8 ms**.

## Features and licensing

| Area | OpenPHP 1.1.0 | Intelephense (Free) | Intelephense (Pro / Licence) |
| --- | --- | --- | --- |
| **License & price** | MIT, free, no account, no telemetry, no paid tier | Proprietary, free | Proprietary, paid licence |
| **Runtime architecture** | In-process TypeScript engine with `node:worker_threads` parallel cold scan, zero third-party runtime dependencies | Separate Node LSP server | Separate Node LSP server |
| **Completion, hover, signature help** | Full (namespaces, `use` auto-import, `.` → `->` smart object completion, postfix templates, named args, array shape keys, PHP manual docs + hand-written descriptions for every built-in) | Full | Full |
| **Go to Definition & Document Symbols** | Full (including PHAR archives and zero-I/O closed-file positions) | Full | Full |
| **Workspace Symbols, References & Highlights** | Full, plus read/write highlights and control-flow exit highlighting (`function`/`return`/`throw`/`yield`, loops/`switch`/`break`/`continue`) | Workspace symbols only | Full (Find All References) |
| **Type Hierarchy & Call Hierarchy** | Full | — | Full |
| **Go to Implementation & Declaration** | Full | — | Full |
| **Rename (symbols, files, namespaces)** | Full: symbol rename (including PHPDoc class names and promoted constructor params), class rename renames file, Explorer file rename renames class, `namespace` rename updates references and moves PSR-4 folder | — | Symbol rename (with file/PSR-4 support) |
| **Code actions & refactorings** | Quick fixes (including Add missing enum cases), Organize Imports, Remove Unused Imports, Change Signature (cross-file), Extract Method/Function/Variable/Constant/Interface, Inline Variable/Private Constant/Private Method, Bulk Constructor Property Promotion, Invert `if` / Convert to Early Return, Flip Ternary, Generate Docblock, Override Methods, Paste with Imports, PSR-4 move/rename fixes | Limited | Quick fixes, Organize Imports, refactorings |
| **Code Lens & Inlay Hints** | References / implementations / overrides lenses; parameter names, variable types, return types, and closing-brace scope hints (`openphp.inlayHints.closingBraces`) | — | Inlay hints & Code Lens |
| **Folding & Selection Ranges** | Full | Basic folding | Full |
| **Diagnostics** | Parser + PHP compiler rules + static checks (including non-exhaustive `match` on enums) + PHP version compatibility + workspace-wide scope | Syntax + basic checks | Extended checks |
| **External static analyzers & fixers** | Built-in runners for PHPStan, Psalm, PHP_CodeSniffer (`phpcs`/`phpcbf`), PHP CS Fixer | — | — |
| **Formatting** | Built-in whitespace-proved PHP + embedded HTML + Blade formatter (with presets, brace styles, alignment, trailing commas, wrapping) | Built-in formatter | Built-in formatter |
| **Frameworks, templates & metadata** | Blade grammar/completion/outline/formatting, Twig grammar/completion/outline/links (yields automatically to Wicker), Laravel Eloquent columns & facades, Symfony routes, WordPress hooks (including dynamic patterns), CodeIgniter loads, Magento 2 (`di.xml` virtual types/preferences/plugins, `events.xml`, `extension_attributes.xml`, generated classes), `.phpstorm.meta.php` `override()` return types, `ide.json` & code templates | Basic HTML/PHP | Extended framework / stub support |
| **Debugging (Xdebug)** | Built-in inline DBGp debug adapter (breakpoints, logpoints, conditional, watch, inline values, proxy) | — | — |
| **Test Explorer** | Built-in PHPUnit, ParaTest, and Pest test runner, debug, watch mode, and Clover coverage | — | — |
| **Profiler** | Built-in Xdebug Callgrind profile viewer & inline line costs | — | — |
