# Open-source corpus review summary

OpenPHP's parser, analyzer, type inference, checks, hover, and completion have been run across **fifteen major open-source PHP codebases** totaling **163,598 PHP files (868.8 MB)** with **0 crashes** and **0 syntax errors**. Full per-run details, command lines, and sampled reports live in [corpus-runs.md](corpus-runs.md).

## Projects reviewed

| Project | Repository & Commit | PHP files | Size | Index time | Heap | Parse p99 | Check p99 | Hover p99 | Completion p99 | Crashes / Syntax errors | Status |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **Laravel** | `laravel/framework` (`6499ba1`) | 3,213 | 18.4 MB | 0.90 s | 79 MB | 2.0 ms | 9.0 ms | 0.04 ms | 1.0 ms | 0 / 0 | Complete (PR #15) |
| **Symfony** | `symfony/symfony` (`624e3e50`) | 13,292 | 80.7 MB | 3.64 s | 173 MB | 2.0 ms | 5.8 ms | 0.03 ms | 2.1 ms | 0 / 0 | Complete (PR #15) |
| **WordPress** | `WordPress/WordPress` (`3b075b6`) | 2,072 | 23.0 MB | 0.72 s | 68 MB | 3.3 ms | 10.5 ms | 0.04 ms | 0.7 ms | 0 / 0 | Complete (PR #15, PR #27) |
| **Magento 2** | `magento/magento2` (`20994ef8`) | 25,651 | 98.1 MB | 11.7–15.4 s | 324 MB | 0.8–1.1 ms | 3.9–4.5 ms | 0.05 ms | 6.3 ms | 0 / 0 | Complete (PR #16, PR #17, PR #28, PR #30) |
| **Drupal core** | `drupal/drupal` (`bb7ec013`) | 10,429 | 44.8 MB | 2.35 s | 154 MB | 0.87 ms | 4.47 ms | 0.03 ms | 1.68 ms | 0 / 0 | Complete (PR #31) |
| **MediaWiki** | `wikimedia/mediawiki` (`5c9ad4e`) | 5,727 | 37.0 MB | 3.21 s | 123 MB | 2.13 ms | 8.13 ms | 0.03 ms | 1.07 ms | 0 / 0 | Complete (PR #32) |
| **Nextcloud Server** | `nextcloud/server` (`79791b6`) | 6,050 | 28.1 MB | 3.27 s | 115 MB | 1.54 ms | 8.38 ms | 0.04 ms | 1.00 ms | 0 / 0 | Complete (PR #35) |
| **Moodle** | `moodle/moodle` (`5e5637930`) | 56,354 | 321.5 MB | 26.46 s | 952 MB | 1.63 ms | 4.61 ms | 0.02 ms | 0.83 ms | 0 / 0 | Complete (PR #36) |
| **Shopware 6** | `shopware/shopware` (`ec5e0f18`) | 12,986 | 57.7 MB | 6.60 s | 197 MB | 1.13 ms | 5.60 ms | 0.03 ms | 1.97 ms | 0 / 0 | Complete (PR #37) |
| **TYPO3 CMS** | `TYPO3/typo3` (`1bb24e34`) | 7,298 | 43.2 MB | 3.77 s | 130 MB | 1.28 ms | 6.07 ms | 0.03 ms | 0.87 ms | 0 / 0 | Complete (PR #39) |
| **PrestaShop** | `PrestaShop/PrestaShop` (`29e9d56d`) | 8,169 | 29.1 MB | 4.29 s | 114 MB | 1.40 ms | 5.77 ms | 0.04 ms | 1.00 ms | 0 / 0 | Complete (PR #40) |
| **Joomla! CMS** | `joomla/joomla-cms` (`ec85369`) | 3,313 | 16.1 MB | 1.73 s | 58 MB | 1.21 ms | 4.48 ms | 0.04 ms | 0.37 ms | 0 / 0 | Complete (PR #41) |
| **Matomo** | `matomo-org/matomo` (`86c9238`) | 3,895 | 23.5 MB | 2.10 s | 82 MB | 1.60 ms | 5.82 ms | 0.03 ms | 0.52 ms | 0 / 0 | Complete (PR #42) |
| **CakePHP** | `cakephp/cakephp` (`1ef94cb`) | 1,741 | 12.3 MB | 1.05 s | 53 MB | 2.54 ms | 12.79 ms | 0.04 ms | 0.42 ms | 0 / 0 | Complete (PR #43) |
| **GLPI** | `glpi-project/glpi` (`ac850d9`) | 3,408 | 34.6 MB | 2.03 s | 85 MB | 2.89 ms | 11.39 ms | 0.04 ms | 0.37 ms | 0 / 0 | Complete |
| **Total** | **15 projects** | **163,598** | **868.8 MB** | — | — | **0.8–3.3 ms** | **3.9–12.8 ms** | **0.02–0.05 ms** | **0.37–6.3 ms** | **0 / 0** | **All complete** |

*Note: All runs were performed on shallow clones without `vendor/` installed. Drupal core, MediaWiki, Nextcloud Server, Moodle, and Shopware 6 were run after the hot-path engine optimizations in PR #23 and PR #25.*

## Key improvements driven by these runs

- **Laravel, Symfony & WordPress (PR #15, PR #27):**
  - Fixed false positives on Blade templates ending in a directive, CSS `@media` rules in `<style>`, `@mixin` abstract methods, `$this->method()` inside closures, superglobals, `function::class`, and PHP-version-gated `Pdo\Mysql`.
  - Sped up variable-chain checking by 2–3x.
  - Added dynamic WordPress hook matching (`do_action("save_post_{$type}")`), raised default `openphp.index.maxFileSize` to 10 MB for Composer stub packages (`php-stubs/wordpress-stubs`), and added `openphp.index.include` for external core directories.
- **Magento 2 (PR #16, PR #17, PR #28, PR #30):**
  - Eliminated 7,098 false undefined-class reports on generated suffixes (`Factory`, `Proxy`, `Interceptor`, `ExtensionInterface`, `SearchResults`, etc.) and fixed namespace-shadowed built-in function argument checks.
  - Synthesized typed `Factory::create()`, `Proxy`, `Interceptor`, `SearchResults::getItems()`/`setItems()`, and `extension_attributes.xml` getters/setters, plus `*Factory` completion.
  - Indexed `di.xml` `<virtualType>`, `<preference>`, and `<plugin>` (`before*`/`after*`/`around*`) and `events.xml` observers alongside `->dispatch()`.
- **Drupal core (PR #31):**
  - Fixed 3-segment Composer package root detection (`Symfony\Component\*`, `Symfony\Bridge\*`, `Symfony\Bundle\*`, `Symfony\Contracts\*`, `Google\Cloud\*`) in `Index.declaresNamespace()`, eliminating 6,387 false `undefined-class` and 7 false `undefined-function` warnings caused by a single `Symfony\Component\ExpressionLanguage` test stub.
- **MediaWiki (PR #32):**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 5,727 files; all non-`vendor` diagnostics were genuine (including 5 duplicate array keys in `ZhConversion.php`).
- **Nextcloud Server (PR #35):**
  - Verified 0 crashes and 0 syntax errors across 6,050 modern strict-typed PHP 8 files (only 12 `undefined-class` warnings across the entire repo).
  - Skipped the throwaway variable `$_` in `unused-variable`.
- **Moodle (PR #36):**
  - Stress-tested at 56,354 PHP files (321.5 MB) with 0 crashes and 0 syntax errors.
  - Added top-level namespace buckets (`Index.eachRoot`) for qualified completion and switched `@throws` completion to `Index.descendants('Throwable')`, cutting completion p99 on Moodle from **3.89 ms to 0.83 ms** (4.7x faster).
- **Shopware 6 (PR #37):**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 12,986 modern PHP 8 files (57.7 MB), with 1.97 ms p99 completion and 0.03 ms p99 hover.
- **Cold indexing optimization (Moodle & Shopware 6, PR #38):**
  - Added outline parse mode (`indexDoc`), `node:worker_threads` parallel cold indexing (`out/index-worker.js`), single-pass `wordFilterAndLines` + single-open `fh.stat()`/`fh.readFile()`, and lazy `byStart` on closed files + lean `Index.resetCaches()`.
  - Cut cold workspace indexing on **Shopware 6** (12,986 files) from **6.60 s to 1.31 s** (5.0x faster; 197 MB -> 193 MB heap) and on **Moodle** (56,356 files) from **26.46 s to 5.78 s** (4.6x faster; 952 MB -> 926 MB heap).
- **TYPO3 CMS (PR #39):**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 7,298 PHP 8 files (43.2 MB), with 0.87 ms p99 completion (7.71 ms max across 10,467 queries) and 0.03 ms p99 hover. Every non-fixture warning inspected (`unused-private` in `FlexSectionContainer`, `unused-variable` in `Parser` and `TreeController`, `unreachable` in `updateIsoDatabase`) was genuine.
- **PrestaShop (PR #40):**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 8,169 PHP files (29.1 MB) spanning legacy global `*Core` classes and modern Symfony CQRS/DDD, with 1.00 ms p99 completion (9.74 ms max across 9,358 queries) and 0.04 ms p99 hover. Zero false positives; 211 of 218 `undefined-class` warnings are PrestaShop's runtime-aliased `PrestaShop\PrestaShop\Adapter\Entity\*` proxy namespace.
- **Joomla! CMS (PR #41):**
  - Verified 0 crashes and 0 syntax errors across 3,313 PHP files (16.1 MB), with 0.37 ms p99 completion (2.29 ms max across 4,772 queries) and 0.04 ms p99 hover. Caught real issues in Joomla's source: a PHP 8.3+ duplicate `static $replace` compile error in `build/psr12/phpcs.joomla.report.php` and a `return null` from a `: \Traversable` mock in `LdapPluginTest.php` (submitted upstream in `joomla/joomla-cms#49040`), plus 4 duplicate test-case array keys in `HtmlStringTest.php`.
- **Matomo (PR #42):**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 3,895 PHP files (23.5 MB), with 0.52 ms p99 completion (2.66 ms max across 5,052 queries) and 0.03 ms p99 hover. Zero false positives; caught a duplicate `'config_resolution'` array key in `LogHelper.php` and genuine unused variables/private members.
- **CakePHP (PR #43):**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 1,741 strict-typed PHP 8 files (12.3 MB), with 0.42 ms p99 completion (3.81 ms max across 2,381 queries), 0.04 ms p99 hover, and only 9 non-deprecated warnings across the entire repo (all in `tests/`).
- **GLPI:**
  - Verified 0 crashes, 0 syntax errors, and 0 compile errors across 3,408 PHP files (34.6 MB, including 441 KB `CommonITILObject.php` and 741 KB `.phpstan-baseline.php`), with 0.37 ms p99 completion (2.34 ms max across 5,607 queries) and 0.04 ms p99 hover. Zero false positives; caught 4 genuine duplicate array keys in tests, 37 unused variables, 4 unreachable statements, and 1 unused private method.
