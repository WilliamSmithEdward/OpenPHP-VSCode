# Formatting

Format Document sets each line's indent from the brackets around it, adds a
space where one is plainly missing, and trims line ends. Before it changes
anything, it checks that the result has exactly the tokens the file had, so
the code means the same.

`openphp.format.braces` says where an opening brace goes:

```php
// per: declarations on the next line, the rest on the same line
function run(): void
{
    if ($ready) {
    }
}

// allman: every brace on its own line
// k&r: every brace on the line it opens
```

A file with a syntax error, or with HTML around its PHP, is left alone.
