<?php

// Declarations of PHP's `xmlwriter` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Create new xmlwriter using source uri for output
     *
     * @param string $uri The URI of the resource for the output.
     * @return \XMLWriter|false Object-oriented style: Returns true on success or false on failure.
     */
    function xmlwriter_open_uri(string $uri): \XMLWriter|false {}
    /**
     * Create new xmlwriter using memory for string output
     *
     * @return \XMLWriter|false Object-oriented style: Returns true on success or false on failure.
     */
    function xmlwriter_open_memory(): \XMLWriter|false {}
    /**
     * Toggle indentation on/off
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param bool $enable Whether indentation is enabled.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_set_indent(\XMLWriter $writer, bool $enable): bool {}
    /**
     * Set string used for indenting
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $indentation The indentation string.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_set_indent_string(\XMLWriter $writer, string $indentation): bool {}
    /**
     * Create start comment
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_comment(\XMLWriter $writer): bool {}
    /**
     * Create end comment
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_comment(\XMLWriter $writer): bool {}
    /**
     * Create start attribute
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The attribute name.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_attribute(\XMLWriter $writer, string $name): bool {}
    /**
     * End attribute
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_attribute(\XMLWriter $writer): bool {}
    /**
     * Write full attribute
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The name of the attribute.
     * @param string $value The value of the attribute.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_attribute(\XMLWriter $writer, string $name, string $value): bool {}
    /**
     * Create start namespaced attribute
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param ?string $prefix The namespace prefix.
     * @param string $name The attribute name.
     * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_attribute_ns(\XMLWriter $writer, ?string $prefix, string $name, ?string $namespace): bool {}
    /**
     * Write full namespaced attribute
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param ?string $prefix The namespace prefix. If $prefix is null, the namespace will be omitted.
     * @param string $name The attribute name.
     * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
     * @param string $value The attribute value.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_attribute_ns(\XMLWriter $writer, ?string $prefix, string $name, ?string $namespace, string $value): bool {}
    /**
     * Create start element tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The element name.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_element(\XMLWriter $writer, string $name): bool {}
    /**
     * End current element
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_element(\XMLWriter $writer): bool {}
    /**
     * End current element
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_full_end_element(\XMLWriter $writer): bool {}
    /**
     * Create start namespaced element tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param ?string $prefix The namespace prefix. If $prefix is null, the namespace will be omitted.
     * @param string $name The element name.
     * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_element_ns(\XMLWriter $writer, ?string $prefix, string $name, ?string $namespace): bool {}
    /**
     * Write full element tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The element name.
     * @param ?string $content The element contents.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_element(\XMLWriter $writer, string $name, ?string $content = null): bool {}
    /**
     * Write full namespaced element tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param ?string $prefix The namespace prefix. If $prefix is null, the namespace will be omitted.
     * @param string $name The element name.
     * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
     * @param ?string $content The element contents.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_element_ns(\XMLWriter $writer, ?string $prefix, string $name, ?string $namespace, ?string $content = null): bool {}
    /**
     * Create start PI tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $target The target of the processing instruction.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_pi(\XMLWriter $writer, string $target): bool {}
    /**
     * End current PI
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_pi(\XMLWriter $writer): bool {}
    /**
     * Writes a PI
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $target The target of the processing instruction.
     * @param string $content The content of the processing instruction.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_pi(\XMLWriter $writer, string $target, string $content): bool {}
    /**
     * Create start CDATA tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_cdata(\XMLWriter $writer): bool {}
    /**
     * End current CDATA
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_cdata(\XMLWriter $writer): bool {}
    /**
     * Write full CDATA tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $content The contents of the CDATA.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_cdata(\XMLWriter $writer, string $content): bool {}
    /**
     * Write text
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $content The contents of the text. The characters <, >, & and " are written as entity references (i.e. &lt;, &gt;, &amp; and &quot;, respectively). All other characters including ' are written literally. To write the special XML characters literally, or to write literal entity references, xmlwriter_write_raw() has to be used.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_text(\XMLWriter $writer, string $content): bool {}
    /**
     * Write a raw XML text
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $content The text string to write.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_raw(\XMLWriter $writer, string $content): bool {}
    /**
     * Create document tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param ?string $version The version number of the document as part of the XML declaration.
     * @param ?string $encoding The encoding of the document as part of the XML declaration.
     * @param ?string $standalone yes or no.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_document(\XMLWriter $writer, ?string $version = '1.0', ?string $encoding = null, ?string $standalone = null): bool {}
    /**
     * End current document
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_document(\XMLWriter $writer): bool {}
    /**
     * Write full comment tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $content The contents of the comment.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_comment(\XMLWriter $writer, string $content): bool {}
    /**
     * Create start DTD tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $qualifiedName The qualified name of the document type to create.
     * @param ?string $publicId The external subset public identifier.
     * @param ?string $systemId The external subset system identifier.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_dtd(\XMLWriter $writer, string $qualifiedName, ?string $publicId = null, ?string $systemId = null): bool {}
    /**
     * End current DTD
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_dtd(\XMLWriter $writer): bool {}
    /**
     * Write full DTD tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The DTD name.
     * @param ?string $publicId The external subset public identifier.
     * @param ?string $systemId The external subset system identifier.
     * @param ?string $content The content of the DTD.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_dtd(\XMLWriter $writer, string $name, ?string $publicId = null, ?string $systemId = null, ?string $content = null): bool {}
    /**
     * Create start DTD element
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $qualifiedName The qualified name of the document type to create.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_dtd_element(\XMLWriter $writer, string $qualifiedName): bool {}
    /**
     * End current DTD element
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_dtd_element(\XMLWriter $writer): bool {}
    /**
     * Write full DTD element tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The name of the DTD element.
     * @param string $content The content of the element.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_dtd_element(\XMLWriter $writer, string $name, string $content): bool {}
    /**
     * Create start DTD AttList
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The attribute list name.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_dtd_attlist(\XMLWriter $writer, string $name): bool {}
    /**
     * End current DTD AttList
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_dtd_attlist(\XMLWriter $writer): bool {}
    /**
     * Write full DTD AttList tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The name of the DTD attribute list.
     * @param string $content The content of the DTD attribute list.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_dtd_attlist(\XMLWriter $writer, string $name, string $content): bool {}
    /**
     * Create start DTD Entity
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The name of the entity.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_start_dtd_entity(\XMLWriter $writer, string $name, bool $isParam): bool {}
    /**
     * End current DTD Entity
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_end_dtd_entity(\XMLWriter $writer): bool {}
    /**
     * Write full DTD Entity tag
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param string $name The name of the entity.
     * @param string $content The content of the entity.
     * @return bool Returns true on success or false on failure.
     */
    function xmlwriter_write_dtd_entity(\XMLWriter $writer, string $name, string $content, bool $isParam = false, ?string $publicId = null, ?string $systemId = null, ?string $notationData = null): bool {}
    /**
     * Returns current buffer
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param bool $flush Whether to flush the output buffer or not. Default is true.
     * @return string Returns the current buffer as a string.
     */
    function xmlwriter_output_memory(\XMLWriter $writer, bool $flush = true): string {}
    /**
     * Flush current buffer
     *
     * @param \XMLWriter $writer Only for procedural calls. The XMLWriter instance that is being modified. This object is returned from a call to xmlwriter_open_uri() or xmlwriter_open_memory().
     * @param bool $empty Whether to empty the buffer or not. Default is true.
     * @return string|int If you opened the writer in memory, this function returns the generated XML buffer, Else, if using URI, this function will write the buffer and return the number of written bytes.
     */
    function xmlwriter_flush(\XMLWriter $writer, bool $empty = true): string|int {}
    /**
     * Writes XML to a file, a stream or memory, one piece after another and forward only.
     */
    class XMLWriter
    {
        /**
         * Create new xmlwriter using source uri for output
         *
         * @param string $uri The URI of the resource for the output.
         * @return bool Object-oriented style: Returns true on success or false on failure.
         */
        public function openUri(string $uri): bool {}
        /**
         * Create new XMLWriter using a URI for output
         *
         * @return static Returns an XMLWriter.
         */
        public static function toUri(string $uri): static {}
        /**
         * Create new xmlwriter using memory for string output
         *
         * @return bool Object-oriented style: Returns true on success or false on failure.
         */
        public function openMemory(): bool {}
        /**
         * Create new XMLWriter using memory for string output
         *
         * @return static Returns an XMLWriter.
         */
        public static function toMemory(): static {}
        /**
         * Create new XMLWriter using a stream for output
         *
         * @param mixed $stream The stream to use for output.
         * @return static Returns an XMLWriter.
         */
        public static function toStream($stream): static {}
        /**
         * Toggle indentation on/off
         *
         * @param bool $enable Whether indentation is enabled.
         * @return bool Returns true on success or false on failure.
         */
        public function setIndent(bool $enable): bool {}
        /**
         * Set string used for indenting
         *
         * @param string $indentation The indentation string.
         * @return bool Returns true on success or false on failure.
         */
        public function setIndentString(string $indentation): bool {}
        /**
         * Create start comment
         *
         * @return bool Returns true on success or false on failure.
         */
        public function startComment(): bool {}
        /**
         * Create end comment
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endComment(): bool {}
        /**
         * Create start attribute
         *
         * @param string $name The attribute name.
         * @return bool Returns true on success or false on failure.
         */
        public function startAttribute(string $name): bool {}
        /**
         * End attribute
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endAttribute(): bool {}
        /**
         * Write full attribute
         *
         * @param string $name The name of the attribute.
         * @param string $value The value of the attribute.
         * @return bool Returns true on success or false on failure.
         */
        public function writeAttribute(string $name, string $value): bool {}
        /**
         * Create start namespaced attribute
         *
         * @param ?string $prefix The namespace prefix.
         * @param string $name The attribute name.
         * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
         * @return bool Returns true on success or false on failure.
         */
        public function startAttributeNs(?string $prefix, string $name, ?string $namespace): bool {}
        /**
         * Write full namespaced attribute
         *
         * @param ?string $prefix The namespace prefix. If $prefix is null, the namespace will be omitted.
         * @param string $name The attribute name.
         * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
         * @param string $value The attribute value.
         * @return bool Returns true on success or false on failure.
         */
        public function writeAttributeNs(?string $prefix, string $name, ?string $namespace, string $value): bool {}
        /**
         * Create start element tag
         *
         * @param string $name The element name.
         * @return bool Returns true on success or false on failure.
         */
        public function startElement(string $name): bool {}
        /**
         * End current element
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endElement(): bool {}
        /**
         * End current element
         *
         * @return bool Returns true on success or false on failure.
         */
        public function fullEndElement(): bool {}
        /**
         * Create start namespaced element tag
         *
         * @param ?string $prefix The namespace prefix. If $prefix is null, the namespace will be omitted.
         * @param string $name The element name.
         * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
         * @return bool Returns true on success or false on failure.
         */
        public function startElementNs(?string $prefix, string $name, ?string $namespace): bool {}
        /**
         * Write full element tag
         *
         * @param string $name The element name.
         * @param ?string $content The element contents.
         * @return bool Returns true on success or false on failure.
         */
        public function writeElement(string $name, ?string $content = null): bool {}
        /**
         * Write full namespaced element tag
         *
         * @param ?string $prefix The namespace prefix. If $prefix is null, the namespace will be omitted.
         * @param string $name The element name.
         * @param ?string $namespace The namespace URI. If $namespace is null, the namespace declaration will be omitted.
         * @param ?string $content The element contents.
         * @return bool Returns true on success or false on failure.
         */
        public function writeElementNs(?string $prefix, string $name, ?string $namespace, ?string $content = null): bool {}
        /**
         * Create start PI tag
         *
         * @param string $target The target of the processing instruction.
         * @return bool Returns true on success or false on failure.
         */
        public function startPi(string $target): bool {}
        /**
         * End current PI
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endPi(): bool {}
        /**
         * Writes a PI
         *
         * @param string $target The target of the processing instruction.
         * @param string $content The content of the processing instruction.
         * @return bool Returns true on success or false on failure.
         */
        public function writePi(string $target, string $content): bool {}
        /**
         * Create start CDATA tag
         *
         * @return bool Returns true on success or false on failure.
         */
        public function startCdata(): bool {}
        /**
         * End current CDATA
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endCdata(): bool {}
        /**
         * Write full CDATA tag
         *
         * @param string $content The contents of the CDATA.
         * @return bool Returns true on success or false on failure.
         */
        public function writeCdata(string $content): bool {}
        /**
         * Write text
         *
         * @param string $content The contents of the text. The characters <, >, & and " are written as entity references (i.e. &lt;, &gt;, &amp; and &quot;, respectively). All other characters including ' are written literally. To write the special XML characters literally, or to write literal entity references, xmlwriter_write_raw() has to be used.
         * @return bool Returns true on success or false on failure.
         */
        public function text(string $content): bool {}
        /**
         * Write a raw XML text
         *
         * @param string $content The text string to write.
         * @return bool Returns true on success or false on failure.
         */
        public function writeRaw(string $content): bool {}
        /**
         * Create document tag
         *
         * @param ?string $version The version number of the document as part of the XML declaration.
         * @param ?string $encoding The encoding of the document as part of the XML declaration.
         * @param ?string $standalone yes or no.
         * @return bool Returns true on success or false on failure.
         */
        public function startDocument(?string $version = '1.0', ?string $encoding = null, ?string $standalone = null): bool {}
        /**
         * End current document
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endDocument(): bool {}
        /**
         * Write full comment tag
         *
         * @param string $content The contents of the comment.
         * @return bool Returns true on success or false on failure.
         */
        public function writeComment(string $content): bool {}
        /**
         * Create start DTD tag
         *
         * @param string $qualifiedName The qualified name of the document type to create.
         * @param ?string $publicId The external subset public identifier.
         * @param ?string $systemId The external subset system identifier.
         * @return bool Returns true on success or false on failure.
         */
        public function startDtd(string $qualifiedName, ?string $publicId = null, ?string $systemId = null): bool {}
        /**
         * End current DTD
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endDtd(): bool {}
        /**
         * Write full DTD tag
         *
         * @param string $name The DTD name.
         * @param ?string $publicId The external subset public identifier.
         * @param ?string $systemId The external subset system identifier.
         * @param ?string $content The content of the DTD.
         * @return bool Returns true on success or false on failure.
         */
        public function writeDtd(string $name, ?string $publicId = null, ?string $systemId = null, ?string $content = null): bool {}
        /**
         * Create start DTD element
         *
         * @param string $qualifiedName The qualified name of the document type to create.
         * @return bool Returns true on success or false on failure.
         */
        public function startDtdElement(string $qualifiedName): bool {}
        /**
         * End current DTD element
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endDtdElement(): bool {}
        /**
         * Write full DTD element tag
         *
         * @param string $name The name of the DTD element.
         * @param string $content The content of the element.
         * @return bool Returns true on success or false on failure.
         */
        public function writeDtdElement(string $name, string $content): bool {}
        /**
         * Create start DTD AttList
         *
         * @param string $name The attribute list name.
         * @return bool Returns true on success or false on failure.
         */
        public function startDtdAttlist(string $name): bool {}
        /**
         * End current DTD AttList
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endDtdAttlist(): bool {}
        /**
         * Write full DTD AttList tag
         *
         * @param string $name The name of the DTD attribute list.
         * @param string $content The content of the DTD attribute list.
         * @return bool Returns true on success or false on failure.
         */
        public function writeDtdAttlist(string $name, string $content): bool {}
        /**
         * Create start DTD Entity
         *
         * @param string $name The name of the entity.
         * @return bool Returns true on success or false on failure.
         */
        public function startDtdEntity(string $name, bool $isParam): bool {}
        /**
         * End current DTD Entity
         *
         * @return bool Returns true on success or false on failure.
         */
        public function endDtdEntity(): bool {}
        /**
         * Write full DTD Entity tag
         *
         * @param string $name The name of the entity.
         * @param string $content The content of the entity.
         * @return bool Returns true on success or false on failure.
         */
        public function writeDtdEntity(string $name, string $content, bool $isParam = false, ?string $publicId = null, ?string $systemId = null, ?string $notationData = null): bool {}
        /**
         * Returns current buffer
         *
         * @param bool $flush Whether to flush the output buffer or not. Default is true.
         * @return string Returns the current buffer as a string.
         */
        public function outputMemory(bool $flush = true): string {}
        /**
         * Flush current buffer
         *
         * @param bool $empty Whether to empty the buffer or not. Default is true.
         * @return string|int If you opened the writer in memory, this function returns the generated XML buffer, Else, if using URI, this function will write the buffer and return the number of written bytes.
         */
        public function flush(bool $empty = true): string|int {}
    }
}
