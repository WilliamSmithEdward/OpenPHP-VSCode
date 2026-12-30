# OpenPHP

[![Marketplace version](https://vsmarketplacebadges.dev/version-short/WilliamSmithE.openphp.svg)](https://marketplace.visualstudio.com/items?itemName=WilliamSmithE.openphp)
[![Installs](https://vsmarketplacebadges.dev/installs-short/WilliamSmithE.openphp.svg)](https://marketplace.visualstudio.com/items?itemName=WilliamSmithE.openphp)
[![Rating](https://vsmarketplacebadges.dev/rating-short/WilliamSmithE.openphp.svg)](https://marketplace.visualstudio.com/items?itemName=WilliamSmithE.openphp&ssr=false#review-details)
[![CI](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/actions/workflows/ci.yml)
[![Security](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/actions/workflows/security.yml)
[![Malware scan](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/actions/workflows/malware-scan.yml/badge.svg?branch=main)](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/actions/workflows/malware-scan.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/WilliamSmithEdward/OpenPHP-VSCode/badge)](https://scorecard.dev/viewer/?uri=github.com/WilliamSmithEdward/OpenPHP-VSCode)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](https://github.com/WilliamSmithEdward/OpenPHP-VSCode/blob/main/LICENSE)

PHP language intelligence for VS Code, MIT licensed, with no account, no
telemetry and no paid tier.

OpenPHP reads your project the way PHP does: namespaces, `use` imports,
inheritance, traits, enums and doc comments. It answers from the text in the
editor, saved or not, and it ships no third-party code at run time.

## Getting started

Install OpenPHP from the Marketplace and open a folder with PHP in it. It
needs VS Code 1.95 or later.

- Completion, navigation, problems, refactorings and formatting work at once,
  with no PHP installed.
- Running a file, the built-in web server, Composer and tests need PHP. The
  OpenPHP view in the Activity Bar shows the PHP it found; if it found none,
  set `openphp.php.executable`, which may be a script that runs PHP in a
  container.
- Debugging, coverage and profiling need
  [Xdebug 3](https://xdebug.org/docs/install).
- Syntax newer than the project's PHP is reported once OpenPHP knows the
  version: from composer.json, or from `openphp.php.version`.

The **Get started with OpenPHP** walkthrough on the Welcome page goes through
the same steps.

## Contents

- [Features](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#features)
- [Refactorings](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#refactorings)
- [Types](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#types)
- [Frameworks in detail](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#frameworks-in-detail)
- [Problems](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#problems)
- [Formatting](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#formatting)
- [Tests](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#tests)
- [Debugging](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#debugging)
- [MCP Server and AI agent tools](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#mcp-server-and-ai-agent-tools)
- [Settings](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#settings)
- [Left out, and why](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#left-out-and-why)
- [How it was checked](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#how-it-was-checked)
- [Developing](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#developing)
- [Credits](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#credits)

## Features

### Editing

| Feature | Notes |
| --- | --- |
| Completion | Members after `->` and `::` (and `.` on an object, replacing `.` with `->`), inherited, from traits and from `@property`, `@method` and `@mixin`; postfix templates (`$items.foreach`, `$user.if`, `$expr.return`, etc.); variables in scope; classes, functions, constants and keywords. A class from another namespace adds its `use` line. Where an argument starts, the parameters the call has yet to be given, as `name:`, for PHP 8.0 and later. Inside `$row['']`, the keys of an array shape. After `function` in a class, the methods it may override, written out with a body that calls the parent. In a doc comment, its tags; `/**` above a declaration writes one. |
| Hover | One line in the layout of Visual Studio's Quick Info, `string User::getName()`, then the doc comment's summary, `Parameters:`, `Returns:` and `Exceptions:`. A method without a doc comment shows the one it overrides. PHP's own functions, methods, classes and constants show the PHP manual's description of them, and link to their page there, and so do the constructs written like functions: `array(`, `isset(`, `echo`, `require`. A doc comment's Markdown is kept, tables and lists and code; a rule of `=====` or `-----` makes no heading, a banner or a heading is bold at the size of the words around it, and `<b>`, `<code>`, `<pre>`, `{@see}` and `{@link}` are shown as what they mean. A literal shows its value as `var_dump` prints it, and so do `Name::class` and the magic constants the file settles, such as `__CLASS__` and `__METHOD__`; `__FILE__`, `__DIR__` and `static::class` show no value, since the file does not hold it. |
| Signature help | The parameters of a function, method or constructor, with the one being typed marked and its `@param` text; for PHP's own, what the manual says of the parameter. |
| Inlay hints | Parameter names before literal arguments, or before all; double-click makes a named argument. Closing-brace labels (`// function save`, `// foreach`) on blocks spanning 15+ lines (`openphp.inlayHints.closingBraces`). Optionally, inferred variable types, closure parameter types and return types; double-click writes a return type PHP can enforce. |
| Semantic colors | A name is colored by what it resolves to, with declarations, static, abstract, read-only, built-in and deprecated names marked for the theme. A name that does not resolve keeps the grammar's color. |
| Formatting | A file, a selection, a paste or the line just typed, and Format PHP Files... for a folder. Indentation, spacing and an optional brace style, with the HTML around the PHP given to the editor's HTML formatter. Or the project's PHP CS Fixer or phpcbf. See [Formatting](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#formatting). |
| Paste with imports | Code pasted from another PHP file brings the `use` lines its class names need. Needs VS Code 1.97 or later. |
| HTML in PHP files | Completion and hover in the HTML, CSS and JavaScript around the PHP, from VS Code's own HTML support. |
| TODO highlighting | `TODO`, `FIXME`, `HACK`, `XXX` and `BUG` in comments are colored and marked on the scroll bar. |

### Navigation

| Feature | Notes |
| --- | --- |
| Go to Definition | Classes, functions, constants, methods, properties, class constants, enum cases and local variables. |
| Go to Declaration, Type Definition | From a method to the one it overrides or implements; from a variable, property or call to its type's class. |
| Go to Implementation, Type Hierarchy | The classes below a class or interface and their versions of a method. |
| Find All References, Highlight | Across the workspace for declarations, within the function for variables. Highlights mark writes apart from reads, and placing the cursor on `function`, `return`, `throw`, `yield`, `switch`, loops, `break` or `continue` highlights all matching exits. |
| Call Hierarchy | Callers and callees of a function or method; on a class name, of its constructor. |
| Show Dependencies, Show Dependants | What the class or function at the cursor names, and what names it. |
| Outline, Go to Symbol | The file's declarations, and workspace symbol search. `GrSe` finds `GreeterService`; `User::sa` finds `App\User::save`. |
| Code lens | Reference and implementation counts, and the method a method overrides. Each opens what it counts. |
| Links | `require` paths and `@see` targets link to the file or declaration. |
| Folding, Smart Select | Brackets, comments, multi-line strings, `use` blocks and `#region` markers fold. Expand Selection grows through expressions and statements. |
| PHAR archives | PHP files inside a `.phar` are indexed and open read-only. **Browse PHAR...** lists an archive's files. Archives in PHP's own format are read, stored plain or gzip. |
| Go to Test or Tested Class | From `User.php` to `UserTest.php` and back, by file name, so Pest's tests are found too; of several, the one in matching folders. A class with no test is offered one, PHPUnit's or Pest's as the project has, where its place in its namespace puts it. In the editor's context menu and the launchpad. |
| Copy Fully Qualified Name | `App\User`, `App\User::save()` or `App\User::$name`, from the editor's context menu. |

### Problems and fixes

| Feature | Notes |
| --- | --- |
| Syntax errors | Reported as you type, for PHP 8.x, with what PHP's compiler refuses in code that parses, and syntax newer than the project's PHP version. |
| Problems | Unused imports and variables, undefined classes, functions, methods and constants, wrong argument counts and literal types, unimplemented methods, non-exhaustive `match` on enums, PSR-4 mismatches and more. Dead code and unused private members are dimmed. See [Problems](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#problems). |
| Project analyzers | The project's PHPStan, Psalm and PHP_CodeSniffer run on save, and their problems are listed beside OpenPHP's. **Analyse Workspace** runs them over the whole project. |
| Quick fixes | Import a class, remove unused imports, fix a namespace for PSR-4, correct a misspelt name, implement missing methods, create a missing method or function, create a missing class, interface or trait in the file composer.json's PSR-4 map gives it, and ignore a problem on its line. Fix All removes unused imports. |
| Rename | Every reference across files, including method names in callable arrays, `'Class::method'` strings and the attributes of PHPUnit and Symfony. Renaming a class renames its file when the file is named after it. |
| Refactorings | Generate a constructor, getters, setters and doc comments; promote constructor properties; change signature across the workspace; extract a method, function, variable, constant or interface; inline a variable, private constant or private method; invert `if` / convert to early return; flip ternary; convert to `match`, `??`, arrow functions, first-class callables and string interpolation; and more. Each is offered only where the result means the same to PHP. |
| Organize Imports | Sorts each block of `use` statements and drops the unused ones. **Remove and Sort Imports** in the editor's context menu does the same. |
| Moving files | A PHP file or folder moved in the Explorer to another PSR-4 namespace takes its classes with it, and every file that names them is updated. Asks first by default. |

### Running, testing and debugging

| Feature | Notes |
| --- | --- |
| Launchpad | The OpenPHP view in the Activity Bar: run, debug or profile the current file, the built-in web server, Composer, tests, new classes, and the analyzers. It says which PHP it found. |
| Tests | PHPUnit and Pest tests in the Testing view: run, debug, coverage, profile and watch. See [Tests](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#tests). |
| Debugging | Xdebug 3: conditional and hit-count breakpoints, function breakpoints, logpoints, exceptions, Set Value, return values, inline values and path mappings for containers. See [Debugging](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#debugging). |
| Profiling | Opens an Xdebug profile in the Profile view, costliest functions first, and shows each function's cost at the end of its line in the editor. |
| Composer | A Run lens above each script in composer.json; the installed version of each required package as a hover and an inlay hint. |
| Status bar | The PHP version a file is checked against, and the size of the index. |
| Getting started | A walkthrough on the Welcome page. |

### Frameworks

| Feature | Notes |
| --- | --- |
| Blade | Coloring, directive completion, components and their attributes, Livewire properties and actions, view, config, translation and route links, and PHP features inside echoes and directives. See [Frameworks](https://github.com/WilliamSmithEdward/OpenPHP-VSCode#frameworks-in-detail). |
| Twig | Coloring, tag/filter/function and Symfony route completion, `block`/`macro` outline, and clickable `extends`/`include`/`path()`/`url()` links (stands down automatically when Wicker is installed and enabled). |
| Laravel | Eloquent columns from migrations, facades, container bindings, gates and policies. |
| ide.json & `.phpstorm.meta.php` | Completion in strings that a project's or package's `ide.json` describes, its code templates through **New from Package Template...**, and `.phpstorm.meta.php` `override()` return-type rules (`map()`, `type()`, `elementType()`). |
| WordPress, Symfony | Hook names and route names are completed and linked to where they are declared. |
| CodeIgniter 3 | Models and libraries loaded with `$this->load` are properties of the class. |
| Magento 2 | Generated factories, proxies and interceptors, and the virtual types of `di.xml`, are classes with types. |

## Refactorings

Each is offered only where PHP gives the result the same meaning.

- Generate a constructor from the properties, a getter or setter, a doc
  comment, or an override of a parent's method.
- Introduce a variable for an expression, or a class constant for a literal.
- Extract statements to a method or function, with what they read as
  parameters and what they write as the result. Extract an interface of a
  class's public methods.
- Inline a variable assigned once at the top of a function.
- Promote a property to a constructor parameter.
- Convert a closure to an arrow function, `array()` to `[]`,
  `isset($a) ? $a : $b` to `??`, `$a ? $a : $b` to `?:`, `$a = $a + $b` to
  `+=`, a concatenation to `"Hi {$name}!"`, `Closure::fromCallable()` to
  `strlen(...)`, and a `switch` to `match` where `==` and `===` agree.
- Add the arms a `match` over an enum leaves out, one for each missing case,
  each throwing until it is written. Offered where every arm is a case of the
  enum and there is no `default`.
- Fully qualify a function or constant, and remove a closing `?>` that ends
  the file.

A file or folder moved in the Explorer to a folder that composer.json maps to
another namespace changes each moved file's `namespace` line and `use` lines,
and every file that names a moved class. It moves only files that were where
composer.json says, hold only classes, and whose names keep their meaning with
a plain edit; otherwise it leaves the move as the Explorer made it and says
why. `openphp.files.updateNamespaces` decides whether it asks first.

A file renamed in the Explorer gives its new name to the class it was named
after, and to every name of that class in the project, when the file declares
that class and nothing else. `openphp.files.renameClass` decides whether it
asks first. Renaming the class renames its file in the same way.

Rename on a `namespace` line renames the whole namespace and every namespace
below it: in the files that declare them and in every file that names their
classes. Where those files are where composer.json says and it maps a folder
to the new name, they move there too, the whole folder when the new one is
not there yet; `openphp.files.moveWithNamespace` decides whether it asks
first. It renames nothing where a file declares a function or a constant in
the namespace, or a file is already in the way, and says which.

Where a file's namespace or name is not what composer.json's PSR-4 map looks
for, the quick fix on the warning puts the namespace right in the file and in
every file that names the class, or renames the file after its class.

## Types

Type information comes from declared types, `@param`, `@return` and `@var`
tags, `new`, call chains, `foreach` over typed arrays, `catch`, closures'
captured variables, assignments, and tests: `instanceof`, `is_int()` and its
siblings, and comparisons with `null` narrow a variable inside the branch the
test guards, in the rest of the condition, and after a guard that returns or
throws.

Generics are read from doc comments. `@template T` on a function binds `T`
from the arguments: a `T` parameter takes the argument's type,
`class-string<T>` takes the class of a `Foo::class` argument, and `T[]` or
`iterable<T>` takes the element type. `@template` on a class is bound where a
type is written with its arguments, as in `@return Collection<User>`. A
template nothing binds gives no type: OpenPHP says nothing where it would have
to guess. `@extends Collection<User>` and `@implements`, and `@use` on a
`use` line, bind the templates of what a class inherits, through any number of
classes, including in terms of the class's own templates
(`@template T @extends Box<T>`). `@mixin` adds the named class's public
members.

An array shape gives each key its type: with `array{id: int, user: User}`,
`$row['user']` is a `User`. A quoted key, an optional `key?:` and a `list{...}`
of unnamed entries work too. A key worked out at run time gives no type.

A type alias a class declares with `@phpstan-type` or `@psalm-type` stands for
its type in that class's doc comments, and `@phpstan-import-type Name from
Other as Alias` brings one in from a class declared earlier in the same file.

## Frameworks in detail

### Blade

`.blade.php` files are Blade templates.

- Directives, echoes and comments are colored, with the PHP inside colored as
  PHP. `{{` closes itself, and `@` completes directives as snippets that
  close their block.
- `<x-` and `<livewire:` complete the project's components. In a component's
  tag, its attributes complete from a class component's constructor or an
  anonymous component's `@props`, and after `:` as bound attributes.
- Livewire tags complete the component's public properties. In its own view,
  `wire:model` completes those properties and `wire:click` and the other
  events its public methods.
- `@extends`, `@include`, `view()` and `<x-component>` link to their views.
  `config('app.name')`, `__('messages.welcome')` and `route('users.show')`
  link to where the key or name is set, and complete inside the string, as do
  the names in `env('...')`. Folio pages count as routes.
- The PHP in echoes, directive arguments and `@php` blocks gets completion,
  hover, signature help, definitions and references, as in a PHP file.
- `@section`, `@yield` and `@push` are in the outline, and `@if` folds to
  `@endif`.

### Laravel

- **Eloquent.** A model's columns, read from the migrations in the order
  Laravel runs them, are properties: completed, hovered with a type from
  `$casts` or the column method, and linked to the migration line.
- **The container.** A name bound with `bind`, `singleton`, `scoped` or
  `instance` is completed in `app()`, `resolve()` and `make()`, hovered with
  the class it makes, and linked to the binding. A binding to one class types
  `app('name')`.
- **Facades.** Laravel's own answer through their `@method` tags. A project
  facade whose accessor names a class has that class's public methods as
  static methods.
- **Gates and policies.** A gate's name or a policy's method is completed in
  `Gate::` checks and `$this->authorize()`, and linked to its definitions.

A name bound to different classes in different places gives no type, and
what the framework binds itself, such as `'cache'`, is not known.

### ide.json

An `ide.json` at the root of the project or of a Composer package adds
completion in strings passed to the calls its entries describe: by function,
method, class or `new`, and by argument position or name, or as an array key
or value, or in what a method returns. What completes is the entry's kind:
config keys, translations, routes, views, assets, Vite and Inertia files,
Blade and Livewire components, Blade icons, validation rules, cast types,
middleware, controller actions, Artisan commands, gates, Passport scopes, CSS
classes, a class's properties or a model's fields, or the entry's own
strings. Its `blade.directives` join Blade's, and its code templates are
offered by **New from Package Template...**, which asks before it overwrites
a file.

### WordPress and Symfony

The hook name given to `add_action`, `add_filter`, `do_action`,
`apply_filters` and their kin completes from the hooks the workspace fires.
The route name given to a controller's `generateUrl()` or
`redirectToRoute()` completes from its `#[Route]` attributes. Both go to their
declaration, list their uses, and hover with a count. Only plain strings are
followed, and routes in YAML or XML are not read. Where Wicker, the Symfony
and Twig extension by the same publisher, is enabled, routes are left to it.

### CodeIgniter 3

`$this->load->model('blog/post_model')` gives the class a `$this->post_model`
property of type `Post_model`, and `->library()` the same for a library, as
CodeIgniter names it. An alias names the property instead. Go to Definition
on the property goes to the load.

### Magento 2

Magento writes some classes itself the first time the code asks for one, and
a fresh checkout has none of them. Where the project holds Magento, four
kinds are known without being generated:

- **Factories.** `ProductFactory` has a `create(array $data = [])` that
  returns a `Product`, so `$this->productFactory->create()->` completes and
  hovers as a `Product` does. An interface's factory returns the interface.
  A factory is offered by name once the word typed has gone past the class's
  own name, `ProductF`.
- **Proxies and interceptors.** `Session\Proxy` and `Session\Interceptor`
  are a `Session` to the code that takes one.
- **Virtual types.** `<virtualType name="A" type="B">` in any `di.xml` makes
  `A` a class with everything `B` has. Go to Definition on `A` goes to its
  name in the `di.xml`. One written without a `type` adds to a virtual type
  that another `di.xml` declares, and that one is read.
- **Extension attributes.** `<attribute code="stock_item" type="...">` in any
  `extension_attributes.xml` gives `ProductExtensionInterface` and
  `ProductExtension` a `getStockItem()` of that type and a `setStockItem()`,
  from every module that adds one. Go to Definition on either goes to the
  attribute's code in the XML.

Go to Definition on a generated class goes to the class it is made from.
None of these is renamed from PHP, and a class a file does declare, as the
`generated` folder holds after compilation, is that file's. The other
generated kinds, such as `Product\Mapper` and `ProductSearchResults`, are
known to exist and are not reported as undefined, and have no members.

## Problems

A problem is reported only when OpenPHP can stand behind it. A class or
function is called undefined only when its namespace is one the workspace
declares something in, so a library that is not indexed is never flagged, and
a `class_alias()` at the top level of a file counts as a declaration. A call is
checked for missing arguments only when its target is written out: a function
name, `new Foo`, `Foo::bar()` or `$this->bar()`.

The stricter checks are narrower still:

- An argument's type is checked only when the argument is a literal and the
  call names its target, and the message is the one PHP gives. Scalars that
  PHP would convert are reported only under `declare(strict_types=1)`. A
  returned literal is held to the function's return type the same way, except
  in a generator.
- A method is called undefined only for `Foo::bar()`, `(new Foo)->bar()`, and
  `$this->bar()` in a final class or an enum, when every class in the
  hierarchy is indexed and none declares `__call` or `__callStatic`.
- A variable is called unused only when it is assigned in plain `$x = ...;`
  statements, never read, and every value assigned is a scalar or `null`. An
  object may be held for what its destructor does, so `$lock = new Lock();`
  is left alone. A function that reaches variables by name (`compact`,
  `extract`, `$$name`, `include`) is not checked.

An array key is reported as written twice only when both are literals PHP
reads as the same key: `1`, `'1'` and `0x1` are one key, `'01'` and `1` are
two. Keys that are not integer or string literals are not compared, and an
array assigned to, as in `[$a, $a] = ...`, is left alone.

A file is held to PSR-4 when the nearest `composer.json` above it maps its
folder in `autoload` or `autoload-dev`, and the file declares one class,
interface, trait or enum and nothing else. Its namespace must be the one the
map gives the folder, and its name must be the file's; the quick fix writes the
namespace. This is the rule `composer dump-autoload --optimize` warns about.

Syntax a later PHP added is an error when the project is for an earlier one:
an enum where the project is for 8.0, a property hook where it is for 8.3.
The version is `openphp.php.version`, else `config.platform.php` in
composer.json, else the lowest version its `require.php` allows (`^7.4 ||
^8.0` is 7.4). Without any of these nothing is reported. Each construct was
given to `php -l` in the version that added it and the one before, and only
what the earlier version refuses is reported: `mixed` as a type means a class
named `mixed` to PHP 7.4, which a check cannot call a mistake. To PHP 7.4 `#[`
starts a comment, so nothing after one on its line is reported for 7.4.

Code after a `return`, `throw`, `exit`, `break` or `continue` is dimmed, and
so is a private member nothing in its class names. A class that uses a trait,
magic methods, reflection or dynamic member names is not checked for the
second.

Unused imports and variables, unimplemented methods and the stricter checks
are not reported while the file has a syntax error.

### Choosing what is reported

- `// openphp-ignore` at the end of a line, or `// openphp-ignore-next-line`
  above it, silences that line; codes after it silence only those. The quick
  fix writes the comment.
- `openphp.diagnostics.severity` sets one kind's severity, or turns it off.
  `openphp.diagnostics.problems` turns off everything but syntax errors.
- `openphp.diagnostics.scope` set to `workspace` checks every PHP file in the
  background, not only the open ones.

### PHPStan, Psalm and PHP_CodeSniffer

Each runs after a save where the project has it: in `vendor/bin` with its
configuration file (`phpstan.neon`, `psalm.xml`, `phpcs.xml` or their
variants), or as the command in `openphp.phpstan.command`,
`openphp.psalm.command` or `openphp.phpcs.command`. Its problems are listed
under the tool's name, with its code for each. **Analyse Workspace** runs every
one the project has over the whole project. A command that runs PHP in a
container works: each tool is given paths from the workspace folder, and the
files it names are matched by the end of their paths. A tool that gives no
report says so once, with a link to the log. Nothing runs in an untrusted
workspace.

## Formatting

The formatter only moves whitespace. Unless the settings below ask it to, it
never joins or splits a line, and it never touches a string, a heredoc or a
comment's text. It checks that the formatted file has exactly the tokens the
original had, apart from the trailing commas `openphp.format.trailingCommas`
adds, and when it cannot show that, it changes nothing. It leaves the PHP of
three kinds of file as it is: one with a syntax error, one that mixes PHP with
HTML, and one that uses `__halt_compiler()`.

**Format PHP Files...**, from the Command Palette or a folder's context menu,
formats every PHP file in a folder outside `openphp.diagnostics.exclude`,
after asking whether to review the changes in the Refactor Preview first.

With `openphp.format.engine` set to `phpCsFixer` or `phpcbf`, the project's
own PHP CS Fixer or PHP_CodeSniffer's fixer formats the PHP instead, with the
project's rules. It reads the file on stdin and writes nothing itself, so a
command that runs it in a container works. A result that does not parse is
not applied.

The HTML around the PHP, with the CSS of its `<style>` and the JavaScript of
its `<script>`, is formatted by the editor's own HTML formatter, under its
`html.format` settings, unless `openphp.format.html` is off. It is shown a copy
in which each stretch of PHP is a single word, so it lays out the HTML and
cannot reach into the code; the white space it changes comes back only if the
copy's other characters are all as they were. The lines of a multi-line PHP
block keep their own indentation, and the white space at the start and the end
of the file is left to the editor's own settings. A Blade template is formatted
the same way, its echoes, comments and directives each a word, and the lines
between `@if`, `@foreach`, `@section('content')` and the like and their end
are indented one step more; the text of a `<pre>` or `<textarea>` keeps its
indentation.

Where code is already laid out on purpose it stays that way: arguments aligned
under an opening bracket, a statement or an array item that runs on to further
lines, extra spaces used to line up `=` or `=>`.

Braces stay on the line they are on unless `openphp.format.braces` says
otherwise. `per` follows PHP-FIG's PER Coding Style: the brace of a class or
a function declaration goes on the next line, every other brace on the line it
opens, and `else`, `catch` and `finally` follow the closing brace; a
declaration whose parameters run over several lines keeps `) {` together.
`allman` puts every block's brace, and `else`, `catch` and `finally`, on a
line of its own; `k&r` puts every brace on the line it opens. A block written
on one line, a `match`, and a brace with a comment before it are left alone,
and the token check still runs. Each style was run over the 42,693 files of
the corpus: every file came out with its tokens unchanged, and formatting the
result again changed nothing.

Two more settings are off by default. `openphp.format.align` lines up the `=`
of consecutive one-line assignments and constant or property declarations at
the same indent, and the `=>` of consecutive array items.
`openphp.format.trailingCommas` adds a comma after the last item of a list
whose closing bracket is on a later line: an array in any project, the
arguments of a call from PHP 7.3, and parameters and a closure's `use` list
from PHP 8.0, going by the project's PHP version (`openphp.php.version`, else
composer.json). With no version known, only arrays get one. An array assigned
into (`[$a, $b] = ...`, `list()`), a list whose last item is followed by a
comment or a heredoc, and `isset()`, `empty()` and `f(...)` are left as they
are. The comma is the one token the formatter may add; every other token is
checked as before. With both on, the corpus formatted with no file refused
and none changed by a second run. Of the files that gained a comma, PHP 8.5
linted the 2,958 formatted for 8.5, and PHP 7.4 the 2,842 formatted for 7.4,
and neither found a comma it refused.

`openphp.format.wrapAt` sets a line width, off (`0`) by default. A line wider
than that has the first list on it, a call's arguments, an array's items or a
function's parameters, put one item to a line; the lines that come out are
measured again, so a long call inside a long call is broken in turn. A list of
one item, and one with a comment between its items, are left as they are, and
the spaces `openphp.format.align` adds are not counted. Short lines are never
joined. Formatting the corpus at 80 columns, with the other options on, left
every file stable on a second run, and `php -l` in PHP 8.5 and 7.4 refused no
formatted file whose original it accepted, over 4,000 files each.

## Tests

PHPUnit test classes appear in the Testing view: concrete classes that extend
PHPUnit's `TestCase`, with their public `test...` methods and those marked
`#[Test]` or `@test`. By default tests run with `vendor/bin/phpunit` and the
PHP executable. When PHP lives in a container, set `openphp.phpunit.command`:

    docker compose exec -T app vendor/bin/phpunit

Tests are matched by class and method name, so no path mapping is needed. A
method with a data provider is one test, which fails when any of its data sets
does.

In a folder where Pest is installed (`vendor/pestphp/pest`), or where
`openphp.pest.command` is set, each file named `...Test.php` that declares no
class is a Pest file, with the `test()` and `it()` calls in it and the
`describe()` groups around them. Those run with `vendor/bin/pest`; PHPUnit
classes in the same folder still run with PHPUnit, since Pest reports them
without their methods' names. Pest is given the files to run, and a filter
naming the tests where only some of a file's are chosen. A test named by
anything but a plain string is not shown. Pest's `--parallel` reports tests by
names made from their descriptions that cannot be read back, so leave it out
of `openphp.pest.command`.

ParaTest reports as PHPUnit does: set `openphp.phpunit.command` to
`php vendor/bin/paratest` to run PHPUnit tests in parallel.

Debug, coverage and profile runs need Xdebug in the PHP that runs the tests.
OpenPHP sets `XDEBUG_MODE`, and for a debug run `XDEBUG_SESSION` and
`XDEBUG_CONFIG` with the port, in the environment of the command. A container
has to be handed those, and told where the editor is:

    docker run --rm -e XDEBUG_MODE -e XDEBUG_SESSION -e XDEBUG_CONFIG
      --add-host=host.docker.internal:host-gateway -v "${workspaceFolder}:/app" -w /app
      my-php-image php -dxdebug.client_host=host.docker.internal vendor/bin/phpunit

A debug run listens the way the folder's first `openphp` launch configuration
without a `program` says, so its `pathMappings` and `port` apply; with none it
listens on port 9003. A coverage run adds `--coverage-clover` and needs a
`<source>` element in `phpunit.xml`. The report is written to
`.openphp-coverage.xml` in the workspace folder, read, and deleted. A profile
run (Run Tests > Profile, in the run button's menu) has Xdebug write its
profile to the workspace folder too; the profile is moved to the system's
temporary folder and opened in the Profile view.

## Debugging

PHP needs [Xdebug 3](https://xdebug.org/docs/install) installed. Press F5 in a
PHP file, or choose Debug Current File in the launchpad, and OpenPHP starts the
file with Xdebug pointed at the editor. No `launch.json` is needed for that.

To debug a web page with no web server set up, choose Debug Built-in Web
Server. It starts PHP's built-in server on `openphp.server.address`, serving
the same folder Start Built-in Web Server does, and every request it answers
is debugged; stopping the session stops the server. In `launch.json` that is
`"serve": "localhost:8000"` in place of `program`.

To debug a web request or a script started somewhere else, choose Listen for
Xdebug, then make the request with `xdebug.mode=debug` and
`xdebug.start_with_request=yes` set for PHP.

When PHP runs in a container, it sees the files under a different path, and it
has to be told where the editor is. A `launch.json` entry covers both:

    {
      "type": "openphp",
      "request": "launch",
      "name": "Debug in Docker",
      "program": "${file}",
      "runtimeExecutable": "docker",
      "runtimeArgs": ["run", "--rm", "-v", "${workspaceFolder}:/app", "-w", "/app",
        "--add-host=host.docker.internal:host-gateway", "my-php-image",
        "php", "-dxdebug.client_host=host.docker.internal"],
      "pathMappings": { "/app": "${workspaceFolder}" }
    }

| Attribute | Default | Purpose |
| --- | --- | --- |
| `program` | (none) | The file to run. Without it, or `serve`, the session only listens. |
| `serve` | (none) | Instead of a program, PHP's built-in web server on this address, as `localhost:8000`, every request debugged. When `runtimeExecutable` is `docker`, give the container a `--name` and publish the port (`-p`); stopping the session ends the Docker client, which may leave the container running. |
| `documentRoot` | `openphp.server.documentRoot`, else `public` when there is one | The folder `serve` serves, relative to `cwd`. |
| `args`, `cwd`, `env` | | Arguments, working folder and extra environment for the program. |
| `runtimeExecutable` | `openphp.php.executable` | What to start instead of PHP, such as `docker`. |
| `runtimeArgs` | `[]` | Arguments placed before Xdebug's options and the program. |
| `port` | `9003` | Where OpenPHP listens for Xdebug. |
| `hostname` | `127.0.0.1` | The listening address. Only this machine can connect by default. Docker Desktop reaches it through `host.docker.internal`; on Linux a container needs `0.0.0.0` here. |
| `pathMappings` | `{}` | PHP's folder mapped to the editor's folder for the same files. |
| `stopOnEntry` | `false` | Pause on the first line. |
| `skipFiles` | `[]` | Globs of files stepping does not stop in, as `**/vendor/**`; a step into one steps out again. Breakpoints in them still pause. |
| `ignoreExceptions` | `[]` | Exception class names that do not pause, with `*` for one namespace level and `**` for any, as `App\\Exceptions\\**`. A subclass is matched by its own name only. |
| `xdebugSettings` | (none) | Xdebug features for each connection, by their DBGp names: `max_children` (100, also the size of the ranges a large array opens in), `max_data` (2048), `max_depth` (1), `show_hidden`. A setting Xdebug refuses is named in the Debug Console. |
| `profile` | `false` | Profile the `program` too, and open the profile when it ends. |
| `profileOutput` | temp folder | Where Xdebug writes the profile, as the editor sees the folder. For PHP in a container, use a folder `pathMappings` maps. |
| `proxy` | (none) | A DBGp proxy to register with: `{ "host": "127.0.0.1", "port": 9001, "key": "me" }`, each part optional; the key defaults to the name you are logged in under. The session sends `proxyinit` when it starts and `proxystop` when it ends, and the proxy hands it Xdebug's connections that carry the key. A proxy's refusal stops the launch with its message. The integration suite checks this against a stand-in written from the DBGp protocol, with a real Xdebug connecting through it; it has not been run against Xdebug's own proxy. |

A logpoint prints its message to the Debug Console and lets the script go on;
each `{expression}` in it is evaluated where the script is. A hit count is
`5` or `>= 5` (from the fifth hit on), `> 4`, `== 5` (the fifth only) or `% 5`
(every fifth), which is what Xdebug counts; anything else is shown as a
breakpoint that cannot be set.

When Xdebug runs a file the editor cannot find, the Debug Console says so once
per session, with the path PHP gave and the path it was mapped to: breakpoints
are hit only in files the editor has, so a missing or wrong `pathMappings`
entry is the usual cause of a session that never stops.

An array or object of more than 100 elements opens in ranges of 100. After a
step out of a function, its return value is shown, with an Xdebug that reports
it, as 3.5 does. A running script can be paused only when PHP runs on the
same Linux machine as the editor, through Xdebug 3.5's control socket. A
breakpoint added while the script runs takes effect at its next pause.

## MCP Server and AI agent tools

OpenPHP exposes its semantic PHP engine directly to AI coding agents in VS Code
through two native integrations backed by one shared catalog:

- **In-process MCP server** (`contributes.mcpServerDefinitionProviders`, VS Code
  1.101 or later): speaks MCP Streamable HTTP (JSON-RPC 2.0 + SSE) locally over
  `127.0.0.1` on an ephemeral port, with a per-session 32-byte random Bearer
  token and `Host`/`Origin` validation. It starts lazily only when an MCP client
  connects, requires no separate process or Node runtime dependency, and can be
  switched off with `openphp.mcp.enabled`.
- **Language Model tools** (`contributes.languageModelTools`, VS Code 1.95 or
  later): registers the same 20 PHP tools natively for VS Code chat agents.

What the server exposes:

- **20 semantic tools** (with structured JSON outputs where applicable): project
  context, workspace symbol search, compact file outline, symbol source reader
  (including `vendor/`, PHAR archives and built-in PHP stubs), type hierarchy,
  semantic references, call hierarchy, incoming/outgoing dependencies, type
  inspection, flushed cross-file diagnostics, on-demand PHPStan/Psalm/PHPCS
  runs, framework maps (WordPress, Symfony, Laravel, Magento), Xdebug profile
  hotspots, PHPUnit/Pest test execution, workspace rename (with PSR-4 class file
  renames and `dryRun`), change signature across call sites, PSR-4 class/test
  scaffolding, formatting, edit-backed code actions (`openphp_code_actions`),
  and deterministic AST refactors. Edit-producing tools accept `save: true` to
  flush modified buffers to disk immediately for CLI tools.
- **Resources and live notifications**: `openphp://project/context`,
  `openphp://diagnostics/workspace`, `openphp://profile/latest`, and the
  `openphp://symbol/{fqn}` template, with `resources/subscribe` updates pushed
  over SSE when diagnostics, the workspace index or the open profile changes.
- **Workflow prompts and argument completions**: `php_diagnose_and_fix`,
  `php_refactor_plan`, `php_code_review` and `php_write_tests`, with live
  completions for PHP symbols and workspace files.

Mutating tools and commands that execute external PHP tools (tests, analyzers,
formatters, refactorings) require a trusted workspace.

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `openphp.php.executable` | `php` | PHP used to run files and the built-in server. |
| `openphp.php.version` | (empty) | The PHP version the code is for, such as `8.2`; empty takes it from composer.json. Syntax a later version added is an error. |
| `openphp.composer.executable` | `composer` | Composer used by the Composer commands. |
| `openphp.server.address` | `localhost:8000` | Where the built-in server listens. |
| `openphp.server.documentRoot` | (empty) | Document root; `public` when it exists, else the workspace folder. |
| `openphp.index.exclude` | `**/node_modules/**`, `**/.git/**`, `**/vendor/**/{Tests,tests}/**` | Globs left out of the index. |
| `openphp.index.maxFileSize` | `1000000` | Larger files are not indexed. |
| `openphp.diagnostics.enable` | `true` | Report problems while typing. Off turns every OpenPHP diagnostic off. |
| `openphp.diagnostics.scope` | `open` | `open` lists the problems of open files; `workspace` those of every PHP file, checked in the background and again after files change. |
| `openphp.diagnostics.exclude` | `["**/vendor/**"]` | Globs of files whose problems are not reported; their declarations are still indexed. |
| `openphp.diagnostics.problems` | `true` | Report problems beyond syntax errors. |
| `openphp.diagnostics.undefinedSymbols` | `true` | Report classes and functions that are declared nowhere. |
| `openphp.diagnostics.severity` | `{}` | A problem's severity by its code (`error`, `warning`, `information`, `hint`) or `off`, as in `{ "unused-variable": "hint" }`. Syntax errors keep theirs. |
| `openphp.phpstan.run` | `onSave` | When the project's PHPStan analyses a file: `onSave`, or `never`, which leaves it to Analyse Workspace. |
| `openphp.phpstan.command` | (empty) | The command that runs PHPStan; `vendor/bin/phpstan` with the PHP executable when empty, where it is installed. |
| `openphp.psalm.run` | `onSave` | The same for Psalm. |
| `openphp.psalm.command` | (empty) | The command that runs Psalm; `vendor/bin/psalm` when empty. |
| `openphp.phpcs.run` | `onSave` | The same for PHP_CodeSniffer. |
| `openphp.phpcs.command` | (empty) | The command that runs phpcs; `vendor/bin/phpcs` when empty. |
| `openphp.format.preset` | `none` | A coding style: `psr12`, `per`, `laravel`, `wordpress` or `drupal`. It sets the brace style, indentation, alignment and trailing commas as the style asks; each of those set in any settings wins over it. Rules beyond white space and braces, such as WordPress's spaces inside parentheses, are left to the style's own tool. |
| `openphp.format.braces` | `keep` | Where Format Document puts opening braces: `keep`, `per`, `allman` or `k&r`. |
| `openphp.format.align` | `false` | Line up the `=` of consecutive assignments and the `=>` of consecutive array items. |
| `openphp.format.trailingCommas` | `false` | End a multi-line array, and the calls and parameter lists the project's PHP version allows, with a comma. |
| `openphp.format.wrapAt` | `0` | Put a list's items one to a line when its line is wider than this; `0` leaves lines as they are. |
| `openphp.format.html` | `true` | Format the HTML, CSS and JavaScript around the PHP with the editor's HTML formatter, and indent Blade's block directives. |
| `openphp.format.engine` | `openphp` | What formats the PHP: `openphp`, `phpCsFixer` for the project's PHP CS Fixer, or `phpcbf` for PHP_CodeSniffer's fixer, each with the project's rules. |
| `openphp.phpCsFixer.command` | (empty) | The command that runs PHP CS Fixer, which is given the file on stdin; `vendor/bin/php-cs-fixer` with the PHP executable when empty. |
| `openphp.phpcbf.command` | (empty) | The command that runs phpcbf, which is given the file on stdin; `vendor/bin/phpcbf` when empty. |
| `openphp.paste.addImports` | `true` | Add the `use` lines pasted code needs to name the classes it named where it was copied. |
| `openphp.files.updateNamespaces` | `prompt` | When a file or folder is moved to a folder composer.json maps to another namespace, update the classes' namespace and the files that name them: `prompt`, `always` or `never`. |
| `openphp.files.renameClass` | `prompt` | When a file named after the one class it declares is renamed, rename the class and every name of it: `prompt`, `always` or `never`. |
| `openphp.files.moveWithNamespace` | `prompt` | When a namespace is renamed on its `namespace` line, move its files to the folder composer.json maps to the new name: `prompt`, `always` or `never`. |
| `openphp.inlayHints.parameterNames` | `literals` | `none`, `literals` or `all`. |
| `openphp.inlayHints.variableTypes` | `false` | Show the type of a variable assigned a value whose type is not written, and of a closure's untyped parameter. |
| `openphp.inlayHints.returnTypes` | `false` | Show the return type of a function that declares none. |
| `openphp.todo.keywords` | `TODO`, `FIXME`, `HACK`, `XXX`, `BUG` | Words marked where a comment holds them, matched in upper case as written. An empty list marks nothing. |
| `openphp.codeLens.references` | `true` | Show a reference count above classes, functions and methods. |
| `openphp.codeLens.implementations` | `true` | Show an implementation count above what can be implemented or overridden. |
| `openphp.codeLens.overrides` | `true` | Show the method a method overrides or implements above it. |
| `openphp.phpunit.command` | (empty) | The command that runs PHPUnit; `vendor/bin/phpunit` with the PHP executable when empty. |
| `openphp.pest.command` | (empty) | The command that runs Pest; `vendor/bin/pest` with the PHP executable when empty. Setting it shows the folder's Pest tests. |
| `openphp.mcp.enabled` | `true` | Expose OpenPHP's in-process loopback MCP server (`127.0.0.1`) to VS Code and compatible AI agents. Turn off if you only use built-in Language Model tools. |

OpenPHP turns off VS Code's basic PHP suggestions (`php.suggest.basic`) by
default so built-in functions are not listed twice, and its PHP validation
(`php.validate.enable`), which needs PHP on the machine and reports the syntax
errors OpenPHP already reports.

When the PHP executable cannot be found, running a file or the built-in
server says so and offers the setting. Run Current File gives PHP the file's
path from the workspace folder, so an `openphp.php.executable` that wraps a
container works when the folder is the container's working directory.

In an untrusted workspace, OpenPHP runs nothing: no PHP, Composer, tests or
analyzers. Language features still work there.

## Left out, and why

- **Joining lines, and breaking anything but a list.** A list written over
  several lines was laid out on purpose, so it is never pulled onto one; a
  long chain of `->` calls or of operators is not broken. The formatter adds
  no token but a list's trailing comma, and proves the rest are unchanged.
- **Laravel's run-time names.** What the framework binds itself, such as
  `'cache'` or `'db'`, comes from it as it runs, and Blade templates get no type
  checking. Views, config keys, translations, named routes and Eloquent
  columns are linked, because each is written in a file of the project; a
  route named in more than one place, or under a group's prefix, is not, and
  neither is a column a migration adds with raw SQL or in a loop.
- **Stubs for extensions outside the official PHP image.** The bundled stubs
  hold about 3,350 declarations generated from PHP 8.5's own reflection, each
  with the PHP manual's description where the manual has one. An extension
  the image lacks has neither.
- **More of the manual than a first paragraph.** A description is the
  manual's one-line summary, and the first paragraph of what it says about
  each parameter and the return value. Examples, notes and changelogs stay on
  the manual's page, which the hover links to.
- **Type inference across branches.** A variable's type is its last
  assignment before the caret in source order, narrowed by the tests listed
  above. Types that depend on which branch ran are not merged.
- **Analyzers beyond PHPStan, Psalm and PHP_CodeSniffer.** Those three and
  the two fixers are run, each tested against the real tool; others, such as
  PHP Mess Detector, are not yet, and run from a task or Composer script.

## How it was checked

- The parser was run over PHP's own test suite and the source inside
  PHPUnit's PHAR, 23,974 files, and its verdict compared with `php -l` on
  each: no valid file is reported as a syntax error, and every invalid file
  is reported. One of them nests 17,000 brackets, past what PHP's parser has
  room for; where so many are open at once the editor says so, and below the
  line that `php -l` was asked to draw it says nothing.
- 130,000 more files were made by changing one token of a valid file:
  deleting it, repeating it, swapping two, splicing in a keyword or an
  operator, cutting the file short. PHP accepts 21,290 of them and none of
  those is reported. All 108,710 that PHP rejects are reported. The last
  70,000 were made in seven rounds after the rules were written, each from a
  new seed, and what each round found was fixed before the next was made.
- The first 110,000 of those files were then opened, checked, formatted
  and asked for hover, completion, signature help, references,
  implementations, call hierarchy and code actions at about 26 places each.
  Across those 2.87 million places nothing threw, and no single answer took
  longer than 20 ms.
- What PHP's compiler refuses in code that parses (`src/core/compile.ts`) was
  written from 79 sets of snippets either side of each rule, with `php -l`
  giving the verdict on every one; `compile.test.ts` replays 2,290 of them
  from `fixtures/compile`. It was then run over 250,000 generated files,
  170,000 of classes that extend each other with random members and 80,000
  of random statements built from a grammar. PHP accepts 99,867 of them and
  none is reported; all 150,133 it rejects are reported. The last 80,000
  were made in four rounds from new seeds, and what each round found was
  fixed before the next. Where a rule needs something the file does not
  hold, a parent class in another file or a constant's value, nothing is
  reported.
- The Problems rules that predict an error PHP raises (too few arguments, an
  argument's type, an undefined method, an undefined class constant or static
  property, a method out of the caller's reach, a class that cannot be
  instantiated, an unimplemented method) were run over the same files, and
  each report compared with what PHP does when it runs the file. Where the
  two differ, PHP stopped on an earlier error or never reached the line.
- The formatter's output for 20,320 files has the tokens PHP's tokenizer gave
  the originals, white space inside a token included: what is written between
  `yield` and `from` is one token to PHP, and is left as it is.
- Every refactoring offered at 40 places in each of PHP's test files, at the
  caret, on the expression there and on the statement around it, was applied
  and the result parsed again: none of the 184,985 results is refused, and
  `php -l` accepts a sample of 616 of them.
- Extract to Method and Extract to Function were checked by running PHP. Up
  to three extractions were made in every fourth test file, and PHP ran each
  file before and after, with the output compared, line numbers and stack
  frames aside. That found twelve ways an extraction changed what the code
  did, from a static property taken for a variable to a value a loop carries
  into its next turn, and each is now refused or handled. Of the 1,909 pairs
  1,870 now print the same, 17 do not repeat themselves, and 22 differ. Each
  difference is one of these: a line number in the output, reflection that
  lists the new method, the moment a local object's destructor runs, the
  order of warnings for a variable that was never set, or a by-reference
  argument that the called function keeps hold of.
- Extract Interface was made for every class PHP's test files declare at the
  top level, 1,862 of them. Each file was then run with the interface declared
  first. 1,838 print what they printed before, and 21 do not repeat
  themselves. In one, a `#[\Override]` that PHP refused now holds, since the
  interface declares the method. In the other two, a resource's number moved
  up by one.
- Convert to String Interpolation was applied at up to three concatenations
  in every test file, 2,685 changes in all, and PHP ran each file before and
  after. 2,614 print the same, and 51 give different output even when run
  twice unchanged. The other 20 differ for reasons outside the change: a file
  that prints its own source or size, a CPU timing, a random pick.
- Convert to Match was checked on 2,000 generated functions. Each switches
  over a typed parameter and is called with the values where `==` and `===`
  part ways: `'1'` and `' 1'`, `'1e1'` and `'10'`, `''`, `0`, `true`. All
  1,111 that were converted print the same as before.
- Completion after `function` was taken in a class extending each of up to
  two classes in every test file, once after `public` and once after
  `public static`, and every method it offered was declared as offered:
  5,970 methods in 3,355 files. PHP ran each file. Apart from what the added
  class itself causes (a deprecation that names it, a file that ends without a
  `;` before it, a second run finding what the first left behind), PHP
  accepted them all.
- The PHP version check rests on 76 snippets in `fixtures/versions`, each
  linted by PHP 7.4 through 8.5, and the unit tests hold the rules to the
  version that first accepted each one. Over PHP's test files, 2,091 files
  hold syntax some version before 8.5 lacks, and each was linted by the PHP
  before the newest version found in it. That PHP refused every one.
- The manual's descriptions were counted in the stubs: 1,211 of the 1,212
  functions have one, 1,369 of 1,681 methods, 234 of 255 classes and 1,519 of
  2,197 constants. The rest are names the manual has no page or entry for.
- The manual link was followed for one in forty of the built-in functions,
  classes and methods: 73 of 76 go straight to a page, and the other three
  (an alias, `clone`, `__PHP_Incomplete_Class`) to a search for the name.
- Duplicate array keys were checked against `count()`: in 3,777 arrays of
  literal keys from PHP's test files, PHP's count and OpenPHP's agree, 105 of
  them with a key written twice.
- Inputs built to be slow or deep (twenty thousand nested brackets, two
  hundred thousand statements, a class with twenty thousand methods, a chain
  of five thousand classes, and one in which every class overrides the same
  method) are answered without a crash; code nested too deep
  to follow is left without analysis, and without a complaint unless PHP's
  parser would run out of room for it too.

### Speed

Each operation has a budget, and the budget is checked rather than assumed.
The interactive ones get one frame of a 60 Hz display at the 99th percentile
and a tenth of a second at worst, which is where a response stops feeling
immediate. Measured on one core of a desktop machine, against one index of
22,407 files (PHP's test suite and the stubs), at 40 places in each of 1,121
files:

| Operation | Median | 99th percentile | Slowest | Budget (99th, slowest) |
| --- | ---: | ---: | ---: | ---: |
| An edit: parse the file again and replace it in the index | 0.02 ms | 0.27 ms | 2.3 ms | 16 ms, 100 ms |
| An edit followed by completion, every cache cold | 0.10 ms | 0.65 ms | 2.4 ms | 16 ms, 100 ms |
| Completion | 0.005 ms | 0.56 ms | 2.0 ms | 16 ms, 100 ms |
| Hover | 0.001 ms | 0.011 ms | 0.8 ms | 16 ms, 100 ms |
| Signature help | 0.001 ms | 0.010 ms | 0.6 ms | 16 ms, 100 ms |
| Go to Definition | 0.001 ms | 0.006 ms | 0.2 ms | 16 ms, 100 ms |
| Go to Type Definition | 0.001 ms | 0.005 ms | 0.2 ms | 16 ms, 100 ms |
| Expand Selection | 0.001 ms | 0.002 ms | 0.1 ms | 16 ms, 100 ms |
| Inline values at a pause | 0.001 ms | 0.012 ms | 0.4 ms | 16 ms, 100 ms |
| Workspace symbol search, a letter at a time | 2.9 ms | 4.6 ms | 13 ms | 16 ms, 100 ms |
| Inlay hints for a file, every kind on | 0.03 ms | 0.25 ms | 6.6 ms | 50 ms, 1 s |
| Semantic colors for sixty lines in view | 0.01 ms | 0.14 ms | 0.5 ms | 16 ms, 100 ms |
| Code actions, at the caret and on a selection | 0.02 ms | 2.4 ms | 8.8 ms | 50 ms, 1 s |
| Folding and links for a file | 0.03 ms | 0.28 ms | 7.3 ms | 50 ms, 1 s |
| Code lenses for a file | 0.001 ms | 1.0 ms | 2.1 ms | 50 ms, 1 s |
| Find All References | 0.007 ms | 0.16 ms | 5.2 ms | 100 ms, 1 s |
| Dependants, in one file | 0.006 ms | 0.14 ms | 3.4 ms | 100 ms, 1 s |
| Dependencies of a whole file | 0.01 ms | 0.07 ms | 1.0 ms | 50 ms, 1 s |
| Go to Implementation | 0.001 ms | 0.21 ms | 2.7 ms | 100 ms, 1 s |
| Problems for a file, the compiler's rules included | 0.08 ms | 0.57 ms | 9.5 ms | 50 ms, 1 s |
| Format a file | 0.04 ms | 0.30 ms | 6.1 ms | 50 ms, 1 s |

The numbers move by a factor of two between runs on a machine doing other
work; the budgets are what is held. Each has more than ten times the room
except workspace symbol search, which looks at every declaration in the
workspace on each keystroke and has three times the room at this size.

Indexing has a budget of 20 MB of source a second from a cold start, so that
100 MB of PHP is indexed within five seconds of processor time; it measured
between 24 and 27 MB/s. In the editor most of the wait is reading the
files. A file of one to two megabytes that a generator wrote has a budget of
one second for everything at once (parse, index, problems, the compiler's
rules, a hover, a completion and formatting); the slowest of 24 such files,
2.6 MB of statements and so larger than the budget's file, takes 0.5 s, and
took 1.0 s in a run made while the machine was busy.
Extract to Function over a generated function of 50,000 statements (1.4 MB)
takes 0.16 s with the whole body selected.
`src/core/index.test.ts` holds ten of them to a limit loose enough for any
machine and tight enough to catch a walk that is quadratic in a file's
length.

## Developing

    npm install
    npm run check             type check, build, unit tests
    npm run test:integration  the same features driven inside a real VS Code
    npm run generate:stubs    rebuild stubs/ from the pinned PHP image (needs Docker)
    npm run l10n              rewrite l10n/bundle.l10n.json from the messages in src/

The same image carries Xdebug and PHPUnit, and the integration suite debugs
the fixture and runs its tests in it. Without the image those suites are
skipped and say so.

Pause works only on Linux, so the suite cannot reach it from a Windows
host. It was checked by hand with Xdebug 3.5 in that image and Node 22 sharing
its network. The adapter's DBGp code took the control socket's name from
Xdebug's first message, then set the script running and sent `pause` to the
socket. The `run` then answered with a break inside the script's loop.

Press F5 with "Run Extension (fixture project)" to try a build by hand against
`fixtures/workspace`. See `AGENTS.md` for the layout and the rules
the code follows.

## Credits

The descriptions of PHP's own functions, methods, classes and constants are
from the [PHP Manual](https://www.php.net/manual/en/), copyright the PHP
Documentation Group, used under the
[Creative Commons Attribution 3.0 License](https://creativecommons.org/licenses/by/3.0/).
Each is the manual's summary and the first paragraph of what it says about a
parameter or a return value, as plain text. They are in `stubs/`, written
there by `scripts/generate-stubs.php` from the manual's source at the commit
`scripts/php/Dockerfile` names. The few hundred names the manual does not
describe have OpenPHP's own words, from `scripts/descriptions.php`.
