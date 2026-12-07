<?php

// What the integration suite links route('home') to. Route is Laravel's; this file is never run.
Route::get('/', fn () => require __DIR__ . '/../public/home.php')->name('home');
