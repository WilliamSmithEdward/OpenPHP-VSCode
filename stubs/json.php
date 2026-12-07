<?php

// Declarations of PHP's `json` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * All < and > are converted to \u003C and \u003E.
     */
    const JSON_HEX_TAG = 1;
    /**
     * All & are converted to \u0026.
     */
    const JSON_HEX_AMP = 2;
    /**
     * All ' are converted to \u0027.
     */
    const JSON_HEX_APOS = 4;
    /**
     * All " are converted to \u0022.
     */
    const JSON_HEX_QUOT = 8;
    /**
     * Outputs an object rather than an array when a non-associative array is used. Especially useful when the recipient of the output is expecting an object and the array is empty.
     */
    const JSON_FORCE_OBJECT = 16;
    /**
     * Encodes numeric strings as numbers.
     */
    const JSON_NUMERIC_CHECK = 32;
    /**
     * Don't escape /.
     */
    const JSON_UNESCAPED_SLASHES = 64;
    /**
     * Use whitespace in returned data to format it.
     */
    const JSON_PRETTY_PRINT = 128;
    /**
     * Encode multibyte Unicode characters literally (default is to escape as \uXXXX). Control characters in the range U+0000 to U+001F are still escaped, as required by JSON.
     */
    const JSON_UNESCAPED_UNICODE = 256;
    /**
     * Substitute some unencodable values instead of failing.
     */
    const JSON_PARTIAL_OUTPUT_ON_ERROR = 512;
    /**
     * Ensures that float values are always encoded as a float value.
     */
    const JSON_PRESERVE_ZERO_FRACTION = 1024;
    /**
     * The line terminators are kept unescaped when JSON_UNESCAPED_UNICODE is supplied. It uses the same behaviour as it was before PHP 7.1 without this constant. Available as of PHP 7.1.0.
     */
    const JSON_UNESCAPED_LINE_TERMINATORS = 2048;
    /**
     * Decodes JSON objects as PHP array. This option can be added automatically by calling json_decode() with the second parameter equal to true.
     */
    const JSON_OBJECT_AS_ARRAY = 1;
    /**
     * Decodes large integers as their original string value.
     */
    const JSON_BIGINT_AS_STRING = 2;
    /**
     * Ignore invalid UTF-8 characters. Available as of PHP 7.2.0.
     */
    const JSON_INVALID_UTF8_IGNORE = 1048576;
    /**
     * Convert invalid UTF-8 characters to \0xfffd (Unicode Character 'REPLACEMENT CHARACTER') Available as of PHP 7.2.0.
     */
    const JSON_INVALID_UTF8_SUBSTITUTE = 2097152;
    /**
     * Throws JsonException if an error occurs instead of setting the global error state that is retrieved with json_last_error() and json_last_error_msg(). JSON_PARTIAL_OUTPUT_ON_ERROR takes precedence over JSON_THROW_ON_ERROR. Available as of PHP 7.3.0.
     */
    const JSON_THROW_ON_ERROR = 4194304;
    /**
     * No error has occurred.
     */
    const JSON_ERROR_NONE = 0;
    /**
     * The maximum stack depth has been exceeded.
     */
    const JSON_ERROR_DEPTH = 1;
    /**
     * Occurs with underflow or with the modes mismatch.
     */
    const JSON_ERROR_STATE_MISMATCH = 2;
    /**
     * Control character error, possibly incorrectly encoded.
     */
    const JSON_ERROR_CTRL_CHAR = 3;
    /**
     * Syntax error.
     */
    const JSON_ERROR_SYNTAX = 4;
    /**
     * Malformed UTF-8 characters, possibly incorrectly encoded.
     */
    const JSON_ERROR_UTF8 = 5;
    /**
     * The object or array passed to json_encode() include recursive references and cannot be encoded. If the JSON_PARTIAL_OUTPUT_ON_ERROR option was given, null will be encoded in the place of the recursive reference.
     */
    const JSON_ERROR_RECURSION = 6;
    /**
     * The value passed to json_encode() includes either NAN or INF. If the JSON_PARTIAL_OUTPUT_ON_ERROR option was given, 0 will be encoded in the place of these special numbers.
     */
    const JSON_ERROR_INF_OR_NAN = 7;
    /**
     * A value of an unsupported type was given to json_encode(), such as a resource. If the JSON_PARTIAL_OUTPUT_ON_ERROR option was given, null will be encoded in the place of the unsupported value.
     */
    const JSON_ERROR_UNSUPPORTED_TYPE = 8;
    /**
     * A key starting with \u0000 character was in the string passed to json_decode() when decoding a JSON object into a PHP object.
     */
    const JSON_ERROR_INVALID_PROPERTY_NAME = 9;
    /**
     * Single unpaired UTF-16 surrogate in unicode escape contained in the JSON string passed to json_decode().
     */
    const JSON_ERROR_UTF16 = 10;
    /**
     * The value passed to json_encode() includes a non-backed enum which cannot be serialized. Available as of PHP 8.1.0.
     */
    const JSON_ERROR_NON_BACKED_ENUM = 11;
    /**
     * Returns the JSON representation of a value
     *
     * @param mixed $value The $value being encoded. Can be any type except a resource.
     * @param int $flags Bitmask consisting of JSON_FORCE_OBJECT, JSON_HEX_QUOT, JSON_HEX_TAG, JSON_HEX_AMP, JSON_HEX_APOS, JSON_INVALID_UTF8_IGNORE, JSON_INVALID_UTF8_SUBSTITUTE, JSON_NUMERIC_CHECK, JSON_PARTIAL_OUTPUT_ON_ERROR, JSON_PRESERVE_ZERO_FRACTION, JSON_PRETTY_PRINT, JSON_UNESCAPED_LINE_TERMINATORS, JSON_UNESCAPED_SLASHES, JSON_UNESCAPED_UNICODE, JSON_THROW_ON_ERROR. The behaviour of these constants is described on the JSON constants page.
     * @param int $depth Set the maximum depth. Must be greater than zero.
     * @return string|false Returns a JSON encoded string on success or false on failure.
     */
    function json_encode(mixed $value, int $flags = 0, int $depth = 512): string|false {}
    /**
     * Decodes a JSON string
     *
     * @param string $json The $json string being decoded.
     * @param ?bool $associative When true, JSON objects will be returned as associative arrays; when false, JSON objects will be returned as objects. When null, JSON objects will be returned as associative arrays or objects depending on whether JSON_OBJECT_AS_ARRAY is set in the $flags.
     * @param int $depth Maximum nesting depth of the structure being decoded. The value must be greater than 0, and less than or equal to 2147483647.
     * @param int $flags Bitmask of JSON_BIGINT_AS_STRING, JSON_INVALID_UTF8_IGNORE, JSON_INVALID_UTF8_SUBSTITUTE, JSON_OBJECT_AS_ARRAY, JSON_THROW_ON_ERROR. The behaviour of these constants is described on the JSON constants page.
     * @return mixed Returns the value encoded in $json as an appropriate PHP type. Unquoted values true, false and null are returned as true, false and null respectively. null is returned if the $json cannot be decoded or if the encoded data is deeper than the nesting limit.
     */
    function json_decode(string $json, ?bool $associative = null, int $depth = 512, int $flags = 0): mixed {}
    /**
     * Checks if a string contains valid JSON
     *
     * @param string $json The string to validate.
     * @param int $depth Maximum nesting depth of the structure being decoded. The value must be greater than 0, and less than or equal to 2147483647.
     * @param int $flags Currently only JSON_INVALID_UTF8_IGNORE is accepted.
     * @return bool Returns true if the given string is syntactically valid JSON, otherwise returns false.
     */
    function json_validate(string $json, int $depth = 512, int $flags = 0): bool {}
    /**
     * Returns the last error occurred
     *
     * @return int Returns an integer, the value can be one of the following constants:
     */
    function json_last_error(): int {}
    /**
     * Returns the error string of the last json_validate(), json_encode() or json_decode() call
     *
     * @return string Returns the error message on success, or "No error" if no error has occurred.
     */
    function json_last_error_msg(): string {}
    /**
     * Objects implementing JsonSerializable can customize their JSON representation when encoded with json_encode().
     */
    interface JsonSerializable
    {
        /**
         * Specify data which should be serialized to JSON
         *
         * @return mixed Returns data which can be serialized by json_encode(), which is a value of any type other than a resource.
         */
        public function jsonSerialize(): mixed;
    }
    /**
     * Exception thrown if JSON_THROW_ON_ERROR option is set for json_encode() or json_decode(). code contains the error type, for possible values see json_last_error().
     */
    class JsonException extends \Exception {}
}
