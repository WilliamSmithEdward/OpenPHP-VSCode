<?php

// Declarations of PHP's `zend opcache` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.

namespace
{
    function opcache_reset(): bool {}
    function opcache_get_status(bool $include_scripts = true): array|false {}
    function opcache_compile_file(string $filename): bool {}
    function opcache_invalidate(string $filename, bool $force = false): bool {}
    function opcache_jit_blacklist(\Closure $closure): void {}
    function opcache_get_configuration(): array|false {}
    function opcache_is_script_cached(string $filename): bool {}
    function opcache_is_script_cached_in_file_cache(string $filename): bool {}
}
