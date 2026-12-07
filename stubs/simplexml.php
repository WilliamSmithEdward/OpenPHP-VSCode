<?php

// Declarations of PHP's `simplexml` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Interprets an XML file into an object
     *
     * @param string $filename Path to the XML file
     * @param ?string $class_name You may use this optional parameter so that simplexml_load_file() will return an object of the specified class. That class should extend the SimpleXMLElement class.
     * @param int $options Bitwise OR of the libxml option constants.
     * @param string $namespace_or_prefix Namespace prefix or URI.
     * @param bool $is_prefix true if $namespace_or_prefix is a prefix, false if it's a URI; defaults to false.
     * @return \SimpleXMLElement|false Returns an object of class SimpleXMLElement with properties containing the data held within the XML document, or false on failure.
     */
    function simplexml_load_file(string $filename, ?string $class_name = 'SimpleXMLElement', int $options = 0, string $namespace_or_prefix = '', bool $is_prefix = false): \SimpleXMLElement|false {}
    /**
     * Interprets a string of XML into an object
     *
     * @param string $data A well-formed XML string
     * @param ?string $class_name You may use this optional parameter so that simplexml_load_string() will return an object of the specified class. That class should extend the SimpleXMLElement class.
     * @param int $options Bitwise OR of the libxml option constants.
     * @param string $namespace_or_prefix Namespace prefix or URI.
     * @param bool $is_prefix true if $namespace_or_prefix is a prefix, false if it's a URI; defaults to false.
     * @return \SimpleXMLElement|false Returns an object of class SimpleXMLElement with properties containing the data held within the xml document, or false on failure.
     */
    function simplexml_load_string(string $data, ?string $class_name = 'SimpleXMLElement', int $options = 0, string $namespace_or_prefix = '', bool $is_prefix = false): \SimpleXMLElement|false {}
    /**
     * Get a SimpleXMLElement object from an XML or HTML node
     *
     * @param object $node A DOM Element node
     * @param ?string $class_name You may use this optional parameter so that simplexml_import_dom() will return an object of the specified class. That class must extend the SimpleXMLElement class.
     * @return ?\SimpleXMLElement Returns a SimpleXMLElement or null on failure.
     */
    function simplexml_import_dom(object $node, ?string $class_name = 'SimpleXMLElement'): ?\SimpleXMLElement {}
    /**
     * Represents an element in an XML document.
     */
    class SimpleXMLElement implements \Stringable, \Countable, \RecursiveIterator
    {
        /**
         * Runs XPath query on XML data
         *
         * @param string $expression An XPath path
         * @return array|false|null Returns an array of SimpleXMLElement objects on success; or null or false in case of an error.
         */
        public function xpath(string $expression): array|false|null {}
        /**
         * Creates a prefix/ns context for the next XPath query
         *
         * @param string $prefix The namespace prefix to use in the XPath query for the namespace given in $namespace.
         * @param string $namespace The namespace to use for the XPath query. This must match a namespace in use by the XML document or the XPath query using $prefix will not return any results.
         * @return bool Returns true on success or false on failure.
         */
        public function registerXPathNamespace(string $prefix, string $namespace): bool {}
        /**
         * Return a well-formed XML string based on SimpleXML element
         *
         * @param ?string $filename If a string value is provided, the function writes the data to the file rather than returning it.
         * @return string|bool If the $filename isn't specified, this function returns a string on success and false on error. If the parameter is specified, it returns true if the file was written successfully and false otherwise.
         */
        public function asXML(?string $filename = null): string|bool {}
        /**
         * SimpleXMLElement::asXML()
         */
        public function saveXML(?string $filename = null): string|bool {}
        /**
         * Returns namespaces used in document
         *
         * @param bool $recursive If specified, returns all namespaces used in parent and child nodes. Otherwise, returns only namespaces used in root node.
         * @return array The getNamespaces method returns an array of namespace names with their associated URIs.
         */
        public function getNamespaces(bool $recursive = false): array {}
        /**
         * Returns namespaces declared in document
         *
         * @param bool $recursive If specified, returns all namespaces declared in parent and child nodes. Otherwise, returns only namespaces declared in root node.
         * @param bool $fromRoot Allows you to recursively check namespaces under a child node instead of from the root of the XML doc.
         * @return array|false The getDocNamespaces method returns an array of namespace names with their associated URIs.
         */
        public function getDocNamespaces(bool $recursive = false, bool $fromRoot = true): array|false {}
        /**
         * Finds children of given node
         *
         * @param ?string $namespaceOrPrefix An XML namespace.
         * @param bool $isPrefix If $isPrefix is true, $namespaceOrPrefix will be regarded as a prefix. If false, $namespaceOrPrefix will be regarded as a namespace URL.
         * @return ?\SimpleXMLElement Returns a SimpleXMLElement element, whether the node has children or not, unless the node represents an attribute, in which case null is returned.
         */
        public function children(?string $namespaceOrPrefix = null, bool $isPrefix = false): ?\SimpleXMLElement {}
        /**
         * Identifies an element's attributes
         *
         * @param ?string $namespaceOrPrefix An optional namespace for the retrieved attributes
         * @param bool $isPrefix Default to false
         * @return ?\SimpleXMLElement Returns a SimpleXMLElement object that can be iterated over to loop through the attributes on the tag.
         */
        public function attributes(?string $namespaceOrPrefix = null, bool $isPrefix = false): ?\SimpleXMLElement {}
        /**
         * Creates a new SimpleXMLElement object
         *
         * @param string $data A well-formed XML string or the path or URL to an XML document if $dataIsURL is true.
         * @param int $options Optionally used to specify additional Libxml parameters, which affect reading of XML documents. Options which affect the output of XML documents (e.g. LIBXML_NOEMPTYTAG) are silently ignored.
         * @param bool $dataIsURL By default, $dataIsURL is false. Use true to specify that $data is a path or URL to an XML document instead of string data.
         * @param string $namespaceOrPrefix Namespace prefix or URI.
         * @param bool $isPrefix true if $namespaceOrPrefix is a prefix, false if it's a URI; defaults to false.
         */
        public function __construct(string $data, int $options = 0, bool $dataIsURL = false, string $namespaceOrPrefix = '', bool $isPrefix = false) {}
        /**
         * Adds a child element to the XML node
         *
         * @param string $qualifiedName The name of the child element to add.
         * @param ?string $value If specified, the value of the child element.
         * @param ?string $namespace If specified, the namespace to which the child element belongs.
         * @return ?\SimpleXMLElement The addChild method returns a SimpleXMLElement object representing the child added to the XML node on success; null on failure.
         */
        public function addChild(string $qualifiedName, ?string $value = null, ?string $namespace = null): ?\SimpleXMLElement {}
        /**
         * Adds an attribute to the SimpleXML element
         *
         * @param string $qualifiedName The name of the attribute to add.
         * @param string $value The value of the attribute.
         * @param ?string $namespace If specified, the namespace to which the attribute belongs.
         */
        public function addAttribute(string $qualifiedName, string $value, ?string $namespace = null): void {}
        /**
         * Gets the name of the XML element
         *
         * @return string The getName method returns as a string the name of the XML tag referenced by the SimpleXMLElement object.
         */
        public function getName(): string {}
        /**
         * Returns the string content
         *
         * @return string Returns the string content on success or an empty string on failure.
         */
        public function __toString(): string {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): ?array {}
        /**
         * Counts the children of an element
         *
         * @return int Returns the number of elements of an element.
         */
        public function count(): int {}
        /**
         * Rewind to the first element
         */
        public function rewind(): void {}
        /**
         * Check whether the current element is valid
         *
         * @return bool Returns true if the current element is valid, otherwise false
         */
        public function valid(): bool {}
        /**
         * Returns the current element
         *
         * @return \SimpleXMLElement Returns the current element as a SimpleXMLElement object.
         */
        public function current(): \SimpleXMLElement {}
        /**
         * Return current key
         *
         * @return string Returns the XML tag name of the element referenced by the current SimpleXMLElement object.
         */
        public function key(): string {}
        /**
         * Move to next element
         */
        public function next(): void {}
        /**
         * Checks whether the current element has sub elements
         *
         * @return bool true if the current element has sub-elements, otherwise false
         */
        public function hasChildren(): bool {}
        /**
         * Returns the sub-elements of the current element
         *
         * @return ?\SimpleXMLElement Returns a SimpleXMLElement object containing the sub-elements of the current element.
         */
        public function getChildren(): ?\SimpleXMLElement {}
    }
    /**
     * The SimpleXMLIterator provides recursive iteration over all nodes of a SimpleXMLElement object.
     */
    class SimpleXMLIterator extends \SimpleXMLElement {}
}
