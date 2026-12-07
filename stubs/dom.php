<?php

// Declarations of PHP's `dom` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Node is a DOMElement / Dom\Element
     */
    const XML_ELEMENT_NODE = 1;
    /**
     * Node is a DOMAttr / Dom\Attr
     */
    const XML_ATTRIBUTE_NODE = 2;
    /**
     * Node is a DOMText / Dom\Text
     */
    const XML_TEXT_NODE = 3;
    /**
     * Node is a DOMCharacterData / Dom\CharacterData
     */
    const XML_CDATA_SECTION_NODE = 4;
    /**
     * Node is a DOMEntityReference / Dom\EntityReference
     */
    const XML_ENTITY_REF_NODE = 5;
    /**
     * Node is a DOMEntity / Dom\Entity
     */
    const XML_ENTITY_NODE = 6;
    /**
     * Node is a DOMProcessingInstruction / Dom\ProcessingInstruction
     */
    const XML_PI_NODE = 7;
    /**
     * Node is a DOMComment / Dom\Comment
     */
    const XML_COMMENT_NODE = 8;
    /**
     * Node is a DOMDocument / Dom\Document
     */
    const XML_DOCUMENT_NODE = 9;
    /**
     * Node is a DOMDocumentType / Dom\DocumentType
     */
    const XML_DOCUMENT_TYPE_NODE = 10;
    /**
     * Node is a DOMDocumentFragment / Dom\DocumentFragment
     */
    const XML_DOCUMENT_FRAG_NODE = 11;
    /**
     * Node is a DOMNotation / Dom\Notation
     */
    const XML_NOTATION_NODE = 12;
    /**
     * The node is an HTML document.
     */
    const XML_HTML_DOCUMENT_NODE = 13;
    /**
     * The node is a document type definition.
     */
    const XML_DTD_NODE = 14;
    /**
     * The node is the declaration of an element in a DTD.
     */
    const XML_ELEMENT_DECL_NODE = 15;
    /**
     * The node is the declaration of an attribute in a DTD.
     */
    const XML_ATTRIBUTE_DECL_NODE = 16;
    /**
     * The node is the declaration of an entity in a DTD.
     */
    const XML_ENTITY_DECL_NODE = 17;
    /**
     * The node is a namespace declaration.
     */
    const XML_NAMESPACE_DECL_NODE = 18;
    /**
     * A namespace declaration node.
     */
    const XML_LOCAL_NAMESPACE = 18;
    /**
     * The type of the attribute is CDATA: any character data.
     */
    const XML_ATTRIBUTE_CDATA = 1;
    /**
     * The type of the attribute is ID: a name that is unique in the document.
     */
    const XML_ATTRIBUTE_ID = 2;
    /**
     * The type of the attribute is IDREF: the ID of another element.
     */
    const XML_ATTRIBUTE_IDREF = 3;
    /**
     * The type of the attribute is IDREFS: a list of the IDs of other elements.
     */
    const XML_ATTRIBUTE_IDREFS = 4;
    /**
     * The type of the attribute is ENTITY: the name of an unparsed entity.
     */
    const XML_ATTRIBUTE_ENTITY = 6;
    /**
     * The type of the attribute is NMTOKEN: a name token.
     */
    const XML_ATTRIBUTE_NMTOKEN = 7;
    /**
     * The type of the attribute is NMTOKENS: a list of name tokens.
     */
    const XML_ATTRIBUTE_NMTOKENS = 8;
    /**
     * The type of the attribute is an enumeration: one of the values its declaration lists.
     */
    const XML_ATTRIBUTE_ENUMERATION = 9;
    /**
     * The type of the attribute is NOTATION: the name of a notation.
     */
    const XML_ATTRIBUTE_NOTATION = 10;
    /**
     * Error code not part of the DOM specification. Meant for PHP errors. Deprecated as of PHP 8.4.0 because this is no longer used. Prior to PHP 8.4.0, this was inconsistently used to indicate out-of-memory situations.
     *
     * @deprecated
     */
    const DOM_PHP_ERR = 0;
    /**
     * If index or size is negative, or greater than the allowed value.
     */
    const DOM_INDEX_SIZE_ERR = 1;
    /**
     * If the specified range of text does not fit into a string.
     */
    const DOMSTRING_SIZE_ERR = 2;
    /**
     * If any node is inserted somewhere it doesn't belong
     */
    const DOM_HIERARCHY_REQUEST_ERR = 3;
    /**
     * If a node is used in a different document than the one that created it.
     */
    const DOM_WRONG_DOCUMENT_ERR = 4;
    /**
     * If an invalid or illegal character is specified, such as in a name.
     */
    const DOM_INVALID_CHARACTER_ERR = 5;
    /**
     * If data is specified for a node which does not support data.
     */
    const DOM_NO_DATA_ALLOWED_ERR = 6;
    /**
     * If an attempt is made to modify an object where modifications are not allowed.
     */
    const DOM_NO_MODIFICATION_ALLOWED_ERR = 7;
    /**
     * If an attempt is made to reference a node in a context where it does not exist.
     */
    const DOM_NOT_FOUND_ERR = 8;
    /**
     * If the implementation does not support the requested type of object or operation.
     */
    const DOM_NOT_SUPPORTED_ERR = 9;
    /**
     * If an attempt is made to add an attribute that is already in use elsewhere.
     */
    const DOM_INUSE_ATTRIBUTE_ERR = 10;
    /**
     * If an attempt is made to use an object that is not, or is no longer, usable.
     */
    const DOM_INVALID_STATE_ERR = 11;
    /**
     * If an invalid or illegal string is specified.
     */
    const DOM_SYNTAX_ERR = 12;
    /**
     * If an attempt is made to modify the type of the underlying object.
     */
    const DOM_INVALID_MODIFICATION_ERR = 13;
    /**
     * If an attempt is made to create or change an object in a way which is incorrect with regard to namespaces.
     */
    const DOM_NAMESPACE_ERR = 14;
    /**
     * If a parameter or an operation is not supported by the underlying object.
     */
    const DOM_INVALID_ACCESS_ERR = 15;
    /**
     * If a call to a method such as insertBefore or removeChild would make the Node invalid with respect to "partial validity", this exception would be raised and the operation would not be done.
     */
    const DOM_VALIDATION_ERR = 16;
    /**
     * Gets a DOMAttr or DOMElement object from a SimpleXMLElement object
     *
     * @param object $node The attribute or element node to import (a SimpleXMLElement instance).
     * @return \DOMAttr|\DOMElement The DOMAttr or DOMElement.
     */
    function dom_import_simplexml(object $node): \DOMAttr|\DOMElement {}
    /**
     * Implemented by the nodes that can have children: the methods that add children and replace them.
     */
    interface DOMParentNode
    {
        /**
         * Appends nodes after the last child node
         *
         * @param mixed ...$nodes The nodes to append. Strings are automatically converted to text nodes.
         */
        public function append(...$nodes): void;
        /**
         * Prepends nodes before the first child node
         *
         * @param mixed ...$nodes The nodes to prepend. Strings are automatically converted to text nodes.
         */
        public function prepend(...$nodes): void;
        /**
         * Replace children in node
         *
         * @param mixed ...$nodes The nodes replacing the children. Strings are automatically converted to text nodes.
         */
        public function replaceChildren(...$nodes): void;
    }
    /**
     * Implemented by the nodes that can have a parent: the methods that remove the node, replace it and add siblings beside it.
     */
    interface DOMChildNode
    {
        /**
         * Removes the node
         */
        public function remove(): void;
        /**
         * Adds nodes before the node
         *
         * @param mixed ...$nodes Nodes to be added before the node. Strings are automatically converted to text nodes.
         */
        public function before(...$nodes): void;
        /**
         * Adds nodes after the node
         *
         * @param mixed ...$nodes Nodes to be added after the node. Strings are automatically converted to text nodes.
         */
        public function after(...$nodes): void;
        /**
         * Replaces the node with new nodes
         *
         * @param mixed ...$nodes The replacement nodes. Strings are automatically converted to text nodes.
         */
        public function replaceWith(...$nodes): void;
    }
    /**
     * DOM operations raise exceptions under particular circumstances, i.e., when an operation is impossible to perform for logical reasons.
     */
    final class DOMException extends \Exception
    {
        /**
         * An integer indicating the type of error generated
         */
        public $code;
    }
    /**
     * DOM operations raise exceptions under particular circumstances, i.e., when an operation is impossible to perform for logical reasons.
     */
    final class DOMException extends \Exception
    {
        /**
         * An integer indicating the type of error generated
         */
        public $code;
    }
    /**
     * This class provides a number of methods for performing operations that are independent of any particular instance of the document object model.
     */
    class DOMImplementation
    {
        /**
         * Test if the DOM implementation implements a specific feature
         *
         * @param string $feature The feature to test.
         * @param string $version The version number of the $feature to test. In level 2, this can be either 2.0 or 1.0.
         * @return bool Returns true on success or false on failure.
         */
        public function hasFeature(string $feature, string $version): bool {}
        /**
         * Creates an empty DOMDocumentType object
         *
         * @param string $qualifiedName The qualified name of the document type to create.
         * @param string $publicId The external subset public identifier.
         * @param string $systemId The external subset system identifier.
         */
        public function createDocumentType(string $qualifiedName, string $publicId = '', string $systemId = '') {}
        /**
         * Creates a DOMDocument object of the specified type with its document element
         *
         * @param ?string $namespace The namespace URI of the document element to create.
         * @param string $qualifiedName The qualified name of the document element to create.
         * @param ?\DOMDocumentType $doctype The type of document to create or null.
         * @return \DOMDocument A new DOMDocument object. If $namespace, $qualifiedName, and $doctype are null, the returned DOMDocument is empty with no document element.
         */
        public function createDocument(?string $namespace = null, string $qualifiedName = '', ?\DOMDocumentType $doctype = null): \DOMDocument {}
    }
    /**
     * The base class of every node in a DOM tree.
     */
    class DOMNode
    {
        /**
         * Set when the other node and reference node are not in the same tree.
         */
        public const int DOCUMENT_POSITION_DISCONNECTED = 1;
        /**
         * Set when the other node precedes the reference node.
         */
        public const int DOCUMENT_POSITION_PRECEDING = 2;
        /**
         * Set when the other node follows the reference node.
         */
        public const int DOCUMENT_POSITION_FOLLOWING = 4;
        /**
         * Set when the other node is an ancestor of the reference node.
         */
        public const int DOCUMENT_POSITION_CONTAINS = 8;
        /**
         * Set when the other node is a descendant of the reference node.
         */
        public const int DOCUMENT_POSITION_CONTAINED_BY = 16;
        /**
         * Set when the result depends on implementation-specific behaviour and may not be portable. This may happen with disconnected nodes or with attribute nodes.
         */
        public const int DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC = 32;
        /**
         * Returns the most accurate name for the current node type
         */
        public string $nodeName;
        /**
         * The value of this node, depending on its type. Contrary to the W3C specification, the node value of DOMElement nodes is equal to DOMNode::textContent instead of null.
         */
        public ?string $nodeValue;
        /**
         * Gets the type of the node. One of the predefined XML_*_NODE constants
         */
        public int $nodeType;
        /**
         * The parent of this node. If there is no such node, this returns null.
         */
        public ?\DOMNode $parentNode;
        /**
         * The parent element of this element. If there is no such element, this returns null.
         */
        public ?\DOMElement $parentElement;
        /**
         * A DOMNodeList that contains all children of this node. If there are no children, this is an empty DOMNodeList.
         */
        public \DOMNodeList $childNodes;
        /**
         * The first child of this node. If there is no such node, this returns null.
         */
        public ?\DOMNode $firstChild;
        /**
         * The last child of this node. If there is no such node, this returns null.
         */
        public ?\DOMNode $lastChild;
        /**
         * The node immediately preceding this node. If there is no such node, this returns null.
         */
        public ?\DOMNode $previousSibling;
        /**
         * The node immediately following this node. If there is no such node, this returns null.
         */
        public ?\DOMNode $nextSibling;
        /**
         * A DOMNamedNodeMap containing the attributes of this node (if it is a DOMElement) or null otherwise.
         */
        public ?\DOMNamedNodeMap $attributes;
        /**
         * Whether the node is connected to a document
         */
        public bool $isConnected;
        /**
         * The DOMDocument object associated with this node, or null if this node does not have an associated document (e.g. if it is detached, or if it is a DOMDocument).
         */
        public ?\DOMDocument $ownerDocument;
        /**
         * The namespace URI of this node, or null if it is unspecified.
         */
        public ?string $namespaceURI;
        /**
         * The namespace prefix of this node.
         */
        public string $prefix;
        /**
         * Returns the local part of the qualified name of this node.
         */
        public ?string $localName;
        /**
         * The absolute base URI of this node or null if the implementation wasn't able to obtain an absolute URI.
         */
        public ?string $baseURI;
        /**
         * The text content of this node and its descendants.
         */
        public string $textContent;
        /**
         * Adds new child at the end of the children
         *
         * @param \DOMNode $node The appended child.
         */
        public function appendChild(\DOMNode $node) {}
        /**
         * Canonicalize nodes to a string
         *
         * @param bool $exclusive Enable exclusive parsing of only the nodes matched by the provided xpath or namespace prefixes.
         * @param bool $withComments Retain comments in output.
         * @param ?array $xpath An array of namespace prefixes to filter the nodes by.
         * @return string|false Returns canonicalized nodes as a string or false on failure
         */
        public function C14N(bool $exclusive = false, bool $withComments = false, ?array $xpath = null, ?array $nsPrefixes = null): string|false {}
        /**
         * Canonicalize nodes to a file
         *
         * @param string $uri Path to write the output to.
         * @param bool $exclusive Enable exclusive parsing of only the nodes matched by the provided xpath or namespace prefixes.
         * @param bool $withComments Retain comments in output.
         * @param ?array $xpath An array of namespace prefixes to filter the nodes by.
         * @return int|false Number of bytes written or false on failure
         */
        public function C14NFile(string $uri, bool $exclusive = false, bool $withComments = false, ?array $xpath = null, ?array $nsPrefixes = null): int|false {}
        /**
         * Clones a node
         *
         * @param bool $deep Indicates whether to copy all descendant nodes. This parameter is defaulted to false.
         */
        public function cloneNode(bool $deep = false) {}
        /**
         * Get line number for a node
         *
         * @return int Returns the line number where the node was defined at parse time. If the node was created manually, the return value will be 0.
         */
        public function getLineNo(): int {}
        /**
         * Get an XPath for a node
         *
         * @return ?string Returns a string containing the XPath, or null in case of an error.
         */
        public function getNodePath(): ?string {}
        /**
         * Checks if node has attributes
         *
         * @return bool Returns true on success or false on failure.
         */
        public function hasAttributes(): bool {}
        /**
         * Checks if node has children
         *
         * @return bool Returns true on success or false on failure.
         */
        public function hasChildNodes(): bool {}
        /**
         * Adds a new child before a reference node
         *
         * @param \DOMNode $node The new node.
         * @param ?\DOMNode $child The reference node. If not supplied, $node is appended to the children.
         */
        public function insertBefore(\DOMNode $node, ?\DOMNode $child = null) {}
        /**
         * Checks if the specified namespaceURI is the default namespace or not
         *
         * @param string $namespace The namespace URI to look for.
         * @return bool Return true if $namespace is the default namespace, false otherwise.
         */
        public function isDefaultNamespace(string $namespace): bool {}
        /**
         * Indicates if two nodes are the same node
         *
         * @param \DOMNode $otherNode The compared node.
         * @return bool Returns true on success or false on failure.
         */
        public function isSameNode(\DOMNode $otherNode): bool {}
        /**
         * Checks that both nodes are equal
         *
         * @param ?\DOMNode $otherNode The node.
         * @return bool Returns true if both nodes are equal, false otherwise.
         */
        public function isEqualNode(?\DOMNode $otherNode): bool {}
        /**
         * Checks if feature is supported for specified version
         *
         * @param string $feature The feature to test. See the example of DOMImplementation::hasFeature() for a list of features.
         * @param string $version The version number of the $feature to test.
         * @return bool Returns true on success or false on failure.
         */
        public function isSupported(string $feature, string $version): bool {}
        /**
         * Gets the namespace URI of the node based on the prefix
         *
         * @param ?string $prefix The prefix to look for. If this parameter is null, the method will return the default namespace URI, if any.
         * @return ?string Returns the associated namespace URI or null if none is found.
         */
        public function lookupNamespaceURI(?string $prefix): ?string {}
        /**
         * Gets the namespace prefix of the node based on the namespace URI
         *
         * @param string $namespace The namespace URI.
         * @return ?string The prefix of the namespace or null on error.
         */
        public function lookupPrefix(string $namespace): ?string {}
        /**
         * Normalizes the node
         */
        public function normalize(): void {}
        /**
         * Removes child from list of children
         *
         * @param \DOMNode $child The removed child.
         */
        public function removeChild(\DOMNode $child) {}
        /**
         * Replaces a child
         *
         * @param \DOMNode $node The new node. It must be a member of the target document, i.e. created by one of the DOMDocument->createXXX() methods or imported in the document by .
         * @param \DOMNode $child The old node.
         */
        public function replaceChild(\DOMNode $node, \DOMNode $child) {}
        /**
         * Checks if node contains other node
         *
         * @param \DOMNode|\DOMNameSpaceNode|null $other Node to be checked.
         * @return bool Returns true if node contains $other node, false otherwise.
         */
        public function contains(\DOMNode|\DOMNameSpaceNode|null $other): bool {}
        /**
         * Get root node
         *
         * @param ?array $options This parameter has no effect yet.
         * @return \DOMNode Returns the root node.
         */
        public function getRootNode(?array $options = null): \DOMNode {}
        /**
         * Compares the position of two nodes
         *
         * @param \DOMNode $other The node for which the position should be compared for, relative to this node.
         * @return int A bitmask of the DOMNode::DOCUMENT_POSITION_* constants.
         */
        public function compareDocumentPosition(\DOMNode $other): int {}
        /**
         * Forbids serialization unless serialization methods are implemented in a subclass
         *
         * @return array The method always throws an exception.
         */
        public function __sleep(): array {}
        /**
         * Forbids unserialization unless unserialization methods are implemented in a subclass
         */
        public function __wakeup(): void {}
    }
    /**
     * A namespace declaration of an element, as the namespace axis of XPath returns it.
     */
    class DOMNameSpaceNode
    {
        /**
         * The qualified name of this node.
         */
        public string $nodeName;
        /**
         * The namespace URI declared by this node, or null if the empty namespace.
         */
        public ?string $nodeValue;
        /**
         * The type of the node. In this case it returns XML_NAMESPACE_DECL_NODE .
         */
        public int $nodeType;
        /**
         * The namespace prefix declared by this node.
         */
        public string $prefix;
        /**
         * The local part of the qualified name of this node.
         */
        public ?string $localName;
        /**
         * The namespace URI declared by this node, or null if it is unspecified.
         */
        public ?string $namespaceURI;
        /**
         * Whether the node is connected to a document.
         */
        public bool $isConnected;
        /**
         * The DOMDocument object associated with this node, or null if this node is a DOMDocument
         */
        public ?\DOMDocument $ownerDocument;
        /**
         * The parent of this node. If there is no such node, this returns null.
         */
        public ?\DOMNode $parentNode;
        /**
         * The parent element of this node. If there is no such element, this returns null.
         */
        public ?\DOMElement $parentElement;
        /**
         * Forbids serialization unless serialization methods are implemented in a subclass
         *
         * @return array The method always throws an exception.
         */
        public function __sleep(): array {}
        /**
         * Forbids unserialization unless unserialization methods are implemented in a subclass
         */
        public function __wakeup(): void {}
    }
    /**
     * A piece of a document that has no parent. Added to a document, its children are inserted in its place.
     */
    class DOMDocumentFragment extends \DOMNode implements \DOMParentNode
    {
        /**
         * First child element or null.
         */
        public ?\DOMElement $firstElementChild;
        /**
         * Last child element or null.
         */
        public ?\DOMElement $lastElementChild;
        /**
         * The number of child elements.
         */
        public int $childElementCount;
        /**
         * Constructs a DOMDocumentFragment object
         */
        public function __construct() {}
        /**
         * Append raw XML data
         *
         * @param string $data XML to append.
         * @return bool Returns true on success or false on failure.
         */
        public function appendXML(string $data): bool {}
        /**
         * Appends nodes after the last child node
         */
        public function append(...$nodes): void {}
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(...$nodes): void {}
        /**
         * Replace children in fragment
         */
        public function replaceChildren(...$nodes): void {}
    }
    /**
     * Represents an entire HTML or XML document; serves as the root of the document tree.
     */
    class DOMDocument extends \DOMNode implements \DOMParentNode
    {
        /**
         * The Document Type Declaration associated with this document.
         */
        public ?\DOMDocumentType $doctype;
        /**
         * The DOMImplementation object that handles this document.
         */
        public \DOMImplementation $implementation;
        /**
         * The DOMElement object that is the first document element. If not found, this evaluates to null.
         */
        public ?\DOMElement $documentElement;
        /**
         * Deprecated as of PHP 8.4.0. Actual encoding of the document, is a readonly equivalent to encoding.
         */
        public ?string $actualEncoding;
        /**
         * Encoding of the document, as specified by the XML declaration. This attribute is not present in the final DOM Level 3 specification, but is the only way of manipulating XML document encoding in this implementation.
         */
        public ?string $encoding;
        /**
         * An attribute specifying, as part of the XML declaration, the encoding of this document. This is null when unspecified or when it is not known, such as when the Document was created in memory.
         */
        public ?string $xmlEncoding;
        /**
         * Deprecated. Whether or not the document is standalone, as specified by the XML declaration, corresponds to xmlStandalone.
         */
        public bool $standalone;
        /**
         * An attribute specifying, as part of the XML declaration, whether this document is standalone. This is false when unspecified. A standalone document is one where there are no external markup declarations. An example of such a markup declaration is when the DTD declares an attribute with a default value.
         */
        public bool $xmlStandalone;
        /**
         * Deprecated. Version of XML, corresponds to xmlVersion.
         */
        public ?string $version;
        /**
         * An attribute specifying, as part of the XML declaration, the version number of this document. If there is no declaration and if this document supports the "XML" feature, the value is "1.0".
         */
        public ?string $xmlVersion;
        /**
         * Throws DOMException on errors. Default to true.
         */
        public bool $strictErrorChecking;
        /**
         * The location of the document or null if undefined.
         */
        public ?string $documentURI;
        /**
         * Deprecated as of PHP 8.4.0. Configuration used when DOMDocument::normalizeDocument() is invoked.
         */
        public mixed $config;
        /**
         * Nicely formats output with indentation and extra space. This has no effect if the document was loaded with preserveWhitespace enabled.
         */
        public bool $formatOutput;
        /**
         * Loads and validates against the DTD. Default to false.
         */
        public bool $validateOnParse;
        /**
         * Set it to true to load external entities from a doctype declaration. This is useful for including character entities in your XML document.
         */
        public bool $resolveExternals;
        /**
         * Do not remove redundant white space. Default to true. Setting this to false has the same effect as passing LIBXML_NOBLANKS as $option to DOMDocument::load() etc.
         */
        public bool $preserveWhiteSpace;
        /**
         * Proprietary. Enables recovery mode, i.e. trying to parse non-well formed documents. This attribute is not part of the DOM specification and is specific to libxml.
         */
        public bool $recover;
        /**
         * Proprietary. Whether or not to substitute entities. This attribute is not part of the DOM specification and is specific to libxml. Default to false.
         */
        public bool $substituteEntities;
        /**
         * First child element or null.
         */
        public ?\DOMElement $firstElementChild;
        /**
         * Last child element or null.
         */
        public ?\DOMElement $lastElementChild;
        /**
         * The number of child elements.
         */
        public int $childElementCount;
        /**
         * Creates a new DOMDocument object
         *
         * @param string $version The version number of the document as part of the XML declaration.
         * @param string $encoding The encoding of the document as part of the XML declaration.
         */
        public function __construct(string $version = '1.0', string $encoding = '') {}
        /**
         * Create new attribute
         *
         * @param string $localName The name of the attribute.
         */
        public function createAttribute(string $localName) {}
        /**
         * Create new attribute node with an associated namespace
         *
         * @param ?string $namespace The URI of the namespace.
         * @param string $qualifiedName The tag name and prefix of the attribute, as prefix:tagname.
         */
        public function createAttributeNS(?string $namespace, string $qualifiedName) {}
        /**
         * Create new cdata node
         *
         * @param string $data The content of the cdata.
         */
        public function createCDATASection(string $data) {}
        /**
         * Create new comment node
         *
         * @param string $data The content of the comment.
         * @return \DOMComment The new DOMComment.
         */
        public function createComment(string $data): \DOMComment {}
        /**
         * Create new document fragment
         *
         * @return \DOMDocumentFragment The new DOMDocumentFragment.
         */
        public function createDocumentFragment(): \DOMDocumentFragment {}
        /**
         * Create new element node
         *
         * @param string $localName The tag name of the element.
         * @param string $value The value of the element. By default, an empty element will be created. The value can also be set later with DOMElement::$nodeValue.
         */
        public function createElement(string $localName, string $value = '') {}
        /**
         * Create new element node with an associated namespace
         *
         * @param ?string $namespace The URI of the namespace.
         * @param string $qualifiedName The qualified name of the element, as prefix:tagname.
         * @param string $value The value of the element. By default, an empty element will be created. You can also set the value later with DOMElement::$nodeValue.
         */
        public function createElementNS(?string $namespace, string $qualifiedName, string $value = '') {}
        /**
         * Create new entity reference node
         *
         * @param string $name The content of the entity reference, e.g. the entity reference minus the leading & and the trailing ; characters.
         */
        public function createEntityReference(string $name) {}
        /**
         * Creates new PI node
         *
         * @param string $target The target of the processing instruction.
         * @param string $data The content of the processing instruction.
         */
        public function createProcessingInstruction(string $target, string $data = '') {}
        /**
         * Create new text node
         *
         * @param string $data The content of the text.
         * @return \DOMText The new DOMText.
         */
        public function createTextNode(string $data): \DOMText {}
        /**
         * Searches for an element with a certain id
         *
         * @param string $elementId The unique id value for an element.
         * @return ?\DOMElement Returns the DOMElement or null if the element is not found.
         */
        public function getElementById(string $elementId): ?\DOMElement {}
        /**
         * Searches for all elements with given local tag name
         *
         * @param string $qualifiedName The local name (without namespace) of the tag to match on. The special value * matches all tags.
         * @return \DOMNodeList A new DOMNodeList object containing all the matched elements.
         */
        public function getElementsByTagName(string $qualifiedName): \DOMNodeList {}
        /**
         * Searches for all elements with given tag name in specified namespace
         *
         * @param ?string $namespace The namespace URI of the elements to match on. The special value "*" matches all namespaces. Passing null matches the empty namespace.
         * @param string $localName The local name of the elements to match on. The special value "*" matches all local names.
         * @return \DOMNodeList A new DOMNodeList object containing all the matched elements.
         */
        public function getElementsByTagNameNS(?string $namespace, string $localName): \DOMNodeList {}
        /**
         * Import node into current document
         *
         * @param \DOMNode $node The node to import.
         * @param bool $deep If set to true, this method will recursively import the subtree under the $node.
         */
        public function importNode(\DOMNode $node, bool $deep = false) {}
        /**
         * Load XML from a file
         *
         * @param string $filename The path to the XML document.
         * @param int $options Bitwise OR of the libxml option constants.
         * @return bool Returns true on success or false on failure.
         */
        public function load(string $filename, int $options = 0): bool {}
        /**
         * Load XML from a string
         *
         * @param string $source The string containing the XML.
         * @param int $options Bitwise OR of the libxml option constants.
         * @return bool Returns true on success or false on failure.
         */
        public function loadXML(string $source, int $options = 0): bool {}
        /**
         * Normalizes the document
         */
        public function normalizeDocument(): void {}
        /**
         * Register extended class used to create base node type
         *
         * @param string $baseClass The DOM class that you want to extend. You can find a list of these classes in the chapter introduction.
         * @param ?string $extendedClass Your extended class name. If null is provided, any previously registered class extending $baseClass will be removed.
         * @return true Always returns true.
         */
        public function registerNodeClass(string $baseClass, ?string $extendedClass): true {}
        /**
         * Dumps the internal XML tree back into a file
         *
         * @param string $filename The path to the saved XML document.
         * @param int $options Additional Options. Currently only LIBXML_NOEMPTYTAG is supported.
         * @return int|false Returns the number of bytes written or false if an error occurred.
         */
        public function save(string $filename, int $options = 0): int|false {}
        /**
         * Load HTML from a string
         *
         * @param string $source The HTML string.
         * @param int $options Bitwise OR of the libxml option constants.
         * @return bool Returns true on success or false on failure.
         */
        public function loadHTML(string $source, int $options = 0): bool {}
        /**
         * Load HTML from a file
         *
         * @param string $filename The path to the HTML file.
         * @param int $options Bitwise OR of the libxml option constants.
         * @return bool Returns true on success or false on failure.
         */
        public function loadHTMLFile(string $filename, int $options = 0): bool {}
        /**
         * Dumps the internal document into a string using HTML formatting
         *
         * @param ?\DOMNode $node Optional parameter to output a subset of the document.
         * @return string|false Returns the HTML, or false if an error occurred.
         */
        public function saveHTML(?\DOMNode $node = null): string|false {}
        /**
         * Dumps the internal document into a file using HTML formatting
         *
         * @param string $filename The path to the saved HTML document.
         * @return int|false Returns the number of bytes written or false if an error occurred.
         */
        public function saveHTMLFile(string $filename): int|false {}
        /**
         * Dumps the internal XML tree back into a string
         *
         * @param ?\DOMNode $node Use this parameter to output only a specific node without XML declaration rather than the entire document.
         * @param int $options Additional Options. The LIBXML_NOEMPTYTAG and LIBXML_NOXMLDECL options are supported. Prior to PHP 8.3.0, only the LIBXML_NOEMPTYTAG option is supported.
         * @return string|false Returns the XML, or false if an error occurred.
         */
        public function saveXML(?\DOMNode $node = null, int $options = 0): string|false {}
        /**
         * Validates a document based on a schema. Only XML Schema 1.0 is supported.
         *
         * @param string $filename The path to the schema.
         * @param int $flags A bitmask of Libxml schema validation flags. Currently the only supported value is LIBXML_SCHEMA_CREATE. Available since Libxml 2.6.14.
         * @return bool Returns true on success or false on failure.
         */
        public function schemaValidate(string $filename, int $flags = 0): bool {}
        /**
         * Validates a document based on a schema
         *
         * @param string $source A string containing the schema.
         * @param int $flags A bitmask of Libxml schema validation flags. Currently the only supported value is LIBXML_SCHEMA_CREATE. Available since Libxml 2.6.14.
         * @return bool Returns true on success or false on failure.
         */
        public function schemaValidateSource(string $source, int $flags = 0): bool {}
        /**
         * Performs relaxNG validation on the document
         *
         * @param string $filename The RNG file.
         * @return bool Returns true on success or false on failure.
         */
        public function relaxNGValidate(string $filename): bool {}
        /**
         * Performs relaxNG validation on the document
         *
         * @param string $source A string containing the RNG schema.
         * @return bool Returns true on success or false on failure.
         */
        public function relaxNGValidateSource(string $source): bool {}
        /**
         * Validates the document based on its DTD
         *
         * @return bool Returns true on success or false on failure. If the document has no DTD attached, this method will return false.
         */
        public function validate(): bool {}
        /**
         * Substitutes XIncludes in a DOMDocument Object
         *
         * @param int $options Bitwise OR of the libxml option constants.
         * @return int|false Returns the number of XIncludes in the document, -1 if some processing failed, or false if there were no substitutions.
         */
        public function xinclude(int $options = 0): int|false {}
        /**
         * Transfer a node from another document
         *
         * @param \DOMNode $node The node to transfer.
         * @return \DOMNode|false The node that was transferred, or false on error.
         */
        public function adoptNode(\DOMNode $node): \DOMNode|false {}
        /**
         * Appends nodes after the last child node
         */
        public function append(...$nodes): void {}
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(...$nodes): void {}
        /**
         * Replace children in document
         */
        public function replaceChildren(...$nodes): void {}
    }
    /**
     * Represents a live list of nodes.
     */
    class DOMNodeList implements \IteratorAggregate, \Countable
    {
        /**
         * The number of nodes in the list. The range of valid child node indices is 0 to length - 1 inclusive.
         */
        public int $length;
        /**
         * Get number of nodes in the list
         *
         * @return int Returns the number of nodes in the list, which is identical to the length property.
         */
        public function count(): int {}
        /**
         * Retrieve an external iterator
         */
        public function getIterator(): \Iterator {}
        /**
         * Retrieves a node specified by index
         *
         * @param int $index Index of the node into the collection.
         */
        public function item(int $index) {}
    }
    /**
     * A collection of nodes reached by name, as the attributes of an element are.
     */
    class DOMNamedNodeMap implements \IteratorAggregate, \Countable
    {
        /**
         * The number of nodes in the map. The range of valid child node indices is 0 to length - 1 inclusive.
         */
        public int $length;
        /**
         * Retrieves a node specified by name
         *
         * @param string $qualifiedName The nodeName of the node to retrieve.
         * @return ?\DOMNode A node (of any type) with the specified nodeName, or null if no node is found.
         */
        public function getNamedItem(string $qualifiedName): ?\DOMNode {}
        /**
         * Retrieves a node specified by local name and namespace URI
         *
         * @param ?string $namespace The namespace URI of the node to retrieve.
         * @param string $localName The local name of the node to retrieve.
         * @return ?\DOMNode A node (of any type) with the specified local name and namespace URI, or null if no node is found.
         */
        public function getNamedItemNS(?string $namespace, string $localName): ?\DOMNode {}
        /**
         * Retrieves a node specified by index
         *
         * @param int $index Index into this map.
         * @return ?\DOMNode The node at the $indexth position in the map, or null if that is not a valid index (greater than or equal to the number of nodes in this map).
         */
        public function item(int $index): ?\DOMNode {}
        /**
         * Get number of nodes in the map
         *
         * @return int Returns the number of nodes in the map, which is identical to the length property.
         */
        public function count(): int {}
        /**
         * Retrieve an external iterator
         */
        public function getIterator(): \Iterator {}
    }
    /**
     * Represents nodes with character data. No nodes directly correspond to this class, but other nodes do inherit from it.
     */
    class DOMCharacterData extends \DOMNode implements \DOMChildNode
    {
        /**
         * The contents of the node.
         */
        public string $data;
        /**
         * The length of the contents.
         */
        public int $length;
        /**
         * The previous sibling element or null.
         */
        public ?\DOMElement $previousElementSibling;
        /**
         * The next sibling element or null.
         */
        public ?\DOMElement $nextElementSibling;
        /**
         * Append the string to the end of the character data of the node
         *
         * @param string $data The string to append.
         * @return true Always returns true.
         */
        public function appendData(string $data): true {}
        /**
         * Extracts a range of data from the character data
         *
         * @param int $offset Start offset of substring to extract.
         * @param int $count The number of characters to extract.
         */
        public function substringData(int $offset, int $count) {}
        /**
         * Insert a string at the specified UTF-8 codepoint offset
         *
         * @param int $offset The character offset at which to insert.
         * @param string $data The string to insert.
         * @return bool Returns true on success or false on failure.
         */
        public function insertData(int $offset, string $data): bool {}
        /**
         * Remove a range of characters from the character data
         *
         * @param int $offset The offset from which to start removing.
         * @param int $count The number of characters to delete. If the sum of $offset and $count exceeds the length, then all characters to the end of the data are deleted.
         * @return bool Returns true on success or false on failure.
         */
        public function deleteData(int $offset, int $count): bool {}
        /**
         * Replace a substring within the character data
         *
         * @param int $offset The offset from which to start replacing.
         * @param int $count The number of characters to replace. If the sum of $offset and $count exceeds the length, then all characters to the end of the data are replaced.
         * @param string $data The string with which the range must be replaced.
         * @return bool Returns true on success or false on failure.
         */
        public function replaceData(int $offset, int $count, string $data): bool {}
        /**
         * Replaces the character data with new nodes
         */
        public function replaceWith(...$nodes): void {}
        /**
         * Removes the character data node
         */
        public function remove(): void {}
        /**
         * Adds nodes before the character data
         */
        public function before(...$nodes): void {}
        /**
         * Adds nodes after the character data
         */
        public function after(...$nodes): void {}
    }
    /**
     * DOMAttr represents an attribute in the DOMElement object.
     */
    class DOMAttr extends \DOMNode
    {
        /**
         * The name of the attribute.
         */
        public string $name;
        /**
         * Not implemented yet, always is true.
         */
        public bool $specified;
        /**
         * The value of the attribute.
         */
        public string $value;
        /**
         * The element which contains the attribute or null.
         */
        public ?\DOMElement $ownerElement;
        /**
         * Not implemented yet, always is null.
         */
        public mixed $schemaTypeInfo;
        /**
         * Creates a new DOMAttr object
         *
         * @param string $name The tag name of the attribute.
         * @param string $value The value of the attribute.
         */
        public function __construct(string $name, string $value = '') {}
        /**
         * Checks if attribute is a defined ID
         *
         * @return bool Returns true if this attribute is a defined ID, false otherwise.
         */
        public function isId(): bool {}
    }
    /**
     * An element of an XML or HTML document.
     */
    class DOMElement extends \DOMNode implements \DOMParentNode, \DOMChildNode
    {
        /**
         * The element name
         */
        public string $tagName;
        /**
         * A string representing the classes of the element separated by spaces.
         */
        public string $className;
        /**
         * Reflects the element ID through the "id" attribute.
         */
        public string $id;
        /**
         * Not implemented yet, always return null
         */
        public mixed $schemaTypeInfo;
        /**
         * First child element or null.
         */
        public ?\DOMElement $firstElementChild;
        /**
         * Last child element or null.
         */
        public ?\DOMElement $lastElementChild;
        /**
         * The number of child elements.
         */
        public int $childElementCount;
        /**
         * The previous sibling element or null.
         */
        public ?\DOMElement $previousElementSibling;
        /**
         * The next sibling element or null.
         */
        public ?\DOMElement $nextElementSibling;
        /**
         * Creates a new DOMElement object
         *
         * @param string $qualifiedName The tag name of the element. When also passing in namespaceURI, the element name may take a prefix to be associated with the URI.
         * @param ?string $value The value of the element.
         * @param string $namespace A namespace URI to create the element within a specific namespace.
         */
        public function __construct(string $qualifiedName, ?string $value = null, string $namespace = '') {}
        /**
         * Returns value of attribute
         *
         * @param string $qualifiedName The name of the attribute.
         * @return string The value of the attribute, or an empty string if no attribute with the given $qualifiedName is found.
         */
        public function getAttribute(string $qualifiedName): string {}
        /**
         * Get attribute names
         *
         * @return array Return attribute names.
         */
        public function getAttributeNames(): array {}
        /**
         * Returns value of attribute
         *
         * @param ?string $namespace The namespace URI.
         * @param string $localName The local name.
         * @return string The value of the attribute, or an empty string if no attribute with the given $localName and $namespace is found.
         */
        public function getAttributeNS(?string $namespace, string $localName): string {}
        /**
         * Returns attribute node
         *
         * @param string $qualifiedName The name of the attribute.
         */
        public function getAttributeNode(string $qualifiedName) {}
        /**
         * Returns attribute node
         *
         * @param ?string $namespace The namespace URI.
         * @param string $localName The local name.
         */
        public function getAttributeNodeNS(?string $namespace, string $localName) {}
        /**
         * Gets elements by tagname
         *
         * @param string $qualifiedName The tag name. Use * to return all elements within the element tree.
         * @return \DOMNodeList This function returns a new instance of the class DOMNodeList of all matched elements.
         */
        public function getElementsByTagName(string $qualifiedName): \DOMNodeList {}
        /**
         * Get elements by namespaceURI and localName
         *
         * @param ?string $namespace The namespace URI of the elements to match on. The special value "*" matches all namespaces. Passing null matches the empty namespace.
         * @param string $localName The local name of the elements to match on. The special value "*" matches all local names.
         * @return \DOMNodeList This function returns a new instance of the class DOMNodeList of all matched elements in the order in which they are encountered in a preorder traversal of this element tree.
         */
        public function getElementsByTagNameNS(?string $namespace, string $localName): \DOMNodeList {}
        /**
         * Checks to see if attribute exists
         *
         * @param string $qualifiedName The attribute name.
         * @return bool Returns true on success or false on failure.
         */
        public function hasAttribute(string $qualifiedName): bool {}
        /**
         * Checks to see if attribute exists
         *
         * @param ?string $namespace The namespace URI.
         * @param string $localName The local name.
         * @return bool Returns true on success or false on failure.
         */
        public function hasAttributeNS(?string $namespace, string $localName): bool {}
        /**
         * Removes attribute
         *
         * @param string $qualifiedName The name of the attribute.
         * @return bool Returns true on success or false on failure.
         */
        public function removeAttribute(string $qualifiedName): bool {}
        /**
         * Removes attribute
         *
         * @param ?string $namespace The namespace URI.
         * @param string $localName The local name.
         */
        public function removeAttributeNS(?string $namespace, string $localName): void {}
        /**
         * Removes attribute
         *
         * @param \DOMAttr $attr The attribute node.
         */
        public function removeAttributeNode(\DOMAttr $attr) {}
        /**
         * Adds new or modifies existing attribute
         *
         * @param string $qualifiedName The name of the attribute.
         * @param string $value The value of the attribute.
         */
        public function setAttribute(string $qualifiedName, string $value) {}
        /**
         * Adds new attribute
         *
         * @param ?string $namespace The namespace URI.
         * @param string $qualifiedName The qualified name of the attribute, as prefix:tagname.
         * @param string $value The value of the attribute.
         */
        public function setAttributeNS(?string $namespace, string $qualifiedName, string $value): void {}
        /**
         * Adds new attribute node to element
         *
         * @param \DOMAttr $attr The attribute node.
         */
        public function setAttributeNode(\DOMAttr $attr) {}
        /**
         * Adds new attribute node to element
         *
         * @param \DOMAttr $attr The attribute node.
         */
        public function setAttributeNodeNS(\DOMAttr $attr) {}
        /**
         * Declares the attribute specified by name to be of type ID
         *
         * @param string $qualifiedName The name of the attribute.
         * @param bool $isId Set it to true if you want $qualifiedName to be of type ID, false otherwise.
         */
        public function setIdAttribute(string $qualifiedName, bool $isId): void {}
        /**
         * Declares the attribute specified by local name and namespace URI to be of type ID
         *
         * @param string $namespace The namespace URI of the attribute.
         * @param string $qualifiedName The local name of the attribute, as prefix:tagname.
         * @param bool $isId Set it to true if you want $name to be of type ID, false otherwise.
         */
        public function setIdAttributeNS(string $namespace, string $qualifiedName, bool $isId): void {}
        /**
         * Declares the attribute specified by node to be of type ID
         *
         * @param \DOMAttr $attr The attribute node.
         * @param bool $isId Set it to true if you want $name to be of type ID, false otherwise.
         */
        public function setIdAttributeNode(\DOMAttr $attr, bool $isId): void {}
        /**
         * Toggle attribute
         *
         * @param string $qualifiedName The qualified name of the attribute.
         * @return bool Returns true if the attribute is present after finishing the call, false otherwise.
         */
        public function toggleAttribute(string $qualifiedName, ?bool $force = null): bool {}
        /**
         * Removes the element
         */
        public function remove(): void {}
        /**
         * Adds nodes before the element
         */
        public function before(...$nodes): void {}
        /**
         * Adds nodes after the element
         */
        public function after(...$nodes): void {}
        /**
         * Replaces the element with new nodes
         */
        public function replaceWith(...$nodes): void {}
        /**
         * Appends nodes after the last child node
         */
        public function append(...$nodes): void {}
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(...$nodes): void {}
        /**
         * Replace children in element
         */
        public function replaceChildren(...$nodes): void {}
        /**
         * Insert adjacent element
         *
         * @param \DOMElement $element The element to insert.
         * @return ?\DOMElement Return DOMElement or null on failure.
         */
        public function insertAdjacentElement(string $where, \DOMElement $element): ?\DOMElement {}
        /**
         * Insert adjacent text
         *
         * @param string $data The string to insert.
         */
        public function insertAdjacentText(string $where, string $data): void {}
    }
    /**
     * The DOMText class inherits from DOMCharacterData and represents the textual content of a DOMElement or DOMAttr.
     */
    class DOMText extends \DOMCharacterData
    {
        /**
         * Holds all the text of logically-adjacent (not separated by Element, Comment or Processing Instruction) Text nodes.
         */
        public string $wholeText;
        /**
         * Creates a new DOMText object
         *
         * @param string $data The value of the text node. If not supplied an empty text node is created.
         */
        public function __construct(string $data = '') {}
        /**
         * Indicates whether this text node contains whitespace
         *
         * @return bool Returns true if node contains zero or more whitespace characters and nothing else. Returns false otherwise.
         */
        public function isWhitespaceInElementContent(): bool {}
        /**
         * Returns whether this text node contains whitespace in element content
         *
         * @return bool Returns true on success or false on failure.
         */
        public function isElementContentWhitespace(): bool {}
        /**
         * Breaks this node into two nodes at the specified offset
         *
         * @param int $offset The offset at which to split, starting from 0.
         */
        public function splitText(int $offset) {}
    }
    /**
     * Represents comment nodes, characters delimited by <!-- and -->.
     */
    class DOMComment extends \DOMCharacterData
    {
        /**
         * Creates a new DOMComment object
         *
         * @param string $data The value of the comment.
         */
        public function __construct(string $data = '') {}
    }
    /**
     * The DOMCdataSection class inherits from DOMText for textual representation of CData constructs.
     */
    class DOMCdataSection extends \DOMText
    {
        /**
         * Constructs a new DOMCdataSection object
         *
         * @param string $data The value of the CDATA node. If not supplied, an empty CDATA node is created.
         */
        public function __construct(string $data) {}
    }
    /**
     * Each DOMDocument has a doctype attribute whose value is either null or a DOMDocumentType object.
     */
    class DOMDocumentType extends \DOMNode
    {
        /**
         * The name of DTD; i.e., the name immediately following the DOCTYPE keyword.
         */
        public string $name;
        /**
         * A DOMNamedNodeMap containing the general entities, both external and internal, declared in the DTD.
         */
        public \DOMNamedNodeMap $entities;
        /**
         * A DOMNamedNodeMap containing the notations declared in the DTD.
         */
        public \DOMNamedNodeMap $notations;
        /**
         * The public identifier of the external subset.
         */
        public string $publicId;
        /**
         * The system identifier of the external subset. This may be an absolute URI or not.
         */
        public string $systemId;
        /**
         * The internal subset as a string, or null if there is none. This does not contain the delimiting square brackets.
         */
        public ?string $internalSubset;
    }
    /**
     * A notation declared in the DTD of a document.
     */
    class DOMNotation extends \DOMNode
    {
        /**
         * The public identifier associated with the notation.
         */
        public string $publicId;
        /**
         * The system identifier associated with the notation.
         */
        public string $systemId;
    }
    /**
     * This interface represents a known entity, either parsed or unparsed, in an XML document.
     */
    class DOMEntity extends \DOMNode
    {
        /**
         * The public identifier associated with the entity if specified, and null otherwise.
         */
        public ?string $publicId;
        /**
         * The system identifier associated with the entity if specified, and null otherwise. This may be an absolute URI or not.
         */
        public ?string $systemId;
        /**
         * For unparsed entities, the name of the notation for the entity. For parsed entities, this is null.
         */
        public ?string $notationName;
        /**
         * Deprecated as of PHP 8.4.0. This has always been equal to null.
         */
        public ?string $actualEncoding;
        /**
         * Deprecated as of PHP 8.4.0. This has always been equal to null.
         */
        public ?string $encoding;
        /**
         * Deprecated as of PHP 8.4.0. This has always been equal to null.
         */
        public ?string $version;
    }
    /**
     * A reference to an entity, left in the tree unexpanded.
     */
    class DOMEntityReference extends \DOMNode
    {
        /**
         * Creates a new DOMEntityReference object
         *
         * @param string $name The name of the entity reference.
         */
        public function __construct(string $name) {}
    }
    /**
     * This represents a processing instruction (PI) node. These are meant to indicate data areas meant for processing by specific applications.
     */
    class DOMProcessingInstruction extends \DOMNode
    {
        /**
         * A string representing to what application the data is intended for.
         */
        public string $target;
        /**
         * Application-specific data.
         */
        public string $data;
        /**
         * Creates a new DOMProcessingInstruction object
         *
         * @param string $name The tag name of the processing instruction.
         * @param string $value The value of the processing instruction.
         */
        public function __construct(string $name, string $value = '') {}
    }
    /**
     * Allows to use XPath 1.0 queries on HTML or XML documents.
     */
    class DOMXPath
    {
        /**
         * The document that is linked to this object.
         */
        public \DOMDocument $document;
        /**
         * When set to true, namespaces in the node are registered.
         */
        public bool $registerNodeNamespaces;
        /**
         * Creates a new DOMXPath object
         *
         * @param \DOMDocument $document The DOMDocument associated with the DOMXPath.
         * @param bool $registerNodeNS Whether to automatically register the in-scope namespace prefixes of the context node to the DOMXPath object. This can be used to avoid needing to call DOMXPath::registerNamespace() manually for each in-scope namespaces. When a namespace prefix conflict exists, only the nearest descendant namespace prefix is registered.
         */
        public function __construct(\DOMDocument $document, bool $registerNodeNS = true) {}
        /**
         * Evaluates the given XPath expression and returns a typed result if possible
         *
         * @param string $expression The XPath expression to execute.
         * @param ?\DOMNode $contextNode The optional $contextNode can be specified for doing relative XPath queries. By default, the queries are relative to the root element.
         * @param bool $registerNodeNS Whether to automatically register the in-scope namespace prefixes of the context node to the DOMXPath object. This can be used to avoid needing to call DOMXPath::registerNamespace() manually for each in-scope namespaces. When a namespace prefix conflict exists, only the nearest descendant namespace prefix is registered.
         * @return mixed Returns a typed result if possible or a DOMNodeList containing all nodes matching the given XPath $expression.
         */
        public function evaluate(string $expression, ?\DOMNode $contextNode = null, bool $registerNodeNS = true): mixed {}
        /**
         * Evaluates the given XPath expression
         *
         * @param string $expression The XPath expression to execute.
         * @param ?\DOMNode $contextNode The optional $contextNode can be specified for doing relative XPath queries. By default, the queries are relative to the root element.
         * @param bool $registerNodeNS Whether to automatically register the in-scope namespace prefixes of the context node to the DOMXPath object. This can be used to avoid needing to call DOMXPath::registerNamespace() manually for each in-scope namespaces. When a namespace prefix conflict exists, only the nearest descendant namespace prefix is registered.
         * @return mixed Returns a DOMNodeList containing all nodes matching the given XPath $expression. Any expression which does not return nodes will return an empty DOMNodeList.
         */
        public function query(string $expression, ?\DOMNode $contextNode = null, bool $registerNodeNS = true): mixed {}
        /**
         * Registers the namespace with the DOMXPath object
         *
         * @param string $prefix The prefix.
         * @param string $namespace The URI of the namespace.
         * @return bool Returns true on success or false on failure.
         */
        public function registerNamespace(string $prefix, string $namespace): bool {}
        /**
         * Register PHP functions as XPath functions
         *
         * @param array|string|null $restrict Use this parameter to only allow certain functions to be called from XPath.
         */
        public function registerPhpFunctions(array|string|null $restrict = null): void {}
        /**
         * Register a PHP functions as namespaced XPath function
         *
         * @param string $namespaceURI The URI of the namespace.
         * @param string $name The local function name inside the namespace.
         * @param callable $callable The PHP function to call when the XPath function gets called within the XPath expression. When a node list is passed as parameter to the callback, they are arrays containing the matched DOM nodes.
         */
        public function registerPhpFunctionNS(string $namespaceURI, string $name, callable $callable): void {}
        /**
         * Quotes a string for use in an XPath expression
         *
         * @param string $str The string to quote.
         * @return string Returns a quoted string to be used in an XPath expression.
         */
        public static function quote(string $str): string {}
    }
}

namespace Dom
{
    /**
     * An index or size is negative, or greater than the allowed value.
     */
    const INDEX_SIZE_ERR = 1;
    /**
     * The text does not fit into a string.
     */
    const STRING_SIZE_ERR = 2;
    /**
     * A node would be inserted where it does not belong.
     */
    const HIERARCHY_REQUEST_ERR = 3;
    /**
     * A node is used in a document other than the one that created it.
     */
    const WRONG_DOCUMENT_ERR = 4;
    /**
     * A name holds an invalid or illegal character.
     */
    const INVALID_CHARACTER_ERR = 5;
    /**
     * Data was given for a node that does not hold data.
     */
    const NO_DATA_ALLOWED_ERR = 6;
    /**
     * An object that does not allow changes was to be changed.
     */
    const NO_MODIFICATION_ALLOWED_ERR = 7;
    /**
     * A node was referred to where it does not exist.
     */
    const NOT_FOUND_ERR = 8;
    /**
     * The requested kind of object or operation is not supported.
     */
    const NOT_SUPPORTED_ERR = 9;
    /**
     * An attribute was added that is already in use on another element.
     */
    const INUSE_ATTRIBUTE_ERR = 10;
    /**
     * An object was used that is not usable, or no longer is.
     */
    const INVALID_STATE_ERR = 11;
    /**
     * An invalid or illegal string was given.
     */
    const SYNTAX_ERR = 12;
    /**
     * Raised if there already exists an attribute in the element with the same qualified name.
     */
    const INVALID_MODIFICATION_ERR = 13;
    /**
     * Raised if there is an error with the namespace, as determined by $qualifiedName.
     */
    const NAMESPACE_ERR = 14;
    /**
     * The operation would make the node invalid against the grammar of the document.
     */
    const VALIDATION_ERR = 16;
    /**
     * This disables setting the namespace of elements during parsing when using Dom\HTMLDocument. This exists for backwards compatibility with DOMDocument.
     */
    const HTML_NO_DEFAULT_NS = 2147483648;
    /**
     * Gets a Dom\Attr or Dom\Element object from a SimpleXMLElement object
     *
     * @return \Dom\Attr|\Dom\Element The Dom\Attr or Dom\Element.
     */
    function import_simplexml(object $node): \Dom\Attr|\Dom\Element {}
    /**
     * This is the modern, spec-compliant equivalent of DOMParentNode.
     */
    interface ParentNode
    {
        /**
         * Appends nodes after the last child node
         */
        public function append(\Dom\Node|string ...$nodes): void;
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(\Dom\Node|string ...$nodes): void;
        /**
         * Replace children in node
         */
        public function replaceChildren(\Dom\Node|string ...$nodes): void;
        /**
         * Returns the first element that matches the CSS selectors
         *
         * @param string $selectors A string containing one or more CSS selectors.
         * @return ?\Dom\Element Returns the first Dom\Element that matches $selectors. Returns null if no element matches.
         */
        public function querySelector(string $selectors): ?\Dom\Element;
        /**
         * Returns a collection of elements that match the CSS selectors
         *
         * @return \Dom\NodeList Returns a static collection of elements that match the CSS selectors specified in $selectors.
         */
        public function querySelectorAll(string $selectors): \Dom\NodeList;
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMChildNode.
     */
    interface ChildNode
    {
        /**
         * Removes the node
         */
        public function remove(): void;
        /**
         * Adds nodes before the node
         */
        public function before(\Dom\Node|string ...$nodes): void;
        /**
         * Adds nodes after the node
         */
        public function after(\Dom\Node|string ...$nodes): void;
        /**
         * Replaces the node with new nodes
         */
        public function replaceWith(\Dom\Node|string ...$nodes): void;
    }
    /**
     * The AdjacentPosition enum is used to specify where, relative to the context element, insertion should be performed using Dom\Element::insertAdjacentElement(), Dom\Element::insertAdjacentText() or Dom\Element::insertAdjacentHTML().
     */
    enum AdjacentPosition: string
    {
        /**
         * Insert before the context element. This is only possible if the element is in a document and has a parent.
         */
        case BeforeBegin = 'beforebegin';
        /**
         * Insert before the first child of the context element.
         */
        case AfterBegin = 'afterbegin';
        /**
         * Insert after the last child of the context element.
         */
        case BeforeEnd = 'beforeend';
        /**
         * Insert after the context element. This is only possible if the element is in a document and has a parent.
         */
        case AfterEnd = 'afterend';
        /**
         * Generates a list of cases on an enum
         *
         * @return array An array of all defined cases of this enumeration, in order of declaration.
         */
        public static function cases(): array {}
        /**
         * Maps a scalar to an enum instance
         *
         * @param string|int $value The scalar value to map to an enum case.
         * @return static A case instance of this enumeration.
         */
        public static function from(string|int $value): static {}
        /**
         * Maps a scalar to an enum instance or null
         *
         * @param string|int $value The scalar value to map to an enum case.
         * @return ?static A case instance of this enumeration, or null if not found.
         */
        public static function tryFrom(string|int $value): ?static {}
    }
    /**
     * Creates documents and document types that do not belong to a document yet.
     */
    class Implementation
    {
        /**
         * Creates a document type node with the given name, public identifier and system identifier.
         */
        public function createDocumentType(string $qualifiedName, string $publicId, string $systemId): \Dom\DocumentType {}
        /**
         * Creates an XML document, with a root element when a qualified name is given and with the document type passed.
         */
        public function createDocument(?string $namespace, string $qualifiedName, ?\Dom\DocumentType $doctype = null): \Dom\XMLDocument {}
        /**
         * Creates an HTML document with html, head and body elements, and a title element when a title is given.
         */
        public function createHTMLDocument(?string $title = null): \Dom\HTMLDocument {}
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMNode.
     */
    class Node
    {
        /**
         * The two nodes are not in the same tree. A result of compareDocumentPosition().
         */
        public const int DOCUMENT_POSITION_DISCONNECTED = 1;
        /**
         * The other node comes before this one in the document. A result of compareDocumentPosition().
         */
        public const int DOCUMENT_POSITION_PRECEDING = 2;
        /**
         * The other node comes after this one in the document. A result of compareDocumentPosition().
         */
        public const int DOCUMENT_POSITION_FOLLOWING = 4;
        /**
         * The other node is an ancestor of this one. A result of compareDocumentPosition().
         */
        public const int DOCUMENT_POSITION_CONTAINS = 8;
        /**
         * The other node is a descendant of this one. A result of compareDocumentPosition().
         */
        public const int DOCUMENT_POSITION_CONTAINED_BY = 16;
        /**
         * The order of the two nodes is the choice of the implementation, as it is for nodes in different trees. A result of compareDocumentPosition().
         */
        public const int DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC = 32;
        /**
         * Gets the type of the node. One of the predefined XML_*_NODE constants
         */
        public int $nodeType;
        /**
         * Returns the most accurate name for the current node type.
         */
        public string $nodeName;
        /**
         * The absolute base URI of this node or null if the implementation wasn't able to obtain an absolute URI.
         */
        public string $baseURI;
        /**
         * Whether the node is connected to a document
         */
        public bool $isConnected;
        /**
         * The Dom\Document object associated with this node, or null if this node is a document.
         */
        public ?\Dom\Document $ownerDocument;
        /**
         * The parent of this node. If there is no such node, this returns null.
         */
        public ?\Dom\Node $parentNode;
        /**
         * The parent element of this element. If there is no such element, this returns null.
         */
        public ?\Dom\Element $parentElement;
        /**
         * A Dom\NodeList that contains all children of this node. If there are no children, this is an empty Dom\NodeList.
         */
        public \Dom\NodeList $childNodes;
        /**
         * The first child of this node. If there is no such node, this returns null.
         */
        public ?\Dom\Node $firstChild;
        /**
         * The last child of this node. If there is no such node, this returns null.
         */
        public ?\Dom\Node $lastChild;
        /**
         * The node immediately preceding this node. If there is no such node, this returns null.
         */
        public ?\Dom\Node $previousSibling;
        /**
         * The node immediately following this node. If there is no such node, this returns null.
         */
        public ?\Dom\Node $nextSibling;
        /**
         * The value of this node, depending on its type.
         */
        public ?string $nodeValue;
        /**
         * The text content of this node and its descendants.
         */
        public ?string $textContent;
        /**
         * A node is not created with new: a document creates its nodes.
         */
        final private function __construct() {}
        /**
         * Get root node
         */
        public function getRootNode(array $options = []): \Dom\Node {}
        /**
         * Checks if node has children
         */
        public function hasChildNodes(): bool {}
        /**
         * Normalizes the node
         */
        public function normalize(): void {}
        /**
         * Clones a node
         */
        public function cloneNode(bool $deep = false): \Dom\Node {}
        /**
         * Checks that both nodes are equal
         */
        public function isEqualNode(?\Dom\Node $otherNode): bool {}
        /**
         * Indicates if two nodes are the same node
         */
        public function isSameNode(?\Dom\Node $otherNode): bool {}
        /**
         * Compares the position of two nodes
         */
        public function compareDocumentPosition(\Dom\Node $other): int {}
        /**
         * Checks if node contains other node
         */
        public function contains(?\Dom\Node $other): bool {}
        /**
         * Gets the namespace prefix of the node based on the namespace URI
         */
        public function lookupPrefix(?string $namespace): ?string {}
        /**
         * Gets the namespace URI of the node based on the prefix
         */
        public function lookupNamespaceURI(?string $prefix): ?string {}
        /**
         * Checks if the specified namespaceURI is the default namespace or not
         */
        public function isDefaultNamespace(?string $namespace): bool {}
        /**
         * Adds a new child before a reference node
         */
        public function insertBefore(\Dom\Node $node, ?\Dom\Node $child): \Dom\Node {}
        /**
         * Adds new child at the end of the children
         */
        public function appendChild(\Dom\Node $node): \Dom\Node {}
        /**
         * Replaces a child
         */
        public function replaceChild(\Dom\Node $node, \Dom\Node $child): \Dom\Node {}
        /**
         * Removes child from list of children
         */
        public function removeChild(\Dom\Node $child): \Dom\Node {}
        /**
         * Get line number for a node
         */
        public function getLineNo(): int {}
        /**
         * Get an XPath for a node
         */
        public function getNodePath(): string {}
        /**
         * Canonicalize nodes to a string
         */
        public function C14N(bool $exclusive = false, bool $withComments = false, ?array $xpath = null, ?array $nsPrefixes = null): string|false {}
        /**
         * Canonicalize nodes to a file
         */
        public function C14NFile(string $uri, bool $exclusive = false, bool $withComments = false, ?array $xpath = null, ?array $nsPrefixes = null): int|false {}
        /**
         * Forbids serialization unless serialization methods are implemented in a subclass
         */
        public function __sleep(): array {}
        /**
         * Forbids unserialization unless unserialization methods are implemented in a subclass
         */
        public function __wakeup(): void {}
    }
    /**
     * This represents immutable information about namespaces of an element. This decouples namespaces from attributes, which was incorrectly intertwined for the old DOM classes.
     */
    final readonly class NamespaceInfo
    {
        /**
         * The namespace prefix of the attribute.
         */
        public readonly ?string $prefix;
        /**
         * The namespace URI of the attribute.
         */
        public readonly ?string $namespaceURI;
        /**
         * The element that this namespace information is about.
         */
        public readonly \Dom\Element $element;
        /**
         * Not created with new: Dom\Element::getInScopeNamespaces() and getDescendantNamespaces() return these.
         */
        private function __construct() {}
    }
    /**
     * This represents a document fragment, which can be used as a container for other nodes.
     */
    class DocumentFragment extends \Dom\Node implements \Dom\ParentNode
    {
        /**
         * A Dom\HTMLCollection containing all child elements of this node. Available as of PHP 8.5.0.
         */
        public \Dom\HTMLCollection $children;
        /**
         * First child element or null.
         */
        public ?\Dom\Element $firstElementChild;
        /**
         * Last child element or null.
         */
        public ?\Dom\Element $lastElementChild;
        /**
         * The number of child elements.
         */
        public int $childElementCount;
        /**
         * Append raw XML data
         */
        public function appendXml(string $data): bool {}
        /**
         * Appends nodes after the last child node
         */
        public function append(\Dom\Node|string ...$nodes): void {}
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(\Dom\Node|string ...$nodes): void {}
        /**
         * Replace children in fragment
         */
        public function replaceChildren(\Dom\Node|string ...$nodes): void {}
        /**
         * Returns the first descendant element that matches the CSS selectors, or null when none does.
         */
        public function querySelector(string $selectors): ?\Dom\Element {}
        /**
         * Returns every descendant element that matches the CSS selectors, in document order.
         */
        public function querySelectorAll(string $selectors): \Dom\NodeList {}
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMDocument. It is the base class for Dom\XMLDocument and Dom\HTMLDocument.
     */
    abstract class Document extends \Dom\Node implements \Dom\ParentNode
    {
        /**
         * A Dom\HTMLCollection containing all child elements of this node. Available as of PHP 8.5.0.
         */
        public \Dom\HTMLCollection $children;
        /**
         * First child element or null.
         */
        public ?\Dom\Element $firstElementChild;
        /**
         * Last child element or null.
         */
        public ?\Dom\Element $lastElementChild;
        /**
         * The number of child elements.
         */
        public int $childElementCount;
        /**
         * The DOMImplementation object that handles this document.
         */
        public \Dom\Implementation $implementation;
        /**
         * Equivalent to documentURI.
         */
        public string $URL;
        /**
         * The location of the document or null if undefined.
         */
        public string $documentURI;
        /**
         * The encoding of the document used for serialization. Upon parsing a document, this is set to the input encoding of that document.
         */
        public string $characterSet;
        /**
         * Legacy alias for characterSet.
         */
        public string $charset;
        /**
         * Legacy alias for characterSet.
         */
        public string $inputEncoding;
        /**
         * The Document Type Declaration associated with this document.
         */
        public ?\Dom\DocumentType $doctype;
        /**
         * The Dom\Element that is the document element. This evaluates to null for document without elements.
         */
        public ?\Dom\Element $documentElement;
        /**
         * The first child of the html element that is either a body tag or a frameset tag. These need to be in the HTML namespace. If no element matches, this evaluates to null.
         */
        public ?\Dom\HTMLElement $body;
        /**
         * The first head element that is a child of the html element. These need to be in the HTML namespace. If no element matches, this evaluates to null.
         */
        public ?\Dom\HTMLElement $head;
        /**
         * The title of the document as set by the title element for HTML or the SVG title element for SVG. If there is no title, this evaluates to the empty string.
         */
        public string $title;
        /**
         * Searches for all elements with given local tag name
         */
        public function getElementsByTagName(string $qualifiedName): \Dom\HTMLCollection {}
        /**
         * Searches for all elements with given tag name in specified namespace
         */
        public function getElementsByTagNameNS(?string $namespace, string $localName): \Dom\HTMLCollection {}
        /**
         * Returns the elements that have every one of the given class names, as a collection that follows the document as it changes.
         */
        public function getElementsByClassName(string $classNames): \Dom\HTMLCollection {}
        /**
         * Create new element node
         */
        public function createElement(string $localName): \Dom\Element {}
        /**
         * Create new element node with an associated namespace
         */
        public function createElementNS(?string $namespace, string $qualifiedName): \Dom\Element {}
        /**
         * Create new document fragment
         */
        public function createDocumentFragment(): \Dom\DocumentFragment {}
        /**
         * Create new text node
         */
        public function createTextNode(string $data): \Dom\Text {}
        /**
         * Create new cdata node
         */
        public function createCDATASection(string $data): \Dom\CDATASection {}
        /**
         * Create new comment node
         */
        public function createComment(string $data): \Dom\Comment {}
        /**
         * Creates new PI node
         */
        public function createProcessingInstruction(string $target, string $data): \Dom\ProcessingInstruction {}
        /**
         * Import node into current document
         */
        public function importNode(?\Dom\Node $node, bool $deep = false): \Dom\Node {}
        /**
         * Transfer a node from another document
         */
        public function adoptNode(\Dom\Node $node): \Dom\Node {}
        /**
         * Create new attribute
         */
        public function createAttribute(string $localName): \Dom\Attr {}
        /**
         * Create new attribute node with an associated namespace
         */
        public function createAttributeNS(?string $namespace, string $qualifiedName): \Dom\Attr {}
        /**
         * Searches for an element with a certain id
         */
        public function getElementById(string $elementId): ?\Dom\Element {}
        /**
         * Register extended class used to create base node type
         */
        public function registerNodeClass(string $baseClass, ?string $extendedClass): void {}
        /**
         * Validates a document based on a schema. Only XML Schema 1.0 is supported.
         */
        public function schemaValidate(string $filename, int $flags = 0): bool {}
        /**
         * Validates a document based on a schema
         */
        public function schemaValidateSource(string $source, int $flags = 0): bool {}
        /**
         * Performs relaxNG validation on the document
         */
        public function relaxNgValidate(string $filename): bool {}
        /**
         * Performs relaxNG validation on the document
         */
        public function relaxNgValidateSource(string $source): bool {}
        /**
         * Appends nodes after the last child node
         */
        public function append(\Dom\Node|string ...$nodes): void {}
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(\Dom\Node|string ...$nodes): void {}
        /**
         * Replace children in document
         */
        public function replaceChildren(\Dom\Node|string ...$nodes): void {}
        /**
         * Copies a node of the older DOM classes, a DOMNode, into this document as a node of the newer ones.
         */
        public function importLegacyNode(\DOMNode $node, bool $deep = false): \Dom\Node {}
        /**
         * Returns the first element of the document that matches the CSS selectors, or null when none does.
         */
        public function querySelector(string $selectors): ?\Dom\Element {}
        /**
         * Returns every element of the document that matches the CSS selectors, in document order.
         */
        public function querySelectorAll(string $selectors): \Dom\NodeList {}
    }
    /**
     * Represents an HTML document.
     */
    final class HTMLDocument extends \Dom\Document
    {
        /**
         * Creates an empty HTML document
         *
         * @param string $encoding The character encoding of the document, used for serialization when calling the save methods.
         * @return \Dom\HTMLDocument An empty HTML document.
         */
        public static function createEmpty(string $encoding = 'UTF-8'): \Dom\HTMLDocument {}
        /**
         * Parses an HTML document from a file
         *
         * @param string $path The path to the file to parse.
         * @param int $options Bitwise OR of the libxml option constants.
         * @param ?string $overrideEncoding The encoding that the document was created in. If not provided, it will attempt to determine the encoding that is most likely used.
         * @return \Dom\HTMLDocument The parsed document as an Dom\HTMLDocument instance.
         */
        public static function createFromFile(string $path, int $options = 0, ?string $overrideEncoding = null): \Dom\HTMLDocument {}
        /**
         * Parses an HTML document from a string
         *
         * @param string $source The string containing the HTML to parse.
         * @param int $options Bitwise OR of the libxml option constants.
         * @param ?string $overrideEncoding The encoding that the document was created in. If not provided, it will attempt to determine the encoding that is most likely used.
         * @return \Dom\HTMLDocument The parsed document as an Dom\HTMLDocument instance.
         */
        public static function createFromString(string $source, int $options = 0, ?string $overrideEncoding = null): \Dom\HTMLDocument {}
        /**
         * Serializes the document as an XML string
         *
         * @param ?\Dom\Node $node The node to serialize. If not provided, the entire document is serialized.
         * @param int $options Additional Options. The LIBXML_NOEMPTYTAG and LIBXML_NOXMLDECL options are supported. Prior to PHP 8.3.0, only the LIBXML_NOEMPTYTAG option is supported.
         * @return string|false The serialized XML document string in the current document encoding, or false on failure.
         */
        public function saveXml(?\Dom\Node $node = null, int $options = 0): string|false {}
        /**
         * Serializes the document as an XML file
         *
         * @param string $filename The path to the file to save to.
         * @param int $options Additional Options. The LIBXML_NOEMPTYTAG and LIBXML_NOXMLDECL options are supported. Prior to PHP 8.3.0, only the LIBXML_NOEMPTYTAG option is supported.
         * @return int|false The number of bytes written on success, or false on failure.
         */
        public function saveXmlFile(string $filename, int $options = 0): int|false {}
        /**
         * Serializes the document as an HTML string
         *
         * @param ?\Dom\Node $node The node to serialize. If not provided, the entire document is serialized.
         * @return string The serialized HTML document string in the current document encoding.
         */
        public function saveHtml(?\Dom\Node $node = null): string {}
        /**
         * Serializes the document as an HTML file
         *
         * @param string $filename The path to the file to save to.
         * @return int|false The number of bytes written on success, or false on failure.
         */
        public function saveHtmlFile(string $filename): int|false {}
    }
    /**
     * Represents an XML document.
     */
    final class XMLDocument extends \Dom\Document
    {
        /**
         * An attribute specifying, as part of the XML declaration, the encoding of this document. This is null when unspecified or when it is not known, such as when the Document was created in memory.
         */
        public string $xmlEncoding;
        /**
         * An attribute specifying, as part of the XML declaration, whether this document is standalone. This is false when unspecified. A standalone document is one where there are no external markup declarations. An example of such a markup declaration is when the DTD declares an attribute with a default value.
         */
        public bool $xmlStandalone;
        /**
         * An attribute specifying, as part of the XML declaration, the version number of this document. If there is no declaration and if this document supports the "XML" feature, the value is "1.0".
         */
        public string $xmlVersion;
        /**
         * Nicely formats output with indentation and extra space.
         */
        public bool $formatOutput;
        /**
         * Creates an XML document that has no nodes.
         */
        public static function createEmpty(string $version = '1.0', string $encoding = 'UTF-8'): \Dom\XMLDocument {}
        /**
         * Parses an XML file into a document.
         */
        public static function createFromFile(string $path, int $options = 0, ?string $overrideEncoding = null): \Dom\XMLDocument {}
        /**
         * Parses a string of XML into a document.
         */
        public static function createFromString(string $source, int $options = 0, ?string $overrideEncoding = null): \Dom\XMLDocument {}
        /**
         * Creates an entity reference node with the given name.
         */
        public function createEntityReference(string $name): \Dom\EntityReference {}
        /**
         * Validates the document against its DTD.
         */
        public function validate(): bool {}
        /**
         * Carries out the XInclude substitutions of the document, and returns how many were made.
         */
        public function xinclude(int $options = 0): int {}
        /**
         * Returns the document, or the one node given, as a string of XML.
         */
        public function saveXml(?\Dom\Node $node = null, int $options = 0): string|false {}
        /**
         * Writes the document to a file as XML, and returns the number of bytes written.
         */
        public function saveXmlFile(string $filename, int $options = 0): int|false {}
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMNodeList.
     */
    class NodeList implements \IteratorAggregate, \Countable
    {
        /**
         * The number of nodes in the list. The range of valid child node indices is 0 to length - 1 inclusive.
         */
        public int $length;
        /**
         * Get number of nodes in the list
         */
        public function count(): int {}
        /**
         * Retrieve an external iterator
         */
        public function getIterator(): \Iterator {}
        /**
         * Retrieves a node specified by index
         */
        public function item(int $index): ?\Dom\Node {}
    }
    /**
     * Represents the set of attributes on an element. This is the modern, spec-compliant equivalent of DOMNamedNodeMap.
     */
    class NamedNodeMap implements \IteratorAggregate, \Countable
    {
        /**
         * The number of attributes.
         */
        public int $length;
        /**
         * Retrieves a node specified by index
         */
        public function item(int $index): ?\Dom\Attr {}
        /**
         * Retrieves a node specified by name
         */
        public function getNamedItem(string $qualifiedName): ?\Dom\Attr {}
        /**
         * Retrieves a node specified by local name and namespace URI
         */
        public function getNamedItemNS(?string $namespace, string $localName): ?\Dom\Attr {}
        /**
         * Get number of nodes in the map
         */
        public function count(): int {}
        /**
         * Retrieve an external iterator
         */
        public function getIterator(): \Iterator {}
    }
    /**
     * Represents a named node map for entities and notation nodes of the DTD. It is similar to Dom\NamedNodeMap, but restricted to Dom\Entity and Dom\Notation nodes.
     */
    class DtdNamedNodeMap implements \IteratorAggregate, \Countable
    {
        /**
         * The total number of entities and notation nodes.
         */
        public int $length;
        /**
         * Returns the node at the given index, or null when the index is past the end.
         */
        public function item(int $index): \Dom\Entity|\Dom\Notation|null {}
        /**
         * Returns the node with the given name, or null when there is none.
         */
        public function getNamedItem(string $qualifiedName): \Dom\Entity|\Dom\Notation|null {}
        /**
         * Returns the node with the given namespace and local name, or null when there is none.
         */
        public function getNamedItemNS(?string $namespace, string $localName): \Dom\Entity|\Dom\Notation|null {}
        /**
         * Returns the number of nodes in the map.
         */
        public function count(): int {}
        /**
         * Returns an iterator over the nodes of the map.
         */
        public function getIterator(): \Iterator {}
    }
    /**
     * Represents a static set of elements. It is similar to Dom\NodeList, but restricted to Dom\Element nodes.
     */
    class HTMLCollection implements \IteratorAggregate, \Countable
    {
        /**
         * The number of elements.
         */
        public int $length;
        /**
         * Returns the element at the given index, or null when the index is past the end.
         */
        public function item(int $index): ?\Dom\Element {}
        /**
         * Returns the first element whose id or name attribute is the given key, or null when there is none.
         */
        public function namedItem(string $key): ?\Dom\Element {}
        /**
         * Returns the number of elements in the collection.
         */
        public function count(): int {}
        /**
         * Returns an iterator over the elements of the collection.
         */
        public function getIterator(): \Iterator {}
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMCharacterData.
     */
    class CharacterData extends \Dom\Node implements \Dom\ChildNode
    {
        /**
         * The previous sibling element or null.
         */
        public ?\Dom\Element $previousElementSibling;
        /**
         * The next sibling element or null.
         */
        public ?\Dom\Element $nextElementSibling;
        /**
         * The contents of the node.
         */
        public string $data;
        /**
         * The length of the contents.
         */
        public int $length;
        /**
         * Extracts a range of data from the character data
         */
        public function substringData(int $offset, int $count): string {}
        /**
         * Append the string to the end of the character data of the node
         */
        public function appendData(string $data): void {}
        /**
         * Insert a string at the specified UTF-8 codepoint offset
         */
        public function insertData(int $offset, string $data): void {}
        /**
         * Remove a range of characters from the character data
         */
        public function deleteData(int $offset, int $count): void {}
        /**
         * Replace a substring within the character data
         */
        public function replaceData(int $offset, int $count, string $data): void {}
        /**
         * Removes the character data node
         */
        public function remove(): void {}
        /**
         * Adds nodes before the character data
         */
        public function before(\Dom\Node|string ...$nodes): void {}
        /**
         * Adds nodes after the character data
         */
        public function after(\Dom\Node|string ...$nodes): void {}
        /**
         * Replaces the character data with new nodes
         */
        public function replaceWith(\Dom\Node|string ...$nodes): void {}
    }
    /**
     * Dom\Attr represents an attribute in the Dom\Element object.
     */
    class Attr extends \Dom\Node
    {
        /**
         * The namespace URI of the attribute.
         */
        public ?string $namespaceURI;
        /**
         * The namespace prefix of the attribute.
         */
        public ?string $prefix;
        /**
         * The local name of the attribute.
         */
        public string $localName;
        /**
         * The qualified name of the attribute.
         */
        public string $name;
        /**
         * The value of the attribute.
         */
        public string $value;
        /**
         * The element that contains the attribute or null.
         */
        public ?\Dom\Element $ownerElement;
        /**
         * Legacy option, always is true.
         */
        public bool $specified;
        /**
         * Checks if attribute is a defined ID
         */
        public function isId(): bool {}
        /**
         * Changes the qualified name or namespace of an attribute
         *
         * @param ?string $namespaceURI The new namespace URI of the attribute.
         * @param string $qualifiedName The new qualified name of the attribute.
         */
        public function rename(?string $namespaceURI, string $qualifiedName): void {}
    }
    /**
     * Represents an element.
     */
    class Element extends \Dom\Node implements \Dom\ParentNode, \Dom\ChildNode
    {
        /**
         * The namespace URI of the element.
         */
        public ?string $namespaceURI;
        /**
         * The namespace prefix of the element.
         */
        public ?string $prefix;
        /**
         * The local name of the element.
         */
        public string $localName;
        /**
         * The HTML-uppercased qualified name of the element.
         */
        public string $tagName;
        /**
         * A Dom\HTMLCollection containing all child elements of this node. Available as of PHP 8.5.0.
         */
        public \Dom\HTMLCollection $children;
        /**
         * First child element or null.
         */
        public ?\Dom\Element $firstElementChild;
        /**
         * Last child element or null.
         */
        public ?\Dom\Element $lastElementChild;
        /**
         * The number of child elements.
         */
        public int $childElementCount;
        /**
         * The previous sibling element or null.
         */
        public ?\Dom\Element $previousElementSibling;
        /**
         * The next sibling element or null.
         */
        public ?\Dom\Element $nextElementSibling;
        /**
         * Reflects the element ID through the "id" attribute.
         */
        public string $id;
        /**
         * A string representing the classes of the element separated by spaces.
         */
        public string $className;
        /**
         * Returns an instance of Dom\TokenList to easily manage the classes on this element.
         */
        public \Dom\TokenList $classList;
        /**
         * Returns an instance of Dom\NamedNodeMap that represents the attributes of this element.
         */
        public \Dom\NamedNodeMap $attributes;
        /**
         * The inner HTML (or XML for XML documents) of the element.
         */
        public string $innerHTML;
        /**
         * The outer HTML (or XML for XML documents) of the element, including the element itself. Available as of PHP 8.5.0.
         */
        public string $outerHTML;
        /**
         * The node value with entity substitution enabled.
         */
        public string $substitutedNodeValue;
        /**
         * Whether the element has any attribute.
         */
        public function hasAttributes(): bool {}
        /**
         * Get attribute names
         */
        public function getAttributeNames(): array {}
        /**
         * Returns value of attribute
         */
        public function getAttribute(string $qualifiedName): ?string {}
        /**
         * Returns value of attribute
         */
        public function getAttributeNS(?string $namespace, string $localName): ?string {}
        /**
         * Adds new or modifies existing attribute
         */
        public function setAttribute(string $qualifiedName, string $value): void {}
        /**
         * Adds new attribute
         */
        public function setAttributeNS(?string $namespace, string $qualifiedName, string $value): void {}
        /**
         * Removes attribute
         */
        public function removeAttribute(string $qualifiedName): void {}
        /**
         * Removes attribute
         */
        public function removeAttributeNS(?string $namespace, string $localName): void {}
        /**
         * Toggle attribute
         */
        public function toggleAttribute(string $qualifiedName, ?bool $force = null): bool {}
        /**
         * Checks to see if attribute exists
         */
        public function hasAttribute(string $qualifiedName): bool {}
        /**
         * Checks to see if attribute exists
         */
        public function hasAttributeNS(?string $namespace, string $localName): bool {}
        /**
         * Returns attribute node
         */
        public function getAttributeNode(string $qualifiedName): ?\Dom\Attr {}
        /**
         * Returns attribute node
         */
        public function getAttributeNodeNS(?string $namespace, string $localName): ?\Dom\Attr {}
        /**
         * Adds new attribute node to element
         */
        public function setAttributeNode(\Dom\Attr $attr): ?\Dom\Attr {}
        /**
         * Adds new attribute node to element
         */
        public function setAttributeNodeNS(\Dom\Attr $attr): ?\Dom\Attr {}
        /**
         * Removes attribute
         */
        public function removeAttributeNode(\Dom\Attr $attr): \Dom\Attr {}
        /**
         * Gets elements by tagname
         */
        public function getElementsByTagName(string $qualifiedName): \Dom\HTMLCollection {}
        /**
         * Get elements by namespaceURI and localName
         */
        public function getElementsByTagNameNS(?string $namespace, string $localName): \Dom\HTMLCollection {}
        /**
         * Returns a collection of descendant elements that have the given classes
         *
         * @param string $classNames One or more class names separated by ASCII whitespace. An element only matches if it has every one of these classes, in any order.
         * @return \Dom\HTMLCollection Returns a Dom\HTMLCollection of the matching elements. The collection is empty if no element matches, or if $classNames contains no class name, for example when it is an empty string or only whitespace.
         */
        public function getElementsByClassName(string $classNames): \Dom\HTMLCollection {}
        /**
         * Insert adjacent element
         */
        public function insertAdjacentElement(\Dom\AdjacentPosition $where, \Dom\Element $element): ?\Dom\Element {}
        /**
         * Insert adjacent text
         */
        public function insertAdjacentText(\Dom\AdjacentPosition $where, string $data): void {}
        /**
         * Parses a string as HTML or XML and inserts the result at a given position
         *
         * @param \Dom\AdjacentPosition $where A Dom\AdjacentPosition case that specifies where the nodes are inserted relative to this element.
         * @param string $string The HTML or XML markup to parse. In an XML document it must be a well-formed XML fragment.
         */
        public function insertAdjacentHTML(\Dom\AdjacentPosition $where, string $string): void {}
        /**
         * Declares the attribute specified by name to be of type ID
         */
        public function setIdAttribute(string $qualifiedName, bool $isId): void {}
        /**
         * Declares the attribute specified by local name and namespace URI to be of type ID
         */
        public function setIdAttributeNS(?string $namespace, string $qualifiedName, bool $isId): void {}
        /**
         * Declares the attribute specified by node to be of type ID
         */
        public function setIdAttributeNode(\Dom\Attr $attr, bool $isId): void {}
        /**
         * Removes the element
         */
        public function remove(): void {}
        /**
         * Adds nodes before the element
         */
        public function before(\Dom\Node|string ...$nodes): void {}
        /**
         * Adds nodes after the element
         */
        public function after(\Dom\Node|string ...$nodes): void {}
        /**
         * Replaces the element with new nodes
         */
        public function replaceWith(\Dom\Node|string ...$nodes): void {}
        /**
         * Appends nodes after the last child node
         */
        public function append(\Dom\Node|string ...$nodes): void {}
        /**
         * Prepends nodes before the first child node
         */
        public function prepend(\Dom\Node|string ...$nodes): void {}
        /**
         * Replace children in element
         */
        public function replaceChildren(\Dom\Node|string ...$nodes): void {}
        /**
         * Returns the first descendant element that matches the CSS selectors, or null when none does.
         */
        public function querySelector(string $selectors): ?\Dom\Element {}
        /**
         * Returns every descendant element that matches the CSS selectors, in document order.
         */
        public function querySelectorAll(string $selectors): \Dom\NodeList {}
        /**
         * Returns the nearest of the element and its ancestors that matches the CSS selectors, or null when none does.
         */
        public function closest(string $selectors): ?\Dom\Element {}
        /**
         * Whether the element matches the CSS selectors.
         */
        public function matches(string $selectors): bool {}
        /**
         * Returns the namespaces in scope at the element, each as a Dom\NamespaceInfo.
         */
        public function getInScopeNamespaces(): array {}
        /**
         * Returns the namespaces in scope at the element and at each of its descendants, each as a Dom\NamespaceInfo.
         */
        public function getDescendantNamespaces(): array {}
        /**
         * Changes the namespace and the qualified name of the element.
         */
        public function rename(?string $namespaceURI, string $qualifiedName): void {}
    }
    /**
     * Represents an element in the HTML namespace.
     */
    class HTMLElement extends \Dom\Element {}
    /**
     * The Dom\Text class inherits from Dom\CharacterData and represents a text node.
     */
    class Text extends \Dom\CharacterData
    {
        /**
         * Holds all the text of logically-adjacent (not separated by Element, Comment or Processing Instruction) Text nodes.
         */
        public string $wholeText;
        /**
         * Breaks this node into two nodes at the specified offset
         */
        public function splitText(int $offset): \Dom\Text {}
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMComment.
     */
    class Comment extends \Dom\CharacterData {}
    /**
     * The Dom\CDATASection class inherits from Dom\Text for textual representation of CData constructs.
     */
    class CDATASection extends \Dom\Text {}
    /**
     * Each Dom\Document has a doctype attribute whose value is either null or a Dom\DocumentType object.
     */
    class DocumentType extends \Dom\Node implements \Dom\ChildNode
    {
        /**
         * The name of DTD; i.e., the name immediately following the DOCTYPE keyword.
         */
        public string $name;
        /**
         * A Dom\DtdNamedNodeMap containing the general entities, both external and internal, declared in the DTD.
         */
        public \Dom\DtdNamedNodeMap $entities;
        /**
         * A Dom\DtdNamedNodeMap containing the notations declared in the DTD.
         */
        public \Dom\DtdNamedNodeMap $notations;
        /**
         * The public identifier of the external subset.
         */
        public string $publicId;
        /**
         * The system identifier of the external subset. This may be an absolute URI or not.
         */
        public string $systemId;
        /**
         * The internal subset as a string, or null if there is none. This does not contain the delimiting square brackets.
         */
        public ?string $internalSubset;
        /**
         * Removes the node from its parent.
         */
        public function remove(): void {}
        /**
         * Inserts the given nodes just before this one. A string is inserted as a text node.
         */
        public function before(\Dom\Node|string ...$nodes): void {}
        /**
         * Inserts the given nodes just after this one. A string is inserted as a text node.
         */
        public function after(\Dom\Node|string ...$nodes): void {}
        /**
         * Replaces this node with the given nodes. A string is inserted as a text node.
         */
        public function replaceWith(\Dom\Node|string ...$nodes): void {}
    }
    /**
     * A notation declared in the DTD of a document.
     */
    class Notation extends \Dom\Node
    {
        /**
         * The public identifier associated with the notation.
         */
        public string $publicId;
        /**
         * The system identifier associated with the notation.
         */
        public string $systemId;
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMEntity.
     */
    class Entity extends \Dom\Node
    {
        /**
         * The public identifier associated with the entity if specified, and null otherwise.
         */
        public ?string $publicId;
        /**
         * The system identifier associated with the entity if specified, and null otherwise. This may be an absolute URI or not.
         */
        public ?string $systemId;
        /**
         * For unparsed entities, the name of the notation for the entity. For parsed entities, this is null.
         */
        public ?string $notationName;
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMEntityReference.
     */
    class EntityReference extends \Dom\Node {}
    /**
     * This is the modern, spec-compliant equivalent of DOMProcessingInstruction.
     */
    class ProcessingInstruction extends \Dom\CharacterData
    {
        /**
         * A string representing to what application the data is intended for.
         */
        public string $target;
    }
    /**
     * This is the modern, spec-compliant equivalent of DOMXPath.
     */
    final class XPath
    {
        /**
         * The document that is linked to this object.
         */
        public \Dom\Document $document;
        /**
         * When set to true, namespaces in the node are registered.
         */
        public bool $registerNodeNamespaces;
        /**
         * Creates an XPath evaluator for a document.
         */
        public function __construct(\Dom\Document $document, bool $registerNodeNS = true) {}
        /**
         * Evaluates the given XPath expression and returns a typed result if possible
         */
        public function evaluate(string $expression, ?\Dom\Node $contextNode = null, bool $registerNodeNS = true): \Dom\NodeList|string|float|bool|null {}
        /**
         * Evaluates the given XPath expression
         */
        public function query(string $expression, ?\Dom\Node $contextNode = null, bool $registerNodeNS = true): \Dom\NodeList {}
        /**
         * Registers a prefix for a namespace, for use in the expressions evaluated.
         */
        public function registerNamespace(string $prefix, string $namespace): bool {}
        /**
         * Register PHP functions as XPath functions
         */
        public function registerPhpFunctions(array|string|null $restrict = null): void {}
        /**
         * Register a PHP functions as namespaced XPath function
         */
        public function registerPhpFunctionNS(string $namespaceURI, string $name, callable $callable): void {}
        /**
         * Quotes a string for use in an XPath expression
         */
        public static function quote(string $str): string {}
    }
    /**
     * Represents a set of tokens in an attribute (e.g. class names).
     */
    final class TokenList implements \IteratorAggregate, \Countable
    {
        /**
         * The number of tokens.
         */
        public int $length;
        /**
         * The value of the attribute linked to this object.
         */
        public string $value;
        /**
         * Not created with new: the classList property of an element is one.
         */
        private function __construct() {}
        /**
         * Returns a token from the list
         *
         * @param int $index The token index.
         * @return ?string Returns the token at $index or null when the index is out of bounds.
         */
        public function item(int $index): ?string {}
        /**
         * Returns whether the list contains a given token
         *
         * @param string $token The token.
         * @return bool Returns true if the list contains $token, false otherwise.
         */
        public function contains(string $token): bool {}
        /**
         * Adds the given tokens to the list
         *
         * @param string ...$tokens The tokens to add.
         */
        public function add(string ...$tokens): void {}
        /**
         * Removes the given tokens from the list
         *
         * @param string ...$tokens The tokens to remove.
         */
        public function remove(string ...$tokens): void {}
        /**
         * Toggles the presence of a token in the list
         *
         * @param string $token The token to toggle.
         * @param ?bool $force If $force is provided, setting it to true will add the token, and setting it to false will remove the token.
         * @return bool Returns true if the token is in the list after the call, false otherwise.
         */
        public function toggle(string $token, ?bool $force = null): bool {}
        /**
         * Replaces a token in the list with another one
         *
         * @param string $token The token to replace.
         * @param string $newToken The new token.
         * @return bool Returns true if $token was in the list, false otherwise.
         */
        public function replace(string $token, string $newToken): bool {}
        /**
         * Returns whether the given token is supported
         *
         * @param string $token The token.
         * @return bool Returns true on success or false on failure.
         */
        public function supports(string $token): bool {}
        /**
         * Returns the number of tokens in the list
         *
         * @return int The number of tokens in the list.
         */
        public function count(): int {}
        /**
         * Returns an iterator over the token list
         *
         * @return \Iterator An iterator over the token list.
         */
        public function getIterator(): \Iterator {}
    }
}
