<?php

// Declarations of PHP's `random` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Indicates that the correct Mt19937 (Mersenne Twister) implementation will be used by the algorithm, when creating a Random\Engine\Mt19937 instance using Random\Engine\Mt19937::__construct() or seeding the global Mersenne Twister with mt_srand().
     */
    const MT_RAND_MT19937 = 0;
    /**
     * Indicates that an incorrect Mersenne Twister implementation will be used by the algorithm, when creating a Random\Engine\Mt19937 instance using Random\Engine\Mt19937::__construct() or seeding the global Mersenne Twister with mt_srand().
     *
     * @deprecated
     */
    const MT_RAND_PHP = 1;
    /**
     * Combined linear congruential generator
     *
     * @return float A pseudo random float value between 0.0 and 1.0, inclusive.
     * @deprecated
     */
    function lcg_value(): float {}
    /**
     * Seeds the Mersenne Twister Random Number Generator
     *
     * @param ?int $seed Fills the state with values generated with a linear congruential generator that was seeded with $seed interpreted as an unsigned 32 bit integer.
     * @param int $mode Use one of the following constants to specify the implementation of the algorithm to use.
     */
    function mt_srand(?int $seed = null, int $mode = MT_RAND_MT19937): void {}
    /**
     * Seed the random number generator
     *
     * @param ?int $seed Fills the state with values generated with a linear congruential generator that was seeded with $seed interpreted as an unsigned 32 bit integer.
     */
    function srand(?int $seed = null, int $mode = MT_RAND_MT19937): void {}
    /**
     * Generate a random integer
     *
     * @param int $min The lowest value to return (default: 0)
     * @param int $max The highest value to return (default: getrandmax())
     * @return int A pseudo random value between $min (or 0) and $max (or getrandmax(), inclusive).
     */
    function rand(int $min = null, int $max = null): int {}
    /**
     * Generate a random value via the Mersenne Twister Random Number Generator
     *
     * @param int $min Optional lowest value to be returned (default: 0)
     * @param int $max Optional highest value to be returned (default: mt_getrandmax())
     * @return int A random integer value between $min (or 0) and $max (or mt_getrandmax(), inclusive).
     */
    function mt_rand(int $min = null, int $max = null): int {}
    /**
     * Show largest possible random value
     *
     * @return int Returns the maximum random value returned by a call to mt_rand() without arguments, which is the maximum value that can be used for its $max parameter without the result being scaled up (and therefore less random).
     */
    function mt_getrandmax(): int {}
    /**
     * Show largest possible random value
     *
     * @return int The largest possible random value returned by rand()
     */
    function getrandmax(): int {}
    /**
     * Get cryptographically secure random bytes
     *
     * @param int $length The length of the random string that should be returned in bytes; must be 1 or greater.
     * @return string A string containing the requested number of cryptographically secure random bytes.
     */
    function random_bytes(int $length): string {}
    /**
     * Get a cryptographically secure, uniformly selected integer
     *
     * @param int $min The lowest value to be returned.
     * @param int $max The highest value to be returned.
     * @return int A cryptographically secure, uniformly selected integer from the closed interval [$min, $max]. Both $min and $max are possible return values.
     */
    function random_int(int $min, int $max): int {}
}

namespace Random
{
    /**
     * A Random\Engine provides a low-level source of randomness by returning random bytes that are consumed by high-level APIs to perform their operations. The Random\Engine interface allows swapping out the algorithm used to generate randomness, because each algorithm makes different tradeoffs to fit specific use-cases.
     */
    interface Engine
    {
        /**
         * Generates randomness
         *
         * @return string A non-empty string containing random bytes.
         */
        public function generate(): string;
    }
    /**
     * A marker interface indicating that the Random\Engine returns cryptographically secure randomness.
     */
    interface CryptoSafeEngine extends \Random\Engine {}
    /**
     * The base class for Errors that occur during generation or use of randomness.
     */
    class RandomError extends \Error {}
    /**
     * Indicates that the used Random\Engine is broken, e.g. because it is severely biased.
     */
    class BrokenRandomEngineError extends \Random\RandomError {}
    /**
     * The base class for Exceptions that occur during generation or use of randomness.
     */
    class RandomException extends \Exception {}
    /**
     * Provides a high-level API to the randomness provided by an Random\Engine.
     */
    final class Randomizer
    {
        /**
         * The low-level source of randomness for the Random\Randomizer’s methods.
         */
        public readonly \Random\Engine $engine;
        /**
         * Constructs a new Randomizer
         *
         * @param ?\Random\Engine $engine The Random\Engine to use to generate randomness.
         */
        public function __construct(?\Random\Engine $engine = null) {}
        /**
         * Get a positive integer
         *
         * @return int A positive integer between 0 and a maximum value depending on the number of bytes returned from Random\Engine::generate(). The exact maximum can be calculated as 2$engine_bytes * 8 - 1 - 1.
         */
        public function nextInt(): int {}
        /**
         * Get a float from the right-open interval [0.0, 1.0)
         *
         * @return float A uniformly selected, equidistributed float from the right-open (IntervalBoundary::ClosedOpen) interval [0.0, 1.0). 0.0 is a possible return value, 1.0 is not.
         */
        public function nextFloat(): float {}
        /**
         * Get a uniformly selected float
         *
         * @param float $min The lower bound of the interval.
         * @param float $max The upper bound of the interval.
         * @param \Random\IntervalBoundary $boundary Specifies whether the interval boundaries are possible return values.
         * @return float A uniformly selected, equidistributed float from the interval specified by $min, $max, and $boundary. Whether $min and $max are possible return values depends on the value of $boundary.
         */
        public function getFloat(float $min, float $max, \Random\IntervalBoundary $boundary = \Random\IntervalBoundary::ClosedOpen): float {}
        /**
         * Get a uniformly selected integer
         *
         * @param int $min The lowest value to be returned.
         * @param int $max The highest value to be returned.
         * @return int A uniformly selected integer from the closed interval [$min, $max]. Both $min and $max are possible return values.
         */
        public function getInt(int $min, int $max): int {}
        /**
         * Get random bytes
         *
         * @param int $length The length of the random string that should be returned in bytes; must be 1 or greater.
         * @return string A string containing the requested number of random bytes.
         */
        public function getBytes(int $length): string {}
        /**
         * Get random bytes from a source string
         *
         * @param string $string The string from which the returned bytes are selected.
         * @param int $length The length of the random string that should be returned in bytes; must be 1 or greater.
         * @return string A string containing the requested number of random bytes taken from the input $string.
         */
        public function getBytesFromString(string $string, int $length): string {}
        /**
         * Get a permutation of an array
         *
         * @param array $array The array whose values are shuffled.
         * @return array A permutation of the values of $array.
         */
        public function shuffleArray(array $array): array {}
        /**
         * Get a byte-wise permutation of a string
         *
         * @param string $bytes The string whose bytes are shuffled.
         * @return string A permutation of the bytes of $bytes.
         */
        public function shuffleBytes(string $bytes): string {}
        /**
         * Select random array keys
         *
         * @param array $array The array whose array keys are selected.
         * @param int $num The number of array keys to return; must be between 1 and the number of elements in $array.
         * @return array An array containing $num distinct array keys of $array.
         */
        public function pickArrayKeys(array $array, int $num): array {}
        /**
         * Serializes the Randomizer object
         */
        public function __serialize(): array {}
        /**
         * Deserializes the $data parameter into a Randomizer object
         */
        public function __unserialize(array $data): void {}
    }
    /**
     * The Random\IntervalBoundary enum specifies whether an interval includes the boundary values within the set of values lying in the interval.
     */
    enum IntervalBoundary
    {
        /**
         * A right-open interval. The lower boundary is included in the interval, the upper boundary is not.
         */
        case ClosedOpen;
        /**
         * A closed interval. Both boundary values are included in the interval.
         */
        case ClosedClosed;
        /**
         * A left-open interval. The upper boundary is included in the interval, the lower boundary is not.
         */
        case OpenClosed;
        /**
         * An open interval. Neither boundary value is included in the interval.
         */
        case OpenOpen;
        /**
         * Generates a list of cases on an enum
         *
         * @return array An array of all defined cases of this enumeration, in order of declaration.
         */
        public static function cases(): array {}
    }
}

namespace Random\Engine
{
    /**
     * Implements the Mt19937 (“Mersenne Twister”) algorithm.
     */
    final class Mt19937 implements \Random\Engine
    {
        /**
         * Constructs a new Mt19937 engine
         *
         * @param ?int $seed Fills the state with values generated with a linear congruential generator that was seeded with $seed interpreted as an unsigned 32 bit integer.
         * @param int $mode Use one of the following constants to specify the implementation of the algorithm to use.
         */
        public function __construct(?int $seed = null, int $mode = MT_RAND_MT19937) {}
        /**
         * Generate 32 bits of randomness
         *
         * @return string A string representing an unsigned 32 bit integer in little-endian order.
         */
        public function generate(): string {}
        /**
         * Serializes the Mt19937 object
         */
        public function __serialize(): array {}
        /**
         * Deserializes the $data parameter into a Mt19937 object
         */
        public function __unserialize(array $data): void {}
        /**
         * Returns the internal state of the engine
         */
        public function __debugInfo(): array {}
    }
    /**
     * Implements a Permuted congruential generator (PCG) with 128 bits of state, XSL and RR output transformations, and 64 bits of output.
     */
    final class PcgOneseq128XslRr64 implements \Random\Engine
    {
        /**
         * Constructs a new PCG Oneseq 128 XSL RR 64 engine
         *
         * @param string|int|null $seed How the internal 128 bit (16 byte) state consisting of one unsigned 128 bit integer is seeded depends on the type used as the $seed.
         */
        public function __construct(string|int|null $seed = null) {}
        /**
         * Generate 64 bits of randomness
         *
         * @return string A string representing an unsigned 64 bit integer in little-endian order.
         */
        public function generate(): string {}
        /**
         * Efficiently move the engine ahead multiple steps
         *
         * @param int $advance The number of steps to move ahead; must be 0 or greater.
         */
        public function jump(int $advance): void {}
        /**
         * Serializes the PcgOneseq128XslRr64 object
         */
        public function __serialize(): array {}
        /**
         * Deserializes the $data parameter into a PcgOneseq128XslRr64 object
         */
        public function __unserialize(array $data): void {}
        /**
         * Returns the internal state of the engine
         */
        public function __debugInfo(): array {}
    }
    /**
     * Implements the xoshiro256** algorithm.
     */
    final class Xoshiro256StarStar implements \Random\Engine
    {
        /**
         * Constructs a new xoshiro256** engine
         *
         * @param string|int|null $seed How the internal 256 bit (32 byte) state consisting of four unsigned 64 bit integers is seeded depends on the type used as the $seed.
         */
        public function __construct(string|int|null $seed = null) {}
        /**
         * Generate 64 bits of randomness
         *
         * @return string A string representing an unsigned 64 bit integer in little-endian order.
         */
        public function generate(): string {}
        /**
         * Efficiently move the engine ahead by 2^128 steps
         */
        public function jump(): void {}
        /**
         * Efficiently move the engine ahead by 2^192 steps
         */
        public function jumpLong(): void {}
        /**
         * Serializes the Xoshiro256StarStar object
         */
        public function __serialize(): array {}
        /**
         * Deserializes the $data parameter into a Xoshiro256StarStar object
         */
        public function __unserialize(array $data): void {}
        /**
         * Returns the internal state of the engine
         */
        public function __debugInfo(): array {}
    }
    /**
     * Generates cryptographically secure randomness using the operating system’s CSPRNG.
     */
    final class Secure implements \Random\CryptoSafeEngine
    {
        /**
         * Generate cryptographically secure randomness
         *
         * @return string A string containing PHP_INT_SIZE cryptographically secure random bytes.
         */
        public function generate(): string {}
    }
}
