import { expect, test } from 'vitest';
import {
  appLocale, arrayKeys, bladeSymbols, componentClass, componentNameAt, cssClasses, namedArrayKeys, signatureParameters, componentOfClass, componentOfView, componentProps, componentTagAt, configKeyOffset, DIRECTIVES, directivePrefix, envNames, livewireClasses, livewireOfView, namedPrefix, namedReferences, routeNameOffsets, routeNames, viewFiles, viewReferences, wireValueAt,
} from './blade';

/** The text without its caret marker, the first `|`; a `||` later in the text stays. */
const unmark = (text: string): string => {
  const at = text.indexOf('|');
  return at < 0 ? text : text.slice(0, at) + text.slice(at + 1);
};

test("finds the attribute being typed in a component's tag, and what the component declares", () => {
  const at = (text: string) => componentTagAt(unmark(text), text.indexOf('|'));
  expect(at('<x-alert |')).toEqual({ component: 'alert', livewire: false, start: 9, typed: '', written: [] });
  expect(at('<x-forms.input type="text" :val|')).toEqual({ component: 'forms.input', livewire: false, start: 27, typed: ':val', written: ['type'] });
  expect(at('<x-alert\n    dismissible\n    :message="$m" ti|')).toMatchObject({ typed: 'ti', written: ['dismissible', 'message'] });
  expect(at('<x-alert type="err|')).toBe(undefined);
  expect(at('<x-alert|')).toBe(undefined);
  expect(at('<x-slot:footer |')).toBe(undefined);
  expect(at('<x-alert></x-alert> |')).toBe(undefined);
  expect(at('<div |')).toBe(undefined);
  expect(componentClass('forms.input-text')).toBe('App\\View\\Components\\Forms\\InputText');
  expect(componentProps("@props(['type' => 'info', 'dismissible', 'alertTitle' => null])\n<div>{{ $slot }}</div>")).toEqual([
    { name: 'type', value: "'info'" }, { name: 'dismissible' }, { name: 'alert-title', value: 'null' },
  ]);
  expect(componentProps('<div>{{ $slot }}</div>')).toEqual([]);
});

test("reads a command's parameters, a stylesheet's classes, and the keys of named arrays", () => {
  expect(signatureParameters('mail:send {user} {id?} {count=1} {users*} {--queue} {--Q|queue-name=} {--id=*} {name : The name}'))
    .toEqual(['user', 'id', 'count', 'users', '--queue', '--queue-name', '--id', 'name']);
  expect(cssClasses('/* .gone */ .btn, .btn-primary:hover > .icon { margin: .5em; background: url(img.png); content: ".nope"; }\n@media (x) { .-x { } }'))
    .toEqual(['btn', 'btn-primary', 'icon', '-x']);
  expect(namedArrayKeys(`<?php
return Application::configure()->withMiddleware(function ($middleware) { $middleware->alias(['admin' => A::class, 'team' => B::class]); });
class Kernel { protected $middlewareAliases = ['old' => C::class]; protected $other = ['no' => 1]; }
Passport::tokensCan(['place-orders' => 'Place orders']);
`, /^(alias|tokensCan)$/, /^middlewareAliases$/).sort()).toEqual(['admin', 'old', 'place-orders', 'team']);
});

test('names a component by its view or class, the way back of where a name is looked for', () => {
  expect(componentOfView('components/alert.blade.php')).toBe('alert');
  expect(componentOfView('components/forms/input.blade.php')).toBe('forms.input');
  expect(componentOfView('components/card/index.blade.php')).toBe('card');
  expect(componentOfView('components/card/card.blade.php')).toBe('card');
  expect(componentOfView('layouts/app.blade.php')).toBe(undefined);
  for (const name of ['alert', 'forms.input', 'card']) {
    // Each name is found again where Laravel looks for it.
    expect(viewFiles(`components.${name}`).some((file) => componentOfView(file) === name)).toBe(true);
  }
  expect(componentOfClass('App\\View\\Components\\Forms\\InputText', false)).toBe('forms.input-text');
  expect(componentClass('forms.input-text')).toBe('App\\View\\Components\\Forms\\InputText');
  expect(componentOfClass('App\\Livewire\\Posts\\CreateForm', true)).toBe('posts.create-form');
  expect(componentOfClass('App\\Http\\Livewire\\Counter', true)).toBe('counter');
  expect(componentOfClass('App\\Models\\User', false)).toBe(undefined);
  expect(componentNameAt('<div><x-forms.in', 16)).toEqual({ livewire: false, start: 8, typed: 'forms.in' });
  expect(componentNameAt('<livewire:', 10)).toEqual({ livewire: true, start: 10, typed: '' });
  expect(componentNameAt('<x-alert ', 9)).toBe(undefined);
});

test("finds Livewire's tags and the name a wire: attribute is being given", () => {
  expect(componentTagAt('<livewire:posts.create-form ', 28)).toMatchObject({ component: 'posts.create-form', livewire: true, typed: '' });
  expect(livewireClasses('posts.create-form')).toEqual(['App\\Livewire\\Posts\\CreateForm', 'App\\Http\\Livewire\\Posts\\CreateForm']);
  expect(livewireOfView('livewire/posts/create-form.blade.php')).toBe('posts.create-form');
  expect(livewireOfView('components/alert.blade.php')).toBe(undefined);
  const at = (text: string) => wireValueAt(unmark(text), text.indexOf('|'));
  expect(at('<input wire:model.live.debounce="ti|')).toEqual({ directive: 'model', start: 33, typed: 'ti' });
  expect(at("<button wire:click='|")).toMatchObject({ directive: 'click', typed: '' });
  expect(at('<button wire:click="save(|')).toBe(undefined);
  expect(at('<input model="ti|')).toBe(undefined);
});

test('finds the name being typed in a call that reads a value by name', () => {
  const at = (text: string) => namedPrefix(unmark(text), text.indexOf('|'));
  expect(at("<?php echo config('app.na|")).toEqual({ kind: 'config', typed: 'app.na', start: 19 });
  expect(at('{{ __("messages.|')).toMatchObject({ kind: 'lang', typed: 'messages.' });
  expect(at("redirect()->route('|")).toMatchObject({ kind: 'route', typed: '' });
  expect(at("env('APP_|")).toMatchObject({ kind: 'env', typed: 'APP_' });
  // A method of the same name, and a string that is not the first argument, are other things.
  expect(at("$repo->config('a|")).toBeUndefined();
  expect(at("config('a', 'b|")).toBeUndefined();
  expect(at("config($key . '|")).toBeUndefined();
});

test('lists the keys of the array a config file returns, nested ones under their parents', () => {
  const src = `<?php
return [
    'name' => env('APP_NAME', 'Laravel'),
    "debug" => false,
    'mail' => ['from' => ['address' => 'a@example.com']],
    $dynamic => 1,
    'long' => 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
    0 => 'listed',
];`;
  expect(arrayKeys(src)).toEqual([
    { key: 'name', value: "env('APP_NAME', 'Laravel')" },
    { key: 'debug', value: 'false' },
    { key: 'mail', value: undefined },
    { key: 'mail.from', value: undefined },
    { key: 'mail.from.address', value: "'a@example.com'" },
    { key: 'long', value: undefined },
  ]);
  expect(arrayKeys('<?php $a = 1;')).toEqual([]);
});

test('lists route names and environment names', () => {
  expect(routeNames("Route::get('/', H::class)->name('home');\nRoute::get('/u', ['as' => 'users.index', 'uses' => 'X']);")).toEqual(['home', 'users.index']);
  // A Folio page names its route with a function; a method or a function declared `name` is something else.
  const page = "<?php\nuse function Laravel\\Folio\\name;\nname('users.show');\n?>\n{{ $user->name('x') }} function name('y') \\Laravel\\Folio\\name(\"posts\");";
  expect(routeNames(page, 'page')).toEqual(['users.show', 'posts']);
  expect(routeNameOffsets(page, 'users.show', 'page')).toEqual([page.indexOf("'users.show'")]);
  expect(routeNames(page)).toEqual(['x']);
  expect(envNames('APP_NAME=Laravel\n# COMMENTED=1\nexport DB_HOST=x\n  MAIL_FROM = a\nnot a line')).toEqual(['APP_NAME', 'DB_HOST', 'MAIL_FROM']);
});

test('finds the config values, translations and routes code reads by name, and the key in the config file', () => {
  const text = "config('app.name'); Config::get(\"mail.from.address\"); $x->config('no'); config($key); config('services'); "
    + "__('messages.welcome'); __('Welcome back'); @lang('auth.failed') route('users.show', $user); redirect()->route('home'); $r->route('no')";
  expect(namedReferences(text).map((reference) => [reference.kind, reference.name, text.slice(reference.start, reference.end)])).toEqual([
    ['config', 'app.name', 'app.name'], ['config', 'mail.from.address', 'mail.from.address'], ['config', 'services', 'services'],
    ['lang', 'messages.welcome', 'messages.welcome'], ['lang', 'auth.failed', 'auth.failed'], ['route', 'users.show', 'users.show'], ['route', 'home', 'home'],
  ]);
  const routes = "<?php\nRoute::get('/', fn () => view('home'))->name('home');\nRoute::get('/users/{user}', [UserController::class, 'show'])->name( \"users.show\" );\nRoute::get('/x', ['as' => 'home', 'uses' => 'X@y']);\n";
  expect(routeNameOffsets(routes, 'home')).toEqual([routes.indexOf("'home');"), routes.lastIndexOf("'home'")]);
  expect(routeNameOffsets(routes, 'users.show')).toEqual([routes.indexOf('"users.show"')]);
  expect(routeNameOffsets(routes, 'users')).toEqual([]);
  expect(appLocale("return [\n    'locale' => env('APP_LOCALE', 'en'),\n    'fallback_locale' => 'en',\n];")).toBe('en');
  expect(appLocale("return ['locale' => 'de'];")).toBe('de');
  expect(appLocale("return ['locale' => $x];")).toBeUndefined();
  const mail = "<?php\nreturn [\n    'address' => 'top',\n    'from' => [\n        'address' => env('MAIL_FROM'),\n    ],\n];\n";
  expect(configKeyOffset(mail, ['from', 'address'])).toBe(mail.lastIndexOf("'address'"));
  expect(configKeyOffset(mail, ['missing'])).toBeUndefined();
  expect(configKeyOffset(mail, [])).toBe(0);
});

test('offers directives after an @ that starts a word, and not in an e-mail address or after @@', () => {
  const at = (text: string): string | undefined => directivePrefix(text, text.length);
  expect(at('<p>@')).toBe('');
  expect(at('  @fore')).toBe('foreach'.slice(0, 4));
  expect(at('@')).toBe('');
  expect(at('mail me@exam')).toBeUndefined();
  expect(at('@@if')).toBeUndefined();
  expect(at('{{ $a }}')).toBeUndefined();
  // Every directive's name is unique, and each block snippet closes with its own @end.
  expect(new Set(DIRECTIVES.map((directive) => directive.name)).size).toBe(DIRECTIVES.length);
  for (const directive of DIRECTIVES.filter((candidate) => candidate.snippet.includes('@end'))) {
    expect(directive.snippet.endsWith(`@end${directive.name}`)).toBe(true);
  }
});

test('outlines the sections, stacks and slots of a template', () => {
  const text = [
    "@extends('layouts.app')",
    "@section('title', 'Home')",
    "@section('content')",
    '  <p>Hi</p>',
    "  @push('scripts') <script></script> @endpush",
    '@endsection',
    "@yield('footer')",
    '@section($dynamic)',
    '@endsection',
  ].join('\n');
  const symbols = bladeSymbols(text);
  expect(symbols.map((symbol) => `${symbol.kind} ${symbol.name}`)).toEqual(['section title', 'section content', 'push scripts', 'yield footer']);
  const content = symbols[1];
  expect(text.slice(content.start, content.end)).toBe("@section('content')\n  <p>Hi</p>\n  @push('scripts') <script></script> @endpush\n@endsection");
  expect(text.slice(content.nameStart, content.nameEnd)).toBe('content');
  // A section given its content as a second argument ends on its own line.
  expect(text.slice(symbols[0].start, symbols[0].end)).toBe("@section('title'");
});

test('finds the views and components a template names, and the files they may be', () => {
  const text = "@extends('layouts.app') @include('partials/nav', ['a' => 1]) @includeWhen($x, 'alerts.error') "
    + "<x-alert type=\"error\"/> <x-forms.input/> <x-slot:title> {{ view('mail::message') }} @include($name)";
  const found = viewReferences(text);
  expect(found.map((reference) => reference.view)).toEqual(['layouts.app', 'partials.nav', 'alerts.error', 'components.alert', 'components.forms.input']);
  expect(found.map((reference) => text.slice(reference.start, reference.end))).toEqual(['layouts.app', 'partials/nav', 'alerts.error', 'alert', 'forms.input']);
  expect(viewFiles('layouts.app')).toEqual(['layouts/app.blade.php', 'layouts/app.php']);
  expect(viewFiles('components.forms.input')).toEqual([
    'components/forms/input.blade.php', 'components/forms/input.php', 'components/forms/input/index.blade.php', 'components/forms/input/input.blade.php',
  ]);
});

test('handles unclosed Artisan signatures and @includeWhen directives in linear time', () => {
  const start = performance.now();
  expect(signatureParameters(`{${' '.repeat(5000)}`)).toEqual([]);
  expect(viewReferences('@includeWhen('.repeat(5000))).toEqual([]);
  expect(performance.now() - start).toBeLessThan(200);
});
