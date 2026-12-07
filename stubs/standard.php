<?php

// Declarations of PHP's `standard` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * If there is a collision, overwrite the existing variable.
     */
    const EXTR_OVERWRITE = 0;
    /**
     * If there is a collision, don't overwrite the existing variable.
     */
    const EXTR_SKIP = 1;
    /**
     * If there is a collision, prefix the variable name with $prefix.
     */
    const EXTR_PREFIX_SAME = 2;
    /**
     * Prefix all variable names with $prefix.
     */
    const EXTR_PREFIX_ALL = 3;
    /**
     * Only prefix invalid/numeric variable names with $prefix.
     */
    const EXTR_PREFIX_INVALID = 4;
    /**
     * Only create prefixed variable names if the non-prefixed version of the same variable exists in the current symbol table.
     */
    const EXTR_PREFIX_IF_EXISTS = 5;
    /**
     * Only overwrite the variable if it already exists in the current symbol table, otherwise do nothing. This is useful for defining a list of valid variables and then extracting only those variables you have defined out of $_REQUEST, for example.
     */
    const EXTR_IF_EXISTS = 6;
    /**
     * Extracts variables as references. This effectively means that the values of the imported variables are still referencing the values of the $array parameter. You can use this flag on its own or combine it with any other flag by OR'ing the $flags.
     */
    const EXTR_REFS = 256;
    /**
     * SORT_ASC is used with array_multisort() to sort in ascending order.
     */
    const SORT_ASC = 4;
    /**
     * SORT_DESC is used with array_multisort() to sort in descending order.
     */
    const SORT_DESC = 3;
    /**
     * SORT_REGULAR is used to compare items normally.
     */
    const SORT_REGULAR = 0;
    /**
     * SORT_NUMERIC is used to compare items numerically.
     */
    const SORT_NUMERIC = 1;
    /**
     * SORT_STRING is used to compare items as strings.
     */
    const SORT_STRING = 2;
    /**
     * SORT_LOCALE_STRING is used to compare items as strings, based on the current locale.
     */
    const SORT_LOCALE_STRING = 5;
    /**
     * SORT_NATURAL is used to compare items as strings using "natural ordering" like natsort().
     */
    const SORT_NATURAL = 6;
    /**
     * SORT_FLAG_CASE can be combined (bitwise OR) with SORT_STRING or SORT_NATURAL to sort strings case-insensitively. As of PHP 8.2.0, only ASCII case folding will be done.
     */
    const SORT_FLAG_CASE = 8;
    /**
     * CASE_LOWER is used with array_change_key_case() and is used to convert array keys to lower case. This is also the default case for array_change_key_case(). As of PHP 8.2.0, only ASCII characters will be converted.
     */
    const CASE_LOWER = 0;
    /**
     * CASE_UPPER is used with array_change_key_case() and is used to convert array keys to upper case. As of PHP 8.2.0, only ASCII characters will be converted.
     */
    const CASE_UPPER = 1;
    /**
     * Counts only the elements of the array itself. For count().
     */
    const COUNT_NORMAL = 0;
    /**
     * Counts the elements of the arrays inside the array too. For count().
     */
    const COUNT_RECURSIVE = 1;
    /**
     * ARRAY_FILTER_USE_BOTH is used with array_filter() to pass both value and key to the given callback function.
     */
    const ARRAY_FILTER_USE_BOTH = 1;
    /**
     * ARRAY_FILTER_USE_KEY is used with array_filter() to pass each key as the first argument to the given callback function.
     */
    const ARRAY_FILTER_USE_KEY = 2;
    /**
     * Enable assert() evaluation.
     *
     * @deprecated
     */
    const ASSERT_ACTIVE = 1;
    /**
     * Callback to call on failed assertions.
     *
     * @deprecated
     */
    const ASSERT_CALLBACK = 2;
    /**
     * Terminate execution on failed assertions.
     *
     * @deprecated
     */
    const ASSERT_BAIL = 3;
    /**
     * Issues a PHP warning for each failed assertion
     *
     * @deprecated
     */
    const ASSERT_WARNING = 4;
    /**
     * Throws an AssertionError for each failed assertion
     *
     * @deprecated
     */
    const ASSERT_EXCEPTION = 5;
    /**
     * The client has disconnected. A result of connection_status().
     */
    const CONNECTION_ABORTED = 1;
    /**
     * The connection is running normally. A result of connection_status().
     */
    const CONNECTION_NORMAL = 0;
    /**
     * The script ran past its time limit. A result of connection_status().
     */
    const CONNECTION_TIMEOUT = 2;
    /**
     * Entry can be set in user scripts (like with ini_set()) or in the Windows registry. Entry can be set in
     */
    const INI_USER = 1;
    /**
     * Entry can be set in , , or
     */
    const INI_PERDIR = 2;
    /**
     * Entry can be set in or
     */
    const INI_SYSTEM = 4;
    /**
     * Entry can be set anywhere
     */
    const INI_ALL = 7;
    /**
     * Normal INI scanner mode.
     */
    const INI_SCANNER_NORMAL = 0;
    /**
     * Raw INI scanner mode.
     */
    const INI_SCANNER_RAW = 1;
    /**
     * Typed INI scanner mode.
     */
    const INI_SCANNER_TYPED = 2;
    /**
     * Makes parse_url() return only the scheme of the URL.
     */
    const PHP_URL_SCHEME = 0;
    /**
     * Outputs the hostname of the URL parsed.
     */
    const PHP_URL_HOST = 1;
    /**
     * Outputs the port of the URL parsed.
     */
    const PHP_URL_PORT = 2;
    /**
     * Outputs the user of the URL parsed.
     */
    const PHP_URL_USER = 3;
    /**
     * Outputs the password of the URL parsed.
     */
    const PHP_URL_PASS = 4;
    /**
     * Outputs the path of the URL parsed.
     */
    const PHP_URL_PATH = 5;
    /**
     * Outputs the query string of the URL parsed.
     */
    const PHP_URL_QUERY = 6;
    /**
     * Outputs the fragment (string after the hashmark #) of the URL parsed.
     */
    const PHP_URL_FRAGMENT = 7;
    /**
     * Encoding is performed per RFC 1738 and the application/x-www-form-urlencoded media type, which implies that spaces are encoded as plus (+) signs.
     */
    const PHP_QUERY_RFC1738 = 1;
    /**
     * Encoding is performed according to RFC 3986, and spaces will be percent encoded (%20).
     */
    const PHP_QUERY_RFC3986 = 2;
    /**
     * Approximation of Euler's number e (2.7182818284590452354).
     */
    const M_E = 2.718281828459045;
    /**
     * Approximation of log2(e) (1.4426950408889634074).
     */
    const M_LOG2E = 1.4426950408889634;
    /**
     * Approximation of log10(e) (0.43429448190325182765).
     */
    const M_LOG10E = 0.4342944819032518;
    /**
     * Approximation of ln(2) (0.69314718055994530942).
     */
    const M_LN2 = 0.6931471805599453;
    /**
     * Approximation of ln(10) (2.30258509299404568402).
     */
    const M_LN10 = 2.302585092994046;
    /**
     * Approximation of the number π (pi). (3.14159265358979323846).
     */
    const M_PI = 3.141592653589793;
    /**
     * Approximation of π/2 (1.57079632679489661923).
     */
    const M_PI_2 = 1.5707963267948966;
    /**
     * Approximation of π/4 (0.78539816339744830962).
     */
    const M_PI_4 = 0.7853981633974483;
    /**
     * Approximation of 1/π (0.31830988618379067154).
     */
    const M_1_PI = 0.3183098861837907;
    /**
     * Approximation of 2/π (0.63661977236758134308).
     */
    const M_2_PI = 0.6366197723675814;
    /**
     * Approximation of sqrt(π) (1.77245385090551602729).
     */
    const M_SQRTPI = 1.772453850905516;
    /**
     * Approximation of 2/sqrt(π) (1.12837916709551257390).
     */
    const M_2_SQRTPI = 1.1283791670955126;
    /**
     * Approximation of ln(π) (1.14472988584940017414).
     */
    const M_LNPI = 1.1447298858494002;
    /**
     * Approximation of Euler's constant γ (0.57721566490153286061).
     */
    const M_EULER = 0.5772156649015329;
    /**
     * Approximation of sqrt(2) (1.41421356237309504880).
     */
    const M_SQRT2 = 1.4142135623730951;
    /**
     * Approximation of 1/sqrt(2) (0.70710678118654752440).
     */
    const M_SQRT1_2 = 0.7071067811865476;
    /**
     * Approximation of sqrt(3) (1.73205080756887729352).
     */
    const M_SQRT3 = 1.7320508075688772;
    /**
     * Infinity
     */
    const INF = INF;
    /**
     * Not A Number
     */
    const NAN = NAN;
    /**
     * Rounding half away from zero.
     */
    const PHP_ROUND_HALF_UP = 1;
    /**
     * Rounding half toward zero.
     */
    const PHP_ROUND_HALF_DOWN = 2;
    /**
     * Round halves to even numbers
     */
    const PHP_ROUND_HALF_EVEN = 3;
    /**
     * Round halves to odd numbers
     */
    const PHP_ROUND_HALF_ODD = 4;
    /**
     * The length of the longest salt crypt() takes on this system.
     */
    const CRYPT_SALT_LENGTH = 123;
    /**
     * Indicates whether standard DES-based hashes are supported in crypt(). Always 1.
     */
    const CRYPT_STD_DES = 1;
    /**
     * Indicates whether extended DES-based hashes are supported in crypt(). Always 1.
     */
    const CRYPT_EXT_DES = 1;
    /**
     * Indicates whether MD5 hashes are supported in crypt(). Always 1.
     */
    const CRYPT_MD5 = 1;
    /**
     * Indicates whether Blowfish hashes are supported in crypt(). Always 1.
     */
    const CRYPT_BLOWFISH = 1;
    /**
     * Indicates whether SHA-256 hashes are supported in crypt(). Always 1.
     */
    const CRYPT_SHA256 = 1;
    /**
     * Indicates whether SHA-512 hashes are supported in crypt(). Always 1.
     */
    const CRYPT_SHA512 = 1;
    /**
     * IPv4 Address Resource.
     */
    const DNS_A = 1;
    /**
     * Authoritative Name Server Resource.
     */
    const DNS_NS = 2;
    /**
     * Alias (Canonical Name) Resource.
     */
    const DNS_CNAME = 16;
    /**
     * Start of Authority Resource.
     */
    const DNS_SOA = 32;
    /**
     * Pointer Resource.
     */
    const DNS_PTR = 2048;
    /**
     * Host Info Resource. For more explanations and meanings of these values, visit IANA's page on Operating System Names.
     */
    const DNS_HINFO = 4096;
    /**
     * Certification Authority Authorization Resource. Available as of PHP 7.0.16 and 7.1.2.
     */
    const DNS_CAA = 8192;
    /**
     * Mail Exchanger Resource.
     */
    const DNS_MX = 16384;
    /**
     * Text Resource.
     */
    const DNS_TXT = 32768;
    /**
     * Service locator.
     */
    const DNS_SRV = 33554432;
    /**
     * Naming Authority Pointer.
     */
    const DNS_NAPTR = 67108864;
    /**
     * IPv6 Address Resource.
     */
    const DNS_AAAA = 134217728;
    /**
     * Defined as part of early IPv6, but downgraded to historic by RFC 6563.
     */
    const DNS_A6 = 16777216;
    /**
     * Any Resource Record. On most systems this returns all resource records, however due to eccentricities in the performance of libresolv between platforms this is not guaranteed.
     */
    const DNS_ANY = 268435456;
    /**
     * Iteratively query the name server for each available record type.
     */
    const DNS_ALL = 251721779;
    /**
     * The table htmlspecialchars() uses. For get_html_translation_table().
     */
    const HTML_SPECIALCHARS = 0;
    /**
     * The table htmlentities() uses. For get_html_translation_table().
     */
    const HTML_ENTITIES = 1;
    /**
     * Converts double quotes and leaves single quotes alone.
     */
    const ENT_COMPAT = 2;
    /**
     * Converts both double and single quotes.
     */
    const ENT_QUOTES = 3;
    /**
     * Leaves both double and single quotes unconverted.
     */
    const ENT_NOQUOTES = 0;
    /**
     * Discards invalid code unit sequences without a word, where an empty string would be returned. Discouraged, as it may have security implications.
     */
    const ENT_IGNORE = 4;
    /**
     * Replaces invalid code unit sequences with the Unicode replacement character U+FFFD, where an empty string would be returned.
     */
    const ENT_SUBSTITUTE = 8;
    /**
     * Replaces code points that are invalid for the document type with the Unicode replacement character U+FFFD, where they would be left as they are.
     */
    const ENT_DISALLOWED = 128;
    /**
     * Handles the text as HTML 4.01.
     */
    const ENT_HTML401 = 0;
    /**
     * Handles the text as XML 1.
     */
    const ENT_XML1 = 16;
    /**
     * Handles the text as XHTML.
     */
    const ENT_XHTML = 32;
    /**
     * Handles the text as HTML 5.
     */
    const ENT_HTML5 = 48;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_GIF = 1;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_JPEG = 2;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_PNG = 3;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_SWF = 4;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_PSD = 5;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_BMP = 6;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_TIFF_II = 7;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_TIFF_MM = 8;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_JPC = 9;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_JP2 = 10;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_JPX = 11;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_JB2 = 12;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_SWC = 13;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_IFF = 14;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_WBMP = 15;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_JPEG2000 = 9;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_XBM = 16;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_ICO = 17;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_WEBP = 18;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_AVIF = 19;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_HEIF = 20;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_UNKNOWN = 0;
    /**
     * The number of image type constants (including the "unknown" type) supported by the image_type_to_mime_type() and image_type_to_extension() functions
     */
    const IMAGETYPE_COUNT = 22;
    /**
     * The configuration line, location, build date, Web Server, System and more.
     */
    const INFO_GENERAL = 1;
    /**
     * PHP Credits. See also phpcredits().
     */
    const INFO_CREDITS = 2;
    /**
     * Current Local and Master values for PHP directives. See also ini_get().
     */
    const INFO_CONFIGURATION = 4;
    /**
     * Loaded modules and their respective settings.
     */
    const INFO_MODULES = 8;
    /**
     * Environment Variable information that's also available in $_ENV.
     */
    const INFO_ENVIRONMENT = 16;
    /**
     * Shows all predefined variables from EGPCS (Environment, GET, POST, Cookie, Server).
     */
    const INFO_VARIABLES = 32;
    /**
     * PHP License information. See also the license faq.
     */
    const INFO_LICENSE = 64;
    /**
     * Shows all of the above. This is the default value.
     */
    const INFO_ALL = 4294967295;
    /**
     * A list of the core developers
     */
    const CREDITS_GROUP = 1;
    /**
     * General credits: Language design and concept, PHP authors and SAPI module.
     */
    const CREDITS_GENERAL = 2;
    /**
     * A list of the server API modules for PHP, and their authors.
     */
    const CREDITS_SAPI = 4;
    /**
     * A list of the extension modules for PHP, and their authors.
     */
    const CREDITS_MODULES = 8;
    /**
     * The credits for the documentation team.
     */
    const CREDITS_DOCS = 16;
    /**
     * Usually used in combination with the other flags. Indicates that a complete stand-alone HTML page needs to be printed including the information indicated by the other flags.
     */
    const CREDITS_FULLPAGE = 32;
    /**
     * The credits for the quality assurance team.
     */
    const CREDITS_QA = 64;
    /**
     * All the credits, equivalent to using: CREDITS_DOCS | CREDITS_GENERAL | CREDITS_GROUP | CREDITS_MODULES | CREDITS_QA | CREDITS_FULLPAGE. It generates a complete stand-alone HTML page with the appropriate tags. This is the default value.
     */
    const CREDITS_ALL = 4294967295;
    /**
     * Emergency, the system is unusable. This corresponds to a panic condition. Usually broadcast to all processes.
     */
    const LOG_EMERG = 0;
    /**
     * Alert, immediate action is required. For example, a corrupted system database.
     */
    const LOG_ALERT = 1;
    /**
     * Critical, action is required. For example, a hard device errors.
     */
    const LOG_CRIT = 2;
    /**
     * Errors messages.
     */
    const LOG_ERR = 3;
    /**
     * Warning messages.
     */
    const LOG_WARNING = 4;
    /**
     * Notice messages, corresponds to conditions that are not error conditions, but that may require special handling.
     */
    const LOG_NOTICE = 5;
    /**
     * Informational messages.
     */
    const LOG_INFO = 6;
    /**
     * Debugging messages that contain information normally of use only when debugging a program.
     */
    const LOG_DEBUG = 7;
    /**
     * For kernel messages.
     */
    const LOG_KERN = 0;
    /**
     * For generic user-level messages.
     */
    const LOG_USER = 8;
    /**
     * For messages from the mail subsystem.
     */
    const LOG_MAIL = 16;
    /**
     * For system daemon messages.
     */
    const LOG_DAEMON = 24;
    /**
     * For security/authorization messages.
     */
    const LOG_AUTH = 32;
    /**
     * For messages generated internally by syslogd.
     */
    const LOG_SYSLOG = 40;
    /**
     * For messages from the line printer subsystem.
     */
    const LOG_LPR = 48;
    /**
     * For messages from the USENET news subsystem.
     */
    const LOG_NEWS = 56;
    /**
     * For messages from the UUCP subsystem.
     */
    const LOG_UUCP = 64;
    /**
     * For clock daemon messages. For example cron or at.
     */
    const LOG_CRON = 72;
    /**
     * For private security/authorization messages.
     */
    const LOG_AUTHPRIV = 80;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL0 = 128;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL1 = 136;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL2 = 144;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL3 = 152;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL4 = 160;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL5 = 168;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL6 = 176;
    /**
     * Reserved for local use.
     */
    const LOG_LOCAL7 = 184;
    /**
     * Include the PID with each log message.
     */
    const LOG_PID = 1;
    /**
     * If there is an error while sending data to the system logger, write directly to the system console.
     */
    const LOG_CONS = 2;
    /**
     * Delay opening the connection until the first message is logged. This is the default behaviour.
     */
    const LOG_ODELAY = 4;
    /**
     * Open the connection to the logger immediately.
     */
    const LOG_NDELAY = 8;
    /**
     * Does not wait for child processes that may have been created while logging the message. For openlog().
     */
    const LOG_NOWAIT = 16;
    /**
     * Additionally log messages to STDERR.
     */
    const LOG_PERROR = 32;
    /**
     * Pads on the left. For str_pad().
     */
    const STR_PAD_LEFT = 0;
    /**
     * Pads on the right. For str_pad().
     */
    const STR_PAD_RIGHT = 1;
    /**
     * Pads on both sides. For str_pad().
     */
    const STR_PAD_BOTH = 2;
    /**
     * The path of the directory or file.
     */
    const PATHINFO_DIRNAME = 1;
    /**
     * The name of the directory or the name and extension of the file.
     */
    const PATHINFO_BASENAME = 2;
    /**
     * The extension of the file.
     */
    const PATHINFO_EXTENSION = 4;
    /**
     * The name of the file (without the extension) or directory.
     */
    const PATHINFO_FILENAME = 8;
    /**
     * All parts of the pathinfo returned as an associative array.
     */
    const PATHINFO_ALL = 15;
    /**
     * The largest value of a C char. localeconv() gives it for a number the locale does not set.
     */
    const CHAR_MAX = 127;
    /**
     * Character classification and conversion affected by locale setting.
     */
    const LC_CTYPE = 0;
    /**
     * Decimal separator affected by locale setting.
     */
    const LC_NUMERIC = 1;
    /**
     * Date and time formatting affected by locale setting.
     */
    const LC_TIME = 2;
    /**
     * String comparison affected by locale setting.
     */
    const LC_COLLATE = 3;
    /**
     * Monetary formatting affected by locale setting.
     */
    const LC_MONETARY = 4;
    /**
     * Affects all functions that any of the other LC_* constants affect.
     */
    const LC_ALL = 6;
    /**
     * System responses affected by locale setting. Available if PHP was compiled with libintl.
     */
    const LC_MESSAGES = 5;
    /**
     * Abbreviated name of first day of the week.
     */
    const ABDAY_1 = 131072;
    /**
     * Abbreviated name of second day of the week.
     */
    const ABDAY_2 = 131073;
    /**
     * Abbreviated name of third day of the week.
     */
    const ABDAY_3 = 131074;
    /**
     * Abbreviated name of fourth day of the week.
     */
    const ABDAY_4 = 131075;
    /**
     * Abbreviated name of fifth day of the week.
     */
    const ABDAY_5 = 131076;
    /**
     * Abbreviated name of sixth day of the week.
     */
    const ABDAY_6 = 131077;
    /**
     * Abbreviated name of seventh day of the week.
     */
    const ABDAY_7 = 131078;
    /**
     * Name of the first day of the week.
     */
    const DAY_1 = 131079;
    /**
     * Name of the second day of the week.
     */
    const DAY_2 = 131080;
    /**
     * Name of the third day of the week.
     */
    const DAY_3 = 131081;
    /**
     * Name of the fourth day of the week.
     */
    const DAY_4 = 131082;
    /**
     * Name of the fifth day of the week.
     */
    const DAY_5 = 131083;
    /**
     * Name of the sixth day of the week.
     */
    const DAY_6 = 131084;
    /**
     * Name of the seventh day of the week.
     */
    const DAY_7 = 131085;
    /**
     * Abbreviated name of the first month of the year.
     */
    const ABMON_1 = 131086;
    /**
     * Abbreviated name of the second month of the year.
     */
    const ABMON_2 = 131087;
    /**
     * Abbreviated name of the third month of the year.
     */
    const ABMON_3 = 131088;
    /**
     * Abbreviated name of the fourth month of the year.
     */
    const ABMON_4 = 131089;
    /**
     * Abbreviated name of the fifth month of the year.
     */
    const ABMON_5 = 131090;
    /**
     * Abbreviated name of the sixth month of the year.
     */
    const ABMON_6 = 131091;
    /**
     * Abbreviated name of the seventh month of the year.
     */
    const ABMON_7 = 131092;
    /**
     * Abbreviated name of the eighth month of the year.
     */
    const ABMON_8 = 131093;
    /**
     * Abbreviated name of the ninth month of the year.
     */
    const ABMON_9 = 131094;
    /**
     * Abbreviated name of the tenth month of the year.
     */
    const ABMON_10 = 131095;
    /**
     * Abbreviated name of the eleventh month of the year.
     */
    const ABMON_11 = 131096;
    /**
     * Abbreviated name of the twelfth month of the year.
     */
    const ABMON_12 = 131097;
    /**
     * Name of the first month of the year.
     */
    const MON_1 = 131098;
    /**
     * Name of the second month of the year.
     */
    const MON_2 = 131099;
    /**
     * Name of the third month of the year.
     */
    const MON_3 = 131100;
    /**
     * Name of the fourth month of the year.
     */
    const MON_4 = 131101;
    /**
     * Name of the fifth month of the year.
     */
    const MON_5 = 131102;
    /**
     * Name of the sixth month of the year.
     */
    const MON_6 = 131103;
    /**
     * Name of the seventh month of the year.
     */
    const MON_7 = 131104;
    /**
     * Name of the eighth month of the year.
     */
    const MON_8 = 131105;
    /**
     * Name of the ninth month of the year.
     */
    const MON_9 = 131106;
    /**
     * Name of the tenth month of the year.
     */
    const MON_10 = 131107;
    /**
     * Name of the eleventh month of the year.
     */
    const MON_11 = 131108;
    /**
     * Name of the twelfth month of the year.
     */
    const MON_12 = 131109;
    /**
     * String for Ante meridian.
     */
    const AM_STR = 131110;
    /**
     * String for Post meridian.
     */
    const PM_STR = 131111;
    /**
     * String that can be used as the format string for strftime() to represent time and date.
     */
    const D_T_FMT = 131112;
    /**
     * String that can be used as the format string for strftime() to represent date.
     */
    const D_FMT = 131113;
    /**
     * String that can be used as the format string for strftime() to represent time.
     */
    const T_FMT = 131114;
    /**
     * String that can be used as the format string for strftime() to represent time in 12-hour format with ante/post meridian.
     */
    const T_FMT_AMPM = 131115;
    /**
     * Alternate era.
     */
    const ERA = 131116;
    /**
     * Year in alternate era format.
     */
    const ERA_YEAR = 131117;
    /**
     * Date and time in alternate era format (string can be used in strftime()).
     */
    const ERA_D_T_FMT = 131120;
    /**
     * Date in alternate era format (string can be used in strftime()).
     */
    const ERA_D_FMT = 131118;
    /**
     * Time in alternate era format (string can be used in strftime()).
     */
    const ERA_T_FMT = 131121;
    /**
     * Alternative symbols for digits.
     */
    const ALT_DIGITS = 131119;
    /**
     * International currency symbol.
     */
    const INT_CURR_SYMBOL = 262144;
    /**
     * Local currency symbol.
     */
    const CURRENCY_SYMBOL = 262145;
    /**
     * Same value as CURRENCY_SYMBOL.
     */
    const CRNCYSTR = 262159;
    /**
     * Decimal point character.
     */
    const MON_DECIMAL_POINT = 262146;
    /**
     * Thousands separator (groups of three digits).
     */
    const MON_THOUSANDS_SEP = 262147;
    /**
     * Like "grouping" element.
     */
    const MON_GROUPING = 262148;
    /**
     * Sign for positive values.
     */
    const POSITIVE_SIGN = 262149;
    /**
     * Sign for negative values.
     */
    const NEGATIVE_SIGN = 262150;
    /**
     * International fractional digits.
     */
    const INT_FRAC_DIGITS = 262151;
    /**
     * Local fractional digits.
     */
    const FRAC_DIGITS = 262152;
    /**
     * Returns 1 if CURRENCY_SYMBOL precedes a positive value.
     */
    const P_CS_PRECEDES = 262153;
    /**
     * Returns 1 if a space separates CURRENCY_SYMBOL from a positive value.
     */
    const P_SEP_BY_SPACE = 262154;
    /**
     * Returns 1 if CURRENCY_SYMBOL precedes a negative value.
     */
    const N_CS_PRECEDES = 262155;
    /**
     * Returns 1 if a space separates CURRENCY_SYMBOL from a negative value.
     */
    const N_SEP_BY_SPACE = 262156;
    /**
     * Where the sign of a positive amount of money goes. For nl_langinfo().
     */
    const P_SIGN_POSN = 262157;
    /**
     * Where the sign of a negative amount of money goes. For nl_langinfo().
     */
    const N_SIGN_POSN = 262158;
    /**
     * Decimal point character.
     */
    const DECIMAL_POINT = 65536;
    /**
     * Same value as DECIMAL_POINT.
     */
    const RADIXCHAR = 65536;
    /**
     * Separator character for thousands (groups of three digits).
     */
    const THOUSANDS_SEP = 65537;
    /**
     * Same value as THOUSANDS_SEP.
     */
    const THOUSEP = 65537;
    /**
     * How the digits of a number that is not money are grouped. For nl_langinfo().
     */
    const GROUPING = 65538;
    /**
     * Regex string for matching "yes" input.
     */
    const YESEXPR = 327680;
    /**
     * Regex string for matching "no" input.
     */
    const NOEXPR = 327681;
    /**
     * Output string for "yes".
     */
    const YESSTR = 327682;
    /**
     * Output string for "no".
     */
    const NOSTR = 327683;
    /**
     * Return a string with the name of the character encoding.
     */
    const CODESET = 14;
    /**
     * Sets the position to the given offset, counted from the start of the file. For fseek().
     */
    const SEEK_SET = 0;
    /**
     * Sets the position to the given offset, counted from the current position. For fseek().
     */
    const SEEK_CUR = 1;
    /**
     * Sets the position to the given offset, counted from the end of the file. For fseek().
     */
    const SEEK_END = 2;
    /**
     * Takes a shared lock, for reading. For flock().
     */
    const LOCK_SH = 1;
    /**
     * Takes an exclusive lock, for writing. For flock().
     */
    const LOCK_EX = 2;
    /**
     * Releases a lock. For flock().
     */
    const LOCK_UN = 3;
    /**
     * Added to LOCK_SH or LOCK_EX, makes flock() return at once when another holds the lock, where it would wait.
     */
    const LOCK_NB = 4;
    /**
     * A connection with an external resource has been established.
     */
    const STREAM_NOTIFY_CONNECT = 2;
    /**
     * Additional authorization is required to access the specified resource.
     */
    const STREAM_NOTIFY_AUTH_REQUIRED = 3;
    /**
     * Authorization has been completed (with or without success).
     */
    const STREAM_NOTIFY_AUTH_RESULT = 10;
    /**
     * The mime-type of resource has been identified.
     */
    const STREAM_NOTIFY_MIME_TYPE_IS = 4;
    /**
     * The size of the resource has been discovered.
     */
    const STREAM_NOTIFY_FILE_SIZE_IS = 5;
    /**
     * The external resource has redirected the stream to an alternate location.
     */
    const STREAM_NOTIFY_REDIRECTED = 6;
    /**
     * Indicates current progress of the stream transfer in $bytes_transferred and possibly $bytes_max as well.
     */
    const STREAM_NOTIFY_PROGRESS = 7;
    /**
     * A generic error occurred on the stream.
     */
    const STREAM_NOTIFY_FAILURE = 9;
    /**
     * There is no more data available on the stream. (First implemented as of PHP 8.3.0.)
     */
    const STREAM_NOTIFY_COMPLETED = 8;
    /**
     * A remote address required for this stream has been resolved, or the resolution failed.
     */
    const STREAM_NOTIFY_RESOLVE = 1;
    /**
     * Normal, non-error related, notification.
     */
    const STREAM_NOTIFY_SEVERITY_INFO = 0;
    /**
     * Non critical error condition. Processing may continue.
     */
    const STREAM_NOTIFY_SEVERITY_WARN = 1;
    /**
     * A critical error occurred. Processing cannot continue.
     */
    const STREAM_NOTIFY_SEVERITY_ERR = 2;
    /**
     * Indicate that the specified filter should only be applied when reading.
     */
    const STREAM_FILTER_READ = 1;
    /**
     * Indicate that the specified filter should only be applied when writing.
     */
    const STREAM_FILTER_WRITE = 2;
    /**
     * Equivalent to STREAM_FILTER_READ | STREAM_FILTER_WRITE.
     */
    const STREAM_FILTER_ALL = 3;
    /**
     * Client socket should remain persistent between page loads.
     */
    const STREAM_CLIENT_PERSISTENT = 1;
    /**
     * Open client socket asynchronously. This option must be used together with the STREAM_CLIENT_CONNECT flag.
     */
    const STREAM_CLIENT_ASYNC_CONNECT = 2;
    /**
     * Open client socket connection. Client sockets should always include this flag.
     */
    const STREAM_CLIENT_CONNECT = 4;
    /**
     * Any TLS or SSL version on a client stream.
     */
    const STREAM_CRYPTO_METHOD_ANY_CLIENT = 127;
    /**
     * SSL 2 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_SSLv2_CLIENT = 3;
    /**
     * SSL 3 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_SSLv3_CLIENT = 5;
    /**
     * TLS 1.0, 1.1 or 1.2 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_SSLv23_CLIENT = 57;
    /**
     * Any TLS version on a client stream.
     */
    const STREAM_CRYPTO_METHOD_TLS_CLIENT = 121;
    /**
     * TLS 1.0 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_0_CLIENT = 9;
    /**
     * TLS 1.1 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_1_CLIENT = 17;
    /**
     * TLS 1.2 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT = 33;
    /**
     * TLS 1.3 on a client stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT = 65;
    /**
     * Any TLS or SSL version on a server stream.
     */
    const STREAM_CRYPTO_METHOD_ANY_SERVER = 126;
    /**
     * SSL 2 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_SSLv2_SERVER = 2;
    /**
     * SSL 3 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_SSLv3_SERVER = 4;
    /**
     * TLS 1.0, 1.1 or 1.2 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_SSLv23_SERVER = 120;
    /**
     * Any TLS version on a server stream.
     */
    const STREAM_CRYPTO_METHOD_TLS_SERVER = 120;
    /**
     * TLS 1.0 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_0_SERVER = 8;
    /**
     * TLS 1.1 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_1_SERVER = 16;
    /**
     * TLS 1.2 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_2_SERVER = 32;
    /**
     * TLS 1.3 on a server stream.
     */
    const STREAM_CRYPTO_METHOD_TLSv1_3_SERVER = 64;
    /**
     * STREAM_CRYPTO_METHOD_SSLv3_SERVER.
     */
    const STREAM_CRYPTO_PROTO_SSLv3 = 4;
    /**
     * STREAM_CRYPTO_METHOD_TLSv1_0_SERVER.
     */
    const STREAM_CRYPTO_PROTO_TLSv1_0 = 8;
    /**
     * STREAM_CRYPTO_METHOD_TLSv1_1_SERVER.
     */
    const STREAM_CRYPTO_PROTO_TLSv1_1 = 16;
    /**
     * STREAM_CRYPTO_METHOD_TLSv1_2_SERVER.
     */
    const STREAM_CRYPTO_PROTO_TLSv1_2 = 32;
    /**
     * STREAM_CRYPTO_METHOD_TLSv1_3_SERVER.
     */
    const STREAM_CRYPTO_PROTO_TLSv1_3 = 64;
    /**
     * Disable further receptions.
     */
    const STREAM_SHUT_RD = 0;
    /**
     * Disable further transmissions.
     */
    const STREAM_SHUT_WR = 1;
    /**
     * Disable further receptions and transmissions.
     */
    const STREAM_SHUT_RDWR = 2;
    /**
     * Internet Protocol Version 4 (IPv4).
     */
    const STREAM_PF_INET = 2;
    /**
     * Internet Protocol Version 6 (IPv6).
     */
    const STREAM_PF_INET6 = 10;
    /**
     * Unix system internal protocols.
     */
    const STREAM_PF_UNIX = 1;
    /**
     * Provides a IP socket.
     */
    const STREAM_IPPROTO_IP = 0;
    /**
     * Provides a TCP socket.
     */
    const STREAM_IPPROTO_TCP = 6;
    /**
     * Provides a UDP socket.
     */
    const STREAM_IPPROTO_UDP = 17;
    /**
     * Provides a ICMP socket.
     */
    const STREAM_IPPROTO_ICMP = 1;
    /**
     * Provides a RAW socket.
     */
    const STREAM_IPPROTO_RAW = 255;
    /**
     * Provides sequenced, two-way byte streams with a transmission mechanism for out-of-band data. For example: TCP.
     */
    const STREAM_SOCK_STREAM = 1;
    /**
     * Provides datagrams, which are connectionless messages. For example: UDP.
     */
    const STREAM_SOCK_DGRAM = 2;
    /**
     * Provides a raw socket, which provides access to internal network protocols and interfaces. Usually this type of socket is just available to the root user.
     */
    const STREAM_SOCK_RAW = 3;
    /**
     * Provides a sequenced packet stream socket.
     */
    const STREAM_SOCK_SEQPACKET = 5;
    /**
     * Provides a RDM (Reliably-delivered messages) socket.
     */
    const STREAM_SOCK_RDM = 4;
    /**
     * Retrieve data from the socket, but do not consume the buffer.
     */
    const STREAM_PEEK = 2;
    /**
     * Process OOB (out-of-band) data.
     */
    const STREAM_OOB = 1;
    /**
     * Indicates that a stream should bind to the specified target. Server sockets should always include this flag.
     */
    const STREAM_SERVER_BIND = 4;
    /**
     * Indicates that a stream bound using STREAM_SERVER_BIND flag to start listening to the socket. Connection-orientated transports (such as TCP) must use this flag, otherwise the server socket will not be enabled. Using this flag for connect-less transports (such as UDP) is an error.
     */
    const STREAM_SERVER_LISTEN = 8;
    /**
     * Search for $filename in include_path.
     */
    const FILE_USE_INCLUDE_PATH = 1;
    /**
     * Strip EOL characters.
     */
    const FILE_IGNORE_NEW_LINES = 2;
    /**
     * Skip empty lines.
     */
    const FILE_SKIP_EMPTY_LINES = 4;
    /**
     * Append content to existing file.
     */
    const FILE_APPEND = 8;
    /**
     * Don't use the default context.
     */
    const FILE_NO_DEFAULT_CONTEXT = 16;
    /**
     * Text mode.
     *
     * @deprecated
     */
    const FILE_TEXT = 0;
    /**
     * Binary mode.
     *
     * @deprecated
     */
    const FILE_BINARY = 0;
    /**
     * Disable backslash escaping.
     */
    const FNM_NOESCAPE = 2;
    /**
     * Slash in string only matches slash in the given pattern.
     */
    const FNM_PATHNAME = 1;
    /**
     * Leading period in string must be exactly matched by period in the given pattern.
     */
    const FNM_PERIOD = 4;
    /**
     * Caseless match. Part of the GNU extension.
     */
    const FNM_CASEFOLD = 16;
    /**
     * Return value indicating that the userspace filter returned buckets in $out.
     */
    const PSFS_PASS_ON = 2;
    /**
     * Return value indicating that the userspace filter did not return buckets in $out. (i.e. No data available.)
     */
    const PSFS_FEED_ME = 1;
    /**
     * Return value indicating that the userspace filter encountered an unrecoverable error. (i.e. Invalid data received.)
     */
    const PSFS_ERR_FATAL = 0;
    /**
     * Regular read/write.
     */
    const PSFS_FLAG_NORMAL = 0;
    /**
     * An incremental flush.
     */
    const PSFS_FLAG_FLUSH_INC = 1;
    /**
     * Final flush prior to closing.
     */
    const PSFS_FLAG_FLUSH_CLOSE = 2;
    /**
     * The default algorithm to use for hashing if no algorithm is provided. This may change in newer PHP releases when newer, stronger hashing algorithms are supported.
     */
    const PASSWORD_DEFAULT = '2y';
    /**
     * PASSWORD_BCRYPT is used to create new password hashes using the CRYPT_BLOWFISH algorithm.
     */
    const PASSWORD_BCRYPT = '2y';
    /**
     * Default algorithmic cost used by password_hash() when hashing passwords with PASSWORD_BCRYPT.
     */
    const PASSWORD_BCRYPT_DEFAULT_COST = 12;
    /**
     * PASSWORD_ARGON2I is used to create new password hashes using the Argon2i algorithm.
     */
    const PASSWORD_ARGON2I = 'argon2i';
    /**
     * PASSWORD_ARGON2ID is used to create new password hashes using the Argon2id algorithm. It supports the same options as PASSWORD_ARGON2I.
     */
    const PASSWORD_ARGON2ID = 'argon2id';
    /**
     * Which implementation provides Argon2 to password_hash() in this build.
     */
    const PASSWORD_ARGON2_PROVIDER = 'standard';
    /**
     * Default amount of memory in kibibytes (KiB) that will be used to compute a hash.
     */
    const PASSWORD_ARGON2_DEFAULT_MEMORY_COST = 65536;
    /**
     * Default number of iterations (passes) used to compute a hash.
     */
    const PASSWORD_ARGON2_DEFAULT_TIME_COST = 4;
    /**
     * Default number of threads that Argon2lib will use. Not available with libsodium implementation.
     */
    const PASSWORD_ARGON2_DEFAULT_THREADS = 1;
    /**
     * The character that separates folders in a path on this system: a slash on Unix, a backslash on Windows.
     */
    const DIRECTORY_SEPARATOR = '/';
    /**
     * Semicolon on Windows, colon otherwise.
     */
    const PATH_SEPARATOR = ':';
    /**
     * Expands {a,b,c} to match 'a', 'b', or 'c'
     */
    const GLOB_BRACE = 128;
    /**
     * Stop on read errors (like unreadable directories), by default errors are ignored.
     */
    const GLOB_ERR = 4;
    /**
     * Adds a slash (a backslash on Windows) to each directory returned
     */
    const GLOB_MARK = 8;
    /**
     * Return the search pattern if no files matching it were found
     */
    const GLOB_NOCHECK = 16;
    /**
     * Backslashes do not quote metacharacters
     */
    const GLOB_NOESCAPE = 4096;
    /**
     * Return files as they appear in the directory (no sorting). When this flag is not used, the pathnames are sorted alphabetically
     */
    const GLOB_NOSORT = 32;
    /**
     * Return only directory entries which match the pattern
     */
    const GLOB_ONLYDIR = 1073741824;
    /**
     * All GLOB_* flags combined. Equivalent to 0 | GLOB_BRACE | GLOB_MARK | GLOB_NOSORT | GLOB_NOCHECK | GLOB_NOESCAPE | GLOB_ERR | GLOB_ONLYDIR
     */
    const GLOB_AVAILABLE_FLAGS = 1073746108;
    /**
     * Sorts the names in ascending alphabetical order. For scandir().
     */
    const SCANDIR_SORT_ASCENDING = 0;
    /**
     * Sorts the names in descending alphabetical order. For scandir().
     */
    const SCANDIR_SORT_DESCENDING = 1;
    /**
     * Leaves the names in the order the file system gives them. For scandir().
     */
    const SCANDIR_SORT_NONE = 2;
    /**
     * Flag indicating that relative paths should use the include path to locate the resource.
     */
    const STREAM_USE_PATH = 1;
    /**
     * Do not use plugin wrappers.
     */
    const STREAM_IGNORE_URL = 2;
    /**
     * Flag indicating that the stream wrapper should report errors. If the flag is not set, no errors should be reported.
     */
    const STREAM_REPORT_ERRORS = 8;
    /**
     * Ensure stream is seekable. This may result in a copy of the stream being created.
     */
    const STREAM_MUST_SEEK = 16;
    /**
     * Only information about the link itself should be returned, not the resource pointed to by the link.
     */
    const STREAM_URL_STAT_LINK = 1;
    /**
     * The wrapper should not raise any errors.
     */
    const STREAM_URL_STAT_QUIET = 2;
    /**
     * Recursive flag for the options parameters of mkdir() and rmdir().
     */
    const STREAM_MKDIR_RECURSIVE = 1;
    /**
     * Indicates that the stream wrapper protocol is a URL protocol.
     */
    const STREAM_IS_URL = 1;
    /**
     * Set blocking/non-blocking mode on a stream.
     */
    const STREAM_OPTION_BLOCKING = 1;
    /**
     * Set read file buffering on a stream.
     */
    const STREAM_OPTION_READ_TIMEOUT = 4;
    /**
     * Set read file buffering on a stream.
     */
    const STREAM_OPTION_READ_BUFFER = 2;
    /**
     * Set write file buffering on a stream.
     */
    const STREAM_OPTION_WRITE_BUFFER = 3;
    /**
     * No buffering: what is written goes out at once.
     */
    const STREAM_BUFFER_NONE = 0;
    /**
     * Line buffering.
     */
    const STREAM_BUFFER_LINE = 1;
    /**
     * Full buffering.
     */
    const STREAM_BUFFER_FULL = 2;
    /**
     * Indicates that streamWrapper::stream_cast() was called by any method other than streamWrapper::stream_select().
     */
    const STREAM_CAST_AS_STREAM = 0;
    /**
     * Indicates that streamWrapper::stream_cast() was called by streamWrapper::stream_select().
     */
    const STREAM_CAST_FOR_SELECT = 3;
    /**
     * Indicates a call to touch().
     */
    const STREAM_META_TOUCH = 1;
    /**
     * Indicates a call to chown().
     */
    const STREAM_META_OWNER = 3;
    /**
     * Indicates a call to chown().
     */
    const STREAM_META_OWNER_NAME = 2;
    /**
     * Indicates a call to chgrp().
     */
    const STREAM_META_GROUP = 5;
    /**
     * Indicates a call to chgrp().
     */
    const STREAM_META_GROUP_NAME = 4;
    /**
     * Indicates a call to chmod().
     */
    const STREAM_META_ACCESS = 6;
    /**
     * Image type constant used by the image_type_to_mime_type() and image_type_to_extension() functions.
     */
    const IMAGETYPE_SVG = 21;
    /**
     * Limits the maximum execution time
     *
     * @param int $seconds The maximum execution time, in seconds. If set to zero, no time limit is imposed.
     * @return bool Returns true on success, or false on failure.
     */
    function set_time_limit(int $seconds): bool {}
    /**
     * Call a header function
     *
     * @param callable $callback Function called just before the headers are sent. It gets no parameters and the return value is ignored.
     * @return bool Returns true on success or false on failure.
     */
    function header_register_callback(callable $callback): bool {}
    /**
     * Turn on output buffering
     *
     * @param mixed $callback An optional $callback callable may be specified. It can also be bypassed by passing null.
     * @param int $chunk_size If the optional parameter $chunk_size is passed, the buffer will be flushed after any block of code resulting in output that causes the buffer's length to equal or exceed $chunk_size. The default value 0 means that all output is buffered until the buffer is turned off. A value of 1 means the buffer will be flushed after every output operation, effectively disabling buffering.
     * @param int $flags The $flags parameter is a bitmask that controls the operations that can be performed on the output buffer. The default is to allow output buffers to be cleaned, flushed and removed, which can be set explicitly via the buffer control flags . See for more details.
     * @return bool Returns true on success or false on failure.
     */
    function ob_start($callback = null, int $chunk_size = 0, int $flags = PHP_OUTPUT_HANDLER_STDFLAGS): bool {}
    /**
     * Flush (send) the return value of the active output handler
     *
     * @return bool Returns true on success or false on failure.
     */
    function ob_flush(): bool {}
    /**
     * Clean (erase) the contents of the active output buffer
     *
     * @return bool Returns true on success or false on failure.
     */
    function ob_clean(): bool {}
    /**
     * Flush (send) the return value of the active output handler and turn the active output buffer off
     *
     * @return bool Returns true on success or false on failure.
     */
    function ob_end_flush(): bool {}
    /**
     * Clean (erase) the contents of the active output buffer and turn it off
     *
     * @return bool Returns true on success or false on failure.
     */
    function ob_end_clean(): bool {}
    /**
     * Flush (send) the return value of the active output handler, return the contents of the active output buffer and turn it off
     *
     * @return string|false Returns the contents of the active output buffer on success or false on failure.
     */
    function ob_get_flush(): string|false {}
    /**
     * Get the contents of the active output buffer and turn it off
     *
     * @return string|false Returns the contents of the active output buffer on success or false on failure.
     */
    function ob_get_clean(): string|false {}
    /**
     * Return the contents of the output buffer
     *
     * @return string|false This will return the contents of the output buffer or false, if output buffering isn't active.
     */
    function ob_get_contents(): string|false {}
    /**
     * Return the nesting level of the output buffering mechanism
     *
     * @return int Returns the level of nested output buffering handlers or zero if output buffering is not active.
     */
    function ob_get_level(): int {}
    /**
     * Return the length of the output buffer
     *
     * @return int|false Returns the length of the output buffer contents, in bytes, or false if no buffering is active.
     */
    function ob_get_length(): int|false {}
    /**
     * List all output handlers in use
     *
     * @return array This will return an array with the output handlers in use (if any).
     */
    function ob_list_handlers(): array {}
    /**
     * Get status of output buffers
     *
     * @param bool $full_status true to return all active output buffer levels. If false or not set, only the top level output buffer is returned.
     * @return array If $full_status is omitted or false a simple array holding status information on the active output level is returned.
     */
    function ob_get_status(bool $full_status = false): array {}
    /**
     * Turn implicit flush on/off
     *
     * @param bool $enable true to turn implicit flushing on, false otherwise.
     */
    function ob_implicit_flush(bool $enable = true): void {}
    /**
     * Reset URL rewriter values
     *
     * @return bool Returns true on success or false on failure.
     */
    function output_reset_rewrite_vars(): bool {}
    /**
     * Add URL rewriter values
     *
     * @param string $name The variable name.
     * @param string $value The variable value.
     * @return bool Returns true on success or false on failure.
     */
    function output_add_rewrite_var(string $name, string $value): bool {}
    /**
     * Register a URL wrapper implemented as a PHP class
     *
     * @param string $protocol The wrapper name to be registered. Valid protocol names must contain alphanumerics, dots (.), plusses (+), or hyphens (-) only.
     * @param string $class The classname which implements the $protocol.
     * @param int $flags Should be set to STREAM_IS_URL if $protocol is a URL protocol. Default is 0, local stream.
     * @return bool Returns true on success or false on failure.
     */
    function stream_wrapper_register(string $protocol, string $class, int $flags = 0): bool {}
    /**
     * stream_wrapper_register()
     */
    function stream_register_wrapper(string $protocol, string $class, int $flags = 0): bool {}
    /**
     * Unregister a URL wrapper
     *
     * @return bool Returns true on success or false on failure.
     */
    function stream_wrapper_unregister(string $protocol): bool {}
    /**
     * Restores a previously unregistered built-in wrapper
     *
     * @return bool Returns true on success or false on failure.
     */
    function stream_wrapper_restore(string $protocol): bool {}
    /**
     * Push one or more elements onto the end of array
     *
     * @param array $array The input array.
     * @param mixed ...$values The values to push onto the end of the $array.
     * @return int Returns the new number of elements in the array.
     */
    function array_push(array &$array, mixed ...$values): int {}
    /**
     * Sort an array by key in descending order
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
     * @return true Always returns true.
     */
    function krsort(array &$array, int $flags = SORT_REGULAR): true {}
    /**
     * Sort an array by key in ascending order
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
     * @return true Always returns true.
     */
    function ksort(array &$array, int $flags = SORT_REGULAR): true {}
    /**
     * Counts all elements in an array or in a Countable object
     *
     * @param \Countable|array $value An array or Countable object.
     * @param int $mode If the optional $mode parameter is set to COUNT_RECURSIVE (or 1), count() will recursively count the array. This is particularly useful for counting all the elements of a multidimensional array.
     * @return int Returns the number of elements in $value. Prior to PHP 8.0.0, if the parameter was neither an array nor an object that implements the Countable interface, 1 would be returned, unless $value was null, in which case 0 would be returned.
     */
    function count(\Countable|array $value, int $mode = COUNT_NORMAL): int {}
    /**
     * count()
     */
    function sizeof(\Countable|array $value, int $mode = COUNT_NORMAL): int {}
    /**
     * Sort an array using a "natural order" algorithm
     *
     * @param array $array The input array.
     * @return true Always returns true.
     */
    function natsort(array &$array): true {}
    /**
     * Sort an array using a case insensitive "natural order" algorithm
     *
     * @param array $array The input array.
     * @return true Always returns true.
     */
    function natcasesort(array &$array): true {}
    /**
     * Sort an array in ascending order and maintain index association
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
     * @return true Always returns true.
     */
    function asort(array &$array, int $flags = SORT_REGULAR): true {}
    /**
     * Sort an array in descending order and maintain index association
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
     * @return true Always returns true.
     */
    function arsort(array &$array, int $flags = SORT_REGULAR): true {}
    /**
     * Sort an array in ascending order
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
     * @return true Always returns true.
     */
    function sort(array &$array, int $flags = SORT_REGULAR): true {}
    /**
     * Sort an array in descending order
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
     * @return true Always returns true.
     */
    function rsort(array &$array, int $flags = SORT_REGULAR): true {}
    /**
     * Sort an array by values using a user-defined comparison function
     *
     * @param array $array The input array.
     * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
     * @return true Always returns true.
     */
    function usort(array &$array, callable $callback): true {}
    /**
     * Sort an array with a user-defined comparison function and maintain index association
     *
     * @param array $array The input array.
     * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
     * @return true Always returns true.
     */
    function uasort(array &$array, callable $callback): true {}
    /**
     * Sort an array by keys using a user-defined comparison function
     *
     * @param array $array The input array.
     * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
     * @return true Always returns true.
     */
    function uksort(array &$array, callable $callback): true {}
    /**
     * Set the internal pointer of an array to its last element
     *
     * @param object|array $array The array. This array is passed by reference because it is modified by the function. This means you must pass it a real variable and not a function returning an array because only actual variables may be passed by reference.
     * @return mixed Returns the value of the last element or false for empty array.
     */
    function end(object|array &$array): mixed {}
    /**
     * Rewind the internal array pointer
     *
     * @param object|array $array The input array.
     * @return mixed Returns the array value in the previous place that's pointed to by the internal array pointer, or false if there are no more elements.
     */
    function prev(object|array &$array): mixed {}
    /**
     * Advance the internal pointer of an array
     *
     * @param object|array $array The array being affected.
     * @return mixed Returns the array value in the next place that's pointed to by the internal array pointer, or false if there are no more elements.
     */
    function next(object|array &$array): mixed {}
    /**
     * Set the internal pointer of an array to its first element
     *
     * @param object|array $array The input array.
     * @return mixed Returns the value of the first array element, or false if the array is empty.
     */
    function reset(object|array &$array): mixed {}
    /**
     * Return the current element in an array
     *
     * @param object|array $array The array.
     * @return mixed The current() function simply returns the value of the array element that's currently being pointed to by the internal pointer. It does not move the pointer in any way. If the internal pointer points beyond the end of the elements list or the array is empty, current() returns false.
     */
    function current(object|array $array): mixed {}
    /**
     * current()
     */
    function pos(object|array $array): mixed {}
    /**
     * Fetch a key from an array
     *
     * @param object|array $array The array.
     * @return string|int|null The key() function simply returns the key of the array element that's currently being pointed to by the internal pointer. It does not move the pointer in any way. If the internal pointer points beyond the end of the elements list or the array is empty, key() returns null.
     */
    function key(object|array $array): string|int|null {}
    /**
     * Find lowest value
     *
     * @param mixed $value Any comparable value.
     * @param mixed ...$values Any comparable values.
     * @return mixed min() returns the parameter value considered "lowest" according to standard comparisons. If multiple values of different types evaluate as equal (e.g. 0 and false) the first provided to the function will be returned.
     */
    function min(mixed $value, mixed ...$values): mixed {}
    /**
     * Find highest value
     *
     * @param mixed $value Any comparable value.
     * @param mixed ...$values Any comparable values.
     * @return mixed max() returns the parameter value considered "highest" according to standard comparisons. If multiple values of different types evaluate as equal (e.g. 0 and false) the first provided to the function will be returned.
     */
    function max(mixed $value, mixed ...$values): mixed {}
    /**
     * Apply a user supplied function to every member of an array
     *
     * @param object|array $array The input array.
     * @param callable $callback Typically, $callback takes on two parameters. The $array parameter's value being the first, and the key/index second.
     * @param mixed $arg If the optional $arg parameter is supplied, it will be passed as the third parameter to the $callback.
     * @return true Always returns true.
     */
    function array_walk(object|array &$array, callable $callback, mixed $arg = null): true {}
    /**
     * Apply a user function recursively to every member of an array
     *
     * @param object|array $array The input array.
     * @param callable $callback Typically, $callback takes on two parameters. The $array parameter's value being the first, and the key/index second.
     * @param mixed $arg If the optional $arg parameter is supplied, it will be passed as the third parameter to the $callback.
     * @return true Always returns true.
     */
    function array_walk_recursive(object|array &$array, callable $callback, mixed $arg = null): true {}
    /**
     * Checks if a value exists in an array
     *
     * @param mixed $needle The searched value.
     * @param array $haystack The array.
     * @param bool $strict If the third parameter $strict is set to true then the in_array() function will also check the types of the $needle in the $haystack.
     * @return bool Returns true if $needle is found in the array, false otherwise.
     */
    function in_array(mixed $needle, array $haystack, bool $strict = false): bool {}
    /**
     * Searches the array for a given value and returns the first corresponding key if successful
     *
     * @param mixed $needle The searched value.
     * @param array $haystack The array.
     * @param bool $strict If the third parameter $strict is set to true then the array_search() function will search for identical elements in the $haystack. This means it will also perform a strict type comparison of the $needle in the $haystack, and objects must be the same instance.
     * @return string|int|false Returns the key for $needle if it is found in the array, false otherwise.
     */
    function array_search(mixed $needle, array $haystack, bool $strict = false): string|int|false {}
    /**
     * Import variables into the current symbol table from an array
     *
     * @param array $array An associative array. This function treats keys as variable names and values as variable values. For each key/value pair it will create a variable in the current symbol table, subject to $flags and $prefix parameters.
     * @param int $flags The way invalid/numeric keys and collisions are treated is determined by the extraction $flags. It can be one of the following values:
     * @param string $prefix Note that $prefix is only required if $flags is EXTR_PREFIX_SAME, EXTR_PREFIX_ALL, EXTR_PREFIX_INVALID or EXTR_PREFIX_IF_EXISTS. If the prefixed result is not a valid variable name, it is not imported into the symbol table. Prefixes are automatically separated from the array key by an underscore character.
     * @return int Returns the number of variables successfully imported into the symbol table.
     */
    function extract(array &$array, int $flags = EXTR_OVERWRITE, string $prefix = ''): int {}
    /**
     * Create array containing variables and their values
     *
     * @param mixed $var_name compact() takes a variable number of parameters. Each parameter can be either a string containing the name of the variable, or an array of variable names. The array can contain other arrays of variable names inside it; compact() handles it recursively.
     * @return array Returns the output array with all the variables added to it.
     */
    function compact($var_name, ...$var_names): array {}
    /**
     * Fill an array with values
     *
     * @param int $start_index The first index of the returned array.
     * @param int $count Number of elements to insert. Must be greater than or equal to zero, and less than or equal to 2147483647.
     * @param mixed $value Value to use for filling
     * @return array Returns the filled array
     */
    function array_fill(int $start_index, int $count, mixed $value): array {}
    /**
     * Fill an array with values, specifying keys
     *
     * @param array $keys Array of values that will be used as keys. Illegal values for key will be converted to string.
     * @param mixed $value Value to use for filling
     * @return array Returns the filled array
     */
    function array_fill_keys(array $keys, mixed $value): array {}
    /**
     * Create an array containing a range of elements
     *
     * @param string|int|float $start First value of the sequence.
     * @param string|int|float $end Last possible value of the sequence.
     * @param int|float $step $step indicates by how much is the produced sequence progressed between values of the sequence.
     * @return array Returns a sequence of elements as an array with the first element being $start going up to $end, with each value of the sequence being $step values apart.
     */
    function range(string|int|float $start, string|int|float $end, int|float $step = 1): array {}
    /**
     * Shuffle an array
     *
     * @param array $array The array.
     * @return true Always returns true.
     */
    function shuffle(array &$array): true {}
    /**
     * Pop the element off the end of array
     *
     * @param array $array The array to get the value from.
     * @return mixed Returns the value of the last element of $array. If $array is empty, null will be returned.
     */
    function array_pop(array &$array): mixed {}
    /**
     * Shift an element off the beginning of array
     *
     * @param array $array The input array.
     * @return mixed Returns the shifted value, or null if $array is empty or is not an array.
     */
    function array_shift(array &$array): mixed {}
    /**
     * Prepend one or more elements to the beginning of an array
     *
     * @param array $array The input array.
     * @param mixed ...$values The values to prepend.
     * @return int Returns the new number of elements in the $array.
     */
    function array_unshift(array &$array, mixed ...$values): int {}
    /**
     * Remove a portion of the array and replace it with something else
     *
     * @param array $array The input array.
     * @param int $offset If $offset is positive then the start of the removed portion is at that offset from the beginning of the $array array.
     * @param ?int $length If $length is omitted, removes everything from $offset to the end of the array.
     * @param mixed $replacement If $replacement array is specified, then the removed elements are replaced with elements from this array.
     * @return array Returns an array consisting of the extracted elements.
     */
    function array_splice(array &$array, int $offset, ?int $length = null, mixed $replacement = []): array {}
    /**
     * Extract a slice of the array
     *
     * @param array $array The input array.
     * @param int $offset If $offset is non-negative, the sequence will start at that offset in the $array.
     * @param ?int $length If $length is given and is positive, then the sequence will have up to that many elements in it.
     * @param bool $preserve_keys array_slice() will reorder and reset the integer array indices by default. This behaviour can be changed by setting $preserve_keys to true. String keys are always preserved, regardless of this parameter.
     * @return array Returns the slice. If the offset is larger than the size of the array, an empty array is returned.
     */
    function array_slice(array $array, int $offset, ?int $length = null, bool $preserve_keys = false): array {}
    /**
     * Merge one or more arrays
     *
     * @param array ...$arrays Variable list of arrays to merge.
     * @return array Returns the resulting array. If called without any arguments, returns an empty array.
     */
    function array_merge(array ...$arrays): array {}
    /**
     * Merge one or more arrays recursively
     *
     * @param array ...$arrays Variable list of arrays to recursively merge.
     * @return array An array of values resulted from merging the arguments together. If called without any arguments, returns an empty array.
     */
    function array_merge_recursive(array ...$arrays): array {}
    /**
     * Replaces elements from passed arrays into the first array
     *
     * @param array $array The array in which elements are replaced.
     * @param array ...$replacements Arrays from which elements will be extracted. Values from later arrays overwrite the previous values.
     * @return array Returns an array.
     */
    function array_replace(array $array, array ...$replacements): array {}
    /**
     * Replaces elements from passed arrays into the first array recursively
     *
     * @param array $array The array in which elements are replaced.
     * @param array ...$replacements Arrays from which elements will be extracted.
     * @return array Returns an array.
     */
    function array_replace_recursive(array $array, array ...$replacements): array {}
    /**
     * Return all the keys or a subset of the keys of an array
     *
     * @param array $array An array containing keys to return.
     * @param mixed $filter_value If specified, then only keys containing this value are returned.
     * @param bool $strict Determines if strict comparison (===) should be used during the search.
     * @return array Returns an array of all the keys in $array.
     */
    function array_keys(array $array, mixed $filter_value = null, bool $strict = false): array {}
    /**
     * Gets the first key of an array
     *
     * @param array $array An array.
     * @return string|int|null Returns the first key of $array if the array is not empty; null otherwise.
     */
    function array_key_first(array $array): string|int|null {}
    /**
     * Gets the last key of an array
     *
     * @param array $array An array.
     * @return string|int|null Returns the last key of $array if the array is not empty; null otherwise.
     */
    function array_key_last(array $array): string|int|null {}
    /**
     * Gets the first value of an array
     *
     * @param array $array An array.
     * @return mixed Returns the first value of $array if the array is not empty; null otherwise.
     */
    function array_first(array $array): mixed {}
    /**
     * Gets the last value of an array
     *
     * @param array $array An array.
     * @return mixed Returns the last value of $array if the array is not empty; null otherwise.
     */
    function array_last(array $array): mixed {}
    /**
     * Return all the values of an array
     *
     * @param array $array The array.
     * @return array Returns an indexed array of values.
     */
    function array_values(array $array): array {}
    /**
     * Counts the occurrences of each distinct value in an array
     *
     * @param array $array The array of values to count
     * @return array Returns an associative array of values from $array as keys and their count as value.
     */
    function array_count_values(array $array): array {}
    /**
     * Return the values from a single column in the input array
     *
     * @param array $array A list whose rows are arrays or objects, from which a column of values is pulled. If a row is an object, public properties are read directly. For a property that is not publicly accessible to be read, the class must implement both the __get() and __isset() magic methods: without __isset() the row is skipped, and with __isset() but no __get() an Error is thrown.
     * @param string|int|null $column_key The column of values to return. This value may be an integer key of the column to retrieve, or it may be a string key name for an associative array or property name. It may also be null to return complete rows (this is useful together with $index_key to reindex the array).
     * @param string|int|null $index_key The column to use as the index/keys for the returned array. This value may be the integer key of the column, or it may be the string key name. The value is cast as usual for array keys (however, prior to PHP 8.0.0, objects supporting conversion to string were also allowed).
     * @return array Returns an array of values representing a single column from the input array. If $column_key is null, the rows themselves are returned.
     */
    function array_column(array $array, string|int|null $column_key, string|int|null $index_key = null): array {}
    /**
     * Return an array with elements in reverse order
     *
     * @param array $array The input array.
     * @param bool $preserve_keys If set to true numeric keys are preserved. Non-numeric keys are not affected by this setting and will always be preserved.
     * @return array Returns the reversed array.
     */
    function array_reverse(array $array, bool $preserve_keys = false): array {}
    /**
     * Pad array to the specified length with a value
     *
     * @param array $array Initial array of values to pad.
     * @param int $length New size of the array.
     * @param mixed $value Value to pad if $array is less than $length.
     * @return array Returns a copy of the $array padded to size specified by $length with value $value. If $length is positive then the array is padded on the right, if it's negative then on the left. If the absolute value of $length is less than or equal to the length of the $array then no padding takes place.
     */
    function array_pad(array $array, int $length, mixed $value): array {}
    /**
     * Exchanges all keys with their associated values in an array
     *
     * @param array $array An array of key/value pairs to be flipped.
     * @return array Returns the flipped array.
     */
    function array_flip(array $array): array {}
    /**
     * Changes the case of all keys in an array
     *
     * @param array $array The array to work on
     * @param int $case Either CASE_UPPER or CASE_LOWER (default)
     * @return array Returns an array with its keys lower or uppercased.
     */
    function array_change_key_case(array $array, int $case = CASE_LOWER): array {}
    /**
     * Removes duplicate values from an array
     *
     * @param array $array The input array.
     * @param int $flags The optional second parameter $flags may be used to modify the comparison behavior using these values:
     * @return array Returns the filtered array.
     */
    function array_unique(array $array, int $flags = SORT_STRING): array {}
    /**
     * Computes the intersection of arrays using keys for comparison
     *
     * @param array $array The array with master keys to check.
     * @param array ...$arrays Arrays to compare keys against.
     * @return array Returns an associative array containing all the entries of $array which have keys that are present in all arguments.
     */
    function array_intersect_key(array $array, array ...$arrays): array {}
    /**
     * Computes the intersection of arrays using a callback function on the keys for comparison
     *
     * @param array $array Initial array for comparison of the arrays.
     * @return array Returns the values of $array whose keys exist in all the arguments.
     */
    function array_intersect_ukey(array $array, ...$rest): array {}
    /**
     * Computes the intersection of arrays
     *
     * @param array $array The array with master values to check.
     * @param array ...$arrays Arrays to compare values against.
     * @return array Returns an array containing all of the values in $array whose values exist in all of the parameters.
     */
    function array_intersect(array $array, array ...$arrays): array {}
    /**
     * Computes the intersection of arrays, compares data by a callback function
     *
     * @param array $array The first array.
     * @return array Returns an array containing all the values of $array that are present in all the arguments.
     */
    function array_uintersect(array $array, ...$rest): array {}
    /**
     * Computes the intersection of arrays with additional index check
     *
     * @param array $array The array with master values to check.
     * @param array ...$arrays Arrays to compare values against.
     * @return array Returns an associative array containing all the values in $array that are present in all of the arguments.
     */
    function array_intersect_assoc(array $array, array ...$arrays): array {}
    /**
     * Computes the intersection of arrays with additional index check, compares data by a callback function
     *
     * @param array $array The first array.
     * @return array Returns an array containing all the values of $array that are present in all the arguments.
     */
    function array_uintersect_assoc(array $array, ...$rest): array {}
    /**
     * Computes the intersection of arrays with additional index check, compares indexes by a callback function
     *
     * @param array $array Initial array for comparison of the arrays.
     * @return array Returns the values of $array whose values exist in all of the arguments.
     */
    function array_intersect_uassoc(array $array, ...$rest): array {}
    /**
     * Computes the intersection of arrays with additional index check, compares data and indexes by separate callback functions
     *
     * @return array Returns an array containing all the values of $array1 that are present in all the arguments.
     */
    function array_uintersect_uassoc(array $array, ...$rest): array {}
    /**
     * Computes the difference of arrays using keys for comparison
     *
     * @param array $array The array to compare from
     * @param array ...$arrays Arrays to compare against
     * @return array Returns an array containing all the entries from $array whose keys are absent from all of the other arrays.
     */
    function array_diff_key(array $array, array ...$arrays): array {}
    /**
     * Computes the difference of arrays using a callback function on the keys for comparison
     *
     * @param array $array The array to compare from
     * @return array Returns an array containing all the entries from $array that are not present in any of the other arrays.
     */
    function array_diff_ukey(array $array, ...$rest): array {}
    /**
     * Computes the difference of arrays
     *
     * @param array $array The array to compare from
     * @param array ...$arrays Arrays to compare against
     * @return array Returns an array containing all the entries from $array that are not present in any of the other arrays. Keys in the $array array are preserved.
     */
    function array_diff(array $array, array ...$arrays): array {}
    /**
     * Computes the difference of arrays by using a callback function for data comparison
     *
     * @param array $array The first array.
     * @return array Returns an array containing all the values of $array that are not present in any of the other arguments.
     */
    function array_udiff(array $array, ...$rest): array {}
    /**
     * Computes the difference of arrays with additional index check
     *
     * @param array $array The array to compare from
     * @param array ...$arrays Arrays to compare against
     * @return array Returns an array containing all the values from $array that are not present in any of the other arrays.
     */
    function array_diff_assoc(array $array, array ...$arrays): array {}
    /**
     * Computes the difference of arrays with additional index check which is performed by a user supplied callback function
     *
     * @param array $array The array to compare from
     * @return array Returns an array containing all the entries from $array that are not present in any of the other arrays.
     */
    function array_diff_uassoc(array $array, ...$rest): array {}
    /**
     * Computes the difference of arrays with additional index check, compares data by a callback function
     *
     * @param array $array The first array.
     * @return array array_udiff_assoc() returns an array containing all the values from $array that are not present in any of the other arguments. Note that the keys are used in the comparison unlike array_diff() and array_udiff(). The comparison of arrays' data is performed by using an user-supplied callback. In this aspect the behaviour is opposite to the behaviour of array_diff_assoc() which uses internal function for comparison.
     */
    function array_udiff_assoc(array $array, ...$rest): array {}
    /**
     * Computes the difference of arrays with additional index check, compares data and indexes by a callback function
     *
     * @param array $array The first array.
     * @return array Returns an array containing all the values from $array that are not present in any of the other arguments.
     */
    function array_udiff_uassoc(array $array, ...$rest): array {}
    /**
     * Sort multiple or multi-dimensional arrays
     *
     * @param mixed ...$rest More arrays, optionally followed by sort order and flags. Only elements corresponding to equivalent elements in previous arrays are compared. In other words, the sort is lexicographical.
     * @return true Always returns true.
     */
    function array_multisort(&$array, &...$rest): true {}
    /**
     * Pick one or more random keys out of an array
     *
     * @param array $array The input array. Cannot be empty.
     * @param int $num Specifies how many entries should be picked. Must be greater than zero, and less than or equal to the length of $array
     * @return array|string|int When picking only one entry, array_rand() returns the key for a random entry. Otherwise, an array of keys for the random entries is returned. This is done so that random keys can be picked from the array as well as random values. If multiple keys are returned, they will be returned in the order they were present in the original array.
     */
    function array_rand(array $array, int $num = 1): array|string|int {}
    /**
     * Calculate the sum of values in an array
     *
     * @param array $array The input array.
     * @return int|float Returns the sum of values as an integer or float; 0 if the $array is empty.
     */
    function array_sum(array $array): int|float {}
    /**
     * Calculate the product of values in an array
     *
     * @param array $array The array.
     * @return int|float Returns the product as an integer or float.
     */
    function array_product(array $array): int|float {}
    /**
     * Iteratively reduce the array to a single value using a callback function
     *
     * @param array $array The input array.
     * @param callable $callback Holds the return value of the previous iteration; in the case of the first iteration it instead holds the value of $initial.
     * @param mixed $initial If the optional $initial is available, it will be used at the beginning of the process, or as a final result in case the array is empty.
     * @return mixed Returns the resulting value.
     */
    function array_reduce(array $array, callable $callback, mixed $initial = null): mixed {}
    /**
     * Filters elements of an array using a callback function
     *
     * @param array $array The array to iterate over
     * @param ?callable $callback The callback function to use
     * @param int $mode Flag determining what arguments are sent to $callback:
     * @return array Returns the filtered array.
     */
    function array_filter(array $array, ?callable $callback = null, int $mode = 0): array {}
    /**
     * Returns the first element satisfying a callback function
     *
     * @param array $array The array that should be searched.
     * @param callable $callback The callback function to call to check each element, which must be of the following signature: boolcallback mixed$value mixed$key If this function returns true, the value is returned from array_find() and the callback will not be called for further elements.
     * @return mixed The function returns the value of the first element for which the $callback returns true. If no matching element is found the function returns null.
     */
    function array_find(array $array, callable $callback): mixed {}
    /**
     * Returns the key of the first element satisfying a callback function
     *
     * @param array $array The array that should be searched.
     * @param callable $callback The callback function to call to check each element, which must be of the following signature: boolcallback mixed$value mixed$key If this function returns true, the key is returned from array_find_key() and the callback will not be called for further elements.
     * @return mixed The function returns the key of the first element for which the $callback returns true. If no matching element is found the function returns null.
     */
    function array_find_key(array $array, callable $callback): mixed {}
    /**
     * Checks if at least one array element satisfies a callback function
     *
     * @param array $array The array that should be searched.
     * @param callable $callback The callback function to call to check each element, which must be of the following signature: boolcallback mixed$value mixed$key If this function returns true, true is returned from array_any() and the callback will not be called for further elements.
     * @return bool The function returns true, if there is at least one element for which $callback returns true. Otherwise the function returns false.
     */
    function array_any(array $array, callable $callback): bool {}
    /**
     * Checks if all array elements satisfy a callback function
     *
     * @param array $array The array that should be searched.
     * @param callable $callback The callback function to call to check each element, which must be of the following signature: boolcallback mixed$value mixed$key If this function returns false, false is returned from array_all() and the callback will not be called for further elements.
     * @return bool The function returns true, if $callback returns true for all elements. Otherwise the function returns false.
     */
    function array_all(array $array, callable $callback): bool {}
    /**
     * Applies the callback to the elements of the given arrays
     *
     * @param ?callable $callback A callable to run for each element in each array.
     * @param array $array An array to run through the $callback function.
     * @param array ...$arrays Supplementary variable list of array arguments to run through the $callback function.
     * @return array Returns an array containing the results of applying the $callback function to the corresponding value of $array (and $arrays if more arrays are provided) used as arguments for the callback.
     */
    function array_map(?callable $callback, array $array, array ...$arrays): array {}
    /**
     * Checks if the given key or index exists in the array
     *
     * @param mixed $key Value to check.
     * @param array $array An array with keys to check.
     * @return bool Returns true on success or false on failure.
     */
    function array_key_exists($key, array $array): bool {}
    /**
     * array_key_exists()
     */
    function key_exists($key, array $array): bool {}
    /**
     * Split an array into chunks
     *
     * @param array $array The array to work on
     * @param int $length The size of each chunk
     * @param bool $preserve_keys When set to true keys will be preserved. Default is false which will reindex the chunk numerically
     * @return array Returns a multidimensional numerically indexed array, starting with zero, with each dimension containing $length elements.
     */
    function array_chunk(array $array, int $length, bool $preserve_keys = false): array {}
    /**
     * Creates an array by using one array for keys and another for its values
     *
     * @param array $keys Array of keys to be used. Illegal values for key will be converted to string.
     * @param array $values Array of values to be used
     * @return array Returns the combined array.
     */
    function array_combine(array $keys, array $values): array {}
    /**
     * Checks whether a given $array is a list
     *
     * @param array $array The array being evaluated.
     * @return bool Returns true if $array is a list, false otherwise.
     */
    function array_is_list(array $array): bool {}
    /**
     * Encodes data with MIME base64
     *
     * @param string $string The data to encode.
     * @return string The encoded data, as a string.
     */
    function base64_encode(string $string): string {}
    /**
     * Decodes data encoded with MIME base64
     *
     * @param string $string The encoded data.
     * @param bool $strict If the $strict parameter is set to true then the base64_decode() function will return false if the input contains character from outside the base64 alphabet. Otherwise invalid characters will be silently discarded.
     * @return string|false Returns the decoded data or false on failure. The returned data may be binary.
     */
    function base64_decode(string $string, bool $strict = false): string|false {}
    /**
     * Returns the value of a constant
     *
     * @param string $name The constant name.
     * @return mixed Returns the value of the constant.
     */
    function constant(string $name): mixed {}
    /**
     * Converts a string containing an (IPv4) Internet Protocol dotted address into a long integer
     *
     * @param string $ip A standard format address.
     * @return int|false Returns the long integer or false if $ip is invalid.
     */
    function ip2long(string $ip): int|false {}
    /**
     * Converts a long integer address into a string in (IPv4) Internet standard dotted format
     *
     * @param int $ip A proper address representation in long integer.
     * @return string Returns the Internet IP address as a string.
     */
    function long2ip(int $ip): string {}
    /**
     * Gets the value of a single or all environment variables
     *
     * @param ?string $name The variable name as a string or null.
     * @param bool $local_only When set to true, only local environment variables are returned, set by the operating system or putenv. It only has an effect when $name is a string.
     * @return array|string|false Returns the value of the environment variable $name, or false if the environment variable $name does not exist. If $name is null, all environment variables are returned as an associative array.
     */
    function getenv(?string $name = null, bool $local_only = false): array|string|false {}
    /**
     * Sets the value of an environment variable
     *
     * @param string $assignment The setting, like "FOO=BAR"
     * @return bool Returns true on success or false on failure.
     */
    function putenv(string $assignment): bool {}
    /**
     * Gets options from the command line argument list
     *
     * @param string $short_options Each character in this string will be used as option characters and matched against options passed to the script starting with a single hyphen (-).
     * @param array $long_options An array of options. Each element in this array will be used as option strings and matched against options passed to the script starting with two hyphens (--).
     * @param mixed $rest_index If the $rest_index parameter is present, then the index where argument parsing stopped will be written to this variable.
     * @return array|false This function will return an array of option / argument pairs, or false on failure.
     */
    function getopt(string $short_options, array $long_options = [], &$rest_index = null): array|false {}
    /**
     * Flush system output buffer
     */
    function flush(): void {}
    /**
     * Delay execution
     *
     * @param int $seconds Halt time in seconds (must be greater than or equal to 0).
     * @return int Returns zero on success.
     */
    function sleep(int $seconds): int {}
    /**
     * Delay execution in microseconds
     *
     * @param int $microseconds Halt time in microseconds. A microsecond is one millionth of a second.
     */
    function usleep(int $microseconds): void {}
    /**
     * Delay for a number of seconds and nanoseconds
     *
     * @param int $seconds Must be a non-negative integer.
     * @param int $nanoseconds Must be a non-negative integer less than 1 billion.
     * @return array|bool Returns true on success or false on failure.
     */
    function time_nanosleep(int $seconds, int $nanoseconds): array|bool {}
    /**
     * Make the script sleep until the specified time
     *
     * @param float $timestamp The timestamp when the script should wake.
     * @return bool Returns true on success or false on failure.
     */
    function time_sleep_until(float $timestamp): bool {}
    /**
     * Gets the name of the owner of the current PHP script
     *
     * @return string Returns the username as a string.
     */
    function get_current_user(): string {}
    /**
     * Gets the value of a PHP configuration option
     *
     * @param string $option The configuration option name.
     * @return array|string|false Returns the current value of the PHP configuration variable specified by $option, or false if an error occurs.
     */
    function get_cfg_var(string $option): array|string|false {}
    /**
     * Send an error message to the defined error handling routines
     *
     * @param string $message The error message that should be logged.
     * @param int $message_type Says where the error should go. The possible message types are as follows:
     * @param ?string $destination The destination. Its meaning depends on the $message_type parameter as described above.
     * @param ?string $additional_headers The extra headers. It's used when the $message_type parameter is set to 1. This message type uses the same internal function as mail() does.
     * @return bool Returns true on success or false on failure. If $message_type is zero, this function always returns true, regardless of whether the error could be logged or not.
     */
    function error_log(string $message, int $message_type = 0, ?string $destination = null, ?string $additional_headers = null): bool {}
    /**
     * Get the last occurred error
     *
     * @return ?array Returns an associative array describing the last error with keys "type", "message", "file" and "line". If the error has been caused by a PHP internal function then the "message" begins with its name. Returns null if there hasn't been an error yet.
     */
    function error_get_last(): ?array {}
    /**
     * Clear the most recent error
     */
    function error_clear_last(): void {}
    /**
     * Call the callback given by the first parameter
     *
     * @param callable $callback The callable to be called.
     * @param mixed ...$args Zero or more parameters to be passed to the callback.
     * @return mixed Returns the return value of the callback.
     */
    function call_user_func(callable $callback, mixed ...$args): mixed {}
    /**
     * Call a callback with an array of parameters
     *
     * @param callable $callback The callable to be called.
     * @param array $args The parameters to be passed to the callback, as an array.
     * @return mixed Returns the return value of the callback, or false on error.
     */
    function call_user_func_array(callable $callback, array $args): mixed {}
    /**
     * Call a callback while preserving the current called class
     *
     * @param callable $callback The function or method to be called. This parameter may be an array, with the name of the class, and the method, or a string, with a function name.
     * @param mixed ...$args Zero or more parameters to be passed to the callback.
     * @return mixed Returns the function result, or false on error.
     */
    function forward_static_call(callable $callback, mixed ...$args): mixed {}
    /**
     * Call a callback with an array of parameters, preserving the current called class
     *
     * @param callable $callback The function or method to be called. This parameter may be an array, with the name of the class, and the method, or a string, with a function name.
     * @param array $args The parameters to be passed to the callback, as an array.
     * @return mixed Returns the function result, or false on error.
     */
    function forward_static_call_array(callable $callback, array $args): mixed {}
    /**
     * Register a function for execution on shutdown
     *
     * @param callable $callback The shutdown callback to register.
     * @param mixed ...$args It is possible to pass parameters to the shutdown function by passing additional parameters.
     */
    function register_shutdown_function(callable $callback, mixed ...$args): void {}
    /**
     * Syntax highlighting of a file
     *
     * @param string $filename Path to the PHP file to be highlighted.
     * @param bool $return Set this parameter to true to make this function return the highlighted code.
     * @return string|bool If $return is set to true, returns the highlighted code as a string instead of printing it out. Otherwise, it will return true on success, false on failure.
     */
    function highlight_file(string $filename, bool $return = false): string|bool {}
    /**
     * highlight_file()
     */
    function show_source(string $filename, bool $return = false): string|bool {}
    /**
     * Return source with stripped comments and whitespace
     *
     * @param string $filename Path to the PHP file.
     * @return string The stripped source code will be returned on success, or an empty string on failure.
     */
    function php_strip_whitespace(string $filename): string {}
    /**
     * Syntax highlighting of a string
     *
     * @param string $string The PHP code to be highlighted. This should include the opening tag.
     * @param bool $return Set this parameter to true to make this function return the highlighted code.
     * @return string|true If $return is set to true, returns the highlighted code as a string instead of printing it out. Otherwise, it will return true.
     */
    function highlight_string(string $string, bool $return = false): string|true {}
    /**
     * Gets the value of a configuration option
     *
     * @param string $option The configuration option name.
     * @return string|false Returns the value of the configuration option as a string on success, or an empty string for null values. Returns false if the configuration option doesn't exist.
     */
    function ini_get(string $option): string|false {}
    /**
     * Gets all configuration options
     *
     * @param ?string $extension An optional extension name. If not null or the string core, the function returns only options specific for that extension.
     * @param bool $details Retrieve details settings or only the current value for each setting. Default is true (retrieve details).
     * @return array|false Returns an associative array with directive name as the array key. Returns false and raises an E_WARNING level error if the $extension doesn't exist.
     */
    function ini_get_all(?string $extension = null, bool $details = true): array|false {}
    /**
     * Sets the value of a configuration option
     *
     * @param string|int|float|bool|null $value The new value for the option.
     * @return string|false Returns the old value on success, false on failure.
     */
    function ini_set(string $option, string|int|float|bool|null $value): string|false {}
    /**
     * ini_set()
     */
    function ini_alter(string $option, string|int|float|bool|null $value): string|false {}
    /**
     * Restores the value of a configuration option
     *
     * @param string $option The configuration option name.
     */
    function ini_restore(string $option): void {}
    /**
     * Get interpreted size from ini shorthand syntax
     *
     * @param string $shorthand Ini shorthand to parse, must be a number followed by an optional multiplier. The following multipliers are supported: k/K (1024), m/M (1048576), g/G (1073741824). The number can be a decimal, hex (prefixed with 0x or 0X), octal (prefixed with 0o, 0O or 0) or binary (prefixed with 0b or 0B)
     * @return int Returns the interpreted size in bytes as an int.
     */
    function ini_parse_quantity(string $shorthand): int {}
    /**
     * Sets the include_path configuration option
     *
     * @param string $include_path The new value for the include_path
     * @return string|false Returns the old include_path on success or false on failure.
     */
    function set_include_path(string $include_path): string|false {}
    /**
     * Gets the current include_path configuration option
     *
     * @return string|false Returns the path, as a string, or false on failure.
     */
    function get_include_path(): string|false {}
    /**
     * Prints human-readable information about a variable
     *
     * @param mixed $value The expression to be printed.
     * @param bool $return If you would like to capture the output of print_r(), use the $return parameter. When this parameter is set to true, print_r() will return the information rather than print it.
     * @return string|true If given a string, int or float, the value itself will be printed. If given an array, values will be presented in a format that shows keys and elements. Similar notation is used for objects.
     */
    function print_r(mixed $value, bool $return = false): string|true {}
    /**
     * Check whether client disconnected
     *
     * @return int Returns 1 if client disconnected, 0 otherwise.
     */
    function connection_aborted(): int {}
    /**
     * Returns connection status bitfield
     *
     * @return int Returns the connection status bitfield, which can be used against the CONNECTION_* constants to determine the connection status.
     */
    function connection_status(): int {}
    /**
     * Set whether a client disconnect should abort script execution
     *
     * @param ?bool $enable If set and not null, this function will set the ignore_user_abort ini setting to the given $enable. Otherwise, this function will only return the previous setting without changing it.
     * @return int Returns the previous setting, as an integer.
     */
    function ignore_user_abort(?bool $enable = null): int {}
    /**
     * Get port number associated with an Internet service and protocol
     *
     * @param string $service The Internet service name, as a string.
     * @param string $protocol $protocol is either "tcp" or "udp" (in lowercase).
     * @return int|false Returns the port number, or false if $service or $protocol is not found.
     */
    function getservbyname(string $service, string $protocol): int|false {}
    /**
     * Get Internet service which corresponds to port and protocol
     *
     * @param int $port The port number.
     * @param string $protocol $protocol is either "tcp" or "udp" (in lowercase).
     * @return string|false Returns the Internet service name as a string, or false on failure.
     */
    function getservbyport(int $port, string $protocol): string|false {}
    /**
     * Get protocol number associated with protocol name
     *
     * @param string $protocol The protocol name.
     * @return int|false Returns the protocol number, or false on failure.
     */
    function getprotobyname(string $protocol): int|false {}
    /**
     * Get protocol name associated with protocol number
     *
     * @param int $protocol The protocol number.
     * @return string|false Returns the protocol name as a string, or false on failure.
     */
    function getprotobynumber(int $protocol): string|false {}
    /**
     * Register a function for execution on each tick
     *
     * @param callable $callback The function to register.
     * @return bool Returns true on success or false on failure.
     */
    function register_tick_function(callable $callback, mixed ...$args): bool {}
    /**
     * De-register a function for execution on each tick
     *
     * @param callable $callback The function to de-register.
     */
    function unregister_tick_function(callable $callback): void {}
    /**
     * Tells whether the file was uploaded via HTTP POST
     *
     * @param string $filename The filename being checked.
     * @return bool Returns true on success or false on failure.
     */
    function is_uploaded_file(string $filename): bool {}
    /**
     * Moves an uploaded file to a new location
     *
     * @param string $from The filename of the uploaded file.
     * @param string $to The destination of the moved file.
     * @return bool Returns true on success.
     */
    function move_uploaded_file(string $from, string $to): bool {}
    /**
     * Parse a configuration file
     *
     * @param string $filename The filename of the ini file being parsed. If a relative path is used, it is evaluated relative to the current working directory, then the include_path.
     * @param bool $process_sections By setting the $process_sections parameter to true, you get a multidimensional array, with the section names and settings included. The default for $process_sections is false
     * @param int $scanner_mode Can either be INI_SCANNER_NORMAL (default) or INI_SCANNER_RAW. If INI_SCANNER_RAW is supplied, then option values will not be parsed.
     * @return array|false The settings are returned as an associative array on success, and false on failure.
     */
    function parse_ini_file(string $filename, bool $process_sections = false, int $scanner_mode = INI_SCANNER_NORMAL): array|false {}
    /**
     * Parse a configuration string
     *
     * @param string $ini_string The contents of the ini file being parsed.
     * @param bool $process_sections By setting the $process_sections parameter to true, you get a multidimensional array, with the section names and settings included. The default for $process_sections is false
     * @param int $scanner_mode Can either be INI_SCANNER_NORMAL (default) or INI_SCANNER_RAW. If INI_SCANNER_RAW is supplied, then option values will not be parsed.
     * @return array|false The settings are returned as an associative array on success, and false on failure.
     */
    function parse_ini_string(string $ini_string, bool $process_sections = false, int $scanner_mode = INI_SCANNER_NORMAL): array|false {}
    /**
     * Gets system load average
     *
     * @return array|false Returns an array with three samples (last 1, 5 and 15 minutes).
     */
    function sys_getloadavg(): array|false {}
    /**
     * Tells what the user's browser is capable of
     *
     * @param ?string $user_agent The User Agent to be analyzed. By default, the value of HTTP User-Agent header is used; however, you can alter this (i.e., look up another browser's info) by passing this parameter.
     * @param bool $return_array If set to true, this function will return an array instead of an object.
     * @return object|array|false The information is returned in an object or an array which will contain various data elements representing, for instance, the browser's major and minor version numbers and ID string; true/false values for features such as frames, JavaScript, and cookies; and so forth.
     */
    function get_browser(?string $user_agent = null, bool $return_array = false): object|array|false {}
    /**
     * Calculates the crc32 polynomial of a string
     *
     * @param string $string The data.
     * @return int Returns the crc32 checksum of $string as an integer.
     */
    function crc32(string $string): int {}
    /**
     * One-way string hashing
     *
     * @param string $string The string to be hashed.
     * @param string $salt A salt string to base the hashing on. If not provided, the behaviour is defined by the algorithm implementation and can lead to unexpected results.
     * @return string Returns the hashed string or a string that is shorter than 13 characters and is guaranteed to differ from the salt on failure.
     */
    function crypt(string $string, string $salt): string {}
    /**
     * Parse a time/date generated with strftime()
     *
     * @param string $timestamp The string to parse (e.g. returned from strftime()).
     * @param string $format The format used in $timestamp (e.g. the same as used in strftime()). Note that some of the format options available to strftime() may not have any effect within strptime(); the exact subset that are supported will vary based on the operating system and C library in use.
     * @return array|false Returns an array or false on failure.
     * @deprecated
     */
    function strptime(string $timestamp, string $format): array|false {}
    /**
     * Gets the host name
     *
     * @return string|false Returns a string with the hostname on success, otherwise false is returned.
     */
    function gethostname(): string|false {}
    /**
     * Get the Internet host name corresponding to a given IP address
     *
     * @param string $ip The host IP address.
     * @return string|false Returns the host name on success, the unmodified $ip on failure, or false on malformed input.
     */
    function gethostbyaddr(string $ip): string|false {}
    /**
     * Get the IPv4 address corresponding to a given Internet host name
     *
     * @param string $hostname The host name.
     * @return string Returns the IPv4 address or a string containing the unmodified $hostname on failure.
     */
    function gethostbyname(string $hostname): string {}
    /**
     * Get a list of IPv4 addresses corresponding to a given Internet host name
     *
     * @param string $hostname The host name.
     * @return array|false Returns an array of IPv4 addresses or false if $hostname could not be resolved.
     */
    function gethostbynamel(string $hostname): array|false {}
    /**
     * checkdnsrr()
     */
    function dns_check_record(string $hostname, string $type = 'MX'): bool {}
    /**
     * Check DNS records corresponding to a given Internet host name or IP address
     *
     * @param string $hostname $hostname may either be the IP address in dotted-quad notation or the host name.
     * @param string $type $type may be any one of: A, MX, NS, SOA, PTR, CNAME, AAAA, A6, SRV, NAPTR, TXT or ANY.
     * @return bool Returns true if any records are found; returns false if no records were found or if an error occurred.
     */
    function checkdnsrr(string $hostname, string $type = 'MX'): bool {}
    /**
     * Fetch DNS Resource Records associated with a hostname
     *
     * @param string $hostname $hostname should be a valid DNS hostname such as "www.example.com". Reverse lookups can be generated using in-addr.arpa notation, but gethostbyaddr() is more suitable for the majority of reverse lookups.
     * @param int $type By default, dns_get_record() will search for any resource records associated with $hostname. To limit the query, use one of the DNS_* constants.
     * @param mixed $authoritative_name_servers Passed by reference and, if given, will be populated with Resource Records for the Authoritative Name Servers.
     * @param mixed $additional_records Passed by reference and, if given, will be populated with any Additional Records.
     * @param bool $raw The $type will be interpreted as a raw DNS type ID (the DNS_* constants cannot be used). The return value will contain a data key, which needs to be manually parsed.
     * @return array|false This function returns an array of associative arrays, or false on failure. Each associative array contains at minimum the following keys:
     */
    function dns_get_record(string $hostname, int $type = DNS_ANY, &$authoritative_name_servers = null, &$additional_records = null, bool $raw = false): array|false {}
    /**
     * getmxrr()
     */
    function dns_get_mx(string $hostname, &$hosts, &$weights = null): bool {}
    /**
     * Get MX records corresponding to a given Internet host name
     *
     * @param string $hostname The Internet host name.
     * @param mixed $hosts A list of the MX records found is placed into the array $hosts.
     * @param mixed $weights If the $weights array is given, it will be filled with the weight information gathered.
     * @return bool Returns true if any records are found; returns false if no records were found or if an error occurred.
     */
    function getmxrr(string $hostname, &$hosts, &$weights = null): bool {}
    /**
     * Get network interfaces
     *
     * @return array|false Returns an associative array where the key is the name of the interface and the value an associative array of interface attributes, or false on failure.
     */
    function net_get_interfaces(): array|false {}
    /**
     * Convert a pathname and a project identifier to a System V IPC key
     *
     * @param string $filename Path to an accessible file.
     * @param string $project_id Project identifier. This must be a one character string.
     * @return int On success the return value will be the created key value, otherwise -1 is returned.
     */
    function ftok(string $filename, string $project_id): int {}
    /**
     * Get the system's high resolution time
     *
     * @param bool $as_number Whether the high resolution time should be returned as array or number.
     * @return array|int|float|false Returns an array of integers in the form [seconds, nanoseconds], if the parameter $as_number is false. Otherwise the nanoseconds are returned as int (64bit platforms) or float (32bit platforms). Returns false on failure.
     */
    function hrtime(bool $as_number = false): array|int|float|false {}
    /**
     * Calculate the md5 hash of a string
     *
     * @param string $string The string.
     * @param bool $binary If the optional $binary is set to true, then the md5 digest is instead returned in raw binary format with a length of 16.
     * @return string Returns the hash as a 32-character hexadecimal number.
     */
    function md5(string $string, bool $binary = false): string {}
    /**
     * Calculates the md5 hash of a given file
     *
     * @param string $filename The filename
     * @param bool $binary When true, returns the digest in raw binary format with a length of 16.
     * @return string|false Returns a string on success, false otherwise.
     */
    function md5_file(string $filename, bool $binary = false): string|false {}
    /**
     * Gets PHP script owner's UID
     *
     * @return int|false Returns the user ID of the current script, or false on error.
     */
    function getmyuid(): int|false {}
    /**
     * Get PHP script owner's GID
     *
     * @return int|false Returns the group ID of the current script, or false on error.
     */
    function getmygid(): int|false {}
    /**
     * Gets PHP's process ID
     *
     * @return int|false Returns the current PHP process ID, or false on error.
     */
    function getmypid(): int|false {}
    /**
     * Gets the inode of the current script
     *
     * @return int|false Returns the current script's inode as an integer, or false on error.
     */
    function getmyinode(): int|false {}
    /**
     * Gets time of last page modification
     *
     * @return int|false Returns the time of the last modification of the current page. The value returned is a Unix timestamp, suitable for feeding to date(). Returns false on error.
     */
    function getlastmod(): int|false {}
    /**
     * Calculate the sha1 hash of a string
     *
     * @param string $string The input string.
     * @param bool $binary If the optional $binary is set to true, then the sha1 digest is instead returned in raw binary format with a length of 20, otherwise the returned value is a 40-character hexadecimal number.
     * @return string Returns the sha1 hash as a string.
     */
    function sha1(string $string, bool $binary = false): string {}
    /**
     * Calculate the sha1 hash of a file
     *
     * @param string $filename The filename of the file to hash.
     * @param bool $binary When true, returns the digest in raw binary format with a length of 20.
     * @return string|false Returns a string on success, false otherwise.
     */
    function sha1_file(string $filename, bool $binary = false): string|false {}
    /**
     * Open connection to system logger
     *
     * @param string $prefix The string $prefix is added to each message.
     * @param int $flags Bitmask of the following constants:
     * @param int $facility The $facility argument is used to specify what type of program is logging the message. This lets the configuration file specify that messages from different facilities will be handled differently. Must be one of the following constants:
     * @return true Always returns true.
     */
    function openlog(string $prefix, int $flags, int $facility): true {}
    /**
     * Close connection to system logger
     *
     * @return true Always returns true.
     */
    function closelog(): true {}
    /**
     * Generate a system log message
     *
     * @param int $priority One of the
     * @param string $message The message to send.
     * @return true Always returns true.
     */
    function syslog(int $priority, string $message): true {}
    /**
     * Converts a packed internet address to a human readable representation
     *
     * @param string $ip A 32bit IPv4, or 128bit IPv6 address.
     * @return string|false Returns a string representation of the address or false on failure.
     */
    function inet_ntop(string $ip): string|false {}
    /**
     * Converts a human readable IP address to its packed in_addr representation
     *
     * @param string $ip A human readable IPv4 or IPv6 address.
     * @return string|false Returns the in_addr representation of the given $ip, or false if a syntactically invalid $ip is given (for example, an IPv4 address without dots or an IPv6 address without colons).
     */
    function inet_pton(string $ip): string|false {}
    /**
     * Calculate the metaphone key of a string
     *
     * @param string $string The input string.
     * @param int $max_phonemes This parameter restricts the returned metaphone key to $max_phonemes characters in length. However, the resulting phonemes are always transcribed completely, so the resulting string length may be slightly longer than $max_phonemes. The default value of 0 means no restriction.
     * @return string Returns the metaphone key as a string.
     */
    function metaphone(string $string, int $max_phonemes = 0): string {}
    /**
     * Send a raw HTTP header
     *
     * @param string $header The header string.
     * @param bool $replace The optional $replace parameter indicates whether the header should replace a previous similar header, or add a second header of the same type. By default it will replace, but if you pass in false as the second argument you can force multiple headers of the same type. For example:
     * @param int $response_code Forces the HTTP response code to the specified value. Note that this parameter only has an effect if the $header is not empty.
     */
    function header(string $header, bool $replace = true, int $response_code = 0): void {}
    /**
     * Remove previously set headers
     *
     * @param ?string $name The header name to be removed. When null, all previously set headers are removed.
     */
    function header_remove(?string $name = null): void {}
    /**
     * Send a cookie without urlencoding the cookie value
     *
     * @return bool Returns true on success or false on failure.
     */
    function setrawcookie(string $name, string $value = '', array|int $expires_or_options = 0, string $path = '', string $domain = '', bool $secure = false, bool $httponly = false): bool {}
    /**
     * Send a cookie
     *
     * @param string $name The name of the cookie.
     * @param string $value The value of the cookie. This value is stored on the clients computer; do not store sensitive information. Assuming the $name is 'cookiename', this value is retrieved through $_COOKIE['cookiename']
     * @param array|int $expires_or_options The time the cookie expires. This is a Unix timestamp so is in number of seconds since the epoch. One way to set this is by adding the number of seconds before the cookie should expire to the result of calling time(). For instance, time()+60*60*24*30 will set the cookie to expire in 30 days. Another option is to use the mktime() function. If set to 0, or omitted, the cookie will expire at the end of the session (when the browser closes).
     * @param string $path The path on the server in which the cookie will be available on. If set to '/', the cookie will be available within the entire $domain. If set to '/foo/', the cookie will only be available within the /foo/ directory and all sub-directories such as /foo/bar/ of $domain. The default value is the current directory that the cookie is being set in.
     * @param string $domain The (sub)domain that the cookie is available to. Setting this to a subdomain (such as 'www.example.com') will make the cookie available to that subdomain and all other sub-domains of it (i.e. w2.www.example.com). To make the cookie available to the whole domain (including all subdomains of it), simply set the value to the domain name ('example.com', in this case).
     * @param bool $secure Indicates that the cookie should only be transmitted over a secure HTTPS connection from the client. When set to true, the cookie will only be set if a secure connection exists. On the server-side, it's on the programmer to send this kind of cookie only on secure connection (e.g. with respect to $_SERVER["HTTPS"]).
     * @param bool $httponly When true the cookie will be made accessible only through the HTTP protocol. This means that the cookie won't be accessible by scripting languages, such as JavaScript. It has been suggested that this setting can effectively help to reduce identity theft through XSS attacks (although it is not supported by all browsers), but that claim is often disputed. true or false
     * @return bool If output exists prior to calling this function, setcookie() will fail and return false. If setcookie() successfully runs, it will return true. This does not indicate whether the user accepted the cookie.
     */
    function setcookie(string $name, string $value = '', array|int $expires_or_options = 0, string $path = '', string $domain = '', bool $secure = false, bool $httponly = false): bool {}
    /**
     * Get or Set the HTTP response code
     *
     * @param int $response_code The optional $response_code will set the response code.
     * @return int|bool If $response_code is provided, then the previous status code will be returned. If $response_code is not provided, then the current status code will be returned. Both of these values will default to a 200 status code if used in a web server environment.
     */
    function http_response_code(int $response_code = 0): int|bool {}
    /**
     * Checks if or where headers have been sent
     *
     * @param mixed $filename If the optional $filename and $line parameters are set, headers_sent() will put the PHP source file name and line number where output started in the $filename and $line variables.
     * @param mixed $line The line number where the output started.
     * @return bool headers_sent() will return false if no HTTP headers have already been sent or true otherwise.
     */
    function headers_sent(&$filename = null, &$line = null): bool {}
    /**
     * Returns a list of response headers sent (or ready to send)
     *
     * @return array Returns a numerically indexed array of headers.
     */
    function headers_list(): array {}
    /**
     * Convert special characters to HTML entities
     *
     * @param string $string The string being converted.
     * @param int $flags A bitmask of one or more of the following flags, which specify how to handle quotes, invalid code unit sequences and the used document type. The default is ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401.
     * @param ?string $encoding An optional argument defining the encoding used when converting characters.
     * @param bool $double_encode When $double_encode is turned off PHP will not encode existing html entities, the default is to convert everything.
     * @return string The converted string.
     */
    function htmlspecialchars(string $string, int $flags = 11, ?string $encoding = null, bool $double_encode = true): string {}
    /**
     * Convert special HTML entities back to characters
     *
     * @param string $string The string to decode.
     * @param int $flags A bitmask of one or more of the following flags, which specify how to handle quotes and which document type to use. The default is ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401.
     * @return string Returns the decoded string.
     */
    function htmlspecialchars_decode(string $string, int $flags = 11): string {}
    /**
     * Convert HTML entities to their corresponding characters
     *
     * @param string $string The input string.
     * @param int $flags A bitmask of one or more of the following flags, which specify how to handle quotes and which document type to use. The default is ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401.
     * @param ?string $encoding An optional argument defining the encoding used when converting characters.
     * @return string Returns the decoded string.
     */
    function html_entity_decode(string $string, int $flags = 11, ?string $encoding = null): string {}
    /**
     * Convert all applicable characters to HTML entities
     *
     * @param string $string The input string.
     * @param int $flags A bitmask of one or more of the following flags, which specify how to handle quotes, invalid code unit sequences and the used document type. The default is ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401.
     * @param ?string $encoding An optional argument defining the encoding used when converting characters.
     * @param bool $double_encode When $double_encode is turned off PHP will not encode existing html entities. The default is to convert everything.
     * @return string Returns the encoded string.
     */
    function htmlentities(string $string, int $flags = 11, ?string $encoding = null, bool $double_encode = true): string {}
    /**
     * Returns the translation table used by htmlspecialchars() and htmlentities()
     *
     * @param int $table Which table to return. Either HTML_ENTITIES or HTML_SPECIALCHARS.
     * @param int $flags A bitmask of one or more of the following flags, which specify which quotes the table will contain as well as which document type the table is for. The default is ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401.
     * @param string $encoding Encoding to use. If omitted, the default value for this argument is UTF-8.
     * @return array Returns the translation table as an array, with the original characters as keys and entities as values.
     */
    function get_html_translation_table(int $table = HTML_SPECIALCHARS, int $flags = 11, string $encoding = 'UTF-8'): array {}
    /**
     * Checks an assertion
     *
     * @param mixed $assertion This is any expression that returns a value, which will be executed and the result is used to indicate whether the assertion succeeded or failed.
     * @param \Throwable|string|null $description If $description is an instance of Throwable, it will be thrown only if the $assertion is executed and fails.
     * @return bool assert() will always return true if at least one of the following is true:
     */
    function assert(mixed $assertion, \Throwable|string|null $description = null): bool {}
    /**
     * Set/get the various assert flags
     *
     * @param mixed $value An optional new value for the option.
     * @return mixed Returns the original setting of any option.
     * @deprecated
     */
    function assert_options(int $option, mixed $value = null): mixed {}
    /**
     * Convert binary data into hexadecimal representation
     *
     * @param string $string A string.
     * @return string Returns the hexadecimal representation of the given string.
     */
    function bin2hex(string $string): string {}
    /**
     * Decodes a hexadecimally encoded binary string
     *
     * @param string $string Hexadecimal representation of data.
     * @return string|false Returns the binary representation of the given data or false on failure.
     */
    function hex2bin(string $string): string|false {}
    /**
     * Finds the length of the initial segment of a string consisting entirely of characters contained within a given mask
     *
     * @param string $string The string to examine.
     * @param string $characters The list of allowable characters.
     * @param int $offset The position in $string to start searching.
     * @param ?int $length The length of the segment from $string to examine.
     * @return int Returns the length of the initial segment of $string which consists entirely of characters in $characters.
     */
    function strspn(string $string, string $characters, int $offset = 0, ?int $length = null): int {}
    /**
     * Find length of initial segment not matching mask
     *
     * @param string $string The string to examine.
     * @param string $characters The string containing every disallowed character.
     * @param int $offset The position in $string to start searching.
     * @param ?int $length The length of the segment from $string to examine.
     * @return int Returns the length of the initial segment of $string which consists entirely of characters not in $characters.
     */
    function strcspn(string $string, string $characters, int $offset = 0, ?int $length = null): int {}
    /**
     * Query language and locale information
     *
     * @param int $item $item may be an integer value of the element or the constant name of the element. The following is a list of constant names for $item that may be used and their description. Some of these constants may not be defined or hold no value for certain locales.
     * @return string|false Returns the element as a string, or false if $item is not valid.
     */
    function nl_langinfo(int $item): string|false {}
    /**
     * Locale based string comparison
     *
     * @param string $string1 The first string.
     * @param string $string2 The second string.
     * @return int Returns < 0 if $string1 is less than $string2; > 0 if $string1 is greater than $string2, and 0 if they are equal.
     */
    function strcoll(string $string1, string $string2): int {}
    /**
     * Strip whitespace (or other characters) from the beginning and end of a string
     *
     * @param string $string The string that will be trimmed.
     * @param string $characters Optionally, the stripped characters can also be specified using the $characters parameter. Simply list all characters that need to be stripped. With .. it is possible to specify an incrementing range of characters.
     * @return string The trimmed string.
     */
    function trim(string $string, string $characters = " \x0a\x0d\x09\x0b\x00"): string {}
    /**
     * Strip whitespace (or other characters) from the end of a string
     *
     * @param string $string The input string.
     * @param string $characters Optionally, the stripped characters can also be specified using the $characters parameter. Simply list all characters that need to be stripped. With .. it is possible to specify an incrementing range of characters.
     * @return string Returns the modified string.
     */
    function rtrim(string $string, string $characters = " \x0a\x0d\x09\x0b\x00"): string {}
    /**
     * rtrim()
     */
    function chop(string $string, string $characters = " \x0a\x0d\x09\x0b\x00"): string {}
    /**
     * Strip whitespace (or other characters) from the beginning of a string
     *
     * @param string $string The input string.
     * @param string $characters Optionally, the stripped characters can also be specified using the $characters parameter. Simply list all characters that need to be stripped. With .. it is possible to specify an incrementing range of characters.
     * @return string This function returns a string with whitespace stripped from the beginning of $string.
     */
    function ltrim(string $string, string $characters = " \x0a\x0d\x09\x0b\x00"): string {}
    /**
     * Wraps a string to a given number of characters
     *
     * @param string $string The input string.
     * @param int $width The number of characters at which the string will be wrapped.
     * @param string $break The line is broken using the optional $break parameter. It must not be an empty string.
     * @param bool $cut_long_words If the $cut_long_words is set to true, the string is always wrapped at or before the specified $width. So if you have a word that is larger than the given width, it is broken apart. (See second example). When false the function does not split the word even if the $width is smaller than the word width.
     * @return string Returns the given string wrapped at the specified length.
     */
    function wordwrap(string $string, int $width = 75, string $break = "\x0a", bool $cut_long_words = false): string {}
    /**
     * Split a string by a string
     *
     * @param string $separator The boundary string.
     * @param string $string The input string.
     * @param int $limit If $limit is set and positive, the returned array will contain a maximum of $limit elements with the last element containing the rest of $string.
     * @return array Returns an array of strings created by splitting the $string parameter on boundaries formed by the $separator.
     */
    function explode(string $separator, string $string, int $limit = PHP_INT_MAX): array {}
    /**
     * Join array elements with a string
     *
     * @param array|string $separator Optional. Defaults to an empty string.
     * @param ?array $array The array of strings to implode.
     * @return string Returns a string containing a string representation of all the array elements in the same order, with the separator string between each element.
     */
    function implode(array|string $separator, ?array $array = null): string {}
    /**
     * implode()
     */
    function join(array|string $separator, ?array $array = null): string {}
    /**
     * Tokenize string
     *
     * @param string $string The string being split up into smaller strings (tokens).
     * @param ?string $token The delimiter used when splitting up $string.
     * @return string|false A string token, or false if no more tokens are available.
     */
    function strtok(string $string, ?string $token = null): string|false {}
    /**
     * Make a string uppercase
     *
     * @param string $string The input string.
     * @return string Returns the uppercased string.
     */
    function strtoupper(string $string): string {}
    /**
     * Make a string lowercase
     *
     * @param string $string The input string.
     * @return string Returns the lowercased string.
     */
    function strtolower(string $string): string {}
    /**
     * Increment an alphanumeric string
     *
     * @param string $string The input string.
     * @return string Returns the incremented alphanumeric ASCII string.
     */
    function str_increment(string $string): string {}
    /**
     * Decrement an alphanumeric string
     *
     * @param string $string The input string.
     * @return string Returns the decremented alphanumeric ASCII string.
     */
    function str_decrement(string $string): string {}
    /**
     * Returns trailing name component of path
     *
     * @param string $path A path.
     * @param string $suffix If the name component ends in $suffix this will also be cut off.
     * @return string Returns the base name of the given $path.
     */
    function basename(string $path, string $suffix = ''): string {}
    /**
     * Returns a parent directory's path
     *
     * @param string $path A path.
     * @param int $levels The number of parent directories to go up.
     * @return string Returns the path of a parent directory. If there are no slashes in $path, a dot ('.') is returned, indicating the current directory. Otherwise, the returned string is $path with any trailing /component removed.
     */
    function dirname(string $path, int $levels = 1): string {}
    /**
     * Returns information about a file path
     *
     * @param string $path The path to be parsed.
     * @param int $flags If present, specifies a specific element to be returned; one of PATHINFO_DIRNAME, PATHINFO_BASENAME, PATHINFO_EXTENSION or PATHINFO_FILENAME.
     * @return array|string If the $flags parameter is not passed, an associative array containing the following elements is returned: dirname, basename, extension (if any), and filename.
     */
    function pathinfo(string $path, int $flags = PATHINFO_ALL): array|string {}
    /**
     * Case-insensitive strstr()
     *
     * @param string $haystack The string to search in
     * @param string $needle The string to search for.
     * @param bool $before_needle If true, stristr() returns the part of the $haystack before the first occurrence of the $needle (excluding needle).
     * @return string|false Returns the matched substring. If $needle is not found, returns false.
     */
    function stristr(string $haystack, string $needle, bool $before_needle = false): string|false {}
    /**
     * Find the first occurrence of a string
     *
     * @param string $haystack The input string.
     * @param string $needle The string to search for.
     * @param bool $before_needle If true, strstr() returns the part of the $haystack before the first occurrence of the $needle (excluding the needle).
     * @return string|false Returns the portion of string, or false if $needle is not found.
     */
    function strstr(string $haystack, string $needle, bool $before_needle = false): string|false {}
    /**
     * strstr()
     */
    function strchr(string $haystack, string $needle, bool $before_needle = false): string|false {}
    /**
     * Find the position of the first occurrence of a substring in a string
     *
     * @param string $haystack The string to search in.
     * @param string $needle The string to search for.
     * @param int $offset If specified, search will start this number of characters counted from the beginning of the string. If the offset is negative, the search will start this number of characters counted from the end of the string.
     * @return int|false Returns the position of where the needle exists relative to the beginning of the $haystack string (independent of $offset). Also note that string positions start at 0, and not 1.
     */
    function strpos(string $haystack, string $needle, int $offset = 0): int|false {}
    /**
     * Find the position of the first occurrence of a case-insensitive substring in a string
     *
     * @param string $haystack The string to search in.
     * @param string $needle The string to search for.
     * @param int $offset If specified, search will start this number of characters counted from the beginning of the string. If the offset is negative, the search will start this number of characters counted from the end of the string.
     * @return int|false Returns the position of where the needle exists relative to the beginning of the $haystack string (independent of offset). Also note that string positions start at 0, and not 1.
     */
    function stripos(string $haystack, string $needle, int $offset = 0): int|false {}
    /**
     * Find the position of the last occurrence of a substring in a string
     *
     * @param string $haystack The string to search in.
     * @param string $needle The string to search for.
     * @param int $offset If zero or positive, the search is performed left to right skipping the first $offset bytes of the $haystack.
     * @return int|false Returns the position where the needle exists relative to the beginning of the $haystack string (independent of search direction or offset).
     */
    function strrpos(string $haystack, string $needle, int $offset = 0): int|false {}
    /**
     * Find the position of the last occurrence of a case-insensitive substring in a string
     *
     * @param string $haystack The string to search in.
     * @param string $needle The string to search for.
     * @param int $offset If zero or positive, the search is performed left to right skipping the first $offset bytes of the $haystack.
     * @return int|false Returns the position where the $needle exists relative to the beginning of the $haystack string (independent of search direction or $offset).
     */
    function strripos(string $haystack, string $needle, int $offset = 0): int|false {}
    /**
     * Find the last occurrence of a character in a string
     *
     * @param string $haystack The string to search in
     * @param string $needle If $needle contains more than one character, only the first is used. This behavior is different from that of strstr().
     * @param bool $before_needle If true, strrchr() returns the part of the $haystack before the last occurrence of the $needle (excluding the needle).
     * @return string|false This function returns the portion of string, or false if $needle is not found.
     */
    function strrchr(string $haystack, string $needle, bool $before_needle = false): string|false {}
    /**
     * Determine if a string contains a given substring
     *
     * @param string $haystack The string to search in.
     * @param string $needle The substring to search for in the $haystack.
     * @return bool Returns true if $needle is in $haystack, false otherwise.
     */
    function str_contains(string $haystack, string $needle): bool {}
    /**
     * Checks if a string starts with a given substring
     *
     * @param string $haystack The string to search in.
     * @param string $needle The substring to search for in the $haystack.
     * @return bool Returns true if $haystack begins with $needle, false otherwise.
     */
    function str_starts_with(string $haystack, string $needle): bool {}
    /**
     * Checks if a string ends with a given substring
     *
     * @param string $haystack The string to search in.
     * @param string $needle The substring to search for in the $haystack.
     * @return bool Returns true if $haystack ends with $needle, false otherwise.
     */
    function str_ends_with(string $haystack, string $needle): bool {}
    /**
     * Split a string into smaller chunks
     *
     * @param string $string The string to be chunked.
     * @param int $length The chunk length.
     * @param string $separator The line ending sequence.
     * @return string Returns the chunked string.
     */
    function chunk_split(string $string, int $length = 76, string $separator = "\x0d\x0a"): string {}
    /**
     * Return part of a string
     *
     * @param string $string The input string.
     * @param int $offset If $offset is non-negative, the returned string will start at the $offset'th position in $string, counting from zero. For instance, in the string 'abcdef', the character at position 0 is 'a', the character at position 2 is 'c', and so forth.
     * @param ?int $length If $length is given and is positive, the string returned will contain at most $length characters beginning from $offset (depending on the length of $string).
     * @return string Returns the extracted part of $string, or an empty string.
     */
    function substr(string $string, int $offset, ?int $length = null): string {}
    /**
     * Replace text within a portion of a string
     *
     * @param array|string $string The input string.
     * @param array|string $replace The replacement string.
     * @param array|int $offset If $offset is non-negative, the replacing will begin at the $offset'th offset into $string.
     * @param array|int|null $length If given and is positive, it represents the length of the portion of $string which is to be replaced. If it is negative, it represents the number of characters from the end of $string at which to stop replacing. If it is not given, then it will default to strlen( $string ); i.e. end the replacing at the end of $string. Of course, if $length is zero then this function will have the effect of inserting $replace into $string at the given $offset offset.
     * @return array|string The result string is returned. If $string is an array then array is returned.
     */
    function substr_replace(array|string $string, array|string $replace, array|int $offset, array|int|null $length = null): array|string {}
    /**
     * Quote meta characters
     *
     * @param string $string The input string.
     * @return string Returns the string with meta characters quoted. If an empty string is given as $string, an empty string is returned.
     */
    function quotemeta(string $string): string {}
    /**
     * Convert the first byte of a string to a value between 0 and 255
     *
     * @param string $character A character.
     * @return int An integer between 0 and 255.
     */
    function ord(string $character): int {}
    /**
     * Generate a single-byte string from a number
     *
     * @param int $codepoint An integer between 0 and 255.
     * @return string A single-character string containing the specified byte.
     */
    function chr(int $codepoint): string {}
    /**
     * Make a string's first character uppercase
     *
     * @param string $string The input string.
     * @return string Returns the resulting string.
     */
    function ucfirst(string $string): string {}
    /**
     * Make a string's first character lowercase
     *
     * @param string $string The input string.
     * @return string Returns the resulting string.
     */
    function lcfirst(string $string): string {}
    /**
     * Uppercase the first character of each word in a string
     *
     * @param string $string The input string.
     * @param string $separators The optional $separators contains the word separator characters.
     * @return string Returns the modified string.
     */
    function ucwords(string $string, string $separators = " \x09\x0d\x0a\x0c\x0b"): string {}
    /**
     * Translate characters or replace substrings
     *
     * @param string $string The string being translated.
     * @param array|string $from The string being translated to $to.
     * @param ?string $to The string replacing $from.
     * @return string Returns the translated string.
     */
    function strtr(string $string, array|string $from, ?string $to = null): string {}
    /**
     * Reverse a string
     *
     * @param string $string The string to be reversed.
     * @return string Returns the reversed string.
     */
    function strrev(string $string): string {}
    /**
     * Calculate the similarity between two strings
     *
     * @param string $string1 The first string.
     * @param string $string2 The second string.
     * @param mixed $percent By passing a reference as third argument, similar_text() will calculate the similarity in percent, by dividing the result of similar_text() by the average of the lengths of the given strings times 100.
     * @return int Returns the number of matching chars in both strings.
     */
    function similar_text(string $string1, string $string2, &$percent = null): int {}
    /**
     * Quote string with slashes in a C style
     *
     * @param string $string The string to be escaped.
     * @param string $characters A list of characters to be escaped. If $characters contains characters \n, \r etc., they are converted in C-like style, while other non-alphanumeric characters with ASCII codes lower than 32 and higher than 126 converted to octal representation.
     * @return string Returns the escaped string.
     */
    function addcslashes(string $string, string $characters): string {}
    /**
     * Quote string with slashes
     *
     * @param string $string The string to be escaped.
     * @return string Returns the escaped string.
     */
    function addslashes(string $string): string {}
    /**
     * Un-quote string quoted with addcslashes()
     *
     * @param string $string The string to be unescaped.
     * @return string Returns the unescaped string.
     */
    function stripcslashes(string $string): string {}
    /**
     * Un-quotes a quoted string
     *
     * @param string $string The input string.
     * @return string Returns a string with backslashes stripped off. (\' becomes ' and so on.) Double backslashes (\\) are made into a single backslash (\).
     */
    function stripslashes(string $string): string {}
    /**
     * Replace all occurrences of the search string with the replacement string
     *
     * @param array|string $search The value being searched for, otherwise known as the needle. An array may be used to designate multiple needles.
     * @param array|string $replace The replacement value that replaces found $search values. An array may be used to designate multiple replacements.
     * @param array|string $subject The string or array being searched and replaced on, otherwise known as the haystack.
     * @param mixed $count If passed, this will be set to the number of replacements performed.
     * @return array|string This function returns a string or an array with the replaced values.
     */
    function str_replace(array|string $search, array|string $replace, array|string $subject, &$count = null): array|string {}
    /**
     * Case-insensitive version of str_replace()
     *
     * @param array|string $search The value being searched for, otherwise known as the needle. An array may be used to designate multiple needles.
     * @param array|string $replace The replacement value that replaces found $search values. An array may be used to designate multiple replacements.
     * @param array|string $subject The string or array being searched and replaced on, otherwise known as the haystack.
     * @param mixed $count If passed, this will be set to the number of replacements performed.
     * @return array|string Returns a string or an array of replacements.
     */
    function str_ireplace(array|string $search, array|string $replace, array|string $subject, &$count = null): array|string {}
    /**
     * Convert logical Hebrew text to visual text
     *
     * @param string $string A Hebrew input string.
     * @param int $max_chars_per_line This optional parameter indicates maximum number of characters per line that will be returned.
     * @return string Returns the visual string.
     */
    function hebrev(string $string, int $max_chars_per_line = 0): string {}
    /**
     * Inserts HTML line breaks before all newlines in a string
     *
     * @param string $string The input string.
     * @param bool $use_xhtml Whether to use XHTML compatible line breaks or not.
     * @return string Returns the altered string.
     */
    function nl2br(string $string, bool $use_xhtml = true): string {}
    /**
     * Strip HTML and PHP tags from a string
     *
     * @param string $string The input string.
     * @param array|string|null $allowed_tags You can use the optional second parameter to specify tags which should not be stripped. These are either given as string, or as of PHP 7.4.0, as array. Refer to the example below regarding the format of this parameter.
     * @return string Returns the stripped string.
     */
    function strip_tags(string $string, array|string|null $allowed_tags = null): string {}
    /**
     * Set locale information
     *
     * @param int $category $category is a named constant specifying the category of the functions affected by the locale setting:
     * @param mixed $locales If $locales is the empty string "" or is null, the locale names will be set from the values of environment variables with the same names as the above categories, or from "LANG".
     * @param mixed ...$rest Optional string parameters to try as locale settings until success.
     * @return string|false Returns the new current locale, or false if the locale functionality is not implemented on your platform, the specified locale does not exist or the category name is invalid.
     */
    function setlocale(int $category, $locales, ...$rest): string|false {}
    /**
     * Parse a string as a URL query string
     *
     * @param string $string The input string.
     * @param mixed $result A variable passed by reference, which will be set to an array containing the key-value pairs extracted from $string. If the $result parameter is not passed, a separate variable is set in the local scope for each key.
     */
    function parse_str(string $string, &$result): void {}
    /**
     * Parse a CSV string into an array
     *
     * @param string $string The string to parse.
     * @return array Returns an indexed array containing the fields read.
     */
    function str_getcsv(string $string, string $separator = ',', string $enclosure = '"', string $escape = '\\'): array {}
    /**
     * Repeat a string
     *
     * @param string $string The string to be repeated.
     * @param int $times Number of times the $string string should be repeated.
     * @return string Returns the repeated string.
     */
    function str_repeat(string $string, int $times): string {}
    /**
     * Return information about characters used in a string
     *
     * @param string $string The examined string.
     * @param int $mode See return values.
     * @return array|string Depending on $mode count_chars() returns one of the following:
     */
    function count_chars(string $string, int $mode = 0): array|string {}
    /**
     * String comparisons using a "natural order" algorithm
     *
     * @param string $string1 The first string.
     * @param string $string2 The second string.
     * @return int Returns a value less than 0 if $string1 is less than $string2; a value greater than 0 if $string1 is greater than $string2, and 0 if they are equal. No particular meaning can be reliably inferred from the value aside from its sign.
     */
    function strnatcmp(string $string1, string $string2): int {}
    /**
     * Get numeric formatting information
     *
     * @return array localeconv() returns data based upon the current locale as set by setlocale(). The associative array that is returned contains the following fields:
     */
    function localeconv(): array {}
    /**
     * Case insensitive string comparisons using a "natural order" algorithm
     *
     * @param string $string1 The first string.
     * @param string $string2 The second string.
     * @return int Returns a value less than 0 if $string1 is less than $string2; a value greater than 0 if $string1 is greater than $string2, and 0 if they are equal. No particular meaning can be reliably inferred from the value aside from its sign.
     */
    function strnatcasecmp(string $string1, string $string2): int {}
    /**
     * Count the number of substring occurrences
     *
     * @param string $haystack The string to search in
     * @param string $needle The substring to search for
     * @param int $offset The offset where to start counting. If the offset is negative, counting starts from the end of the string.
     * @param ?int $length The maximum length after the specified offset to search for the substring. A ValueError is thrown if the offset plus the length is greater than the $haystack length. A negative length counts from the end of $haystack.
     * @return int This function returns an int.
     */
    function substr_count(string $haystack, string $needle, int $offset = 0, ?int $length = null): int {}
    /**
     * Pad a string to a certain length with another string
     *
     * @param string $string The input string.
     * @param int $length The desired length of the final padded string. If the value of $length is negative, less than, or equal to the length of the input string, no padding takes place, and $string will be returned.
     * @param string $pad_string The $pad_string may be truncated if the required number of padding characters can't be evenly divided by the $pad_string's length.
     * @param int $pad_type Optional argument $pad_type can be STR_PAD_RIGHT, STR_PAD_LEFT, or STR_PAD_BOTH. If $pad_type is not specified it is assumed to be STR_PAD_RIGHT.
     * @return string Returns the padded string.
     */
    function str_pad(string $string, int $length, string $pad_string = ' ', int $pad_type = STR_PAD_RIGHT): string {}
    /**
     * Parses input from a string according to a format
     *
     * @param string $string The input string being parsed.
     * @param string $format The interpreted format for $string, which is described in the documentation for sprintf() with following differences:
     * @param mixed ...$vars Optionally pass in variables by reference that will contain the parsed values.
     * @return array|int|null If only two parameters were passed to this function, the values parsed will be returned as an array. Otherwise, if optional parameters are passed, the function will return the number of assigned values. The optional parameters must be passed by reference.
     */
    function sscanf(string $string, string $format, mixed &...$vars): array|int|null {}
    /**
     * Perform the rot13 transform on a string
     *
     * @param string $string The input string.
     * @return string Returns the ROT13 version of the given string.
     */
    function str_rot13(string $string): string {}
    /**
     * Randomly shuffles a string
     *
     * @param string $string The input string.
     * @return string Returns the shuffled string.
     */
    function str_shuffle(string $string): string {}
    /**
     * Return information about words used in a string
     *
     * @param string $string The string
     * @param int $format Specify the return value of this function. The current supported values are:
     * @param ?string $characters A list of additional characters which will be considered as 'word'
     * @return array|int Returns an array or an integer, depending on the $format chosen.
     */
    function str_word_count(string $string, int $format = 0, ?string $characters = null): array|int {}
    /**
     * Convert a string to an array
     *
     * @param string $string The input string.
     * @param int $length Maximum length of the chunk.
     * @return array If the optional $length parameter is specified, the returned array will be broken down into chunks with each being $length in length, except the final chunk which may be shorter if the string does not divide evenly. The default $length is 1, meaning every chunk will be one byte in size.
     */
    function str_split(string $string, int $length = 1): array {}
    /**
     * Search a string for any of a set of characters
     *
     * @param string $string The string where $characters is looked for.
     * @param string $characters This parameter is case sensitive.
     * @return string|false Returns a string starting from the character found, or false if it is not found.
     */
    function strpbrk(string $string, string $characters): string|false {}
    /**
     * Binary safe comparison of two strings from an offset, up to length characters
     *
     * @param string $haystack The main string being compared.
     * @param string $needle The secondary string being compared.
     * @param int $offset The start position for the comparison. If negative, it starts counting from the end of the string.
     * @param ?int $length The length of the comparison. The default value is the largest of the length of the $needle compared to the length of $haystack minus the $offset.
     * @param bool $case_insensitive If $case_insensitive is true, comparison is case insensitive.
     * @return int Returns a value less than 0 if $string1 is less than $string2; a value greater than 0 if $string1 is greater than $string2, and 0 if they are equal. No particular meaning can be reliably inferred from the value aside from its sign.
     */
    function substr_compare(string $haystack, string $needle, int $offset, ?int $length = null, bool $case_insensitive = false): int {}
    /**
     * Converts a string from ISO-8859-1 to UTF-8
     *
     * @param string $string An ISO-8859-1 string.
     * @return string Returns the UTF-8 translation of $string.
     * @deprecated
     */
    function utf8_encode(string $string): string {}
    /**
     * Converts a string from UTF-8 to ISO-8859-1, replacing invalid or unrepresentable characters
     *
     * @param string $string A UTF-8 encoded string.
     * @return string Returns the ISO-8859-1 translation of $string.
     * @deprecated
     */
    function utf8_decode(string $string): string {}
    /**
     * Open directory handle
     *
     * @param string $directory The directory path to open.
     * @param mixed $context For a description of the $context parameter, refer to the streams section of the manual.
     */
    function opendir(string $directory, $context = null) {}
    /**
     * Return an instance of the Directory class
     *
     * @param string $directory Directory to open
     * @param mixed $context A context stream resource.
     * @return \Directory|false Returns an instance of Directory, or false in case of error.
     */
    function dir(string $directory, $context = null): \Directory|false {}
    /**
     * Close directory handle
     *
     * @param mixed $dir_handle A directory handle resource previously opened with opendir(). If $dir_handle is null the last handle opened using opendir() will be used.
     */
    function closedir($dir_handle = null): void {}
    /**
     * Change directory
     *
     * @param string $directory The new current directory
     * @return bool Returns true on success or false on failure.
     */
    function chdir(string $directory): bool {}
    /**
     * Change the root directory
     *
     * @param string $directory The path to change the root directory to.
     * @return bool Returns true on success or false on failure.
     */
    function chroot(string $directory): bool {}
    /**
     * Gets the current working directory
     *
     * @return string|false Returns the current working directory on success, or false on failure.
     */
    function getcwd(): string|false {}
    /**
     * Rewind directory handle
     *
     * @param mixed $dir_handle A directory handle resource previously opened with opendir(). If $dir_handle is null the last handle opened using opendir() will be used.
     */
    function rewinddir($dir_handle = null): void {}
    /**
     * Read entry from directory handle
     *
     * @param mixed $dir_handle A directory handle resource previously opened with opendir(). If $dir_handle is null the last handle opened using opendir() will be used.
     * @return string|false Returns the entry name on success, or false on failure.
     */
    function readdir($dir_handle = null): string|false {}
    /**
     * List files and directories inside the specified path
     *
     * @param string $directory The directory that will be scanned.
     * @param int $sorting_order By default, the sorted order is alphabetical in ascending order. If the optional $sorting_order is set to SCANDIR_SORT_DESCENDING, then the sort order is alphabetical in descending order. If it is set to SCANDIR_SORT_NONE then the result is unsorted.
     * @param mixed $context For a description of the $context parameter, refer to the streams section of the manual.
     * @return array|false Returns an array of filenames on success, or false on failure. If $directory is not a directory, then boolean false is returned, and an error of level E_WARNING is generated.
     */
    function scandir(string $directory, int $sorting_order = SCANDIR_SORT_ASCENDING, $context = null): array|false {}
    /**
     * Find pathnames matching a pattern
     *
     * @param string $pattern The pattern. No tilde expansion or parameter substitution is done.
     * @param int $flags Any of the GLOB_* constants.
     * @return array|false Returns an array containing the matched files/directories, an empty array if no file matched or false on error. Unless GLOB_NOSORT was used, the names will be sorted alphanumerically.
     */
    function glob(string $pattern, int $flags = 0): array|false {}
    /**
     * Execute an external program
     *
     * @param string $command The command that will be executed.
     * @param mixed $output If the $output argument is present, then the specified array will be filled with every line of output from the command. Trailing whitespace, such as \n, is not included in this array. Note that if the array already contains some elements, exec() will append to the end of the array. If you do not want the function to append elements, call unset() on the array before passing it to exec().
     * @param mixed $result_code If the $result_code argument is present along with the $output argument, then the return status of the executed command will be written to this variable.
     * @return string|false The last line from the result of the command. If you need to execute a command and have all the data from the command passed directly back without any interference, use the passthru() function.
     */
    function exec(string $command, &$output = null, &$result_code = null): string|false {}
    /**
     * Execute an external program and display the output
     *
     * @param string $command The command that will be executed.
     * @param mixed $result_code If the $result_code argument is present, then the return status of the executed command will be written to this variable.
     * @return string|false Returns the last line of the command output on success, and false on failure.
     */
    function system(string $command, &$result_code = null): string|false {}
    /**
     * Execute an external program and display raw output
     *
     * @param string $command The command that will be executed.
     * @param mixed $result_code If the $result_code argument is present, the return status of the Unix command will be placed here.
     * @return ?false Returns null on success or false on failure.
     */
    function passthru(string $command, &$result_code = null): ?false {}
    /**
     * Escape shell metacharacters
     *
     * @param string $command The command that will be escaped.
     * @return string The escaped string.
     */
    function escapeshellcmd(string $command): string {}
    /**
     * Escape a string to be used as a shell argument
     *
     * @param string $arg The argument that will be escaped.
     * @return string The escaped string.
     */
    function escapeshellarg(string $arg): string {}
    /**
     * Execute command via shell and return the complete output as a string
     *
     * @param string $command The command that will be executed.
     * @return string|false|null A string containing the output from the executed command, false if the pipe cannot be established or null if an error occurs or the command produces no output.
     */
    function shell_exec(string $command): string|false|null {}
    /**
     * Change the priority of the current process
     *
     * @param int $priority The new priority value, the value of this may differ on platforms.
     * @return bool Returns true on success or false on failure. If an error occurs, like the user lacks permission to change the priority, an error of level E_WARNING is also generated.
     */
    function proc_nice(int $priority): bool {}
    /**
     * Portable advisory file locking
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @param int $operation $operation is one of the following:
     * @param mixed $would_block The optional third argument is set to 1 if the lock would block (EWOULDBLOCK errno condition).
     * @return bool Returns true on success or false on failure.
     */
    function flock($stream, int $operation, &$would_block = null): bool {}
    /**
     * Extracts all meta tag content attributes from a file and returns an array
     *
     * @param string $filename The path to the HTML file, as a string. This can be a local file or an URL.
     * @param bool $use_include_path Setting $use_include_path to true will result in PHP trying to open the file along the standard include path as per the include_path directive. This is used for local files, not URLs.
     * @return array|false Returns an array with all the parsed meta tags.
     */
    function get_meta_tags(string $filename, bool $use_include_path = false): array|false {}
    /**
     * Closes process file pointer
     *
     * @param mixed $handle The file pointer must be valid, and must have been returned by a successful call to popen().
     * @return int Returns the termination status of the process that was run. In case of an error then -1 is returned.
     */
    function pclose($handle): int {}
    /**
     * Opens process file pointer
     *
     * @param string $command The command
     * @param string $mode The mode. Either 'r' for reading, or 'w' for writing.
     */
    function popen(string $command, string $mode) {}
    /**
     * Outputs a file
     *
     * @param string $filename The filename being read.
     * @param bool $use_include_path You can use the optional second parameter and set it to true, if you want to search for the file in the include_path, too.
     * @param mixed $context A context stream resource.
     * @return int|false Returns the number of bytes read from the file on success, or false on failure
     */
    function readfile(string $filename, bool $use_include_path = false, $context = null): int|false {}
    /**
     * Rewind the position of a file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen().
     * @return bool Returns true on success or false on failure.
     */
    function rewind($stream): bool {}
    /**
     * Removes directory
     *
     * @param string $directory Path to the directory.
     * @param mixed $context A context stream resource.
     * @return bool Returns true on success or false on failure.
     */
    function rmdir(string $directory, $context = null): bool {}
    /**
     * Changes the current umask
     *
     * @param ?int $mask The new umask.
     * @return int If $mask is null, umask() simply returns the current umask otherwise the old umask is returned.
     */
    function umask(?int $mask = null): int {}
    /**
     * Closes an open file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen().
     * @return bool Returns true on success or false on failure.
     */
    function fclose($stream): bool {}
    /**
     * Tests for end-of-file on a file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @return bool Returns true if the file pointer is at EOF or an error occurs (including socket timeout); otherwise returns false.
     */
    function feof($stream): bool {}
    /**
     * Gets character from file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @return string|false Returns a string containing a single character read from the file pointed to by $stream. Returns false on EOF.
     */
    function fgetc($stream): string|false {}
    /**
     * Gets line from file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @param ?int $length Reading ends when $length - 1 bytes have been read, or a newline (which is included in the return value), or an EOF (whichever comes first). If no length is specified, it will keep reading from the stream until it reaches the end of the line.
     * @return string|false Returns a string of up to $length - 1 bytes read from the file pointed to by $stream. If there is no more data to read in the file pointer, then false is returned.
     */
    function fgets($stream, ?int $length = null): string|false {}
    /**
     * Binary-safe file read
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @param int $length Up to $length number of bytes read.
     * @return string|false Returns the read string or false on failure.
     */
    function fread($stream, int $length): string|false {}
    /**
     * Opens file or URL
     *
     * @param string $filename If $filename is of the form "scheme://...", it is assumed to be a URL and PHP will search for a protocol handler (also known as a wrapper) for that scheme. If no wrappers for that protocol are registered, PHP will emit a notice to help you track potential problems in your script and then continue as though $filename specifies a regular file.
     * @param string $mode The $mode parameter specifies the type of access you require to the stream. It may be any of the following:
     * @param bool $use_include_path The optional third $use_include_path parameter can be set to true if you want to search for the file in the include_path, too.
     * @param mixed $context A context stream resource.
     */
    function fopen(string $filename, string $mode, bool $use_include_path = false, $context = null) {}
    /**
     * Parses input from a file according to a format
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @param string $format The interpreted format for $string, which is described in the documentation for sprintf() with following differences:
     * @param mixed ...$vars The optional assigned values.
     * @return array|int|false|null If only two parameters were passed to this function, the values parsed will be returned as an array. Otherwise, if optional parameters are passed, the function will return the number of assigned values. The optional parameters must be passed by reference.
     */
    function fscanf($stream, string $format, mixed &...$vars): array|int|false|null {}
    /**
     * Output all remaining data on a file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @return int Returns the number of characters read from $stream and passed through to the output.
     */
    function fpassthru($stream): int {}
    /**
     * Truncates a file to a given length
     *
     * @param mixed $stream The file pointer.
     * @param int $size The size to truncate to.
     * @return bool Returns true on success or false on failure.
     */
    function ftruncate($stream, int $size): bool {}
    /**
     * Gets information about a file using an open file pointer
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @return array|false Returns an array with the statistics of the file; the format of the array is described in detail on the stat() manual page. Returns false on failure.
     */
    function fstat($stream): array|false {}
    /**
     * Seeks on a file pointer
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @param int $offset The offset.
     * @param int $whence $whence values are:
     * @return int Upon success, returns 0; otherwise, returns -1.
     */
    function fseek($stream, int $offset, int $whence = SEEK_SET): int {}
    /**
     * Returns the current position of the file read/write pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or popen(). ftell() gives undefined results for append-only streams (opened with "a" flag).
     * @return int|false Returns the position of the file pointer referenced by $stream as an integer; i.e., its offset into the file stream.
     */
    function ftell($stream): int|false {}
    /**
     * Flushes the output to a file
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @return bool Returns true on success or false on failure.
     */
    function fflush($stream): bool {}
    /**
     * Synchronizes changes to the file (including meta-data)
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @return bool Returns true on success or false on failure.
     */
    function fsync($stream): bool {}
    /**
     * Synchronizes data (but not meta-data) to the file
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @return bool Returns true on success or false on failure.
     */
    function fdatasync($stream): bool {}
    /**
     * Binary-safe file write
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @param string $data The string that is to be written.
     * @param ?int $length If $length is an int, writing will stop after $length bytes have been written or the end of $data is reached, whichever comes first.
     * @return int|false fwrite() returns the number of bytes written, or false on failure.
     */
    function fwrite($stream, string $data, ?int $length = null): int|false {}
    /**
     * fwrite()
     */
    function fputs($stream, string $data, ?int $length = null): int|false {}
    /**
     * Makes directory
     *
     * @param string $directory The directory path.
     * @param int $permissions The permissions are 0777 by default, which means the widest possible access. For more information on permissions, read the details on the chmod() page.
     * @param bool $recursive If true, then any parent directories to the $directory specified will also be created, with the same permissions.
     * @param mixed $context A context stream resource.
     * @return bool Returns true on success or false on failure.
     */
    function mkdir(string $directory, int $permissions = 511, bool $recursive = false, $context = null): bool {}
    /**
     * Renames a file or directory
     *
     * @param string $from The old name.
     * @param string $to The new name.
     * @param mixed $context A context stream resource.
     * @return bool Returns true on success or false on failure.
     */
    function rename(string $from, string $to, $context = null): bool {}
    /**
     * Copies file
     *
     * @param string $from Path to the source file.
     * @param string $to The destination path. If $to is a URL, the copy operation may fail if the wrapper does not support overwriting of existing files.
     * @param mixed $context A valid context resource created with stream_context_create().
     * @return bool Returns true on success or false on failure.
     */
    function copy(string $from, string $to, $context = null): bool {}
    /**
     * Create file with unique file name
     *
     * @param string $directory The directory where the temporary filename will be created.
     * @param string $prefix The prefix of the generated temporary filename.
     * @return string|false Returns the new temporary filename (with path), or false on failure.
     */
    function tempnam(string $directory, string $prefix): string|false {}
    /**
     * Creates a temporary file
     */
    function tmpfile() {}
    /**
     * Reads entire file into an array
     *
     * @param string $filename Path to the file.
     * @param int $flags The optional parameter $flags can be one, or more, of the following constants:
     * @param mixed $context A context stream resource.
     * @return array|false Returns the file in an array. Each element of the array corresponds to a line in the file, with the newline still attached. Upon failure, file() returns false.
     */
    function file(string $filename, int $flags = 0, $context = null): array|false {}
    /**
     * Reads entire file into a string
     *
     * @param string $filename Name of the file to read.
     * @param bool $use_include_path The FILE_USE_INCLUDE_PATH constant can be used to trigger include path search. This is not possible if strict typing is enabled, since FILE_USE_INCLUDE_PATH is an int. Use true instead.
     * @param mixed $context A valid context resource created with stream_context_create(). If you don't need to use a custom context, you can skip this parameter by null.
     * @param int $offset The offset where the reading starts on the original stream. Negative offsets count from the end of the stream.
     * @param ?int $length Maximum length of data read. The default is to read until end of file is reached. Note that this parameter is applied to the stream processed by the filters.
     * @return string|false The function returns the read data or false on failure.
     */
    function file_get_contents(string $filename, bool $use_include_path = false, $context = null, int $offset = 0, ?int $length = null): string|false {}
    /**
     * Deletes a file
     *
     * @param string $filename Path to the file.
     * @param mixed $context A context stream resource.
     * @return bool Returns true on success or false on failure.
     */
    function unlink(string $filename, $context = null): bool {}
    /**
     * Write data to a file
     *
     * @param string $filename Path to the file where to write the data.
     * @param mixed $data The data to write. Can be either a string, an array or a stream resource.
     * @param int $flags The value of $flags can be any combination of the following flags, joined with the binary OR (|) operator.
     * @param mixed $context A valid context resource created with stream_context_create().
     * @return int|false This function returns the number of bytes that were written to the file, or false on failure.
     */
    function file_put_contents(string $filename, mixed $data, int $flags = 0, $context = null): int|false {}
    /**
     * Format line as CSV and write to file pointer
     *
     * @param mixed $stream The file pointer must be valid, and must point to a file successfully opened by fopen() or fsockopen() (and not yet closed by fclose()).
     * @param array $fields An array of strings.
     * @param string $eol The optional $eol parameter sets a custom End of Line sequence.
     * @return int|false Returns the length of the written string or false on failure.
     */
    function fputcsv($stream, array $fields, string $separator = ',', string $enclosure = '"', string $escape = '\\', string $eol = "\x0a"): int|false {}
    /**
     * Gets line from file pointer and parse for CSV fields
     *
     * @param mixed $stream A valid file pointer to a file successfully opened by fopen(), popen(), or fsockopen().
     * @param ?int $length Must be greater than the longest line (in characters) to be found in the CSV file (allowing for trailing line-end characters). Otherwise the line is split in chunks of $length characters, unless the split would occur inside an enclosure.
     * @param string $separator The $separator parameter sets the field separator. It must be a single byte character.
     * @param string $enclosure The $enclosure parameter sets the field enclosure character. It must be a single byte character.
     * @param string $escape The $escape parameter sets the escape character. It must be a single byte character or the empty string. The empty string ("") disables the proprietary escape mechanism.
     * @return array|false Returns an indexed array containing the fields read on success, or false on failure.
     */
    function fgetcsv($stream, ?int $length = null, string $separator = ',', string $enclosure = '"', string $escape = '\\'): array|false {}
    /**
     * Returns canonicalized absolute pathname
     *
     * @param string $path The path being checked.
     * @return string|false Returns the canonicalized absolute pathname on success. The resulting path will have no symbolic link, /./ or /../ components. Trailing delimiters, such as \ and /, are also removed.
     */
    function realpath(string $path): string|false {}
    /**
     * Match filename against a pattern
     *
     * @param string $pattern The $pattern to match against. Usually, the $pattern will contain wildcards like '?' and '*'.
     * @param string $filename The tested string. This function is especially useful for filenames, but may also be used on regular strings.
     * @param int $flags The value of $flags can be any combination of the following flags, joined with the binary OR (|) operator.
     * @return bool Returns true if there is a match, false otherwise.
     */
    function fnmatch(string $pattern, string $filename, int $flags = 0): bool {}
    /**
     * Returns directory path used for temporary files
     *
     * @return string Returns the path of the temporary directory.
     */
    function sys_get_temp_dir(): string {}
    /**
     * Gets last access time of file
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the time the file was last accessed, or false on failure. The time is returned as a Unix timestamp.
     */
    function fileatime(string $filename): int|false {}
    /**
     * Gets inode change time of file
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the time the file was last changed, or false on failure. The time is returned as a Unix timestamp.
     */
    function filectime(string $filename): int|false {}
    /**
     * Gets file group
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the group ID of the file, or false if an error occurs. The group ID is returned in numerical format, use posix_getgrgid() to resolve it to a group name. Upon failure, false is returned.
     */
    function filegroup(string $filename): int|false {}
    /**
     * Gets file inode
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the inode number of the file, or false on failure.
     */
    function fileinode(string $filename): int|false {}
    /**
     * Gets file modification time
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the time the file was last modified, or false on failure. The time is returned as a Unix timestamp, which is suitable for the date() function.
     */
    function filemtime(string $filename): int|false {}
    /**
     * Gets file owner
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the user ID of the owner of the file, or false on failure. The user ID is returned in numerical format, use posix_getpwuid() to resolve it to a username.
     */
    function fileowner(string $filename): int|false {}
    /**
     * Gets file permissions
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the file's permissions as a numeric mode. Lower bits of this mode are the same as the permissions expected by chmod(), however on most platforms the return value will also include information on the type of file given as $filename. The examples below demonstrate how to test the return value for specific permissions and file types on POSIX systems, including Linux and macOS.
     */
    function fileperms(string $filename): int|false {}
    /**
     * Gets file size
     *
     * @param string $filename Path to the file.
     * @return int|false Returns the size of the file in bytes, or false (and generates an error of level E_WARNING) in case of an error.
     */
    function filesize(string $filename): int|false {}
    /**
     * Gets file type
     *
     * @param string $filename Path to the file.
     * @return string|false Returns the type of the file. Possible values are fifo, char, dir, block, link, file, socket and unknown.
     */
    function filetype(string $filename): string|false {}
    /**
     * Checks whether a file or directory exists
     *
     * @param string $filename Path to the file or directory.
     * @return bool Returns true if the file or directory specified by $filename exists; false otherwise.
     */
    function file_exists(string $filename): bool {}
    /**
     * Tells whether the filename is writable
     *
     * @param string $filename The filename being checked.
     * @return bool Returns true if the $filename exists and is writable.
     */
    function is_writable(string $filename): bool {}
    /**
     * is_writable()
     */
    function is_writeable(string $filename): bool {}
    /**
     * Tells whether a file exists and is readable
     *
     * @param string $filename Path to the file.
     * @return bool Returns true if the file or directory specified by $filename exists and is readable, false otherwise.
     */
    function is_readable(string $filename): bool {}
    /**
     * Tells whether the filename is executable
     *
     * @param string $filename Path to the file.
     * @return bool Returns true if the filename exists and is executable, or false on error. On POSIX systems, a file is executable if the executable bit of the file permissions is set. For Windows, see the note below.
     */
    function is_executable(string $filename): bool {}
    /**
     * Tells whether the filename is a regular file
     *
     * @param string $filename Path to the file.
     * @return bool Returns true if the filename exists and is a regular file, false otherwise.
     */
    function is_file(string $filename): bool {}
    /**
     * Tells whether the filename is a directory
     *
     * @param string $filename Path to the file. If $filename is a relative filename, it will be checked relative to the current working directory. If $filename is a symbolic or hard link then the link will be resolved and checked. If you have enabled open_basedir further restrictions may apply.
     * @return bool Returns true if the filename exists and is a directory, false otherwise.
     */
    function is_dir(string $filename): bool {}
    /**
     * Tells whether the filename is a symbolic link
     *
     * @param string $filename Path to the file.
     * @return bool Returns true if the filename exists and is a symbolic link, false otherwise.
     */
    function is_link(string $filename): bool {}
    /**
     * Gives information about a file
     *
     * @param string $filename Path to the file.
     */
    function stat(string $filename): array|false {}
    /**
     * Gives information about a file or symbolic link
     *
     * @param string $filename Path to a file or a symbolic link.
     * @return array|false See the manual page for stat() for information on the structure of the array that lstat() returns. This function is identical to the stat() function except that if the $filename parameter is a symbolic link, the status of the symbolic link is returned, not the status of the file pointed to by the symbolic link.
     */
    function lstat(string $filename): array|false {}
    /**
     * Changes file owner
     *
     * @param string $filename Path to the file.
     * @param string|int $user A user name or number.
     * @return bool Returns true on success or false on failure.
     */
    function chown(string $filename, string|int $user): bool {}
    /**
     * Changes file group
     *
     * @param string $filename Path to the file.
     * @param string|int $group A group name or number.
     * @return bool Returns true on success or false on failure.
     */
    function chgrp(string $filename, string|int $group): bool {}
    /**
     * Changes user ownership of symlink
     *
     * @param string $filename Path to the file.
     * @param string|int $user User name or number.
     * @return bool Returns true on success or false on failure.
     */
    function lchown(string $filename, string|int $user): bool {}
    /**
     * Changes group ownership of symlink
     *
     * @param string $filename Path to the symlink.
     * @param string|int $group The group specified by name or number.
     * @return bool Returns true on success or false on failure.
     */
    function lchgrp(string $filename, string|int $group): bool {}
    /**
     * Changes file mode
     *
     * @param string $filename Path to the file.
     * @param int $permissions Note that $permissions is not automatically assumed to be an octal value, so to ensure the expected operation, you need to prefix $permissions with a zero (0). Strings such as "g+w" will not work properly.
     * @return bool Returns true on success or false on failure.
     */
    function chmod(string $filename, int $permissions): bool {}
    /**
     * Sets access and modification time of file
     *
     * @param string $filename The name of the file being touched.
     * @param ?int $mtime The touch time. If $mtime is null, the current system time() is used.
     * @param ?int $atime If not null, the access time of the given filename is set to the value of $atime. Otherwise, it is set to the value passed to the $mtime parameter. If both are null, the current system time is used.
     * @return bool Returns true on success or false on failure.
     */
    function touch(string $filename, ?int $mtime = null, ?int $atime = null): bool {}
    /**
     * Clears file status cache
     *
     * @param bool $clear_realpath_cache Whether to also clear the realpath cache.
     * @param string $filename Clear the realpath cache for a specific filename only; only used if $clear_realpath_cache is true.
     */
    function clearstatcache(bool $clear_realpath_cache = false, string $filename = ''): void {}
    /**
     * Returns the total size of a filesystem or disk partition
     *
     * @param string $directory A directory of the filesystem or disk partition.
     * @return float|false Returns the total number of bytes as a float or false on failure.
     */
    function disk_total_space(string $directory): float|false {}
    /**
     * Returns available space on filesystem or disk partition
     *
     * @param string $directory A directory of the filesystem or disk partition.
     * @return float|false Returns the number of available bytes as a float or false on failure.
     */
    function disk_free_space(string $directory): float|false {}
    /**
     * disk_free_space()
     */
    function diskfreespace(string $directory): float|false {}
    /**
     * Get realpath cache entries
     *
     * @return array Returns an array of realpath cache entries. The keys are original path entries, and the values are arrays of data items, containing the resolved path, expiration date, and other options kept in the cache.
     */
    function realpath_cache_get(): array {}
    /**
     * Get realpath cache size
     *
     * @return int Returns how much memory realpath cache is using.
     */
    function realpath_cache_size(): int {}
    /**
     * Return a formatted string
     *
     * @param string $format The format string is composed of zero or more directives: ordinary characters (excluding %) that are copied directly to the result and conversion specifications, each of which results in fetching its own parameter.
     * @return string Returns a string produced according to the formatting string $format.
     */
    function sprintf(string $format, mixed ...$values): string {}
    /**
     * Output a formatted string
     *
     * @param string $format The format string is composed of zero or more directives: ordinary characters (excluding %) that are copied directly to the result and conversion specifications, each of which results in fetching its own parameter.
     * @return int Returns the length of the outputted string.
     */
    function printf(string $format, mixed ...$values): int {}
    /**
     * Output a formatted string
     *
     * @param string $format The format string is composed of zero or more directives: ordinary characters (excluding %) that are copied directly to the result and conversion specifications, each of which results in fetching its own parameter.
     * @return int Returns the length of the outputted string.
     */
    function vprintf(string $format, array $values): int {}
    /**
     * Return a formatted string
     *
     * @param string $format The format string is composed of zero or more directives: ordinary characters (excluding %) that are copied directly to the result and conversion specifications, each of which results in fetching its own parameter.
     * @return string Return array values as a formatted string according to $format.
     */
    function vsprintf(string $format, array $values): string {}
    /**
     * Write a formatted string to a stream
     *
     * @param mixed $stream A file system pointer resource that is typically created using fopen().
     * @param string $format The format string is composed of zero or more directives: ordinary characters (excluding %) that are copied directly to the result and conversion specifications, each of which results in fetching its own parameter.
     * @return int Returns the length of the string written.
     */
    function fprintf($stream, string $format, mixed ...$values): int {}
    /**
     * Write a formatted string to a stream
     *
     * @param string $format The format string is composed of zero or more directives: ordinary characters (excluding %) that are copied directly to the result and conversion specifications, each of which results in fetching its own parameter.
     * @return int Returns the length of the outputted string.
     */
    function vfprintf($stream, string $format, array $values): int {}
    /**
     * Open Internet or Unix domain socket connection
     *
     * @param string $hostname If OpenSSL support is installed, you may prefix the $hostname with either ssl:// or tls:// to use an SSL or TLS client connection over TCP/IP to connect to the remote host.
     * @param int $port The port number. This can be omitted and skipped with -1 for transports that do not use ports, such as unix://.
     * @param mixed $error_code If provided, holds the system level error number that occurred in the system-level connect() call.
     * @param mixed $error_message The error message as a string.
     * @param ?float $timeout The connection timeout, in seconds. When null, the default_socket_timeout setting is used.
     */
    function fsockopen(string $hostname, int $port = -1, &$error_code = null, &$error_message = null, ?float $timeout = null) {}
    /**
     * Open persistent Internet or Unix domain socket connection
     */
    function pfsockopen(string $hostname, int $port = -1, &$error_code = null, &$error_message = null, ?float $timeout = null) {}
    /**
     * Generate URL-encoded query string
     *
     * @param object|array $data May be an array or object containing properties.
     * @param string $numeric_prefix If numeric indices are used in the base array and this parameter is provided, it will be prepended to the numeric index for elements in the base array only.
     * @param ?string $arg_separator The argument separator. If not set or null, arg_separator.output is used to separate arguments.
     * @param int $encoding_type By default, PHP_QUERY_RFC1738.
     * @return string Returns a URL-encoded string.
     */
    function http_build_query(object|array $data, string $numeric_prefix = '', ?string $arg_separator = null, int $encoding_type = PHP_QUERY_RFC1738): string {}
    /**
     * Retrieve last HTTP response headers
     *
     * @return ?array Returns an indexed array of HTTP headers which were received while using the HTTP wrapper. If there are none, null is returned instead.
     */
    function http_get_last_response_headers(): ?array {}
    /**
     * Clears the stored HTTP response headers
     */
    function http_clear_last_response_headers(): void {}
    /**
     * Read and parse the request body and return the result
     *
     * @param ?array $options The $options parameter accepts an associative array to override the following global settings for parsing of the request body.
     * @return array request_parse_body() returns an array pair with the equivalent of $_POST at index 0 and $_FILES at index 1.
     */
    function request_parse_body(?array $options = null): array {}
    /**
     * Get Mime-Type for image-type returned by getimagesize, exif_read_data, exif_thumbnail, exif_imagetype
     *
     * @param int $image_type One of the IMAGETYPE_* constants.
     * @return string The returned values are as follows
     */
    function image_type_to_mime_type(int $image_type): string {}
    /**
     * Get file extension for image type
     *
     * @param int $image_type One of the IMAGETYPE_* constant.
     * @param bool $include_dot Whether to prepend a dot to the extension or not. Default to true.
     * @return string|false A string with the extension corresponding to the given image type, or false on failure.
     */
    function image_type_to_extension(int $image_type, bool $include_dot = true): string|false {}
    /**
     * Get the size of an image
     *
     * @param string $filename This parameter specifies the file you wish to retrieve information about. It can reference a local file or (configuration permitting) a remote file using one of the supported streams.
     * @param mixed $image_info This optional parameter allows you to extract some extended information from the image file. Currently, this will return the different JPG APP markers as an associative array. Some programs use these APP markers to embed text information in images. A very common one is to embed IPTC information in the APP13 marker. You can use the iptcparse() function to parse the binary APP13 marker into something readable.
     * @return array|false Returns an array with up to 9 elements. Not all image types will include the channels and bits elements.
     */
    function getimagesize(string $filename, &$image_info = null): array|false {}
    /**
     * Get the size of an image from a string
     *
     * @param string $string The image data, as a string.
     * @param mixed $image_info See getimagesize().
     * @return array|false See getimagesize().
     */
    function getimagesizefromstring(string $string, &$image_info = null): array|false {}
    /**
     * Outputs information about PHP's configuration
     *
     * @param int $flags The output may be customized by passing one or more of the following constants bitwise values summed together in the optional $flags parameter. One can also combine the respective constants or bitwise values together with the bitwise or operator.
     * @return true Always returns true.
     */
    function phpinfo(int $flags = INFO_ALL): true {}
    /**
     * Gets the current PHP version
     *
     * @param ?string $extension An optional extension name.
     * @return string|false Returns the current PHP version as a string. If a string argument is provided for $extension parameter, phpversion() returns the version of that extension, or false if there is no version information associated or the extension isn't enabled.
     */
    function phpversion(?string $extension = null): string|false {}
    /**
     * Prints out the credits for PHP
     *
     * @param int $flags To generate a custom credits page, you may want to use the $flags parameter.
     * @return true Always returns true.
     */
    function phpcredits(int $flags = CREDITS_ALL): true {}
    /**
     * Returns the type of interface between web server and PHP
     *
     * @return string|false Returns the interface type, as a lowercase string, or false on failure.
     */
    function php_sapi_name(): string|false {}
    /**
     * Returns information about the operating system PHP is running on
     *
     * @param string $mode $mode is a single character that defines what information is returned:
     * @return string Returns the description, as a string.
     */
    function php_uname(string $mode = 'a'): string {}
    /**
     * Return a list of .ini files parsed from the additional ini dir
     *
     * @return string|false Returns a comma-separated string of .ini files on success. Each comma is followed by a newline. If the configure directive --with-config-file-scan-dir wasn't set and the PHP_INI_SCAN_DIR environment variable isn't set, false is returned. If it was set and the directory was empty, an empty string is returned. If a file is unrecognizable, the file will still make it into the returned string but a PHP error will also result.
     */
    function php_ini_scanned_files(): string|false {}
    /**
     * Retrieve a path to the loaded php.ini file
     *
     * @return string|false The loaded path, or false if one is not loaded.
     */
    function php_ini_loaded_file(): string|false {}
    /**
     * Embeds binary IPTC data into a JPEG image
     *
     * @param string $iptc_data The data to be written.
     * @param string $filename Path to the JPEG image.
     * @param int $spool Spool flag. If the spool flag is less than 2 then the JPEG will be returned as a string. Otherwise the JPEG will be printed to STDOUT.
     * @return string|bool If $spool is less than 2, the JPEG will be returned, or false on failure. Otherwise returns true on success or false on failure.
     */
    function iptcembed(string $iptc_data, string $filename, int $spool = 0): string|bool {}
    /**
     * Parse a binary IPTC block into single tags
     *
     * @param string $iptc_block A binary IPTC block.
     * @return array|false Returns an array using the tagmarker as an index and the value as the value. It returns false on error or if no IPTC data was found.
     */
    function iptcparse(string $iptc_block): array|false {}
    /**
     * Calculate Levenshtein distance between two strings
     *
     * @param string $string1 One of the strings being evaluated for Levenshtein distance.
     * @param string $string2 One of the strings being evaluated for Levenshtein distance.
     * @param int $insertion_cost Defines the cost of insertion.
     * @param int $replacement_cost Defines the cost of replacement.
     * @param int $deletion_cost Defines the cost of deletion.
     * @return int This function returns the Levenshtein-Distance between the two argument strings.
     */
    function levenshtein(string $string1, string $string2, int $insertion_cost = 1, int $replacement_cost = 1, int $deletion_cost = 1): int {}
    /**
     * Returns the target of a symbolic link
     *
     * @param string $path The symbolic link path.
     * @return string|false Returns the contents of the symbolic link path or false on error.
     */
    function readlink(string $path): string|false {}
    /**
     * Gets information about a link
     *
     * @param string $path Path to the link.
     * @return int|false linkinfo() returns the st_dev field of the Unix C stat structure returned by the lstat system call. Returns a non-negative integer on success, -1 in case the link was not found, or false if an open.base_dir violation occurs.
     */
    function linkinfo(string $path): int|false {}
    /**
     * Creates a symbolic link
     *
     * @param string $target Target of the link.
     * @param string $link The link name.
     * @return bool Returns true on success or false on failure.
     */
    function symlink(string $target, string $link): bool {}
    /**
     * Create a hard link
     *
     * @param string $target Target of the link.
     * @param string $link The link name.
     * @return bool Returns true on success or false on failure.
     */
    function link(string $target, string $link): bool {}
    /**
     * Send mail
     *
     * @param string $to Receiver, or receivers of the mail.
     * @param string $subject Subject of the email to be sent.
     * @param string $message Message to be sent.
     * @param array|string $additional_headers String or array to be inserted at the end of the email header.
     * @param string $additional_params The $additional_params parameter can be used to pass additional flags as command line options to the program configured to be used when sending mail, as defined by the sendmail_path configuration setting. For example, this can be used to set the envelope sender address when using sendmail with the -f sendmail option.
     * @return bool Returns true if the mail was successfully accepted for delivery, false otherwise.
     */
    function mail(string $to, string $subject, string $message, array|string $additional_headers = [], string $additional_params = ''): bool {}
    /**
     * Absolute value
     *
     * @param int|float $num The numeric value to process
     * @return int|float The absolute value of $num. If the argument $num is of type float, the return type is also float, otherwise it is int (as float usually has a bigger value range than int).
     */
    function abs(int|float $num): int|float {}
    /**
     * Round fractions up
     *
     * @param int|float $num The value to round
     * @return float $num rounded up to the next highest integer. The return value of ceil() is still of type float as the value range of float is usually bigger than that of int.
     */
    function ceil(int|float $num): float {}
    /**
     * Round fractions down
     *
     * @param int|float $num The numeric value to round
     * @return float $num rounded to the next lowest integer. The return value of floor() is still of type float.
     */
    function floor(int|float $num): float {}
    /**
     * Rounds a float
     *
     * @param int|float $num The value to round.
     * @param int $precision The optional number of decimal digits to round to.
     * @param \RoundingMode|int $mode Use RoundingMode or one of the following constants to specify the mode in which rounding occurs.
     * @return float The value rounded to the given $precision as a float.
     */
    function round(int|float $num, int $precision = 0, \RoundingMode|int $mode = \RoundingMode::HalfAwayFromZero): float {}
    /**
     * Sine
     *
     * @param float $num A value in radians
     * @return float The sine of $num
     */
    function sin(float $num): float {}
    /**
     * Cosine
     *
     * @param float $num An angle in radians
     * @return float The cosine of $num
     */
    function cos(float $num): float {}
    /**
     * Tangent
     *
     * @param float $num The argument to process in radians
     * @return float The tangent of $num
     */
    function tan(float $num): float {}
    /**
     * Arc sine
     *
     * @param float $num The argument to process
     * @return float The arc sine of $num in radians
     */
    function asin(float $num): float {}
    /**
     * Arc cosine
     *
     * @param float $num The argument to process
     * @return float The arc cosine of $num in radians.
     */
    function acos(float $num): float {}
    /**
     * Arc tangent
     *
     * @param float $num The argument to process
     * @return float The arc tangent of $num in radians.
     */
    function atan(float $num): float {}
    /**
     * Inverse hyperbolic tangent
     *
     * @param float $num The argument to process
     * @return float Inverse hyperbolic tangent of $num
     */
    function atanh(float $num): float {}
    /**
     * Arc tangent of two variables
     *
     * @param float $y Dividend parameter
     * @param float $x Divisor parameter
     * @return float The arc tangent of $y/$x in radians.
     */
    function atan2(float $y, float $x): float {}
    /**
     * Hyperbolic sine
     *
     * @param float $num The argument to process
     * @return float The hyperbolic sine of $num
     */
    function sinh(float $num): float {}
    /**
     * Hyperbolic cosine
     *
     * @param float $num The argument to process
     * @return float The hyperbolic cosine of $num
     */
    function cosh(float $num): float {}
    /**
     * Hyperbolic tangent
     *
     * @param float $num The argument to process
     * @return float The hyperbolic tangent of $num
     */
    function tanh(float $num): float {}
    /**
     * Inverse hyperbolic sine
     *
     * @param float $num The argument to process
     * @return float The inverse hyperbolic sine of $num
     */
    function asinh(float $num): float {}
    /**
     * Inverse hyperbolic cosine
     *
     * @param float $num The value to process
     * @return float The inverse hyperbolic cosine of $num
     */
    function acosh(float $num): float {}
    /**
     * Returns exp($num) - 1, computed in a way that is accurate even when the value of number is close to zero
     *
     * @param float $num The argument to process
     * @return float e to the power of $num, minus one.
     */
    function expm1(float $num): float {}
    /**
     * Returns log(1 + number), computed in a way that is accurate even when the value of number is close to zero
     *
     * @param float $num The argument to process
     * @return float log(1 + $num)
     */
    function log1p(float $num): float {}
    /**
     * Get value of pi
     *
     * @return float The value of pi as float.
     */
    function pi(): float {}
    /**
     * Checks whether a float is finite
     *
     * @param float $num The float to check
     * @return bool true if $num is none of NAN, INF, -INF, else false.
     */
    function is_finite(float $num): bool {}
    /**
     * Checks whether a float is NAN
     *
     * @param float $num The float to check
     * @return bool true if $num is NAN, else false.
     */
    function is_nan(float $num): bool {}
    /**
     * Integer division
     *
     * @param int $num1 Number to be divided.
     * @param int $num2 Number which divides the $num1.
     * @return int The integer quotient of the division of $num1 by $num2.
     */
    function intdiv(int $num1, int $num2): int {}
    /**
     * Checks whether a float is infinite
     *
     * @param float $num The float to check
     * @return bool true if $num is either INF or -INF, else false.
     */
    function is_infinite(float $num): bool {}
    /**
     * Exponential expression
     *
     * @param mixed $num The base to use
     * @param mixed $exponent The exponent
     * @return object|int|float $num raised to the power of $exponent. If both arguments are non-negative integers and the result can be represented as an integer, the result will be returned with int type, otherwise it will be returned as a float.
     */
    function pow(mixed $num, mixed $exponent): object|int|float {}
    /**
     * Calculates the exponent of e
     *
     * @param float $num The argument to process
     * @return float 'e' raised to the power of $num
     */
    function exp(float $num): float {}
    /**
     * Natural logarithm
     *
     * @param float $num The value to calculate the logarithm for
     * @param float $base The optional logarithmic base to use (defaults to 'e' and so to the natural logarithm).
     * @return float The logarithm of $num to $base, if given, or the natural logarithm.
     */
    function log(float $num, float $base = M_E): float {}
    /**
     * Base-10 logarithm
     *
     * @param float $num The argument to process
     * @return float The base-10 logarithm of $num
     */
    function log10(float $num): float {}
    /**
     * Square root
     *
     * @param float $num The argument to process
     * @return float The square root of $num or the special value NAN for negative numbers.
     */
    function sqrt(float $num): float {}
    /**
     * Calculate the length of the hypotenuse of a right-angle triangle
     *
     * @param float $x Length of first side
     * @param float $y Length of second side
     * @return float Calculated length of the hypotenuse
     */
    function hypot(float $x, float $y): float {}
    /**
     * Converts the number in degrees to the radian equivalent
     *
     * @param float $num Angular value in degrees
     * @return float The radian equivalent of $num
     */
    function deg2rad(float $num): float {}
    /**
     * Converts the radian number to the equivalent number in degrees
     *
     * @param float $num A radian value
     * @return float The equivalent of $num in degrees
     */
    function rad2deg(float $num): float {}
    /**
     * Binary to decimal
     *
     * @param string $binary_string The binary string to convert. Any invalid characters in $binary_string are silently ignored. As of PHP 7.4.0 supplying any invalid characters is deprecated.
     * @return int|float The decimal value of $binary_string
     */
    function bindec(string $binary_string): int|float {}
    /**
     * Hexadecimal to decimal
     *
     * @param string $hex_string The hexadecimal string to convert
     * @return int|float The decimal representation of $hex_string
     */
    function hexdec(string $hex_string): int|float {}
    /**
     * Octal to decimal
     *
     * @param string $octal_string The octal string to convert. Any invalid characters in $octal_string are silently ignored. As of PHP 7.4.0 supplying any invalid characters is deprecated.
     * @return int|float The decimal representation of $octal_string
     */
    function octdec(string $octal_string): int|float {}
    /**
     * Decimal to binary
     *
     * @param int $num Decimal value to convert
     * @return string Binary string representation of $num
     */
    function decbin(int $num): string {}
    /**
     * Decimal to octal
     *
     * @param int $num Decimal value to convert
     * @return string Octal string representation of $num
     */
    function decoct(int $num): string {}
    /**
     * Decimal to hexadecimal
     *
     * @param int $num The decimal value to convert.
     * @return string Hexadecimal string representation of $num.
     */
    function dechex(int $num): string {}
    /**
     * Convert a number between arbitrary bases
     *
     * @param string $num The number to convert. Any invalid characters in $num are silently ignored. As of PHP 7.4.0 supplying any invalid characters is deprecated.
     * @param int $from_base The base $num is in
     * @param int $to_base The base to convert $num to
     * @return string $num converted to base $to_base
     */
    function base_convert(string $num, int $from_base, int $to_base): string {}
    /**
     * Format a number with grouped thousands
     *
     * @param float $num The number being formatted.
     * @param int $decimals Sets the number of decimal digits. If 0, the $decimal_separator is omitted from the return value. As of PHP 8.3.0, when the value is negative, $num is rounded to $decimals significant digits before the decimal point. Prior to PHP 8.3.0, negative values were ignored and handled the same as 0.
     * @param ?string $decimal_separator Sets the separator for the decimal point.
     * @param ?string $thousands_separator Sets the thousands separator.
     * @return string A formatted version of $num.
     */
    function number_format(float $num, int $decimals = 0, ?string $decimal_separator = '.', ?string $thousands_separator = ','): string {}
    /**
     * Returns the floating point remainder (modulo) of the division of the arguments
     *
     * @param float $num1 The dividend
     * @param float $num2 The divisor
     * @return float The floating point remainder of $num1/$num2. NAN (float) if the second argument is 0.
     */
    function fmod(float $num1, float $num2): float {}
    /**
     * Divides two numbers, according to IEEE 754
     *
     * @param float $num1 The dividend (numerator)
     * @param float $num2 The divisor
     * @return float The floating point result of $num1/$num2
     */
    function fdiv(float $num1, float $num2): float {}
    /**
     * Raise one number to the power of another, according to IEEE 754
     *
     * @param float $num The base to use.
     * @param float $exponent The exponent.
     * @return float Returns a float corresponding to $num$exponent.
     */
    function fpow(float $num, float $exponent): float {}
    /**
     * Return current Unix timestamp with microseconds
     *
     * @param bool $as_float If used and set to true, microtime() will return a float instead of a string, as described in the return values section below.
     * @return string|float By default, microtime() returns a string in the form "msec sec", where sec is the number of seconds since the Unix epoch (0:00:00 January 1,1970 GMT), and msec measures microseconds that have elapsed since sec and is also expressed in seconds as a decimal fraction.
     */
    function microtime(bool $as_float = false): string|float {}
    /**
     * Get current time
     *
     * @param bool $as_float When set to true, a float instead of an array is returned.
     * @return array|float By default an array is returned. If $as_float is set, then a float is returned.
     */
    function gettimeofday(bool $as_float = false): array|float {}
    /**
     * Gets the current resource usages
     *
     * @param int $mode If $mode is 1, getrusage will be called with RUSAGE_CHILDREN.
     * @return array|false Returns an associative array containing the data returned from the system call. All entries are accessible by using their documented field names. Returns false on failure.
     */
    function getrusage(int $mode = 0): array|false {}
    /**
     * Pack data into binary string
     *
     * @param string $format The $format string consists of format codes followed by an optional repeater argument. The repeater argument can be either an integer value or * for repeating to the end of the input data. For a, A, h, H the repeat count specifies how many characters of one data argument are taken, for @ it is the absolute position where to put the next data, for everything else the repeat count specifies how many data arguments are consumed and packed into the resulting binary string.
     * @return string Returns a binary string containing data.
     */
    function pack(string $format, mixed ...$values): string {}
    /**
     * Unpack data from binary string
     *
     * @param string $format See pack() for an explanation of the format codes.
     * @param string $string The packed data.
     * @param int $offset The offset to begin unpacking from.
     * @return array|false Returns an associative array containing unpacked elements of binary string, or false on failure.
     */
    function unpack(string $format, string $string, int $offset = 0): array|false {}
    /**
     * Returns information about the given hash
     *
     * @param string $hash A hash created by password_hash().
     * @return array Returns an associative array with three elements:
     */
    function password_get_info(string $hash): array {}
    /**
     * Creates a password hash
     *
     * @param string $password The user's password.
     * @param string|int|null $algo A password algorithm constant denoting the algorithm to use when hashing the password.
     * @param array $options An associative array containing options. See the password algorithm constants for documentation on the supported options for each algorithm.
     * @return string Returns the hashed password.
     */
    function password_hash(string $password, string|int|null $algo, array $options = []): string {}
    /**
     * Checks if the given hash matches the given options
     *
     * @param string $hash A hash created by password_hash().
     * @param string|int|null $algo A password algorithm constant denoting the algorithm to use when hashing the password.
     * @param array $options An associative array containing options. See the password algorithm constants for documentation on the supported options for each algorithm.
     * @return bool Returns true if the hash should be rehashed to match the given $algo and $options, or false otherwise.
     */
    function password_needs_rehash(string $hash, string|int|null $algo, array $options = []): bool {}
    /**
     * Verifies that a password matches a hash
     *
     * @param string $password The user's password.
     * @param string $hash A hash created by password_hash().
     * @return bool Returns true if the password and hash match, or false otherwise.
     */
    function password_verify(string $password, string $hash): bool {}
    /**
     * Get available password hashing algorithm IDs
     *
     * @return array Returns the available password hashing algorithm IDs.
     */
    function password_algos(): array {}
    /**
     * Execute a command and open file pointers for input/output
     *
     * @param array|string $command The commandline to execute as string. Special characters have to be properly escaped, and proper quoting has to be applied.
     * @param array $descriptor_spec An indexed array where the key represents the descriptor number and the value represents how PHP will pass that descriptor to the child process. 0 is stdin, 1 is stdout, while 2 is stderr.
     * @param mixed $pipes Will be set to an indexed array of file pointers that correspond to PHP's end of any pipes that are created.
     * @param ?string $cwd The initial working dir for the command. This must be an absolute directory path, or null if you want to use the default value (the working dir of the current PHP process)
     * @param ?array $env_vars An array with the environment variables for the command that will be run, or null to use the same environment as the current PHP process
     * @param ?array $options Allows you to specify additional options. Currently supported options include:
     */
    function proc_open(array|string $command, array $descriptor_spec, &$pipes, ?string $cwd = null, ?array $env_vars = null, ?array $options = null) {}
    /**
     * Close pipes to a process opened by proc_open(), wait for it to terminate, and return its exit code
     *
     * @param mixed $process The proc_open() resource that will be closed.
     * @return int Returns the termination status of the process that was run. In case of an error, -1 is returned.
     */
    function proc_close($process): int {}
    /**
     * Kills a process opened by proc_open
     *
     * @param mixed $process The proc_open() resource that will be closed.
     * @param int $signal This optional parameter is only useful on POSIX operating systems; you may specify a signal to send to the process using the kill(2) system call. The default is SIGTERM.
     * @return bool Returns the termination status of the process that was run.
     */
    function proc_terminate($process, int $signal = 15): bool {}
    /**
     * Get information about a process opened by proc_open()
     *
     * @param mixed $process The proc_open() resource that will be evaluated.
     * @return array An array of collected information. The returned array contains the following elements:
     */
    function proc_get_status($process): array {}
    /**
     * Convert a quoted-printable string to an 8 bit string
     *
     * @param string $string The input string.
     * @return string Returns the 8-bit binary string.
     */
    function quoted_printable_decode(string $string): string {}
    /**
     * Convert a 8 bit string to a quoted-printable string
     *
     * @param string $string The input string.
     * @return string Returns the encoded string.
     */
    function quoted_printable_encode(string $string): string {}
    /**
     * Calculate the soundex key of a string
     *
     * @param string $string The input string.
     * @return string Returns the soundex key as a string with four characters. If at least one letter is contained in $string, the returned string starts with a letter. Otherwise "0000" is returned.
     */
    function soundex(string $string): string {}
    /**
     * Runs the equivalent of the select() system call on the given arrays of streams with a timeout specified by seconds and microseconds
     *
     * @param ?array $read The streams listed in the $read array will be watched to see if characters become available for reading (more precisely, to see if a read will not block - in particular, a stream resource is also ready on end-of-file, in which case an fread() will return a zero length string).
     * @param ?array $write The streams listed in the $write array will be watched to see if a write will not block.
     * @param ?array $except The streams listed in the $except array will be watched for high priority exceptional ("out-of-band") data arriving.
     * @param ?int $seconds The $seconds and $microseconds together form the timeout parameter, $seconds specifies the number of seconds while $microseconds the number of microseconds. The $timeout is an upper bound on the amount of time that stream_select() will wait before it returns. If $seconds is set to 0 and $microseconds is 0 or null, stream_select() will not wait for data - instead it will return immediately, indicating the current status of the streams.
     * @param ?int $microseconds See $seconds description.
     * @return int|false On success stream_select() returns the number of stream resources contained in the modified arrays, which may be zero if the timeout expires before anything interesting happens. On error false is returned and a warning raised (this can happen if the system call is interrupted by an incoming signal).
     */
    function stream_select(?array &$read, ?array &$write, ?array &$except, ?int $seconds, ?int $microseconds = null): int|false {}
    /**
     * Creates a stream context
     *
     * @param ?array $options Must be an associative array of associative arrays in the format $arr['wrapper']['option'] = $value, or null. Refer to context options for a list of available wrappers and options.
     * @param ?array $params Must be an associative array in the format $arr['parameter'] = $value, or null. Refer to context parameters for a listing of standard stream parameters.
     */
    function stream_context_create(?array $options = null, ?array $params = null) {}
    /**
     * Set parameters for a stream/wrapper/context
     *
     * @param mixed $context The stream or context to apply the parameters too.
     * @param array $params An associative array of parameters to be set in the following format: $params['paramname'] = "paramvalue";.
     * @return true Returns true on success or false on failure.
     */
    function stream_context_set_params($context, array $params): true {}
    /**
     * Retrieves parameters from a context
     *
     * @param mixed $context A stream resource or a context resource
     * @return array Returns an associate array containing all context options and parameters.
     */
    function stream_context_get_params($context): array {}
    /**
     * Sets an option for a stream/wrapper/context
     *
     * @param ?string $option_name The name of the option.
     * @param mixed $value The value of the option.
     * @return true Returns true on success or false on failure.
     */
    function stream_context_set_option($context, array|string $wrapper_or_options, ?string $option_name = null, mixed $value = null): true {}
    /**
     * Sets options on the specified context
     *
     * @param mixed $context The stream or context resource to apply the options to.
     * @param array $options The options to set for $context.
     * @return true Returns true on success or false on failure.
     */
    function stream_context_set_options($context, array $options): true {}
    /**
     * Retrieve options for a stream/wrapper/context
     *
     * @param mixed $stream_or_context The stream or context to get options from
     * @return array Returns an associative array with the options.
     */
    function stream_context_get_options($stream_or_context): array {}
    /**
     * Retrieve the default stream context
     *
     * @param ?array $options $options must be an associative array of associative arrays in the format $arr['wrapper']['option'] = $value, or null.
     */
    function stream_context_get_default(?array $options = null) {}
    /**
     * Set the default stream context
     *
     * @param array $options The options to set for the default context.
     */
    function stream_context_set_default(array $options) {}
    /**
     * Attach a filter to a stream
     *
     * @param mixed $stream The target stream.
     * @param string $filter_name The filter name.
     * @param int $mode By default, stream_filter_prepend() will attach the filter to the read filter chain if the file was opened for reading (i.e. File Mode: r, and/or +). The filter will also be attached to the write filter chain if the file was opened for writing (i.e. File Mode: w, a, and/or +). STREAM_FILTER_READ, STREAM_FILTER_WRITE, and/or STREAM_FILTER_ALL can also be passed to the $mode parameter to override this behavior. See stream_filter_append() for an example of using this parameter.
     * @param mixed $params This filter will be added with the specified $params to the beginning of the list and will therefore be called first during stream operations. To add a filter to the end of the list, use stream_filter_append().
     */
    function stream_filter_prepend($stream, string $filter_name, int $mode = 0, mixed $params = null) {}
    /**
     * Attach a filter to a stream
     *
     * @param mixed $stream The target stream.
     * @param string $filter_name The filter name.
     * @param int $mode By default, stream_filter_append() will attach the filter to the read filter chain if the file was opened for reading (i.e. File Mode: r, and/or +). The filter will also be attached to the write filter chain if the file was opened for writing (i.e. File Mode: w, a, and/or +). STREAM_FILTER_READ, STREAM_FILTER_WRITE, and/or STREAM_FILTER_ALL can also be passed to the $mode parameter to override this behavior.
     * @param mixed $params This filter will be added with the specified $params to the end of the list and will therefore be called last during stream operations. To add a filter to the beginning of the list, use stream_filter_prepend().
     */
    function stream_filter_append($stream, string $filter_name, int $mode = 0, mixed $params = null) {}
    /**
     * Remove a filter from a stream
     *
     * @param mixed $stream_filter The stream filter to be removed.
     * @return bool Returns true on success or false on failure.
     */
    function stream_filter_remove($stream_filter): bool {}
    /**
     * Open Internet or Unix domain socket connection
     *
     * @param string $address Address to the socket to connect to.
     * @param mixed $error_code Will be set to the system level error number if connection fails.
     * @param mixed $error_message Will be set to the system level error message if the connection fails.
     * @param ?float $timeout Number of seconds until the connect() system call should timeout. By default, default_socket_timeout is used.
     * @param int $flags Bitmask field which may be set to any combination of connection flags. Currently the select of connection flags is limited to STREAM_CLIENT_CONNECT (default), STREAM_CLIENT_ASYNC_CONNECT and STREAM_CLIENT_PERSISTENT.
     * @param mixed $context A valid context resource created with stream_context_create().
     */
    function stream_socket_client(string $address, &$error_code = null, &$error_message = null, ?float $timeout = null, int $flags = STREAM_CLIENT_CONNECT, $context = null) {}
    /**
     * Create an Internet or Unix domain server socket
     *
     * @param string $address The type of socket created is determined by the transport specified using standard URL formatting: transport://target.
     * @param mixed $error_code If the optional $error_code and $error_message arguments are present they will be set to indicate the actual system level error that occurred in the system-level socket(), bind(), and listen() calls. If the value returned in $error_code is 0 and the function returned false, it is an indication that the error occurred before the bind() call. This is most likely due to a problem initializing the socket. Note that the $error_code and $error_message arguments will always be passed by reference.
     * @param mixed $error_message See $error_code description.
     * @param int $flags A bitmask field which may be set to any combination of socket creation flags.
     */
    function stream_socket_server(string $address, &$error_code = null, &$error_message = null, int $flags = 12, $context = null) {}
    /**
     * Accept a connection on a socket created by stream_socket_server()
     *
     * @param mixed $socket The server socket to accept a connection from.
     * @param ?float $timeout Override the default socket accept timeout. Time should be given in seconds. By default, default_socket_timeout is used.
     * @param mixed $peer_name Will be set to the name (address) of the client which connected, if included and available from the selected transport.
     */
    function stream_socket_accept($socket, ?float $timeout = null, &$peer_name = null) {}
    /**
     * Retrieve the name of the local or remote sockets
     *
     * @param mixed $socket The socket to get the name of.
     * @param bool $remote If set to true the remote socket name will be returned, if set to false the local socket name will be returned.
     * @return string|false The name of the socket, or false on failure.
     */
    function stream_socket_get_name($socket, bool $remote): string|false {}
    /**
     * Receives data from a socket, connected or not
     *
     * @param mixed $socket The remote socket.
     * @param int $length The number of bytes to receive from the $socket.
     * @param int $flags The value of $flags can be any combination of the following:
     * @param mixed $address If $address is provided it will be populated with the address of the remote socket.
     * @return string|false Returns the read data, as a string, or false on failure.
     */
    function stream_socket_recvfrom($socket, int $length, int $flags = 0, &$address = null): string|false {}
    /**
     * Sends a message to a socket, whether it is connected or not
     *
     * @param mixed $socket The socket to send $data to.
     * @param string $data The data to be sent.
     * @param int $flags The value of $flags can be any combination of the following:
     * @param string $address The address specified when the socket stream was created will be used unless an alternate address is specified in $address.
     * @return int|false Returns a result code, as an integer, or false on failure.
     */
    function stream_socket_sendto($socket, string $data, int $flags = 0, string $address = ''): int|false {}
    /**
     * Turns encryption on/off on an already connected socket
     *
     * @param mixed $stream The stream resource.
     * @param bool $enable Enable/disable cryptography on the stream.
     * @param ?int $crypto_method Setup encryption on the stream. Valid methods are
     * @param mixed $session_stream Seed the stream with settings from $session_stream.
     * @return int|bool Returns true on success, false if negotiation has failed or 0 if there isn't enough data and you should try again (only for non-blocking sockets).
     */
    function stream_socket_enable_crypto($stream, bool $enable, ?int $crypto_method = null, $session_stream = null): int|bool {}
    /**
     * Shutdown a full-duplex connection
     *
     * @param mixed $stream An open stream (opened with stream_socket_client(), for example)
     * @param int $mode One of the following constants: STREAM_SHUT_RD (disable further receptions), STREAM_SHUT_WR (disable further transmissions) or STREAM_SHUT_RDWR (disable further receptions and transmissions).
     * @return bool Returns true on success or false on failure.
     */
    function stream_socket_shutdown($stream, int $mode): bool {}
    /**
     * Creates a pair of connected, indistinguishable socket streams
     *
     * @param int $domain The protocol family to be used: STREAM_PF_INET, STREAM_PF_INET6 or STREAM_PF_UNIX
     * @param int $type The type of communication to be used: STREAM_SOCK_DGRAM, STREAM_SOCK_RAW, STREAM_SOCK_RDM, STREAM_SOCK_SEQPACKET or STREAM_SOCK_STREAM
     * @param int $protocol The protocol to be used: STREAM_IPPROTO_ICMP, STREAM_IPPROTO_IP, STREAM_IPPROTO_RAW, STREAM_IPPROTO_TCP or STREAM_IPPROTO_UDP
     * @return array|false Returns an array with the two socket resources on success, or false on failure.
     */
    function stream_socket_pair(int $domain, int $type, int $protocol): array|false {}
    /**
     * Copies data from one stream to another
     *
     * @param mixed $from The source stream
     * @param mixed $to The destination stream
     * @param ?int $length Maximum bytes to copy. By default all bytes left are copied.
     * @param int $offset If greater than 0, the position in $from, counted from the start of the stream, at which to start copying: $from is first moved to that position, as with fseek() and SEEK_SET. If 0 (the default) or negative, no seek is performed and copying starts at the current position in $from.
     * @return int|false Returns the total count of bytes copied, or false on failure.
     */
    function stream_copy_to_stream($from, $to, ?int $length = null, int $offset = 0): int|false {}
    /**
     * Reads remainder of a stream into a string
     *
     * @param mixed $stream A stream resource (e.g. returned from fopen())
     * @param ?int $length The maximum bytes to read. Defaults to null (read all the remaining buffer).
     * @param int $offset Seek to the specified offset before reading. If this number is negative, no seeking will occur and reading will start from the current position.
     * @return string|false Returns a string or false on failure.
     */
    function stream_get_contents($stream, ?int $length = null, int $offset = -1): string|false {}
    /**
     * Tells whether the stream supports locking
     *
     * @param mixed $stream The stream to check.
     * @return bool Returns true on success or false on failure.
     */
    function stream_supports_lock($stream): bool {}
    /**
     * Sets write file buffering on the given stream
     *
     * @param mixed $stream The file pointer.
     * @param int $size A value of 0 disables write buffering, while a non-zero value requests full buffering with the given size in bytes. Support for write buffering and the interpretation of the requested size depend on the stream.
     * @return int Returns 0 on success, or another value if the request cannot be honored.
     */
    function stream_set_write_buffer($stream, int $size): int {}
    /**
     * stream_set_write_buffer()
     */
    function set_file_buffer($stream, int $size): int {}
    /**
     * Set read file buffering on the given stream
     *
     * @param mixed $stream The file pointer.
     * @param int $size A value of 0 disables read buffering, while a non-zero value enables it. For streams using PHP's built-in read buffering, the buffer size is determined by the stream's chunk size, which can be changed with stream_set_chunk_size().
     * @return int Returns 0 on success, or another value if the request cannot be honored.
     */
    function stream_set_read_buffer($stream, int $size): int {}
    /**
     * Set blocking/non-blocking mode on a stream
     *
     * @param mixed $stream The stream.
     * @param bool $enable If $enable is false, the given stream will be switched to non-blocking mode, and if true, it will be switched to blocking mode. This affects calls like fgets() and fread() that read from the stream. In non-blocking mode an fgets() call will always return right away while in blocking mode it will wait for data to become available on the stream.
     * @return bool Returns true on success or false on failure.
     */
    function stream_set_blocking($stream, bool $enable): bool {}
    /**
     * stream_set_blocking()
     */
    function socket_set_blocking($stream, bool $enable): bool {}
    /**
     * Retrieves header/meta data from streams/file pointers
     *
     * @param mixed $stream The stream can be any stream created by fopen(), fsockopen() pfsockopen() and stream_socket_client().
     * @return array The result array contains the following items:
     */
    function stream_get_meta_data($stream): array {}
    /**
     * stream_get_meta_data()
     */
    function socket_get_status($stream): array {}
    /**
     * Gets line from stream resource up to a given delimiter
     *
     * @param mixed $stream A valid file handle.
     * @param int $length The maximum number of bytes to read from the handle. Negative values are not supported. Zero (0) means the default socket chunk size, i.e. 8192 bytes.
     * @param string $ending An optional string delimiter.
     * @return string|false Returns a string of up to $length bytes read from the file pointed to by $stream, or false on failure.
     */
    function stream_get_line($stream, int $length, string $ending = ''): string|false {}
    /**
     * Resolve filename against the include path
     *
     * @param string $filename The filename to resolve.
     * @return string|false Returns a string containing the resolved absolute filename, or false on failure.
     */
    function stream_resolve_include_path(string $filename): string|false {}
    /**
     * Retrieve list of registered streams
     *
     * @return array Returns an indexed array containing the name of all stream wrappers available on the running system.
     */
    function stream_get_wrappers(): array {}
    /**
     * Retrieve list of registered socket transports
     *
     * @return array Returns an indexed array of socket transports names.
     */
    function stream_get_transports(): array {}
    /**
     * Checks if a stream is a local stream
     *
     * @param mixed $stream The stream resource or URL to check.
     * @return bool Returns true on success or false on failure.
     */
    function stream_is_local($stream): bool {}
    /**
     * Check if a stream is a TTY
     *
     * @return bool Returns true on success or false on failure.
     */
    function stream_isatty($stream): bool {}
    /**
     * Set the stream chunk size
     *
     * @param mixed $stream The target stream.
     * @param int $size The desired new chunk size.
     * @return int Returns the previous chunk size on success.
     */
    function stream_set_chunk_size($stream, int $size): int {}
    /**
     * Set timeout period on a stream
     *
     * @param mixed $stream The target stream.
     * @param int $seconds The seconds part of the timeout to be set.
     * @param int $microseconds The microseconds part of the timeout to be set.
     * @return bool Returns true on success or false on failure.
     */
    function stream_set_timeout($stream, int $seconds, int $microseconds = 0): bool {}
    /**
     * stream_set_timeout()
     *
     * @deprecated
     */
    function socket_set_timeout($stream, int $seconds, int $microseconds = 0): bool {}
    /**
     * Get the type of a variable
     *
     * @param mixed $value The variable being type checked.
     * @return string Possible values for the returned string are:
     */
    function gettype(mixed $value): string {}
    /**
     * Gets the type name of a variable in a way that is suitable for debugging
     *
     * @param mixed $value The variable being type checked.
     * @return string Possible values for the returned string are:
     */
    function get_debug_type(mixed $value): string {}
    /**
     * Set the type of a variable
     *
     * @param mixed $var The variable being converted.
     * @param string $type Possibles values of $type are:
     * @return bool Always returns true.
     */
    function settype(mixed &$var, string $type): bool {}
    /**
     * Get the integer value of a variable
     *
     * @param mixed $value The scalar value being converted to an integer
     * @param int $base The base for the conversion
     * @return int The integer value of $value on success, or 0 on failure. Empty arrays return 0, non-empty arrays return 1.
     */
    function intval(mixed $value, int $base = 10): int {}
    /**
     * Get float value of a variable
     *
     * @param mixed $value May be any scalar type. floatval() should not be used on objects, as doing so will emit an E_WARNING level error and return 1.
     * @return float The float value of the given variable. Empty arrays return 0, non-empty arrays return 1.
     */
    function floatval(mixed $value): float {}
    /**
     * floatval()
     */
    function doubleval(mixed $value): float {}
    /**
     * Get the boolean value of a variable
     *
     * @param mixed $value The scalar value being converted to a bool.
     * @return bool The bool value of $value.
     */
    function boolval(mixed $value): bool {}
    /**
     * Get string value of a variable
     *
     * @param mixed $value The variable that is being converted to a string.
     * @return string The string value of $value.
     */
    function strval(mixed $value): string {}
    /**
     * Finds whether a variable is null
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is null, false otherwise.
     */
    function is_null(mixed $value): bool {}
    /**
     * Finds whether a variable is a resource
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is a resource, false otherwise.
     */
    function is_resource(mixed $value): bool {}
    /**
     * Finds out whether a variable is a boolean
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is a bool, false otherwise.
     */
    function is_bool(mixed $value): bool {}
    /**
     * Find whether the type of a variable is integer
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is an int, false otherwise.
     */
    function is_int(mixed $value): bool {}
    /**
     * is_int()
     */
    function is_integer(mixed $value): bool {}
    /**
     * is_int()
     */
    function is_long(mixed $value): bool {}
    /**
     * Finds whether the type of a variable is float
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is a float, false otherwise.
     */
    function is_float(mixed $value): bool {}
    /**
     * is_float()
     */
    function is_double(mixed $value): bool {}
    /**
     * Finds whether a variable is a number or a numeric string
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is a number or a numeric string, false otherwise.
     */
    function is_numeric(mixed $value): bool {}
    /**
     * Find whether the type of a variable is string
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is of type string, false otherwise.
     */
    function is_string(mixed $value): bool {}
    /**
     * Finds whether a variable is an array
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is an array, false otherwise.
     */
    function is_array(mixed $value): bool {}
    /**
     * Finds whether a variable is an object
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is an object, false otherwise.
     */
    function is_object(mixed $value): bool {}
    /**
     * Finds whether a variable is a scalar
     *
     * @param mixed $value The variable being evaluated.
     * @return bool Returns true if $value is a scalar, false otherwise.
     */
    function is_scalar(mixed $value): bool {}
    /**
     * Verify that a value can be called as a function from the current scope
     *
     * @param mixed $value The value to be checked.
     * @param bool $syntax_only If set to true the function only verifies that $value might be a function or method. It will reject any values that are not invokable objects, Closure, strings, or arrays that do not have a valid structure to be used as a callback. A valid callable array has 2 entries, the first of which is an object or a string, and the second a string.
     * @param mixed $callable_name Receives the "callable name", e.g. "SomeClass::someMethod". Note, however, that despite the implication that SomeClass::someMethod() is a callable static method, this is not the case.
     * @return bool Returns true if $value is callable, false otherwise.
     */
    function is_callable(mixed $value, bool $syntax_only = false, &$callable_name = null): bool {}
    /**
     * Verify that the contents of a variable is an iterable value
     *
     * @param mixed $value The value to check
     * @return bool Returns true if $value is iterable, false otherwise.
     */
    function is_iterable(mixed $value): bool {}
    /**
     * Verify that the contents of a variable is a countable value
     *
     * @param mixed $value The value to check
     * @return bool Returns true if $value is countable, false otherwise.
     */
    function is_countable(mixed $value): bool {}
    /**
     * Generate a time-based identifier
     *
     * @param string $prefix Can be useful, for instance, if you generate identifiers simultaneously on several hosts that could generate the same identifier at the same microsecond. (This can happen even on a single host if the system clock is moved backwards, such as by an NTP adjustment.)
     * @param bool $more_entropy If set to true, uniqid() will add additional entropy (using the combined linear congruential generator) at the end of the return value, which increases the likelihood that the result will be unique.
     * @return string Returns timestamp based identifier as a string.
     */
    function uniqid(string $prefix = '', bool $more_entropy = false): string {}
    /**
     * Parse a URL and return its components
     *
     * @param string $url The URL to parse.
     * @param int $component Specify one of PHP_URL_SCHEME, PHP_URL_HOST, PHP_URL_PORT, PHP_URL_USER, PHP_URL_PASS, PHP_URL_PATH, PHP_URL_QUERY or PHP_URL_FRAGMENT to retrieve just a specific URL component as a string (except when PHP_URL_PORT is given, in which case the return value will be an int).
     * @return array|string|int|false|null On seriously malformed URLs, parse_url() may return false.
     */
    function parse_url(string $url, int $component = -1): array|string|int|false|null {}
    /**
     * URL-encodes string
     *
     * @param string $string The string to be encoded.
     * @return string Returns a string in which all non-alphanumeric characters except -_. have been replaced with a percent (%) sign followed by two hex digits and spaces encoded as plus (+) signs. It is encoded the same way that the posted data from a WWW form is encoded, that is the same way as in application/x-www-form-urlencoded media type. This differs from the RFC 3986 encoding (see rawurlencode()) in that for historical reasons, spaces are encoded as plus (+) signs.
     */
    function urlencode(string $string): string {}
    /**
     * Decodes URL-encoded string
     *
     * @param string $string The string to be decoded.
     * @return string Returns the decoded string.
     */
    function urldecode(string $string): string {}
    /**
     * URL-encode according to RFC 3986
     *
     * @param string $string The URL to be encoded.
     * @return string Returns a string in which all non-alphanumeric characters except -_.~ have been replaced with a percent (%) sign followed by two hex digits. This is the encoding described in RFC 3986 for protecting literal characters from being interpreted as special URL delimiters, and for protecting URLs from being mangled by transmission media with character conversions (like some email systems).
     */
    function rawurlencode(string $string): string {}
    /**
     * Decode URL-encoded strings
     *
     * @param string $string The URL to be decoded.
     * @return string Returns the decoded URL, as a string.
     */
    function rawurldecode(string $string): string {}
    /**
     * Fetches all the headers sent by the server in response to an HTTP request
     *
     * @param string $url The target URL.
     * @param bool $associative If the optional $associative parameter is set to true, get_headers() parses the response and sets the array's keys.
     * @param mixed $context A valid context resource created with stream_context_create(), or null to use the default context.
     * @return array|false Returns an indexed or associative array with the headers, or false on failure.
     */
    function get_headers(string $url, bool $associative = false, $context = null): array|false {}
    /**
     * Returns a bucket object from the brigade to operate on
     *
     * @param mixed $brigade The brigade to return a bucket object from.
     * @return ?\StreamBucket Returns a bucket object or null.
     */
    function stream_bucket_make_writeable($brigade): ?\StreamBucket {}
    /**
     * Prepend bucket to brigade
     *
     * @param mixed $brigade $brigade is a resource pointing to a bucket brigade which contains one or more bucket objects.
     * @param \StreamBucket $bucket A bucket object.
     */
    function stream_bucket_prepend($brigade, \StreamBucket $bucket): void {}
    /**
     * Append bucket to brigade
     */
    function stream_bucket_append($brigade, \StreamBucket $bucket): void {}
    /**
     * Create a new bucket for use on the current stream
     */
    function stream_bucket_new($stream, string $buffer): \StreamBucket {}
    /**
     * Retrieve list of registered filters
     *
     * @return array Returns an indexed array containing the name of all stream filters available.
     */
    function stream_get_filters(): array {}
    /**
     * Register a user defined stream filter
     *
     * @param string $filter_name The filter name to be registered.
     * @param string $class To implement a filter, you need to define a class as an extension of php_user_filter with a number of member functions. When performing read/write operations on the stream to which your filter is attached, PHP will pass the data through your filter (and any other filters attached to that stream) so that the data may be modified as desired. You must implement the methods exactly as described in php_user_filter - doing otherwise will lead to undefined behaviour.
     * @return bool Returns true on success or false on failure.
     */
    function stream_filter_register(string $filter_name, string $class): bool {}
    /**
     * Uuencode a string
     *
     * @param string $string The data to be encoded.
     * @return string Returns the uuencoded data.
     */
    function convert_uuencode(string $string): string {}
    /**
     * Decode a uuencoded string
     *
     * @param string $string The uuencoded data.
     * @return string|false Returns the decoded data as a string or false on failure.
     */
    function convert_uudecode(string $string): string|false {}
    /**
     * Dumps information about a variable
     *
     * @param mixed $value The expression to dump.
     * @param mixed ...$values Further expressions to dump.
     */
    function var_dump(mixed $value, mixed ...$values): void {}
    /**
     * Outputs or returns a parsable string representation of a variable
     *
     * @param mixed $value The variable you want to export.
     * @param bool $return If used and set to true, var_export() will return the variable representation instead of outputting it.
     * @return ?string Returns the variable representation when the $return parameter is used and evaluates to true. Otherwise, this function will return null.
     */
    function var_export(mixed $value, bool $return = false): ?string {}
    /**
     * Dumps a string representation of an internal zval structure to output
     *
     * @param mixed $value The variable or value to dump.
     * @param mixed ...$values Further variables or values to dump.
     */
    function debug_zval_dump(mixed $value, mixed ...$values): void {}
    /**
     * Generates a storable representation of a value
     *
     * @param mixed $value The value to be serialized. serialize() handles all types, except the resource-type and some objects (see note below). You can even serialize() arrays that contain references to itself. Circular references inside the array/object you are serializing will also be stored. Any other reference will be lost.
     * @return string Returns a string containing a byte-stream representation of $value that can be stored anywhere.
     */
    function serialize(mixed $value): string {}
    /**
     * Creates a PHP value from a stored representation
     *
     * @param string $data The serialized string.
     * @param array $options Any options to be provided to unserialize(), as an associative array.
     * @return mixed The converted value is returned, and can be a bool, int, float, string, array or object.
     */
    function unserialize(string $data, array $options = []): mixed {}
    /**
     * Returns the amount of memory allocated to the PHP script, or reserved from the system by PHP's memory manager
     *
     * @param bool $real_usage Set this to true to get the total amount of memory that PHP's memory manager has reserved from the system, including pages that are not currently in use. This is the value that memory_limit is enforced against. It is not the amount of memory the operating system has given to the PHP process, which is typically much larger.
     * @return int Returns the memory amount in bytes.
     */
    function memory_get_usage(bool $real_usage = false): int {}
    /**
     * Returns the peak of memory allocated by PHP
     *
     * @param bool $real_usage Set this to true to get the real size of memory allocated from system. If not set or false only the memory used by emalloc() is reported.
     * @return int Returns the memory peak in bytes.
     */
    function memory_get_peak_usage(bool $real_usage = false): int {}
    /**
     * Reset the peak memory usage
     */
    function memory_reset_peak_usage(): void {}
    /**
     * Compares two "PHP-standardized" version number strings
     *
     * @param string $version1 First version number.
     * @param string $version2 Second version number.
     * @param ?string $operator An optional operator. The possible operators are: <, lt, <=, le, >, gt, >=, ge, ==, =, eq, !=, <>, ne respectively.
     * @return int|bool By default, version_compare() returns -1 if the first version is lower than the second, 0 if they are equal, and 1 if the second is lower.
     */
    function version_compare(string $version1, string $version2, ?string $operator = null): int|bool {}
    /**
     * Loads a PHP extension at runtime
     *
     * @param string $extension_filename This parameter is only the filename of the extension to load which also depends on your platform. For example, the sockets extension (if compiled as a shared module, not the default!) would be called sockets.so on Unix platforms whereas it is called php_sockets.dll on the Windows platform.
     * @return bool Returns true on success or false on failure. If the functionality of loading modules is not available or has been disabled (by setting enable_dl off in ) an E_WARNING is emitted and false is returned. If dl() fails because the specified library couldn't be loaded, in addition to false an E_WARNING message is emitted.
     */
    function dl(string $extension_filename): bool {}
    /**
     * Sets the process title
     *
     * @param string $title The new title.
     * @return bool Returns true on success or false on failure.
     */
    function cli_set_process_title(string $title): bool {}
    /**
     * Returns the current process title
     *
     * @return ?string Return a string with the current process title or null on error.
     */
    function cli_get_process_title(): ?string {}
    /**
     * Created by unserialize() when trying to unserialize an undefined class or a class that is not listed in the allowed_classes of unserialize()'s $options array.
     */
    final class __PHP_Incomplete_Class {}
    /**
     * AssertionError is thrown when an assertion made via assert() fails.
     */
    class AssertionError extends \Error {}
    /**
     * The RoundingMode enum is used to specify how rounding should be performed for round(), bcround(), and BcMath\Number::round().
     */
    enum RoundingMode
    {
        /**
         * Round to the nearest integer. If the decimal part is 5, round to the integer with the larger absolute value.
         */
        case HalfAwayFromZero;
        /**
         * Round to the nearest integer. If the decimal part is 5, round to the integer with the smaller absolute value.
         */
        case HalfTowardsZero;
        /**
         * Round to the nearest integer. If the decimal part is 5, round to the even integer.
         */
        case HalfEven;
        /**
         * Round to the nearest integer. If the decimal part is 5, round to the odd integer.
         */
        case HalfOdd;
        /**
         * Round to the nearest integer with a smaller or equal absolute value.
         */
        case TowardsZero;
        /**
         * Round to the nearest integer with a greater or equal absolute value.
         */
        case AwayFromZero;
        /**
         * Round to the largest integer that is smaller or equal.
         */
        case NegativeInfinity;
        /**
         * Round to the smallest integer that is greater or equal.
         */
        case PositiveInfinity;
        /**
         * Generates a list of cases on an enum
         *
         * @return array An array of all defined cases of this enumeration, in order of declaration.
         */
        public static function cases(): array {}
    }
    /**
     * Children of this class are passed to stream_filter_register(). Note that the __construct method is not called; instead, php_user_filter::onCreate() should be used for initialization.
     */
    class php_user_filter
    {
        /**
         * Name of the filter registered by stream_filter_append().
         */
        public string $filtername;
        /**
         * The parameters passed to stream_filter_append() or stream_filter_prepend() for this filter.
         */
        public mixed $params;
        /**
         * The stream being filtered.
         */
        public $stream;
        /**
         * Called when applying the filter
         *
         * @param mixed $in $in is a resource pointing to a bucket brigade which contains one or more bucket objects containing data to be filtered.
         * @param mixed $out $out is a resource pointing to a second bucket brigade into which your modified buckets should be placed.
         * @param mixed $consumed $consumed, which must always be declared by reference, should be incremented by the length of the data which your filter reads in and alters. In most cases this means you will increment $consumed by $bucket->datalen for each $bucket.
         * @param bool $closing If the stream is in the process of closing (and therefore this is the last pass through the filterchain), the $closing parameter will be set to true.
         * @return int The filter() method must return one of three values upon completion.
         */
        public function filter($in, $out, &$consumed, bool $closing): int {}
        /**
         * Called when creating the filter
         *
         * @return bool Your implementation of this method should return false on failure, or true on success.
         */
        public function onCreate(): bool {}
        /**
         * Called when closing the filter
         */
        public function onClose(): void {}
    }
    /**
     * A stream bucket is a chunk of a stream which can be extracted from bucket brigades.
     */
    final class StreamBucket
    {
        /**
         * A userfilter.bucket resource.
         */
        public $bucket;
        /**
         * The current string in the bucket.
         */
        public string $data;
        /**
         * The length of the string in the bucket. Deprecated as of PHP 8.4 in favor of StreamBucket::$dataLength.
         */
        public int $datalen;
        /**
         * The length of the string in the bucket.
         */
        public int $dataLength;
    }
    /**
     * Instances of Directory are created by calling the dir() function, not by the new operator.
     */
    final class Directory
    {
        /**
         * The directory that was opened.
         */
        public readonly string $path;
        /**
         * Can be used with other directory functions such as readdir(), rewinddir() and closedir().
         */
        public readonly mixed $handle;
        /**
         * Close directory handle
         */
        public function close(): void {}
        /**
         * Rewind directory handle
         */
        public function rewind(): void {}
        /**
         * Read entry from directory handle
         */
        public function read(): string|false {}
    }
}
