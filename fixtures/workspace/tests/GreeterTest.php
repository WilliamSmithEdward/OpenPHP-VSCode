<?php

declare(strict_types=1);

namespace App\Tests;

use App\Model\User;
use App\Service\Greeter;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** One test of each outcome the test explorer shows. */
final class GreeterTest extends TestCase
{
    public function testGreetsByName(): void
    {
        $this->assertSame('Hello, Ada!', (new Greeter())->greet(new User('Ada')));
    }

    public function testFails(): void
    {
        $this->assertSame('Goodbye, Ada!', (new Greeter())->greet(new User('Ada')));
    }

    #[Test]
    public function skipsWhenAsked(): void
    {
        $this->markTestSkipped('Not today.');
    }

    #[DataProvider('greetings')]
    public function testGreetsWith(string $greeting, string $expected): void
    {
        $this->assertSame($expected, (new Greeter())->greet(new User('Ada'), $greeting));
    }

    public static function greetings(): array
    {
        return ['hi' => ['Hi', 'Hi, Ada!'], 'hey' => ['Hey', 'Hey, Ada!']];
    }

    protected function helper(): void
    {
    }
}
