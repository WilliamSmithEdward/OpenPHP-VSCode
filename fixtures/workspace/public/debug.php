<?php

// What the debugger's integration tests step through.
function total(array $numbers): int
{
    $sum = 0;
    foreach ($numbers as $number) {
        $sum += $number;
    }
    return $sum;
}

echo total([1, 2, 3]), PHP_EOL;
try {
    throw new RuntimeException('boom');
} catch (RuntimeException $caught) {
    echo 'caught ', $caught->getMessage(), PHP_EOL;
}
