<?php

// Declarations of PHP's `fileinfo` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.

namespace
{
    const FILEINFO_NONE = 0;
    const FILEINFO_SYMLINK = 2;
    const FILEINFO_MIME = 1040;
    const FILEINFO_MIME_TYPE = 16;
    const FILEINFO_MIME_ENCODING = 1024;
    const FILEINFO_DEVICES = 8;
    const FILEINFO_CONTINUE = 32;
    const FILEINFO_PRESERVE_ATIME = 128;
    const FILEINFO_RAW = 256;
    const FILEINFO_APPLE = 2048;
    const FILEINFO_EXTENSION = 16777216;
    function finfo_open(int $flags = FILEINFO_NONE, ?string $magic_database = null): \finfo|false {}
    /** @deprecated */
    function finfo_close(\finfo $finfo): true {}
    function finfo_set_flags(\finfo $finfo, int $flags): true {}
    function finfo_file(\finfo $finfo, string $filename, int $flags = FILEINFO_NONE, $context = null): string|false {}
    function finfo_buffer(\finfo $finfo, string $string, int $flags = FILEINFO_NONE, $context = null): string|false {}
    function mime_content_type($filename): string|false {}
    class finfo
    {
        public function __construct(int $flags = FILEINFO_NONE, ?string $magic_database = null) {}
        public function file(string $filename, int $flags = FILEINFO_NONE, $context = null): string|false {}
        public function buffer(string $string, int $flags = FILEINFO_NONE, $context = null): string|false {}
        public function set_flags(int $flags): true {}
    }
}
