<?php

// Declarations of PHP's `uri` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.

namespace Uri
{
    /**
     * Specifies if the fragment component should affect the result of a URI comparison.
     */
    enum UriComparisonMode
    {
        case IncludeFragment;
        case ExcludeFragment;
        public static function cases(): array {}
    }
    /**
     * The base class for Exceptions that occur during processing of URIs.
     */
    class UriException extends \Exception {}
    /**
     * The base class for Errors that occur during processing of URIs.
     */
    class UriError extends \Error {}
    /**
     * Indicates that a given URI is invalid or that an operation would result in an invalid URI.
     */
    class InvalidUriException extends \Uri\UriException {}
}

namespace Uri\Rfc3986
{
    final readonly class Uri
    {
        /**
         * Parse a URI
         *
         * @param string $uri URI to parse.
         * @param ?\Uri\Rfc3986\Uri $baseUrl When a string is passed, $uri is applied on $baseUrl, if $uri is a relative reference. If either null is passed, or $uri is a not a relative reference, then $baseUrl doesn't have any effect.
         * @return ?static Returns a Uri\Rfc3986\Uri instance on success, or null on failure.
         */
        public static function parse(string $uri, ?\Uri\Rfc3986\Uri $baseUrl = null): ?static {}
        /**
         * Construct the Uri object
         *
         * @param string $uri URI to parse.
         * @param ?\Uri\Rfc3986\Uri $baseUrl When a string is passed, $uri is applied on $baseUrl, if $uri is a relative reference. If either null is passed, or $uri is a not a relative reference, then $baseUrl doesn't have any effect.
         */
        public function __construct(string $uri, ?\Uri\Rfc3986\Uri $baseUrl = null) {}
        /**
         * Retrieve the normalized scheme component
         *
         * @return ?string Returns the normalized scheme component as a string if the scheme component exists, null is returned otherwise.
         */
        public function getScheme(): ?string {}
        /**
         * Retrieve the raw scheme component
         *
         * @return ?string Returns the raw scheme component as a string if the scheme component exists, null is returned otherwise.
         */
        public function getRawScheme(): ?string {}
        /**
         * Modify the scheme component
         *
         * @param ?string $scheme New scheme component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withScheme(?string $scheme): static {}
        /**
         * Retrieve the normalized userinfo component
         *
         * @return ?string Returns the normalized userinfo component as a string if the userinfo component exists, null is returned otherwise.
         */
        public function getUserInfo(): ?string {}
        /**
         * Retrieve the raw userinfo component
         *
         * @return ?string Returns the raw userinfo component as a string if the userinfo component exists, null is returned otherwise.
         */
        public function getRawUserInfo(): ?string {}
        /**
         * Modify the userinfo component
         *
         * @param ?string $userinfo New userinfo component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withUserInfo(?string $userinfo): static {}
        /**
         * Retrieve the normalized username
         *
         * @return ?string Returns the normalized username as a string if the userinfo component exists, null is returned otherwise.
         */
        public function getUsername(): ?string {}
        /**
         * Retrieve the raw username
         *
         * @return ?string Returns the raw username as a string if the userinfo component exists, null is returned otherwise.
         */
        public function getRawUsername(): ?string {}
        /**
         * Retrieve the normalized password
         *
         * @return ?string Returns the normalized password as a string if the userinfo component contains a : character. An empty string is returned when the userinfo component doesn't contain a : character. null is returned when the userinfo component doesn't exist.
         */
        public function getPassword(): ?string {}
        /**
         * Retrieve the raw password
         *
         * @return ?string Returns the raw password as a string if the userinfo component contains a : character. An empty string is returned when the userinfo component doesn't contain a : character. null is returned when the userinfo component doesn't exist.
         */
        public function getRawPassword(): ?string {}
        /**
         * Retrieve the normalized host component
         *
         * @return ?string Returns the normalized host component as a string if the host component exists, null is returned otherwise.
         */
        public function getHost(): ?string {}
        /**
         * Retrieve the raw host component
         *
         * @return ?string Returns the raw host component as a string if the host component exists, null is returned otherwise.
         */
        public function getRawHost(): ?string {}
        /**
         * Modify the host component
         *
         * @param ?string $host New host component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withHost(?string $host): static {}
        /**
         * Retrieve the normalized port component
         *
         * @return ?int Returns the normalized port component as an int if the port component exists, null is returned otherwise.
         */
        public function getPort(): ?int {}
        /**
         * Modify the port component
         *
         * @param ?int $port New port component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withPort(?int $port): static {}
        /**
         * Retrieve the normalized path component
         *
         * @return string Returns the normalized path component as a string.
         */
        public function getPath(): string {}
        /**
         * Retrieve the raw path component
         *
         * @return string Returns the raw path component as a string.
         */
        public function getRawPath(): string {}
        /**
         * Modify the path component
         *
         * @param string $path New path component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withPath(string $path): static {}
        /**
         * Retrieve the normalized query component
         *
         * @return ?string Returns the normalized query component as a string if the query component exists, null is returned otherwise.
         */
        public function getQuery(): ?string {}
        /**
         * Retrieve the raw query component
         *
         * @return ?string Returns the raw query component as a string if the query component exists, null is returned otherwise.
         */
        public function getRawQuery(): ?string {}
        /**
         * Modify the query component
         *
         * @param ?string $query New query component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withQuery(?string $query): static {}
        /**
         * Retrieve the normalized fragment component
         *
         * @return ?string Returns the normalized fragment component as a string if the fragment component exists, null is returned otherwise.
         */
        public function getFragment(): ?string {}
        /**
         * Retrieve the raw fragment component
         *
         * @return ?string Returns the raw fragment component as a string if the fragment component exists, null is returned otherwise.
         */
        public function getRawFragment(): ?string {}
        /**
         * Modify the fragment component
         *
         * @param ?string $fragment New fragment component.
         * @return static The modified Uri\Rfc3986\Uri instance.
         */
        public function withFragment(?string $fragment): static {}
        /**
         * Check if two URIs are equivalent
         *
         * @param \Uri\Rfc3986\Uri $uri URI to compare the current URI against.
         * @param \Uri\UriComparisonMode $comparisonMode Whether the fragment component is taken into account of the comparison (Uri\UriComparisonMode::IncludeFragment) or not (Uri\UriComparisonMode::ExcludeFragment). By default, the fragment is excluded.
         * @return bool Returns true if the two URIs are equivalent, or false otherwise.
         */
        public function equals(\Uri\Rfc3986\Uri $uri, \Uri\UriComparisonMode $comparisonMode = \Uri\UriComparisonMode::ExcludeFragment): bool {}
        /**
         * Recompose the normalized URI
         *
         * @return string Returns the recomposed normalized URI as a string.
         */
        public function toString(): string {}
        /**
         * Recompose the raw URI
         *
         * @return string Returns the recomposed raw URI as a string.
         */
        public function toRawString(): string {}
        /**
         * Resolve a URI with the current object as the base URI
         *
         * @param string $uri A URI to apply on the current object.
         * @return static A new Uri\Rfc3986\Uri instance.
         */
        public function resolve(string $uri): static {}
        /**
         * Serialize the Uri object
         *
         * @return array Returns the serialized URI as a string.
         */
        public function __serialize(): array {}
        /**
         * Deserialize the data parameter into a Uri object
         *
         * @param array $data The serialized data as an array.
         */
        public function __unserialize(array $data): void {}
        /**
         * Return the internal state of the URI
         *
         * @return array Returns the internal state of the URI as an array.
         */
        public function __debugInfo(): array {}
    }
}

namespace Uri\WhatWg
{
    final readonly class Url
    {
        /**
         * Parse a URL
         *
         * @param string $uri A URL string to parse, for instance https://example.com/foo. A relative-URL string such as /foo is only accepted when $baseUrl is given.
         * @param ?\Uri\WhatWg\Url $baseUrl When a string is passed, $uri is applied on $baseUrl, if $uri is a relative-URL string. If either null is passed, or $uri is a not a relative-URL string, then $baseUrl doesn't have any effect.
         * @param mixed $errors An array to pass a list of Uri\WhatWg\UrlValidationError instances by reference to provide extended information about the errors triggered during parsing.
         * @return ?static Returns a Uri\WhatWg\Url instance on success, or null on failure.
         */
        public static function parse(string $uri, ?\Uri\WhatWg\Url $baseUrl = null, &$errors = null): ?static {}
        /**
         * Construct the Url object
         *
         * @param string $uri A URL string to parse, for instance https://example.com/foo. A relative-URL string such as /foo is only accepted when $baseUrl is given.
         * @param ?\Uri\WhatWg\Url $baseUrl When a string is passed, $uri is applied on $baseUrl, if $uri is a relative-URL string. If either null is passed, or $uri is a not a relative-URL string, then $baseUrl doesn't have any effect.
         * @param mixed $softErrors An array to pass a list of Uri\WhatWg\UrlValidationError instances by reference to provide extended information about the errors triggered during parsing.
         */
        public function __construct(string $uri, ?\Uri\WhatWg\Url $baseUrl = null, &$softErrors = null) {}
        /**
         * Retrieve the scheme component
         *
         * @return string Returns the scheme component as a string if the scheme component exists, null is returned otherwise.
         */
        public function getScheme(): string {}
        /**
         * Modify the scheme component
         *
         * @param string $scheme New scheme component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withScheme(string $scheme): static {}
        /**
         * Retrieve the username component
         *
         * @return ?string Returns the username component as a string if the username component exists, null is returned otherwise.
         */
        public function getUsername(): ?string {}
        /**
         * Modify the username component
         *
         * @param ?string $username New username component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withUsername(?string $username): static {}
        /**
         * Retrieve the password component
         *
         * @return ?string Returns the password component as a string if the password component exists, null is returned otherwise.
         */
        public function getPassword(): ?string {}
        /**
         * Modify the password component
         *
         * @param ?string $password New password component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withPassword(?string $password): static {}
        /**
         * Retrieve the host component as an ASCII string
         *
         * @return ?string Returns the host component as an ASCII string if the host component exists, null is returned otherwise.
         */
        public function getAsciiHost(): ?string {}
        /**
         * Retrieve the host component as an Unicode string
         *
         * @return ?string Returns the host component as a Unicode string if the host component exists, null is returned otherwise.
         */
        public function getUnicodeHost(): ?string {}
        /**
         * Modify the host component
         *
         * @param ?string $host New host component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withHost(?string $host): static {}
        /**
         * Retrieve the port component
         *
         * @return ?int Returns the port component as an int if the port component exists, null is returned otherwise.
         */
        public function getPort(): ?int {}
        /**
         * Modify the port component
         *
         * @param ?int $port New port component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withPort(?int $port): static {}
        /**
         * Retrieve the path component
         *
         * @return string Returns the path component as a string.
         */
        public function getPath(): string {}
        /**
         * Modify the path component
         *
         * @param string $path New path component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withPath(string $path): static {}
        /**
         * Retrieve the query component
         *
         * @return ?string Returns the query component as a string if the query component exists, null is returned otherwise.
         */
        public function getQuery(): ?string {}
        /**
         * Modify the query component
         *
         * @param ?string $query New query component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withQuery(?string $query): static {}
        /**
         * Retrieve the fragment component
         *
         * @return ?string Returns the fragment component as a string if the fragment component exists, null is returned otherwise.
         */
        public function getFragment(): ?string {}
        /**
         * Modify the fragment component
         *
         * @param ?string $fragment New fragment component.
         * @return static The modified Uri\WhatWg\Url instance.
         */
        public function withFragment(?string $fragment): static {}
        /**
         * Check if two URLs are equivalent
         *
         * @param \Uri\WhatWg\Url $url URL to compare the current URL against.
         * @param \Uri\UriComparisonMode $comparisonMode Whether the fragment component is taken into account of the comparison (Uri\UriComparisonMode::IncludeFragment) or not (Uri\UriComparisonMode::ExcludeFragment). By default, the fragment is excluded.
         * @return bool Returns true if the two URLs are equivalent, or false otherwise.
         */
        public function equals(\Uri\WhatWg\Url $url, \Uri\UriComparisonMode $comparisonMode = \Uri\UriComparisonMode::ExcludeFragment): bool {}
        /**
         * Recompose the URL as an ASCII string
         *
         * @return string Returns the recomposed URL as an ASCII string.
         */
        public function toAsciiString(): string {}
        /**
         * Recompose the URL as a Unicode string
         *
         * @return string Returns the recomposed URL as a Unicode string.
         */
        public function toUnicodeString(): string {}
        /**
         * Resolve a URL with the current object as the base URL
         *
         * @param string $uri A valid URL string (e.g. /foo or https://example.com/foo) to apply on the current object.
         * @param mixed $softErrors An array to pass a list of Uri\WhatWg\UrlValidationError instances by reference to provide extended information about the soft errors triggered during reference resolution.
         * @return static A new Uri\WhatWg\Url instance.
         */
        public function resolve(string $uri, &$softErrors = null): static {}
        /**
         * Serialize the Url object
         *
         * @return array Returns the serialized URL as an array.
         */
        public function __serialize(): array {}
        /**
         * Deserialize the array from the data parameter into a Url object
         *
         * @param array $data The serialized data as an array.
         */
        public function __unserialize(array $data): void {}
        /**
         * Return the internal state of the URL
         *
         * @return array Returns the internal state of the URL as an array.
         */
        public function __debugInfo(): array {}
    }
    /**
     * Indicates that a given URL is invalid or that an operation would result in an invalid URL according to the WHATWG URL Standard.
     */
    class InvalidUrlException extends \Uri\InvalidUriException
    {
        public readonly array $errors;
        /**
         * Construct an InvalidUrlException object
         *
         * @param string $message Exception message.
         * @param array $errors An array of Uri\WhatWg\UrlValidationError objects.
         * @param int $code Exception code.
         * @param ?\Throwable $previous The previous exception used for exception chaining.
         */
        public function __construct(string $message = '', array $errors = [], int $code = 0, ?\Throwable $previous = null) {}
    }
    /**
     * Provides details about errors that were detected when parsing a URL with Uri\WhatWg\Url.
     */
    final readonly class UrlValidationError
    {
        public readonly string $context;
        public readonly \Uri\WhatWg\UrlValidationErrorType $type;
        public readonly bool $failure;
        /**
         * Construct a UrlValidationError object
         *
         * @param string $context The input URL at the point where the error was detected.
         * @param \Uri\WhatWg\UrlValidationErrorType $type The type of error.
         * @param bool $failure If true the error caused the URL to be rejected as invalid. If false the error is a soft error that was automatically corrected during parsing.
         */
        public function __construct(string $context, \Uri\WhatWg\UrlValidationErrorType $type, bool $failure) {}
    }
    /**
     * The possible validation errors defined in the WHATWG URL Standard.
     */
    enum UrlValidationErrorType
    {
        case DomainToAscii;
        case DomainToUnicode;
        case DomainInvalidCodePoint;
        case HostInvalidCodePoint;
        case Ipv4EmptyPart;
        case Ipv4TooManyParts;
        case Ipv4NonNumericPart;
        case Ipv4NonDecimalPart;
        case Ipv4OutOfRangePart;
        case Ipv6Unclosed;
        case Ipv6InvalidCompression;
        case Ipv6TooManyPieces;
        case Ipv6MultipleCompression;
        case Ipv6InvalidCodePoint;
        case Ipv6TooFewPieces;
        case Ipv4InIpv6TooManyPieces;
        case Ipv4InIpv6InvalidCodePoint;
        case Ipv4InIpv6OutOfRangePart;
        case Ipv4InIpv6TooFewParts;
        case InvalidUrlUnit;
        case SpecialSchemeMissingFollowingSolidus;
        case MissingSchemeNonRelativeUrl;
        case InvalidReverseSoldius;
        case InvalidCredentials;
        case HostMissing;
        case PortOutOfRange;
        case PortInvalid;
        case FileInvalidWindowsDriveLetter;
        case FileInvalidWindowsDriveLetterHost;
        public static function cases(): array {}
    }
}
