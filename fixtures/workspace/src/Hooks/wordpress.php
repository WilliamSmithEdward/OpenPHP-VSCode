<?php

// The hook functions events.php and listeners.php call, declared as WordPress declares them, bodies left out.

function do_action($hook_name, ...$arg)
{
}

function apply_filters($hook_name, $value, ...$args)
{
    return $value;
}

function add_action($hook_name, $callback, $priority = 10, $accepted_args = 1)
{
    return true;
}

function add_filter($hook_name, $callback, $priority = 10, $accepted_args = 1)
{
    return true;
}
