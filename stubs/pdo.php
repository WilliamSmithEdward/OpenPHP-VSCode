<?php

// Declarations of PHP's `pdo` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Return an array of available PDO drivers
     *
     * @return array PDO::getAvailableDrivers() returns an array of PDO driver names. If no drivers are available, it returns an empty array.
     */
    function pdo_drivers(): array {}
    /**
     * Represents an error raised by PDO. You should not throw a PDOException from your own code.
     */
    class PDOException extends \RuntimeException
    {
        /**
         * SQLSTATE error code. Use PDOException::getCode() to access it.
         */
        protected $code;
        /**
         * Corresponds to PDO::errorInfo() or PDOStatement::errorInfo()
         */
        public ?array $errorInfo;
    }
    /**
     * Represents a connection between PHP and a database server.
     */
    class PDO
    {
        /**
         * Represents the SQL NULL data type.
         */
        public const int PARAM_NULL = 0;
        /**
         * Represents a boolean data type.
         */
        public const int PARAM_BOOL = 5;
        /**
         * Represents the SQL INTEGER data type.
         */
        public const int PARAM_INT = 1;
        /**
         * Represents the SQL CHAR, VARCHAR, or other string data type.
         */
        public const int PARAM_STR = 2;
        /**
         * Represents the SQL large object data type.
         */
        public const int PARAM_LOB = 3;
        /**
         * Represents a recordset type. Not currently supported by any drivers.
         */
        public const int PARAM_STMT = 4;
        /**
         * Specifies that the parameter is an INOUT parameter for a stored procedure. This constant must be bitwise-ORed with one of the PDO::PARAM_* constants.
         */
        public const int PARAM_INPUT_OUTPUT = 2147483648;
        /**
         * Flag to denote a string uses the national character set.
         */
        public const int PARAM_STR_NATL = 1073741824;
        /**
         * Flag to denote a string uses the regular character set.
         */
        public const int PARAM_STR_CHAR = 536870912;
        /**
         * Allocation event
         */
        public const int PARAM_EVT_ALLOC = 0;
        /**
         * Deallocation event
         */
        public const int PARAM_EVT_FREE = 1;
        /**
         * Event triggered prior to execution of a prepared statement.
         */
        public const int PARAM_EVT_EXEC_PRE = 2;
        /**
         * Event triggered subsequent to execution of a prepared statement.
         */
        public const int PARAM_EVT_EXEC_POST = 3;
        /**
         * Event triggered prior to fetching a result from a resultset.
         */
        public const int PARAM_EVT_FETCH_PRE = 4;
        /**
         * Event triggered subsequent to fetching a result from a resultset.
         */
        public const int PARAM_EVT_FETCH_POST = 5;
        /**
         * Event triggered during bound parameter registration allowing the driver to normalize the parameter name.
         */
        public const int PARAM_EVT_NORMALIZE = 6;
        /**
         * Special value for using the current default fetch mode.
         */
        public const int FETCH_DEFAULT = 0;
        /**
         * Lazy fetch via PDORow for array- and object-like access.
         */
        public const int FETCH_LAZY = 1;
        /**
         * Array indexed by column name only.
         */
        public const int FETCH_ASSOC = 2;
        /**
         * Array indexed by column number only.
         */
        public const int FETCH_NUM = 3;
        /**
         * Array indexed by both column number and name.
         */
        public const int FETCH_BOTH = 4;
        /**
         * Anonymous (stdClass) object.
         */
        public const int FETCH_OBJ = 5;
        /**
         * Bind values to specified variables.
         */
        public const int FETCH_BOUND = 6;
        /**
         * A single column.
         */
        public const int FETCH_COLUMN = 7;
        /**
         * An object of a specified class.
         */
        public const int FETCH_CLASS = 8;
        /**
         * Update an existing object.
         */
        public const int FETCH_INTO = 9;
        /**
         * Use a function to create the return value. (PDOStatement::fetchAll() only)
         */
        public const int FETCH_FUNC = 10;
        /**
         * Results are grouped by the first column.
         */
        public const int FETCH_GROUP = 32;
        /**
         * Results are (uniquely) indexed by the first column.
         */
        public const int FETCH_UNIQUE = 64;
        /**
         * Key-value pairs, indexed by the first column.
         */
        public const int FETCH_KEY_PAIR = 12;
        /**
         * Use the first column as the class name.
         */
        public const int FETCH_CLASSTYPE = 128;
        /**
         * Use PHP serialized data. Deprecated as of PHP 8.1.0.
         */
        public const int FETCH_SERIALIZE = 512;
        /**
         * Call the constructor before setting properties.
         */
        public const int FETCH_PROPS_LATE = 256;
        /**
         * Variant of PDO::FETCH_ASSOC that retains duplicated columns.
         */
        public const int FETCH_NAMED = 11;
        /**
         * If this value is false, PDO attempts to disable autocommit so that the connection begins a transaction.
         */
        public const int ATTR_AUTOCOMMIT = 0;
        /**
         * Setting the prefetch size allows balancing speed against memory usage for an application. Not all database/driver combinations support setting of the prefetch size. A larger prefetch size results in increased performance at the cost of higher memory usage.
         */
        public const int ATTR_PREFETCH = 1;
        /**
         * Sets the timeout value in seconds for communications with the database.
         */
        public const int ATTR_TIMEOUT = 2;
        /**
         * See the Errors and error handling section for more information about this attribute.
         */
        public const int ATTR_ERRMODE = 3;
        /**
         * This is a read only attribute; it will return information about the version of the database server to which PDO is connected.
         */
        public const int ATTR_SERVER_VERSION = 4;
        /**
         * This is a read only attribute; it will return information about the version of the client libraries that the PDO driver is using.
         */
        public const int ATTR_CLIENT_VERSION = 5;
        /**
         * This is a read only attribute; it will return some meta information about the database server to which PDO is connected.
         */
        public const int ATTR_SERVER_INFO = 6;
        /**
         * The status of the connection, in the words of the driver. Read with PDO::getAttribute().
         */
        public const int ATTR_CONNECTION_STATUS = 7;
        /**
         * Force column names to a specific case specified by the PDO::CASE_* constants.
         */
        public const int ATTR_CASE = 8;
        /**
         * Get or set the name to use for a cursor. Most useful when using scrollable cursors and positioned updates.
         */
        public const int ATTR_CURSOR_NAME = 9;
        /**
         * Selects the cursor type. PDO currently supports either PDO::CURSOR_FWDONLY or PDO::CURSOR_SCROLL. Unless one has a need for scrollable cursors, one should use the PDO::CURSOR_FWDONLY cursor mode.
         */
        public const int ATTR_CURSOR = 10;
        /**
         * Convert empty strings to SQL NULL values on data fetches.
         */
        public const int ATTR_ORACLE_NULLS = 11;
        /**
         * Request a persistent connection, rather than creating a new connection. See Connections and Connection management for more information on this attribute.
         */
        public const int ATTR_PERSISTENT = 12;
        /**
         * Sets the class name and constructor arguments for the extension of the PDOStatement object. The first element of the array is the class name, and the second element is an array of constructor arguments.
         */
        public const int ATTR_STATEMENT_CLASS = 13;
        /**
         * Prepend the containing table name to each column name returned in the result set. The table name and column name are separated by a decimal (.) character. Support of this attribute is at the driver level; it may not be supported by the driver in use.
         */
        public const int ATTR_FETCH_TABLE_NAMES = 14;
        /**
         * Prepend the containing catalog name to each column name returned in the result set. The catalog name and column name are separated by a decimal (.) character. Support of this attribute is at the driver level; it may not be supported by the driver in use.
         */
        public const int ATTR_FETCH_CATALOG_NAMES = 15;
        /**
         * Returns the name of the driver.
         */
        public const int ATTR_DRIVER_NAME = 16;
        /**
         * Forces all fetched values (except null) to be treated as strings. null values remain unchanged unless PDO::ATTR_ORACLE_NULLS is set to PDO::NULL_TO_STRING.
         */
        public const int ATTR_STRINGIFY_FETCHES = 17;
        /**
         * Sets the maximum column name length.
         */
        public const int ATTR_MAX_COLUMN_LEN = 18;
        /**
         * Whether to enable or disable emulation of prepared statements. Some drivers either do not support native prepared statements or have only limited support for them. When set to true, PDO always emulates prepared statements; when set to false, it uses the driver's native prepared statements.
         */
        public const int ATTR_EMULATE_PREPARES = 20;
        /**
         * Set the default fetch mode. A description of the modes and how to use them is available in the PDOStatement::fetch() documentation.
         */
        public const int ATTR_DEFAULT_FETCH_MODE = 19;
        /**
         * Sets the default string parameter type, which can be either PDO::PARAM_STR_NATL or PDO::PARAM_STR_CHAR.
         */
        public const int ATTR_DEFAULT_STR_PARAM = 21;
        /**
         * Do not raise an error or exception if an error occurs. The developer is expected to explicitly check for errors. Prior to PHP 8.0.0, this was the default mode. See Errors and error handling for more information about this attribute.
         */
        public const int ERRMODE_SILENT = 0;
        /**
         * Issue a PHP E_WARNING message if an error occurs. See Errors and error handling for more information about this attribute.
         */
        public const int ERRMODE_WARNING = 1;
        /**
         * Throw a PDOException if an error occurs. This is the default mode as of PHP 8.0.0. See Errors and error handling for more information about this attribute.
         */
        public const int ERRMODE_EXCEPTION = 2;
        /**
         * Leave column names as returned by the database driver.
         */
        public const int CASE_NATURAL = 0;
        /**
         * Force column names to lower case.
         */
        public const int CASE_LOWER = 2;
        /**
         * Force column names to upper case.
         */
        public const int CASE_UPPER = 1;
        /**
         * Leaves null and empty strings as they are. For PDO::ATTR_ORACLE_NULLS.
         */
        public const int NULL_NATURAL = 0;
        /**
         * Empty strings get converted to null.
         */
        public const int NULL_EMPTY_STRING = 1;
        /**
         * null gets converted to an empty string.
         */
        public const int NULL_TO_STRING = 2;
        /**
         * Corresponds to SQLSTATE '00000', meaning that the SQL statement was successfully issued with no errors or warnings. This constant is a convenience constant to help when checking PDO::errorCode() or PDOStatement::errorCode() to determine if an error occurred. This is usually known by examining the return code from the method that raised the error condition anyway.
         */
        public const string ERR_NONE = '00000';
        /**
         * Fetch the next row in the result set. Valid only for scrollable cursors.
         */
        public const int FETCH_ORI_NEXT = 0;
        /**
         * Fetch the previous row in the result set. Valid only for scrollable cursors.
         */
        public const int FETCH_ORI_PRIOR = 1;
        /**
         * Fetch the first row in the result set. Valid only for scrollable cursors.
         */
        public const int FETCH_ORI_FIRST = 2;
        /**
         * Fetch the last row in the result set. Valid only for scrollable cursors.
         */
        public const int FETCH_ORI_LAST = 3;
        /**
         * Fetch the requested row by row number from the result set. Valid only for scrollable cursors.
         */
        public const int FETCH_ORI_ABS = 4;
        /**
         * Fetch the requested row by relative position from the current position of the cursor in the result set. Valid only for scrollable cursors.
         */
        public const int FETCH_ORI_REL = 5;
        /**
         * Create a PDOStatement object with a forward-only cursor. This is the default cursor choice, as it is the fastest and most common data access pattern in PHP.
         */
        public const int CURSOR_FWDONLY = 0;
        /**
         * Create a PDOStatement object with a scrollable cursor. Pass the PDO::FETCH_ORI_* constants to control the rows fetched from the result set.
         */
        public const int CURSOR_SCROLL = 1;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::DETERMINISTIC instead.
         *
         * @deprecated
         */
        public const SQLITE_DETERMINISTIC = 2048;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::ATTR_OPEN_FLAGS instead.
         *
         * @deprecated
         */
        public const SQLITE_ATTR_OPEN_FLAGS = 1000;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::OPEN_READONLY instead.
         *
         * @deprecated
         */
        public const SQLITE_OPEN_READONLY = 1;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::OPEN_READWRITE instead.
         *
         * @deprecated
         */
        public const SQLITE_OPEN_READWRITE = 2;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::OPEN_CREATE instead.
         *
         * @deprecated
         */
        public const SQLITE_OPEN_CREATE = 4;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::ATTR_READONLY_STATEMENT instead.
         *
         * @deprecated
         */
        public const SQLITE_ATTR_READONLY_STATEMENT = 1001;
        /**
         * This constant has been DEPRECATED as of PHP 8.5.0. Use Pdo\Sqlite::ATTR_EXTENDED_RESULT_CODES instead.
         *
         * @deprecated
         */
        public const SQLITE_ATTR_EXTENDED_RESULT_CODES = 1002;
        /**
         * Creates a PDO instance representing a connection to a database
         *
         * @param string $dsn The Data Source Name, or DSN, contains the information required to connect to the database.
         * @param ?string $username The user name for the DSN string. This parameter is optional for some PDO drivers.
         * @param ?string $password The password for the DSN string. This parameter is optional for some PDO drivers.
         * @param ?array $options A key=>value array of driver-specific connection options.
         */
        public function __construct(string $dsn, ?string $username = null, ?string $password = null, ?array $options = null) {}
        /**
         * Connect to a database and return a PDO subclass for drivers that support it
         *
         * @return static Returns an instance of a PDO subclass for the corresponding PDO driver if it exists, or a generic PDO instance.
         */
        public static function connect(string $dsn, ?string $username = null, ?string $password = null, ?array $options = null): static {}
        /**
         * Initiates a transaction
         *
         * @return bool Returns true on success or false on failure.
         */
        public function beginTransaction(): bool {}
        /**
         * Commits a transaction
         *
         * @return bool Returns true on success or false on failure.
         */
        public function commit(): bool {}
        /**
         * Fetch the SQLSTATE associated with the last operation on the database handle
         *
         * @return ?string Returns an SQLSTATE, a five-character alphanumeric identifier defined in the ANSI SQL-92 standard. Briefly, an SQLSTATE consists of a two-character class value followed by a three-character subclass value. A class value of 01 indicates a warning and is accompanied by a return code of SQL_SUCCESS_WITH_INFO. Class values other than '01', except for the class 'IM', indicate an error.
         */
        public function errorCode(): ?string {}
        /**
         * Fetch extended error information associated with the last operation on the database handle
         *
         * @return array PDO::errorInfo() returns an array of error information about the last operation performed by this database handle. The array consists of at least the following fields:
         */
        public function errorInfo(): array {}
        /**
         * Execute an SQL statement and return the number of affected rows
         *
         * @param string $statement The SQL statement to prepare and execute.
         * @return int|false PDO::exec() returns the number of rows that were modified or deleted by the SQL statement you issued. If no rows were affected, PDO::exec() returns 0.
         */
        public function exec(string $statement): int|false {}
        /**
         * Retrieve a database connection attribute
         *
         * @param int $attribute One of the PDO::ATTR_* constants. The following generic attributes are handled by PDO itself and can be retrieved with every driver:
         * @return mixed Returns the value of the requested attribute, or false on failure.
         */
        public function getAttribute(int $attribute): mixed {}
        /**
         * Return an array of available PDO drivers
         *
         * @return array PDO::getAvailableDrivers() returns an array of PDO driver names. If no drivers are available, it returns an empty array.
         */
        public static function getAvailableDrivers(): array {}
        /**
         * Checks if inside a transaction
         *
         * @return bool Returns true if a transaction is currently active, and false if not.
         */
        public function inTransaction(): bool {}
        /**
         * Returns the ID of the last inserted row or sequence value
         *
         * @param ?string $name Name of the sequence object from which the ID should be returned.
         * @return string|false If a sequence name was not specified for the $name parameter, PDO::lastInsertId() returns a string representing the row ID of the last row that was inserted into the database.
         */
        public function lastInsertId(?string $name = null): string|false {}
        /**
         * Prepares a statement for execution and returns a statement object
         *
         * @param string $query This must be a valid SQL statement template for the target database server.
         * @param array $options This array holds one or more key=>value pairs to set attribute values for the PDOStatement object that this method returns. You would most commonly use this to set the PDO::ATTR_CURSOR value to PDO::CURSOR_SCROLL to request a scrollable cursor. Some drivers have driver-specific options that may be set at prepare-time.
         * @return \PDOStatement|false If the database server successfully prepares the statement, PDO::prepare() returns a PDOStatement object. If the database server cannot successfully prepare the statement, PDO::prepare() returns false or emits PDOException (depending on error handling).
         */
        public function prepare(string $query, array $options = []): \PDOStatement|false {}
        /**
         * Prepares and executes an SQL statement without placeholders
         *
         * @param string $query The SQL statement to prepare and execute.
         * @param ?int $fetchMode The default fetch mode for the returned PDOStatement. It must be one of the PDO::FETCH_* constants.
         * @return \PDOStatement|false Returns a PDOStatement object or false on failure.
         */
        public function query(string $query, ?int $fetchMode = null, mixed ...$fetchModeArgs): \PDOStatement|false {}
        /**
         * Quotes a string for use in a query
         *
         * @param string $string The string to be quoted.
         * @param int $type Provides a hint as to the type of data for drivers that have alternate quoting styles. For example PDO_PARAM_LOB will tell the driver to escape binary data.
         * @return string|false Returns a quoted string that is theoretically safe to pass into an SQL statement. Returns false if the driver does not support quoting in this way.
         */
        public function quote(string $string, int $type = \PDO::PARAM_STR): string|false {}
        /**
         * Rolls back a transaction
         *
         * @return bool Returns true on success or false on failure.
         */
        public function rollBack(): bool {}
        /**
         * Set an attribute
         *
         * @param int $attribute The attribute to modify.
         * @param mixed $value The value to set the $attribute, might require a specific type depending on the attribute.
         * @return bool Returns true on success or false on failure.
         */
        public function setAttribute(int $attribute, mixed $value): bool {}
    }
    /**
     * Represents a prepared statement and, after the statement is executed, an associated result set.
     */
    class PDOStatement implements \IteratorAggregate
    {
        /**
         * Used query string.
         */
        public string $queryString;
        /**
         * Bind a column to a PHP variable
         *
         * @param string|int $column Number of the column (1-indexed) or name of the column in the result set. If using the column name, be aware that the name should match the case of the column, as returned by the driver.
         * @param mixed $var Name of the PHP variable to which the column will be bound.
         * @param int $type Data type of the parameter, specified by the PDO::PARAM_* constants.
         * @param int $maxLength A hint for pre-allocation.
         * @param mixed $driverOptions Optional parameter(s) for the driver.
         * @return bool Returns true on success or false on failure.
         */
        public function bindColumn(string|int $column, mixed &$var, int $type = \PDO::PARAM_STR, int $maxLength = 0, mixed $driverOptions = null): bool {}
        /**
         * Binds a parameter to the specified variable name
         *
         * @param string|int $param Parameter identifier. For a prepared statement using named placeholders, this will be a parameter name of the form :name. For a prepared statement using question mark placeholders, this will be the 1-indexed position of the parameter.
         * @param mixed $var Name of the PHP variable to bind to the SQL statement parameter.
         * @param int $type Explicit data type for the parameter using the PDO::PARAM_* constants. To return an INOUT parameter from a stored procedure, use the bitwise OR operator to set the PDO::PARAM_INPUT_OUTPUT bits for the $type parameter.
         * @param int $maxLength Length of the data type. To indicate that a parameter is an OUT parameter from a stored procedure, you must explicitly set the length. Meaningful only when $type parameter is PDO::PARAM_INPUT_OUTPUT.
         * @return bool Returns true on success or false on failure.
         */
        public function bindParam(string|int $param, mixed &$var, int $type = \PDO::PARAM_STR, int $maxLength = 0, mixed $driverOptions = null): bool {}
        /**
         * Binds a value to a parameter
         *
         * @param string|int $param Parameter identifier. For a prepared statement using named placeholders, this will be a parameter name of the form :name. For a prepared statement using question mark placeholders, this will be the 1-indexed position of the parameter.
         * @param mixed $value The value to bind to the parameter.
         * @param int $type Explicit data type for the parameter using the PDO::PARAM_* constants.
         * @return bool Returns true on success or false on failure.
         */
        public function bindValue(string|int $param, mixed $value, int $type = \PDO::PARAM_STR): bool {}
        /**
         * Closes the cursor, enabling the statement to be executed again
         *
         * @return bool Returns true on success or false on failure.
         */
        public function closeCursor(): bool {}
        /**
         * Returns the number of columns in the result set
         *
         * @return int Returns the number of columns in the result set represented by the PDOStatement object, even if the result set is empty. If there is no result set, PDOStatement::columnCount() returns 0.
         */
        public function columnCount(): int {}
        /**
         * Dump an SQL prepared command
         *
         * @return ?bool Returns null, or false in case of an error.
         */
        public function debugDumpParams(): ?bool {}
        /**
         * Fetch the SQLSTATE associated with the last operation on the statement handle
         *
         * @return ?string Identical to PDO::errorCode(), except that PDOStatement::errorCode() only retrieves error codes for operations performed with PDOStatement objects.
         */
        public function errorCode(): ?string {}
        /**
         * Fetch extended error information associated with the last operation on the statement handle
         *
         * @return array PDOStatement::errorInfo() returns an array of error information about the last operation performed by this statement handle. The array consists of at least the following fields:
         */
        public function errorInfo(): array {}
        /**
         * Executes a prepared statement
         *
         * @param ?array $params An array of values with as many elements as there are bound parameters in the SQL statement being executed. All values are treated as PDO::PARAM_STR.
         * @return bool Returns true on success or false on failure.
         */
        public function execute(?array $params = null): bool {}
        /**
         * Fetches the next row from a result set
         *
         * @param int $mode Controls how the next row will be returned to the caller. This value must be one of the PDO::FETCH_* constants, defaulting to value of PDO::ATTR_DEFAULT_FETCH_MODE (which defaults to PDO::FETCH_BOTH).
         * @param int $cursorOrientation For a PDOStatement object representing a scrollable cursor, this value determines which row will be returned to the caller. This value must be one of the PDO::FETCH_ORI_* constants, defaulting to PDO::FETCH_ORI_NEXT. To request a scrollable cursor for the PDOStatement object, the PDO::ATTR_CURSOR attribute must be set to PDO::CURSOR_SCROLL when the SQL statement is prepared with PDO::prepare().
         * @param int $cursorOffset If the value of the $cursorOrientation parameter is PDO::FETCH_ORI_ABS, this value specifies the absolute number of the row in the result set that shall be fetched.
         * @return mixed The return value of this function on success depends on the fetch type. In all cases, false is returned on failure or if there are no more rows.
         */
        public function fetch(int $mode = \PDO::FETCH_DEFAULT, int $cursorOrientation = \PDO::FETCH_ORI_NEXT, int $cursorOffset = 0): mixed {}
        /**
         * Fetches the remaining rows from a result set
         *
         * @param int $mode Controls the contents of the returned array as documented in PDOStatement::fetch(). Defaults to value of PDO::ATTR_DEFAULT_FETCH_MODE (which defaults to PDO::FETCH_BOTH)
         * @return array PDOStatement::fetchAll() returns an array containing all of the remaining rows in the result set. The array represents each row as either an array of column values or an object with properties corresponding to each column name. An empty array is returned if there are zero results to fetch.
         */
        public function fetchAll(int $mode = \PDO::FETCH_DEFAULT, mixed ...$args): array {}
        /**
         * Returns a single column from the next row of a result set
         *
         * @param int $column 0-indexed number of the column you wish to retrieve from the row. If no value is supplied, PDOStatement::fetchColumn() fetches the first column.
         * @return mixed PDOStatement::fetchColumn() returns a single column from the next row of a result set or false if there are no more rows.
         */
        public function fetchColumn(int $column = 0): mixed {}
        /**
         * Fetches the next row and returns it as an object
         *
         * @param ?string $class Name of the created class.
         * @param array $constructorArgs Elements of this array are passed to the constructor.
         * @return object|false Returns an instance of the required class with property names that correspond to the column names or false on failure.
         */
        public function fetchObject(?string $class = 'stdClass', array $constructorArgs = []): object|false {}
        /**
         * Retrieve a statement attribute
         *
         * @param int $name The attribute to query.
         * @return mixed Returns the attribute value.
         */
        public function getAttribute(int $name): mixed {}
        /**
         * Returns metadata for a column in a result set
         *
         * @param int $column The 0-indexed column in the result set.
         * @return array|false Returns an associative array containing the following values representing the metadata for a single column:
         */
        public function getColumnMeta(int $column): array|false {}
        /**
         * Advances to the next rowset in a multi-rowset statement handle
         *
         * @return bool Returns true on success or false on failure.
         */
        public function nextRowset(): bool {}
        /**
         * Returns the number of rows affected by the last SQL statement
         *
         * @return int Returns the number of rows.
         */
        public function rowCount(): int {}
        /**
         * Set a statement attribute
         *
         * @param int $attribute The attribute to modify.
         * @param mixed $value The value to set the $attribute, might require a specific type depending on the attribute.
         * @return bool Returns true on success or false on failure.
         */
        public function setAttribute(int $attribute, mixed $value): bool {}
        /**
         * Set the default fetch mode for this statement
         *
         * @param int $mode The fetch mode must be one of the PDO::FETCH_* constants.
         * @return true Always returns true.
         */
        public function setFetchMode(int $mode, mixed ...$args): true {}
        /**
         * Gets result set iterator
         */
        public function getIterator(): \Iterator {}
    }
    /**
     * Represents a row from a result set returned by PDOStatement::fetch() called with PDO::FETCH_LAZY fetch mode.
     */
    final class PDORow
    {
        /**
         * Query string used by the PDOStatement that returned the PDORow object.
         */
        public string $queryString;
    }
}
