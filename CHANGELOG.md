# Changelog

## Unreleased

The first build, version 0.1.0. README.md describes each feature and how it
was checked.

### Language

- A PHP 8.x lexer and parser written for this project, which keep working on
  unfinished code, and an index of the workspace's declarations kept current
  as files and editors change.
- Completion, hover, signature help, Go to Definition, Declaration, Type
  Definition and Implementation, Find All References, highlights, rename,
  the outline, workspace symbols, call and type hierarchies, code lenses,
  inlay hints, semantic colors, folding and Smart Select.
- Types from declarations, doc comments, generics, array shapes and type
  aliases, narrowed by `instanceof`, `is_*()` and `null` tests.
- Stubs for PHP's built-in functions, classes and constants, generated from
  PHP 8.5's reflection.

### Problems and changes to code

- Syntax errors as you type, what PHP's compiler refuses in code that parses,
  and syntax newer than the project's PHP version.
- Problems beyond syntax, each reported only where OpenPHP can stand behind
  it, with quick fixes and line comments that silence them.
- The project's own PHPStan, Psalm and PHP_CodeSniffer, run on save and by
  **Analyse Workspace**.
- Refactorings, among them extract method, function and interface, inline
  variable, and convert to `match`.
- Organize imports, imports added to pasted code, and namespaces updated when
  files move between PSR-4 folders.
- A formatter that moves only whitespace and proves the tokens unchanged, with
  optional brace styles, alignment, trailing commas and wrapping. The
  project's PHP CS Fixer or phpcbf can format instead.

### Running, testing and debugging

- The OpenPHP launchpad: run, debug and profile files, PHP's built-in web
  server, Composer, tests and new PSR-4 classes.
- PHPUnit and Pest tests in the Testing view, with debug, coverage, profile
  and watch runs.
- A step debugger for Xdebug 3, with path mappings for PHP in a container and
  DBGp proxy registration.
- A Profile view for Xdebug's profiles, with costs shown in the editor.
- Composer: script lenses, and installed versions in hovers and hints.

### Frameworks

- Blade templates, with Livewire components.
- Laravel's Eloquent columns, container bindings, facades, gates and
  policies, and `ide.json` files.
- WordPress hooks, Symfony routes and CodeIgniter 3's loaded models.
