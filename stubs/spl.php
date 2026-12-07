<?php

// Declarations of PHP's `spl` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Return the interfaces which are implemented by the given class or interface
     *
     * @param mixed $object_or_class An object (class instance) or a string (class or interface name).
     * @param bool $autoload Whether to autoload if not already loaded.
     * @return array|false An array on success, or false when the given class doesn't exist.
     */
    function class_implements($object_or_class, bool $autoload = true): array|false {}
    /**
     * Return the parent classes of the given class
     *
     * @param mixed $object_or_class An object (class instance) or a string (class name).
     * @param bool $autoload Whether to autoload if not already loaded.
     * @return array|false An array on success, or false when the given class doesn't exist.
     */
    function class_parents($object_or_class, bool $autoload = true): array|false {}
    /**
     * Return the traits used by the given class
     *
     * @param mixed $object_or_class An object (class instance) or a string (class name).
     * @param bool $autoload Whether to autoload if not already loaded.
     * @return array|false An array on success, or false when the given class doesn't exist.
     */
    function class_uses($object_or_class, bool $autoload = true): array|false {}
    /**
     * Default implementation for __autoload()
     *
     * @param string $class The name of the class being instantiated. When calling the function, the name of the class with the namespace is passed to the parameter. The $class will not contain the leading backslash of a fully-qualified identifier.
     * @param ?string $file_extensions By default it checks all include_paths to contain filenames built up by the lowercase class name appended by the filename extensions .inc and .php.
     */
    function spl_autoload(string $class, ?string $file_extensions = null): void {}
    /**
     * Try all registered __autoload() functions to load the requested class
     *
     * @param string $class The class name being searched.
     */
    function spl_autoload_call(string $class): void {}
    /**
     * Register and return default file extensions for spl_autoload
     *
     * @param ?string $file_extensions If null, it simply returns the current list of extensions each separated by comma. To modify the list of file extensions, simply invoke the functions with the new list of file extensions to use in a single string with each extensions separated by comma.
     * @return string A comma delimited list of default file extensions for spl_autoload().
     */
    function spl_autoload_extensions(?string $file_extensions = null): string {}
    /**
     * Return all registered __autoload() functions
     *
     * @return array An array of all registered __autoload functions. If no function is registered, or the autoload queue is not activated, then the return value will be an empty array.
     */
    function spl_autoload_functions(): array {}
    /**
     * Register given function as __autoload() implementation
     *
     * @param ?callable $callback The autoload function being registered. If null, then the default implementation of spl_autoload() will be registered.
     * @param bool $throw This parameter specifies whether spl_autoload_register() should throw exceptions when the $callback cannot be registered.
     * @param bool $prepend If true, spl_autoload_register() will prepend the autoloader on the autoload queue instead of appending it.
     * @return bool Returns true on success or false on failure.
     */
    function spl_autoload_register(?callable $callback = null, bool $throw = true, bool $prepend = false): bool {}
    /**
     * Unregister given function as __autoload() implementation
     *
     * @param callable $callback The autoload function being unregistered.
     * @return bool Returns true on success or false on failure.
     */
    function spl_autoload_unregister(callable $callback): bool {}
    /**
     * Return available SPL classes
     *
     * @return array Returns an array containing the currently available SPL classes.
     */
    function spl_classes(): array {}
    /**
     * Return hash id for given object
     *
     * @param object $object Any object.
     * @return string A string that is unique for each currently existing object and is always the same for each object.
     */
    function spl_object_hash(object $object): string {}
    /**
     * Return the integer object handle for given object
     *
     * @param object $object Any object.
     * @return int An integer identifier that is unique for each currently existing object and is always the same for each object.
     */
    function spl_object_id(object $object): int {}
    /**
     * Call a function for every element in an iterator
     *
     * @param \Traversable $iterator The iterator object to iterate over.
     * @param callable $callback The callback function to call on every element. This function only receives the given $args, so it is nullary by default. If count($args) === 3, for instance, the callback function is ternary.
     * @param ?array $args An array of arguments; each element of $args is passed to the callback $callback as separate argument.
     * @return int Returns the iteration count.
     */
    function iterator_apply(\Traversable $iterator, callable $callback, ?array $args = null): int {}
    /**
     * Count the elements in an iterator
     *
     * @param \Traversable|array $iterator The iterator being counted.
     * @return int The number of elements in $iterator.
     */
    function iterator_count(\Traversable|array $iterator): int {}
    /**
     * Copy the iterator into an array
     *
     * @param \Traversable|array $iterator The iterator being copied.
     * @param bool $preserve_keys Whether to use the iterator element keys as index.
     * @return array An array containing the elements of the $iterator.
     */
    function iterator_to_array(\Traversable|array $iterator, bool $preserve_keys = true): array {}
    /**
     * Classes implementing RecursiveIterator can be used to iterate over iterators recursively.
     */
    interface RecursiveIterator extends \Iterator
    {
        /**
         * Returns if an iterator can be created for the current entry
         *
         * @return bool Returns true if the current entry can be iterated over, otherwise returns false.
         */
        public function hasChildren(): bool;
        /**
         * Returns an iterator for the current entry
         *
         * @return ?\RecursiveIterator Returns an iterator for the current entry if it exists, or null otherwise.
         */
        public function getChildren(): ?\RecursiveIterator;
    }
    /**
     * Classes implementing OuterIterator can be used to iterate over iterators.
     */
    interface OuterIterator extends \Iterator
    {
        /**
         * Returns the inner iterator for the current entry
         *
         * @return ?\Iterator Returns the inner iterator for the current entry if it exists, or null otherwise.
         */
        public function getInnerIterator(): ?\Iterator;
    }
    /**
     * The Seekable iterator.
     */
    interface SeekableIterator extends \Iterator
    {
        /**
         * Seeks to a position
         *
         * @param int $offset The position to seek to.
         */
        public function seek(int $offset): void;
    }
    /**
     * The SplObserver interface is used alongside SplSubject to implement the Observer Design Pattern.
     */
    interface SplObserver
    {
        /**
         * Receive update from subject
         *
         * @param \SplSubject $subject The SplSubject notifying the observer of an update.
         */
        public function update(\SplSubject $subject): void;
    }
    /**
     * The SplSubject interface is used alongside SplObserver to implement the Observer Design Pattern.
     */
    interface SplSubject
    {
        /**
         * Attach an SplObserver
         *
         * @param \SplObserver $observer The SplObserver to attach.
         */
        public function attach(\SplObserver $observer): void;
        /**
         * Detach an observer
         *
         * @param \SplObserver $observer The SplObserver to detach.
         */
        public function detach(\SplObserver $observer): void;
        /**
         * Notify an observer
         */
        public function notify(): void;
    }
    /**
     * Exception that represents error in the program logic. This kind of exception should lead directly to a fix in your code.
     */
    class LogicException extends \Exception {}
    /**
     * Exception thrown if a callback refers to an undefined function or if some arguments are missing.
     */
    class BadFunctionCallException extends \LogicException {}
    /**
     * Exception thrown if a callback refers to an undefined method or if some arguments are missing.
     */
    class BadMethodCallException extends \BadFunctionCallException {}
    /**
     * Exception thrown if a value does not adhere to a defined valid data domain.
     */
    class DomainException extends \LogicException {}
    /**
     * Exception thrown if an argument is not of the expected type.
     */
    class InvalidArgumentException extends \LogicException {}
    /**
     * Exception thrown if a length is invalid.
     */
    class LengthException extends \LogicException {}
    /**
     * Exception thrown when an illegal index was requested. This represents errors that should be detected at compile time.
     */
    class OutOfRangeException extends \LogicException {}
    /**
     * Exception thrown if an error which can only be found on runtime occurs.
     */
    class RuntimeException extends \Exception {}
    /**
     * Exception thrown if a value is not a valid key. This represents errors that cannot be detected at compile time.
     */
    class OutOfBoundsException extends \RuntimeException {}
    /**
     * Exception thrown when adding an element to a full container.
     */
    class OverflowException extends \RuntimeException {}
    /**
     * Exception thrown to indicate range errors during program execution. Normally this means there was an arithmetic error other than under/overflow. This is the runtime version of DomainException.
     */
    class RangeException extends \RuntimeException {}
    /**
     * Exception thrown when performing an invalid operation on an empty container, such as removing an element.
     */
    class UnderflowException extends \RuntimeException {}
    /**
     * Exception thrown if a value does not match with a set of values. Typically this happens when a function calls another function and expects the return value to be of a certain type or value not including arithmetic or buffer related errors.
     */
    class UnexpectedValueException extends \RuntimeException {}
    /**
     * Can be used to iterate through recursive iterators.
     */
    class RecursiveIteratorIterator implements \OuterIterator
    {
        /**
         * The default. Lists only leaves in iteration.
         */
        public const int LEAVES_ONLY = 0;
        /**
         * Lists leaves and parents in iteration with parents coming first.
         */
        public const int SELF_FIRST = 1;
        /**
         * Lists leaves and parents in iteration with leaves coming first.
         */
        public const int CHILD_FIRST = 2;
        /**
         * Ignores an exception thrown while getting the children of an element, and moves on to the next element.
         */
        public const int CATCH_GET_CHILD = 16;
        /**
         * Construct a RecursiveIteratorIterator
         *
         * @param \Traversable $iterator The iterator being constructed from. Either a RecursiveIterator or IteratorAggregate.
         * @param int $mode Optional mode. Possible values are
         * @param int $flags Optional flag. Possible values are RecursiveIteratorIterator::CATCH_GET_CHILD which will then ignore exceptions thrown in calls to RecursiveIteratorIterator::callGetChildren().
         */
        public function __construct(\Traversable $iterator, int $mode = \RecursiveIteratorIterator::LEAVES_ONLY, int $flags = 0) {}
        /**
         * Rewind the iterator to the first element of the top level inner iterator
         */
        public function rewind(): void {}
        /**
         * Check whether the current position is valid
         *
         * @return bool true if the current position is valid, otherwise false
         */
        public function valid(): bool {}
        /**
         * Access the current key
         *
         * @return mixed The current key.
         */
        public function key(): mixed {}
        /**
         * Access the current element value
         *
         * @return mixed The current elements value.
         */
        public function current(): mixed {}
        /**
         * Move forward to the next element
         */
        public function next(): void {}
        /**
         * Get the current depth of the recursive iteration
         *
         * @return int The current depth of the recursive iteration.
         */
        public function getDepth(): int {}
        /**
         * The current active sub iterator
         *
         * @return ?\RecursiveIterator The current active sub iterator on success; null on failure.
         */
        public function getSubIterator(?int $level = null): ?\RecursiveIterator {}
        /**
         * Get inner iterator
         *
         * @return \RecursiveIterator The current active sub iterator.
         */
        public function getInnerIterator(): \RecursiveIterator {}
        /**
         * Begin Iteration
         */
        public function beginIteration(): void {}
        /**
         * End Iteration
         */
        public function endIteration(): void {}
        /**
         * Has children
         *
         * @return bool Returns whether the element has children.
         */
        public function callHasChildren(): bool {}
        /**
         * Get children
         *
         * @return ?\RecursiveIterator A RecursiveIterator() on success, or null on failure.
         */
        public function callGetChildren(): ?\RecursiveIterator {}
        /**
         * Begin children
         */
        public function beginChildren(): void {}
        /**
         * End children
         */
        public function endChildren(): void {}
        /**
         * Next element
         */
        public function nextElement(): void {}
        /**
         * Set max depth
         *
         * @param int $maxDepth The maximum allowed depth. -1 is used for any depth.
         */
        public function setMaxDepth(int $maxDepth = -1): void {}
        /**
         * Get max depth
         *
         * @return int|false The maximum accepted depth, or false if any depth is allowed.
         */
        public function getMaxDepth(): int|false {}
    }
    /**
     * This iterator wrapper allows the conversion of anything that is Traversable into an Iterator. It is important to understand that most classes that do not implement Iterators have reasons as most likely they do not allow the full Iterator feature set. If so, techniques should be provided to prevent misuse, otherwise expect exceptions or fatal errors.
     */
    class IteratorIterator implements \OuterIterator
    {
        /**
         * Create an iterator from anything that is traversable
         *
         * @param \Traversable $iterator The traversable iterator.
         * @param ?string $class The class name to use for the inner iterator. It allows to specify a different iterator class to wrap the provided iterator. By default, it will use the IteratorIterator class itself.
         */
        public function __construct(\Traversable $iterator, ?string $class = null) {}
        /**
         * Get the inner iterator
         *
         * @return ?\Iterator The inner iterator as passed to IteratorIterator::__construct(), or null when there is no inner iterator.
         */
        public function getInnerIterator(): ?\Iterator {}
        /**
         * Rewind to the first element
         */
        public function rewind(): void {}
        /**
         * Checks if the current element is valid
         *
         * @return bool Returns true if the current element is valid, otherwise false
         */
        public function valid(): bool {}
        /**
         * Get the key of the current element
         *
         * @return mixed The key of the current element.
         */
        public function key(): mixed {}
        /**
         * Get the current value
         *
         * @return mixed The value of the current element.
         */
        public function current(): mixed {}
        /**
         * Forward to the next element
         */
        public function next(): void {}
    }
    /**
     * This abstract iterator filters out unwanted values. This class should be extended to implement custom iterator filters. The FilterIterator::accept() must be implemented in the subclass.
     */
    abstract class FilterIterator extends \IteratorIterator
    {
        /**
         * Check whether the current element of the iterator is acceptable
         *
         * @return bool true if the current element is acceptable, otherwise false.
         */
        abstract public function accept(): bool;
        /**
         * Construct a filterIterator
         *
         * @param \Iterator $iterator The iterator that is being filtered.
         */
        public function __construct(\Iterator $iterator) {}
        /**
         * Rewind the iterator
         */
        public function rewind(): void {}
        /**
         * Move the iterator forward
         */
        public function next(): void {}
    }
    /**
     * This abstract iterator filters out unwanted values for a RecursiveIterator. This class should be extended to implement custom filters. The RecursiveFilterIterator::accept() must be implemented in the subclass.
     */
    abstract class RecursiveFilterIterator extends \FilterIterator implements \RecursiveIterator
    {
        /**
         * Create a RecursiveFilterIterator from a RecursiveIterator
         *
         * @param \RecursiveIterator $iterator The RecursiveIterator to be filtered.
         */
        public function __construct(\RecursiveIterator $iterator) {}
        /**
         * Check whether the inner iterator's current element has children
         *
         * @return bool true if the inner iterator has children, otherwise false
         */
        public function hasChildren(): bool {}
        /**
         * Return the inner iterator's children contained in a RecursiveFilterIterator
         *
         * @return ?\RecursiveFilterIterator Returns a RecursiveFilterIterator containing the inner iterator's children.
         */
        public function getChildren(): ?\RecursiveFilterIterator {}
    }
    /**
     * Filters an iterator with a callback, keeping the elements for which the callback returns true.
     */
    class CallbackFilterIterator extends \FilterIterator
    {
        /**
         * Create a filtered iterator from another iterator
         *
         * @param \Iterator $iterator The iterator to be filtered.
         * @param callable $callback The callback, which should return true to accept the current item or false otherwise. See Examples.
         */
        public function __construct(\Iterator $iterator, callable $callback) {}
        /**
         * Calls the callback with the current value, the current key and the inner iterator as arguments
         *
         * @return bool Returns true to accept the current item, or false otherwise.
         */
        public function accept(): bool {}
    }
    /**
     * Filters a recursive iterator with a callback, keeping the elements for which the callback returns true.
     */
    class RecursiveCallbackFilterIterator extends \CallbackFilterIterator implements \RecursiveIterator
    {
        /**
         * Create a RecursiveCallbackFilterIterator from a RecursiveIterator
         *
         * @param \RecursiveIterator $iterator The recursive iterator to be filtered.
         * @param callable $callback The callback, which should return true to accept the current item or false otherwise. See Examples.
         */
        public function __construct(\RecursiveIterator $iterator, callable $callback) {}
        /**
         * Check whether the inner iterator's current element has children
         *
         * @return bool Returns true if the current element has children, false otherwise.
         */
        public function hasChildren(): bool {}
        /**
         * Return the inner iterator's children contained in a RecursiveCallbackFilterIterator
         *
         * @return \RecursiveCallbackFilterIterator Returns a RecursiveCallbackFilterIterator containing the children.
         */
        public function getChildren(): \RecursiveCallbackFilterIterator {}
    }
    /**
     * This extended FilterIterator allows a recursive iteration using RecursiveIteratorIterator that only shows those elements which have children.
     */
    class ParentIterator extends \RecursiveFilterIterator
    {
        /**
         * Constructs a ParentIterator
         *
         * @param \RecursiveIterator $iterator The iterator being constructed upon.
         */
        public function __construct(\RecursiveIterator $iterator) {}
        /**
         * Determines acceptability
         *
         * @return bool true if the current element is acceptable, otherwise false.
         */
        public function accept(): bool {}
    }
    /**
     * The LimitIterator class allows iteration over a limited subset of items in an Iterator.
     */
    class LimitIterator extends \IteratorIterator
    {
        /**
         * Construct a LimitIterator
         *
         * @param \Iterator $iterator The Iterator to limit.
         * @param int $offset Optional offset of the limit.
         * @param int $limit Optional count of the limit.
         */
        public function __construct(\Iterator $iterator, int $offset = 0, int $limit = -1) {}
        /**
         * Rewind the iterator to the specified starting offset
         */
        public function rewind(): void {}
        /**
         * Check whether the current element is valid
         *
         * @return bool Returns true on success or false on failure.
         */
        public function valid(): bool {}
        /**
         * Move the iterator forward
         */
        public function next(): void {}
        /**
         * Seek to the given position
         *
         * @param int $offset The position to seek to.
         * @return int Returns the offset position after seeking.
         */
        public function seek(int $offset): int {}
        /**
         * Return the current position
         *
         * @return int The current position.
         */
        public function getPosition(): int {}
    }
    /**
     * This object supports cached iteration over another iterator.
     */
    class CachingIterator extends \IteratorIterator implements \Stringable, \ArrayAccess, \Countable
    {
        /**
         * Convert every element to string.
         */
        public const int CALL_TOSTRING = 1;
        /**
         * Don't throw exception in accessing children.
         */
        public const int CATCH_GET_CHILD = 16;
        /**
         * Use key for conversion to string.
         */
        public const int TOSTRING_USE_KEY = 2;
        /**
         * Use current for conversion to string.
         */
        public const int TOSTRING_USE_CURRENT = 4;
        /**
         * Use inner for conversion to string.
         */
        public const int TOSTRING_USE_INNER = 8;
        /**
         * Cache all read data.
         */
        public const int FULL_CACHE = 256;
        /**
         * Construct a new CachingIterator object for the iterator
         *
         * @param \Iterator $iterator The iterator to cache.
         * @param int $flags A bitmask of the CachingIterator constants.
         */
        public function __construct(\Iterator $iterator, int $flags = \CachingIterator::CALL_TOSTRING) {}
        /**
         * Rewind the iterator
         */
        public function rewind(): void {}
        /**
         * Check whether the current element is valid
         *
         * @return bool Returns true if the current element is valid, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Move the iterator forward
         */
        public function next(): void {}
        /**
         * Check whether the inner iterator has a valid next element
         *
         * @return bool Returns true if there is an element after the current one, false otherwise.
         */
        public function hasNext(): bool {}
        /**
         * Return the string representation of the current element
         *
         * @return string The string representation of the current element.
         */
        public function __toString(): string {}
        /**
         * Get flags used
         *
         * @return int Returns a bitmask of the CachingIterator constants. Use the bitwise & operator to check whether a given flag is set.
         */
        public function getFlags(): int {}
        /**
         * Set the flags for the CachingIterator object
         *
         * @param int $flags A bitmask of the CachingIterator constants. At most one of CachingIterator::CALL_TOSTRING, CachingIterator::TOSTRING_USE_KEY, CachingIterator::TOSTRING_USE_CURRENT and CachingIterator::TOSTRING_USE_INNER may be given.
         */
        public function setFlags(int $flags): void {}
        /**
         * Return an element from the cache
         *
         * @param mixed $key The key of the element to retrieve.
         * @return mixed Returns the cached element, or null if there is no element with the given $key in the cache.
         */
        public function offsetGet($key): mixed {}
        /**
         * Set an element in the cache
         *
         * @param mixed $key The key of the element to be set.
         * @param mixed $value The new value for the $key.
         */
        public function offsetSet($key, mixed $value): void {}
        /**
         * Remove an element from the cache
         *
         * @param mixed $key The key of the element to be removed.
         */
        public function offsetUnset($key): void {}
        /**
         * Check whether an element exists in the cache
         *
         * @param mixed $key The key being checked.
         * @return bool Returns true if an element is stored under $key in the cache, false otherwise.
         */
        public function offsetExists($key): bool {}
        /**
         * Retrieve the contents of the cache
         *
         * @return array An array containing the cache items.
         */
        public function getCache(): array {}
        /**
         * Return the number of elements in the cache
         *
         * @return int Returns the number of elements in the cache.
         */
        public function count(): int {}
    }
    /**
     * This object supports cached iteration over a RecursiveIterator. The children of each element are also iterated over by a RecursiveCachingIterator, created with the same flags.
     */
    class RecursiveCachingIterator extends \CachingIterator implements \RecursiveIterator
    {
        /**
         * Construct
         *
         * @param \Iterator $iterator The iterator being used. It must be a RecursiveIterator.
         * @param int $flags A bitmask of the CachingIterator constants, as for CachingIterator::__construct().
         */
        public function __construct(\Iterator $iterator, int $flags = \RecursiveCachingIterator::CALL_TOSTRING) {}
        /**
         * Check whether the current element of the inner iterator has children
         *
         * @return bool Returns true if the current element has children, false otherwise.
         */
        public function hasChildren(): bool {}
        /**
         * Return the inner iterator's children as a RecursiveCachingIterator
         *
         * @return ?\RecursiveCachingIterator The children of the current element, as a RecursiveCachingIterator; or null if the current element has no children.
         */
        public function getChildren(): ?\RecursiveCachingIterator {}
    }
    /**
     * This iterator ignores rewind operations. This allows processing an iterator in multiple partial foreach loops.
     */
    class NoRewindIterator extends \IteratorIterator
    {
        /**
         * Construct a NoRewindIterator
         *
         * @param \Iterator $iterator The iterator being used.
         */
        public function __construct(\Iterator $iterator) {}
        /**
         * Prevents the rewind operation on the inner iterator
         */
        public function rewind(): void {}
        /**
         * Validates the iterator
         *
         * @return bool Returns true on success or false on failure.
         */
        public function valid(): bool {}
        /**
         * Get the current key
         *
         * @return mixed The current key.
         */
        public function key(): mixed {}
        /**
         * Get the current value
         *
         * @return mixed The current value.
         */
        public function current(): mixed {}
        /**
         * Forward to the next element
         */
        public function next(): void {}
    }
    /**
     * An Iterator that iterates over several iterators one after the other.
     */
    class AppendIterator extends \IteratorIterator
    {
        /**
         * Constructs an AppendIterator
         */
        public function __construct() {}
        /**
         * Appends an iterator
         *
         * @param \Iterator $iterator The iterator to append.
         */
        public function append(\Iterator $iterator): void {}
        /**
         * Rewinds the Iterator
         */
        public function rewind(): void {}
        /**
         * Checks validity of the current element
         *
         * @return bool Returns true if the current iteration is valid, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Gets the current value
         *
         * @return mixed The current value if it is valid or null otherwise.
         */
        public function current(): mixed {}
        /**
         * Moves to the next element
         */
        public function next(): void {}
        /**
         * Gets an index of iterators
         *
         * @return ?int Returns the zero-based, integer index of the current inner iterator if it exists, or null otherwise.
         */
        public function getIteratorIndex(): ?int {}
        /**
         * Gets the ArrayIterator
         *
         * @return \ArrayIterator Returns an ArrayIterator containing the appended iterators.
         */
        public function getArrayIterator(): \ArrayIterator {}
    }
    /**
     * The InfiniteIterator allows one to infinitely iterate over an iterator without having to manually rewind the iterator upon reaching its end.
     */
    class InfiniteIterator extends \IteratorIterator
    {
        /**
         * Constructs an InfiniteIterator
         *
         * @param \Iterator $iterator The iterator to infinitely iterate over.
         */
        public function __construct(\Iterator $iterator) {}
        /**
         * Moves the inner Iterator forward or rewinds it
         */
        public function next(): void {}
    }
    /**
     * This iterator can be used to filter another iterator based on a regular expression.
     */
    class RegexIterator extends \FilterIterator
    {
        /**
         * Special flag: Match the entry key instead of the entry value.
         */
        public const int USE_KEY = 1;
        /**
         * Inverts the return value of RegexIterator::accept().
         */
        public const int INVERT_MATCH = 2;
        /**
         * Only execute match (filter) for the current entry (see preg_match()).
         */
        public const int MATCH = 0;
        /**
         * Return the first match for the current entry (see preg_match()).
         */
        public const int GET_MATCH = 1;
        /**
         * Return all matches for the current entry (see preg_match_all()).
         */
        public const int ALL_MATCHES = 2;
        /**
         * Returns the split values for the current entry (see preg_split()).
         */
        public const int SPLIT = 3;
        /**
         * Replace the current entry (see preg_replace(); Not fully implemented yet)
         */
        public const int REPLACE = 4;
        /**
         * The replacement text used in RegexIterator::REPLACE mode.
         */
        public ?string $replacement;
        /**
         * Create a new RegexIterator
         *
         * @param \Iterator $iterator The iterator to apply this regex filter to.
         * @param string $pattern The regular expression to match.
         * @param int $mode Operation mode, see RegexIterator::setMode() for a list of modes.
         * @param int $flags Special flags, see RegexIterator::setFlags() for a list of available flags.
         * @param int $pregFlags The regular expression flags. These flags depend on the operation mode parameter:
         */
        public function __construct(\Iterator $iterator, string $pattern, int $mode = \RegexIterator::MATCH, int $flags = 0, int $pregFlags = 0) {}
        /**
         * Get accept status
         *
         * @return bool true if a match, false otherwise.
         */
        public function accept(): bool {}
        /**
         * Returns operation mode
         *
         * @return int Returns the operation mode.
         */
        public function getMode(): int {}
        /**
         * Sets the operation mode
         *
         * @param int $mode The operation mode.
         */
        public function setMode(int $mode): void {}
        /**
         * Get flags
         *
         * @return int Returns the set flags.
         */
        public function getFlags(): int {}
        /**
         * Sets the flags
         *
         * @param int $flags The flags to set, a bitmask of class constants.
         */
        public function setFlags(int $flags): void {}
        /**
         * Returns current regular expression
         */
        public function getRegex(): string {}
        /**
         * Returns the regular expression flags
         *
         * @return int Returns a bitmask of the regular expression flags.
         */
        public function getPregFlags(): int {}
        /**
         * Sets the regular expression flags
         *
         * @param int $pregFlags The regular expression flags. See RegexIterator::__construct() for an overview of available flags.
         */
        public function setPregFlags(int $pregFlags): void {}
    }
    /**
     * This recursive iterator can filter another recursive iterator via a regular expression.
     */
    class RecursiveRegexIterator extends \RegexIterator implements \RecursiveIterator
    {
        /**
         * Creates a new RecursiveRegexIterator
         *
         * @param \RecursiveIterator $iterator The recursive iterator to apply this regex filter to.
         * @param string $pattern The regular expression to match.
         * @param int $mode Operation mode, see RegexIterator::setMode() for a list of modes.
         * @param int $flags Special flags, see RegexIterator::setFlags() for a list of available flags.
         * @param int $pregFlags The regular expression flags. These flags depend on the operation mode parameter:
         */
        public function __construct(\RecursiveIterator $iterator, string $pattern, int $mode = \RecursiveRegexIterator::MATCH, int $flags = 0, int $pregFlags = 0) {}
        /**
         * Whether the current element matches the regular expression.
         */
        public function accept(): bool {}
        /**
         * Returns whether an iterator can be obtained for the current entry
         *
         * @return bool Returns true if an iterator can be obtained for the current entry, otherwise returns false.
         */
        public function hasChildren(): bool {}
        /**
         * Returns an iterator for the current entry
         *
         * @return \RecursiveRegexIterator An iterator for the current entry, if it can be iterated over by the inner iterator.
         */
        public function getChildren(): \RecursiveRegexIterator {}
    }
    /**
     * The EmptyIterator class for an empty iterator.
     */
    class EmptyIterator implements \Iterator
    {
        /**
         * The current() method
         */
        public function current(): never {}
        /**
         * The next() method
         */
        public function next(): void {}
        /**
         * The key() method
         */
        public function key(): never {}
        /**
         * Checks whether the current element is valid
         *
         * @return false false
         */
        public function valid(): false {}
        /**
         * The rewind() method
         */
        public function rewind(): void {}
    }
    /**
     * Allows iterating over a RecursiveIterator to generate an ASCII graphic tree.
     */
    class RecursiveTreeIterator extends \RecursiveIteratorIterator
    {
        /**
         * Makes current() return the element as it is, without the prefix of the tree.
         */
        public const int BYPASS_CURRENT = 4;
        /**
         * Makes key() return the key as it is, without the prefix of the tree.
         */
        public const int BYPASS_KEY = 8;
        /**
         * The part of the prefix written first on every line. For setPrefixPart().
         */
        public const int PREFIX_LEFT = 0;
        /**
         * The part of the prefix written for a level above the element that has a further sibling. For setPrefixPart().
         */
        public const int PREFIX_MID_HAS_NEXT = 1;
        /**
         * The part of the prefix written for a level above the element that has no further sibling. For setPrefixPart().
         */
        public const int PREFIX_MID_LAST = 2;
        /**
         * The part of the prefix written at the level of the element when it has a further sibling. For setPrefixPart().
         */
        public const int PREFIX_END_HAS_NEXT = 3;
        /**
         * The part of the prefix written at the level of the element when it is the last of its siblings. For setPrefixPart().
         */
        public const int PREFIX_END_LAST = 4;
        /**
         * The part of the prefix written last, just before the element. For setPrefixPart().
         */
        public const int PREFIX_RIGHT = 5;
        /**
         * Construct a RecursiveTreeIterator
         *
         * @param \RecursiveIterator|\IteratorAggregate $iterator The RecursiveIterator or IteratorAggregate to iterate over.
         * @param int $flags Flags may be provided which will affect the behavior of some methods. A list of the flags can found under RecursiveTreeIterator predefined constants.
         * @param int $mode Flags to affect the behavior of the RecursiveIteratorIterator used internally.
         */
        public function __construct(\RecursiveIterator|\IteratorAggregate $iterator, int $flags = \RecursiveTreeIterator::BYPASS_KEY, int $cachingIteratorFlags = \CachingIterator::CATCH_GET_CHILD, int $mode = \RecursiveTreeIterator::SELF_FIRST) {}
        /**
         * Get the key of the current element
         *
         * @return mixed Returns the current key prefixed and postfixed.
         */
        public function key(): mixed {}
        /**
         * Get current element
         *
         * @return mixed Returns the current element prefixed and postfixed.
         */
        public function current(): mixed {}
        /**
         * Get the prefix
         *
         * @return string Returns the string to place in front of current element
         */
        public function getPrefix(): string {}
        /**
         * Set postfix
         */
        public function setPostfix(string $postfix): void {}
        /**
         * Set a part of the prefix
         *
         * @param int $part One of the RecursiveTreeIterator::PREFIX_* constants.
         * @param string $value The value to assign to the part of the prefix specified in $part.
         */
        public function setPrefixPart(int $part, string $value): void {}
        /**
         * Get current entry
         *
         * @return string Returns the part of the tree built for the current element.
         */
        public function getEntry(): string {}
        /**
         * Get the postfix
         *
         * @return string Returns the string to place after the current element.
         */
        public function getPostfix(): string {}
    }
    /**
     * This class allows objects to work as arrays.
     */
    class ArrayObject implements \IteratorAggregate, \ArrayAccess, \Serializable, \Countable
    {
        /**
         * Properties of the object have their normal functionality when accessed as list (var_dump(), , etc.).
         */
        public const int STD_PROP_LIST = 1;
        /**
         * Entries can be accessed as properties (read and write). The ArrayObject class uses its own logic to access properties, thus no warning or error is raised when trying to read or write dynamic properties.
         */
        public const int ARRAY_AS_PROPS = 2;
        /**
         * Construct a new array object
         *
         * @param object|array $array The $array parameter accepts an array or an object. Passing an object is deprecated as of PHP 8.5.0.
         * @param int $flags Flags to control the behaviour of the ArrayObject object. See ArrayObject::setFlags().
         * @param string $iteratorClass Specify the class that will be used for iteration of the ArrayObject object. The class must be a subtype of the ArrayIterator class.
         */
        public function __construct(object|array $array = [], int $flags = 0, string $iteratorClass = 'ArrayIterator') {}
        /**
         * Returns whether the requested index exists
         *
         * @param mixed $key The index being checked.
         * @return bool true if the requested index exists, otherwise false
         */
        public function offsetExists(mixed $key): bool {}
        /**
         * Returns the value at the specified index
         *
         * @param mixed $key The index with the value.
         * @return mixed The value at the specified index or null.
         */
        public function offsetGet(mixed $key): mixed {}
        /**
         * Sets the value at the specified index to newval
         *
         * @param mixed $key The index being set.
         * @param mixed $value The new value for the $key.
         */
        public function offsetSet(mixed $key, mixed $value): void {}
        /**
         * Unsets the value at the specified index
         *
         * @param mixed $key The index being unset.
         */
        public function offsetUnset(mixed $key): void {}
        /**
         * Appends the value
         *
         * @param mixed $value The value being appended.
         */
        public function append(mixed $value): void {}
        /**
         * Creates a copy of the ArrayObject
         *
         * @return array Returns a copy of the array. When the ArrayObject refers to an object, an array of the properties of that object will be returned.
         */
        public function getArrayCopy(): array {}
        /**
         * Get the number of public properties in the ArrayObject
         *
         * @return int The number of public properties in the ArrayObject.
         */
        public function count(): int {}
        /**
         * Gets the behavior flags
         *
         * @return int Returns the behavior flags of the ArrayObject.
         */
        public function getFlags(): int {}
        /**
         * Sets the behavior flags
         *
         * @param int $flags The new ArrayObject behavior. It takes on either a bitmask, or named constants. Using named constants is strongly encouraged to ensure compatibility for future versions.
         */
        public function setFlags(int $flags): void {}
        /**
         * Sort the entries by value
         *
         * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
         * @return true Always returns true.
         */
        public function asort(int $flags = SORT_REGULAR): true {}
        /**
         * Sort the entries by key
         *
         * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
         * @return true Always returns true.
         */
        public function ksort(int $flags = SORT_REGULAR): true {}
        /**
         * Sort the entries with a user-defined comparison function and maintain key association
         *
         * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
         * @return true Always returns true.
         */
        public function uasort(callable $callback): true {}
        /**
         * Sort the entries by keys using a user-defined comparison function
         *
         * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
         * @return true Always returns true.
         */
        public function uksort(callable $callback): true {}
        /**
         * Sort entries using a "natural order" algorithm
         *
         * @return true No value is returned.
         */
        public function natsort(): true {}
        /**
         * Sort an array using a case insensitive "natural order" algorithm
         *
         * @return true No value is returned.
         */
        public function natcasesort(): true {}
        /**
         * Unserialize an ArrayObject
         *
         * @param string $data The serialized ArrayObject.
         */
        public function unserialize(string $data): void {}
        /**
         * Serialize an ArrayObject
         *
         * @return string The serialized representation of the ArrayObject.
         */
        public function serialize(): string {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
        /**
         * Create a new iterator from an ArrayObject instance
         *
         * @return \Iterator An iterator from an ArrayObject.
         */
        public function getIterator(): \Iterator {}
        /**
         * Exchange the array for another one
         *
         * @param object|array $array The new array or object to exchange with the current array.
         * @return array Returns the old array.
         */
        public function exchangeArray(object|array $array): array {}
        /**
         * Sets the iterator classname for the ArrayObject
         *
         * @param string $iteratorClass The classname of the array iterator to use when iterating over this object.
         */
        public function setIteratorClass(string $iteratorClass): void {}
        /**
         * Gets the iterator classname for the ArrayObject
         *
         * @return string Returns the iterator class name that is used to iterate over this object.
         */
        public function getIteratorClass(): string {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
    }
    /**
     * Allows the removal of elements, and the modification of keys or values while iterating over arrays or objects.
     */
    class ArrayIterator implements \SeekableIterator, \ArrayAccess, \Serializable, \Countable
    {
        /**
         * Properties of the object have their normal functionality when accessed as list (var_dump(), , etc.).
         */
        public const int STD_PROP_LIST = 1;
        /**
         * Entries can be accessed as properties (read and write).
         */
        public const int ARRAY_AS_PROPS = 2;
        /**
         * Construct an ArrayIterator
         *
         * @param object|array $array The array or object to be iterated on. Passing an object is deprecated as of PHP 8.5.0.
         * @param int $flags Flags to control the behaviour of the ArrayIterator object. See ArrayIterator::setFlags().
         */
        public function __construct(object|array $array = [], int $flags = 0) {}
        /**
         * Check if offset exists
         *
         * @param mixed $key The offset being checked.
         * @return bool true if the offset exists, otherwise false
         */
        public function offsetExists(mixed $key): bool {}
        /**
         * Get value for an offset
         *
         * @param mixed $key The offset to get the value from.
         * @return mixed The value at offset $key.
         */
        public function offsetGet(mixed $key): mixed {}
        /**
         * Set value for an offset
         *
         * @param mixed $key The index to set for.
         * @param mixed $value The new value to store at the index.
         */
        public function offsetSet(mixed $key, mixed $value): void {}
        /**
         * Unset value for an offset
         *
         * @param mixed $key The offset to unset.
         */
        public function offsetUnset(mixed $key): void {}
        /**
         * Append an element
         *
         * @param mixed $value The value to append.
         */
        public function append(mixed $value): void {}
        /**
         * Get array copy
         *
         * @return array A copy of the array, or array of public properties if ArrayIterator refers to an object.
         */
        public function getArrayCopy(): array {}
        /**
         * Count elements
         *
         * @return int The number of elements or public properties in the associated array or object, respectively.
         */
        public function count(): int {}
        /**
         * Get behavior flags
         *
         * @return int Returns the behavior flags of the ArrayIterator.
         */
        public function getFlags(): int {}
        /**
         * Set behaviour flags
         *
         * @param int $flags The new ArrayIterator behavior. It takes on either a bitmask, or named constants. Using named constants is strongly encouraged to ensure compatibility for future versions.
         */
        public function setFlags(int $flags): void {}
        /**
         * Sort entries by values
         *
         * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
         * @return true Always returns true.
         */
        public function asort(int $flags = SORT_REGULAR): true {}
        /**
         * Sort entries by keys
         *
         * @param int $flags The optional second parameter $flags may be used to modify the sorting behavior using these values:
         * @return true Always returns true.
         */
        public function ksort(int $flags = SORT_REGULAR): true {}
        /**
         * Sort with a user-defined comparison function and maintain index association
         *
         * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
         * @return true Always returns true.
         */
        public function uasort(callable $callback): true {}
        /**
         * Sort by keys using a user-defined comparison function
         *
         * @param callable $callback The comparison function must return an integer less than, equal to, or greater than zero if the first argument is considered to be respectively less than, equal to, or greater than the second.
         * @return true Always returns true.
         */
        public function uksort(callable $callback): true {}
        /**
         * Sort entries naturally
         *
         * @return true Always returns true.
         */
        public function natsort(): true {}
        /**
         * Sort entries naturally, case insensitive
         *
         * @return true Always returns true.
         */
        public function natcasesort(): true {}
        /**
         * Unserialize
         *
         * @param string $data The serialized ArrayIterator object to be unserialized.
         */
        public function unserialize(string $data): void {}
        /**
         * Serialize
         *
         * @return string The serialized ArrayIterator.
         */
        public function serialize(): string {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
        /**
         * Rewind array back to the start
         */
        public function rewind(): void {}
        /**
         * Return current array entry
         *
         * @return mixed The current array entry.
         */
        public function current(): mixed {}
        /**
         * Return current array key
         *
         * @return string|int|null The current array key.
         */
        public function key(): string|int|null {}
        /**
         * Move to next entry
         */
        public function next(): void {}
        /**
         * Check whether array contains more entries
         *
         * @return bool Returns true if the iterator is valid, otherwise false
         */
        public function valid(): bool {}
        /**
         * Seeks to a position
         *
         * @param int $offset The position to seek to.
         */
        public function seek(int $offset): void {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
    }
    /**
     * This iterator allows for unsetting and modifying values and keys while iterating over arrays and objects, in the same way as the ArrayIterator. Additionally, it is possible to iterate over the current iterator entry.
     */
    class RecursiveArrayIterator extends \ArrayIterator implements \RecursiveIterator
    {
        /**
         * Treat only arrays (not objects) as having children for recursive iteration.
         */
        public const int CHILD_ARRAYS_ONLY = 4;
        /**
         * Returns whether current entry is an array or an object
         *
         * @return bool Returns true if the current entry is an array or an object, otherwise false is returned.
         */
        public function hasChildren(): bool {}
        /**
         * Returns an iterator for the current entry if it is an array or an object
         *
         * @return ?\RecursiveArrayIterator An iterator for the current entry, if it is an array or object; or null on failure.
         */
        public function getChildren(): ?\RecursiveArrayIterator {}
    }
    /**
     * The SplFileInfo class offers a high-level object-oriented interface to information for an individual file.
     */
    class SplFileInfo implements \Stringable
    {
        /**
         * Construct a new SplFileInfo object
         *
         * @param string $filename Path to the file.
         */
        public function __construct(string $filename) {}
        /**
         * Gets the path without filename
         *
         * @return string Returns the path to the file.
         */
        public function getPath(): string {}
        /**
         * Gets the filename
         *
         * @return string The filename.
         */
        public function getFilename(): string {}
        /**
         * Gets the file extension
         *
         * @return string Returns a string containing the file extension, or an empty string if the file has no extension.
         */
        public function getExtension(): string {}
        /**
         * Gets the base name of the file
         *
         * @param string $suffix Optional suffix to omit from the base name returned.
         * @return string Returns the base name without path information.
         */
        public function getBasename(string $suffix = ''): string {}
        /**
         * Gets the path to the file
         *
         * @return string The path to the file.
         */
        public function getPathname(): string {}
        /**
         * Gets file permissions
         *
         * @return int|false Returns the file permissions on success, or false on failure.
         */
        public function getPerms(): int|false {}
        /**
         * Gets the inode for the file
         *
         * @return int|false Returns the inode number for the filesystem object on success, or false on failure.
         */
        public function getInode(): int|false {}
        /**
         * Gets file size
         *
         * @return int|false The filesize in bytes on success, or false on failure.
         */
        public function getSize(): int|false {}
        /**
         * Gets the owner of the file
         *
         * @return int|false The owner id in numerical format on success, or false on failure.
         */
        public function getOwner(): int|false {}
        /**
         * Gets the file group
         *
         * @return int|false The group id in numerical format on success, or false on failure.
         */
        public function getGroup(): int|false {}
        /**
         * Gets last access time of the file
         *
         * @return int|false Returns the time the file was last accessed on success, or false on failure.
         */
        public function getATime(): int|false {}
        /**
         * Gets the last modified time
         *
         * @return int|false Returns the last modified time for the file, in a Unix timestamp on success, or false on failure.
         */
        public function getMTime(): int|false {}
        /**
         * Gets the inode change time
         *
         * @return int|false The last change time, in a Unix timestamp on success, or false on failure.
         */
        public function getCTime(): int|false {}
        /**
         * Gets file type
         *
         * @return string|false A string representing the type of the entry. May be one of file, link, dir, block, fifo, char, socket, or unknown, or false on failure.
         */
        public function getType(): string|false {}
        /**
         * Tells if the entry is writable
         *
         * @return bool Returns true if writable, false otherwise;
         */
        public function isWritable(): bool {}
        /**
         * Tells if file is readable
         *
         * @return bool Returns true if readable, false otherwise.
         */
        public function isReadable(): bool {}
        /**
         * Tells if the file is executable
         *
         * @return bool Returns true if executable, false otherwise.
         */
        public function isExecutable(): bool {}
        /**
         * Tells if the object references a regular file
         *
         * @return bool Returns true if the file exists and is a regular file (not a link), false otherwise.
         */
        public function isFile(): bool {}
        /**
         * Tells if the file is a directory
         *
         * @return bool Returns true if a directory, false otherwise.
         */
        public function isDir(): bool {}
        /**
         * Tells if the file is a link
         *
         * @return bool Returns true if the file is a link, false otherwise.
         */
        public function isLink(): bool {}
        /**
         * Gets the target of a link
         *
         * @return string|false Returns the target of the filesystem link on success, or false on failure.
         */
        public function getLinkTarget(): string|false {}
        /**
         * Gets absolute path to file
         *
         * @return string|false Returns the path to the file, or false if the file does not exist.
         */
        public function getRealPath(): string|false {}
        /**
         * Gets an SplFileInfo object for the file
         *
         * @param ?string $class Name of an SplFileInfo derived class to use.
         * @return \SplFileInfo An SplFileInfo object created for the file.
         */
        public function getFileInfo(?string $class = null): \SplFileInfo {}
        /**
         * Gets an SplFileInfo object for the path
         *
         * @param ?string $class Name of an SplFileInfo derived class to use, or itself if null.
         * @return ?\SplFileInfo Returns an SplFileInfo object for the parent path of the file on success, or null on failure.
         */
        public function getPathInfo(?string $class = null): ?\SplFileInfo {}
        /**
         * Gets an SplFileObject object for the file
         *
         * @param string $mode The mode for opening the file. See the fopen() documentation for descriptions of possible modes. The default is read only.
         * @param bool $useIncludePath When set to true, the filename is also searched for within the include_path
         * @param mixed $context Refer to the context section of the manual for a description of contexts.
         * @return \SplFileObject The opened file as an SplFileObject object.
         */
        public function openFile(string $mode = 'r', bool $useIncludePath = false, $context = null): \SplFileObject {}
        /**
         * Sets the class used with SplFileInfo::openFile()
         *
         * @param string $class The class name to use when SplFileInfo::openFile() is called.
         */
        public function setFileClass(string $class = 'SplFileObject'): void {}
        /**
         * Sets the class used with SplFileInfo::getFileInfo() and SplFileInfo::getPathInfo()
         *
         * @param string $class The class name to use when SplFileInfo::getFileInfo() and SplFileInfo::getPathInfo() are called.
         */
        public function setInfoClass(string $class = 'SplFileInfo'): void {}
        /**
         * Returns the path to the file as a string
         *
         * @return string Returns the path to the file.
         */
        public function __toString(): string {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
        /**
         * Internal to PHP, and not for use: throws the exception for an object whose constructor was not called.
         *
         * @deprecated
         */
        final public function _bad_state_ex(): void {}
    }
    /**
     * The DirectoryIterator class provides a simple interface for viewing the contents of filesystem directories.
     */
    class DirectoryIterator extends \SplFileInfo implements \SeekableIterator
    {
        /**
         * Constructs a new directory iterator from a path
         *
         * @param string $directory The path of the directory to traverse.
         */
        public function __construct(string $directory) {}
        /**
         * Return file name of current DirectoryIterator item
         *
         * @return string Returns the file name of the current DirectoryIterator item.
         */
        public function getFilename(): string {}
        /**
         * Gets the file extension
         *
         * @return string Returns a string containing the file extension, or an empty string if the file has no extension.
         */
        public function getExtension(): string {}
        /**
         * Get base name of current DirectoryIterator item
         *
         * @param string $suffix If the base name ends in $suffix, this will be cut.
         * @return string The base name of the current DirectoryIterator item.
         */
        public function getBasename(string $suffix = ''): string {}
        /**
         * Determine if current DirectoryIterator item is '.' or '..'
         *
         * @return bool true if the entry is . or .., otherwise false
         */
        public function isDot(): bool {}
        /**
         * Rewind the DirectoryIterator back to the start
         */
        public function rewind(): void {}
        /**
         * Check whether current DirectoryIterator position is a valid file
         *
         * @return bool Returns true if the position is valid, otherwise false
         */
        public function valid(): bool {}
        /**
         * Return the key for the current DirectoryIterator item
         *
         * @return mixed The key for the current DirectoryIterator item as an int.
         */
        public function key(): mixed {}
        /**
         * Return the current DirectoryIterator item
         *
         * @return mixed The current DirectoryIterator item.
         */
        public function current(): mixed {}
        /**
         * Move forward to next DirectoryIterator item
         */
        public function next(): void {}
        /**
         * Seek to a DirectoryIterator item
         *
         * @param int $offset The zero-based numeric position to seek to.
         */
        public function seek(int $offset): void {}
        /**
         * Get file name as a string
         *
         * @return string Returns the file name of the current DirectoryIterator item.
         */
        public function __toString(): string {}
    }
    /**
     * The Filesystem iterator
     */
    class FilesystemIterator extends \DirectoryIterator
    {
        /**
         * Masks FilesystemIterator::current()
         */
        public const int CURRENT_MODE_MASK = 240;
        /**
         * Makes FilesystemIterator::current() return the pathname.
         */
        public const int CURRENT_AS_PATHNAME = 32;
        /**
         * Makes FilesystemIterator::current() return an SplFileInfo instance.
         */
        public const int CURRENT_AS_FILEINFO = 0;
        /**
         * Makes FilesystemIterator::current() return $this (the FilesystemIterator).
         */
        public const int CURRENT_AS_SELF = 16;
        /**
         * Masks FilesystemIterator::key()
         */
        public const int KEY_MODE_MASK = 3840;
        /**
         * Makes FilesystemIterator::key() return the pathname.
         */
        public const int KEY_AS_PATHNAME = 0;
        /**
         * Makes RecursiveDirectoryIterator::hasChildren() follow symlinks.
         */
        public const int FOLLOW_SYMLINKS = 16384;
        /**
         * Makes FilesystemIterator::key() return the filename.
         */
        public const int KEY_AS_FILENAME = 256;
        /**
         * Same as FilesystemIterator::KEY_AS_FILENAME | FilesystemIterator::CURRENT_AS_FILEINFO.
         */
        public const int NEW_CURRENT_AND_KEY = 256;
        /**
         * Mask used for FilesystemIterator::getFlags() and FilesystemIterator::setFlags().
         */
        public const int OTHER_MODE_MASK = 28672;
        /**
         * Skips dot files (. and ..).
         */
        public const int SKIP_DOTS = 4096;
        /**
         * Makes paths use Unix-style forward slash irrespective of system default. Note that the $path that is passed to the constructor is not modified.
         */
        public const int UNIX_PATHS = 8192;
        /**
         * Constructs a new filesystem iterator
         *
         * @param string $directory The path of the filesystem item to be iterated over.
         * @param int $flags Flags may be provided which will affect the behavior of some methods. A list of the flags can found under FilesystemIterator predefined constants. They can also be set later with FilesystemIterator::setFlags()
         */
        public function __construct(string $directory, int $flags = 4096) {}
        /**
         * Rewinds back to the beginning
         */
        public function rewind(): void {}
        /**
         * Retrieve the key for the current file
         *
         * @return string Returns the pathname or filename depending on the set flags. See the FilesystemIterator constants.
         */
        public function key(): string {}
        /**
         * The current file
         *
         * @return \SplFileInfo|\FilesystemIterator|string The filename, file information, or $this depending on the set flags. See the FilesystemIterator constants.
         */
        public function current(): \SplFileInfo|\FilesystemIterator|string {}
        /**
         * Get the handling flags
         *
         * @return int The integer value of the set flags.
         */
        public function getFlags(): int {}
        /**
         * Sets handling flags
         *
         * @param int $flags The handling flags to set. See the FilesystemIterator constants.
         */
        public function setFlags(int $flags): void {}
    }
    /**
     * The RecursiveDirectoryIterator provides an interface for iterating recursively over filesystem directories.
     */
    class RecursiveDirectoryIterator extends \FilesystemIterator implements \RecursiveIterator
    {
        /**
         * Constructs a RecursiveDirectoryIterator
         *
         * @param string $directory The path of the directory to be iterated over.
         * @param int $flags Flags may be provided which will affect the behavior of some methods. A list of the flags can found under FilesystemIterator predefined constants. They can also be set later with FilesystemIterator::setFlags().
         */
        public function __construct(string $directory, int $flags = 0) {}
        /**
         * Returns whether current entry is a directory and not '.' or '..'
         *
         * @return bool Returns whether the current entry is a directory, but not '.' or '..'
         */
        public function hasChildren(bool $allowLinks = false): bool {}
        /**
         * Returns an iterator for the current entry if it is a directory
         *
         * @return \RecursiveDirectoryIterator The filename, file information, or $this depending on the set flags. See the FilesystemIterator constants.
         */
        public function getChildren(): \RecursiveDirectoryIterator {}
        /**
         * Get sub path
         *
         * @return string The sub path.
         */
        public function getSubPath(): string {}
        /**
         * Get sub path and name
         *
         * @return string The sub path (sub directory) and filename.
         */
        public function getSubPathname(): string {}
    }
    /**
     * Iterates through a file system in a similar fashion to glob().
     */
    class GlobIterator extends \FilesystemIterator implements \Countable
    {
        /**
         * Construct a directory using glob
         *
         * @param string $pattern A glob() pattern.
         * @param int $flags Option flags, the flags may be a bitmask of the FilesystemIterator constants.
         */
        public function __construct(string $pattern, int $flags = 0) {}
        /**
         * Get the number of directories and files
         *
         * @return int The number of returned directories and files, as an int.
         */
        public function count(): int {}
    }
    /**
     * The SplFileObject class offers an object-oriented interface for a file.
     */
    class SplFileObject extends \SplFileInfo implements \RecursiveIterator, \SeekableIterator
    {
        /**
         * Drop newlines at the end of a line.
         */
        public const int DROP_NEW_LINE = 1;
        /**
         * Read on rewind/next.
         */
        public const int READ_AHEAD = 2;
        /**
         * Skips empty lines in the file. This requires the READ_AHEAD flag be enabled, to work as expected.
         */
        public const int SKIP_EMPTY = 4;
        /**
         * Read lines as CSV rows.
         */
        public const int READ_CSV = 8;
        /**
         * Construct a new file object
         *
         * @param string $filename The file to read.
         * @param string $mode The mode in which to open the file. See fopen() for a list of allowed modes.
         * @param bool $useIncludePath Whether to search in the include_path for $filename.
         * @param mixed $context A valid context resource created with stream_context_create().
         */
        public function __construct(string $filename, string $mode = 'r', bool $useIncludePath = false, $context = null) {}
        /**
         * Rewind the file to the first line
         */
        public function rewind(): void {}
        /**
         * Reached end of file
         *
         * @return bool Returns true if file is at EOF, false otherwise.
         */
        public function eof(): bool {}
        /**
         * Not at EOF
         *
         * @return bool Returns true if not reached EOF, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Gets line from file
         *
         * @return string Returns a string containing the next line from the file.
         */
        public function fgets(): string {}
        /**
         * Read from file
         *
         * @param int $length The number of bytes to read.
         * @return string|false Returns the string read from the file or false on failure.
         */
        public function fread(int $length): string|false {}
        /**
         * Gets line from file and parse as CSV fields
         *
         * @param string $separator The field delimiter (one single-byte character only). By default , or the value set by a prior call to SplFileObject::setCsvControl().
         * @param string $enclosure The field enclosure character (one single-byte character only). By default " or the value set by a prior call to SplFileObject::setCsvControl().
         * @param string $escape The escape character (at most one single-byte character). By default \ or the value set by a prior call to SplFileObject::setCsvControl(). An empty string ("") disables the proprietary escape mechanism.
         * @return array|false Returns an indexed array containing the fields read, or false on error.
         */
        public function fgetcsv(string $separator = ',', string $enclosure = '"', string $escape = '\\'): array|false {}
        /**
         * Write a field array as a CSV line
         *
         * @param array $fields An array of values.
         * @param string $eol The optional $eol parameter sets a custom End of Line sequence.
         * @return int|false Returns the length of the written string or false on failure.
         */
        public function fputcsv(array $fields, string $separator = ',', string $enclosure = '"', string $escape = '\\', string $eol = "\x0a"): int|false {}
        /**
         * Set the delimiter, enclosure and escape character for CSV
         */
        public function setCsvControl(string $separator = ',', string $enclosure = '"', string $escape = '\\'): void {}
        /**
         * Get the delimiter, enclosure and escape character for CSV
         *
         * @return array Returns an indexed array containing the delimiter, enclosure and escape character.
         */
        public function getCsvControl(): array {}
        /**
         * Portable file locking
         *
         * @param int $operation $operation is one of the following:
         * @param mixed $wouldBlock Set to true if the lock would block (EWOULDBLOCK errno condition).
         * @return bool Returns true on success or false on failure.
         */
        public function flock(int $operation, &$wouldBlock = null): bool {}
        /**
         * Flushes the output to the file
         *
         * @return bool Returns true on success or false on failure.
         */
        public function fflush(): bool {}
        /**
         * Return current file position
         *
         * @return int|false Returns the position of the file pointer as an integer, or false on error.
         */
        public function ftell(): int|false {}
        /**
         * Seek to a position
         *
         * @param int $offset The offset. A negative value can be used to move backwards through the file which is useful when SEEK_END is used as the $whence value.
         * @param int $whence $whence values are:
         * @return int Returns 0 if the seek was successful, -1 otherwise. Note that seeking past EOF is not considered an error.
         */
        public function fseek(int $offset, int $whence = SEEK_SET): int {}
        /**
         * Gets character from file
         *
         * @return string|false Returns a string containing a single character read from the file or false on EOF.
         */
        public function fgetc(): string|false {}
        /**
         * Output all remaining data on a file pointer
         *
         * @return int Returns the number of characters read from $handle and passed through to the output.
         */
        public function fpassthru(): int {}
        /**
         * Parses input from file according to a format
         *
         * @param string $format The interpreted format for $string, which is described in the documentation for sprintf() with following differences:
         * @param mixed ...$vars The optional assigned values.
         * @return array|int|null If only one parameter is passed to this method, the values parsed will be returned as an array. Otherwise, if optional parameters are passed, the method will return the number of assigned values. The optional parameters must be passed by reference.
         */
        public function fscanf(string $format, mixed &...$vars): array|int|null {}
        /**
         * Write to file
         *
         * @param string $data The string to be written to the file.
         * @param ?int $length If the $length argument is int, writing will stop after $length bytes have been written or the end of $data is reached, whichever comes first.
         * @return int|false Returns the number of bytes written, or false on error.
         */
        public function fwrite(string $data, ?int $length = null): int|false {}
        /**
         * Gets information about the file
         *
         * @return array Returns an array with the statistics of the file; the format of the array is described in detail on the stat() manual page.
         */
        public function fstat(): array {}
        /**
         * Truncates the file to a given length
         *
         * @param int $size The size to truncate to.
         * @return bool Returns true on success or false on failure.
         */
        public function ftruncate(int $size): bool {}
        /**
         * Retrieve current line of file
         *
         * @return array|string|false Retrieves the current line of the file. If the SplFileObject::READ_CSV flag is set, this method returns an array containing the current line parsed as CSV data. If the end of the file is reached, false is returned.
         */
        public function current(): array|string|false {}
        /**
         * Get line number
         *
         * @return int Returns the current line number.
         */
        public function key(): int {}
        /**
         * Read next line
         */
        public function next(): void {}
        /**
         * Sets flags for the SplFileObject
         *
         * @param int $flags Bit mask of the flags to set. See SplFileObject constants for the available flags.
         */
        public function setFlags(int $flags): void {}
        /**
         * Gets flags for the SplFileObject
         *
         * @return int Returns an int representing the flags.
         */
        public function getFlags(): int {}
        /**
         * Set maximum line length
         *
         * @param int $maxLength The maximum length of a line.
         */
        public function setMaxLineLen(int $maxLength): void {}
        /**
         * Get maximum line length
         *
         * @return int Returns the maximum line length if one has been set with SplFileObject::setMaxLineLen(), default is 0.
         */
        public function getMaxLineLen(): int {}
        /**
         * SplFileObject does not have children
         *
         * @return false Returns false
         */
        public function hasChildren(): false {}
        /**
         * No purpose
         *
         * @return null Returns null.
         */
        public function getChildren(): null {}
        /**
         * Seek to specified line
         *
         * @param int $line The zero-based line number to seek to.
         */
        public function seek(int $line): void {}
        /**
         * SplFileObject::fgets()
         */
        public function getCurrentLine(): string {}
        /**
         * Returns the current line as a string
         *
         * @return string Returns the current line as a string.
         */
        public function __toString(): string {}
    }
    /**
     * The SplTempFileObject class offers an object-oriented interface for a temporary file.
     */
    class SplTempFileObject extends \SplFileObject
    {
        /**
         * Construct a new temporary file object
         *
         * @param int $maxMemory The maximum amount of memory (in bytes, default is 2 MB) for the temporary file to use. If the temporary file exceeds this size, it will be moved to a file in the system's temp directory.
         */
        public function __construct(int $maxMemory = 2097152) {}
    }
    /**
     * The SplDoublyLinkedList class provides the main functionalities of a doubly linked list.
     */
    class SplDoublyLinkedList implements \Iterator, \Countable, \ArrayAccess, \Serializable
    {
        /**
         * The list will be iterated in a last in, first out order, like a stack.
         */
        public const int IT_MODE_LIFO = 2;
        /**
         * The list will be iterated in a first in, first out order, like a queue.
         */
        public const int IT_MODE_FIFO = 0;
        /**
         * Iteration will remove the iterated elements.
         */
        public const int IT_MODE_DELETE = 1;
        /**
         * Iteration will not remove the iterated elements.
         */
        public const int IT_MODE_KEEP = 0;
        /**
         * Add/insert a new value at the specified index
         *
         * @param int $index The index where the new value is to be inserted.
         * @param mixed $value The new value for the $index.
         */
        public function add(int $index, mixed $value): void {}
        /**
         * Pops a node from the end of the doubly linked list
         *
         * @return mixed The value of the popped node.
         */
        public function pop(): mixed {}
        /**
         * Shifts a node from the beginning of the doubly linked list
         *
         * @return mixed The value of the shifted node.
         */
        public function shift(): mixed {}
        /**
         * Pushes an element at the end of the doubly linked list
         *
         * @param mixed $value The value to push.
         */
        public function push(mixed $value): void {}
        /**
         * Prepends the doubly linked list with an element
         *
         * @param mixed $value The value to unshift.
         */
        public function unshift(mixed $value): void {}
        /**
         * Peeks at the node from the end of the doubly linked list
         *
         * @return mixed The value of the last node.
         */
        public function top(): mixed {}
        /**
         * Peeks at the node from the beginning of the doubly linked list
         *
         * @return mixed The value of the first node.
         */
        public function bottom(): mixed {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
        /**
         * Counts the number of elements in the doubly linked list
         *
         * @return int Returns the number of elements in the doubly linked list.
         */
        public function count(): int {}
        /**
         * Checks whether the doubly linked list is empty
         *
         * @return bool Returns whether the doubly linked list is empty.
         */
        public function isEmpty(): bool {}
        /**
         * Sets the mode of iteration
         *
         * @param int $mode There are two orthogonal sets of modes that can be set:
         * @return int Returns the different modes and flags that affect the iteration.
         */
        public function setIteratorMode(int $mode): int {}
        /**
         * Returns the mode of iteration
         *
         * @return int Returns the different modes and flags that affect the iteration.
         */
        public function getIteratorMode(): int {}
        /**
         * Returns whether the requested $index exists
         *
         * @param mixed $index The index being checked.
         * @return bool true if the requested $index exists, otherwise false
         */
        public function offsetExists($index): bool {}
        /**
         * Returns the value at the specified $index
         *
         * @param mixed $index The index with the value.
         * @return mixed The value at the specified $index.
         */
        public function offsetGet($index): mixed {}
        /**
         * Sets the value at the specified $index to $value
         *
         * @param mixed $index The index being set. If null, the next value will be added after the last item.
         * @param mixed $value The new value for the $index.
         */
        public function offsetSet($index, mixed $value): void {}
        /**
         * Unsets the value at the specified $index
         *
         * @param mixed $index The index being unset.
         */
        public function offsetUnset($index): void {}
        /**
         * Rewind iterator back to the start
         */
        public function rewind(): void {}
        /**
         * Return current array entry
         *
         * @return mixed The current node value.
         */
        public function current(): mixed {}
        /**
         * Return current node index
         *
         * @return int The current node index.
         */
        public function key(): int {}
        /**
         * Move to previous entry
         */
        public function prev(): void {}
        /**
         * Move to next entry
         */
        public function next(): void {}
        /**
         * Check whether the doubly linked list contains more nodes
         *
         * @return bool Returns true if the doubly linked list contains any more nodes, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Unserializes the storage
         *
         * @param string $data The serialized string.
         */
        public function unserialize(string $data): void {}
        /**
         * Serializes the storage
         *
         * @return string The serialized string.
         */
        public function serialize(): string {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
    }
    /**
     * The SplQueue class provides the main functionalities of a queue implemented using a doubly linked list by setting the iterator mode to SplDoublyLinkedList::IT_MODE_FIFO.
     */
    class SplQueue extends \SplDoublyLinkedList
    {
        /**
         * Adds an element to the queue
         *
         * @param mixed $value The value to enqueue.
         */
        public function enqueue(mixed $value): void {}
        /**
         * Dequeues a node from the queue
         *
         * @return mixed The value of the dequeued node.
         */
        public function dequeue(): mixed {}
    }
    /**
     * The SplStack class provides the main functionalities of a stack implemented using a doubly linked list by setting the iterator mode to SplDoublyLinkedList::IT_MODE_LIFO.
     */
    class SplStack extends \SplDoublyLinkedList {}
    /**
     * The SplHeap class provides the main functionalities of a Heap.
     */
    abstract class SplHeap implements \Iterator, \Countable
    {
        /**
         * Extracts a node from top of the heap and sift up
         *
         * @return mixed The value of the extracted node.
         */
        public function extract(): mixed {}
        /**
         * Inserts an element in the heap by sifting it up
         *
         * @param mixed $value The value to insert.
         * @return true Always returns true.
         */
        public function insert(mixed $value): true {}
        /**
         * Peeks at the node from the top of the heap
         *
         * @return mixed The value of the node on the top.
         */
        public function top(): mixed {}
        /**
         * Counts the number of elements in the heap
         *
         * @return int Returns the number of elements in the heap.
         */
        public function count(): int {}
        /**
         * Checks whether the heap is empty
         *
         * @return bool Returns whether the heap is empty.
         */
        public function isEmpty(): bool {}
        /**
         * Rewind iterator back to the start (no-op)
         */
        public function rewind(): void {}
        /**
         * Return current node pointed by the iterator
         *
         * @return mixed The current node value.
         */
        public function current(): mixed {}
        /**
         * Return current node index
         *
         * @return int The current node index.
         */
        public function key(): int {}
        /**
         * Move to the next node
         */
        public function next(): void {}
        /**
         * Check whether the heap contains more nodes
         *
         * @return bool Returns true if the heap contains any more nodes, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Recover from the corrupted state and allow further actions on the heap
         *
         * @return true Always returns true.
         */
        public function recoverFromCorruption(): true {}
        /**
         * Compare elements in order to place them correctly in the heap while sifting up
         *
         * @param mixed $value1 The value of the first node being compared.
         * @param mixed $value2 The value of the second node being compared.
         * @return int Result of the comparison, positive integer if $value1 is greater than $value2, 0 if they are equal, negative integer otherwise.
         */
        abstract protected function compare(mixed $value1, mixed $value2): int;
        /**
         * Tells if the heap is in a corrupted state
         *
         * @return bool Returns true if the heap is corrupted, false otherwise.
         */
        public function isCorrupted(): bool {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
    }
    /**
     * The SplMinHeap class provides the main functionalities of a heap, keeping the minimum on the top.
     */
    class SplMinHeap extends \SplHeap
    {
        /**
         * Compare elements in order to place them correctly in the heap while sifting up
         *
         * @param mixed $value1 The value of the first node being compared.
         * @param mixed $value2 The value of the second node being compared.
         * @return int Result of the comparison, positive integer if $value1 is lower than $value2, 0 if they are equal, negative integer otherwise.
         */
        protected function compare(mixed $value1, mixed $value2): int {}
    }
    /**
     * The SplMaxHeap class provides the main functionalities of a heap, keeping the maximum on the top.
     */
    class SplMaxHeap extends \SplHeap
    {
        /**
         * Compare elements in order to place them correctly in the heap while sifting up
         *
         * @param mixed $value1 The value of the first node being compared.
         * @param mixed $value2 The value of the second node being compared.
         * @return int Result of the comparison, positive integer if $value1 is greater than $value2, 0 if they are equal, negative integer otherwise.
         */
        protected function compare(mixed $value1, mixed $value2): int {}
    }
    /**
     * The SplPriorityQueue class provides the main functionalities of a prioritized queue, implemented using a max heap.
     */
    class SplPriorityQueue implements \Iterator, \Countable
    {
        /**
         * Extracts an array of the data of an element and its priority. For setExtractFlags().
         */
        public const int EXTR_BOTH = 3;
        /**
         * Extracts the priority of an element. For setExtractFlags().
         */
        public const int EXTR_PRIORITY = 2;
        /**
         * Extracts the data of an element. For setExtractFlags().
         */
        public const int EXTR_DATA = 1;
        /**
         * Compare priorities in order to place elements correctly in the heap while sifting up
         *
         * @param mixed $priority1 The priority of the first node being compared.
         * @param mixed $priority2 The priority of the second node being compared.
         * @return int Result of the comparison, positive integer if $priority1 is greater than $priority2, 0 if they are equal, negative integer otherwise.
         */
        public function compare(mixed $priority1, mixed $priority2): int {}
        /**
         * Inserts an element in the queue by sifting it up
         *
         * @param mixed $value The value to insert.
         * @param mixed $priority The associated priority.
         * @return true Always returns true.
         */
        public function insert(mixed $value, mixed $priority): true {}
        /**
         * Sets the mode of extraction
         *
         * @param int $flags Defines what is extracted by SplPriorityQueue::current(), SplPriorityQueue::top() and SplPriorityQueue::extract().
         * @return int Returns the flags of extraction.
         */
        public function setExtractFlags(int $flags): int {}
        /**
         * Peeks at the node from the top of the queue
         *
         * @return mixed The value or priority (or both) of the top node, depending on the extract flag.
         */
        public function top(): mixed {}
        /**
         * Extracts a node from top of the heap and sift up
         *
         * @return mixed The value or priority (or both) of the extracted node, depending on the extract flag.
         */
        public function extract(): mixed {}
        /**
         * Counts the number of elements in the queue
         *
         * @return int Returns the number of elements in the queue.
         */
        public function count(): int {}
        /**
         * Checks whether the queue is empty
         *
         * @return bool Returns whether the queue is empty.
         */
        public function isEmpty(): bool {}
        /**
         * Rewind iterator back to the start (no-op)
         */
        public function rewind(): void {}
        /**
         * Return current node pointed by the iterator
         *
         * @return mixed The value or priority (or both) of the current node, depending on the extract flag.
         */
        public function current(): mixed {}
        /**
         * Return current node index
         *
         * @return int The current node index.
         */
        public function key(): int {}
        /**
         * Move to the next node
         */
        public function next(): void {}
        /**
         * Check whether the queue contains more nodes
         *
         * @return bool Returns true if the queue contains any more nodes, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Recover from the corrupted state and allow further actions on the queue
         *
         * @return true Always returns true.
         */
        public function recoverFromCorruption(): true {}
        /**
         * Tells if the priority queue is in a corrupted state
         *
         * @return bool Returns true if the priority queue is corrupted, false otherwise.
         */
        public function isCorrupted(): bool {}
        /**
         * Get the flags of extraction
         *
         * @return int Returns the flags of extraction, which is one of the following:
         */
        public function getExtractFlags(): int {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
    }
    /**
     * The SplFixedArray class provides the main functionalities of array. The main difference between a SplFixedArray and a normal PHP array is that the SplFixedArray must be resized manually and allows only integers within the range as indexes. The advantage is that it uses less memory than a standard array.
     */
    class SplFixedArray implements \IteratorAggregate, \ArrayAccess, \Countable, \JsonSerializable
    {
        /**
         * Constructs a new fixed array
         *
         * @param int $size The size of the fixed array. This expects a number between 0 and PHP_INT_MAX.
         */
        public function __construct(int $size = 0) {}
        /**
         * Reinitialises the array after being unserialised
         *
         * @deprecated
         */
        public function __wakeup(): void {}
        /**
         * Serializes the SplFixedArray object
         *
         * @return array No value is returned.
         */
        public function __serialize(): array {}
        /**
         * Deserializes the $data parameter into an SplFixedArray object
         *
         * @param array $data The value being deserialized.
         */
        public function __unserialize(array $data): void {}
        /**
         * Returns the size of the array
         *
         * @return int Returns the size of the array.
         */
        public function count(): int {}
        /**
         * Returns a PHP array from the fixed array
         *
         * @return array Returns a PHP array, similar to the fixed array.
         */
        public function toArray(): array {}
        /**
         * Import a PHP array in a SplFixedArray instance
         *
         * @param array $array The array to import.
         * @param bool $preserveKeys Try to save the numeric indexes used in the original array.
         * @return \SplFixedArray Returns an instance of SplFixedArray containing the array content.
         */
        public static function fromArray(array $array, bool $preserveKeys = true): \SplFixedArray {}
        /**
         * Gets the size of the array
         *
         * @return int Returns the size of the array, as an int.
         */
        public function getSize(): int {}
        /**
         * Change the size of an array
         *
         * @param int $size The new array size. This should be a value between 0 and PHP_INT_MAX.
         * @return true Always returns true.
         */
        public function setSize(int $size): true {}
        /**
         * Returns whether the requested index exists
         *
         * @param mixed $index The index being checked.
         * @return bool true if the requested $index exists, otherwise false
         */
        public function offsetExists($index): bool {}
        /**
         * Returns the value at the specified index
         *
         * @param mixed $index The index with the value.
         * @return mixed The value at the specified $index.
         */
        public function offsetGet($index): mixed {}
        /**
         * Sets a new value at a specified index
         *
         * @param mixed $index The index being set.
         * @param mixed $value The new value for the $index.
         */
        public function offsetSet($index, mixed $value): void {}
        /**
         * Unsets the value at the specified $index
         *
         * @param mixed $index The index being unset.
         */
        public function offsetUnset($index): void {}
        /**
         * Retrieve the iterator to go through the array
         *
         * @return \Iterator An instance of an object implementing Iterator to go through the array.
         */
        public function getIterator(): \Iterator {}
        /**
         * Returns a representation that can be converted to JSON
         *
         * @return array Returns array data which can be serialized by json_encode(), which is a value of any type other than a resource.
         */
        public function jsonSerialize(): array {}
    }
    /**
     * The SplObjectStorage class provides a map from objects to data or, by ignoring data, an object set. This dual purpose can be useful in many cases involving the need to uniquely identify objects.
     */
    class SplObjectStorage implements \Countable, \SeekableIterator, \Serializable, \ArrayAccess
    {
        /**
         * Adds an object in the storage
         *
         * @param object $object The object to add.
         * @param mixed $info The data to associate with the object.
         * @deprecated
         */
        public function attach(object $object, mixed $info = null): void {}
        /**
         * Removes an object from the storage
         *
         * @param object $object The object to remove.
         * @deprecated
         */
        public function detach(object $object): void {}
        /**
         * Checks if the storage contains a specific object
         *
         * @param object $object The object to look for.
         * @return bool Returns true if the object is in the storage, false otherwise.
         * @deprecated
         */
        public function contains(object $object): bool {}
        /**
         * Adds all objects from another storage
         *
         * @param \SplObjectStorage $storage The storage you want to import.
         * @return int The number of objects in the storage.
         */
        public function addAll(\SplObjectStorage $storage): int {}
        /**
         * Removes objects contained in another storage from the current storage
         *
         * @param \SplObjectStorage $storage The storage containing the elements to remove.
         * @return int Returns the number of remaining objects.
         */
        public function removeAll(\SplObjectStorage $storage): int {}
        /**
         * Removes all objects except for those contained in another storage from the current storage
         *
         * @param \SplObjectStorage $storage The storage containing the elements to retain in the current storage.
         * @return int Returns the number of remaining objects.
         */
        public function removeAllExcept(\SplObjectStorage $storage): int {}
        /**
         * Returns the data associated with the current iterator entry
         *
         * @return mixed The data associated with the current iterator position.
         */
        public function getInfo(): mixed {}
        /**
         * Sets the data associated with the current iterator entry
         *
         * @param mixed $info The data to associate with the current iterator entry.
         */
        public function setInfo(mixed $info): void {}
        /**
         * Returns the number of objects in the storage
         *
         * @param int $mode If the optional $mode parameter is set to COUNT_RECURSIVE (or 1), SplObjectStorage::count() will recursively count the storage.
         * @return int The number of objects in the storage.
         */
        public function count(int $mode = COUNT_NORMAL): int {}
        /**
         * Rewind the iterator to the first storage element
         */
        public function rewind(): void {}
        /**
         * Returns if the current iterator entry is valid
         *
         * @return bool Returns true if the iterator entry is valid, false otherwise.
         */
        public function valid(): bool {}
        /**
         * Returns the index at which the iterator currently is
         *
         * @return int The index corresponding to the position of the iterator.
         */
        public function key(): int {}
        /**
         * Returns the current storage entry
         *
         * @return object The object at the current iterator position.
         */
        public function current(): object {}
        /**
         * Move to the next entry
         */
        public function next(): void {}
        /**
         * Seeks iterator to a position
         *
         * @param int $offset The position to seek to.
         */
        public function seek(int $offset): void {}
        /**
         * Unserializes a storage from its string representation
         *
         * @param string $data The serialized representation of a storage.
         */
        public function unserialize(string $data): void {}
        /**
         * Serializes the storage
         *
         * @return string A string representing the storage.
         */
        public function serialize(): string {}
        /**
         * Checks whether an object exists in the storage
         *
         * @param mixed $object The object to look for.
         * @return bool Returns true if the object exists in the storage, and false otherwise.
         */
        public function offsetExists($object): bool {}
        /**
         * Returns the data associated with an object
         *
         * @param mixed $object The object to look for.
         * @return mixed The data previously associated with the object in the storage.
         */
        public function offsetGet($object): mixed {}
        /**
         * Associates data to an object in the storage
         *
         * @param mixed $object The object to associate data with.
         * @param mixed $info The data to associate with the object.
         */
        public function offsetSet($object, mixed $info = null): void {}
        /**
         * Removes an object from the storage
         *
         * @param mixed $object The object to remove.
         */
        public function offsetUnset($object): void {}
        /**
         * Calculate a unique identifier for the contained objects
         *
         * @param object $object The object whose identifier is to be calculated.
         * @return string A string with the calculated identifier.
         */
        public function getHash(object $object): string {}
        /**
         * serialize() checks if the class has a function with the magic name __serialize(). If so, that function is executed prior to any serialization. It must construct and return an associative array of key/value pairs that represent the serialized form of the object. If no array is returned a TypeError will be thrown.
         */
        public function __serialize(): array {}
        /**
         * Conversely, unserialize() checks for the presence of a function with the magic name __unserialize(). If present, this function will be passed the restored array that was returned from __serialize(). It may then restore the properties of the object from that array as appropriate.
         */
        public function __unserialize(array $data): void {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
    }
    /**
     * An Iterator that iterates over all attached iterators in parallel. At each step, it yields an array containing the current element of each attached iterator, and moves all of them forward together.
     */
    class MultipleIterator implements \Iterator
    {
        /**
         * Do not require all sub iterators to be valid in iteration.
         */
        public const int MIT_NEED_ANY = 0;
        /**
         * Require all sub iterators to be valid in iteration.
         */
        public const int MIT_NEED_ALL = 1;
        /**
         * Keys are created from the sub iterators position.
         */
        public const int MIT_KEYS_NUMERIC = 0;
        /**
         * Keys are created from sub iterators associated information.
         */
        public const int MIT_KEYS_ASSOC = 2;
        /**
         * Constructs a new MultipleIterator
         *
         * @param int $flags The flags to set, according to the Flag Constants.
         */
        public function __construct(int $flags = 1) {}
        /**
         * Gets the flag information
         *
         * @return int Returns a bitmask of the MultipleIterator constants. As MultipleIterator::MIT_NEED_ANY and MultipleIterator::MIT_KEYS_NUMERIC are 0, use the bitwise & operator to check for MultipleIterator::MIT_NEED_ALL and MultipleIterator::MIT_KEYS_ASSOC.
         */
        public function getFlags(): int {}
        /**
         * Sets flags
         *
         * @param int $flags A bitmask of the MultipleIterator constants: MultipleIterator::MIT_NEED_ALL or MultipleIterator::MIT_NEED_ANY, combined with MultipleIterator::MIT_KEYS_NUMERIC or MultipleIterator::MIT_KEYS_ASSOC.
         */
        public function setFlags(int $flags): void {}
        /**
         * Attaches iterator information
         *
         * @param \Iterator $iterator The new iterator to attach.
         * @param string|int|null $info The associated information for the iterator, which must be an int, a string, or null. With MultipleIterator::MIT_KEYS_ASSOC, it is used as the key of the iterator's values in the arrays returned by MultipleIterator::current() and MultipleIterator::key().
         */
        public function attachIterator(\Iterator $iterator, string|int|null $info = null): void {}
        /**
         * Detaches an iterator
         *
         * @param \Iterator $iterator The iterator to detach.
         */
        public function detachIterator(\Iterator $iterator): void {}
        /**
         * Checks if an iterator is attached
         *
         * @param \Iterator $iterator The iterator to check.
         * @return bool Returns true if $iterator is attached, false otherwise.
         */
        public function containsIterator(\Iterator $iterator): bool {}
        /**
         * Gets the number of attached iterator instances
         *
         * @return int The number of attached iterator instances (as an int).
         */
        public function countIterators(): int {}
        /**
         * Rewinds all attached iterator instances
         */
        public function rewind(): void {}
        /**
         * Checks the validity of sub iterators
         *
         * @return bool Returns true if all attached iterators are valid (MultipleIterator::MIT_NEED_ALL) or at least one is valid (MultipleIterator::MIT_NEED_ANY), otherwise false. If no iterator is attached, false is returned.
         */
        public function valid(): bool {}
        /**
         * Gets the keys of the attached iterators
         *
         * @return array An array containing the current keys of each attached iterator. With MultipleIterator::MIT_NEED_ANY, null is used for the iterators that are not valid.
         */
        public function key(): array {}
        /**
         * Gets the current elements of the attached iterators
         *
         * @return array An array containing the current elements of each attached iterator. With MultipleIterator::MIT_NEED_ANY, null is used for the iterators that are not valid.
         */
        public function current(): array {}
        /**
         * Moves all attached iterator instances forward
         */
        public function next(): void {}
        /**
         * This method is called by var_dump() when dumping an object to get the properties that should be shown. If the method isn't defined on an object, then all public, protected and private properties will be shown.
         */
        public function __debugInfo(): array {}
    }
}
