<?php

declare(strict_types=1);

namespace App\Service;

use App\Model\Role;
use App\Model\User;

/** Every problem the checks report, once each. Nothing loads this file. */
class Problems implements \Countable
{
    public function run(): void
    {
        $this->need();
        new User();
        new Missing();
        echo Status::Active->value;
        $idle = 5;
        echo str_repeat('ab', '2');
        new \App\Syntax\Polygon(1);
        User::gone();
        echo User::GONE;
        echo User::$gone;
        echo $nowhere;
    }

    private function need(int $count): void
    {
    }

    public function label(): string
    {
        return 5;
    }
}
