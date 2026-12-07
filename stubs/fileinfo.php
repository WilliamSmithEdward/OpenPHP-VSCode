<?php

// Declarations of PHP's `fileinfo` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * No special handling.
     */
    const FILEINFO_NONE = 0;
    /**
     * Follow symlinks.
     */
    const FILEINFO_SYMLINK = 2;
    /**
     * Return the mime type and mime encoding as defined by RFC 2045.
     */
    const FILEINFO_MIME = 1040;
    /**
     * Return the mime type.
     */
    const FILEINFO_MIME_TYPE = 16;
    /**
     * Return the mime encoding of the file.
     */
    const FILEINFO_MIME_ENCODING = 1024;
    /**
     * Look at the contents of blocks or character special devices.
     */
    const FILEINFO_DEVICES = 8;
    /**
     * Return all matches, not just the first.
     */
    const FILEINFO_CONTINUE = 32;
    /**
     * If possible preserve the original access time.
     */
    const FILEINFO_PRESERVE_ATIME = 128;
    /**
     * Don't translate unprintable characters to a \ooo octal representation.
     */
    const FILEINFO_RAW = 256;
    /**
     * Return the Apple creator and type.
     */
    const FILEINFO_APPLE = 2048;
    /**
     * Returns the file extension appropriate for the MIME type detected in the file.
     */
    const FILEINFO_EXTENSION = 16777216;
    /**
     * Create a new finfo instance
     *
     * @param int $flags One or disjunction of more Fileinfo constants.
     * @param ?string $magic_database Name of a magic database file, usually something like /path/to/magic.mime. If not specified, the MAGIC environment variable is used. If the environment variable isn't set, then PHP's bundled magic database will be used.
     * @return \finfo|false (Procedural style only) Returns an finfo instance on success, or false on failure.
     */
    function finfo_open(int $flags = FILEINFO_NONE, ?string $magic_database = null): \finfo|false {}
    /**
     * Close finfo instance
     *
     * @param \finfo $finfo An finfo instance, returned by finfo_open().
     * @return true Always returns true.
     * @deprecated
     */
    function finfo_close(\finfo $finfo): true {}
    /**
     * Set libmagic configuration options
     *
     * @param \finfo $finfo An finfo instance, returned by finfo_open().
     * @param int $flags One or disjunction of more Fileinfo constants.
     * @return true Always returns true.
     */
    function finfo_set_flags(\finfo $finfo, int $flags): true {}
    /**
     * Return information about a file
     *
     * @param \finfo $finfo An finfo instance, returned by finfo_open().
     * @param string $filename Name of a file to be checked.
     * @param int $flags One or disjunction of more Fileinfo constants.
     * @param mixed $context For a description of contexts, refer to .
     * @return string|false Returns a textual description of the contents of the $filename argument, or false if an error occurred.
     */
    function finfo_file(\finfo $finfo, string $filename, int $flags = FILEINFO_NONE, $context = null): string|false {}
    /**
     * Return information about a string buffer
     *
     * @param \finfo $finfo An finfo instance, returned by finfo_open().
     * @param string $string Content of a file to be checked.
     * @param int $flags One or disjunction of more Fileinfo constants.
     * @return string|false Returns a textual description of the $string argument, or false if an error occurred.
     */
    function finfo_buffer(\finfo $finfo, string $string, int $flags = FILEINFO_NONE, $context = null): string|false {}
    /**
     * Detect MIME Content-type for a file
     *
     * @param mixed $filename Path to the tested file.
     * @return string|false Returns the content type in MIME format, like text/plain or application/octet-stream, or false on failure.
     */
    function mime_content_type($filename): string|false {}
    /**
     * This class provides an object-oriented interface into the fileinfo functions.
     */
    class finfo
    {
        /**
         * finfo_open()
         */
        public function __construct(int $flags = FILEINFO_NONE, ?string $magic_database = null) {}
        /**
         * finfo_file()
         */
        public function file(string $filename, int $flags = FILEINFO_NONE, $context = null): string|false {}
        /**
         * finfo_buffer()
         */
        public function buffer(string $string, int $flags = FILEINFO_NONE, $context = null): string|false {}
        /**
         * finfo_set_flags()
         */
        public function set_flags(int $flags): true {}
    }
}
