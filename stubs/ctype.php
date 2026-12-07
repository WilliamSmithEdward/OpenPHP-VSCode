<?php

// Declarations of PHP's `ctype` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Check for alphanumeric character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is either a letter or a digit, false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_alnum(mixed $text): bool {}
    /**
     * Check for alphabetic character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is a letter from the current locale, false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_alpha(mixed $text): bool {}
    /**
     * Check for control character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is a control character from the current locale, false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_cntrl(mixed $text): bool {}
    /**
     * Check for numeric character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in the string $text is a decimal digit, false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_digit(mixed $text): bool {}
    /**
     * Check for lowercase character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is a lowercase letter in the current locale. When called with an empty string the result will always be false.
     */
    function ctype_lower(mixed $text): bool {}
    /**
     * Check for any printable character(s) except space
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is printable and actually creates visible output (no white space), false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_graph(mixed $text): bool {}
    /**
     * Check for printable character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text will actually create output (including blanks). Returns false if $text contains control characters or characters that do not have any output or control function at all. When called with an empty string the result will always be false.
     */
    function ctype_print(mixed $text): bool {}
    /**
     * Check for any printable character which is not whitespace or an alphanumeric character
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is printable, but neither letter, digit or blank, false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_punct(mixed $text): bool {}
    /**
     * Check for whitespace character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text creates some sort of white space, false otherwise. Besides the blank character this also includes tab, vertical tab, line feed, carriage return and form feed characters. When called with an empty string the result will always be false.
     */
    function ctype_space(mixed $text): bool {}
    /**
     * Check for uppercase character(s)
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is an uppercase letter in the current locale. When called with an empty string the result will always be false.
     */
    function ctype_upper(mixed $text): bool {}
    /**
     * Check for character(s) representing a hexadecimal digit
     *
     * @param mixed $text The tested string.
     * @return bool Returns true if every character in $text is a hexadecimal 'digit', that is a decimal digit or a character from [A-Fa-f] , false otherwise. When called with an empty string the result will always be false.
     */
    function ctype_xdigit(mixed $text): bool {}
}
