<?php

// Declarations of PHP's `phar` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * The PharException class provides a phar-specific exception class for try/catch blocks.
     */
    class PharException extends \Exception {}
    /**
     * The Phar class provides a high-level interface to accessing and creating phar archives.
     */
    class Phar extends \RecursiveDirectoryIterator implements \Countable, \ArrayAccess
    {
        /**
         * bzip2 compression
         */
        public const int BZ2 = 8192;
        /**
         * zlib (gzip) compression
         */
        public const int GZ = 4096;
        /**
         * no compression
         */
        public const int NONE = 0;
        /**
         * phar file format
         */
        public const int PHAR = 1;
        /**
         * tar file format
         */
        public const int TAR = 2;
        /**
         * zip file format
         */
        public const int ZIP = 3;
        /**
         * bitmask that can be used with file flags to determine if any compression is present
         */
        public const int COMPRESSED = 61440;
        /**
         * used to instruct the mimeoverrides parameter of Phar::webPhar() that the extension should be parsed as a PHP file
         */
        public const int PHP = 0;
        /**
         * used to instruct the mimeoverrides parameter of Phar::webPhar() that the extension should be parsed as a PHP source file through highlight_file()
         */
        public const int PHPS = 1;
        /**
         * signature with md5 hash algorithm
         */
        public const int MD5 = 1;
        /**
         * signature with OpenSSL public/private key pair. This is a true, asymmetric key signature.
         */
        public const int OPENSSL = 16;
        /**
         * signature with OpenSSL, using the sha256 hash algorithm
         */
        public const int OPENSSL_SHA256 = 17;
        /**
         * signature with OpenSSL, using the sha512 hash algorithm
         */
        public const int OPENSSL_SHA512 = 18;
        /**
         * signature with sha1 hash algorithm
         */
        public const int SHA1 = 2;
        /**
         * signature with sha256 hash algorithm (requires hash extension)
         */
        public const int SHA256 = 3;
        /**
         * signature with sha512 hash algorithm (requires hash extension)
         */
        public const int SHA512 = 4;
        /**
         * Construct a Phar archive object
         *
         * @param string $filename Path to an existing Phar archive or to-be-created archive. The file name's extension must contain .phar.
         * @param int $flags Flags to pass to parent class RecursiveDirectoryIterator.
         * @param ?string $alias Alias with which this Phar archive should be referred to in calls to stream functionality.
         */
        public function __construct(string $filename, int $flags = 12288, ?string $alias = null) {}
        /**
         * Destructs a Phar archive object
         */
        public function __destruct() {}
        /**
         * Add an empty directory to the phar archive
         *
         * @param string $directory The name of the empty directory to create in the phar archive
         */
        public function addEmptyDir(string $directory): void {}
        /**
         * Add a file from the filesystem to the phar archive
         *
         * @param string $filename Full or relative path to a file on disk to be added to the phar archive.
         * @param ?string $localName Path that the file will be stored in the archive.
         */
        public function addFile(string $filename, ?string $localName = null): void {}
        /**
         * Add a file from a string to the phar archive
         *
         * @param string $localName Path that the file will be stored in the archive.
         * @param string $contents The file contents to store
         */
        public function addFromString(string $localName, string $contents): void {}
        /**
         * Construct a phar archive from the files within a directory
         *
         * @param string $directory The full or relative path to the directory that contains all files to add to the archive.
         * @param string $pattern An optional pcre regular expression that is used to filter the list of files. Only file paths matching the regular expression will be included in the archive.
         * @return array Phar::buildFromDirectory() returns an associative array mapping internal path of file to the full path of the file on the filesystem.
         */
        public function buildFromDirectory(string $directory, string $pattern = ''): array {}
        /**
         * Construct a phar archive from an iterator
         *
         * @param \Traversable $iterator Any iterator that either associatively maps phar file to location or returns SplFileInfo objects
         * @param ?string $baseDirectory For iterators that return SplFileInfo objects, the portion of each file's full path to remove when adding to the phar archive
         * @return array Phar::buildFromIterator() returns an associative array mapping internal path of file to the full path of the file on the filesystem.
         */
        public function buildFromIterator(\Traversable $iterator, ?string $baseDirectory = null): array {}
        /**
         * Compresses all files in the current Phar archive
         *
         * @param int $compression Compression must be one of Phar::GZ, Phar::BZ2 to add compression, or Phar::NONE to remove compression.
         */
        public function compressFiles(int $compression): void {}
        /**
         * Decompresses all files in the current Phar archive
         *
         * @return true Always returns true.
         */
        public function decompressFiles(): true {}
        /**
         * Compresses the entire Phar archive using Gzip or Bzip2 compression
         *
         * @param int $compression Compression must be one of Phar::GZ, Phar::BZ2 to add compression, or Phar::NONE to remove compression.
         * @param ?string $extension By default, the extension is .phar.gz or .phar.bz2 for compressing phar archives, and .phar.tar.gz or .phar.tar.bz2 for compressing tar archives. For decompressing, the default file extensions are .phar and .phar.tar.
         * @return ?\Phar Returns a Phar object, or null on failure.
         */
        public function compress(int $compression, ?string $extension = null): ?\Phar {}
        /**
         * Decompresses the entire Phar archive
         *
         * @param ?string $extension For decompressing, the default file extensions are .phar and .phar.tar. Use this parameter to specify another file extension. Be aware that all executable phar archives must contain .phar in their filename.
         * @return ?\Phar A Phar object is returned on success, and null on failure.
         */
        public function decompress(?string $extension = null): ?\Phar {}
        /**
         * Convert a phar archive to another executable phar archive file format
         *
         * @param ?int $format This should be one of Phar::PHAR, Phar::TAR, or Phar::ZIP. If set to null, the existing file format will be preserved.
         * @param ?int $compression This should be one of Phar::NONE for no whole-archive compression, Phar::GZ for zlib-based compression, and Phar::BZ2 for bzip-based compression.
         * @param ?string $extension This parameter is used to override the default file extension for a converted archive. Note that all zip- and tar-based phar archives must contain .phar in their file extension in order to be processed as a phar archive.
         * @return ?\Phar The method returns a Phar object on success, or null on failure.
         */
        public function convertToExecutable(?int $format = null, ?int $compression = null, ?string $extension = null): ?\Phar {}
        /**
         * Convert a phar archive to a non-executable tar or zip file
         *
         * @param ?int $format This should be one of Phar::TAR or Phar::ZIP. If set to null, the existing file format will be preserved.
         * @param ?int $compression This should be one of Phar::NONE for no whole-archive compression, Phar::GZ for zlib-based compression, and Phar::BZ2 for bzip-based compression.
         * @param ?string $extension This parameter is used to override the default file extension for a converted archive. Note that .phar cannot be used anywhere in the filename for a non-executable tar or zip archive.
         * @return ?\PharData The method returns a PharData object on success, or null on failure.
         */
        public function convertToData(?int $format = null, ?int $compression = null, ?string $extension = null): ?\PharData {}
        /**
         * Copy a file internal to the phar archive to another new file within the phar
         *
         * @return true Always returns true.
         */
        public function copy(string $from, string $to): true {}
        /**
         * Returns the number of entries (files) in the Phar archive
         *
         * @param int $mode $mode is an integer value specifying the counting mode to be used. By default, it is set to COUNT_NORMAL, which counts only the number of items in the archive that have not been deleted or hidden. When set to COUNT_RECURSIVE, it counts all items in the archive, including those that have been deleted or hidden.
         * @return int The number of files contained within this phar, or 0 (the number zero) if none.
         */
        public function count(int $mode = COUNT_NORMAL): int {}
        /**
         * Delete a file within a phar archive
         *
         * @param string $localName Path within an archive to the file to delete.
         * @return true Always returns true.
         */
        public function delete(string $localName): true {}
        /**
         * Deletes the global metadata of the phar
         *
         * @return true Always returns true.
         */
        public function delMetadata(): true {}
        /**
         * Extract the contents of a phar archive to a directory
         *
         * @param string $directory Path to extract the given $files to
         * @param array|string|null $files The name of a file or directory to extract, or an array of files/directories to extract, null to skip this param
         * @param bool $overwrite Set to true to enable overwriting existing files
         * @return bool returns true on success, but it is better to check for thrown exception, and assume success if none is thrown.
         */
        public function extractTo(string $directory, array|string|null $files = null, bool $overwrite = false): bool {}
        /**
         * Get the alias for Phar
         *
         * @return ?string Returns the alias or null if there's no alias.
         */
        public function getAlias(): ?string {}
        /**
         * Get the real path to the Phar archive on disk
         */
        public function getPath(): string {}
        /**
         * Returns phar archive meta-data
         *
         * @return mixed Any PHP value that can be serialized and is stored as meta-data for the Phar archive, or null if no meta-data is stored.
         */
        public function getMetadata(array $unserializeOptions = []): mixed {}
        /**
         * Return whether phar was modified
         *
         * @return bool true if the phar has been modified since opened, false if not.
         */
        public function getModified(): bool {}
        /**
         * Return MD5/SHA1/SHA256/SHA512/OpenSSL signature of a Phar archive
         *
         * @return array|false Array with the opened archive's signature in hash key and MD5, SHA-1, SHA-256, SHA-512, or OpenSSL in hash_type. This signature is a hash calculated on the entire phar's contents, and may be used to verify the integrity of the archive. A valid signature is absolutely required of all executable phar archives if the phar.require_hash INI variable is set to true. If there is no signature, the function returns false.
         */
        public function getSignature(): array|false {}
        /**
         * Return the PHP loader or bootstrap stub of a Phar archive
         *
         * @return string Returns a string containing the contents of the bootstrap loader (stub) of the current Phar archive.
         */
        public function getStub(): string {}
        /**
         * Return version info of Phar archive
         *
         * @return string The opened archive's API version. This is not to be confused with the API version that the loaded phar extension will use to create new phars. Each Phar archive has the API version hard-coded into its manifest. See Phar file format documentation for more information.
         */
        public function getVersion(): string {}
        /**
         * Returns whether phar has global meta-data
         *
         * @return bool Returns true if meta-data has been set, and false if not.
         */
        public function hasMetadata(): bool {}
        /**
         * Used to determine whether Phar write operations are being buffered, or are flushing directly to disk
         *
         * @return bool Returns true if the write operations are being buffer, false otherwise.
         */
        public function isBuffering(): bool {}
        /**
         * Returns Phar::GZ or PHAR::BZ2 if the entire phar archive is compressed (.tar.gz/tar.bz and so on)
         *
         * @return int|false Phar::GZ, Phar::BZ2 or false.
         */
        public function isCompressed(): int|false {}
        /**
         * Returns true if the phar archive is based on the tar/phar/zip file format depending on the parameter
         *
         * @param int $format Either Phar::PHAR, Phar::TAR, or Phar::ZIP to test for the format of the archive.
         * @return bool Returns true if the phar archive matches the file format requested by the parameter
         */
        public function isFileFormat(int $format): bool {}
        /**
         * Returns true if the phar archive can be modified
         *
         * @return bool Returns true if the phar archive can be modified
         */
        public function isWritable(): bool {}
        /**
         * Determines whether a file exists in the phar
         *
         * @param mixed $localName The filename (relative path) to look for in a Phar.
         * @return bool Returns true if the file exists within the phar, or false if not.
         */
        public function offsetExists($localName): bool {}
        /**
         * Gets a PharFileInfo object for a specific file
         *
         * @param mixed $localName The filename (relative path) to look for in a Phar.
         * @return \SplFileInfo A PharFileInfo object is returned that can be used to iterate over a file's contents or to retrieve information about the current file.
         */
        public function offsetGet($localName): \SplFileInfo {}
        /**
         * Set the contents of an internal file to those of an external file
         *
         * @param mixed $localName The filename (relative path) to modify in a Phar.
         * @param mixed $value Content of the file.
         */
        public function offsetSet($localName, $value): void {}
        /**
         * Remove a file from a phar
         *
         * @param mixed $localName The filename (relative path) to modify in a Phar.
         */
        public function offsetUnset($localName): void {}
        /**
         * Set the alias for the Phar archive
         *
         * @param string $alias A shorthand string that this archive can be referred to in phar stream wrapper access.
         * @return true Always returns true.
         */
        public function setAlias(string $alias): true {}
        /**
         * Used to set the PHP loader or bootstrap stub of a Phar archive to the default loader
         *
         * @param ?string $index Relative path within the phar archive to run if accessed on the command-line
         * @param ?string $webIndex Relative path within the phar archive to run if accessed through a web browser
         * @return true Always returns true.
         */
        public function setDefaultStub(?string $index = null, ?string $webIndex = null): true {}
        /**
         * Sets phar archive meta-data
         *
         * @param mixed $metadata Any PHP variable containing information to store that describes the phar archive
         */
        public function setMetadata(mixed $metadata): void {}
        /**
         * Set the signature algorithm for a phar and apply it
         *
         * @param int $algo One of Phar::MD5, Phar::SHA1, Phar::SHA256, Phar::SHA512, or Phar::OPENSSL
         * @param ?string $privateKey The contents of an OpenSSL private key, as extracted from a certificate or OpenSSL key file:
         */
        public function setSignatureAlgorithm(int $algo, ?string $privateKey = null): void {}
        /**
         * Used to set the PHP loader or bootstrap stub of a Phar archive
         *
         * @param mixed $stub A string or an open stream handle to use as the executable stub for this phar archive.
         * @param int $length Length of $stub in bytes.
         * @return true Always returns true.
         */
        public function setStub($stub, int $length = null): true {}
        /**
         * Start buffering Phar write operations, do not modify the Phar object on disk
         */
        public function startBuffering(): void {}
        /**
         * Stop buffering write requests to the Phar archive, and save changes to disk
         */
        public function stopBuffering(): void {}
        /**
         * Returns the api version
         *
         * @return string The API version string as in "1.0.0".
         */
        final public static function apiVersion(): string {}
        /**
         * Returns whether phar extension supports compression using either zlib or bzip2
         *
         * @param int $compression Either Phar::GZ or Phar::BZ2 can be used to test whether compression is possible with a specific compression algorithm (zlib or bzip2).
         * @return bool true if compression/decompression is available, false if not.
         */
        final public static function canCompress(int $compression = 0): bool {}
        /**
         * Returns whether phar extension supports writing and creating phars
         *
         * @return bool true if write access is enabled, false if it is disabled.
         */
        final public static function canWrite(): bool {}
        /**
         * Create a phar-file format specific stub
         *
         * @param ?string $index Relative path within the phar archive to run if accessed on the command-line
         * @param ?string $webIndex Relative path within the phar archive to run if accessed through a web browser
         * @return string Returns a string containing the contents of a customized bootstrap loader (stub) that allows the created Phar archive to work with or without the Phar extension enabled.
         */
        final public static function createDefaultStub(?string $index = null, ?string $webIndex = null): string {}
        /**
         * Return array of supported compression algorithms
         *
         * @return array Returns an array containing any of Phar::GZ or Phar::BZ2, depending on the availability of the zlib extension or the bz2 extension.
         */
        final public static function getSupportedCompression(): array {}
        /**
         * Return array of supported signature types
         *
         * @return array Returns an array containing any of MD5, SHA-1, SHA-256, SHA-512, or OpenSSL.
         */
        final public static function getSupportedSignatures(): array {}
        /**
         * Instructs phar to intercept fopen, file_get_contents, opendir, and all of the stat-related functions
         */
        final public static function interceptFileFuncs(): void {}
        /**
         * Returns whether the given filename is a valid phar filename
         *
         * @param string $filename The name or full path to a phar archive not yet created
         * @param bool $executable This parameter determines whether the filename should be treated as a phar executable archive, or a data non-executable archive
         * @return bool Returns true if the filename is valid, false if not.
         */
        final public static function isValidPharFilename(string $filename, bool $executable = true): bool {}
        /**
         * Loads any phar archive with an alias
         *
         * @param string $filename the full or relative path to the phar archive to open
         * @param ?string $alias The alias that may be used to refer to the phar archive. Note that many phar archives specify an explicit alias inside the phar archive, and a PharException will be thrown if a new alias is specified in this case.
         * @return bool Returns true on success or false on failure.
         */
        final public static function loadPhar(string $filename, ?string $alias = null): bool {}
        /**
         * Reads the currently executed file (a phar) and registers its manifest
         *
         * @param ?string $alias The alias that can be used in phar:// URLs to refer to this archive, rather than its full path.
         * @param int $offset Unused variable, here for compatibility with PEAR's PHP_Archive.
         * @return bool Returns true on success or false on failure.
         */
        final public static function mapPhar(?string $alias = null, int $offset = 0): bool {}
        /**
         * Returns the full path on disk or full phar URL to the currently executing Phar archive
         *
         * @param bool $returnPhar If false, the full path on disk to the phar archive is returned. If true, a full phar URL is returned.
         * @return string Returns the filename if valid, empty string otherwise.
         */
        final public static function running(bool $returnPhar = true): string {}
        /**
         * Mount an external path or file to a virtual location within the phar archive
         *
         * @param string $pharPath The internal path within the phar archive to use as the mounted path location. This must be a relative path within the phar archive, and must not already exist.
         * @param string $externalPath A path or URL to an external file or directory to mount within the phar archive
         */
        final public static function mount(string $pharPath, string $externalPath): void {}
        /**
         * Defines a list of up to 4 $_SERVER variables that should be modified for execution
         *
         * @param array $variables An array of any of the strings REQUEST_URI, PHP_SELF, SCRIPT_NAME and SCRIPT_FILENAME. Other values trigger an exception, and Phar::mungServer() is case-sensitive.
         */
        final public static function mungServer(array $variables): void {}
        /**
         * Completely remove a phar archive from disk and from memory
         *
         * @param string $filename The path on disk to the phar archive.
         * @return true Always returns true.
         */
        final public static function unlinkArchive(string $filename): true {}
        /**
         * Routes a request from a web browser to an internal file within the phar archive
         *
         * @param ?string $alias The alias that can be used in phar:// URLs to refer to this archive, rather than its full path.
         * @param ?string $index The location within the phar of the directory index.
         * @param ?string $fileNotFoundScript The location of the script to run when a file is not found. This script should output the proper HTTP 404 headers.
         * @param array $mimeTypes An array mapping additional file extensions to MIME type. If the default mapping is sufficient, pass an empty array. By default, these extensions are mapped to these MIME types:
         * @param ?callable $rewrite The rewrites function is passed a string as its only parameter and must return a string or false.
         */
        final public static function webPhar(?string $alias = null, ?string $index = null, ?string $fileNotFoundScript = null, array $mimeTypes = [], ?callable $rewrite = null): void {}
    }
    /**
     * The PharData class provides a high-level interface to accessing and creating non-executable tar and zip archives. Because these archives do not contain a stub and cannot be executed by the phar extension, it is possible to create and manipulate regular zip and tar files using the PharData class even if phar.readonly php.ini setting is 1.
     */
    class PharData extends \RecursiveDirectoryIterator implements \Countable, \ArrayAccess
    {
        /**
         * Construct a non-executable tar or zip archive object
         *
         * @param string $filename Path to an existing tar/zip archive or to-be-created archive
         * @param int $flags Flags to pass to Phar parent class RecursiveDirectoryIterator.
         * @param ?string $alias Alias with which this Phar archive should be referred to in calls to stream functionality.
         * @param int $format One of the file format constants available within the Phar class.
         */
        public function __construct(string $filename, int $flags = 12288, ?string $alias = null, int $format = 0) {}
        /**
         * Destructs a non-executable tar or zip archive object
         */
        public function __destruct() {}
        /**
         * Add an empty directory to the tar/zip archive
         *
         * @param string $directory The name of the empty directory to create in the phar archive
         */
        public function addEmptyDir(string $directory): void {}
        /**
         * Add a file from the filesystem to the tar/zip archive
         *
         * @param string $filename Full or relative path to a file on disk to be added to the phar archive.
         * @param ?string $localName Path that the file will be stored in the archive.
         */
        public function addFile(string $filename, ?string $localName = null): void {}
        /**
         * Add a file from a string to the tar/zip archive
         *
         * @param string $localName Path that the file will be stored in the archive.
         * @param string $contents The file contents to store
         */
        public function addFromString(string $localName, string $contents): void {}
        /**
         * Construct a tar/zip archive from the files within a directory
         *
         * @param string $directory The full or relative path to the directory that contains all files to add to the archive.
         * @param string $pattern An optional pcre regular expression that is used to filter the list of files. Only file paths matching the regular expression will be included in the archive.
         * @return array Phar::buildFromDirectory() returns an associative array mapping internal path of file to the full path of the file on the filesystem, or false on failure.
         */
        public function buildFromDirectory(string $directory, string $pattern = ''): array {}
        /**
         * Construct a tar or zip archive from an iterator
         *
         * @param \Traversable $iterator Any iterator that either associatively maps tar/zip file to location or returns SplFileInfo objects
         * @param ?string $baseDirectory For iterators that return SplFileInfo objects, the portion of each file's full path to remove when adding to the tar/zip archive
         * @return array PharData::buildFromIterator() returns an associative array mapping internal path of file to the full path of the file on the filesystem.
         */
        public function buildFromIterator(\Traversable $iterator, ?string $baseDirectory = null): array {}
        /**
         * Compresses all files in the current tar/zip archive
         *
         * @param int $compression Compression must be one of Phar::GZ, Phar::BZ2 to add compression, or Phar::NONE to remove compression.
         */
        public function compressFiles(int $compression): void {}
        /**
         * Decompresses all files in the current zip archive
         *
         * @return true Always returns true.
         */
        public function decompressFiles(): true {}
        /**
         * Compresses the entire tar/zip archive using Gzip or Bzip2 compression
         *
         * @param int $compression Compression must be one of Phar::GZ, Phar::BZ2 to add compression, or Phar::NONE to remove compression.
         * @param ?string $extension By default, the extension is .tar.gz or .tar.bz2 for compressing a tar, and .tar for decompressing.
         * @return ?\PharData A PharData object is returned on success, or null on failure.
         */
        public function compress(int $compression, ?string $extension = null): ?\PharData {}
        /**
         * Decompresses the entire Phar archive
         *
         * @param ?string $extension For decompressing, the default file extension is .tar. Use this parameter to specify another file extension. Be aware that only executable archives can contain .phar in their filename.
         * @return ?\PharData A PharData object is returned on success, or null on failure.
         */
        public function decompress(?string $extension = null): ?\PharData {}
        /**
         * Convert a non-executable tar/zip archive to an executable phar archive
         *
         * @param ?int $format This should be one of Phar::PHAR, Phar::TAR, or Phar::ZIP. If set to null, the existing file format will be preserved.
         * @param ?int $compression This should be one of Phar::NONE for no whole-archive compression, Phar::GZ for zlib-based compression, and Phar::BZ2 for bzip-based compression.
         * @param ?string $extension This parameter is used to override the default file extension for a converted archive. Note that all zip- and tar-based phar archives must contain .phar in their file extension in order to be processed as a phar archive.
         * @return ?\Phar The method returns a Phar object on success, or null on failure.
         */
        public function convertToExecutable(?int $format = null, ?int $compression = null, ?string $extension = null): ?\Phar {}
        /**
         * Convert a phar archive to a non-executable tar or zip file
         *
         * @param ?int $format This should be one of Phar::TAR or Phar::ZIP. If set to null, the existing file format will be preserved.
         * @param ?int $compression This should be one of Phar::NONE for no whole-archive compression, Phar::GZ for zlib-based compression, and Phar::BZ2 for bzip-based compression.
         * @param ?string $extension This parameter is used to override the default file extension for a converted archive. Note that .phar cannot be used anywhere in the filename for a non-executable tar or zip archive.
         * @return ?\PharData The method returns a PharData object on success, or null on failure.
         */
        public function convertToData(?int $format = null, ?int $compression = null, ?string $extension = null): ?\PharData {}
        /**
         * Copy a file internal to the tar/zip archive to another new file within the same archive
         *
         * @return true Always returns true.
         */
        public function copy(string $from, string $to): true {}
        /**
         * Returns the number of entries (files) in the Phar archive
         *
         * @param int $mode $mode is an integer value specifying the counting mode to be used. By default, it is set to COUNT_NORMAL, which counts only the number of items in the archive that have not been deleted or hidden. When set to COUNT_RECURSIVE, it counts all items in the archive, including those that have been deleted or hidden.
         * @return int The number of files contained within this phar, or 0 (the number zero) if none.
         */
        public function count(int $mode = COUNT_NORMAL): int {}
        /**
         * Delete a file within a tar/zip archive
         *
         * @param string $localName Path within an archive to the file to delete.
         * @return true Always returns true.
         */
        public function delete(string $localName): true {}
        /**
         * Deletes the global metadata of a zip archive
         *
         * @return true Always returns true.
         */
        public function delMetadata(): true {}
        /**
         * Extract the contents of a tar/zip archive to a directory
         *
         * @param string $directory Path to extract the given files to
         * @param array|string|null $files The name of a file or directory to extract, or an array of files/directories to extract
         * @param bool $overwrite Set to true to enable overwriting existing files
         * @return bool returns true on success, but it is better to check for thrown exception, and assume success if none is thrown.
         */
        public function extractTo(string $directory, array|string|null $files = null, bool $overwrite = false): bool {}
        /**
         * Get the alias for Phar
         *
         * @return ?string Returns the alias or null if there's no alias.
         */
        public function getAlias(): ?string {}
        /**
         * Get the real path to the Phar archive on disk
         */
        public function getPath(): string {}
        /**
         * Returns phar archive meta-data
         *
         * @return mixed Any PHP value that can be serialized and is stored as meta-data for the Phar archive, or null if no meta-data is stored.
         */
        public function getMetadata(array $unserializeOptions = []): mixed {}
        /**
         * Return whether phar was modified
         *
         * @return bool true if the phar has been modified since opened, false if not.
         */
        public function getModified(): bool {}
        /**
         * Return MD5/SHA1/SHA256/SHA512/OpenSSL signature of a Phar archive
         *
         * @return array|false Array with the opened archive's signature in hash key and MD5, SHA-1, SHA-256, SHA-512, or OpenSSL in hash_type. This signature is a hash calculated on the entire phar's contents, and may be used to verify the integrity of the archive. A valid signature is absolutely required of all executable phar archives if the phar.require_hash INI variable is set to true. If there is no signature, the function returns false.
         */
        public function getSignature(): array|false {}
        /**
         * Return the PHP loader or bootstrap stub of a Phar archive
         *
         * @return string Returns a string containing the contents of the bootstrap loader (stub) of the current Phar archive.
         */
        public function getStub(): string {}
        /**
         * Return version info of Phar archive
         *
         * @return string The opened archive's API version. This is not to be confused with the API version that the loaded phar extension will use to create new phars. Each Phar archive has the API version hard-coded into its manifest. See Phar file format documentation for more information.
         */
        public function getVersion(): string {}
        /**
         * Returns whether phar has global meta-data
         *
         * @return bool Returns true if meta-data has been set, and false if not.
         */
        public function hasMetadata(): bool {}
        /**
         * Used to determine whether Phar write operations are being buffered, or are flushing directly to disk
         *
         * @return bool Returns true if the write operations are being buffer, false otherwise.
         */
        public function isBuffering(): bool {}
        /**
         * Returns Phar::GZ or PHAR::BZ2 if the entire phar archive is compressed (.tar.gz/tar.bz and so on)
         *
         * @return int|false Phar::GZ, Phar::BZ2 or false.
         */
        public function isCompressed(): int|false {}
        /**
         * Returns true if the phar archive is based on the tar/phar/zip file format depending on the parameter
         *
         * @param int $format Either Phar::PHAR, Phar::TAR, or Phar::ZIP to test for the format of the archive.
         * @return bool Returns true if the phar archive matches the file format requested by the parameter
         */
        public function isFileFormat(int $format): bool {}
        /**
         * Returns true if the tar/zip archive can be modified
         *
         * @return bool Returns true if the tar/zip archive can be modified
         */
        public function isWritable(): bool {}
        /**
         * Determines whether a file exists in the phar
         *
         * @param mixed $localName The filename (relative path) to look for in a Phar.
         * @return bool Returns true if the file exists within the phar, or false if not.
         */
        public function offsetExists($localName): bool {}
        /**
         * Gets a PharFileInfo object for a specific file
         *
         * @param mixed $localName The filename (relative path) to look for in a Phar.
         * @return \SplFileInfo A PharFileInfo object is returned that can be used to iterate over a file's contents or to retrieve information about the current file.
         */
        public function offsetGet($localName): \SplFileInfo {}
        /**
         * Set the contents of a file within the tar/zip to those of an external file or string
         *
         * @param mixed $localName The filename (relative path) to modify in a tar or zip archive.
         * @param mixed $value Content of the file.
         */
        public function offsetSet($localName, $value): void {}
        /**
         * Remove a file from a tar/zip archive
         *
         * @param mixed $localName The filename (relative path) to modify in the tar/zip archive.
         */
        public function offsetUnset($localName): void {}
        /**
         * Dummy function (Phar::setAlias is not valid for PharData)
         *
         * @param string $alias A shorthand string that this archive can be referred to in phar stream wrapper access. This parameter is ignored.
         */
        public function setAlias(string $alias): bool {}
        /**
         * Dummy function (Phar::setDefaultStub is not valid for PharData)
         *
         * @param ?string $index Relative path within the phar archive to run if accessed on the command-line
         * @param ?string $webIndex Relative path within the phar archive to run if accessed through a web browser
         * @return bool Returns true on success or false on failure.
         */
        public function setDefaultStub(?string $index = null, ?string $webIndex = null): bool {}
        /**
         * Sets phar archive meta-data
         *
         * @param mixed $metadata Any PHP variable containing information to store that describes the phar archive
         */
        public function setMetadata(mixed $metadata): void {}
        /**
         * Set the signature algorithm for a phar and apply it
         *
         * @param int $algo One of Phar::MD5, Phar::SHA1, Phar::SHA256, Phar::SHA512, or Phar::OPENSSL
         * @param ?string $privateKey The contents of an OpenSSL private key, as extracted from a certificate or OpenSSL key file:
         */
        public function setSignatureAlgorithm(int $algo, ?string $privateKey = null): void {}
        /**
         * Dummy function (Phar::setStub is not valid for PharData)
         *
         * @param mixed $stub Formally, a string or an open stream handle to use as the executable stub for this phar archive. This parameter is ignored.
         * @param int $length $stub in bytes. This parameter is ignored.
         * @return true Always returns true.
         */
        public function setStub($stub, int $length = null): true {}
        /**
         * Start buffering Phar write operations, do not modify the Phar object on disk
         */
        public function startBuffering(): void {}
        /**
         * Stop buffering write requests to the Phar archive, and save changes to disk
         */
        public function stopBuffering(): void {}
        /**
         * Returns the api version
         *
         * @return string The API version string as in "1.0.0".
         */
        final public static function apiVersion(): string {}
        /**
         * Returns whether phar extension supports compression using either zlib or bzip2
         *
         * @param int $compression Either Phar::GZ or Phar::BZ2 can be used to test whether compression is possible with a specific compression algorithm (zlib or bzip2).
         * @return bool true if compression/decompression is available, false if not.
         */
        final public static function canCompress(int $compression = 0): bool {}
        /**
         * Returns whether phar extension supports writing and creating phars
         *
         * @return bool true if write access is enabled, false if it is disabled.
         */
        final public static function canWrite(): bool {}
        /**
         * Create a phar-file format specific stub
         *
         * @param ?string $index Relative path within the phar archive to run if accessed on the command-line
         * @param ?string $webIndex Relative path within the phar archive to run if accessed through a web browser
         * @return string Returns a string containing the contents of a customized bootstrap loader (stub) that allows the created Phar archive to work with or without the Phar extension enabled.
         */
        final public static function createDefaultStub(?string $index = null, ?string $webIndex = null): string {}
        /**
         * Return array of supported compression algorithms
         *
         * @return array Returns an array containing any of Phar::GZ or Phar::BZ2, depending on the availability of the zlib extension or the bz2 extension.
         */
        final public static function getSupportedCompression(): array {}
        /**
         * Return array of supported signature types
         *
         * @return array Returns an array containing any of MD5, SHA-1, SHA-256, SHA-512, or OpenSSL.
         */
        final public static function getSupportedSignatures(): array {}
        /**
         * Instructs phar to intercept fopen, file_get_contents, opendir, and all of the stat-related functions
         */
        final public static function interceptFileFuncs(): void {}
        /**
         * Returns whether the given filename is a valid phar filename
         *
         * @param string $filename The name or full path to a phar archive not yet created
         * @param bool $executable This parameter determines whether the filename should be treated as a phar executable archive, or a data non-executable archive
         * @return bool Returns true if the filename is valid, false if not.
         */
        final public static function isValidPharFilename(string $filename, bool $executable = true): bool {}
        /**
         * Loads any phar archive with an alias
         *
         * @param string $filename the full or relative path to the phar archive to open
         * @param ?string $alias The alias that may be used to refer to the phar archive. Note that many phar archives specify an explicit alias inside the phar archive, and a PharException will be thrown if a new alias is specified in this case.
         * @return bool Returns true on success or false on failure.
         */
        final public static function loadPhar(string $filename, ?string $alias = null): bool {}
        /**
         * Reads the currently executed file (a phar) and registers its manifest
         *
         * @param ?string $alias The alias that can be used in phar:// URLs to refer to this archive, rather than its full path.
         * @param int $offset Unused variable, here for compatibility with PEAR's PHP_Archive.
         * @return bool Returns true on success or false on failure.
         */
        final public static function mapPhar(?string $alias = null, int $offset = 0): bool {}
        /**
         * Returns the full path on disk or full phar URL to the currently executing Phar archive
         *
         * @param bool $returnPhar If false, the full path on disk to the phar archive is returned. If true, a full phar URL is returned.
         * @return string Returns the filename if valid, empty string otherwise.
         */
        final public static function running(bool $returnPhar = true): string {}
        /**
         * Mount an external path or file to a virtual location within the phar archive
         *
         * @param string $pharPath The internal path within the phar archive to use as the mounted path location. This must be a relative path within the phar archive, and must not already exist.
         * @param string $externalPath A path or URL to an external file or directory to mount within the phar archive
         */
        final public static function mount(string $pharPath, string $externalPath): void {}
        /**
         * Defines a list of up to 4 $_SERVER variables that should be modified for execution
         *
         * @param array $variables An array of any of the strings REQUEST_URI, PHP_SELF, SCRIPT_NAME and SCRIPT_FILENAME. Other values trigger an exception, and Phar::mungServer() is case-sensitive.
         */
        final public static function mungServer(array $variables): void {}
        /**
         * Completely remove a phar archive from disk and from memory
         *
         * @param string $filename The path on disk to the phar archive.
         * @return true Always returns true.
         */
        final public static function unlinkArchive(string $filename): true {}
        /**
         * Routes a request from a web browser to an internal file within the phar archive
         *
         * @param ?string $alias The alias that can be used in phar:// URLs to refer to this archive, rather than its full path.
         * @param ?string $index The location within the phar of the directory index.
         * @param ?string $fileNotFoundScript The location of the script to run when a file is not found. This script should output the proper HTTP 404 headers.
         * @param array $mimeTypes An array mapping additional file extensions to MIME type. If the default mapping is sufficient, pass an empty array. By default, these extensions are mapped to these MIME types:
         * @param ?callable $rewrite The rewrites function is passed a string as its only parameter and must return a string or false.
         */
        final public static function webPhar(?string $alias = null, ?string $index = null, ?string $fileNotFoundScript = null, array $mimeTypes = [], ?callable $rewrite = null): void {}
    }
    /**
     * The PharFileInfo class provides a high-level interface to the contents and attributes of a single file within a phar archive.
     */
    class PharFileInfo extends \SplFileInfo
    {
        /**
         * Construct a Phar entry object
         *
         * @param string $filename The full url to retrieve a file. If you wish to retrieve the information for the file my/file.php from the phar boo.phar, the entry should be phar://boo.phar/my/file.php.
         */
        public function __construct(string $filename) {}
        /**
         * Destructs a Phar entry object
         */
        public function __destruct() {}
        /**
         * Sets file-specific permission bits
         *
         * @param int $perms permissions (see chmod())
         */
        public function chmod(int $perms): void {}
        /**
         * Compresses the current Phar entry with either zlib or bzip2 compression
         *
         * @param int $compression Compression must be Phar::GZ or Phar::BZ2.
         * @return true Always returns true.
         */
        public function compress(int $compression): true {}
        /**
         * Decompresses the current Phar entry within the phar
         *
         * @return true Always returns true.
         */
        public function decompress(): true {}
        /**
         * Deletes the metadata of the entry
         *
         * @return true Always returns true. As with all functionality that modifies the contents of a phar, the phar.readonly INI variable must be off in order to succeed if the file is within a Phar archive. Files within PharData archives do not have this restriction.
         */
        public function delMetadata(): true {}
        /**
         * Returns the actual size of the file (with compression) inside the Phar archive
         *
         * @return int The size in bytes of the file within the Phar archive on disk.
         */
        public function getCompressedSize(): int {}
        /**
         * Returns CRC32 code or throws an exception if CRC has not been verified
         *
         * @return int The crc32() checksum of the file within the Phar archive.
         */
        public function getCRC32(): int {}
        /**
         * Get the complete file contents of the entry
         *
         * @return string Returns the file contents.
         */
        public function getContent(): string {}
        /**
         * Returns file-specific meta-data saved with a file
         *
         * @return mixed any PHP variable that can be serialized and is stored as meta-data for the file, or null if no meta-data is stored.
         */
        public function getMetadata(array $unserializeOptions = []): mixed {}
        /**
         * Returns the Phar file entry flags
         *
         * @return int The Phar flags (always 0 in the current implementation)
         */
        public function getPharFlags(): int {}
        /**
         * Returns the metadata of the entry
         *
         * @return bool Returns false if no metadata is set or is null, true if metadata is not null
         */
        public function hasMetadata(): bool {}
        /**
         * Returns whether the entry is compressed
         *
         * @param ?int $compression One of Phar::GZ or Phar::BZ2, defaults to any compression.
         * @return bool true if the file is compressed within the Phar archive, false if not.
         */
        public function isCompressed(?int $compression = null): bool {}
        /**
         * Returns whether file entry has had its CRC verified
         *
         * @return bool true if the file has had its CRC verified, false if not.
         */
        public function isCRCChecked(): bool {}
        /**
         * Sets file-specific meta-data saved with a file
         *
         * @param mixed $metadata Any PHP variable containing information to store alongside a file
         */
        public function setMetadata(mixed $metadata): void {}
    }
}
