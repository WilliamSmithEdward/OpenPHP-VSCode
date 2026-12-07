<?php

// Declarations of PHP's `zend opcache` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Resets the contents of the opcode cache
     *
     * @return bool Returns true if the opcode cache was reset, or false if the opcode cache is disabled or the restart is pending or in progress (see opcache_get_status()).
     */
    function opcache_reset(): bool {}
    /**
     * Get status information about the cache
     *
     * @param bool $include_scripts Include script specific state information
     * @return array|false Returns an array of information, optionally containing script specific state information, or false on failure.
     */
    function opcache_get_status(bool $include_scripts = true): array|false {}
    /**
     * Compiles and caches a PHP script without executing it
     *
     * @param string $filename The path to the PHP script to be compiled.
     * @return bool Returns true if $filename was compiled successfully or false on failure.
     */
    function opcache_compile_file(string $filename): bool {}
    /**
     * Invalidates a cached script
     *
     * @param string $filename The path to the script being invalidated.
     * @param bool $force If set to true, the script will be invalidated regardless of whether invalidation is necessary.
     * @return bool Returns true if the opcode cache for $filename was invalidated or if there was nothing to invalidate, or false if the opcode cache is disabled.
     */
    function opcache_invalidate(string $filename, bool $force = false): bool {}
    /**
     * Blacklists a function from being JIT compiled
     *
     * @param \Closure $closure The function to blacklist, represented as a first class callable. It is also possible to pass an anonymous function, in which case the anonymous function itself is blacklisted.
     */
    function opcache_jit_blacklist(\Closure $closure): void {}
    /**
     * Get configuration information about the cache
     *
     * @return array|false Returns an array of information, including ini, blacklist and version
     */
    function opcache_get_configuration(): array|false {}
    /**
     * Tells whether a script is cached in OPCache
     *
     * @param string $filename The path to the PHP script to be checked.
     * @return bool Returns true if $filename is cached in OPCache in-memory cache, false otherwise.
     */
    function opcache_is_script_cached(string $filename): bool {}
    /**
     * Tells whether a script is cached in OPCache file cache
     *
     * @param string $filename The path to the PHP script to be checked.
     * @return bool Returns true if $filename is cached in OPCache, false otherwise.
     */
    function opcache_is_script_cached_in_file_cache(string $filename): bool {}
}
