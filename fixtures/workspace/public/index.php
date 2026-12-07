<?php

// The fixture runs without Composer: this loader maps App\ to src/, as composer.json says.
spl_autoload_register(function (string $class): void {
    require __DIR__ . '/../src/' . str_replace('\\', '/', substr($class, strlen('App\\'))) . '.php';
});

use App\Model\User;
use App\Service\Greeter;

$user = new User('Ada');
$greeter = new Greeter();
echo $greeter->greet($user), PHP_EOL;
echo $user->rename('Grace')->getName(), PHP_EOL;
