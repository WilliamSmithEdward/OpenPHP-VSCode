<?php

// Declarations of PHP's `pcre` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.

namespace
{
    const PREG_PATTERN_ORDER = 1;
    /**
     * Orders results so that $matches[0] is an array of first set of matches, $matches[1] is an array of second set of matches, and so on.
     */
    const PREG_SET_ORDER = 2;
    /**
     * If this flag is passed, for every occurring match the appendant string offset (in bytes) will also be returned. Note that this changes the value of $matches into an array of arrays where every element is an array consisting of the matched string at offset 0 and its string offset into $subject at offset 1.
     */
    const PREG_OFFSET_CAPTURE = 256;
    /**
     * If this flag is passed, unmatched subpatterns are reported as null; otherwise they are reported as an empty string.
     */
    const PREG_UNMATCHED_AS_NULL = 512;
    const PREG_SPLIT_NO_EMPTY = 1;
    /**
     * If this flag is set, parenthesized expression in the delimiter pattern will be captured and returned as well.
     */
    const PREG_SPLIT_DELIM_CAPTURE = 2;
    /**
     * If this flag is set, for every occurring match the appendant string offset will also be returned. Note that this changes the return value in an array where every element is an array consisting of the matched string at offset 0 and its string offset into $subject at offset 1.
     */
    const PREG_SPLIT_OFFSET_CAPTURE = 4;
    const PREG_GREP_INVERT = 1;
    const PREG_NO_ERROR = 0;
    const PREG_INTERNAL_ERROR = 1;
    const PREG_BACKTRACK_LIMIT_ERROR = 2;
    const PREG_RECURSION_LIMIT_ERROR = 3;
    const PREG_BAD_UTF8_ERROR = 4;
    const PREG_BAD_UTF8_OFFSET_ERROR = 5;
    const PREG_JIT_STACKLIMIT_ERROR = 6;
    const PCRE_VERSION = '10.44 2024-06-07';
    const PCRE_VERSION_MAJOR = 10;
    const PCRE_VERSION_MINOR = 44;
    const PCRE_JIT_SUPPORT = true;
    /**
     * Perform a regular expression match
     *
     * @param string $pattern The pattern to search for, as a string.
     * @param string $subject The input string.
     * @param mixed $matches If $matches is provided, then it is filled with the results of search. $matches[0] will contain the text that matched the full pattern, $matches[1] will have the text that matched the first captured parenthesized subpattern, and so on.
     * @param int $flags $flags can be a combination of the following flags:
     * @param int $offset Normally, the search starts from the beginning of the subject string. The optional parameter $offset can be used to specify the alternate place from which to start the search (in bytes).
     * @return int|false preg_match() returns 1 if the $pattern matches given $subject, 0 if it does not, or false on failure.
     */
    function preg_match(string $pattern, string $subject, &$matches = null, int $flags = 0, int $offset = 0): int|false {}
    /**
     * Perform a global regular expression match
     *
     * @param string $pattern The pattern to search for, as a string.
     * @param string $subject The input string.
     * @param mixed $matches Array of all matches in multi-dimensional array ordered according to $flags.
     * @param int $flags If no order flag is given, PREG_PATTERN_ORDER is assumed.
     * @param int $offset Normally, the search starts from the beginning of the subject string. The optional parameter $offset can be used to specify the alternate place from which to start the search (in bytes).
     * @return int|false Returns the number of full pattern matches (which might be zero), or false on failure.
     */
    function preg_match_all(string $pattern, string $subject, &$matches = null, int $flags = 0, int $offset = 0): int|false {}
    /**
     * Perform a regular expression search and replace
     *
     * @param array|string $pattern The pattern to search for. It can be either a string or an array with strings.
     * @param array|string $replacement The string or an array with strings to replace. If this parameter is a string and the $pattern parameter is an array, all patterns will be replaced by that string. If both $pattern and $replacement parameters are arrays, each $pattern will be replaced by the $replacement counterpart. If there are fewer elements in the $replacement array than in the $pattern array, any extra $patterns will be replaced by an empty string.
     * @param array|string $subject The string or an array with strings to search and replace.
     * @param int $limit The maximum possible replacements for each pattern in each $subject string. Defaults to -1 (no limit).
     * @param mixed $count If specified, this variable will be filled with the number of replacements done.
     * @return array|string|null preg_replace() returns an array if the $subject parameter is an array, or a string otherwise.
     */
    function preg_replace(array|string $pattern, array|string $replacement, array|string $subject, int $limit = -1, &$count = null): array|string|null {}
    /**
     * Perform a regular expression search and replace
     *
     * @return array|string|null Returns an array if the $subject parameter is an array, or a string otherwise.
     */
    function preg_filter(array|string $pattern, array|string $replacement, array|string $subject, int $limit = -1, &$count = null): array|string|null {}
    /**
     * Perform a regular expression search and replace using a callback
     *
     * @param array|string $pattern The pattern to search for. It can be either a string or an array with strings.
     * @param callable $callback A callback that will be called and passed an array of matched elements in the $subject string. The callback should return the replacement string. This is the callback signature:
     * @param array|string $subject The string or an array with strings to search and replace.
     * @param int $limit The maximum possible replacements for each pattern in each $subject string. Defaults to -1 (no limit).
     * @param mixed $count If specified, this variable will be filled with the number of replacements done.
     * @param int $flags $flags can be a combination of the PREG_OFFSET_CAPTURE and PREG_UNMATCHED_AS_NULL flags, which influence the format of the matches array. See the description in preg_match() for more details.
     * @return array|string|null preg_replace_callback() returns an array if the $subject parameter is an array, or a string otherwise. On errors the return value is null
     */
    function preg_replace_callback(array|string $pattern, callable $callback, array|string $subject, int $limit = -1, &$count = null, int $flags = 0): array|string|null {}
    /**
     * Perform a regular expression search and replace using callbacks
     *
     * @param array $pattern An associative array mapping patterns (keys) to callables (values).
     * @param array|string $subject The string or an array with strings to search and replace.
     * @param int $limit The maximum possible replacements for each pattern in each $subject string. Defaults to -1 (no limit).
     * @param mixed $count If specified, this variable will be filled with the number of replacements done.
     * @param int $flags $flags can be a combination of the PREG_OFFSET_CAPTURE and PREG_UNMATCHED_AS_NULL flags, which influence the format of the matches array. See the description in preg_match() for more details.
     * @return array|string|null preg_replace_callback_array() returns an array if the $subject parameter is an array, or a string otherwise. On errors the return value is null
     */
    function preg_replace_callback_array(array $pattern, array|string $subject, int $limit = -1, &$count = null, int $flags = 0): array|string|null {}
    /**
     * Split string by a regular expression
     *
     * @param string $pattern The pattern to search for, as a string.
     * @param string $subject The input string.
     * @param int $limit If specified, then only substrings up to $limit are returned with the rest of the string being placed in the last substring. A $limit of -1 or 0 means "no limit".
     * @param int $flags $flags can be any combination of the following flags (combined with the | bitwise operator):
     * @return array|false Returns an array containing substrings of $subject split along boundaries matched by $pattern, or false on failure.
     */
    function preg_split(string $pattern, string $subject, int $limit = -1, int $flags = 0): array|false {}
    /**
     * Quote regular expression characters
     *
     * @param string $str The input string.
     * @param ?string $delimiter If the optional $delimiter is specified, it will also be escaped. This is useful for escaping the delimiter that is required by the PCRE functions. The / is the most commonly used delimiter.
     * @return string Returns the quoted (escaped) string.
     */
    function preg_quote(string $str, ?string $delimiter = null): string {}
    /**
     * Return array entries that match the pattern
     *
     * @param string $pattern The pattern to search for, as a string.
     * @param array $array The input array.
     * @param int $flags If set to PREG_GREP_INVERT, this function returns the elements of the input array that do not match the given $pattern.
     * @return array|false Returns an array indexed using the keys from the $array array, or false on failure.
     */
    function preg_grep(string $pattern, array $array, int $flags = 0): array|false {}
    /**
     * Returns the error code of the last PCRE regex execution
     *
     * @return int Returns one of the following constants (explained on their own page):
     */
    function preg_last_error(): int {}
    /**
     * Returns the error message of the last PCRE regex execution
     *
     * @return string Returns the error message on success, or "No error" if no error has occurred.
     */
    function preg_last_error_msg(): string {}
}
