<?php

// Declarations of PHP's `xmlreader` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * The XMLReader extension is an XML Pull parser. The reader acts as a cursor going forward on the document stream and stopping at each node on the way.
     */
    class XMLReader
    {
        /**
         * No node type
         */
        public const int NONE = 0;
        /**
         * Start element
         */
        public const int ELEMENT = 1;
        /**
         * Attribute node
         */
        public const int ATTRIBUTE = 2;
        /**
         * Text node
         */
        public const int TEXT = 3;
        /**
         * CDATA node
         */
        public const int CDATA = 4;
        /**
         * Entity Reference node
         */
        public const int ENTITY_REF = 5;
        /**
         * Entity Declaration node
         */
        public const int ENTITY = 6;
        /**
         * Processing Instruction node
         */
        public const int PI = 7;
        /**
         * Comment node
         */
        public const int COMMENT = 8;
        /**
         * Document node
         */
        public const int DOC = 9;
        /**
         * Document Type node
         */
        public const int DOC_TYPE = 10;
        /**
         * Document Fragment node
         */
        public const int DOC_FRAGMENT = 11;
        /**
         * Notation node
         */
        public const int NOTATION = 12;
        /**
         * Whitespace node
         */
        public const int WHITESPACE = 13;
        /**
         * Significant Whitespace node
         */
        public const int SIGNIFICANT_WHITESPACE = 14;
        /**
         * End Element
         */
        public const int END_ELEMENT = 15;
        /**
         * End Entity
         */
        public const int END_ENTITY = 16;
        /**
         * XML Declaration node
         */
        public const int XML_DECLARATION = 17;
        /**
         * Load DTD but do not validate
         */
        public const int LOADDTD = 1;
        /**
         * Load DTD and default attributes but do not validate
         */
        public const int DEFAULTATTRS = 2;
        /**
         * Load DTD and validate while parsing
         */
        public const int VALIDATE = 3;
        /**
         * Substitute entities and expand references
         */
        public const int SUBST_ENTITIES = 4;
        /**
         * The number of attributes on the node
         */
        public int $attributeCount;
        /**
         * The base URI of the node
         */
        public string $baseURI;
        /**
         * Depth of the node in the tree, starting at 0
         */
        public int $depth;
        /**
         * Indicates if node has attributes
         */
        public bool $hasAttributes;
        /**
         * Indicates if node has a text value
         */
        public bool $hasValue;
        /**
         * Indicates if attribute is defaulted from DTD
         */
        public bool $isDefault;
        /**
         * Indicates if node is an empty element tag
         */
        public bool $isEmptyElement;
        /**
         * The local name of the node
         */
        public string $localName;
        /**
         * The qualified name of the node
         */
        public string $name;
        /**
         * The URI of the namespace associated with the node
         */
        public string $namespaceURI;
        /**
         * The node type for the node
         */
        public int $nodeType;
        /**
         * The prefix of the namespace associated with the node
         */
        public string $prefix;
        /**
         * The text value of the node
         */
        public string $value;
        /**
         * The xml:lang scope which the node resides
         */
        public string $xmlLang;
        /**
         * Close the XMLReader input
         *
         * @return true Always returns true.
         */
        public function close(): true {}
        /**
         * Get the value of a named attribute
         *
         * @param string $name The name of the attribute.
         * @return ?string The value of the attribute, or null if no attribute with the given $name is found or not positioned on an element node.
         */
        public function getAttribute(string $name): ?string {}
        /**
         * Get the value of an attribute by index
         *
         * @param int $index The position of the attribute.
         * @return ?string The value of the attribute, or null if no attribute exists at $index or is not positioned on the element.
         */
        public function getAttributeNo(int $index): ?string {}
        /**
         * Get the value of an attribute by localname and URI
         *
         * @param string $name The local name.
         * @param string $namespace The namespace URI.
         * @return ?string The value of the attribute, or null if no attribute with the given $name and $namespace is found or not positioned of element.
         */
        public function getAttributeNs(string $name, string $namespace): ?string {}
        /**
         * Indicates if specified property has been set
         *
         * @param int $property One of the parser option constants.
         * @return bool Returns true on success or false on failure.
         */
        public function getParserProperty(int $property): bool {}
        /**
         * Indicates if the parsed document is valid
         *
         * @return bool Returns true when the document is valid or false otherwise.
         */
        public function isValid(): bool {}
        /**
         * Lookup namespace for a prefix
         *
         * @param string $prefix String containing the prefix.
         * @return ?string The value of the namespace, or null if no namespace exists.
         */
        public function lookupNamespace(string $prefix): ?string {}
        /**
         * Move cursor to a named attribute
         *
         * @param string $name The name of the attribute.
         * @return bool Returns true on success or false on failure.
         */
        public function moveToAttribute(string $name): bool {}
        /**
         * Move cursor to an attribute by index
         *
         * @param int $index The position of the attribute.
         * @return bool Returns true on success or false on failure.
         */
        public function moveToAttributeNo(int $index): bool {}
        /**
         * Move cursor to a named attribute
         *
         * @param string $name The local name.
         * @param string $namespace The namespace URI.
         * @return bool Returns true on success or false on failure.
         */
        public function moveToAttributeNs(string $name, string $namespace): bool {}
        /**
         * Position cursor on the parent Element of current Attribute
         *
         * @return bool Returns true if successful and false if it fails or not positioned on Attribute when this method is called.
         */
        public function moveToElement(): bool {}
        /**
         * Position cursor on the first Attribute
         *
         * @return bool Returns true on success or false on failure.
         */
        public function moveToFirstAttribute(): bool {}
        /**
         * Position cursor on the next Attribute
         *
         * @return bool Returns true on success or false on failure.
         */
        public function moveToNextAttribute(): bool {}
        /**
         * Move to next node in document
         *
         * @return bool Returns true on success or false on failure.
         */
        public function read(): bool {}
        /**
         * Move cursor to next node skipping all subtrees
         *
         * @param ?string $name The name of the next node to move to.
         * @return bool Returns true on success or false on failure.
         */
        public function next(?string $name = null): bool {}
        /**
         * Set the URI containing the XML to parse
         *
         * @param string $uri URI pointing to the document.
         * @param ?string $encoding The document encoding or null.
         * @param int $flags A bitmask of the LIBXML_* constants.
         */
        public static function open(string $uri, ?string $encoding = null, int $flags = 0) {}
        /**
         * Creates an XMLReader from a URI to read from
         *
         * @return static Returns an XMLReader.
         */
        public static function fromUri(string $uri, ?string $encoding = null, int $flags = 0): static {}
        /**
         * Creates an XMLReader from a stream to read from
         *
         * @param mixed $stream The stream to read the XML from.
         * @param ?string $encoding The document encoding or null.
         * @param int $flags A bitmask of the LIBXML_* constants.
         * @param ?string $documentUri Optional document base URI.
         * @return static Returns an XMLReader.
         */
        public static function fromStream($stream, ?string $encoding = null, int $flags = 0, ?string $documentUri = null): static {}
        /**
         * Retrieve XML from current node
         *
         * @return string Returns the contents of the current node as a string. Empty string on failure.
         */
        public function readInnerXml(): string {}
        /**
         * Retrieve XML from current node, including itself
         *
         * @return string Returns the contents of current node, including itself, as a string. Empty string on failure.
         */
        public function readOuterXml(): string {}
        /**
         * Reads the contents of the current node as a string
         *
         * @return string Returns the content of the current node as a string. Empty string on failure.
         */
        public function readString(): string {}
        /**
         * Validate document against XSD
         *
         * @param ?string $filename The filename of the XSD schema.
         * @return bool Returns true on success or false on failure.
         */
        public function setSchema(?string $filename): bool {}
        /**
         * Set parser options
         *
         * @param int $property One of the parser option constants.
         * @param bool $value If set to true the option will be enabled otherwise will be disabled.
         * @return bool Returns true on success or false on failure.
         */
        public function setParserProperty(int $property, bool $value): bool {}
        /**
         * Set the filename or URI for a RelaxNG Schema
         *
         * @param ?string $filename filename or URI pointing to a RelaxNG Schema.
         * @return bool Returns true on success or false on failure.
         */
        public function setRelaxNGSchema(?string $filename): bool {}
        /**
         * Set the data containing a RelaxNG Schema
         *
         * @param ?string $source String containing the RelaxNG Schema.
         * @return bool Returns true on success or false on failure.
         */
        public function setRelaxNGSchemaSource(?string $source): bool {}
        /**
         * Set the data containing the XML to parse
         *
         * @param string $source String containing the XML to be parsed.
         * @param ?string $encoding The document encoding or null.
         * @param int $flags A bitmask of the LIBXML_* constants.
         */
        public static function XML(string $source, ?string $encoding = null, int $flags = 0) {}
        /**
         * Creates an XMLReader from an XML string
         *
         * @return static Returns an XMLReader.
         */
        public static function fromString(string $source, ?string $encoding = null, int $flags = 0): static {}
        /**
         * Returns a copy of the current node as a DOM object
         *
         * @param ?\DOMNode $baseNode A DOMNode defining the target DOMDocument for the created DOM object.
         * @return \DOMNode|false The resulting DOMNode or false on error.
         */
        public function expand(?\DOMNode $baseNode = null): \DOMNode|false {}
    }
}
