<?php

// Declarations of PHP's `zlib` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * The gzip format. The older name of ZLIB_ENCODING_GZIP.
     */
    const FORCE_GZIP = 31;
    /**
     * The zlib format. The older name of ZLIB_ENCODING_DEFLATE.
     */
    const FORCE_DEFLATE = 15;
    /**
     * DEFLATE algorithm as per RFC 1951.
     */
    const ZLIB_ENCODING_RAW = -15;
    /**
     * GZIP algorithm as per RFC 1952.
     */
    const ZLIB_ENCODING_GZIP = 31;
    /**
     * ZLIB compression algorithm as per RFC 1950.
     */
    const ZLIB_ENCODING_DEFLATE = 15;
    /**
     * Lets the compressor decide how much to hold back before it produces output, which compresses best. For deflate_add() and inflate_add().
     */
    const ZLIB_NO_FLUSH = 0;
    /**
     * Flushes the pending output, without aligning it to a byte boundary. For deflate_add() and inflate_add().
     */
    const ZLIB_PARTIAL_FLUSH = 1;
    /**
     * Flushes the pending output and aligns it to a byte boundary, so that all given so far can be decompressed. For deflate_add() and inflate_add().
     */
    const ZLIB_SYNC_FLUSH = 2;
    /**
     * Flushes as ZLIB_SYNC_FLUSH does, and resets the state so that decompression can restart from this point. For deflate_add() and inflate_add().
     */
    const ZLIB_FULL_FLUSH = 3;
    /**
     * Ends the current block of compressed data, without aligning the output to a byte boundary. For deflate_add() and inflate_add().
     */
    const ZLIB_BLOCK = 5;
    /**
     * Finishes the stream: what is left of the input is processed and the stream is ended. For deflate_add() and inflate_add().
     */
    const ZLIB_FINISH = 4;
    /**
     * A strategy for data a filter or predictor produced, which is mostly small values. For deflate_init().
     */
    const ZLIB_FILTERED = 1;
    /**
     * A strategy of Huffman coding only, with no matching of repeated strings. For deflate_init().
     */
    const ZLIB_HUFFMAN_ONLY = 2;
    /**
     * A strategy of run-length encoding only: fast, and good for PNG image data. For deflate_init().
     */
    const ZLIB_RLE = 3;
    /**
     * A strategy that prevents dynamic Huffman codes, for simpler decoders. For deflate_init().
     */
    const ZLIB_FIXED = 4;
    /**
     * The strategy for ordinary data. For deflate_init().
     */
    const ZLIB_DEFAULT_STRATEGY = 0;
    /**
     * zlib version number as a string.
     */
    const ZLIB_VERSION = '1.3.1';
    /**
     * zlib version number as an int.
     */
    const ZLIB_VERNUM = 4880;
    /**
     * No errors or additional status information.
     */
    const ZLIB_OK = 0;
    /**
     * Stream ended successfully.
     */
    const ZLIB_STREAM_END = 1;
    /**
     * Preset dictionary is needed.
     */
    const ZLIB_NEED_DICT = 2;
    /**
     * File operation error.
     */
    const ZLIB_ERRNO = -1;
    /**
     * Stream state is inconsistent or a parameter is invalid.
     */
    const ZLIB_STREAM_ERROR = -2;
    /**
     * Input data is corrupted.
     */
    const ZLIB_DATA_ERROR = -3;
    /**
     * Insufficient memory.
     */
    const ZLIB_MEM_ERROR = -4;
    /**
     * No progress is possible due to insufficient buffer space or unexpected ending of an input stream.
     */
    const ZLIB_BUF_ERROR = -5;
    /**
     * zlib library version is incompatible with the version assumed by the caller.
     */
    const ZLIB_VERSION_ERROR = -6;
    /**
     * ob_start callback function to gzip output buffer
     */
    function ob_gzhandler(string $data, int $flags): string|false {}
    /**
     * Returns the coding type used for output compression
     *
     * @return string|false Returns "gzip" if the Accept-Encoding request header contains gzip, otherwise "deflate" if it contains deflate. Returns false if no coding type has been chosen yet, for instance because output compression is not enabled or the header contains neither.
     */
    function zlib_get_coding_type(): string|false {}
    /**
     * Read entire gz-file into an array
     *
     * @param string $filename The file name.
     * @param bool $use_include_path If set to true, files in the include_path are searched for too.
     * @return array|false An array containing the file, one line per cell, empty lines included, and with newlines still attached, or false on failure.
     */
    function gzfile(string $filename, bool $use_include_path = false): array|false {}
    /**
     * Open gz-file
     *
     * @param string $filename The file name.
     * @param string $mode As in fopen() (rb or wb) but can also include a compression level (wb9) or a strategy: f for filtered data as in wb6f, h for Huffman only compression as in wb1h. (See the description of deflateInit2 in zlib.h for more information about the strategy parameter.)
     * @param bool $use_include_path If set to true, files in the include_path are searched for too.
     */
    function gzopen(string $filename, string $mode, bool $use_include_path = false) {}
    /**
     * Output a gz-file
     *
     * @param string $filename The file name. This file will be opened from the filesystem and its contents written to standard output.
     * @param bool $use_include_path When set to true the include_path will be used to determine which file to open.
     * @return int|false Returns the number of (uncompressed) bytes read from the file on success, or false on failure
     */
    function readgzfile(string $filename, bool $use_include_path = false): int|false {}
    /**
     * Compress data with the specified encoding
     *
     * @param string $data The data to compress.
     * @param int $encoding The compression algorithm. Either ZLIB_ENCODING_RAW, ZLIB_ENCODING_DEFLATE or ZLIB_ENCODING_GZIP.
     */
    function zlib_encode(string $data, int $encoding, int $level = -1): string|false {}
    /**
     * Uncompress any raw/gzip/zlib encoded data
     *
     * @return string|false Returns the uncompressed data, or false on failure.
     */
    function zlib_decode(string $data, int $max_length = 0): string|false {}
    /**
     * Deflate a string
     *
     * @param string $data The data to deflate.
     * @param int $level The level of compression. Can be given as 0 for no compression up to 9 for maximum compression. If not given, the default compression level will be the default compression level of the zlib library.
     * @param int $encoding One of ZLIB_ENCODING_* constants.
     * @return string|false The deflated string or false if an error occurred.
     */
    function gzdeflate(string $data, int $level = -1, int $encoding = ZLIB_ENCODING_RAW): string|false {}
    /**
     * Create a gzip compressed string
     *
     * @param string $data The data to encode.
     * @param int $level The level of compression. Can be given as 0 for no compression up to 9 for maximum compression. If not given, the default compression level will be the default compression level of the zlib library.
     * @param int $encoding The encoding mode. Can be FORCE_GZIP (the default) or FORCE_DEFLATE.
     * @return string|false The encoded string, or false if an error occurred.
     */
    function gzencode(string $data, int $level = -1, int $encoding = ZLIB_ENCODING_GZIP): string|false {}
    /**
     * Compress a string
     *
     * @param string $data The data to compress.
     * @param int $level The level of compression. Can be given as 0 for no compression up to 9 for maximum compression.
     * @param int $encoding One of ZLIB_ENCODING_* constants.
     * @return string|false The compressed string or false if an error occurred.
     */
    function gzcompress(string $data, int $level = -1, int $encoding = ZLIB_ENCODING_DEFLATE): string|false {}
    /**
     * Inflate a deflated string
     *
     * @param string $data The data compressed by gzdeflate().
     * @param int $max_length The maximum length of decoded data.
     * @return string|false The original uncompressed data or false on error.
     */
    function gzinflate(string $data, int $max_length = 0): string|false {}
    /**
     * Decodes a gzip compressed string
     *
     * @param string $data The data to decode, encoded by gzencode().
     * @param int $max_length The maximum length of data to decode.
     * @return string|false The decoded string, or or false on failure.
     */
    function gzdecode(string $data, int $max_length = 0): string|false {}
    /**
     * Uncompress a compressed string
     *
     * @param string $data The data compressed by gzcompress().
     * @param int $max_length The maximum length of data to decode.
     * @return string|false The original uncompressed data or false on error.
     */
    function gzuncompress(string $data, int $max_length = 0): string|false {}
    /**
     * Binary-safe gz-file write
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @param string $data The string to write.
     * @param ?int $length The number of uncompressed bytes to write. If supplied, writing will stop after $length (uncompressed) bytes have been written or the end of $data is reached, whichever comes first.
     * @return int|false Returns the number of (uncompressed) bytes written to the given gz-file stream, or false on failure.
     */
    function gzwrite($stream, string $data, ?int $length = null): int|false {}
    /**
     * gzwrite()
     */
    function gzputs($stream, string $data, ?int $length = null): int|false {}
    /**
     * Rewind the position of a gz-file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @return bool Returns true on success or false on failure.
     */
    function gzrewind($stream): bool {}
    /**
     * Close an open gz-file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @return bool Returns true on success or false on failure.
     */
    function gzclose($stream): bool {}
    /**
     * Test for EOF on a gz-file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @return bool Returns true if the gz-file pointer is at EOF or an error occurs; otherwise returns false.
     */
    function gzeof($stream): bool {}
    /**
     * Get character from gz-file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @return string|false The uncompressed character or false on EOF (unlike gzeof()).
     */
    function gzgetc($stream): string|false {}
    /**
     * Output all remaining data on a gz-file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @return int The number of uncompressed characters read from $stream and passed through to the output, or -1 if $stream cannot be read, for instance because it was opened for writing.
     */
    function gzpassthru($stream): int {}
    /**
     * Seek on a gz-file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @param int $offset The seeked offset.
     * @param int $whence $whence values are:
     * @return int Upon success, returns 0; otherwise, returns -1. Note that seeking past EOF is not considered an error.
     */
    function gzseek($stream, int $offset, int $whence = SEEK_SET): int {}
    /**
     * Tell gz-file pointer read/write position
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @return int|false The position of the file pointer or false if an error occurs.
     */
    function gztell($stream): int|false {}
    /**
     * Binary-safe gz-file read
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @param int $length The number of bytes to read.
     * @return string|false The data that have been read, or false on failure.
     */
    function gzread($stream, int $length): string|false {}
    /**
     * Get line from file pointer
     *
     * @param mixed $stream The gz-file pointer. It must be valid, and must point to a file successfully opened by gzopen().
     * @param ?int $length The length of data to get.
     * @return string|false The uncompressed string, or false on error.
     */
    function gzgets($stream, ?int $length = null): string|false {}
    /**
     * Initialize an incremental deflate context
     *
     * @param int $encoding One of the ZLIB_ENCODING_* constants.
     * @param object|array $options An associative array which may contain the following elements:
     * @return \DeflateContext|false Returns a DeflateContext instance on success, or false on failure.
     */
    function deflate_init(int $encoding, object|array $options = []): \DeflateContext|false {}
    /**
     * Incrementally deflate data
     *
     * @param \DeflateContext $context A context created with deflate_init().
     * @param string $data A chunk of data to compress.
     * @param int $flush_mode One of ZLIB_BLOCK, ZLIB_NO_FLUSH, ZLIB_PARTIAL_FLUSH, ZLIB_SYNC_FLUSH (default), ZLIB_FULL_FLUSH, ZLIB_FINISH. Normally you will want to set ZLIB_NO_FLUSH to maximize compression, and ZLIB_FINISH to terminate with the last chunk of data. See the zlib manual for a detailed description of these constants.
     * @return string|false Returns a chunk of compressed data, or false on failure.
     */
    function deflate_add(\DeflateContext $context, string $data, int $flush_mode = ZLIB_SYNC_FLUSH): string|false {}
    /**
     * Initialize an incremental inflate context
     *
     * @param int $encoding One of the ZLIB_ENCODING_* constants.
     * @param object|array $options An associative array which may contain the following elements:
     * @return \InflateContext|false Returns an inflate context resource (zlib.inflate) on success, or false on failure.
     */
    function inflate_init(int $encoding, object|array $options = []): \InflateContext|false {}
    /**
     * Incrementally inflate encoded data
     *
     * @param \InflateContext $context A context created with inflate_init().
     * @param string $data A chunk of compressed data.
     * @param int $flush_mode One of ZLIB_BLOCK, ZLIB_NO_FLUSH, ZLIB_PARTIAL_FLUSH, ZLIB_SYNC_FLUSH (default), ZLIB_FULL_FLUSH, ZLIB_FINISH. Normally you will want to set ZLIB_NO_FLUSH to maximize compression, and ZLIB_FINISH to terminate with the last chunk of data. See the zlib manual for a detailed description of these constants.
     * @return string|false Returns a chunk of uncompressed data, or false on failure.
     */
    function inflate_add(\InflateContext $context, string $data, int $flush_mode = ZLIB_SYNC_FLUSH): string|false {}
    /**
     * Get decompression status
     *
     * @return int Returns decompression status.
     */
    function inflate_get_status(\InflateContext $context): int {}
    /**
     * Get number of bytes read so far
     *
     * @param \InflateContext $context A context created with inflate_init().
     * @return int Returns the number of bytes read so far from the current stream.
     */
    function inflate_get_read_len(\InflateContext $context): int {}
    /**
     * A fully opaque class which replaces zlib.inflate resources as of PHP 8.0.0.
     */
    final class InflateContext {}
    /**
     * A fully opaque class which replaces zlib.deflate resources as of PHP 8.0.0.
     */
    final class DeflateContext {}
}
