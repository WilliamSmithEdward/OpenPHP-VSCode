<?php

// Declarations of PHP's `readline` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * The library which is used for readline support; currently either readline or libedit.
     */
    const READLINE_LIB = 'readline';
    /**
     * Reads a line
     *
     * @param ?string $prompt You may specify a string with which to prompt the user.
     * @return string|false Returns a single string from the user. The line returned has the ending newline removed. If there is no more data to read, then false is returned.
     */
    function readline(?string $prompt = null): string|false {}
    /**
     * Gets/sets various internal readline variables
     *
     * @param ?string $var_name A variable name.
     * @param mixed $value If provided, this will be the new value of the setting.
     * @return mixed If called with no parameters, this function returns an array of values for all the settings readline uses. The elements will be indexed by the following values: done, end, erase_empty_line, library_version, line_buffer, mark, pending_input, point, prompt, readline_name, and terminal_name. The array will only contain those elements which are supported by the library used to built the readline extension.
     */
    function readline_info(?string $var_name = null, $value = null): mixed {}
    /**
     * Adds a line to the history
     *
     * @param string $prompt The line to be added in the history.
     * @return true Always returns true.
     */
    function readline_add_history(string $prompt): true {}
    /**
     * Clears the history
     *
     * @return true Always returns true.
     */
    function readline_clear_history(): true {}
    /**
     * Lists the history
     *
     * @return array Returns an array of the entire command line history. The elements are indexed by integers starting at zero.
     */
    function readline_list_history(): array {}
    /**
     * Reads the history
     *
     * @param ?string $filename Path to the filename containing the command history.
     * @return bool Returns true on success or false on failure.
     */
    function readline_read_history(?string $filename = null): bool {}
    /**
     * Writes the history
     *
     * @param ?string $filename Path to the saved file.
     * @return bool Returns true on success or false on failure.
     */
    function readline_write_history(?string $filename = null): bool {}
    /**
     * Registers a completion function
     *
     * @param callable $callback You must supply the name of an existing function which accepts a partial command line and returns an array of possible matches.
     * @return bool Returns true on success or false on failure.
     */
    function readline_completion_function(callable $callback): bool {}
    /**
     * Initializes the readline callback interface and terminal, prints the prompt and returns immediately
     *
     * @param string $prompt The prompt message.
     * @param callable $callback The $callback function takes one parameter; the user input returned.
     * @return true Always returns true.
     */
    function readline_callback_handler_install(string $prompt, callable $callback): true {}
    /**
     * Reads a character and informs the readline callback interface when a line is received
     */
    function readline_callback_read_char(): void {}
    /**
     * Removes a previously installed callback handler and restores terminal settings
     *
     * @return bool Returns true if a previously installed callback handler was removed, or false if one could not be found.
     */
    function readline_callback_handler_remove(): bool {}
    /**
     * Redraws the display
     */
    function readline_redisplay(): void {}
    /**
     * Inform readline that the cursor has moved to a new line
     */
    function readline_on_new_line(): void {}
}
