<?php

// Declarations of PHP's `random` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.

namespace
{
    const MT_RAND_MT19937 = 0;
    /** @deprecated */
    const MT_RAND_PHP = 1;
    /** @deprecated */
    function lcg_value(): float {}
    function mt_srand(?int $seed = null, int $mode = MT_RAND_MT19937): void {}
    function srand(?int $seed = null, int $mode = MT_RAND_MT19937): void {}
    function rand(int $min = null, int $max = null): int {}
    function mt_rand(int $min = null, int $max = null): int {}
    function mt_getrandmax(): int {}
    function getrandmax(): int {}
    function random_bytes(int $length): string {}
    function random_int(int $min, int $max): int {}
}

namespace Random
{
    interface Engine
    {
        public function generate(): string;
    }
    interface CryptoSafeEngine extends \Random\Engine {}
    class RandomError extends \Error {}
    class BrokenRandomEngineError extends \Random\RandomError {}
    class RandomException extends \Exception {}
    final class Randomizer
    {
        public readonly \Random\Engine $engine;
        public function __construct(?\Random\Engine $engine = null) {}
        public function nextInt(): int {}
        public function nextFloat(): float {}
        public function getFloat(float $min, float $max, \Random\IntervalBoundary $boundary = \Random\IntervalBoundary::ClosedOpen): float {}
        public function getInt(int $min, int $max): int {}
        public function getBytes(int $length): string {}
        public function getBytesFromString(string $string, int $length): string {}
        public function shuffleArray(array $array): array {}
        public function shuffleBytes(string $bytes): string {}
        public function pickArrayKeys(array $array, int $num): array {}
        public function __serialize(): array {}
        public function __unserialize(array $data): void {}
    }
    enum IntervalBoundary
    {
        case ClosedOpen;
        case ClosedClosed;
        case OpenClosed;
        case OpenOpen;
        public static function cases(): array {}
    }
}

namespace Random\Engine
{
    final class Mt19937 implements \Random\Engine
    {
        public function __construct(?int $seed = null, int $mode = MT_RAND_MT19937) {}
        public function generate(): string {}
        public function __serialize(): array {}
        public function __unserialize(array $data): void {}
        public function __debugInfo(): array {}
    }
    final class PcgOneseq128XslRr64 implements \Random\Engine
    {
        public function __construct(string|int|null $seed = null) {}
        public function generate(): string {}
        public function jump(int $advance): void {}
        public function __serialize(): array {}
        public function __unserialize(array $data): void {}
        public function __debugInfo(): array {}
    }
    final class Xoshiro256StarStar implements \Random\Engine
    {
        public function __construct(string|int|null $seed = null) {}
        public function generate(): string {}
        public function jump(): void {}
        public function jumpLong(): void {}
        public function __serialize(): array {}
        public function __unserialize(array $data): void {}
        public function __debugInfo(): array {}
    }
    final class Secure implements \Random\CryptoSafeEngine
    {
        public function generate(): string {}
    }
}
