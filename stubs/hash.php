<?php

// Declarations of PHP's `hash` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.

namespace
{
    const HASH_HMAC = 1;
    /** @deprecated */
    const MHASH_CRC32 = 0;
    /** @deprecated */
    const MHASH_MD5 = 1;
    /** @deprecated */
    const MHASH_SHA1 = 2;
    /** @deprecated */
    const MHASH_HAVAL256 = 3;
    /** @deprecated */
    const MHASH_RIPEMD160 = 5;
    /** @deprecated */
    const MHASH_TIGER = 7;
    /** @deprecated */
    const MHASH_GOST = 8;
    /** @deprecated */
    const MHASH_CRC32B = 9;
    /** @deprecated */
    const MHASH_HAVAL224 = 10;
    /** @deprecated */
    const MHASH_HAVAL192 = 11;
    /** @deprecated */
    const MHASH_HAVAL160 = 12;
    /** @deprecated */
    const MHASH_HAVAL128 = 13;
    /** @deprecated */
    const MHASH_TIGER128 = 14;
    /** @deprecated */
    const MHASH_TIGER160 = 15;
    /** @deprecated */
    const MHASH_MD4 = 16;
    /** @deprecated */
    const MHASH_SHA256 = 17;
    /** @deprecated */
    const MHASH_ADLER32 = 18;
    /** @deprecated */
    const MHASH_SHA224 = 19;
    /** @deprecated */
    const MHASH_SHA512 = 20;
    /** @deprecated */
    const MHASH_SHA384 = 21;
    /** @deprecated */
    const MHASH_WHIRLPOOL = 22;
    /** @deprecated */
    const MHASH_RIPEMD128 = 23;
    /** @deprecated */
    const MHASH_RIPEMD256 = 24;
    /** @deprecated */
    const MHASH_RIPEMD320 = 25;
    /** @deprecated */
    const MHASH_SNEFRU256 = 27;
    /** @deprecated */
    const MHASH_MD2 = 28;
    /** @deprecated */
    const MHASH_FNV132 = 29;
    /** @deprecated */
    const MHASH_FNV1A32 = 30;
    /** @deprecated */
    const MHASH_FNV164 = 31;
    /** @deprecated */
    const MHASH_FNV1A64 = 32;
    /** @deprecated */
    const MHASH_JOAAT = 33;
    /** @deprecated */
    const MHASH_CRC32C = 34;
    /** @deprecated */
    const MHASH_MURMUR3A = 35;
    /** @deprecated */
    const MHASH_MURMUR3C = 36;
    /** @deprecated */
    const MHASH_MURMUR3F = 37;
    /** @deprecated */
    const MHASH_XXH32 = 38;
    /** @deprecated */
    const MHASH_XXH64 = 39;
    /** @deprecated */
    const MHASH_XXH3 = 40;
    /** @deprecated */
    const MHASH_XXH128 = 41;
    function hash(string $algo, string $data, bool $binary = false, array $options = []): string {}
    function hash_file(string $algo, string $filename, bool $binary = false, array $options = []): string|false {}
    function hash_hmac(string $algo, string $data, string $key, bool $binary = false): string {}
    function hash_hmac_file(string $algo, string $filename, string $key, bool $binary = false): string|false {}
    function hash_init(string $algo, int $flags = 0, string $key = '', array $options = []): \HashContext {}
    function hash_update(\HashContext $context, string $data): true {}
    function hash_update_stream(\HashContext $context, $stream, int $length = -1): int {}
    function hash_update_file(\HashContext $context, string $filename, $stream_context = null): bool {}
    function hash_final(\HashContext $context, bool $binary = false): string {}
    function hash_copy(\HashContext $context): \HashContext {}
    function hash_algos(): array {}
    function hash_hmac_algos(): array {}
    function hash_pbkdf2(string $algo, string $password, string $salt, int $iterations, int $length = 0, bool $binary = false, array $options = []): string {}
    function hash_equals(string $known_string, string $user_string): bool {}
    function hash_hkdf(string $algo, string $key, int $length = 0, string $info = '', string $salt = ''): string {}
    /** @deprecated */
    function mhash_get_block_size(int $algo): int|false {}
    /** @deprecated */
    function mhash_get_hash_name(int $algo): string|false {}
    /** @deprecated */
    function mhash_keygen_s2k(int $algo, string $password, string $salt, int $length): string|false {}
    /** @deprecated */
    function mhash_count(): int {}
    /** @deprecated */
    function mhash(int $algo, string $data, ?string $key = null): string|false {}
    final class HashContext
    {
        private function __construct() {}
        public function __serialize(): array {}
        public function __unserialize(array $data): void {}
        public function __debugInfo(): array {}
    }
}
