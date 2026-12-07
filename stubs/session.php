<?php

// Declarations of PHP's `session` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Return value of session_status() if sessions are disabled.
     */
    const PHP_SESSION_DISABLED = 0;
    /**
     * Return value of session_status() if sessions are enabled, but no session exists.
     */
    const PHP_SESSION_NONE = 1;
    /**
     * Return value of session_status() if sessions are enabled, and a session exists.
     */
    const PHP_SESSION_ACTIVE = 2;
    /**
     * Get and/or set the current session name
     *
     * @param ?string $name The session name references the name of the session, which is used in cookies and URLs (e.g. PHPSESSID). It should contain only alphanumeric characters; it should be short and descriptive (i.e. for users with enabled cookie warnings). If $name is specified and not null, the name of the current session is changed to its value.
     * @return string|false Returns the name of the current session. If $name is given and function updates the session name, name of the old session is returned, or false on failure.
     */
    function session_name(?string $name = null): string|false {}
    /**
     * Get and/or set the current session module
     *
     * @param ?string $module If $module is specified and not null, that module will be used instead. Passing "user" to this parameter is forbidden. Instead session_set_save_handler() has to be called to set a user defined session handler.
     * @return string|false Returns the name of the current session module, or false on failure.
     */
    function session_module_name(?string $module = null): string|false {}
    /**
     * Get and/or set the current session save path
     *
     * @param ?string $path Session data path. If specified and not null, the path to which data is saved will be changed. session_save_path() needs to be called before session_start() for that purpose.
     * @return string|false Returns the path of the current directory used for data storage, or false on failure.
     */
    function session_save_path(?string $path = null): string|false {}
    /**
     * Get and/or set the current session id
     *
     * @param ?string $id If $id is specified and not null, it will replace the current session id. session_id() needs to be called before session_start() for that purpose. Depending on the session handler, not all characters are allowed within the session id. For example, the file session handler only allows characters in the range [a-zA-Z0-9,-]!
     * @return string|false session_id() returns the session id for the current session or the empty string ("") if there is no current session (no current session id exists). On failure, false is returned.
     */
    function session_id(?string $id = null): string|false {}
    /**
     * Create new session id
     *
     * @param string $prefix If $prefix is specified, new session id is prefixed by $prefix. Not all characters are allowed within the session id. Characters in the range [a-zA-Z0-9,-] are allowed. Maximum length is 256 characters.
     * @return string|false session_create_id() returns new collision free session id for the current session. If it is used without active session, it omits collision check. On failure, false is returned.
     */
    function session_create_id(string $prefix = ''): string|false {}
    /**
     * Update the current session id with a newly generated one
     *
     * @param bool $delete_old_session Whether to delete the old associated session file or not. You should not delete old session if you need to avoid races caused by deletion or detect/avoid session hijack attacks.
     * @return bool Returns true on success or false on failure.
     */
    function session_regenerate_id(bool $delete_old_session = false): bool {}
    /**
     * Decodes session data from a session encoded string
     *
     * @param string $data The encoded data to be stored.
     * @return bool Returns true on success or false on failure.
     */
    function session_decode(string $data): bool {}
    /**
     * Encodes the current session data as a session encoded string
     *
     * @return string|false Returns the contents of the current session encoded, or false on failure.
     */
    function session_encode(): string|false {}
    /**
     * Destroys all data registered to a session
     *
     * @return bool Returns true on success or false on failure.
     */
    function session_destroy(): bool {}
    /**
     * Free all session variables
     *
     * @return bool Returns true on success or false on failure.
     */
    function session_unset(): bool {}
    /**
     * Perform session data garbage collection
     *
     * @return int|false session_gc() returns the number of deleted session entries on success, or false on failure.
     */
    function session_gc(): int|false {}
    /**
     * Get the session cookie parameters
     *
     * @return array Returns an array with the current session cookie information, the array contains the following items:
     */
    function session_get_cookie_params(): array {}
    /**
     * Write session data and end session
     *
     * @return bool Returns false if no session is active, true otherwise. true is also returned if the save handler fails to write the session data.
     */
    function session_write_close(): bool {}
    /**
     * Discard session array changes and finish session
     *
     * @return bool Returns true on success or false on failure.
     */
    function session_abort(): bool {}
    /**
     * Re-initialize session array with original values
     *
     * @return bool Returns true on success or false on failure.
     */
    function session_reset(): bool {}
    /**
     * Returns the current session status
     */
    function session_status(): int {}
    /**
     * Session shutdown function
     */
    function session_register_shutdown(): void {}
    /**
     * session_write_close()
     */
    function session_commit(): bool {}
    /**
     * Sets user-level session storage functions
     *
     * @param mixed $open A callable with the following signature: boolopen string$savePath string$sessionName
     * @param mixed $close A callable with the following signature: boolclose
     * @param callable $read A callable with the following signature: stringfalseread string$sessionId
     * @param callable $write A callable with the following signature: boolwrite string$sessionId string$data
     * @param callable $destroy A callable with the following signature: booldestroy string$sessionId
     * @param callable $gc A callable with the following signature: boolgc int$lifetime
     * @param ?callable $create_sid A callable with the following signature: stringcreate_sid
     * @param ?callable $validate_sid A callable with the following signature: boolvalidate_sid string$key
     * @param ?callable $update_timestamp A callable with the following signature: boolupdate_timestamp string$key string$val
     * @return bool Returns true on success or false on failure.
     */
    function session_set_save_handler($open, $close = null, callable $read = null, callable $write = null, callable $destroy = null, callable $gc = null, ?callable $create_sid = null, ?callable $validate_sid = null, ?callable $update_timestamp = null): bool {}
    /**
     * Get and/or set the current cache limiter
     *
     * @param ?string $value If $value is specified and not null, the name of the current cache limiter is changed to the new value.
     * @return string|false Returns the name of the current cache limiter. On failure to change the value, false is returned.
     */
    function session_cache_limiter(?string $value = null): string|false {}
    /**
     * Get and/or set current cache expire
     *
     * @param ?int $value If $value is given and not null, the current cache expire is replaced with $value.
     * @return int|false Returns the current setting of session.cache_expire. The value returned should be read in minutes, defaults to 180. On failure to change the value, false is returned.
     */
    function session_cache_expire(?int $value = null): int|false {}
    /**
     * Set the session cookie parameters
     *
     * @param array|int $lifetime_or_options When using the first signature, lifetime of the session cookie, defined in seconds.
     * @param ?string $path Path on the domain where the cookie will work. Use a single slash ('/') for all paths on the domain.
     * @param ?string $domain Cookie domain, for example 'www.php.net'. To make cookies visible on all subdomains then the domain must be prefixed with a dot like '.php.net'.
     * @param ?bool $secure If true cookie will only be sent over secure connections.
     * @param ?bool $httponly If set to true then PHP will attempt to send the httponly flag when setting the session cookie.
     * @return bool Returns true on success or false on failure.
     */
    function session_set_cookie_params(array|int $lifetime_or_options, ?string $path = null, ?string $domain = null, ?bool $secure = null, ?bool $httponly = null): bool {}
    /**
     * Start new or resume existing session
     *
     * @param array $options If provided, this is an associative array of options that will override the currently set session configuration directives. The keys should not include the session. prefix.
     * @return bool This function returns true if a session was successfully started, otherwise false.
     */
    function session_start(array $options = []): bool {}
    /**
     * SessionHandlerInterface is an interface which defines the minimal prototype for creating a custom session handler. In order to pass a custom session handler to session_set_save_handler() using its OOP invocation, the class can implement this interface.
     */
    interface SessionHandlerInterface
    {
        /**
         * Initialize session
         *
         * @param string $path The path where to store/retrieve the session.
         * @param string $name The session name.
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function open(string $path, string $name): bool;
        /**
         * Close the session
         *
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function close(): bool;
        /**
         * Read session data
         *
         * @param string $id The session id.
         * @return string|false Returns an encoded string of the read data, or an empty string if no data is stored for the session ID. Returning false reports a failure: session_start() then emits an E_WARNING and returns false. Note this value is returned internally to PHP for processing.
         */
        public function read(string $id): string|false;
        /**
         * Write session data
         *
         * @param string $id The session id.
         * @param string $data The encoded session data. This data is the result of the PHP internally encoding the $_SESSION superglobal to a serialized string and passing it as this parameter. Please note sessions use an alternative serialization method.
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function write(string $id, string $data): bool;
        /**
         * Destroy a session
         *
         * @param string $id The session ID being destroyed.
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function destroy(string $id): bool;
        /**
         * Cleanup old sessions
         *
         * @param int $max_lifetime Sessions that have not updated for the last $max_lifetime seconds will be removed.
         * @return int|false Returns the number of deleted sessions on success, or false on failure. Note this value is returned internally to PHP for processing.
         */
        public function gc(int $max_lifetime): int|false;
    }
    /**
     * SessionIdInterface is an interface which defines optional methods for creating a custom session handler. In order to pass a custom session handler to session_set_save_handler() using its OOP invocation, the class can implement this interface.
     */
    interface SessionIdInterface
    {
        /**
         * Create session ID
         *
         * @return string The new session ID. Note that this value is returned internally to PHP for processing.
         */
        public function create_sid(): string;
    }
    /**
     * SessionUpdateTimestampHandlerInterface is an interface which defines optional methods for creating a custom session handler. In order to pass a custom session handler to session_set_save_handler() using its OOP invocation, the class can implement this interface.
     */
    interface SessionUpdateTimestampHandlerInterface
    {
        /**
         * Validate ID
         *
         * @param string $id The session ID.
         * @return bool Returns true for valid ID, false otherwise. Note that this value is returned internally to PHP for processing.
         */
        public function validateId(string $id): bool;
        /**
         * Update timestamp
         *
         * @param string $id The session ID.
         * @param string $data The session data. The serialized session data may be used to determine whether the session data has changed and therefore should be updated.
         * @return bool Returns true if the timestamp was updated, false otherwise. Note that this value is returned internally to PHP for processing.
         */
        public function updateTimestamp(string $id, string $data): bool;
    }
    /**
     * SessionHandler is a special class that can be used to expose the current internal PHP session save handler by inheritance. There are seven methods which wrap the seven internal session save handler callbacks ($open, $close, $read, $write, $destroy, $gc and $create_sid). By default, this class will wrap whatever internal save handler is set as defined by the session.save_handler configuration directive which is usually $files by default.
     */
    class SessionHandler implements \SessionHandlerInterface, \SessionIdInterface
    {
        /**
         * Initialize session
         *
         * @param string $path The path where to store/retrieve the session.
         * @param string $name The session name.
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function open(string $path, string $name): bool {}
        /**
         * Close the session
         *
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function close(): bool {}
        /**
         * Read session data
         *
         * @param string $id The session id to read data for.
         * @return string|false Returns the encoded session data from the internal save handler, an empty string if it holds no data for the session ID, or false if the internal save handler failed to read. Note this value is returned internally to PHP for processing.
         */
        public function read(string $id): string|false {}
        /**
         * Write session data
         *
         * @param string $id The session id.
         * @param string $data The encoded session data. This data is the result of the PHP internally encoding the $_SESSION superglobal to a serialized string and passing it as this parameter. Please note sessions use an alternative serialization method.
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function write(string $id, string $data): bool {}
        /**
         * Destroy a session
         *
         * @param string $id The session ID being destroyed.
         * @return bool The return value (usually true on success, false on failure). Note this value is returned internally to PHP for processing.
         */
        public function destroy(string $id): bool {}
        /**
         * Cleanup old sessions
         *
         * @param int $max_lifetime Sessions that have not updated for the last $max_lifetime seconds will be removed.
         * @return int|false Returns the number of deleted sessions on success, or false on failure. Note this value is returned internally to PHP for processing.
         */
        public function gc(int $max_lifetime): int|false {}
        /**
         * Return a new session ID
         *
         * @return string A session ID valid for the default session handler.
         */
        public function create_sid(): string {}
    }
}
