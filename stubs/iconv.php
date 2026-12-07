<?php

// Declarations of PHP's `iconv` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * The implementation name
     */
    const ICONV_IMPL = 'glibc';
    /**
     * The implementation version
     */
    const ICONV_VERSION = '2.41';
    /**
     * A bitmask used for iconv_mime_decode()
     */
    const ICONV_MIME_DECODE_STRICT = 1;
    /**
     * A bitmask used for iconv_mime_decode()
     */
    const ICONV_MIME_DECODE_CONTINUE_ON_ERROR = 2;
    /**
     * Returns the character count of string
     *
     * @param string $string The string.
     * @param ?string $encoding If $encoding parameter is omitted or null, $string is assumed to be encoded in iconv.internal_encoding.
     * @return int|false Returns the character count of $string, as an integer, or false if an error occurs during the encoding.
     */
    function iconv_strlen(string $string, ?string $encoding = null): int|false {}
    /**
     * Cut out part of a string
     *
     * @param string $string The original string.
     * @param int $offset If $offset is non-negative, iconv_substr() cuts the portion out of $string beginning at $offset'th character, counting from zero.
     * @param ?int $length If $length is given and is positive, the return value will contain at most $length characters of the portion that begins at $offset (depending on the length of $string).
     * @param ?string $encoding If $encoding parameter is omitted or null, $string are assumed to be encoded in iconv.internal_encoding.
     * @return string|false Returns the portion of $string specified by the $offset and $length parameters.
     */
    function iconv_substr(string $string, int $offset, ?int $length = null, ?string $encoding = null): string|false {}
    /**
     * Finds position of first occurrence of a needle within a haystack
     *
     * @param string $haystack The entire string.
     * @param string $needle The searched substring.
     * @param int $offset The optional $offset parameter specifies the position from which the search should be performed. If the offset is negative, it is counted from the end of the string.
     * @param ?string $encoding If $encoding parameter is omitted or null, $string are assumed to be encoded in iconv.internal_encoding.
     * @return int|false Returns the numeric position of the first occurrence of $needle in $haystack.
     */
    function iconv_strpos(string $haystack, string $needle, int $offset = 0, ?string $encoding = null): int|false {}
    /**
     * Finds the last occurrence of a needle within a haystack
     *
     * @param string $haystack The entire string.
     * @param string $needle The searched substring.
     * @param ?string $encoding If $encoding parameter is omitted or null, $string are assumed to be encoded in iconv.internal_encoding.
     * @return int|false Returns the numeric position of the last occurrence of $needle in $haystack.
     */
    function iconv_strrpos(string $haystack, string $needle, ?string $encoding = null): int|false {}
    /**
     * Composes a MIME header field
     *
     * @param string $field_name The field name.
     * @param string $field_value The field value.
     * @param array $options You can control the behaviour of iconv_mime_encode() by specifying an associative array that contains configuration items to the optional third parameter $options. The items supported by iconv_mime_encode() are listed below. Note that item names are treated case-sensitive.
     * @return string|false Returns an encoded MIME field on success, or false if an error occurs during the encoding.
     */
    function iconv_mime_encode(string $field_name, string $field_value, array $options = []): string|false {}
    /**
     * Decodes a MIME header field
     *
     * @param string $string The encoded header, as a string.
     * @param int $mode $mode determines the behaviour in the event iconv_mime_decode() encounters a malformed MIME header field. You can specify any combination of the following bitmasks.
     * @param ?string $encoding The optional $encoding parameter specifies the character set to represent the result by. If omitted or null, iconv.internal_encoding will be used.
     * @return string|false Returns a decoded MIME field on success, or false if an error occurs during the decoding.
     */
    function iconv_mime_decode(string $string, int $mode = 0, ?string $encoding = null): string|false {}
    /**
     * Decodes multiple MIME header fields at once
     *
     * @param string $headers The encoded headers, as a string.
     * @param int $mode $mode determines the behaviour in the event iconv_mime_decode_headers() encounters a malformed MIME header field. You can specify any combination of the following bitmasks.
     * @param ?string $encoding The optional $encoding parameter specifies the character set to represent the result by. If omitted or null, iconv.internal_encoding will be used.
     * @return array|false Returns an associative array that holds a whole set of MIME header fields specified by $headers on success, or false if an error occurs during the decoding.
     */
    function iconv_mime_decode_headers(string $headers, int $mode = 0, ?string $encoding = null): array|false {}
    /**
     * Convert a string from one character encoding to another
     *
     * @param string $from_encoding The current encoding used to interpret $string.
     * @param string $to_encoding The desired encoding of the result.
     * @param string $string The string to be converted.
     * @return string|false Returns the converted string, or false on failure.
     */
    function iconv(string $from_encoding, string $to_encoding, string $string): string|false {}
    /**
     * Set current setting for character encoding conversion
     *
     * @param string $type The value of $type can be any one of these:
     * @param string $encoding The character set.
     * @return bool Returns true on success or false on failure.
     */
    function iconv_set_encoding(string $type, string $encoding): bool {}
    /**
     * Retrieve internal configuration variables of iconv extension
     *
     * @param string $type The value of the optional $type can be:
     * @return array|string|false Returns the current value of the internal configuration variable if successful or false on failure.
     */
    function iconv_get_encoding(string $type = 'all'): array|string|false {}
}
