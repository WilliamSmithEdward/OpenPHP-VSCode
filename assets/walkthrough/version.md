# The PHP version

With a version set, syntax that a later PHP added is an error where it is
written: a `match` in code for PHP 7.4, a property hook in code for 8.3.

The version is read from, in order:

1. the `openphp.php.version` setting;
2. `config.platform.php` in composer.json;
3. the lowest version `require.php` in composer.json allows.

Without any of them, nothing is reported. The version in use shows beside
the language name in the status bar while a PHP file is open.
