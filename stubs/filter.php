<?php

// Declarations of PHP's `filter` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * POST variables.
     */
    const INPUT_POST = 0;
    /**
     * GET variables.
     */
    const INPUT_GET = 1;
    /**
     * COOKIE variables.
     */
    const INPUT_COOKIE = 2;
    /**
     * ENV variables.
     */
    const INPUT_ENV = 4;
    /**
     * SERVER variables.
     */
    const INPUT_SERVER = 5;
    /**
     * No flags.
     */
    const FILTER_FLAG_NONE = 0;
    /**
     * Flag used to require the input of the filter to be a scalar.
     */
    const FILTER_REQUIRE_SCALAR = 33554432;
    /**
     * Flag used to require the input of the filter to be an array.
     */
    const FILTER_REQUIRE_ARRAY = 16777216;
    /**
     * This flag wraps scalar inputs into a one element array for filters which operate on arrays.
     */
    const FILTER_FORCE_ARRAY = 67108864;
    /**
     * Use null instead of false on failure.
     */
    const FILTER_NULL_ON_FAILURE = 134217728;
    /**
     * Throws a Filter\FilterFailedException when a validation filter fails, instead of returning false.
     */
    const FILTER_THROW_ON_FAILURE = 268435456;
    /**
     * Validates whether the value is an integer, on success it is converted to type int.
     */
    const FILTER_VALIDATE_INT = 257;
    /**
     * FILTER_VALIDATE_BOOL. The alias was available prior to the introduction of its canonical name in PHP 8.0.0.
     */
    const FILTER_VALIDATE_BOOLEAN = 258;
    /**
     * Returns true for "1", 1 including binary, octal and hexadecimal notations, 1.0 including scientific notation, "true", true, "on", and "yes".
     */
    const FILTER_VALIDATE_BOOL = 258;
    /**
     * Validates whether the value is a float, on success it is converted to type float.
     */
    const FILTER_VALIDATE_FLOAT = 259;
    /**
     * Validates value against the regular expression provided by the regexp option.
     */
    const FILTER_VALIDATE_REGEXP = 272;
    /**
     * Validates whether the domain name is valid according to RFC 952, RFC 1034, RFC 1035, RFC 1123, RFC 2732, and RFC 2181.
     */
    const FILTER_VALIDATE_DOMAIN = 277;
    /**
     * Validates whether the URL is valid according to RFC 2396.
     */
    const FILTER_VALIDATE_URL = 273;
    /**
     * Validates whether the value is a "valid" e-mail address.
     */
    const FILTER_VALIDATE_EMAIL = 274;
    /**
     * Validates value as IP address.
     */
    const FILTER_VALIDATE_IP = 275;
    /**
     * Validates whether the value is a MAC address.
     */
    const FILTER_VALIDATE_MAC = 276;
    /**
     * FILTER_UNSAFE_RAW.
     */
    const FILTER_DEFAULT = 516;
    /**
     * This filter does nothing.
     */
    const FILTER_UNSAFE_RAW = 516;
    /**
     * This filter strips tags and HTML-encodes double and single quotes.
     *
     * @deprecated
     */
    const FILTER_SANITIZE_STRING = 513;
    /**
     * FILTER_SANITIZE_STRING.
     *
     * @deprecated
     */
    const FILTER_SANITIZE_STRIPPED = 513;
    /**
     * This filter URL-encodes a string.
     */
    const FILTER_SANITIZE_ENCODED = 514;
    /**
     * This filter HTML-encodes
     */
    const FILTER_SANITIZE_SPECIAL_CHARS = 515;
    /**
     * This filter is equivalent to calling htmlspecialchars() with ENT_QUOTES set.
     */
    const FILTER_SANITIZE_FULL_SPECIAL_CHARS = 522;
    /**
     * Sanitize the string by removing all characters except latin letters ([a-zA-Z]), digits ([0-9]), and the special characters !#$%&'*+-=?^_`{|}~@.[].
     */
    const FILTER_SANITIZE_EMAIL = 517;
    /**
     * Sanitize the string by removing all characters except latin letters ([a-zA-Z]), digits ([0-9]), and the special characters $-_.+!*'(),{}|\\^~[]`<>#%";/?:@&=.
     */
    const FILTER_SANITIZE_URL = 518;
    /**
     * Sanitize the string by removing all characters except digits ([0-9]), plus sign (+), and minus sign (-).
     */
    const FILTER_SANITIZE_NUMBER_INT = 519;
    /**
     * Sanitize the string by removing all characters except digits ([0-9]), plus sign (+), and minus sign (-).
     */
    const FILTER_SANITIZE_NUMBER_FLOAT = 520;
    /**
     * Apply addslashes() to the input. Available as of PHP 7.3.0.
     */
    const FILTER_SANITIZE_ADD_SLASHES = 523;
    /**
     * This filter delegates the filtering to a user defined function. The callable is passed via the $options parameter as the value associated to the 'options' key.
     */
    const FILTER_CALLBACK = 1024;
    /**
     * Allow integers in octal notation (0[0-7]+).
     */
    const FILTER_FLAG_ALLOW_OCTAL = 1;
    /**
     * Allow integers in hexadecimal notation (0x[0-9a-fA-F]+).
     */
    const FILTER_FLAG_ALLOW_HEX = 2;
    /**
     * Strip characters with ASCII value less than 32.
     */
    const FILTER_FLAG_STRIP_LOW = 4;
    /**
     * Strip characters with ASCII value greater than 127.
     */
    const FILTER_FLAG_STRIP_HIGH = 8;
    /**
     * Strips backtick (`) characters.
     */
    const FILTER_FLAG_STRIP_BACKTICK = 512;
    /**
     * Encode characters with ASCII value less than 32.
     */
    const FILTER_FLAG_ENCODE_LOW = 16;
    /**
     * Encode characters with ASCII value greater than 127.
     */
    const FILTER_FLAG_ENCODE_HIGH = 32;
    /**
     * Encode &.
     */
    const FILTER_FLAG_ENCODE_AMP = 64;
    /**
     * Single and double quotes (' and ") will not be encoded.
     */
    const FILTER_FLAG_NO_ENCODE_QUOTES = 128;
    /**
     * If sanitizing a string results in an empty string, convert the value to null
     */
    const FILTER_FLAG_EMPTY_STRING_NULL = 256;
    /**
     * Allows a decimal point in the number. For FILTER_SANITIZE_NUMBER_FLOAT.
     */
    const FILTER_FLAG_ALLOW_FRACTION = 4096;
    /**
     * Accept commas (,) character, which usually represents the thousand separator.
     */
    const FILTER_FLAG_ALLOW_THOUSAND = 8192;
    /**
     * Accept numbers in scientific notation by allowing the e and E characters.
     */
    const FILTER_FLAG_ALLOW_SCIENTIFIC = 16384;
    /**
     * Requires the URL to contain a path part.
     */
    const FILTER_FLAG_PATH_REQUIRED = 262144;
    /**
     * Requires the URL to contain a query part.
     */
    const FILTER_FLAG_QUERY_REQUIRED = 524288;
    /**
     * Allow IPv4 address.
     */
    const FILTER_FLAG_IPV4 = 1048576;
    /**
     * Allow IPv6 address.
     */
    const FILTER_FLAG_IPV6 = 2097152;
    /**
     * Deny reserved addresses.
     */
    const FILTER_FLAG_NO_RES_RANGE = 4194304;
    /**
     * Deny private addresses.
     */
    const FILTER_FLAG_NO_PRIV_RANGE = 8388608;
    /**
     * Only allow global addresses. These can be found in RFC 6890 where the Global attribute is True. Available as of PHP 8.2.0.
     */
    const FILTER_FLAG_GLOBAL_RANGE = 536870912;
    /**
     * Require hostnames to start with an alphanumeric character and contain only alphanumerics or hyphens.
     */
    const FILTER_FLAG_HOSTNAME = 1048576;
    /**
     * Accepts Unicode characters in the local part. Available as of PHP 7.1.0.
     */
    const FILTER_FLAG_EMAIL_UNICODE = 1048576;
    /**
     * Checks if a variable of the specified type exists
     *
     * @param int $input_type One of INPUT_GET, INPUT_POST, INPUT_COOKIE, INPUT_SERVER, or INPUT_ENV.
     * @param string $var_name Name of a variable to check.
     * @return bool Returns true on success or false on failure.
     */
    function filter_has_var(int $input_type, string $var_name): bool {}
    /**
     * Gets a specific external variable by name and optionally filters it
     *
     * @param int $type One of the INPUT_* constants.
     * @param string $var_name Name of a variable to filter inside the corresponding $type superglobal.
     * @return mixed Value of the requested variable on success, false if the filter fails, or null if the $var_name variable is not set. If the flag FILTER_NULL_ON_FAILURE is used, it returns false if the variable is not set and null if the filter fails.
     */
    function filter_input(int $type, string $var_name, int $filter = FILTER_DEFAULT, array|int $options = 0): mixed {}
    /**
     * Filters a variable with a specified filter
     *
     * @param mixed $value Value to filter.
     * @param int $filter The filter to apply. Can be a validation filter by using one of the FILTER_VALIDATE_* constants, a sanitization filter by using one of the FILTER_SANITIZE_* or FILTER_UNSAFE_RAW, or a custom filter by using FILTER_CALLBACK.
     * @param array|int $options Either an associative array of options, or a bitmask of filter flag constants FILTER_FLAG_*.
     * @return mixed On success returns the filtered data. On failure false is returned, unless the FILTER_NULL_ON_FAILURE flag is used, in which case null is returned.
     */
    function filter_var(mixed $value, int $filter = FILTER_DEFAULT, array|int $options = 0): mixed {}
    /**
     * Gets external variables and optionally filters them
     *
     * @param int $type One of the INPUT_* constants.
     * @return array|false|null On success, an array containing the values of the requested variables.
     */
    function filter_input_array(int $type, array|int $options = FILTER_DEFAULT, bool $add_empty = true): array|false|null {}
    /**
     * Gets multiple variables and optionally filters them
     *
     * @param array $array An associative array containing the data to filter.
     * @param array|int $options Either an associative array of options, or the filter to apply to each entry, which can either be a validation filter by using one of the FILTER_VALIDATE_* constants, or a sanitization filter by using one of the FILTER_SANITIZE_* constants.
     * @param bool $add_empty Add missing keys as null to the return value.
     * @return array|false|null On success, an array containing the values of the requested variables.
     */
    function filter_var_array(array $array, array|int $options = FILTER_DEFAULT, bool $add_empty = true): array|false|null {}
    /**
     * Returns a list of all supported filters
     *
     * @return array Returns an array of names of all supported filters, empty array if there are no such filters. Indexes of this array are not filter IDs, they can be obtained with filter_id() from a name instead.
     */
    function filter_list(): array {}
    /**
     * Returns the filter ID belonging to a named filter
     *
     * @param string $name Name of a filter to get.
     * @return int|false ID of a filter on success or false if filter doesn't exist.
     */
    function filter_id(string $name): int|false {}
}

namespace Filter
{
    /**
     * The base class for Exceptions thrown by the Filter extension.
     */
    class FilterException extends \Exception {}
    /**
     * Thrown when a validation filter fails and the FILTER_THROW_ON_FAILURE flag is set.
     */
    class FilterFailedException extends \Filter\FilterException {}
}
