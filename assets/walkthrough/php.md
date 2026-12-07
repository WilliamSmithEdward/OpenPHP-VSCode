# The PHP executable

OpenPHP's language features need no PHP at all: the parser, the index and the
stubs for PHP's built-ins are part of the extension.

PHP itself is used to run a file, to start the built-in web server, and to
run PHPUnit and Pest. The Launchpad's PHP row shows the version it found.

PHP in a container works too. Point `openphp.php.executable` at a script that
runs it there, for example:

```sh
#!/bin/sh
exec docker compose exec -T app php "$@"
```

In an untrusted workspace nothing is run.
