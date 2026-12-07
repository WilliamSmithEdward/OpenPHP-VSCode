# Debugging

The debugger needs Xdebug 3 installed in the PHP that runs the code.

- **A script.** Open it and press F5. Xdebug is switched on for that run.
- **A web request.** Use Listen for Xdebug, then make the request with
  Xdebug's trigger, such as the cookie `XDEBUG_SESSION=1`.
- **PHP in a container.** Add `pathMappings` to the launch configuration, from
  where PHP sees the files to where they are here. The Debug Console says so
  when Xdebug runs a file the editor cannot find.
- **A shared server.** Add `"proxy": {}` to register with a DBGp proxy under
  your login name, or give it a `key`.

Breakpoints take conditions, hit counts and log messages.
