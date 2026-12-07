<?php

// Runs for a few seconds without a breakpoint, for the debugger's pause test.
$end = microtime(true) + 5;
while (microtime(true) < $end) {
    usleep(1000);
}
echo 'done', PHP_EOL;
