<?php

// Declarations of PHP's `date` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Atom (example: 2005-08-15T15:52:01+00:00); compatible with ISO-8601, RFC 3339, and XML Schema
     */
    const DATE_ATOM = 'Y-m-d\\TH:i:sP';
    /**
     * HTTP Cookies (example: Monday, 15-Aug-2005 15:52:01 UTC)
     */
    const DATE_COOKIE = 'l, d-M-Y H:i:s T';
    /**
     * ISO-8601-like (example: 2005-08-15T15:52:01+0000)
     */
    const DATE_ISO8601 = 'Y-m-d\\TH:i:sO';
    /**
     * ISO-8601 Expanded (example: +10191-07-26T08:59:52+01:00)
     */
    const DATE_ISO8601_EXPANDED = 'X-m-d\\TH:i:sP';
    /**
     * RFC 822 (example: Mon, 15 Aug 05 15:52:01 +0000)
     */
    const DATE_RFC822 = 'D, d M y H:i:s O';
    /**
     * RFC 850 (example: Monday, 15-Aug-05 15:52:01 UTC)
     */
    const DATE_RFC850 = 'l, d-M-y H:i:s T';
    /**
     * RFC 1036 (example: Mon, 15 Aug 05 15:52:01 +0000)
     */
    const DATE_RFC1036 = 'D, d M y H:i:s O';
    /**
     * RFC 1123 (example: Mon, 15 Aug 2005 15:52:01 +0000)
     */
    const DATE_RFC1123 = 'D, d M Y H:i:s O';
    /**
     * RFC 7231 (as of PHP 7.0.19 and 7.1.5) (example: Sat, 30 Apr 2016 17:52:13 GMT)
     *
     * @deprecated
     */
    const DATE_RFC7231 = 'D, d M Y H:i:s \\G\\M\\T';
    /**
     * RFC 2822 (example: Mon, 15 Aug 2005 15:52:01 +0000)
     */
    const DATE_RFC2822 = 'D, d M Y H:i:s O';
    /**
     * Same as DATE_ATOM.
     */
    const DATE_RFC3339 = 'Y-m-d\\TH:i:sP';
    /**
     * RFC 3339 EXTENDED format (example: 2005-08-15T15:52:01.000+00:00)
     */
    const DATE_RFC3339_EXTENDED = 'Y-m-d\\TH:i:s.vP';
    /**
     * RSS (example: Mon, 15 Aug 2005 15:52:01 +0000). DATE_RFC1123.
     */
    const DATE_RSS = 'D, d M Y H:i:s O';
    /**
     * World Wide Web Consortium (example: 2005-08-15T15:52:01+00:00). DATE_RFC3339.
     */
    const DATE_W3C = 'Y-m-d\\TH:i:sP';
    /**
     * Timestamp
     *
     * @deprecated
     */
    const SUNFUNCS_RET_TIMESTAMP = 0;
    /**
     * Hours:minutes (example: 08:02)
     *
     * @deprecated
     */
    const SUNFUNCS_RET_STRING = 1;
    /**
     * Hours as floating point number (example 8.75)
     *
     * @deprecated
     */
    const SUNFUNCS_RET_DOUBLE = 2;
    /**
     * Parse about any English textual datetime description into a Unix timestamp
     *
     * @param string $datetime A date/time string. Valid formats are explained in Date and Time Formats.
     * @param ?int $baseTimestamp The timestamp which is used as a base for the calculation of relative dates.
     * @return int|false Returns a timestamp on success, false otherwise.
     */
    function strtotime(string $datetime, ?int $baseTimestamp = null): int|false {}
    /**
     * Format a Unix timestamp
     *
     * @param string $format Format accepted by DateTimeInterface::format().
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @return string Returns a formatted date string.
     */
    function date(string $format, ?int $timestamp = null): string {}
    /**
     * Format a local time/date part as integer
     *
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @return int|false Returns an int on success, or false on failure.
     */
    function idate(string $format, ?int $timestamp = null): int|false {}
    /**
     * Format a GMT/UTC date/time
     *
     * @param string $format The format of the outputted date string. See the formatting options for the date() function.
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @return string Returns a formatted date string.
     */
    function gmdate(string $format, ?int $timestamp = null): string {}
    /**
     * Get Unix timestamp for a date
     *
     * @param int $hour The number of the hour relative to the start of the day determined by $month, $day and $year. Negative values reference the hour before midnight of the day in question. Values greater than 23 reference the appropriate hour in the following day(s).
     * @param ?int $minute The number of the minute relative to the start of the $hour. Negative values reference the minute in the previous hour. Values greater than 59 reference the appropriate minute in the following hour(s).
     * @param ?int $second The number of seconds relative to the start of the $minute. Negative values reference the second in the previous minute. Values greater than 59 reference the appropriate second in the following minute(s).
     * @param ?int $month The number of the month relative to the end of the previous year. Values 1 to 12 reference the normal calendar months of the year in question. Values less than 1 (including negative values) reference the months in the previous year in reverse order, so 0 is December, -1 is November, etc. Values greater than 12 reference the appropriate month in the following year(s).
     * @param ?int $day The number of the day relative to the end of the previous month. Values 1 to 28, 29, 30 or 31 (depending upon the month) reference the normal days in the relevant month. Values less than 1 (including negative values) reference the days in the previous month, so 0 is the last day of the previous month, -1 is the day before that, etc. Values greater than the number of days in the relevant month reference the appropriate day in the following month(s).
     * @param ?int $year The number of the year, may be a two or four digit value, with values between 0-69 mapping to 2000-2069 and 70-100 to 1970-2000. On systems where time_t is a 32bit signed integer, as most common today, the valid range for $year is somewhere between 1901 and 2038.
     * @return int|false mktime() returns the Unix timestamp of the arguments given, or false if the timestamp doesn't fit in a PHP integer.
     */
    function mktime(int $hour, ?int $minute = null, ?int $second = null, ?int $month = null, ?int $day = null, ?int $year = null): int|false {}
    /**
     * Get Unix timestamp for a GMT date
     *
     * @param int $hour The number of the hour relative to the start of the day determined by $month, $day and $year. Negative values reference the hour before midnight of the day in question. Values greater than 23 reference the appropriate hour in the following day(s).
     * @param ?int $minute The number of the minute relative to the start of the $hour. Negative values reference the minute in the previous hour. Values greater than 59 reference the appropriate minute in the following hour(s).
     * @param ?int $second The number of seconds relative to the start of the $minute. Negative values reference the second in the previous minute. Values greater than 59 reference the appropriate second in the following minute(s).
     * @param ?int $month The number of the month relative to the end of the previous year. Values 1 to 12 reference the normal calendar months of the year in question. Values less than 1 (including negative values) reference the months in the previous year in reverse order, so 0 is December, -1 is November, etc. Values greater than 12 reference the appropriate month in the following year(s).
     * @param ?int $day The number of the day relative to the end of the previous month. Values 1 to 28, 29, 30 or 31 (depending upon the month) reference the normal days in the relevant month. Values less than 1 (including negative values) reference the days in the previous month, so 0 is the last day of the previous month, -1 is the day before that, etc. Values greater than the number of days in the relevant month reference the appropriate day in the following month(s).
     * @param ?int $year The year
     * @return int|false Returns a int Unix timestamp on success, or false if the timestamp doesn't fit in a PHP integer.
     */
    function gmmktime(int $hour, ?int $minute = null, ?int $second = null, ?int $month = null, ?int $day = null, ?int $year = null): int|false {}
    /**
     * Validate a Gregorian date
     *
     * @param int $month The month is between 1 and 12 inclusive.
     * @param int $day The day is within the allowed number of days for the given $month. Leap $years are taken into consideration.
     * @param int $year The year is between 1 and 32767 inclusive.
     * @return bool Returns true if the date given is valid; otherwise returns false.
     */
    function checkdate(int $month, int $day, int $year): bool {}
    /**
     * Format a local time/date according to locale settings
     *
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @return string|false Returns a string formatted according $format using the given $timestamp or the current local time if no timestamp is given. Month and weekday names and other language-dependent strings respect the current locale set with setlocale(). The function returns false if $format is empty, contains unsupported conversion specifiers, or if the length of the returned string would be greater than 4095.
     * @deprecated
     */
    function strftime(string $format, ?int $timestamp = null): string|false {}
    /**
     * Format a GMT/UTC time/date according to locale settings
     *
     * @param string $format See description in strftime().
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @return string|false Returns a string formatted according to the given format string using the given $timestamp or the current local time if no timestamp is given. Month and weekday names and other language dependent strings respect the current locale set with setlocale(). On failure, false is returned.
     * @deprecated
     */
    function gmstrftime(string $format, ?int $timestamp = null): string|false {}
    /**
     * Return current Unix timestamp
     *
     * @return int Returns the current timestamp.
     */
    function time(): int {}
    /**
     * Get the local time
     *
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @param bool $associative Determines whether the function should return a regular, numerically indexed array, or an associative one.
     * @return array If $associative is set to false or not supplied then the array is returned as a regular, numerically indexed array. If $associative is set to true then localtime() returns an associative array containing the elements of the structure returned by the C function call to localtime. The keys of the associative array are as follows:
     */
    function localtime(?int $timestamp = null, bool $associative = false): array {}
    /**
     * Get date/time information
     *
     * @param ?int $timestamp The optional $timestamp parameter is an int Unix timestamp that defaults to the current local time if $timestamp is omitted or null. In other words, it defaults to the value of time().
     * @return array Returns an associative array of information related to the $timestamp. Elements from the returned associative array are as follows:
     */
    function getdate(?int $timestamp = null): array {}
    /**
     * create a new DateTime object
     *
     * @return \DateTime|false Returns a new DateTime instance or false on failure
     */
    function date_create(string $datetime = 'now', ?\DateTimeZone $timezone = null): \DateTime|false {}
    /**
     * Returns new DateTimeImmutable object
     *
     * @param string $datetime A date/time string. Valid formats are explained in Date and Time Formats.
     * @param ?\DateTimeZone $timezone A DateTimeZone object representing the timezone of $datetime.
     * @return \DateTimeImmutable|false Returns a new DateTimeImmutable instance.
     */
    function date_create_immutable(string $datetime = 'now', ?\DateTimeZone $timezone = null): \DateTimeImmutable|false {}
    /**
     * Parses a time string according to a specified format
     *
     * @return \DateTime|false Returns a new DateTime instance or false on failure.
     */
    function date_create_from_format(string $format, string $datetime, ?\DateTimeZone $timezone = null): \DateTime|false {}
    /**
     * Parses a time string according to a specified format
     *
     * @param string $format The format that the passed in string should be in. See the formatting options below. In most cases, the same letters as for the date() can be used.
     * @param string $datetime String representing the time.
     * @param ?\DateTimeZone $timezone A DateTimeZone object representing the desired time zone.
     * @return \DateTimeImmutable|false Returns a new DateTimeImmutable instance or false on failure.
     */
    function date_create_immutable_from_format(string $format, string $datetime, ?\DateTimeZone $timezone = null): \DateTimeImmutable|false {}
    /**
     * Returns associative array with detailed info about given date/time
     *
     * @param string $datetime Date/time in format accepted by DateTimeImmutable::__construct().
     * @return array Returns array with information about the parsed date/time.
     */
    function date_parse(string $datetime): array {}
    /**
     * Get info about given date formatted according to the specified format
     *
     * @param string $format Documentation on how the $format is used, please refer to the documentation of DateTimeImmutable::createFromFormat(). The same rules apply.
     * @param string $datetime String representing the date/time.
     * @return array Returns associative array with detailed info about given date/time.
     */
    function date_parse_from_format(string $format, string $datetime): array {}
    /**
     * DateTimeImmutable::getLastErrors()
     */
    function date_get_last_errors(): array|false {}
    /**
     * Returns date formatted according to given format
     *
     * @param \DateTimeInterface $object Procedural style only: A DateTime object returned by date_create()
     * @param string $format The format of the outputted date string. See the formatting options below. There are also several predefined date constants that may be used instead, so for example DATE_RSS contains the format string 'D, d M Y H:i:s'.
     * @return string Returns the formatted date string on success.
     */
    function date_format(\DateTimeInterface $object, string $format): string {}
    /**
     * Alters the timestamp
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param string $modifier A date/time string. Valid formats are explained in Date and Time Formats.
     * @return \DateTime|false Returns DateTime on success. Procedural style returns false on failure.
     */
    function date_modify(\DateTime $object, string $modifier): \DateTime|false {}
    /**
     * Modifies a DateTime object, with added amount of days, months, years, hours, minutes and seconds
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param \DateInterval $interval A DateInterval object
     * @return \DateTime Returns the modified DateTime object for method chaining.
     */
    function date_add(\DateTime $object, \DateInterval $interval): \DateTime {}
    /**
     * Subtracts an amount of days, months, years, hours, minutes and seconds from a DateTime object
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param \DateInterval $interval A DateInterval object
     * @return \DateTime Returns the modified DateTime object for method chaining.
     */
    function date_sub(\DateTime $object, \DateInterval $interval): \DateTime {}
    /**
     * Return time zone relative to given DateTime
     *
     * @param \DateTimeInterface $object Procedural style only: A DateTime object returned by date_create()
     * @return \DateTimeZone|false Returns a DateTimeZone object on success or false on failure.
     */
    function date_timezone_get(\DateTimeInterface $object): \DateTimeZone|false {}
    /**
     * Sets the time zone for the DateTime object
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param \DateTimeZone $timezone A DateTimeZone object representing the desired time zone.
     * @return \DateTime Returns the DateTime object for method chaining. The underlying point-in-time is not changed when calling this method.
     */
    function date_timezone_set(\DateTime $object, \DateTimeZone $timezone): \DateTime {}
    /**
     * Returns the timezone offset
     *
     * @param \DateTimeInterface $object Procedural style only: A DateTime object returned by date_create()
     * @return int Returns the timezone offset in seconds from UTC on success.
     */
    function date_offset_get(\DateTimeInterface $object): int {}
    /**
     * Returns the difference between two DateTime objects
     *
     * @param bool $absolute Should the interval be forced to be positive?
     * @return \DateInterval The DateInterval object represents the difference between the two dates.
     */
    function date_diff(\DateTimeInterface $baseObject, \DateTimeInterface $targetObject, bool $absolute = false): \DateInterval {}
    /**
     * Sets the time
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param int $hour Hour of the time.
     * @param int $minute Minute of the time.
     * @param int $second Second of the time.
     * @param int $microsecond Microsecond of the time.
     * @return \DateTime Returns the modified DateTime object for method chaining.
     */
    function date_time_set(\DateTime $object, int $hour, int $minute, int $second = 0, int $microsecond = 0): \DateTime {}
    /**
     * Sets the date
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param int $year Year of the date.
     * @param int $month Month of the date.
     * @param int $day Day of the date.
     * @return \DateTime Returns the modified DateTime object for method chaining.
     */
    function date_date_set(\DateTime $object, int $year, int $month, int $day): \DateTime {}
    /**
     * Sets the ISO date
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param int $year Year of the date.
     * @param int $week Week of the date.
     * @param int $dayOfWeek Offset from the first day of the week.
     * @return \DateTime Returns the modified DateTime object for method chaining.
     */
    function date_isodate_set(\DateTime $object, int $year, int $week, int $dayOfWeek = 1): \DateTime {}
    /**
     * Sets the date and time based on an Unix timestamp
     *
     * @param \DateTime $object Procedural style only: A DateTime object returned by date_create(). The function modifies this object.
     * @param int $timestamp Unix timestamp representing the date. Setting timestamps outside the range of int is possible by using DateTimeImmutable::modify() with the @ format.
     * @return \DateTime Returns the modified DateTime object for method chaining.
     */
    function date_timestamp_set(\DateTime $object, int $timestamp): \DateTime {}
    /**
     * Gets the Unix timestamp
     *
     * @return int Returns the Unix timestamp representing the date.
     */
    function date_timestamp_get(\DateTimeInterface $object): int {}
    /**
     * Creates new DateTimeZone object
     *
     * @param string $timezone One of the supported timezone names, an offset value (+0200), or a timezone abbreviation (BST).
     * @return \DateTimeZone|false Returns DateTimeZone on success. Procedural style returns false on failure.
     */
    function timezone_open(string $timezone): \DateTimeZone|false {}
    /**
     * Returns the name of the timezone
     *
     * @param \DateTimeZone $object The DateTimeZone for which to get a name.
     * @return string Depending on zone type, UTC offset (type 1), timezone abbreviation (type 2), and timezone identifiers as published in the IANA timezone database (type 3), the descriptor string to create a new DateTimeZone object with the same offset and/or rules. For example 02:00, CEST, or one of the timezone names in the list of timezones.
     */
    function timezone_name_get(\DateTimeZone $object): string {}
    /**
     * Returns a timezone name by guessing from abbreviation and UTC offset
     *
     * @param string $abbr Time zone abbreviation.
     * @param int $utcOffset Offset from GMT in seconds. Defaults to -1 which means that first found time zone corresponding to $abbr is returned. Otherwise exact offset is searched and only if not found then the first time zone with any offset is returned.
     * @param int $isDST Daylight saving time indicator. Defaults to -1, which means that whether the time zone has daylight saving or not is not taken into consideration when searching. If this is set to 1, then the $utcOffset is assumed to be an offset with daylight saving in effect; if 0, then $utcOffset is assumed to be an offset without daylight saving in effect. If $abbr doesn't exist then the time zone is searched solely by the $utcOffset and $isDST.
     * @return string|false Returns time zone name on success or false on failure.
     */
    function timezone_name_from_abbr(string $abbr, int $utcOffset = -1, int $isDST = -1): string|false {}
    /**
     * Returns the timezone offset from GMT
     *
     * @param \DateTimeZone $object Procedural style only: A DateTimeZone object returned by timezone_open()
     * @param \DateTimeInterface $datetime DateTime that contains the date/time to compute the offset from.
     * @return int Returns time zone offset in seconds.
     */
    function timezone_offset_get(\DateTimeZone $object, \DateTimeInterface $datetime): int {}
    /**
     * Returns all transitions for the timezone
     *
     * @param \DateTimeZone $object Procedural style only: A DateTimeZone object returned by timezone_open()
     * @param int $timestampBegin Begin timestamp.
     * @param int $timestampEnd End timestamp.
     * @return array|false Returns a numerically indexed array of transition arrays on success, or false on failure. DateTimeZone objects wrapping type 1 (UTC offsets) and type 2 (abbreviations) do not contain any transitions, and calling this method on them will return false.
     */
    function timezone_transitions_get(\DateTimeZone $object, int $timestampBegin = PHP_INT_MIN, int $timestampEnd = 2147483647): array|false {}
    /**
     * Returns location information for a timezone
     *
     * @param \DateTimeZone $object Procedural style only: A DateTimeZone object returned by timezone_open()
     * @return array|false Array containing location information about timezone or false on failure.
     */
    function timezone_location_get(\DateTimeZone $object): array|false {}
    /**
     * Returns a numerically indexed array containing all defined timezone identifiers
     *
     * @param int $timezoneGroup One of the DateTimeZone class constants (or a combination).
     * @param ?string $countryCode A two-letter (uppercase) ISO 3166-1 compatible country code.
     * @return array Returns the array of timezone identifiers. Only non-outdated items are returned. To get all, including outdated timezone identifiers, use the DateTimeZone::ALL_WITH_BC as value for $timezoneGroup.
     */
    function timezone_identifiers_list(int $timezoneGroup = \DateTimeZone::ALL, ?string $countryCode = null): array {}
    /**
     * Returns associative array containing dst, offset and the timezone name
     *
     * @return array Returns the array of timezone abbreviations.
     */
    function timezone_abbreviations_list(): array {}
    /**
     * Gets the version of the timezonedb
     *
     * @return string Returns a string in the format YYYY.increment, such as 2022.2.
     */
    function timezone_version_get(): string {}
    /**
     * DateInterval::createFromDateString()
     */
    function date_interval_create_from_date_string(string $datetime): \DateInterval|false {}
    /**
     * DateInterval::format()
     */
    function date_interval_format(\DateInterval $object, string $format): string {}
    /**
     * Sets the default timezone used by all date/time functions in a script
     *
     * @param string $timezoneId The timezone identifier, like UTC, Africa/Lagos, Asia/Hong_Kong, or Europe/Lisbon. The list of valid identifiers is available in the .
     * @return bool This function returns false if the $timezoneId isn't valid, or true otherwise.
     */
    function date_default_timezone_set(string $timezoneId): bool {}
    /**
     * Gets the default timezone used by all date/time functions in a script
     *
     * @return string Returns a string.
     */
    function date_default_timezone_get(): string {}
    /**
     * Returns time of sunrise for a given day and location
     *
     * @param int $timestamp The $timestamp of the day from which the sunrise time is taken.
     * @param ?float $latitude Defaults to North, pass in a negative value for South. See also: date.default_latitude
     * @param ?float $longitude Defaults to East, pass in a negative value for West. See also: date.default_longitude
     * @param ?float $zenith $zenith is the angle between the center of the sun and a line perpendicular to earth's surface. It defaults to date.sunrise_zenith
     * @param ?float $utcOffset Specified in hours. The $utcOffset is ignored, if $returnFormat is SUNFUNCS_RET_TIMESTAMP.
     * @return string|int|float|false Returns the sunrise time in a specified $returnFormat on success or false on failure. One potential reason for failure is that the sun does not rise at all, which happens inside the polar circles for part of the year.
     * @deprecated
     */
    function date_sunrise(int $timestamp, int $returnFormat = SUNFUNCS_RET_STRING, ?float $latitude = null, ?float $longitude = null, ?float $zenith = null, ?float $utcOffset = null): string|int|float|false {}
    /**
     * Returns time of sunset for a given day and location
     *
     * @param int $timestamp The $timestamp of the day from which the sunset time is taken.
     * @param ?float $latitude Defaults to North, pass in a negative value for South. See also: date.default_latitude
     * @param ?float $longitude Defaults to East, pass in a negative value for West. See also: date.default_longitude
     * @param ?float $zenith $zenith is the angle between the center of the sun and a line perpendicular to earth's surface. It defaults to date.sunset_zenith
     * @param ?float $utcOffset Specified in hours. The $utcOffset is ignored, if $returnFormat is SUNFUNCS_RET_TIMESTAMP.
     * @return string|int|float|false Returns the sunset time in a specified $returnFormat on success or false on failure. One potential reason for failure is that the sun does not set at all, which happens inside the polar circles for part of the year.
     * @deprecated
     */
    function date_sunset(int $timestamp, int $returnFormat = SUNFUNCS_RET_STRING, ?float $latitude = null, ?float $longitude = null, ?float $zenith = null, ?float $utcOffset = null): string|int|float|false {}
    /**
     * Returns an array with information about sunset/sunrise and twilight begin/end
     *
     * @param int $timestamp Unix timestamp.
     * @param float $latitude Latitude in degrees.
     * @param float $longitude Longitude in degrees.
     * @return array Returns an array whose structure is detailed in the following list:
     */
    function date_sun_info(int $timestamp, float $latitude, float $longitude): array {}
    /**
     * DateTimeInterface was created so that parameter, return, or property type declarations may accept either DateTimeImmutable or DateTime as a value. It is not possible to implement this interface with userland classes.
     */
    interface DateTimeInterface
    {
        /**
         * Atom (example: 2005-08-15T15:52:01+00:00); compatible with ISO-8601, RFC 3339, and XML Schema
         */
        public const string ATOM = 'Y-m-d\\TH:i:sP';
        /**
         * HTTP Cookies (example: Monday, 15-Aug-2005 15:52:01 UTC)
         */
        public const string COOKIE = 'l, d-M-Y H:i:s T';
        /**
         * ISO-8601-like (example: 2005-08-15T15:52:01+0000)
         */
        public const string ISO8601 = 'Y-m-d\\TH:i:sO';
        /**
         * ISO-8601 Expanded (example: +10191-07-26T08:59:52+01:00)
         */
        public const string ISO8601_EXPANDED = 'X-m-d\\TH:i:sP';
        /**
         * RFC 822 (example: Mon, 15 Aug 05 15:52:01 +0000)
         */
        public const string RFC822 = 'D, d M y H:i:s O';
        /**
         * RFC 850 (example: Monday, 15-Aug-05 15:52:01 UTC)
         */
        public const string RFC850 = 'l, d-M-y H:i:s T';
        /**
         * RFC 1036 (example: Mon, 15 Aug 05 15:52:01 +0000)
         */
        public const string RFC1036 = 'D, d M y H:i:s O';
        /**
         * RFC 1123 (example: Mon, 15 Aug 2005 15:52:01 +0000)
         */
        public const string RFC1123 = 'D, d M Y H:i:s O';
        /**
         * RFC 7231 (since PHP 7.0.19 and 7.1.5) (example: Sat, 30 Apr 2016 17:52:13 GMT)
         *
         * @deprecated
         */
        public const string RFC7231 = 'D, d M Y H:i:s \\G\\M\\T';
        /**
         * RFC 2822 (example: Mon, 15 Aug 2005 15:52:01 +0000)
         */
        public const string RFC2822 = 'D, d M Y H:i:s O';
        /**
         * Same as DATE_ATOM
         */
        public const string RFC3339 = 'Y-m-d\\TH:i:sP';
        /**
         * RFC 3339 EXTENDED format (example: 2005-08-15T15:52:01.000+00:00)
         */
        public const string RFC3339_EXTENDED = 'Y-m-d\\TH:i:s.vP';
        /**
         * RSS (example: Mon, 15 Aug 2005 15:52:01 +0000)
         */
        public const string RSS = 'D, d M Y H:i:s O';
        /**
         * World Wide Web Consortium (example: 2005-08-15T15:52:01+00:00)
         */
        public const string W3C = 'Y-m-d\\TH:i:sP';
        /**
         * Returns date formatted according to given format
         *
         * @param string $format The format of the outputted date string. See the formatting options below. There are also several predefined date constants that may be used instead, so for example DATE_RSS contains the format string 'D, d M Y H:i:s'.
         * @return string Returns the formatted date string on success.
         */
        public function format(string $format): string;
        /**
         * Return time zone relative to given DateTime
         *
         * @return \DateTimeZone|false Returns a DateTimeZone object on success or false on failure.
         */
        public function getTimezone(): \DateTimeZone|false;
        /**
         * Returns the timezone offset
         *
         * @return int Returns the timezone offset in seconds from UTC on success.
         */
        public function getOffset(): int;
        /**
         * Gets the Unix timestamp
         *
         * @return int Returns the Unix timestamp representing the date.
         */
        public function getTimestamp(): int;
        /**
         * Gets the microsecond part of the Unix timestamp
         *
         * @return int Returns the microsecond part of the Unix timestamp representing the date.
         */
        public function getMicrosecond(): int;
        /**
         * Returns the difference between two DateTime objects
         *
         * @param bool $absolute Should the interval be forced to be positive?
         * @return \DateInterval The DateInterval object represents the difference between the two dates.
         */
        public function diff(\DateTimeInterface $targetObject, bool $absolute = false): \DateInterval;
        /**
         * The __wakeup handler
         *
         * @deprecated
         */
        public function __wakeup(): void;
        /**
         * Serialize a DateTime
         *
         * @return array The serialized representation of the DateTime object.
         */
        public function __serialize(): array;
        /**
         * Unserialize an Datetime
         *
         * @param array $data The serialized DateTime.
         */
        public function __unserialize(array $data): void;
    }
    /**
     * Representation of date and time.
     */
    class DateTime implements \DateTimeInterface
    {
        /**
         * Returns new DateTime object
         *
         * @param string $datetime A date/time string. Valid formats are explained in Date and Time Formats.
         * @param ?\DateTimeZone $timezone A DateTimeZone object representing the timezone of $datetime.
         */
        public function __construct(string $datetime = 'now', ?\DateTimeZone $timezone = null) {}
        /**
         * Serialize a DateTime
         *
         * @return array The serialized representation of the DateTime object.
         */
        public function __serialize(): array {}
        /**
         * Unserialize an Datetime
         *
         * @param array $data The serialized DateTime.
         */
        public function __unserialize(array $data): void {}
        /**
         * The __wakeup handler
         *
         * @deprecated
         */
        public function __wakeup(): void {}
        /**
         * The __set_state handler
         *
         * @param array $array Initialization array.
         * @return \DateTime Returns a new instance of a DateTime object.
         */
        public static function __set_state(array $array): \DateTime {}
        /**
         * Returns new DateTime instance encapsulating the given DateTimeImmutable object
         *
         * @param \DateTimeImmutable $object The immutable DateTimeImmutable object that needs to be converted to a mutable version. This object is not modified, but instead a new DateTime instance is created containing the same date, time, and timezone information.
         * @return static Returns a new DateTime instance.
         */
        public static function createFromImmutable(\DateTimeImmutable $object): static {}
        /**
         * Returns new DateTime object encapsulating the given DateTimeInterface object
         *
         * @param \DateTimeInterface $object The DateTimeInterface object that needs to be converted to a mutable version. This object is not modified, but instead a new DateTime object is created containing the same date, time, and timezone information.
         * @return \DateTime Returns a new DateTime instance.
         */
        public static function createFromInterface(\DateTimeInterface $object): \DateTime {}
        /**
         * Parses a time string according to a specified format
         *
         * @return \DateTime|false Returns a new DateTime instance or false on failure.
         */
        public static function createFromFormat(string $format, string $datetime, ?\DateTimeZone $timezone = null): \DateTime|false {}
        /**
         * Creates an instance from a Unix timestamp
         *
         * @param int|float $timestamp Unix timestamp representing the date. A float value is also accepted which allows for microsecond precision.
         * @return static Returns a new DateTime instance.
         */
        public static function createFromTimestamp(int|float $timestamp): static {}
        /**
         * DateTimeImmutable::getLastErrors()
         */
        public static function getLastErrors(): array|false {}
        /**
         * Returns date formatted according to given format
         *
         * @param string $format The format of the outputted date string. See the formatting options below. There are also several predefined date constants that may be used instead, so for example DATE_RSS contains the format string 'D, d M Y H:i:s'.
         * @return string Returns the formatted date string on success.
         */
        public function format(string $format): string {}
        /**
         * Alters the timestamp
         *
         * @param string $modifier A date/time string. Valid formats are explained in Date and Time Formats.
         * @return \DateTime Returns DateTime on success. Procedural style returns false on failure.
         */
        public function modify(string $modifier): \DateTime {}
        /**
         * Modifies a DateTime object, with added amount of days, months, years, hours, minutes and seconds
         *
         * @param \DateInterval $interval A DateInterval object
         * @return \DateTime Returns the modified DateTime object for method chaining.
         */
        public function add(\DateInterval $interval): \DateTime {}
        /**
         * Subtracts an amount of days, months, years, hours, minutes and seconds from a DateTime object
         *
         * @param \DateInterval $interval A DateInterval object
         * @return \DateTime Returns the modified DateTime object for method chaining.
         */
        public function sub(\DateInterval $interval): \DateTime {}
        /**
         * Return time zone relative to given DateTime
         *
         * @return \DateTimeZone|false Returns a DateTimeZone object on success or false on failure.
         */
        public function getTimezone(): \DateTimeZone|false {}
        /**
         * Sets the time zone for the DateTime object
         *
         * @param \DateTimeZone $timezone A DateTimeZone object representing the desired time zone.
         * @return \DateTime Returns the DateTime object for method chaining. The underlying point-in-time is not changed when calling this method.
         */
        public function setTimezone(\DateTimeZone $timezone): \DateTime {}
        /**
         * Returns the timezone offset
         *
         * @return int Returns the timezone offset in seconds from UTC on success.
         */
        public function getOffset(): int {}
        /**
         * Gets the microsecond part of the Unix timestamp
         *
         * @return int Returns the microsecond part of the Unix timestamp representing the date.
         */
        public function getMicrosecond(): int {}
        /**
         * Sets the time
         *
         * @param int $hour Hour of the time.
         * @param int $minute Minute of the time.
         * @param int $second Second of the time.
         * @param int $microsecond Microsecond of the time.
         * @return \DateTime Returns the modified DateTime object for method chaining.
         */
        public function setTime(int $hour, int $minute, int $second = 0, int $microsecond = 0): \DateTime {}
        /**
         * Sets the date
         *
         * @param int $year Year of the date.
         * @param int $month Month of the date.
         * @param int $day Day of the date.
         * @return \DateTime Returns the modified DateTime object for method chaining.
         */
        public function setDate(int $year, int $month, int $day): \DateTime {}
        /**
         * Sets the ISO date
         *
         * @param int $year Year of the date.
         * @param int $week Week of the date.
         * @param int $dayOfWeek Offset from the first day of the week.
         * @return \DateTime Returns the modified DateTime object for method chaining.
         */
        public function setISODate(int $year, int $week, int $dayOfWeek = 1): \DateTime {}
        /**
         * Sets the date and time based on an Unix timestamp
         *
         * @param int $timestamp Unix timestamp representing the date. Setting timestamps outside the range of int is possible by using DateTimeImmutable::modify() with the @ format.
         * @return \DateTime Returns the modified DateTime object for method chaining.
         */
        public function setTimestamp(int $timestamp): \DateTime {}
        /**
         * Sets microsecond part of the time
         *
         * @param int $microsecond The microsecond value to set (0 to 999999).
         * @return static Returns the modified DateTime object for method chaining.
         */
        public function setMicrosecond(int $microsecond): static {}
        /**
         * Gets the Unix timestamp
         *
         * @return int Returns the Unix timestamp representing the date.
         */
        public function getTimestamp(): int {}
        /**
         * Returns the difference between two DateTime objects
         *
         * @param bool $absolute Should the interval be forced to be positive?
         * @return \DateInterval The DateInterval object represents the difference between the two dates.
         */
        public function diff(\DateTimeInterface $targetObject, bool $absolute = false): \DateInterval {}
    }
    /**
     * Representation of date and time.
     */
    class DateTimeImmutable implements \DateTimeInterface
    {
        /**
         * Returns new DateTimeImmutable object
         *
         * @param string $datetime A date/time string. Valid formats are explained in Date and Time Formats.
         * @param ?\DateTimeZone $timezone A DateTimeZone object representing the timezone of $datetime.
         */
        public function __construct(string $datetime = 'now', ?\DateTimeZone $timezone = null) {}
        /**
         * Serialize a DateTime
         *
         * @return array The serialized representation of the DateTime object.
         */
        public function __serialize(): array {}
        /**
         * Unserialize an Datetime
         *
         * @param array $data The serialized DateTime.
         */
        public function __unserialize(array $data): void {}
        /**
         * The __wakeup handler
         *
         * @deprecated
         */
        public function __wakeup(): void {}
        /**
         * The __set_state handler
         *
         * @param array $array Initialization array.
         * @return \DateTimeImmutable Returns a new instance of a DateTimeImmutable object.
         */
        public static function __set_state(array $array): \DateTimeImmutable {}
        /**
         * Parses a time string according to a specified format
         *
         * @param string $format The format that the passed in string should be in. See the formatting options below. In most cases, the same letters as for the date() can be used.
         * @param string $datetime String representing the time.
         * @param ?\DateTimeZone $timezone A DateTimeZone object representing the desired time zone.
         * @return \DateTimeImmutable|false Returns a new DateTimeImmutable instance or false on failure.
         */
        public static function createFromFormat(string $format, string $datetime, ?\DateTimeZone $timezone = null): \DateTimeImmutable|false {}
        /**
         * Creates an instance from a Unix timestamp
         *
         * @param int|float $timestamp Unix timestamp representing the date. A float value is also accepted which allows for microsecond precision.
         * @return static Returns a new DateTimeImmutable instance.
         */
        public static function createFromTimestamp(int|float $timestamp): static {}
        /**
         * Returns the warnings and errors
         *
         * @return array|false Returns array containing info about warnings and errors, or false if there are neither warnings nor errors.
         */
        public static function getLastErrors(): array|false {}
        /**
         * Returns date formatted according to given format
         *
         * @param string $format The format of the outputted date string. See the formatting options below. There are also several predefined date constants that may be used instead, so for example DATE_RSS contains the format string 'D, d M Y H:i:s'.
         * @return string Returns the formatted date string on success.
         */
        public function format(string $format): string {}
        /**
         * Return time zone relative to given DateTime
         *
         * @return \DateTimeZone|false Returns a DateTimeZone object on success or false on failure.
         */
        public function getTimezone(): \DateTimeZone|false {}
        /**
         * Returns the timezone offset
         *
         * @return int Returns the timezone offset in seconds from UTC on success.
         */
        public function getOffset(): int {}
        /**
         * Gets the Unix timestamp
         *
         * @return int Returns the Unix timestamp representing the date.
         */
        public function getTimestamp(): int {}
        /**
         * Gets the microsecond part of the Unix timestamp
         *
         * @return int Returns the microsecond part of the Unix timestamp representing the date.
         */
        public function getMicrosecond(): int {}
        /**
         * Returns the difference between two DateTime objects
         *
         * @param bool $absolute Should the interval be forced to be positive?
         * @return \DateInterval The DateInterval object represents the difference between the two dates.
         */
        public function diff(\DateTimeInterface $targetObject, bool $absolute = false): \DateInterval {}
        /**
         * Creates a new object with modified timestamp
         *
         * @param string $modifier A date/time string. Valid formats are explained in Date and Time Formats.
         * @return \DateTimeImmutable Returns DateTimeImmutable on success. Procedural style returns false on failure.
         */
        public function modify(string $modifier): \DateTimeImmutable {}
        /**
         * Returns a new object, with added amount of days, months, years, hours, minutes and seconds
         *
         * @param \DateInterval $interval A DateInterval object
         * @return \DateTimeImmutable Returns a new DateTimeImmutable object with the modified data.
         */
        public function add(\DateInterval $interval): \DateTimeImmutable {}
        /**
         * Subtracts an amount of days, months, years, hours, minutes and seconds
         *
         * @param \DateInterval $interval A DateInterval object
         * @return \DateTimeImmutable Returns a new DateTimeImmutable object with the modified data.
         */
        public function sub(\DateInterval $interval): \DateTimeImmutable {}
        /**
         * Sets the time zone
         *
         * @param \DateTimeZone $timezone A DateTimeZone object representing the desired time zone.
         * @return \DateTimeImmutable Returns a new modified DateTimeImmutable object for method chaining. The underlying point-in-time is not changed when calling this method.
         */
        public function setTimezone(\DateTimeZone $timezone): \DateTimeImmutable {}
        /**
         * Sets the time
         *
         * @param int $hour Hour of the time.
         * @param int $minute Minute of the time.
         * @param int $second Second of the time.
         * @param int $microsecond Microsecond of the time.
         * @return \DateTimeImmutable Returns a new DateTimeImmutable object with the modified data.
         */
        public function setTime(int $hour, int $minute, int $second = 0, int $microsecond = 0): \DateTimeImmutable {}
        /**
         * Sets the date
         *
         * @param int $year Year of the date.
         * @param int $month Month of the date.
         * @param int $day Day of the date.
         * @return \DateTimeImmutable Returns a new DateTimeImmutable object with the modified data.
         */
        public function setDate(int $year, int $month, int $day): \DateTimeImmutable {}
        /**
         * Sets the ISO date
         *
         * @param int $year Year of the date.
         * @param int $week Week of the date.
         * @param int $dayOfWeek Offset from the first day of the week.
         * @return \DateTimeImmutable Returns a new DateTimeImmutable object with the modified data.
         */
        public function setISODate(int $year, int $week, int $dayOfWeek = 1): \DateTimeImmutable {}
        /**
         * Sets the date and time based on a Unix timestamp
         *
         * @param int $timestamp Unix timestamp representing the date. Setting timestamps outside the range of int is possible by using DateTimeImmutable::modify() with the @ format.
         * @return \DateTimeImmutable Returns a new DateTimeImmutable object with the modified data.
         */
        public function setTimestamp(int $timestamp): \DateTimeImmutable {}
        /**
         * Sets microsecond part of the time
         *
         * @param int $microsecond The microsecond value to set (0 to 999999).
         * @return static Returns a new DateTimeImmutable object with the modified data.
         */
        public function setMicrosecond(int $microsecond): static {}
        /**
         * Returns new DateTimeImmutable instance encapsulating the given DateTime object
         *
         * @param \DateTime $object The mutable DateTime object that you want to convert to an immutable version. This object is not modified, but instead a new DateTimeImmutable instance is created containing the same date time and timezone information.
         * @return static Returns a new DateTimeImmutable instance.
         */
        public static function createFromMutable(\DateTime $object): static {}
        /**
         * Returns new DateTimeImmutable object encapsulating the given DateTimeInterface object
         *
         * @param \DateTimeInterface $object The DateTimeInterface object that needs to be converted to an immutable version. This object is not modified, but instead a new DateTimeImmutable object is created containing the same date, time, and timezone information.
         * @return \DateTimeImmutable Returns a new DateTimeImmutable instance.
         */
        public static function createFromInterface(\DateTimeInterface $object): \DateTimeImmutable {}
    }
    /**
     * Representation of time zone.
     */
    class DateTimeZone
    {
        /**
         * Africa time zones.
         */
        public const int AFRICA = 1;
        /**
         * America time zones.
         */
        public const int AMERICA = 2;
        /**
         * Antarctica time zones.
         */
        public const int ANTARCTICA = 4;
        /**
         * Arctic time zones.
         */
        public const int ARCTIC = 8;
        /**
         * Asia time zones.
         */
        public const int ASIA = 16;
        /**
         * Atlantic time zones.
         */
        public const int ATLANTIC = 32;
        /**
         * Australia time zones.
         */
        public const int AUSTRALIA = 64;
        /**
         * Europe time zones.
         */
        public const int EUROPE = 128;
        /**
         * Indian time zones.
         */
        public const int INDIAN = 256;
        /**
         * Pacific time zones.
         */
        public const int PACIFIC = 512;
        /**
         * UTC time zones.
         */
        public const int UTC = 1024;
        /**
         * All time zones.
         */
        public const int ALL = 2047;
        /**
         * All time zones including backwards compatible.
         */
        public const int ALL_WITH_BC = 4095;
        /**
         * Time zones per country.
         */
        public const int PER_COUNTRY = 4096;
        /**
         * Creates new DateTimeZone object
         *
         * @param string $timezone One of the supported timezone names, an offset value (+0200), or a timezone abbreviation (BST).
         */
        public function __construct(string $timezone) {}
        /**
         * Returns the name of the timezone
         *
         * @return string Depending on zone type, UTC offset (type 1), timezone abbreviation (type 2), and timezone identifiers as published in the IANA timezone database (type 3), the descriptor string to create a new DateTimeZone object with the same offset and/or rules. For example 02:00, CEST, or one of the timezone names in the list of timezones.
         */
        public function getName(): string {}
        /**
         * Returns the timezone offset from GMT
         *
         * @param \DateTimeInterface $datetime DateTime that contains the date/time to compute the offset from.
         * @return int Returns time zone offset in seconds.
         */
        public function getOffset(\DateTimeInterface $datetime): int {}
        /**
         * Returns all transitions for the timezone
         *
         * @param int $timestampBegin Begin timestamp.
         * @param int $timestampEnd End timestamp.
         * @return array|false Returns a numerically indexed array of transition arrays on success, or false on failure. DateTimeZone objects wrapping type 1 (UTC offsets) and type 2 (abbreviations) do not contain any transitions, and calling this method on them will return false.
         */
        public function getTransitions(int $timestampBegin = PHP_INT_MIN, int $timestampEnd = 2147483647): array|false {}
        /**
         * Returns location information for a timezone
         *
         * @return array|false Array containing location information about timezone or false on failure.
         */
        public function getLocation(): array|false {}
        /**
         * Returns associative array containing dst, offset and the timezone name
         *
         * @return array Returns the array of timezone abbreviations.
         */
        public static function listAbbreviations(): array {}
        /**
         * Returns a numerically indexed array containing all defined timezone identifiers
         *
         * @param int $timezoneGroup One of the DateTimeZone class constants (or a combination).
         * @param ?string $countryCode A two-letter (uppercase) ISO 3166-1 compatible country code.
         * @return array Returns the array of timezone identifiers. Only non-outdated items are returned. To get all, including outdated timezone identifiers, use the DateTimeZone::ALL_WITH_BC as value for $timezoneGroup.
         */
        public static function listIdentifiers(int $timezoneGroup = \DateTimeZone::ALL, ?string $countryCode = null): array {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __wakeup(). If present, this function can reconstruct any resources that the object may have.
         *
         * @deprecated
         */
        public function __wakeup(): void {}
        /**
         * This static method is called for classes exported by var_export().
         */
        public static function __set_state(array $array): \DateTimeZone {}
    }
    /**
     * Represents a date interval.
     */
    class DateInterval
    {
        /**
         * Number of years.
         */
        public int $y;
        /**
         * Number of months.
         */
        public int $m;
        /**
         * Number of days.
         */
        public int $d;
        /**
         * Number of hours.
         */
        public int $h;
        /**
         * Number of minutes.
         */
        public int $i;
        /**
         * Number of seconds.
         */
        public int $s;
        /**
         * Number of microseconds, as a fraction of a second.
         */
        public float $f;
        /**
         * Is 1 if the interval represents a negative time period and 0 otherwise. See DateInterval::format().
         */
        public int $invert;
        /**
         * If the DateInterval object was created by DateTimeImmutable::diff() or DateTime::diff(), then this is the total number of full days between the start and end dates. Otherwise, days will be false.
         */
        public mixed $days;
        /**
         * If the DateInterval object was created by DateInterval::createFromDateString(), then this property's value will be true, and the date_string property will be populated. Otherwise, the value will be false, and the y to f, invert, and days properties will be populated.
         */
        public bool $from_string;
        /**
         * The string used as argument to DateInterval::createFromDateString().
         */
        public string $date_string;
        /**
         * Creates a new DateInterval object
         *
         * @param string $duration An interval specification.
         */
        public function __construct(string $duration) {}
        /**
         * Sets up a DateInterval from the relative parts of the string
         *
         * @param string $datetime A date with relative parts. Specifically, the relative formats supported by the parser used for DateTimeImmutable, DateTime, and strtotime() will be used to construct the DateInterval.
         * @return \DateInterval Returns DateInterval on success. Procedural style returns false on failure.
         */
        public static function createFromDateString(string $datetime): \DateInterval {}
        /**
         * Formats the interval
         *
         * @return string Returns the formatted interval.
         */
        public function format(string $format): string {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __wakeup(). If present, this function can reconstruct any resources that the object may have.
         *
         * @deprecated
         */
        public function __wakeup(): void {}
        /**
         * This static method is called for classes exported by var_export().
         */
        public static function __set_state(array $array): \DateInterval {}
    }
    /**
     * Represents a date period.
     */
    class DatePeriod implements \IteratorAggregate
    {
        /**
         * Exclude start date, used in DatePeriod::__construct().
         */
        public const int EXCLUDE_START_DATE = 1;
        /**
         * Include end date, used in DatePeriod::__construct().
         */
        public const int INCLUDE_END_DATE = 2;
        /**
         * The start date of the period.
         */
        public ?\DateTimeInterface $start;
        /**
         * During iteration this will contain the current date within the period.
         */
        public ?\DateTimeInterface $current;
        /**
         * The end date of the period.
         */
        public ?\DateTimeInterface $end;
        /**
         * An ISO 8601 repeating interval specification.
         */
        public ?\DateInterval $interval;
        /**
         * The minimum amount of instances as returned by the iterator.
         */
        public int $recurrences;
        /**
         * Whether to include the start date in the set of recurring dates or not.
         */
        public bool $include_start_date;
        /**
         * Whether to include the end date in the set of recurring dates or not.
         */
        public bool $include_end_date;
        /**
         * Creates a new DatePeriod object from an ISO8601 string
         *
         * @param string $specification A subset of the ISO 8601 repeating interval specification.
         * @param int $options A bit field which can be used to control certain behaviour with start- and end- dates.
         * @return static Creates a new DatePeriod object.
         */
        public static function createFromISO8601String(string $specification, int $options = 0): static {}
        /**
         * Creates a new DatePeriod object
         *
         * @param mixed $start The start date of the period. Included by default in the result set.
         * @param mixed $interval The interval between recurrences within the period.
         * @param mixed $end The end date of the period. Excluded by default from the result set.
         * @param mixed $options A bit field which can be used to control certain behaviour with start- and end- dates.
         */
        public function __construct($start, $interval = null, $end = null, $options = null) {}
        /**
         * Gets the start date
         *
         * @return \DateTimeInterface Returns a DateTimeImmutable object when the DatePeriod is initialized with a DateTimeImmutable object as the $start parameter.
         */
        public function getStartDate(): \DateTimeInterface {}
        /**
         * Gets the end date
         *
         * @return ?\DateTimeInterface Returns null if the DatePeriod does not have an end date. For example, when initialized with the $recurrences parameter, or the $isostr parameter without an end date.
         */
        public function getEndDate(): ?\DateTimeInterface {}
        /**
         * Gets the interval
         *
         * @return \DateInterval Returns a DateInterval object
         */
        public function getDateInterval(): \DateInterval {}
        /**
         * Gets the number of recurrences
         *
         * @return ?int The number of recurrences as set by explicitly passing the $recurrences to the constructor of the DatePeriod class, or null otherwise.
         */
        public function getRecurrences(): ?int {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __wakeup(). If present, this function can reconstruct any resources that the object may have.
         *
         * @deprecated
         */
        public function __wakeup(): void {}
        /**
         * This static method is called for classes exported by var_export().
         */
        public static function __set_state(array $array): \DatePeriod {}
        /**
         * Returns an iterator over the dates of the period.
         */
        public function getIterator(): \Iterator {}
    }
    /**
     * Thrown when the timezone database is not found, or contains invalid data.
     */
    class DateError extends \Error {}
    /**
     * Thrown when one of the Date/Time classes has not been correctly initialised.
     */
    class DateObjectError extends \DateError {}
    /**
     * Thrown by DateTime::getTimestamp(), DateTimeImmutable::getTimestamp(), and date_timestamp_get(), on 32-bit platforms if the date object represents a date outside of the 32-bit signed range.
     */
    class DateRangeError extends \DateError {}
    /**
     * Parent class of Date/Time exceptions, for issues that come to light due to user input, or free form text arguments that need to be parsed.
     */
    class DateException extends \Exception {}
    /**
     * Thrown when an incorrect value is passed to DateTimeZone::__construct().
     */
    class DateInvalidTimeZoneException extends \DateException {}
    /**
     * Thrown by DateTimeImmutable::sub() and DateTime::sub() when an unsupported operation is attempted.
     */
    class DateInvalidOperationException extends \DateException {}
    /**
     * Thrown when an invalid Date/Time string is detected.
     */
    class DateMalformedStringException extends \DateException {}
    /**
     * Thrown when an invalid $duration argument is passed to DateInterval::__construct().
     */
    class DateMalformedIntervalStringException extends \DateException {}
    /**
     * Thrown when an invalid $isostr argument is passed to DatePeriod::__construct().
     */
    class DateMalformedPeriodStringException extends \DateException {}
}
