<?php

declare(strict_types=1);

namespace App\Model;

final class Role
{
    public function __construct(public readonly string $title)
    {
    }
}
