<?php

// What the integration suite opens to check the links from code to views, config, translations and routes.
// view(), config(), __() and route() are Laravel's helpers; this file is never run.
return view('home', ['title' => config('app.name'), 'greeting' => __('messages.welcome'), 'home' => route('home')]);
