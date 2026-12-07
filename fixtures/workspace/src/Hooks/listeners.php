<?php

add_action('openphp_loaded', 'fire_events');
add_filter('openphp/title', 'strtoupper');
add_action('', 'fire_events');
