<?php

declare(strict_types=1);

namespace App\Service;

use App\Model\User;

class Greeter
{
    public function greet(User $user, string $greeting = 'Hello'): string
    {
        $name = $user->getName();
        return sprintf('%s, %s!', $greeting, $name);
    }

    public function titles(User $user): array
    {
        $titles = [];
        foreach ($user->getRoles() as $role) {
            $titles[] = $role->title;
        }
        return $titles;
    }
}
