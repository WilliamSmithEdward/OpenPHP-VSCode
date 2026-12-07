<?php

// Declarations of PHP's `libxml` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * libxml version like 20605 or 20617
     */
    const LIBXML_VERSION = 20914;
    /**
     * libxml version like 2.6.5 or 2.6.17
     */
    const LIBXML_DOTTED_VERSION = '2.9.14';
    /**
     * Version of libxml's core parser module.
     */
    const LIBXML_LOADED_VERSION = '20914';
    /**
     * Enables recovery mode when parsing a document.
     */
    const LIBXML_RECOVER = 1;
    /**
     * Substitute entities
     */
    const LIBXML_NOENT = 2;
    /**
     * Load the external subset
     */
    const LIBXML_DTDLOAD = 4;
    /**
     * Default DTD attributes
     */
    const LIBXML_DTDATTR = 8;
    /**
     * Validate with the DTD
     */
    const LIBXML_DTDVALID = 16;
    /**
     * Suppress error reports
     */
    const LIBXML_NOERROR = 32;
    /**
     * Suppress warning reports
     */
    const LIBXML_NOWARNING = 64;
    /**
     * Remove blank nodes
     */
    const LIBXML_NOBLANKS = 256;
    /**
     * Perform XInclude substitution (only for pull parsers, i.e. XMLReader).
     */
    const LIBXML_XINCLUDE = 1024;
    /**
     * Remove redundant namespace declarations
     */
    const LIBXML_NSCLEAN = 8192;
    /**
     * Merge CDATA as text nodes
     */
    const LIBXML_NOCDATA = 16384;
    /**
     * Disable network access when loading documents
     */
    const LIBXML_NONET = 2048;
    /**
     * Sets XML_PARSE_PEDANTIC flag, which enables pedantic error reporting.
     */
    const LIBXML_PEDANTIC = 128;
    /**
     * Activate small nodes allocation optimization. This may speed up your application without needing to change the code.
     */
    const LIBXML_COMPACT = 65536;
    /**
     * Drop the XML declaration when saving a document
     */
    const LIBXML_NOXMLDECL = 2;
    /**
     * Sets XML_PARSE_HUGE flag, which increases some hardcoded limits from the parser. This affects limits like maximum depth of a document or the entity recursion, as well as limits of the size of text nodes.
     */
    const LIBXML_PARSEHUGE = 524288;
    /**
     * Allows line numbers greater than 65535 to be reported correctly.
     */
    const LIBXML_BIGLINES = 4194304;
    /**
     * Expand empty tags (e.g. <br/> to <br></br>)
     */
    const LIBXML_NOEMPTYTAG = 4;
    /**
     * Create default/fixed value nodes during XSD schema validation
     */
    const LIBXML_SCHEMA_CREATE = 1;
    /**
     * Sets HTML_PARSE_NOIMPLIED flag, which turns off the automatic adding of implied html/body... elements.
     */
    const LIBXML_HTML_NOIMPLIED = 8192;
    /**
     * Sets HTML_PARSE_NODEFDTD flag, which prevents a default doctype being added when one is not found.
     */
    const LIBXML_HTML_NODEFDTD = 4;
    /**
     * No errors
     */
    const LIBXML_ERR_NONE = 0;
    /**
     * A simple warning
     */
    const LIBXML_ERR_WARNING = 1;
    /**
     * A recoverable error
     */
    const LIBXML_ERR_ERROR = 2;
    /**
     * A fatal error
     */
    const LIBXML_ERR_FATAL = 3;
    /**
     * Set the streams context for the next libxml document load or write
     *
     * @param mixed $context The stream context resource (created with stream_context_create())
     */
    function libxml_set_streams_context($context): void {}
    /**
     * Disable libxml errors and allow user to fetch error information as needed
     *
     * @param ?bool $use_errors Enable (true) user error handling or disable (false) user error handling. Disabling will also clear any existing libxml errors.
     * @return bool This function returns the previous value of $use_errors.
     */
    function libxml_use_internal_errors(?bool $use_errors = null): bool {}
    /**
     * Retrieve last error from libxml
     *
     * @return \LibXMLError|false Returns a LibXMLError object if there is any error in the buffer, false otherwise.
     */
    function libxml_get_last_error(): \LibXMLError|false {}
    /**
     * Retrieve array of errors
     *
     * @return array Returns an array with LibXMLError objects if there are any errors in the buffer, or an empty array otherwise.
     */
    function libxml_get_errors(): array {}
    /**
     * Clear libxml error buffer
     */
    function libxml_clear_errors(): void {}
    /**
     * Disable the ability to load external entities
     *
     * @param bool $disable Disable (true) or enable (false) libxml extensions (such as , and ) to load external entities.
     * @return bool Returns the previous value.
     * @deprecated
     */
    function libxml_disable_entity_loader(bool $disable = true): bool {}
    /**
     * Changes the default external entity loader
     *
     * @param ?callable $resolver_function A callable with the following signature: resourcestringnullresolver stringnull$public_id string$system_id array$context
     * @return true Always returns true.
     */
    function libxml_set_external_entity_loader(?callable $resolver_function): true {}
    /**
     * Get the current external entity loader
     *
     * @return ?callable The external entity loader previously installed by libxml_set_external_entity_loader(). If that function was never called, or if it was called with null, null will be returned.
     */
    function libxml_get_external_entity_loader(): ?callable {}
    /**
     * Contains various information about errors thrown by libxml. The error codes are described within the official xmlError API documentation.
     */
    class LibXMLError
    {
        /**
         * the severity of the error (one of the following constants: LIBXML_ERR_WARNING, LIBXML_ERR_ERROR or LIBXML_ERR_FATAL)
         */
        public int $level;
        /**
         * The error's code.
         */
        public int $code;
        /**
         * The column where the error occurred.
         */
        public int $column;
        /**
         * The error message, if any.
         */
        public string $message;
        /**
         * The filename, or empty if the XML was loaded from a string.
         */
        public string $file;
        /**
         * The line where the error occurred.
         */
        public int $line;
    }
}
