<?php

// Declarations of PHP's `reflection` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Reflector is an interface implemented by all exportable Reflection classes.
     */
    interface Reflector extends \Stringable {}
    /**
     * The ReflectionException class.
     */
    class ReflectionException extends \Exception {}
    /**
     * The reflection class.
     */
    class Reflection
    {
        /**
         * Gets modifier names
         *
         * @param int $modifiers Bitfield of the modifiers to get.
         * @return array An array of modifier names.
         */
        public static function getModifierNames(int $modifiers): array {}
    }
    /**
     * A parent class to ReflectionFunction, read its description for details.
     */
    abstract class ReflectionFunctionAbstract implements \Reflector
    {
        /**
         * Name of the function. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * Clones function
         */
        private function __clone(): void {}
        /**
         * Checks if function in namespace
         *
         * @return bool true if it's in a namespace, otherwise false
         */
        public function inNamespace(): bool {}
        /**
         * Checks if closure
         *
         * @return bool Returns true if the function is a Closure, otherwise false.
         */
        public function isClosure(): bool {}
        /**
         * Checks if deprecated
         *
         * @return bool true if it's deprecated, otherwise false
         */
        public function isDeprecated(): bool {}
        /**
         * Checks if is internal
         *
         * @return bool true if it's internal, otherwise false
         */
        public function isInternal(): bool {}
        /**
         * Checks if user defined
         *
         * @return bool true if it's user-defined, otherwise false;
         */
        public function isUserDefined(): bool {}
        /**
         * Returns whether this function is a generator
         *
         * @return bool Returns true if the function is generator, false if it is not or null on failure.
         */
        public function isGenerator(): bool {}
        /**
         * Checks if the function is variadic
         *
         * @return bool Returns true if the function is variadic, otherwise false.
         */
        public function isVariadic(): bool {}
        /**
         * Checks if the function is static
         *
         * @return bool true if the function is static, otherwise false
         */
        public function isStatic(): bool {}
        /**
         * Returns the object which corresponds to $this inside a closure
         *
         * @return ?object Return the object instance represented by $this inside the Closure. If the function is not a closure or if it has no $this null is returned instead.
         */
        public function getClosureThis(): ?object {}
        /**
         * Returns the class corresponding to the scope inside a closure
         *
         * @return ?\ReflectionClass Returns a ReflectionClass corresponding to the class whose scope is being used inside the Closure. If the function is not a closure or if it has global scope null is returned instead.
         */
        public function getClosureScopeClass(): ?\ReflectionClass {}
        /**
         * Returns the class corresponding to static:: inside a closure
         *
         * @return ?\ReflectionClass Returns a ReflectionClass corresponding to the class represented by static:: in the Closure. If the function is not a closure or if it has global scope null is returned instead.
         */
        public function getClosureCalledClass(): ?\ReflectionClass {}
        /**
         * Returns an array of the used variables in the Closure
         *
         * @return array Returns an array of the used variables in the Closure.
         */
        public function getClosureUsedVariables(): array {}
        /**
         * Gets doc comment
         *
         * @return string|false The doc comment if it exists, otherwise false
         */
        public function getDocComment(): string|false {}
        /**
         * Gets end line number
         *
         * @return int|false The ending line number of the user defined function, or false if unknown.
         */
        public function getEndLine(): int|false {}
        /**
         * Gets extension info
         *
         * @return ?\ReflectionExtension The extension information, as a ReflectionExtension object, or null for user-defined functions.
         */
        public function getExtension(): ?\ReflectionExtension {}
        /**
         * Gets extension name
         *
         * @return string|false The name of the extension which defined the function, or false for user-defined functions.
         */
        public function getExtensionName(): string|false {}
        /**
         * Gets file name
         *
         * @return string|false Returns the filename of the file in which the function has been defined. If the class is defined in the PHP core or in a PHP extension, false is returned.
         */
        public function getFileName(): string|false {}
        /**
         * Gets function name
         *
         * @return string The name of the function.
         */
        public function getName(): string {}
        /**
         * Gets namespace name
         *
         * @return string The namespace name.
         */
        public function getNamespaceName(): string {}
        /**
         * Gets number of parameters
         *
         * @return int The number of parameters.
         */
        public function getNumberOfParameters(): int {}
        /**
         * Gets number of required parameters
         *
         * @return int The number of required parameters.
         */
        public function getNumberOfRequiredParameters(): int {}
        /**
         * Gets parameters
         *
         * @return array The parameters, as a ReflectionParameter object.
         */
        public function getParameters(): array {}
        /**
         * Gets function short name
         *
         * @return string The short name of the function.
         */
        public function getShortName(): string {}
        /**
         * Gets starting line number
         *
         * @return int|false The starting line number, or false if unknown.
         */
        public function getStartLine(): int|false {}
        /**
         * Gets static variables
         *
         * @return array An array of static variables.
         */
        public function getStaticVariables(): array {}
        /**
         * Checks if returns reference
         *
         * @return bool true if it returns a reference, otherwise false
         */
        public function returnsReference(): bool {}
        /**
         * Checks if the function has a specified return type
         *
         * @return bool Returns true if the function is a specified return type, otherwise false.
         */
        public function hasReturnType(): bool {}
        /**
         * Gets the specified return type of a function
         *
         * @return ?\ReflectionType Returns a ReflectionType object if a return type is specified, null otherwise.
         */
        public function getReturnType(): ?\ReflectionType {}
        /**
         * Returns whether the function has a tentative return type
         *
         * @return bool Returns true if the function has a tentative return type, otherwise false.
         */
        public function hasTentativeReturnType(): bool {}
        /**
         * Returns the tentative return type associated with the function
         *
         * @return ?\ReflectionType Returns a ReflectionType object if a tentative return type is specified, null otherwise.
         */
        public function getTentativeReturnType(): ?\ReflectionType {}
        /**
         * Gets Attributes
         *
         * @param ?string $name Filter the results to include only ReflectionAttribute instances for attributes matching this class name.
         * @param int $flags Flags for determining how to filter the results, if $name is provided.
         * @return array Array of attributes, as a ReflectionAttribute object.
         */
        public function getAttributes(?string $name = null, int $flags = 0): array {}
    }
    /**
     * The ReflectionFunction class reports information about a function.
     */
    class ReflectionFunction extends \ReflectionFunctionAbstract
    {
        /**
         * Indicates deprecated functions.
         */
        public const int IS_DEPRECATED = 2048;
        /**
         * Constructs a ReflectionFunction object
         *
         * @param \Closure|string $function The name of the function to reflect or a closure.
         */
        public function __construct(\Closure|string $function) {}
        /**
         * Returns the string representation of the ReflectionFunction object
         *
         * @return string The string.
         */
        public function __toString(): string {}
        /**
         * Checks if a function is anonymous
         *
         * @return bool Returns true if the function is anonymous, otherwise false.
         */
        public function isAnonymous(): bool {}
        /**
         * Checks if function is disabled
         *
         * @return bool true if it's disabled, otherwise false
         * @deprecated
         */
        public function isDisabled(): bool {}
        /**
         * Invokes function
         *
         * @param mixed ...$args The passed in argument list. It accepts a variable number of arguments which are passed to the function much like call_user_func() is.
         * @return mixed Returns the result of the invoked function call.
         */
        public function invoke(mixed ...$args): mixed {}
        /**
         * Invokes function args
         *
         * @param array $args The parameters to be passed to the function, as an array, much like call_user_func_array() works.
         * @return mixed Returns the result of the invoked function
         */
        public function invokeArgs(array $args): mixed {}
        /**
         * Returns a dynamically created closure for the function
         *
         * @return \Closure Returns the newly created Closure.
         */
        public function getClosure(): \Closure {}
    }
    /**
     * The ReflectionGenerator class reports information about a generator.
     */
    final class ReflectionGenerator
    {
        /**
         * Constructs a ReflectionGenerator object
         *
         * @param \Generator $generator A generator object.
         */
        public function __construct(\Generator $generator) {}
        /**
         * Gets the currently executing line of the generator
         *
         * @return int Returns the line number of the currently executing statement in the generator.
         */
        public function getExecutingLine(): int {}
        /**
         * Gets the file name of the currently executing generator
         *
         * @return string Returns the full path and file name of the currently executing generator.
         */
        public function getExecutingFile(): string {}
        /**
         * Gets the trace of the executing generator
         *
         * @param int $options The value of $options can be any of the following flags.
         * @return array Returns the trace of the currently executing generator.
         */
        public function getTrace(int $options = DEBUG_BACKTRACE_PROVIDE_OBJECT): array {}
        /**
         * Gets the function name of the generator
         *
         * @return \ReflectionFunctionAbstract Returns a ReflectionFunctionAbstract class. This will be ReflectionFunction for functions, or ReflectionMethod for methods.
         */
        public function getFunction(): \ReflectionFunctionAbstract {}
        /**
         * Gets the $this value of the generator
         *
         * @return ?object Returns the $this value, or null if the generator was not created in a class context.
         */
        public function getThis(): ?object {}
        /**
         * Gets the executing Generator object
         *
         * @return \Generator Returns the currently executing Generator object.
         */
        public function getExecutingGenerator(): \Generator {}
        /**
         * Checks if execution finished
         *
         * @return bool Returns whether the generator finished executing.
         */
        public function isClosed(): bool {}
    }
    /**
     * The ReflectionParameter class retrieves information about function's or method's parameters.
     */
    class ReflectionParameter implements \Reflector
    {
        /**
         * Name of the parameter. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * Clone
         */
        private function __clone(): void {}
        /**
         * Construct
         *
         * @param mixed $function The function to reflect parameters from.
         * @param string|int $param Either an int specifying the position of the parameter (starting with zero), or the parameter name as string.
         */
        public function __construct($function, string|int $param) {}
        /**
         * To string
         *
         * @return string The string.
         */
        public function __toString(): string {}
        /**
         * Gets parameter name
         *
         * @return string The name of the reflected parameter.
         */
        public function getName(): string {}
        /**
         * Checks if passed by reference
         *
         * @return bool true if the parameter is passed in by reference, otherwise false
         */
        public function isPassedByReference(): bool {}
        /**
         * Returns whether this parameter can be passed by value
         *
         * @return bool Returns true if the parameter can be passed by value, false otherwise.
         */
        public function canBePassedByValue(): bool {}
        /**
         * Gets declaring function
         *
         * @return \ReflectionFunctionAbstract A ReflectionFunction object.
         */
        public function getDeclaringFunction(): \ReflectionFunctionAbstract {}
        /**
         * Gets declaring class
         *
         * @return ?\ReflectionClass A ReflectionClass object or null if called on function.
         */
        public function getDeclaringClass(): ?\ReflectionClass {}
        /**
         * Get a ReflectionClass object for the parameter being reflected or null
         *
         * @return ?\ReflectionClass A ReflectionClass object, or null if no type is declared, or the declared type is not a class or interface.
         * @deprecated
         */
        public function getClass(): ?\ReflectionClass {}
        /**
         * Checks if parameter has a type
         *
         * @return bool true if a type is specified, false otherwise.
         */
        public function hasType(): bool {}
        /**
         * Gets a parameter's type
         *
         * @return ?\ReflectionType Returns a ReflectionType object if a parameter type is specified, null otherwise.
         */
        public function getType(): ?\ReflectionType {}
        /**
         * Checks if parameter expects an array
         *
         * @return bool true if an array is expected, false otherwise.
         * @deprecated
         */
        public function isArray(): bool {}
        /**
         * Returns whether parameter MUST be callable
         *
         * @return bool Returns true if the parameter is callable, false if it is not or null on failure.
         * @deprecated
         */
        public function isCallable(): bool {}
        /**
         * Checks if null is allowed
         *
         * @return bool true if null is allowed, otherwise false
         */
        public function allowsNull(): bool {}
        /**
         * Gets parameter position
         *
         * @return int The position of the parameter, left to right, starting at position #0.
         */
        public function getPosition(): int {}
        /**
         * Checks if optional
         *
         * @return bool true if the parameter is optional, otherwise false
         */
        public function isOptional(): bool {}
        /**
         * Checks if a default value is available
         *
         * @return bool true if a default value is available, otherwise false
         */
        public function isDefaultValueAvailable(): bool {}
        /**
         * Gets default parameter value
         *
         * @return mixed The parameters default value.
         */
        public function getDefaultValue(): mixed {}
        /**
         * Returns whether the default value of this parameter is a constant
         *
         * @return bool Returns true if the default value is constant, and false otherwise.
         */
        public function isDefaultValueConstant(): bool {}
        /**
         * Returns the default value's constant name if default value is constant or null
         *
         * @return ?string Returns string on success or null on failure.
         */
        public function getDefaultValueConstantName(): ?string {}
        /**
         * Checks if the parameter is variadic
         *
         * @return bool Returns true if the parameter is variadic, otherwise false.
         */
        public function isVariadic(): bool {}
        /**
         * Checks if a parameter is promoted to a property
         *
         * @return bool true if the parameter is promoted to a property, false otherwise.
         */
        public function isPromoted(): bool {}
        /**
         * Gets Attributes
         *
         * @param ?string $name Filter the results to include only ReflectionAttribute instances for attributes matching this class name.
         * @param int $flags Flags for determining how to filter the results, if $name is provided.
         * @return array Array of attributes, as a ReflectionAttribute object.
         */
        public function getAttributes(?string $name = null, int $flags = 0): array {}
    }
    /**
     * The ReflectionType class reports information about a function's parameter/return type or a class's property type. The Reflection extension declares the following subtypes:
     */
    abstract class ReflectionType implements \Stringable
    {
        /**
         * An object of this class cannot be cloned.
         */
        private function __clone(): void {}
        /**
         * Checks if null is allowed
         *
         * @return bool true if null is allowed, otherwise false
         */
        public function allowsNull(): bool {}
        /**
         * To string
         *
         * @return string Returns the type of the parameter.
         */
        public function __toString(): string {}
    }
    /**
     * A type that is a single name, such as int or a class, with or without a leading question mark.
     */
    class ReflectionNamedType extends \ReflectionType
    {
        /**
         * Get the name of the type as a string
         *
         * @return string Returns the name of the type being reflected.
         */
        public function getName(): string {}
        /**
         * Checks if it is a built-in type
         *
         * @return bool true if it's a built-in type, otherwise false
         */
        public function isBuiltin(): bool {}
    }
    /**
     * A union type, such as int|string, and the types it is made of.
     */
    class ReflectionUnionType extends \ReflectionType
    {
        /**
         * Returns the types included in the union type
         *
         * @return array An array of ReflectionType objects.
         */
        public function getTypes(): array {}
    }
    /**
     * An intersection type, such as Countable&Traversable, and the types it is made of.
     */
    class ReflectionIntersectionType extends \ReflectionType
    {
        /**
         * Returns the types included in the intersection type
         *
         * @return array An array of ReflectionType objects.
         */
        public function getTypes(): array {}
    }
    /**
     * The ReflectionMethod class reports information about a method.
     */
    class ReflectionMethod extends \ReflectionFunctionAbstract
    {
        /**
         * Indicates that the method is static. Prior to PHP 7.4.0, the value was 1.
         */
        public const int IS_STATIC = 16;
        /**
         * Indicates that the method is public. Prior to PHP 7.4.0, the value was 256.
         */
        public const int IS_PUBLIC = 1;
        /**
         * Indicates that the method is protected. Prior to PHP 7.4.0, the value was 512.
         */
        public const int IS_PROTECTED = 2;
        /**
         * Indicates that the method is private. Prior to PHP 7.4.0, the value was 1024.
         */
        public const int IS_PRIVATE = 4;
        /**
         * Indicates that the method is abstract. Prior to PHP 7.4.0, the value was 2.
         */
        public const int IS_ABSTRACT = 64;
        /**
         * Indicates that the method is final. Prior to PHP 7.4.0, the value was 4.
         */
        public const int IS_FINAL = 32;
        /**
         * Class name
         */
        public string $class;
        /**
         * Constructs a ReflectionMethod
         *
         * @param object|string $objectOrMethod Classname or object (instance of the class) that contains the method.
         * @param ?string $method Name of the method.
         */
        public function __construct(object|string $objectOrMethod, ?string $method = null) {}
        /**
         * Creates a new ReflectionMethod
         *
         * @param string $method Class name and method name delimited by ::.
         * @return static Returns a new ReflectionMethod on success.
         */
        public static function createFromMethodName(string $method): static {}
        /**
         * Returns the string representation of the Reflection method object
         *
         * @return string A string representation of this ReflectionMethod instance.
         */
        public function __toString(): string {}
        /**
         * Checks if method is public
         *
         * @return bool true if the method is public, otherwise false
         */
        public function isPublic(): bool {}
        /**
         * Checks if method is private
         *
         * @return bool true if the method is private, otherwise false
         */
        public function isPrivate(): bool {}
        /**
         * Checks if method is protected
         *
         * @return bool true if the method is protected, otherwise false
         */
        public function isProtected(): bool {}
        /**
         * Checks if method is abstract
         *
         * @return bool true if the method is abstract, otherwise false
         */
        public function isAbstract(): bool {}
        /**
         * Checks if method is final
         *
         * @return bool true if the method is final, otherwise false
         */
        public function isFinal(): bool {}
        /**
         * Checks if method is a constructor
         *
         * @return bool true if the method is a constructor, otherwise false
         */
        public function isConstructor(): bool {}
        /**
         * Checks if method is a destructor
         *
         * @return bool true if the method is a destructor, otherwise false
         */
        public function isDestructor(): bool {}
        /**
         * Returns a dynamically created closure for the method
         *
         * @param ?object $object Forbidden for static methods, required for other methods.
         * @return \Closure Returns the newly created Closure.
         */
        public function getClosure(?object $object = null): \Closure {}
        /**
         * Gets the method modifiers
         *
         * @return int A numeric representation of the modifiers. The actual meaning of these modifiers are described under predefined constants.
         */
        public function getModifiers(): int {}
        /**
         * Invoke
         *
         * @param ?object $object The object to invoke the method on. For static methods, pass null to this parameter.
         * @param mixed ...$args Zero or more parameters to be passed to the method. It accepts a variable number of parameters which are passed to the method.
         * @return mixed Returns the method result.
         */
        public function invoke(?object $object, mixed ...$args): mixed {}
        /**
         * Invoke args
         *
         * @param ?object $object The object to invoke the method on. In case of static methods, you can pass null to this parameter.
         * @param array $args The parameters to be passed to the method, as an array.
         * @return mixed Returns the method result.
         */
        public function invokeArgs(?object $object, array $args): mixed {}
        /**
         * Gets declaring class for the reflected method
         *
         * @return \ReflectionClass A ReflectionClass object of the class that the reflected method is part of.
         */
        public function getDeclaringClass(): \ReflectionClass {}
        /**
         * Gets the method prototype (if there is one)
         *
         * @return \ReflectionMethod A ReflectionMethod instance of the method prototype.
         */
        public function getPrototype(): \ReflectionMethod {}
        /**
         * Returns whether a method has a prototype
         *
         * @return bool Returns true if the method has a prototype, otherwise false.
         */
        public function hasPrototype(): bool {}
        /**
         * Set method accessibility
         *
         * @param bool $accessible true to allow accessibility, or false.
         * @deprecated
         */
        public function setAccessible(bool $accessible): void {}
    }
    /**
     * The ReflectionClass class reports information about a class.
     */
    class ReflectionClass implements \Reflector
    {
        /**
         * Indicates the class is abstract because it has some abstract methods.
         */
        public const int IS_IMPLICIT_ABSTRACT = 16;
        /**
         * Indicates the class is abstract because of its definition.
         */
        public const int IS_EXPLICIT_ABSTRACT = 64;
        /**
         * Indicates the class is final.
         */
        public const int IS_FINAL = 32;
        /**
         * Indicates the class is readonly.
         */
        public const int IS_READONLY = 65536;
        /**
         * Indicates that serialize() should not trigger initialization of a lazy object.
         */
        public const int SKIP_INITIALIZATION_ON_SERIALIZE = 8;
        /**
         * Indicates an object destructor should not be called when resetting it as lazy.
         */
        public const int SKIP_DESTRUCTOR = 16;
        /**
         * Name of the class. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * An object of this class cannot be cloned.
         */
        private function __clone(): void {}
        /**
         * Constructs a ReflectionClass
         *
         * @param object|string $objectOrClass Either a string containing the name of the class to reflect, or an object.
         */
        public function __construct(object|string $objectOrClass) {}
        /**
         * Returns the string representation of the ReflectionClass object
         *
         * @return string A string representation of this ReflectionClass instance.
         */
        public function __toString(): string {}
        /**
         * Gets class name
         *
         * @return string The class name.
         */
        public function getName(): string {}
        /**
         * Checks if class is defined internally by an extension, or the core
         *
         * @return bool Returns true if the class is defined internally by an extension or core, or false otherwise.
         */
        public function isInternal(): bool {}
        /**
         * Checks if user defined
         *
         * @return bool Returns true on success or false on failure.
         */
        public function isUserDefined(): bool {}
        /**
         * Checks if class is anonymous
         *
         * @return bool Returns true if the class is anonymous or false otherwise.
         */
        public function isAnonymous(): bool {}
        /**
         * Checks if the class is instantiable
         *
         * @return bool Returns true if the class is instantiable or false otherwise.
         */
        public function isInstantiable(): bool {}
        /**
         * Returns whether this class is cloneable
         *
         * @return bool Returns true if the class is cloneable, false otherwise.
         */
        public function isCloneable(): bool {}
        /**
         * Gets the filename of the file in which the class has been defined
         *
         * @return string|false Returns the filename of the file in which the class has been defined. If the class is defined in the PHP core or in a PHP extension, false is returned.
         */
        public function getFileName(): string|false {}
        /**
         * Gets starting line number
         *
         * @return int|false The starting line number, as an int, or false if unknown.
         */
        public function getStartLine(): int|false {}
        /**
         * Gets end line
         *
         * @return int|false The ending line number of the user defined class, or false if unknown.
         */
        public function getEndLine(): int|false {}
        /**
         * Gets doc comments
         *
         * @return string|false The doc comment if it exists, otherwise false.
         */
        public function getDocComment(): string|false {}
        /**
         * Gets the constructor of the class
         *
         * @return ?\ReflectionMethod A ReflectionMethod object reflecting the class' constructor, or null if the class has no constructor.
         */
        public function getConstructor(): ?\ReflectionMethod {}
        /**
         * Checks if method is defined
         *
         * @param string $name Name of the method being checked for.
         * @return bool true if it has the method, otherwise false
         */
        public function hasMethod(string $name): bool {}
        /**
         * Gets a ReflectionMethod for a class method
         *
         * @param string $name The method name to reflect.
         * @return \ReflectionMethod A ReflectionMethod.
         */
        public function getMethod(string $name): \ReflectionMethod {}
        /**
         * Gets an array of methods
         *
         * @param ?int $filter Filter the results to include only methods with certain attributes. Defaults to no filtering.
         * @return array An array of ReflectionMethod objects reflecting each method.
         */
        public function getMethods(?int $filter = null): array {}
        /**
         * Checks if property is defined
         *
         * @param string $name Name of the property being checked for.
         * @return bool true if it has the property, otherwise false
         */
        public function hasProperty(string $name): bool {}
        /**
         * Gets a ReflectionProperty for a class's property
         *
         * @param string $name The property name.
         * @return \ReflectionProperty A ReflectionProperty.
         */
        public function getProperty(string $name): \ReflectionProperty {}
        /**
         * Gets properties
         *
         * @param ?int $filter The optional filter, for filtering desired property types. It's configured using the ReflectionProperty constants, and defaults to all property types.
         * @return array An array of ReflectionProperty objects.
         */
        public function getProperties(?int $filter = null): array {}
        /**
         * Checks if constant is defined
         *
         * @param string $name The name of the constant being checked for.
         * @return bool true if the constant is defined, otherwise false.
         */
        public function hasConstant(string $name): bool {}
        /**
         * Gets constants
         *
         * @param ?int $filter The optional filter, for filtering desired constant visibilities. It's configured using the ReflectionClassConstant constants, and defaults to all constant visibilities.
         * @return array An array of constants, where the keys hold the name and the values the value of the constants.
         */
        public function getConstants(?int $filter = null): array {}
        /**
         * Gets class constants
         *
         * @param ?int $filter The optional filter, for filtering desired constant visibilities. It's configured using the ReflectionClassConstant constants, and defaults to all constant visibilities.
         * @return array An array of ReflectionClassConstant objects.
         */
        public function getReflectionConstants(?int $filter = null): array {}
        /**
         * Gets defined constant
         *
         * @param string $name The name of the class constant to get.
         * @return mixed Value of the constant with the name $name. Returns false if the constant was not found in the class.
         */
        public function getConstant(string $name): mixed {}
        /**
         * Gets a ReflectionClassConstant for a class's constant
         *
         * @param string $name The class constant name.
         * @return \ReflectionClassConstant|false A ReflectionClassConstant, or false on failure.
         */
        public function getReflectionConstant(string $name): \ReflectionClassConstant|false {}
        /**
         * Gets the interfaces
         *
         * @return array An associative array of interfaces, with keys as interface names and the array values as ReflectionClass objects.
         */
        public function getInterfaces(): array {}
        /**
         * Gets the interface names
         *
         * @return array A numerical array with interface names as the values.
         */
        public function getInterfaceNames(): array {}
        /**
         * Checks if the class is an interface
         *
         * @return bool Returns true if the class is an interface or false otherwise.
         */
        public function isInterface(): bool {}
        /**
         * Returns an array of traits used by this class
         *
         * @return array Returns an array with trait names in keys and instances of trait's ReflectionClass in values.
         */
        public function getTraits(): array {}
        /**
         * Returns an array of names of traits used by this class
         *
         * @return array Returns an array with trait names in values.
         */
        public function getTraitNames(): array {}
        /**
         * Returns an array of trait aliases
         *
         * @return array Returns an array with new method names in keys and original names (in the format "TraitName::original") in values.
         */
        public function getTraitAliases(): array {}
        /**
         * Returns whether this is a trait
         *
         * @return bool Returns true if this is a trait, false otherwise.
         */
        public function isTrait(): bool {}
        /**
         * Returns whether this is an enum
         *
         * @return bool Returns true if this is an enum, false otherwise.
         */
        public function isEnum(): bool {}
        /**
         * Checks if class is abstract
         *
         * @return bool Returns true if the class is abstract or false otherwise.
         */
        public function isAbstract(): bool {}
        /**
         * Checks if class is final
         *
         * @return bool Returns true if the class is final or false otherwise.
         */
        public function isFinal(): bool {}
        /**
         * Checks if class is readonly
         *
         * @return bool true if a class is readonly, false otherwise.
         */
        public function isReadOnly(): bool {}
        /**
         * Gets the class modifiers
         *
         * @return int Returns bitmask of modifier constants.
         */
        public function getModifiers(): int {}
        /**
         * Checks class for instance
         *
         * @param object $object The object being compared to.
         * @return bool Returns true if the object is an instance of the class, or false otherwise.
         */
        public function isInstance(object $object): bool {}
        /**
         * Creates a new class instance from given arguments
         *
         * @param mixed ...$args Accepts a variable number of arguments which are passed to the class constructor, much like call_user_func().
         */
        public function newInstance(mixed ...$args): object {}
        /**
         * Creates a new class instance without invoking the constructor
         */
        public function newInstanceWithoutConstructor(): object {}
        /**
         * Creates a new class instance from given arguments
         *
         * @param array $args The parameters to be passed to the class constructor as an array.
         * @return ?object Returns a new instance of the class, or null on failure.
         */
        public function newInstanceArgs(array $args = []): ?object {}
        /**
         * Creates a new lazy ghost instance
         *
         * @param callable $initializer The initializer is a callback with the following signature:
         * @param int $options $options can be a combination of the following flags:
         * @return object Returns a lazy ghost instance. If the object has no properties, or if all its properties are static or virtual, a normal (non-lazy) instance is returned. See also Lifecycle of Lazy Objects.
         */
        public function newLazyGhost(callable $initializer, int $options = 0): object {}
        /**
         * Creates a new lazy proxy instance
         *
         * @param callable $factory The factory is a callback with the following signature:
         * @return object Returns a lazy proxy instance. If the object has no properties, or if all its properties are static or virtual, a normal (non-lazy) instance is returned. See also Lifecycle of Lazy Objects.
         */
        public function newLazyProxy(callable $factory, int $options = 0): object {}
        /**
         * Resets an object and marks it as lazy
         *
         * @param object $object A non-lazy object, or an initialized lazy object.
         * @param callable $initializer An initializer callback with the same signature and purpose as in ReflectionClass::newLazyGhost().
         * @param int $options $options can be a combination of the following flags:
         */
        public function resetAsLazyGhost(object $object, callable $initializer, int $options = 0): void {}
        /**
         * Resets an object and marks it as lazy
         *
         * @param object $object A non-lazy object, or an initialized lazy object.
         * @param callable $factory An factory callback with the same signature and purpose as in ReflectionClass::newLazyProxy().
         */
        public function resetAsLazyProxy(object $object, callable $factory, int $options = 0): void {}
        /**
         * Forces initialization of a lazy object
         *
         * @param object $object The object to initialize.
         * @return object If $object is a lazy proxy, returns its real instance. Otherwise, returns $object itself.
         */
        public function initializeLazyObject(object $object): object {}
        /**
         * Checks if an object is lazy and uninitialized
         *
         * @param object $object The object to check.
         * @return bool Returns true if $object is an uninitialized lazy object, false otherwise.
         */
        public function isUninitializedLazyObject(object $object): bool {}
        /**
         * Marks a lazy object as initialized without calling the initializer or factory
         *
         * @param object $object The object to mark as initialized.
         * @return object Returns $object.
         */
        public function markLazyObjectAsInitialized(object $object): object {}
        /**
         * Gets lazy initializer
         *
         * @param object $object The object from which to get the initializer.
         * @return ?callable Returns the initializer if the object is an uninitialized lazy object, null otherwise.
         */
        public function getLazyInitializer(object $object): ?callable {}
        /**
         * Gets parent class
         *
         * @return \ReflectionClass|false A ReflectionClass or false if there's no parent.
         */
        public function getParentClass(): \ReflectionClass|false {}
        /**
         * Checks if a subclass
         *
         * @param \ReflectionClass|string $class Either the name of the class as string or a ReflectionClass object of the class to check against.
         * @return bool Returns true if the class is a subclass of the specified class or interface, or false otherwise.
         */
        public function isSubclassOf(\ReflectionClass|string $class): bool {}
        /**
         * Gets static properties
         *
         * @return array The static properties, as an array.
         */
        public function getStaticProperties(): array {}
        /**
         * Gets static property value
         *
         * @param string $name The name of the static property for which to return a value.
         * @param mixed $default A default value to return in case the class does not declare a static property with the given $name. If the property does not exist and this argument is omitted, a ReflectionException is thrown.
         * @return mixed The value of the static property.
         */
        public function getStaticPropertyValue(string $name, mixed $default = null): mixed {}
        /**
         * Sets static property value
         *
         * @param string $name Property name.
         * @param mixed $value New property value.
         */
        public function setStaticPropertyValue(string $name, mixed $value): void {}
        /**
         * Gets default properties
         *
         * @return array An array of default properties, with the key being the name of the property and the value being the default value of the property or null if the property doesn't have a default value. The function does not distinguish between static and non static properties and does not take visibility modifiers into account.
         */
        public function getDefaultProperties(): array {}
        /**
         * Check whether this class is iterable
         *
         * @return bool Returns true if the class is iterable or false otherwise.
         */
        public function isIterable(): bool {}
        /**
         * ReflectionClass::isIterable()
         */
        public function isIterateable(): bool {}
        /**
         * Implements interface
         *
         * @param \ReflectionClass|string $interface The interface name.
         * @return bool Returns true on success or false on failure.
         */
        public function implementsInterface(\ReflectionClass|string $interface): bool {}
        /**
         * Gets a ReflectionExtension object for the extension which defined the class
         *
         * @return ?\ReflectionExtension A ReflectionExtension object representing the extension which defined the class, or null for user-defined classes.
         */
        public function getExtension(): ?\ReflectionExtension {}
        /**
         * Gets the name of the extension which defined the class
         *
         * @return string|false The name of the extension which defined the class, or false for user-defined classes.
         */
        public function getExtensionName(): string|false {}
        /**
         * Checks if in namespace
         *
         * @return bool Returns true if the class is in specified namespace or false otherwise.
         */
        public function inNamespace(): bool {}
        /**
         * Gets namespace name
         *
         * @return string The namespace name.
         */
        public function getNamespaceName(): string {}
        /**
         * Gets short name
         *
         * @return string The class short name.
         */
        public function getShortName(): string {}
        /**
         * Gets Attributes
         *
         * @param ?string $name Filter the results to include only ReflectionAttribute instances for attributes matching this class name.
         * @param int $flags Flags for determining how to filter the results, if $name is provided.
         * @return array Array of attributes, as a ReflectionAttribute object.
         */
        public function getAttributes(?string $name = null, int $flags = 0): array {}
    }
    /**
     * The ReflectionObject class reports information about an object.
     */
    class ReflectionObject extends \ReflectionClass
    {
        /**
         * Constructs a ReflectionObject
         *
         * @param object $object An object instance.
         */
        public function __construct(object $object) {}
    }
    /**
     * The ReflectionProperty class reports information about class properties.
     */
    class ReflectionProperty implements \Reflector
    {
        /**
         * Indicates static properties. Prior to PHP 7.4.0, the value was 1.
         */
        public const int IS_STATIC = 16;
        /**
         * Indicates readonly properties. Available as of PHP 8.1.0.
         */
        public const int IS_READONLY = 128;
        /**
         * Indicates public properties. Prior to PHP 7.4.0, the value was 256.
         */
        public const int IS_PUBLIC = 1;
        /**
         * Indicates protected properties. Prior to PHP 7.4.0, the value was 512.
         */
        public const int IS_PROTECTED = 2;
        /**
         * Indicates private properties. Prior to PHP 7.4.0, the value was 1024.
         */
        public const int IS_PRIVATE = 4;
        /**
         * Indicates the property is abstract. Available as of PHP 8.4.0.
         */
        public const int IS_ABSTRACT = 64;
        /**
         * Available as of PHP 8.4.0.
         */
        public const int IS_PROTECTED_SET = 2048;
        /**
         * Available as of PHP 8.4.0.
         */
        public const int IS_PRIVATE_SET = 4096;
        /**
         * Available as of PHP 8.4.0.
         */
        public const int IS_VIRTUAL = 512;
        /**
         * Indicates the property is final. Available as of PHP 8.4.0.
         */
        public const int IS_FINAL = 32;
        /**
         * Name of the property. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * Name of the class where the property is defined. Read-only, throws ReflectionException in attempt to write.
         */
        public string $class;
        /**
         * Clone
         */
        private function __clone(): void {}
        /**
         * Construct a ReflectionProperty object
         *
         * @param object|string $class Either a string containing the name of the class to reflect, or an object.
         * @param string $property The name of the property being reflected.
         */
        public function __construct(object|string $class, string $property) {}
        /**
         * To string
         *
         * @return string A string representation of this ReflectionProperty instance.
         */
        public function __toString(): string {}
        /**
         * Gets property name
         *
         * @return string The name of the reflected property.
         */
        public function getName(): string {}
        /**
         * Gets the mangled name of the property
         *
         * @return string The mangled name of the reflected property.
         */
        public function getMangledName(): string {}
        /**
         * Gets value
         *
         * @param ?object $object If the property is non-static an object must be provided to fetch the property from. If you want to fetch the default property without providing an object use ReflectionClass::getDefaultProperties() instead.
         * @return mixed The current value of the property.
         */
        public function getValue(?object $object = null): mixed {}
        /**
         * Set property value
         *
         * @param mixed $value The new value.
         */
        public function setValue(mixed $objectOrValue, mixed $value = null): void {}
        /**
         * Returns the value of a property, bypassing a get hook if defined
         *
         * @param object $object The object from which to retrieve a value.
         * @return mixed The stored value of the property, bypassing a get hook if defined.
         */
        public function getRawValue(object $object): mixed {}
        /**
         * Sets the value of a property, bypassing a set hook if defined
         *
         * @param object $object The object on which to set the property value.
         * @param mixed $value The value to write. It must still be valid according to the property's type.
         */
        public function setRawValue(object $object, mixed $value): void {}
        /**
         * Set raw property value without triggering lazy initialization
         *
         * @param object $object The object to change the property on.
         * @param mixed $value The new value.
         */
        public function setRawValueWithoutLazyInitialization(object $object, mixed $value): void {}
        /**
         * Marks property as non-lazy
         *
         * @param object $object The object to mark the property on.
         */
        public function skipLazyInitialization(object $object): void {}
        /**
         * Checks whether a property is lazy
         *
         * @param object $object The object to check the property on.
         * @return bool Returns true if the property is lazy, false otherwise.
         */
        public function isLazy(object $object): bool {}
        /**
         * Checks whether a property is initialized
         *
         * @param ?object $object If the property is non-static an object must be provided to fetch the property from.
         * @return bool Returns false for typed properties prior to initialization, and for properties that have been explicitly unset(). For all other properties true will be returned.
         */
        public function isInitialized(?object $object = null): bool {}
        /**
         * Checks if property is public
         *
         * @return bool true if the property is marked public, false otherwise.
         */
        public function isPublic(): bool {}
        /**
         * Checks if property is private
         *
         * @return bool true if the property is private, false otherwise.
         */
        public function isPrivate(): bool {}
        /**
         * Checks if property is protected
         *
         * @return bool true if the property is protected, false otherwise.
         */
        public function isProtected(): bool {}
        /**
         * Checks if property is private for writing
         *
         * @return bool true if the property is private(set), false otherwise.
         */
        public function isPrivateSet(): bool {}
        /**
         * Checks whether the property is protected for writing
         *
         * @return bool true if the property is protected(set), false otherwise.
         */
        public function isProtectedSet(): bool {}
        /**
         * Checks if property is static
         *
         * @return bool true if the property is static, false otherwise.
         */
        public function isStatic(): bool {}
        /**
         * Checks if property is readonly
         *
         * @return bool true if the property is readonly, false otherwise.
         */
        public function isReadOnly(): bool {}
        /**
         * Checks if property is a default property
         *
         * @return bool true if the property was declared at compile-time, or false if it was created at run-time.
         */
        public function isDefault(): bool {}
        /**
         * Checks if property is a dynamic property
         *
         * @return bool true if the property was declared at run-time, or false if it was created at compile-time.
         */
        public function isDynamic(): bool {}
        /**
         * Determines if a property is abstract
         *
         * @return bool Returns true if the property is marked abstract, false otherwise.
         */
        public function isAbstract(): bool {}
        /**
         * Determines if a property is virtual
         *
         * @return bool Returns true if the property is virtual, false otherwise.
         */
        public function isVirtual(): bool {}
        /**
         * Checks if property is promoted
         *
         * @return bool true if the property is promoted, false otherwise.
         */
        public function isPromoted(): bool {}
        /**
         * Gets the property modifiers
         *
         * @return int A numeric representation of the modifiers. The actual meaning of these modifiers are described under predefined constants.
         */
        public function getModifiers(): int {}
        /**
         * Gets declaring class
         *
         * @return \ReflectionClass A ReflectionClass object.
         */
        public function getDeclaringClass(): \ReflectionClass {}
        /**
         * Gets the property doc comment
         *
         * @return string|false The doc comment if it exists, otherwise false.
         */
        public function getDocComment(): string|false {}
        /**
         * Set property accessibility
         *
         * @param bool $accessible true to allow accessibility, or false.
         * @deprecated
         */
        public function setAccessible(bool $accessible): void {}
        /**
         * Gets a property's type
         *
         * @return ?\ReflectionType Returns a ReflectionType if the property has a type, and null otherwise.
         */
        public function getType(): ?\ReflectionType {}
        /**
         * Returns the parameter type of a setter hook
         */
        public function getSettableType(): ?\ReflectionType {}
        /**
         * Checks if property has a type
         *
         * @return bool true if a type is specified, false otherwise.
         */
        public function hasType(): bool {}
        /**
         * Checks if property has a default value declared
         *
         * @return bool If the property has any default value (including null) true is returned; if the property is typed without a default value declared or is a dynamic property, false is returned.
         */
        public function hasDefaultValue(): bool {}
        /**
         * Returns the default value declared for a property
         *
         * @return mixed The default value if the property has any default value (including null). If there is no default value, then null is returned. It is not possible to differentiate between a null default value and an uninitialized typed property. Use ReflectionProperty::hasDefaultValue() to detect the difference.
         */
        public function getDefaultValue(): mixed {}
        /**
         * Gets Attributes
         *
         * @param ?string $name Filter the results to include only ReflectionAttribute instances for attributes matching this class name.
         * @param int $flags Flags for determining how to filter the results, if $name is provided.
         * @return array Array of attributes, as a ReflectionAttribute object.
         */
        public function getAttributes(?string $name = null, int $flags = 0): array {}
        /**
         * Returns whether the property has any hooks defined
         *
         * @return bool Returns true if the property has at least one hook defined, false otherwise.
         */
        public function hasHooks(): bool {}
        /**
         * Returns an array of all hooks on this property
         *
         * @return array An array of ReflectionMethod objects keyed by the hook they are for. For example, a property with both get and set hooks will return a 2 element array with string keys get and set, each of which are a ReflectionMethod object. The order in which they are returned is explicitly undefined. If no hooks are defined, an empty array is returned.
         */
        public function getHooks(): array {}
        /**
         * Returns whether the property has a given hook defined
         *
         * @return bool Returns true if the hook is defined on this property, false if not.
         */
        public function hasHook(\PropertyHookType $type): bool {}
        /**
         * Returns a reflection object for a specified hook
         *
         * @return ?\ReflectionMethod If the requested hook is defined, a ReflectionMethod instance will be returned. If not, the method will return null
         */
        public function getHook(\PropertyHookType $type): ?\ReflectionMethod {}
        /**
         * Determines if this property is final or not
         *
         * @return bool Returns true if the property is explicitly marked final, or if it is implicitly final due to being private(set). Returns false otherwise.
         */
        public function isFinal(): bool {}
    }
    /**
     * The ReflectionClassConstant class reports information about a class constant.
     */
    class ReflectionClassConstant implements \Reflector
    {
        /**
         * Indicates public constants. Prior to PHP 7.4.0, the value was 256.
         */
        public const int IS_PUBLIC = 1;
        /**
         * Indicates protected constants. Prior to PHP 7.4.0, the value was 512.
         */
        public const int IS_PROTECTED = 2;
        /**
         * Indicates private constants. Prior to PHP 7.4.0, the value was 1024.
         */
        public const int IS_PRIVATE = 4;
        /**
         * Indicates final constants. Available as of PHP 8.1.0.
         */
        public const int IS_FINAL = 32;
        /**
         * Name of the class constant. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * Name of the class where the class constant is defined. Read-only, throws ReflectionException in attempt to write.
         */
        public string $class;
        /**
         * An object of this class cannot be cloned.
         */
        private function __clone(): void {}
        /**
         * Constructs a ReflectionClassConstant
         *
         * @param object|string $class Either a string containing the name of the class to reflect, or an object.
         * @param string $constant The name of the class constant.
         */
        public function __construct(object|string $class, string $constant) {}
        /**
         * Returns the string representation of the ReflectionClassConstant object
         *
         * @return string A string representation of this ReflectionClassConstant instance.
         */
        public function __toString(): string {}
        /**
         * Get name of the constant
         *
         * @return string Returns the constant's name.
         */
        public function getName(): string {}
        /**
         * Gets value
         *
         * @return mixed The value of the class constant.
         */
        public function getValue(): mixed {}
        /**
         * Checks if class constant is public
         *
         * @return bool true if the class constant is public, otherwise false
         */
        public function isPublic(): bool {}
        /**
         * Checks if class constant is private
         *
         * @return bool true if the class constant is private, otherwise false
         */
        public function isPrivate(): bool {}
        /**
         * Checks if class constant is protected
         *
         * @return bool true if the class constant is protected, otherwise false
         */
        public function isProtected(): bool {}
        /**
         * Checks if class constant is final
         *
         * @return bool true if the class constant is final, otherwise false
         */
        public function isFinal(): bool {}
        /**
         * Gets the class constant modifiers
         *
         * @return int A numeric representation of the modifiers. The actual meaning of these modifiers are described under predefined constants.
         */
        public function getModifiers(): int {}
        /**
         * Gets declaring class
         *
         * @return \ReflectionClass A ReflectionClass object.
         */
        public function getDeclaringClass(): \ReflectionClass {}
        /**
         * Gets doc comments
         *
         * @return string|false The doc comment if it exists, otherwise false
         */
        public function getDocComment(): string|false {}
        /**
         * Gets Attributes
         *
         * @param ?string $name Filter the results to include only ReflectionAttribute instances for attributes matching this class name.
         * @param int $flags Flags for determining how to filter the results, if $name is provided.
         * @return array Array of attributes, as a ReflectionAttribute object.
         */
        public function getAttributes(?string $name = null, int $flags = 0): array {}
        /**
         * Checks if class constant is an Enum case
         *
         * @return bool true if the class constant is an Enum case; false otherwise.
         */
        public function isEnumCase(): bool {}
        /**
         * Checks if deprecated
         *
         * @return bool true if it's deprecated, otherwise false
         */
        public function isDeprecated(): bool {}
        /**
         * Checks if class constant has a type
         *
         * @return bool true if a type is specified, false otherwise.
         */
        public function hasType(): bool {}
        /**
         * Gets a class constant's type
         *
         * @return ?\ReflectionType Returns a ReflectionType object if a constant type is specified, null otherwise.
         */
        public function getType(): ?\ReflectionType {}
    }
    /**
     * The ReflectionExtension class reports information about an extension.
     */
    class ReflectionExtension implements \Reflector
    {
        /**
         * Name of the extension, same as calling the ReflectionExtension::getName() method.
         */
        public string $name;
        /**
         * Clones
         */
        private function __clone(): void {}
        /**
         * Constructs a ReflectionExtension
         *
         * @param string $name Name of the extension.
         */
        public function __construct(string $name) {}
        /**
         * To string
         *
         * @return string Returns the exported extension as a string, in the same way as the ReflectionExtension::export().
         */
        public function __toString(): string {}
        /**
         * Gets extension name
         *
         * @return string The extensions name.
         */
        public function getName(): string {}
        /**
         * Gets extension version
         *
         * @return ?string The version of the extension, or null if the extension has no version.
         */
        public function getVersion(): ?string {}
        /**
         * Gets extension functions
         *
         * @return array An associative array of ReflectionFunction objects, for each function defined in the extension with the keys being the function names. If no function are defined, an empty array is returned.
         */
        public function getFunctions(): array {}
        /**
         * Gets constants
         *
         * @return array An associative array with constant names as keys.
         */
        public function getConstants(): array {}
        /**
         * Gets extension ini entries
         *
         * @return array An associative array with the ini entries as keys, with their defined values as values.
         */
        public function getINIEntries(): array {}
        /**
         * Gets classes
         *
         * @return array An array of ReflectionClass objects, one for each class within the extension. If no classes are defined, an empty array is returned.
         */
        public function getClasses(): array {}
        /**
         * Gets class names
         *
         * @return array An array of class names, as defined in the extension. If no classes are defined, an empty array is returned.
         */
        public function getClassNames(): array {}
        /**
         * Gets dependencies
         *
         * @return array An associative array with dependencies as keys and either Required, Optional or Conflicts as the values.
         */
        public function getDependencies(): array {}
        /**
         * Print extension info
         */
        public function info(): void {}
        /**
         * Returns whether this extension is persistent
         *
         * @return bool Returns true for extensions loaded by extension, false otherwise.
         */
        public function isPersistent(): bool {}
        /**
         * Returns whether this extension is temporary
         *
         * @return bool Returns true for extensions loaded by dl(), false otherwise.
         */
        public function isTemporary(): bool {}
    }
    /**
     * The ReflectionZendExtension class reports information about a zend extension.
     */
    class ReflectionZendExtension implements \Reflector
    {
        /**
         * Name of the extension. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * Clone handler
         */
        private function __clone(): void {}
        /**
         * Constructs a ReflectionZendExtension object
         *
         * @param string $name The extension name.
         */
        public function __construct(string $name) {}
        /**
         * To string handler
         */
        public function __toString(): string {}
        /**
         * Gets name
         */
        public function getName(): string {}
        /**
         * Gets version
         */
        public function getVersion(): string {}
        /**
         * Gets author
         */
        public function getAuthor(): string {}
        /**
         * Gets URL
         */
        public function getURL(): string {}
        /**
         * Gets copyright
         */
        public function getCopyright(): string {}
    }
    /**
     * The ReflectionReference class provides information about a reference.
     */
    final class ReflectionReference
    {
        /**
         * Create a ReflectionReference from an array element
         *
         * @param array $array The array which contains the potential reference.
         * @param string|int $key The key; either an int or a string.
         * @return ?\ReflectionReference Returns a ReflectionReference instance if $array[$key] is a reference, or null otherwise.
         */
        public static function fromArrayElement(array $array, string|int $key): ?\ReflectionReference {}
        /**
         * Get unique ID of a reference
         *
         * @return string Returns a string of unspecified format.
         */
        public function getId(): string {}
        /**
         * An object of this class cannot be cloned.
         */
        private function __clone(): void {}
        /**
         * Private constructor to disallow direct instantiation
         */
        private function __construct() {}
    }
    /**
     * The ReflectionAttribute class provides information about an Attribute.
     */
    class ReflectionAttribute implements \Reflector
    {
        /**
         * Retrieve attributes using an $instanceof check. Used as the $flags argument of ReflectionClass::getAttributes() and the equivalent methods of the other reflection classes. When set, the $name argument matches attributes whose class is the given class or a subclass of it, or implements the given interface, instead of only matching the exact class name.
         */
        public const int IS_INSTANCEOF = 2;
        /**
         * The name of the attribute.
         */
        public string $name;
        /**
         * Gets the name of the attribute
         *
         * @return string The name of the attribute.
         */
        public function getName(): string {}
        /**
         * Returns the target on which the attribute is declared
         *
         * @return int Returns the corresponding Attribute::TARGET_* constant. The permitted targets of the attribute class can instead be obtained from the flags property of its Attribute instance.
         */
        public function getTarget(): int {}
        /**
         * Returns whether the attribute of this name has been repeated on a code element
         *
         * @return bool Returns true when attribute is used repeatedly, otherwise false.
         */
        public function isRepeated(): bool {}
        /**
         * Gets the arguments passed to the attribute
         *
         * @return array The arguments passed to the attribute, with integer keys for positional arguments and string keys for named arguments.
         */
        public function getArguments(): array {}
        /**
         * Instantiates the attribute class represented by this ReflectionAttribute class and arguments
         *
         * @return object New instance of the attribute.
         */
        public function newInstance(): object {}
        /**
         * The __toString() method allows a class to decide how it will react when it is treated like a string. For example, what echo $obj; will print.
         */
        public function __toString(): string {}
        /**
         * An object of this class cannot be cloned.
         */
        private function __clone(): void {}
        /**
         * Private constructor to disallow direct instantiation
         */
        private function __construct() {}
    }
    /**
     * The ReflectionEnum class reports information about an Enum.
     */
    class ReflectionEnum extends \ReflectionClass
    {
        /**
         * Instantiates a ReflectionEnum object
         *
         * @param object|string $objectOrClass An enum instance or a name.
         */
        public function __construct(object|string $objectOrClass) {}
        /**
         * Checks for a case on an Enum
         *
         * @param string $name The case to check for.
         * @return bool true if the case is defined, false if not.
         */
        public function hasCase(string $name): bool {}
        /**
         * Returns a specific case of an Enum
         *
         * @param string $name The name of the case to retrieve.
         * @return \ReflectionEnumUnitCase An instance of ReflectionEnumUnitCase or ReflectionEnumBackedCase, as appropriate.
         */
        public function getCase(string $name): \ReflectionEnumUnitCase {}
        /**
         * Returns a list of all cases on an Enum
         *
         * @return array An array of Enum reflection objects, one for each case in the Enum. For a Unit Enum, they will all be instances of ReflectionEnumUnitCase. For a Backed Enum, they will all be instances of ReflectionEnumBackedCase.
         */
        public function getCases(): array {}
        /**
         * Determines if an Enum is a Backed Enum
         *
         * @return bool true if the Enum has a backing scalar, false if not.
         */
        public function isBacked(): bool {}
        /**
         * Gets the backing type of an Enum, if any
         *
         * @return ?\ReflectionNamedType An instance of ReflectionNamedType, or null if the Enum has no backing type.
         */
        public function getBackingType(): ?\ReflectionNamedType {}
    }
    /**
     * The ReflectionEnumUnitCase class reports information about an Enum unit case, which has no scalar equivalent.
     */
    class ReflectionEnumUnitCase extends \ReflectionClassConstant
    {
        /**
         * Instantiates a ReflectionEnumUnitCase object
         *
         * @param object|string $class An enum instance or a name.
         * @param string $constant An enum constant name.
         */
        public function __construct(object|string $class, string $constant) {}
        /**
         * Gets the reflection of the enum of this case
         *
         * @return \ReflectionEnum A ReflectionEnum instance describing the Enum this case belongs to.
         */
        public function getEnum(): \ReflectionEnum {}
        /**
         * Gets the enum case object described by this reflection object
         *
         * @return \UnitEnum The enum case object described by this reflection object.
         */
        public function getValue(): \UnitEnum {}
    }
    /**
     * The ReflectionEnumBackedCase class reports information about an Enum backed case, which has a scalar equivalent.
     */
    class ReflectionEnumBackedCase extends \ReflectionEnumUnitCase
    {
        /**
         * Instantiates a ReflectionEnumBackedCase object
         *
         * @param object|string $class An enum instance or a name.
         * @param string $constant An enum constant name.
         */
        public function __construct(object|string $class, string $constant) {}
        /**
         * Gets the scalar value backing this Enum case
         *
         * @return string|int The scalar equivalent of this enum case.
         */
        public function getBackingValue(): string|int {}
    }
    /**
     * Reports on a fiber: the callable it runs, where it is suspended and its call stack.
     */
    final class ReflectionFiber
    {
        /**
         * Constructs a ReflectionFiber object
         *
         * @param \Fiber $fiber The Fiber to reflect.
         */
        public function __construct(\Fiber $fiber) {}
        /**
         * Get the reflected Fiber instance
         *
         * @return \Fiber The Fiber instance being reflected.
         */
        public function getFiber(): \Fiber {}
        /**
         * Get the file name of the current execution point
         *
         * @return ?string The full path and file name of the reflected fiber. If the reflected fiber is used outside a user-defined function, null is returned.
         */
        public function getExecutingFile(): ?string {}
        /**
         * Get the line number of the current execution point
         *
         * @return ?int The line number of the current execution point in the fiber.
         */
        public function getExecutingLine(): ?int {}
        /**
         * Gets the callable used to create the Fiber
         *
         * @return callable The callable used to create the Fiber.
         */
        public function getCallable(): callable {}
        /**
         * Get the backtrace of the current execution point
         *
         * @param int $options The value of $options can be any of the following flags.
         * @return array The backtrace of the current execution point in the fiber.
         */
        public function getTrace(int $options = DEBUG_BACKTRACE_PROVIDE_OBJECT): array {}
    }
    /**
     * The ReflectionConstant class reports information about a global constant.
     */
    class ReflectionConstant implements \Reflector
    {
        /**
         * Name of the constant. Read-only, throws ReflectionException in attempt to write.
         */
        public string $name;
        /**
         * Constructs a ReflectionConstant
         *
         * @param string $name The name of the constant.
         */
        public function __construct(string $name) {}
        /**
         * Gets name
         *
         * @return string The constants name, which is composed of its namespace and name.
         */
        public function getName(): string {}
        /**
         * Gets namespace name
         *
         * @return string The namespace name, or an empty string for the global namespace.
         */
        public function getNamespaceName(): string {}
        /**
         * Gets short name
         *
         * @return string The short name of the constant.
         */
        public function getShortName(): string {}
        /**
         * Gets value
         *
         * @return mixed The value of the constant.
         */
        public function getValue(): mixed {}
        /**
         * Checks if deprecated
         *
         * @return bool true if it's deprecated, otherwise false
         */
        public function isDeprecated(): bool {}
        /**
         * Gets name of the defining file
         *
         * @return string|false Returns the filename of the file in which the constant has been defined. If the constant is defined in the PHP core or in a PHP extension, false is returned.
         */
        public function getFileName(): string|false {}
        /**
         * Gets ReflectionExtension of the defining extension
         *
         * @return ?\ReflectionExtension A ReflectionExtension object representing the extension which defined the constant, or null for user-defined constants.
         */
        public function getExtension(): ?\ReflectionExtension {}
        /**
         * Gets name of the defining extension
         *
         * @return string|false The name of the extension which defined the constant, or false for user-defined constants.
         */
        public function getExtensionName(): string|false {}
        /**
         * Returns string representation
         *
         * @return string A string representation of this ReflectionConstant instance.
         */
        public function __toString(): string {}
        /**
         * Gets Attributes
         *
         * @param ?string $name Filter the results to include only ReflectionAttribute instances for attributes matching this class name.
         * @param int $flags Flags for determining how to filter the results, if $name is provided.
         * @return array Array of attributes, as ReflectionAttribute objects.
         */
        public function getAttributes(?string $name = null, int $flags = 0): array {}
    }
    /**
     * The PropertyHookType enum lists the legal types of property hook.
     */
    enum PropertyHookType: string
    {
        /**
         * The hook that runs when the property is read.
         */
        case Get = 'get';
        /**
         * The hook that runs when the property is written.
         */
        case Set = 'set';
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
}
