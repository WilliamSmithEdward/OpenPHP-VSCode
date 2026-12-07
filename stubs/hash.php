<?php

// Declarations of PHP's `hash` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Optional flag for hash_init(). Indicates that the HMAC digest-keying algorithm should be applied to the current hashing context.
     */
    const HASH_HMAC = 1;
    /**
     * The CRC32 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_CRC32 = 0;
    /**
     * The MD5 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_MD5 = 1;
    /**
     * The SHA-1 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_SHA1 = 2;
    /**
     * The HAVAL algorithm with a 256-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_HAVAL256 = 3;
    /**
     * The RIPEMD-160 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_RIPEMD160 = 5;
    /**
     * The Tiger algorithm with a 192-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_TIGER = 7;
    /**
     * The GOST algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_GOST = 8;
    /**
     * The CRC32B algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_CRC32B = 9;
    /**
     * The HAVAL algorithm with a 224-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_HAVAL224 = 10;
    /**
     * The HAVAL algorithm with a 192-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_HAVAL192 = 11;
    /**
     * The HAVAL algorithm with a 160-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_HAVAL160 = 12;
    /**
     * The HAVAL algorithm with a 128-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_HAVAL128 = 13;
    /**
     * The Tiger algorithm with a 128-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_TIGER128 = 14;
    /**
     * The Tiger algorithm with a 160-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_TIGER160 = 15;
    /**
     * The MD4 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_MD4 = 16;
    /**
     * The SHA-256 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_SHA256 = 17;
    /**
     * The Adler-32 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_ADLER32 = 18;
    /**
     * The SHA-224 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_SHA224 = 19;
    /**
     * The SHA-512 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_SHA512 = 20;
    /**
     * The SHA-384 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_SHA384 = 21;
    /**
     * The Whirlpool algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_WHIRLPOOL = 22;
    /**
     * The RIPEMD-128 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_RIPEMD128 = 23;
    /**
     * The RIPEMD-256 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_RIPEMD256 = 24;
    /**
     * The RIPEMD-320 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_RIPEMD320 = 25;
    /**
     * The Snefru algorithm with a 256-bit result, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_SNEFRU256 = 27;
    /**
     * The MD2 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_MD2 = 28;
    /**
     * The 32-bit FNV-1 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_FNV132 = 29;
    /**
     * The 32-bit FNV-1a algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_FNV1A32 = 30;
    /**
     * The 64-bit FNV-1 algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_FNV164 = 31;
    /**
     * The 64-bit FNV-1a algorithm, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_FNV1A64 = 32;
    /**
     * The one-at-a-time algorithm of Bob Jenkins, for the deprecated mhash functions.
     *
     * @deprecated
     */
    const MHASH_JOAAT = 33;
    /**
     * Available as of PHP 7.4.0.
     *
     * @deprecated
     */
    const MHASH_CRC32C = 34;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_MURMUR3A = 35;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_MURMUR3C = 36;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_MURMUR3F = 37;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_XXH32 = 38;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_XXH64 = 39;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_XXH3 = 40;
    /**
     * Available as of PHP 8.1.0.
     *
     * @deprecated
     */
    const MHASH_XXH128 = 41;
    /**
     * Generate a hash value (message digest)
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_algos().
     * @param string $data Message to be hashed.
     * @param bool $binary When set to true, outputs raw binary data. false outputs lowercase hexits.
     * @param array $options An array of options for the various hashing algorithms:
     * @return string Returns a string containing the calculated message digest as lowercase hexits unless $binary is set to true in which case the raw binary representation of the message digest is returned.
     */
    function hash(string $algo, string $data, bool $binary = false, array $options = []): string {}
    /**
     * Generate a hash value using the contents of a given file
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_algos().
     * @param string $filename URL describing location of file to be hashed; Supports fopen() wrappers.
     * @param bool $binary When set to true, outputs raw binary data. false outputs lowercase hexits.
     * @param array $options An array of options for the various hashing algorithms:
     * @return string|false Returns a string containing the calculated message digest as lowercase hexits unless $binary is set to true in which case the raw binary representation of the message digest is returned, or false on failure.
     */
    function hash_file(string $algo, string $filename, bool $binary = false, array $options = []): string|false {}
    /**
     * Generate a keyed hash value using the HMAC method
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_hmac_algos().
     * @param string $data Message to be hashed.
     * @param string $key Shared secret key used for generating the HMAC variant of the message digest.
     * @param bool $binary When set to true, outputs raw binary data. false outputs lowercase hexits.
     * @return string Returns a string containing the calculated message digest as lowercase hexits unless $binary is set to true in which case the raw binary representation of the message digest is returned.
     */
    function hash_hmac(string $algo, string $data, string $key, bool $binary = false): string {}
    /**
     * Generate a keyed hash value using the HMAC method and the contents of a given file
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_hmac_algos().
     * @param string $filename URL describing location of file to be hashed; Supports fopen wrappers.
     * @param string $key Shared secret key used for generating the HMAC variant of the message digest.
     * @param bool $binary When set to true, outputs raw binary data. false outputs lowercase hexits.
     * @return string|false Returns a string containing the calculated message digest as lowercase hexits unless $binary is set to true in which case the raw binary representation of the message digest is returned. Returns false if the file $filename cannot be read.
     */
    function hash_hmac_file(string $algo, string $filename, string $key, bool $binary = false): string|false {}
    /**
     * Initialize an incremental hashing context
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_algos().
     * @param int $flags Optional settings for hash generation, currently supports only one option: HASH_HMAC. When specified, the $key must be specified.
     * @param string $key When HASH_HMAC is specified for $flags, a shared secret key to be used with the HMAC hashing method must be supplied in this parameter.
     * @param array $options An array of options for the various hashing algorithms:
     * @return \HashContext Returns a Hashing Context for use with hash_update(), hash_update_stream(), hash_update_file(), and hash_final().
     */
    function hash_init(string $algo, int $flags = 0, string $key = '', array $options = []): \HashContext {}
    /**
     * Pump data into an active hashing context
     *
     * @param \HashContext $context Hashing context returned by hash_init().
     * @param string $data Message to be included in the hash digest.
     * @return true Always returns true.
     */
    function hash_update(\HashContext $context, string $data): true {}
    /**
     * Pump data into an active hashing context from an open stream
     *
     * @param \HashContext $context Hashing context returned by hash_init().
     * @param mixed $stream Open file handle as returned by any stream creation function.
     * @param int $length Maximum number of characters to copy from $stream into the hashing context.
     * @return int Actual number of bytes added to the hashing context from $stream.
     */
    function hash_update_stream(\HashContext $context, $stream, int $length = -1): int {}
    /**
     * Pump data into an active hashing context from a file
     *
     * @param \HashContext $context Hashing context returned by hash_init().
     * @param string $filename URL describing location of file to be hashed; Supports fopen() wrappers.
     * @param mixed $stream_context Stream context as returned by stream_context_create().
     * @return bool Returns true on success or false on failure.
     */
    function hash_update_file(\HashContext $context, string $filename, $stream_context = null): bool {}
    /**
     * Finalize an incremental hash and return resulting digest
     *
     * @param \HashContext $context Hashing context returned by hash_init().
     * @param bool $binary When set to true, outputs raw binary data. false outputs lowercase hexits.
     * @return string Returns a string containing the calculated message digest as lowercase hexits unless $binary is set to true in which case the raw binary representation of the message digest is returned.
     */
    function hash_final(\HashContext $context, bool $binary = false): string {}
    /**
     * Copy hashing context
     *
     * @param \HashContext $context Hashing context returned by hash_init().
     * @return \HashContext Returns a copy of Hashing Context.
     */
    function hash_copy(\HashContext $context): \HashContext {}
    /**
     * Return a list of registered hashing algorithms
     *
     * @return array Returns a numerically indexed array containing the list of supported hashing algorithms.
     */
    function hash_algos(): array {}
    /**
     * Return a list of registered hashing algorithms suitable for hash_hmac
     *
     * @return array Returns a numerically indexed array containing the list of supported hashing algorithms suitable for hash_hmac().
     */
    function hash_hmac_algos(): array {}
    /**
     * Generate a PBKDF2 key derivation of a supplied password
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_hmac_algos().
     * @param string $password The password to use for the derivation.
     * @param string $salt The salt to use for the derivation. This value should be generated randomly.
     * @param int $iterations The number of internal iterations to perform for the derivation.
     * @param int $length The length of the output string. If $binary is true this corresponds to the byte-length of the derived key, if $binary is false this corresponds to twice the byte-length of the derived key (as every byte of the key is returned as two hexits).
     * @param bool $binary When set to true, outputs raw binary data. false outputs lowercase hexits.
     * @param array $options Ignored, as not applicable to any HMACs.
     * @return string Returns a string containing the derived key as lowercase hexits unless $binary is set to true in which case the raw binary representation of the derived key is returned.
     */
    function hash_pbkdf2(string $algo, string $password, string $salt, int $iterations, int $length = 0, bool $binary = false, array $options = []): string {}
    /**
     * Timing attack safe string comparison
     *
     * @param string $known_string The known string that must be kept secret.
     * @param string $user_string The user-supplied string to compare against.
     * @return bool Returns true when the two strings are equal, false otherwise.
     */
    function hash_equals(string $known_string, string $user_string): bool {}
    /**
     * Generate a HKDF key derivation of a supplied key input
     *
     * @param string $algo Name of selected hashing algorithm (e.g. "sha256"). For a list of supported algorithms see hash_hmac_algos().
     * @param string $key Input keying material (raw binary). Cannot be empty.
     * @param int $length Desired output length in bytes. Cannot be greater than 255 times the chosen hash function size.
     * @param string $info Application/context-specific info string.
     * @param string $salt Salt to use during derivation.
     * @return string Returns a string containing a raw binary representation of the derived key (also known as output keying material - OKM).
     */
    function hash_hkdf(string $algo, string $key, int $length = 0, string $info = '', string $salt = ''): string {}
    /**
     * Gets the block size of the specified hash
     *
     * @param int $algo The hash ID. One of the MHASH_hashname constants.
     * @return int|false Returns the size in bytes or false, if the $algo does not exist.
     * @deprecated
     */
    function mhash_get_block_size(int $algo): int|false {}
    /**
     * Gets the name of the specified hash
     *
     * @param int $algo The hash ID. One of the MHASH_hashname constants.
     * @return string|false Returns the name of the hash or false, if the hash does not exist.
     * @deprecated
     */
    function mhash_get_hash_name(int $algo): string|false {}
    /**
     * Generates a key
     *
     * @param int $algo The hash ID used to create the key. One of the MHASH_hashname constants.
     * @param string $password An user supplied password.
     * @param string $salt Must be different and random enough for every key you generate in order to create different keys. Because $salt must be known when you check the keys, it is a good idea to append the key to it. Salt has a fixed length of 8 bytes and will be padded with zeros if you supply less bytes.
     * @param int $length The key length, in bytes.
     * @return string|false Returns the generated key as a string, or false on error.
     * @deprecated
     */
    function mhash_keygen_s2k(int $algo, string $password, string $salt, int $length): string|false {}
    /**
     * Gets the highest available hash ID
     *
     * @return int Returns the highest available hash ID. Hashes are numbered from 0 to this hash ID.
     * @deprecated
     */
    function mhash_count(): int {}
    /**
     * Computes hash
     *
     * @param int $algo The hash ID. One of the MHASH_hashname constants.
     * @param string $data The user input, as a string.
     * @param ?string $key If specified, the function will return the resulting HMAC instead. HMAC is keyed hashing for message authentication, or simply a message digest that depends on the specified key. Not all algorithms supported in mhash can be used in HMAC mode.
     * @return string|false Returns the resulting hash (also called digest) or HMAC as a string, or false on error.
     * @deprecated
     */
    function mhash(int $algo, string $data, ?string $key = null): string|false {}
    /**
     * The state of a hash that is computed in steps, as hash_init() returns it.
     */
    final class HashContext
    {
        /**
         * Private constructor to disallow direct instantiation
         */
        private function __construct() {}
        /**
         * Serializes the HashContext object
         *
         * @return array No value is returned.
         */
        public function __serialize(): array {}
        /**
         * Deserializes the $data parameter into a HashContext object
         *
         * @param array $data The value being deserialized.
         */
        public function __unserialize(array $data): void {}
        /**
         * Returns debugging information about the hashing context
         *
         * @return array Returns an associative array of debugging information. It contains an algo key holding the name of the hashing algorithm in use by the context.
         */
        public function __debugInfo(): array {}
    }
}
