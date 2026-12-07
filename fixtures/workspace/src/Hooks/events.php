<?php

// WordPress-style hooks: fired here, listened to in listeners.php. Nothing loads either file.

function fire_events(string $title): string
{
    do_action('openphp_loaded');
    return apply_filters('openphp/title', $title);
}
