# Running the engine over real projects

On 2026-12-07 the engine was run over three large open-source PHP projects to
look for false reports, crashes and slow files. This page records what was
run, what it found and what was changed, so the run can be repeated and the
numbers compared.

## What was run

| Project   | Commit     | PHP files | Size    |
| --------- | ---------- | --------: | ------: |
| Laravel   | `6499ba1`  |     3,213 | 18.4 MB |
| Symfony   | `624e3e50` |    13,292 | 80.7 MB |
| WordPress | `3b075b6`  |     2,072 | 23.0 MB |

Each is a shallow clone of the default branch of `laravel/framework`,
`symfony/symfony` and `WordPress/WordPress` as it stood that day. Composer
dependencies were not installed, so every project was read without its
`vendor` folder. Blade templates count as PHP files.

## How

`src/core/corpus.test.ts` is the harness. It is skipped unless `CORPUS` names
a folder and `CORPUS_REPORT` a file:

    CORPUS=/path/to/project CORPUS_REPORT=/path/to/report.json NODE_OPTIONS=--expose-gc npx vitest run src/core/corpus.test.ts

It does what the extension does with a workspace, without the editor:

1. Parses and indexes the stubs, then every `.php` file of a megabyte or
   less, timing each parse.
2. Runs the checks and the compile rules on every file, with undefined names
   on, timing each file and catching anything thrown.
3. On one file in twenty, asks for hover and completion at up to forty names.

The report is JSON: the timings as p50, p95, p99 and maximum, the slowest
files, the heap after indexing, every syntax error, and each kind of problem
with its count and up to forty samples. It goes to the file `CORPUS_REPORT`
names, and without one the harness is skipped. `CORPUS_ONLY` keeps the files
whose path contains it, for a second look at one folder.

The harness drives the core only. It does not prove a provider is registered
or that the editor shows what the core answers; the integration suite does.

## Speed and memory

Node 24.18 on a 16-thread desktop, Windows 11, one run each, after the
changes below. Times are wall clock on one thread.

| Measure                     | Laravel | Symfony | WordPress |
| --------------------------- | ------: | ------: | --------: |
| Index every file            |  0.90 s |  3.64 s |    0.72 s |
| Heap after indexing         |   79 MB |  173 MB |     68 MB |
| Parse one file, p99         |  2.0 ms |  2.0 ms |    3.3 ms |
| Parse one file, slowest     |  9.5 ms |   83 ms |    6.2 ms |
| Check every file            |  2.87 s |  7.37 s |    1.68 s |
| Check one file, p99         |  9.0 ms |  5.8 ms |   10.5 ms |
| Check one file, slowest     |   76 ms |   53 ms |     55 ms |
| Hover, p99                  | 0.04 ms | 0.03 ms |   0.04 ms |
| Completion, p99             |  1.0 ms |  2.1 ms |    0.7 ms |
| Completion, slowest         |  2.7 ms |   29 ms |    2.2 ms |

The stubs, 1.24 MB, load in about 70 ms. The heap figure includes them.

Against the budgets in the README: hover and completion are far inside 16 ms
at the 99th percentile on all three. The slowest single answers (a 29 ms
completion, an 83 ms parse) were each seen once in a run and were not
reproduced as slow files; a garbage collection in the middle of the
measurement is the likely cause, and that is a guess.

No file made the engine throw.

### The one slow file, and what fixed it

WordPress's `wp-includes/sodium_compat/src/Core32/Curve25519.php` (130 KB)
took 154 ms to check, eight times its 140 KB sibling. Its functions are
hundreds of lines of one variable worked out of another:

    $f2f4_2 = $f2_2->mulInt64($f4, 28);
    $f2f5_2 = $f2_2->mulInt64($f5, 28);

The type of each variable is the type of the call that assigned it, which
needs the type of the variable before it, up to twelve steps back. A profile
showed where the time went: every step looked up the scope of the same
assignment again (`pathAt`, 28 percent, and `scopeOf`), and every member
looked up split its receiver's type on `|` character by character
(`splitTop`, 8 percent), though nearly every type is one name.

Two changes, neither of which alters an answer:

- `Service.scopeFor` keeps the scope of an expression once it is worked out.
  A scope comes from the tree alone, so it never goes stale.
- `splitTop` returns at once when the separator is not in the text.

That file now takes 55 ms. Laravel's slowest file went from 145 ms to 76 ms,
and the check of all of Symfony from 9.4 s to 7.4 s. The problems reported
are the same, count for count, before and after.

What is left is the chain itself: a use twelve assignments down walks all
twelve. Keeping each expression's type would remove that, but a type depends
on the index, so it would have to be dropped whenever any file changes. That
was left alone.

## Syntax errors

Three plain PHP files were reported, all of them written wrong on purpose:
Laravel's `tests/Foundation/Fixtures/bad-syntax-strategy.php` and Symfony's
`Config/Tests/Fixtures/ParseError.php` and
`Translation/Tests/Fixtures/extractor-ast-syntax-error/syntax-error.php`.
WordPress had none. The parser called no valid PHP file invalid.

Blade templates were another matter, below.

## False reports found and fixed

Each has a test in `checks.test.ts` or `service.test.ts`.

| Report | Where it showed | Cause | Change |
| --- | --- | --- | --- |
| `Expected ';'` at the end of a template | 12 of Laravel's 130 Blade templates | A template that ends in a directive ends in a PHP statement with nothing after it | In Blade, that error is dropped when only white space follows |
| Syntax errors inside `<style>` | Laravel's error and mail templates | `@media` and other CSS at-rules were read as Blade directives | `bladeSpans` skips CSS at-rules |
| "does not implement" an abstract method | Laravel's `RedisManager` | An abstract method of a `@mixin` class was counted as owed | Only what the class itself inherits is owed |
| Too few arguments to `$this->m()` | Symfony's `BuildDebugContainerTrait` | Inside a closure, `$this` may be another object after `Closure::bind` | No argument count for `$this`, `self`, `static` or `parent` inside a closure |
| `$_GET` "assigned and never used" | Scripts that set a superglobal | A superglobal is read by code elsewhere | Superglobals are never called unused |
| Undefined class `now` | Laravel | `now::class` names a function, as Laravel's helpers do | `name::class` is let through when a function has that name |
| Undefined class `Pdo\Mysql` | Symfony | Only the stubs declare the `Pdo` namespace, and a project on an older PHP lacks its classes | A namespace only the stubs declare proves nothing |
| "Undefined class" for every dependency | All three, with no `vendor` | One class under `Symfony\` made every other `Symfony\...` name count as checked | A namespace is known by its vendor and package, the first two segments |

The last is the one a user is most likely to meet: a project opened before
`composer install`. Reports of undefined classes fell from 3,177 to 309 on
Symfony and from 284 to 37 on Laravel. WordPress's 85 did not change.

That rule alone went too far for a project's own code. The integration suite
caught it: `new \App\Ledger\Entry` in a project with no `App\Ledger` yet was
no longer reported, so the fix that creates the class was never offered. A
name under a prefix that composer.json's PSR-4 map keeps in the project is
therefore always checked (`autoloads` in `psr4.ts`), whatever the index
holds. The harness does not read composer.json, so the counts on this page
are those of the vendor and package rule alone.

## Reports that were right

Checked by hand, and against `php -l` where PHP can say:

- Symfony's `DependencyInjection/Tests/Fixtures/php/services1-1.php`: "'Container'
  is already in use". PHP refuses the file too.
- WordPress's `wp-includes/Requests/src/Iri.php` line 728 throws
  `UnexpectedValueException` without importing it, so the name resolves into
  `WpOrg\Requests`. That is a bug in the library.
- Symfony's argument-type and return-type reports (25) are tests that pass a
  wrong type to see a `TypeError`, and fixtures.
- Symfony's nine undefined constants are `LazyObjectState::STATUS_*`, read by
  code kept for an older version of the class.
- The undefined method is `stdClass::__invoke()` in a test.
- The unused private members and unused imports are nearly all in fixtures
  and generated containers. The samples read were unused as reported.
- Unused variables and unreachable code: the samples read were as reported.
  WordPress's 16 unreachable lines follow a `return` or `exit` in admin pages.

The deprecated hints (99, 285 and 370) were sampled, not read one by one.
The undefined classes that remain were sampled too: most are classes of an
optional dependency within a package the project does declare
(`MongoDB\Driver`, `PHPUnit\Runner`, WordPress's bundled `third-party`
folder), and names that tests make up on purpose.

## Known limits this run met

Left as they are, each for a reason:

- A private member used only through a closure bound from another file is
  called unused (Symfony's `CacheItem::pack`). Seeing the use would mean
  following `Closure::bind` across files.
- A deprecated class that names itself in its own file gets the deprecated
  hint there.
- An optional dependency that shares a vendor and package with code the
  project has is still reported as undefined when it is not installed.

## Not covered

- A project with `vendor` installed, where two packages can declare the same
  class. Issue 12 was of that kind.
- The editor: providers, diagnostics as shown, memory of the extension host.
- Files over a megabyte, which the harness skips.
- Edits. Every file was read once; nothing was changed and reparsed.

## Second run: Magento 2

The same day, with the changes above in place, the harness was run over
`magento/magento2` at commit `20994ef8`: 25,651 PHP files, 98.1 MB, again
without `vendor`. On Windows the clone needs `git config core.longpaths
true`. It is the largest of the four and the only one that generates
classes at run time.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

Three runs, on a machine that was doing other work, so each figure is the
range seen.

| Measure                  | Magento 2      |
| ------------------------ | -------------: |
| Index every file         | 11.7 to 15.4 s |
| of which parsing         |  3.9 to 4.8 s  |
| Heap after indexing      |         322 MB |
| Parse one file, p99      |  0.8 to 1.1 ms |
| Check every file         | 14.0 to 16.3 s |
| Check one file, p99      |  3.9 to 4.5 ms |
| Hover, p99               |        0.05 ms |
| Completion, p95          |  2.9 to 4.7 ms |
| Completion, p99          |  4.9 to 7.4 ms |

Indexing is mostly reading 25,651 small files from disk, which the harness
times with the parse; parsing itself is a third of it. Completion costs more
here than on the other three because a namespace path in a `use` line is
matched against every class, and there are far more of them. It stays inside
the 16 ms budget. The slowest single checks and completions (40 to 110 ms)
were different files on every run, which points at garbage collection on a
500 MB heap, not at the files.

No speed change came out of this run.

### False reports found and fixed

- **7,202 undefined classes, of which 6,440 end in `Factory`.** Magento
  writes `ProductFactory`, `Session\Proxy`, `Product\Interceptor`,
  `ProductExtensionInterface` and a few more kinds the first time the code
  asks for one, into a `generated` folder that a fresh checkout does not
  have. Where the index holds Magento's generator
  (`Magento\Framework\Code\Generator\EntityAbstract`), a missing class whose
  name is a declared class, or that class's interface, plus one of
  Magento's endings is no longer reported. 104 are left.
- **Too few arguments to `session_regenerate_id()`.** A test file declares
  `Magento\Framework\Session\session_regenerate_id($var)` to stand in for
  PHP's, and `SessionManager`, in that namespace, calls it with no
  arguments. PHP runs the stand-in only when that file is loaded. A plain
  call that could reach either PHP's function or one another file declares
  in the namespace is no longer held to a signature.

### Reports that were right

- `Framework/Mail/AddressConverter.php` line 98 passes `1` for the `bool` of
  `var_export()` in a file that declares strict types, on the way to
  throwing an exception. PHP would throw a `TypeError` there instead.
- `Config/.../AbstractScopeConfig.php` calls `parent::isSectionAllowed()` and
  `Reports/.../Review/Collection.php` calls `parent::resetSelect()`; no class
  above either declares the method. Magento's own comment beside the second
  tells its analyzer to ignore it.
- `Framework/DB/Tree.php` line 1066 passes one argument to a constructor
  that takes two, also marked to be ignored.
- The unused imports (1,081), the unreachable `break` after a `return`, the
  duplicate array key and the other argument reports were sampled and were
  as reported. The other too-few-arguments reports are in tests and
  fixtures.
- The 13,456 deprecated hints are hints: Magento marks a great deal as
  deprecated and still uses it.

### Left as it is

- Most of the 104 undefined classes that remain are virtual types, names
  that only a module's `di.xml` declares, and names tests make up. Reading
  `di.xml` would settle the first kind.
- A generated class is let through, not understood: `$this->productFactory
  ->create()` has no type, so nothing completes after it.

Both were then built, below.

### Generated classes and virtual types, understood

`src/core/magento.ts` makes two things classes that no PHP file declares.
`Index.lookup` answers for a factory, a proxy or an interceptor of a
declared class when no file declares the name: a factory has a `create()`
that returns the class, and a proxy or interceptor extends it. The
workspace reads every `di.xml` beside the PHP files, and each
`<virtualType name type>` is a class that extends its type, standing at its
name in the XML.

The harness reads `di.xml` the same way. Run again over Magento:

| Measure                          | Before | After  |
| -------------------------------- | -----: | -----: |
| Virtual types read               |      0 |    571 |
| Undefined classes                |    104 |     80 |
| Hovers answered, of 30,760 asked | 15,597 | 15,867 |
| Deprecated hints                 | 13,456 | 13,873 |
| Every other kind of report       |   same |   same |

No file made the engine throw. The 417 new deprecated hints are calls that
now resolve through a factory or a virtual type to something Magento marks
deprecated. Indexing, checking, hover and completion times were inside the
ranges of the earlier runs, and the heap after indexing was 324 MB against
322 MB.

Three things were left out of that, and two were then built.

- The workspace and the harness read every `extension_attributes.xml` too.
  Each `<attribute code type>` is a getter and a setter on the generated
  `XExtensionInterface` and `XExtension` of the interface it is for, standing
  at its code in the XML. Magento has 120 of them. Hovers answered went from
  15,867 to 15,886, and every count of problems stayed where it was.
- A factory is offered in completion once the word has gone past the class's
  own name. The first version walked every class a second time for each
  request, and on Magento completion's 99th percentile went from 6.8 ms to
  14.5 ms. It now tests the word's last letter and each name's first before
  anything else, and a full name is looked up without a walk: 6.3 ms.
- A `<virtualType>` without a `type` stays as it is. Magento asks for the
  type only once every module's `di.xml` is merged, so such an element adds
  arguments to a virtual type another file declares, and that file is read.

A generated kind other than these, `Product\Mapper` or
`ProductSearchResults`, is known to exist and has no members.

## Third run: Drupal core

On 2026-12-07 the harness was run over `drupal/drupal` at commit `bb7ec013`:
10,429 PHP files, 44.8 MB, without `vendor`. On Windows the clone needs
`git config core.longpaths true`.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

| Measure                  | Drupal core |
| ------------------------ | ----------: |
| Index every file         |      2.35 s |
| of which parsing         |      1.38 s |
| Heap after indexing      |      154 MB |
| Parse one file, p99      |     0.87 ms |
| Check every file         |      6.20 s |
| Check one file, p99      |     4.47 ms |
| Hover, p99               |     0.03 ms |
| Completion, p95          |     0.91 ms |
| Completion, p99          |     1.68 ms |
| Completion, slowest      |     6.46 ms |

### False reports found and fixed

- **6,387 undefined `Symfony\Component\*` classes and 7 undefined functions.**
  One test file (`OptimizedPhpArrayDumperTest.php`) declares
  `namespace Symfony\Component\ExpressionLanguage;`. Because
  `Index.declaresNamespace` previously stopped at two segments
  (`Symfony\Component`), that single test stub marked every uninstalled
  `Symfony\Component\*` package (`HttpFoundation`, `DependencyInjection`,
  `Console`, `Routing`, `Validator`, `Yaml`, `String`, etc.) as present in the
  workspace. Multi-package roots (`Symfony\Component`, `Symfony\Bridge`,
  `Symfony\Bundle`, `Symfony\Contracts`, `Google\Cloud`) now resolve packages
  at the third segment, dropping `undefined-class` from **6,587 to 200** and
  `undefined-function` from **7 to 0**.

### Remaining reports

- **191 `Behat\Mink\*` undefined classes** (Drupal defines a custom driver
  under `Behat\Mink` while Mink itself is in `vendor`).
- **9 Drupal classes** (`Drupal\DrupalInstalled` generated by Composer,
  autoload test fixtures, and a BC alias).
- **1 compile error** (`TestInvalidController.php`, intentionally invalid),
  **7 unused private promoted properties**, **3 undefined variables** in
  `*.api.php` doc examples, **2 too-few-arguments** in test stubs, and 1 each
  of `argument-type`, `unused-import`, `undefined-method`, and
  `unimplemented`.

## Fourth run: MediaWiki

On 2026-12-07 the harness was run over `wikimedia/mediawiki` at commit
`5c9ad4e`: 5,727 PHP files, 37.0 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

| Measure                  | MediaWiki |
| ------------------------ | --------: |
| Index every file         |    3.21 s |
| of which parsing         |    1.29 s |
| Heap after indexing      |    123 MB |
| Parse one file, p99      |   2.13 ms |
| Check every file         |    4.93 s |
| Check one file, p99      |   8.13 ms |
| Hover, p99               |   0.03 ms |
| Completion, p95          |   0.57 ms |
| Completion, p99          |   1.07 ms |
| Completion, slowest      |   3.75 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors.**
- **2,197 undefined classes and 58 undefined functions** — all from uninstalled
  `vendor/wikimedia/*` packages (`Wikimedia\Parsoid\*`,
  `Wikimedia\TestingAccessWrapper`, `Wikimedia\IPUtils`,
  `Wikimedia\ScopedCallback`, `Wikimedia\base_convert`) that share the
  `Wikimedia\` vendor prefix with MediaWiki's own internal `Wikimedia\*`
  libraries (`Wikimedia\Rdbms`, `Wikimedia\ObjectCache`, etc.).
- **Real issues reported cleanly:** 5 duplicate array keys in
  `includes/Languages/Data/ZhConversion.php`, 19 unused variables, 24 unused
  private members, 6 unused imports, 1 unreachable statement
  (`docs/config-vars.php`), and 1,751 deprecated hints.

## Fifth run: Nextcloud Server

On 2026-12-07 the harness was run over `nextcloud/server` at commit `79791b6`:
6,050 PHP files, 28.1 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

| Measure                  | Nextcloud Server |
| ------------------------ | ---------------: |
| Index every file         |           3.27 s |
| of which parsing         |           1.18 s |
| Heap after indexing      |           115 MB |
| Parse one file, p99      |          1.54 ms |
| Check every file         |           5.04 s |
| Check one file, p99      |          8.38 ms |
| Hover, p99               |          0.04 ms |
| Completion, p95          |          0.57 ms |
| Completion, p99          |          1.00 ms |
| Completion, slowest      |          4.56 ms |

### Findings

- **0 crashes, 0 syntax errors.**
- **Only 12 undefined classes** across 6,050 files (9 from optional external
  apps `OCA\Talk` and `OCA\AppAPI` with partial stubs in `build/stubs/`).
- **1 false-positive pattern fixed:** `$_` (used as an intentional throwaway
  variable in `tests/lib/AppFramework/ORM/RepositoryTest.php`) was reported as
  `unused-variable`; `$_` is now skipped.
- **Other reports:** 54 undefined constants (mostly `Imagick::*` missing from
  Nextcloud's own partial `build/stubs/imagick.php`), 3 compile errors in
  Nextcloud's own `build/stubs/*.php` redeclaring built-in methods/functions,
  91 unused private members, 48 unused variables, 17 unreachable statements,
  14 too-few-arguments (mostly LDAP integration test mocks), 4 duplicate array
  keys, 1 argument-type mismatch, and 2,067 deprecated hints.

## Sixth run: Moodle

On 2026-12-07 the harness was run over `moodle/moodle` at commit `5e5637930`:
56,354 PHP files, 321.5 MB (larger than the previous seven projects combined,
including bundled `google2-service`, `aws-sdk`, `tcpdf`, `htmlpurifier`, and
`openspout`). On Windows the clone needs `git config core.longpaths true`.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

| Measure                  | Moodle (before) | Moodle (after) |
| ------------------------ | --------------: | -------------: |
| Index every file         |         26.02 s |        26.46 s |
| of which parsing         |          9.19 s |         9.25 s |
| Heap after indexing      |          952 MB |         952 MB |
| Parse one file, p99      |         1.70 ms |        1.63 ms |
| Check every file         |         22.92 s |        22.65 s |
| Check one file, p99      |         4.86 ms |        4.61 ms |
| Hover, p99               |         0.02 ms |        0.02 ms |
| Completion, p95          |         0.57 ms |        0.45 ms |
| Completion, p99          |         3.89 ms |        0.83 ms |

### Bottlenecks found and fixed

- **`@throws` completion (66–166 ms -> <1 ms):** `Service.throwables()`
  previously scanned every class matching the initial letter and called
  `Index.hierarchy()` on each (thousands of `Google\Service\*` classes in
  Moodle). It now iterates `Index.descendants('Throwable')` directly.
- **Qualified completion (`use Aws\Ar`, `GuzzleHttp\Ps`, 69–119 ms -> <1 ms):**
  Qualified completion previously scanned all 50,000+ classes. Added lazy
  `Index.eachRoot()` buckets by top-level namespace, dropping completion p99
  across 85,734 requests on Moodle from **3.89 ms to 0.83 ms** (4.7x faster).

## Seventh run: Shopware 6

On 2026-12-07 the harness was run over `shopware/shopware` at commit
`ec5e0f18`: 12,986 PHP files, 57.7 MB, without `vendor`. On Windows the clone
needs `git config core.longpaths true`.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

| Measure                  | Shopware 6 |
| ------------------------ | ---------: |
| Index every file         |     6.60 s |
| of which parsing         |     2.21 s |
| Heap after indexing      |     197 MB |
| Parse one file, p99      |    1.13 ms |
| Check every file         |     8.92 s |
| Check one file, p99      |    5.60 ms |
| Hover, p99               |    0.03 ms |
| Completion, p95          |    1.15 ms |
| Completion, p99          |    1.97 ms |
| Completion, slowest      |   16.12 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors** across 12,986 modern PHP 8
  files.
- **7,386 undefined classes:** 7,332 from uninstalled `vendor/doctrine/dbal`
  (Shopware ships two `Doctrine\DBAL\Schema` patch files in `src/`), 45 from
  `Composer\*`, and 9 test-only classes.
- **Other reports:** 8 unused private members (in PHPStan rule test fixtures),
  4 unused imports, 2 too-few-arguments (in `.phpstorm.meta.php` placeholder
  calls), 2 unused variables (in test fixtures), 1 undefined method (in a test
  fixture), and 2,482 deprecated hints.

## Cold indexing optimization (Moodle & Shopware 6)

To cut cold workspace index time on very large codebases (10,000–56,000+ files):

1. **Outline parse mode (`parse(..., outline = true)` / `indexDoc`):** skips
   balanced `{ ... }` function, method, and property-hook bodies during
   background indexing unless the file mentions framework hooks, container
   calls, routes, `casts()`, `getFacadeAccessor()`, `Schema::`, or `->load->`.
2. **Parallel cold indexing (`src/index-worker.ts` -> `out/index-worker.js`):**
   fans out uncached local files (>= 250) across up to 4 `node:worker_threads`
   workers with automatic fallback to the in-process pool.
3. **Single-pass `wordFilterAndLines` and single-open I/O:** computes the
   3-probe word Bloom filter and line-start offsets in one scan over `src`, and
   reads local files through a single `open()` -> `fh.stat()` + `fh.readFile()`
   handle.
4. **Lean closed-file `FileInfo` and `Index.resetCaches()`:** omits eager
   `byStart` maps on closed/cached/stub files (populated lazily on `openDoc`)
   and avoids allocating fresh empty cache maps during bulk `Index.set()`.

Measured on the same desktop (Windows 11, Node 24) against the Shopware 6 and
Moodle clones:

| Project    | Files  | Single-thread baseline | 1 worker (outline + single-open) | 4 workers (`index-worker.js`) | Speedup | Heap after index |
| ---------- | -----: | ---------------------: | -------------------------------: | ----------------------------: | ------: | ---------------: |
| Shopware 6 | 12,986 |                 6.60 s |                           2.49 s |                    **1.31 s** |    5.0x | 197 MB -> 193 MB |
| Moodle     | 56,356 |                26.46 s |                          11.56 s |                    **5.78 s** |    4.6x | 952 MB -> 926 MB |

## Eighth run: TYPO3 CMS

On 2026-12-07 the harness was run over `TYPO3/typo3` at commit `1bb24e34`:
7,298 PHP files, 43.2 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error or compile error.

### Speed and memory

| Measure                  | TYPO3 CMS |
| ------------------------ | --------: |
| Index every file         |    3.77 s |
| Heap after indexing      |    130 MB |
| Parse one file, p99      |   1.28 ms |
| Check every file         |    4.96 s |
| Check one file, p99      |   6.07 ms |
| Hover, p99               |   0.03 ms |
| Completion, p95          |   0.51 ms |
| Completion, p99          |   0.87 ms |
| Completion, slowest      |   7.71 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors** across 7,298 modern PHP 8
  files; all 10,467 sampled completions finished under 7.71 ms (0.87 ms p99).
- **38 undefined classes:** 32 from the uninstalled
  `TYPO3\CMS\Composer\Plugin\*` Composer plugin package and 6 in
  `ExtensionScanner` test fixtures.
- **Other reports:** 22 undefined variables, 8 undefined methods, 2 undefined
  properties, and 1 undefined constant (all in `ExtensionScanner` legacy-code
  test fixtures); 12 too-few-arguments (in `.phpstorm.meta.php` placeholder
  calls); 17 unused variables, 10 unused private members, and 1 unreachable
  statement (all genuine, including `FlexSectionContainer`'s `@todo` unused
  properties and a leftover `$b = 1;` in `Schema/Parser/Parser.php`); and 230
  deprecated hints.

## Ninth run: PrestaShop

On 2026-12-07 the harness was run over `PrestaShop/PrestaShop` at commit
`29e9d56d`: 8,169 PHP files, 29.1 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error or compile error.

### Speed and memory

| Measure                  | PrestaShop |
| ------------------------ | ---------: |
| Index every file         |     4.29 s |
| Heap after indexing      |     114 MB |
| Parse one file, p99      |    1.40 ms |
| Parse one file, slowest  |   14.03 ms |
| Check every file         |     5.08 s |
| Check one file, p99      |    5.77 ms |
| Hover, p99               |    0.04 ms |
| Completion, p95          |    0.61 ms |
| Completion, p99          |    1.00 ms |
| Completion, slowest      |    9.74 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors** across 8,169 PHP files
  spanning legacy global `*Core` classes and modern Symfony CQRS/DDD; every
  single parse (up to 317 KB `classes/Product.php`) and every single sampled
  completion (9,358 queries) finished under 16 ms.
- **218 undefined classes:** 211 are PrestaShop's runtime autoloader proxy
  namespace `PrestaShop\PrestaShop\Adapter\Entity\*` (dynamically aliased to
  global `*Core` classes by `PrestaShopAutoload`), plus 7 from uninstalled
  modules/annotations.
- **Other reports:** 24 unused variables, 3 unused private members, 1
  unreachable `break;` after `die()` in `admin-dev/filemanager/execute.php`,
  1 unused import, and 784 deprecated hints — with 0 `undefined-method`,
  0 `undefined-property`, 0 `undefined-function`, 0 `undefined-variable`, and
  0 `too-few-arguments` across all 8,169 files.

## Tenth run: Joomla! CMS

On 2026-12-07 the harness was run over `joomla/joomla-cms` at commit `ec85369`:
3,313 PHP files, 16.1 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error.

### Speed and memory

| Measure                  | Joomla! CMS |
| ------------------------ | ----------: |
| Index every file         |      1.73 s |
| Heap after indexing      |       58 MB |
| Parse one file, p99      |     1.21 ms |
| Parse one file, slowest  |     9.36 ms |
| Check every file         |      1.88 s |
| Check one file, p99      |     4.48 ms |
| Hover, p99               |     0.04 ms |
| Completion, p95          |     0.22 ms |
| Completion, p99          |     0.37 ms |
| Completion, slowest      |     2.29 ms |

### Findings

- **0 crashes, 0 syntax errors** across 3,313 PHP files; every single parse
  (9.36 ms max) and every single sampled completion (2.29 ms max across 4,772
  queries) finished well under 16 ms.
- **1 compile error (genuine PHP 8.3+ fatal error):**
  `build/psr12/phpcs.joomla.report.php:185` declares `static $replace = null;`
  a second time in the same method (first declared on line 122).
- **1 return-type error (genuine):**
  `tests/Unit/Plugin/Authentication/Ldap/LdapPluginTest.php:378` returns `null`
  from `getIterator(): \Traversable`.
- **4 duplicate array keys (genuine):**
  `tests/Unit/Libraries/Cms/Html/HtmlStringTest.php` lines 150 and 190
  overwrite earlier data-provider entries (acknowledged by `@todo` comments).
- **315 undefined classes & 185 undefined methods:** all in `Joomla\Filesystem\*`
  because Joomla ships legacy wrapper subclasses in-repo while the
  `joomla/filesystem` Composer package lives in uninstalled `vendor/`.
- **Other reports:** 8 unused variables, 2 unused private methods, and 2,649
  deprecated hints.

## Eleventh run: Matomo

On 2026-12-07 the harness was run over `matomo-org/matomo` (`6.x-dev`) at
commit `86c9238`: 3,895 PHP files, 23.5 MB, without `vendor`. On Windows the
clone needs `git config core.longpaths true`.

No file made the engine throw, and no file had a syntax error or compile error.

### Speed and memory

| Measure                  | Matomo  |
| ------------------------ | ------: |
| Index every file         |  2.10 s |
| Heap after indexing      |   82 MB |
| Parse one file, p99      | 1.60 ms |
| Check every file         |  2.69 s |
| Check one file, p99      | 5.82 ms |
| Hover, p99               | 0.03 ms |
| Completion, p95          | 0.31 ms |
| Completion, p99          | 0.52 ms |
| Completion, slowest      | 2.66 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors** across 3,895 PHP files; all
  5,052 sampled completions finished under 2.66 ms (0.52 ms p99).
- **31 undefined classes & 16 undefined functions:** `DI\*` (`php-di/php-di`
  in uninstalled `vendor/`), optional `Piwik\Plugins\CustomVariables\*` /
  `Provider\*` plugins, and 3 intentional `ClassNotFound` test cases in
  `LegacyAutoLoaderTest.php`.
- **1 duplicate array key (genuine):**
  `tests/PHPUnit/Framework/TestDataHelper/LogHelper.php:41–42` defines
  `'config_resolution'` twice back to back.
- **1 argument-type error (intentional test):**
  `tests/PHPUnit/Unit/Period/DayTest.php:25` passes `'Invalid Date'` to
  `new Day()` under `$this->expectException(\TypeError::class)`.
- **Other reports:** 13 unused variables, 8 unused private members, 8
  unreachable statements, and 1,229 deprecated hints.

## Twelfth run: CakePHP

On 2026-12-07 the harness was run over `cakephp/cakephp` at commit `1ef94cb`:
1,741 PHP files, 12.3 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error or compile error.

### Speed and memory

| Measure                  | CakePHP  |
| ------------------------ | -------: |
| Index every file         |   1.05 s |
| Heap after indexing      |    53 MB |
| Parse one file, p99      |  2.54 ms |
| Parse one file, slowest  | 12.25 ms |
| Check every file         |   1.70 s |
| Check one file, p99      | 12.79 ms |
| Hover, p99               |  0.04 ms |
| Completion, p95          |  0.25 ms |
| Completion, p99          |  0.42 ms |
| Completion, slowest      |  3.81 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors** across 1,741 strict-typed
  PHP 8 files; every single parse (up to 334 KB `FormHelperTest.php`) and every
  single sampled completion (2,381 queries) finished well under 16 ms.
- **Only 9 non-deprecated warnings across the entire repository**, all inside
  `tests/`: 5 `undefined-class` (in test fixtures/templates), 2 `unused-import`
  (in `tests/test_app/templates/Pages/home.php`), 1 `undefined-method`
  (`RouterTest.php:3533`), and 1 `argument-type` (`XmlTest.php:259`), plus 91
  deprecated hints. Zero `unused-variable`, `unused-private`, `unreachable`,
  or `duplicate-key` warnings.

## Thirteenth run: GLPI

On 2026-12-07 the harness was run over `glpi-project/glpi` at commit `ac850d9`:
3,408 PHP files, 34.6 MB, without `vendor`.

No file made the engine throw, and no file had a syntax error or compile error.

### Speed and memory

| Measure                  | GLPI     |
| ------------------------ | -------: |
| Index every file         |   2.03 s |
| Heap after indexing      |    85 MB |
| Parse one file, p99      |  2.89 ms |
| Parse one file, slowest  | 19.85 ms |
| Check every file         |   3.59 s |
| Check one file, p99      | 11.39 ms |
| Hover, p99               |  0.04 ms |
| Completion, p95          |  0.25 ms |
| Completion, p99          |  0.37 ms |
| Completion, slowest      |  2.34 ms |

### Findings

- **0 crashes, 0 syntax errors, 0 compile errors** across 3,408 PHP files
  (including 741 KB `.phpstan-baseline.php`, 504 KB `TicketTest.php`, and
  441 KB `CommonITILObject.php`); all 5,607 sampled completions finished under
  2.34 ms (0.37 ms p99).
- **261 undefined classes:** 146 from uninstalled `glpi-project/inventory_format`
  (`Glpi\Inventory\Converter` / `FilesToJSON`), 113 from uninstalled `twig/twig`
  (`Twig\*`), and 2 test references (`tests\units\*`).
- **Other reports:** 4 genuine duplicate array keys in test files
  (`HasRemoteManagementCapacityTest.php:250`, `MonitorTest.php:1193`,
  `OperatingSystemTest.php:171`, `ITILTemplateTest.php:248`), 37 unused
  variables, 5 unused imports, 4 unreachable statements, 1 unused private
  method (`LegacyFileLoadController::getRequest`), and 68 deprecated hints.
