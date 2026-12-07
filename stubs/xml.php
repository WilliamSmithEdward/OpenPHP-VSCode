<?php

// Declarations of PHP's `xml` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * No error. A result of xml_get_error_code().
     */
    const XML_ERROR_NONE = 0;
    /**
     * The parser ran out of memory. A result of xml_get_error_code().
     */
    const XML_ERROR_NO_MEMORY = 1;
    /**
     * A syntax error. A result of xml_get_error_code().
     */
    const XML_ERROR_SYNTAX = 2;
    /**
     * No element was found. A result of xml_get_error_code().
     */
    const XML_ERROR_NO_ELEMENTS = 3;
    /**
     * The document is not well-formed: an invalid token. A result of xml_get_error_code().
     */
    const XML_ERROR_INVALID_TOKEN = 4;
    /**
     * A token was not closed. A result of xml_get_error_code().
     */
    const XML_ERROR_UNCLOSED_TOKEN = 5;
    /**
     * A character is incomplete. A result of xml_get_error_code().
     */
    const XML_ERROR_PARTIAL_CHAR = 6;
    /**
     * A closing tag does not match its opening tag. A result of xml_get_error_code().
     */
    const XML_ERROR_TAG_MISMATCH = 7;
    /**
     * An attribute is given twice on one element. A result of xml_get_error_code().
     */
    const XML_ERROR_DUPLICATE_ATTRIBUTE = 8;
    /**
     * There is text after the root element. A result of xml_get_error_code().
     */
    const XML_ERROR_JUNK_AFTER_DOC_ELEMENT = 9;
    /**
     * A parameter entity is referred to where that is not allowed. A result of xml_get_error_code().
     */
    const XML_ERROR_PARAM_ENTITY_REF = 10;
    /**
     * An entity is not defined. A result of xml_get_error_code().
     */
    const XML_ERROR_UNDEFINED_ENTITY = 11;
    /**
     * An entity refers to itself. A result of xml_get_error_code().
     */
    const XML_ERROR_RECURSIVE_ENTITY_REF = 12;
    /**
     * An entity is not properly nested in the markup around it. A result of xml_get_error_code().
     */
    const XML_ERROR_ASYNC_ENTITY = 13;
    /**
     * A character reference names an invalid character number. A result of xml_get_error_code().
     */
    const XML_ERROR_BAD_CHAR_REF = 14;
    /**
     * A binary entity is referred to. A result of xml_get_error_code().
     */
    const XML_ERROR_BINARY_ENTITY_REF = 15;
    /**
     * An attribute refers to an external entity. A result of xml_get_error_code().
     */
    const XML_ERROR_ATTRIBUTE_EXTERNAL_ENTITY_REF = 16;
    /**
     * The XML or text declaration is not at the start of its entity. A result of xml_get_error_code().
     */
    const XML_ERROR_MISPLACED_XML_PI = 17;
    /**
     * The encoding is not known. A result of xml_get_error_code().
     */
    const XML_ERROR_UNKNOWN_ENCODING = 18;
    /**
     * The encoding the XML declaration names is not the one of the document. A result of xml_get_error_code().
     */
    const XML_ERROR_INCORRECT_ENCODING = 19;
    /**
     * A CDATA section was not closed. A result of xml_get_error_code().
     */
    const XML_ERROR_UNCLOSED_CDATA_SECTION = 20;
    /**
     * An external entity reference could not be processed. A result of xml_get_error_code().
     */
    const XML_ERROR_EXTERNAL_ENTITY_HANDLING = 21;
    /**
     * Whether the names of elements are folded to upper case. On by default. For xml_parser_set_option().
     */
    const XML_OPTION_CASE_FOLDING = 1;
    /**
     * The encoding of the text passed to the handlers: ISO-8859-1, US-ASCII or UTF-8. For xml_parser_set_option().
     */
    const XML_OPTION_TARGET_ENCODING = 2;
    /**
     * How many characters to skip at the start of a tag name. For xml_parser_set_option().
     */
    const XML_OPTION_SKIP_TAGSTART = 3;
    /**
     * Whether to skip values that are white space only. For xml_parser_set_option().
     */
    const XML_OPTION_SKIP_WHITE = 4;
    /**
     * Available as of PHP 8.4.0. When libxml2 < 2.7.0 is used (e.g. on PHP 7.x), this option is enabled by default and cannot be disabled.
     */
    const XML_OPTION_PARSE_HUGE = 5;
    /**
     * Holds the SAX implementation method. Can be libxml or expat.
     */
    const XML_SAX_IMPL = 'libxml';
    /**
     * Create an XML parser
     *
     * @param ?string $encoding The input encoding is automatically detected, so that the $encoding parameter specifies only the output encoding. If empty string is passed, the parser attempts to identify which encoding the document is encoded in by looking at the heading 3 or 4 bytes. The default output charset is UTF-8. The supported encodings are ISO-8859-1, UTF-8 and US-ASCII.
     * @return \XMLParser Returns a new XMLParser instance.
     */
    function xml_parser_create(?string $encoding = null): \XMLParser {}
    /**
     * Create an XML parser with namespace support
     *
     * @param ?string $encoding The input encoding is automatically detected, so that the $encoding parameter specifies only the output encoding. The default output charset is UTF-8. The supported encodings are ISO-8859-1, UTF-8 and US-ASCII.
     * @param string $separator With a namespace aware parser tag parameters passed to the various handler functions will consist of namespace and tag name separated by the string specified in $separator.
     * @return \XMLParser Returns a new XMLParser instance.
     */
    function xml_parser_create_ns(?string $encoding = null, string $separator = ':'): \XMLParser {}
    /**
     * Use XML Parser within an object
     *
     * @param \XMLParser $parser A reference to the XML parser to use inside the object.
     * @param object $object The object where to use the XML parser.
     * @return true Always returns true.
     * @deprecated
     */
    function xml_set_object(\XMLParser $parser, object $object): true {}
    /**
     * Set up start and end element handlers
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $start_handler If null is passed, the handler is reset to its default state.
     * @param callable|string|null $end_handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_element_handler(\XMLParser $parser, callable|string|null $start_handler, callable|string|null $end_handler): true {}
    /**
     * Set up character data handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_character_data_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up processing instruction (PI) handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_processing_instruction_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up default handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_default_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up unparsed entity declaration handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_unparsed_entity_decl_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up notation declaration handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_notation_decl_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up external entity reference handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_external_entity_ref_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up start namespace declaration handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_start_namespace_decl_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Set up end namespace declaration handler
     *
     * @param \XMLParser $parser The XML parser.
     * @param callable|string|null $handler If null is passed, the handler is reset to its default state.
     * @return true Always returns true.
     */
    function xml_set_end_namespace_decl_handler(\XMLParser $parser, callable|string|null $handler): true {}
    /**
     * Start parsing an XML document
     *
     * @param \XMLParser $parser A reference to the XML parser to use.
     * @param string $data Chunk of data to parse. A document may be parsed piece-wise by calling xml_parse() several times with new data, as long as the $is_final parameter is set and true when the last data is parsed.
     * @param bool $is_final If set and true, $data is the last piece of data sent in this parse.
     * @return int Returns 1 on success or 0 on failure.
     */
    function xml_parse(\XMLParser $parser, string $data, bool $is_final = false): int {}
    /**
     * Parse XML data into an array structure
     *
     * @param \XMLParser $parser A reference to the XML parser.
     * @param string $data A string containing the XML data.
     * @param mixed $values An array containing the values of the XML data
     * @param mixed $index An array containing pointers to the location of the appropriate values in the $values.
     * @return int|false xml_parse_into_struct() returns 0 for failure and 1 for success. This is not the same as false and true, be careful with operators such as ===.
     */
    function xml_parse_into_struct(\XMLParser $parser, string $data, &$values, &$index = null): int|false {}
    /**
     * Get XML parser error code
     *
     * @param \XMLParser $parser A reference to the XML parser to get error code from.
     * @return int Returns one of the error codes listed in the error codes section.
     */
    function xml_get_error_code(\XMLParser $parser): int {}
    /**
     * Get XML parser error string
     *
     * @param int $error_code An error code from xml_get_error_code().
     * @return ?string Returns a string with a textual description of the error $error_code, or null or "Unknown" if no description was found.
     */
    function xml_error_string(int $error_code): ?string {}
    /**
     * Get current line number for an XML parser
     *
     * @param \XMLParser $parser A reference to the XML parser to get line number from.
     * @return int Returns which line the parser is currently at in its data buffer.
     */
    function xml_get_current_line_number(\XMLParser $parser): int {}
    /**
     * Get current column number for an XML parser
     *
     * @param \XMLParser $parser A reference to the XML parser to get column number from.
     * @return int Returns which column on the current line (as given by xml_get_current_line_number()) the parser is currently at.
     */
    function xml_get_current_column_number(\XMLParser $parser): int {}
    /**
     * Get current byte index for an XML parser
     *
     * @param \XMLParser $parser A reference to the XML parser to get byte index from.
     * @return int Returns which byte index the parser is currently at in its data buffer (starting at 0).
     */
    function xml_get_current_byte_index(\XMLParser $parser): int {}
    /**
     * Free an XML parser
     *
     * @param \XMLParser $parser A reference to the XML parser to free.
     * @return bool Returns true on success or false on failure.
     * @deprecated
     */
    function xml_parser_free(\XMLParser $parser): bool {}
    /**
     * Set options in an XML parser
     *
     * @param \XMLParser $parser A reference to the XML parser to set an option in.
     * @param int $option Which option to set. See below.
     * @param mixed $value The option's new value.
     * @return bool Returns true on success or false on failure.
     */
    function xml_parser_set_option(\XMLParser $parser, int $option, $value): bool {}
    /**
     * Get options from an XML parser
     *
     * @param \XMLParser $parser A reference to the XML parser to get an option from.
     * @param int $option Which option to fetch. XML_OPTION_CASE_FOLDING, XML_OPTION_PARSE_HUGE, XML_OPTION_SKIP_TAGSTART, XML_OPTION_SKIP_WHITE and XML_OPTION_TARGET_ENCODING are available. See xml_parser_set_option() for their description.
     * @return string|int|bool Returns the option's value.
     */
    function xml_parser_get_option(\XMLParser $parser, int $option): string|int|bool {}
    /**
     * A fully opaque class which replaces xml resources as of PHP 8.0.0.
     */
    final class XMLParser {}
}
