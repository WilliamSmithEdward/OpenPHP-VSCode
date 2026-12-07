<?php

declare(strict_types=1);

namespace App\Model;

/**
 * A person who can sign in.
 */
class User
{
    public const ADMIN = 'admin';

    /** @var Role[] */
    private array $roles = [];

    public function __construct(private string $name, public Status $status = Status::Active)
    {
    }

    /** The name shown in the page header. */
    public function getName(): string
    {
        return $this->name;
    }

    public function rename(string $name, bool $notify = false): static
    {
        $this->name = $name;
        return $this;
    }

    public function addRole(Role $role): void
    {
        $this->roles[] = $role;
    }

    /** @return Role[] */
    public function getRoles(): array
    {
        return $this->roles;
    }
}
