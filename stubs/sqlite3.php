<?php

// Declarations of PHP's `sqlite3` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Specifies that the Sqlite3Result::fetchArray() method shall return an array indexed by column name as returned in the corresponding result set.
     */
    const SQLITE3_ASSOC = 1;
    /**
     * Specifies that the Sqlite3Result::fetchArray() method shall return an array indexed by column number as returned in the corresponding result set, starting at column 0.
     */
    const SQLITE3_NUM = 2;
    /**
     * Specifies that the Sqlite3Result::fetchArray() method shall return an array indexed by both column name and number as returned in the corresponding result set, starting at column 0.
     */
    const SQLITE3_BOTH = 3;
    /**
     * Represents the SQLite3 INTEGER storage class.
     */
    const SQLITE3_INTEGER = 1;
    /**
     * Represents the SQLite3 REAL (FLOAT) storage class.
     */
    const SQLITE3_FLOAT = 2;
    /**
     * Represents the SQLite3 TEXT storage class.
     */
    const SQLITE3_TEXT = 3;
    /**
     * Represents the SQLite3 BLOB storage class.
     */
    const SQLITE3_BLOB = 4;
    /**
     * Represents the SQLite3 NULL storage class.
     */
    const SQLITE3_NULL = 5;
    /**
     * Specifies that the SQLite3 database be opened for reading only.
     */
    const SQLITE3_OPEN_READONLY = 1;
    /**
     * Specifies that the SQLite3 database be opened for reading and writing.
     */
    const SQLITE3_OPEN_READWRITE = 2;
    /**
     * Specifies that the SQLite3 database be created if it does not already exist.
     */
    const SQLITE3_OPEN_CREATE = 4;
    /**
     * Specifies that a function created with SQLite3::createFunction() is deterministic, i.e. it always returns the same result given the same inputs within a single SQL statement. (Available as of PHP 7.1.4.)
     */
    const SQLITE3_DETERMINISTIC = 2048;
    /**
     * Represents a SQLite3 specific exception.
     */
    class SQLite3Exception extends \Exception {}
    /**
     * A class that interfaces SQLite 3 databases.
     */
    class SQLite3
    {
        /**
         * Returned from an authorizer callback to allow the action.
         */
        public const int OK = 0;
        /**
         * Returned from an authorizer callback to reject the entire SQL statement with an error.
         */
        public const int DENY = 1;
        /**
         * Returned from an authorizer callback to disallow the specific action while still allowing the SQL statement to be compiled. See SQLite3::setAuthorizer() for the effect on each action.
         */
        public const int IGNORE = 2;
        /**
         * The statement creates an index. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_INDEX = 1;
        /**
         * The statement creates a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_TABLE = 2;
        /**
         * The statement creates a temporary index. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_TEMP_INDEX = 3;
        /**
         * The statement creates a temporary table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_TEMP_TABLE = 4;
        /**
         * The statement creates a temporary trigger. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_TEMP_TRIGGER = 5;
        /**
         * The statement creates a temporary view. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_TEMP_VIEW = 6;
        /**
         * The statement creates a trigger. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_TRIGGER = 7;
        /**
         * The statement creates a view. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_VIEW = 8;
        /**
         * The statement deletes rows from a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DELETE = 9;
        /**
         * The statement drops an index. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_INDEX = 10;
        /**
         * The statement drops a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_TABLE = 11;
        /**
         * The statement drops a temporary index. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_TEMP_INDEX = 12;
        /**
         * The statement drops a temporary table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_TEMP_TABLE = 13;
        /**
         * The statement drops a temporary trigger. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_TEMP_TRIGGER = 14;
        /**
         * The statement drops a temporary view. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_TEMP_VIEW = 15;
        /**
         * The statement drops a trigger. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_TRIGGER = 16;
        /**
         * The statement drops a view. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_VIEW = 17;
        /**
         * The statement inserts a row into a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int INSERT = 18;
        /**
         * The statement is a PRAGMA. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int PRAGMA = 19;
        /**
         * The statement reads a column of a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int READ = 20;
        /**
         * The statement is a SELECT. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int SELECT = 21;
        /**
         * The statement begins, commits or rolls back a transaction. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int TRANSACTION = 22;
        /**
         * The statement updates a column of a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int UPDATE = 23;
        /**
         * The statement attaches a database. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int ATTACH = 24;
        /**
         * The statement detaches a database. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DETACH = 25;
        /**
         * The statement alters a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int ALTER_TABLE = 26;
        /**
         * The statement rebuilds an index. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int REINDEX = 27;
        /**
         * The statement analyzes a table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int ANALYZE = 28;
        /**
         * The statement creates a virtual table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int CREATE_VTABLE = 29;
        /**
         * The statement drops a virtual table. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int DROP_VTABLE = 30;
        /**
         * The statement calls an SQL function. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int FUNCTION = 31;
        /**
         * The statement begins, releases or rolls back to a savepoint. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int SAVEPOINT = 32;
        /**
         * An action SQLite no longer reports.
         */
        public const int COPY = 0;
        /**
         * The statement runs a recursive query. Passed to the callback of SQLite3::setAuthorizer().
         */
        public const int RECURSIVE = 33;
        /**
         * Instantiates an SQLite3 object and opens an SQLite 3 database
         *
         * @param string $filename Path to the SQLite database, or :memory: to use in-memory database. If $filename is an empty string, then a private, temporary on-disk database will be created. This private database will be automatically deleted as soon as the database connection is closed.
         * @param int $flags Optional flags used to determine how to open the SQLite database. By default, open uses SQLITE3_OPEN_READWRITE | SQLITE3_OPEN_CREATE.
         * @param string $encryptionKey An optional encryption key used when encrypting and decrypting an SQLite database. If the SQLite encryption module is not installed, this parameter will have no effect.
         */
        public function __construct(string $filename, int $flags = 6, string $encryptionKey = '') {}
        /**
         * Opens an SQLite database
         *
         * @param string $filename Path to the SQLite database, or :memory: to use in-memory database.
         * @param int $flags Optional flags used to determine how to open the SQLite database. By default, open uses SQLITE3_OPEN_READWRITE | SQLITE3_OPEN_CREATE.
         * @param string $encryptionKey An optional encryption key used when encrypting and decrypting an SQLite database. If the SQLite encryption module is not installed, this parameter will have no effect.
         */
        public function open(string $filename, int $flags = 6, string $encryptionKey = ''): void {}
        /**
         * Closes the database connection
         *
         * @return bool Returns true on success or false on failure.
         */
        public function close(): bool {}
        /**
         * Returns the SQLite3 library version as a string constant and as a number
         *
         * @return array Returns an associative array with the keys "versionString" and "versionNumber".
         */
        public static function version(): array {}
        /**
         * Returns the row ID of the most recent INSERT into the database
         *
         * @return int Returns the row ID of the most recent INSERT into the database. If no successful INSERTs into rowid tables have ever occurred on this database connection, then SQLite3::lastInsertRowID() returns 0.
         */
        public function lastInsertRowID(): int {}
        /**
         * Returns the numeric result code of the most recent failed SQLite request
         *
         * @return int Returns an integer value representing the numeric result code of the most recent failed SQLite request.
         */
        public function lastErrorCode(): int {}
        /**
         * Returns the numeric extended result code of the most recent failed SQLite request
         *
         * @return int Returns an integer value representing the numeric extended result code of the most recent failed SQLite request.
         */
        public function lastExtendedErrorCode(): int {}
        /**
         * Returns English text describing the most recent failed SQLite request
         *
         * @return string Returns an English string describing the most recent failed SQLite request.
         */
        public function lastErrorMsg(): string {}
        /**
         * Returns the number of database rows that were changed (or inserted or deleted) by the most recent SQL statement
         *
         * @return int Returns an int value corresponding to the number of database rows changed (or inserted or deleted) by the most recent SQL statement.
         */
        public function changes(): int {}
        /**
         * Sets the busy connection handler
         *
         * @param int $milliseconds The maximum number of milliseconds to wait for a lock. Setting this value to a value less than or equal to zero, will turn off an already set timeout handler.
         * @return bool Returns true if the busy timeout was set, or false on failure. The return value only tells whether the timeout was set. It does not mean that later statements will get the lock in time.
         */
        public function busyTimeout(int $milliseconds): bool {}
        /**
         * Attempts to load an SQLite extension library
         *
         * @param string $name The name of the library to load. The library must be located in the directory specified in the configure option sqlite3.extension_dir.
         * @return bool Returns true if the extension is successfully loaded, false on failure.
         */
        public function loadExtension(string $name): bool {}
        /**
         * Backup one database to another database
         *
         * @param \SQLite3 $destination A database connection opened with SQLite3::open().
         * @param string $sourceDatabase The database name is "main" for the main database, "temp" for the temporary database, or the name specified after the AS keyword in an ATTACH statement for an attached database.
         * @param string $destinationDatabase Analogous to $sourceDatabase but for the $destination.
         * @return bool Returns true on success or false on failure.
         */
        public function backup(\SQLite3 $destination, string $sourceDatabase = 'main', string $destinationDatabase = 'main'): bool {}
        /**
         * Returns a string that has been properly escaped
         *
         * @param string $string The string to be escaped.
         * @return string Returns a properly escaped string that may be used safely in an SQL statement.
         */
        public static function escapeString(string $string): string {}
        /**
         * Prepares an SQL statement for execution
         *
         * @param string $query The SQL query to prepare.
         * @return \SQLite3Stmt|false Returns an SQLite3Stmt object on success or false on failure.
         */
        public function prepare(string $query): \SQLite3Stmt|false {}
        /**
         * Executes a result-less query against a given database
         *
         * @param string $query The SQL query to execute (typically an INSERT, UPDATE, or DELETE query).
         * @return bool Returns true if the query succeeded, false on failure.
         */
        public function exec(string $query): bool {}
        /**
         * Executes an SQL query
         *
         * @param string $query The SQL query to execute.
         * @return \SQLite3Result|false Returns an SQLite3Result object, or false on failure.
         */
        public function query(string $query): \SQLite3Result|false {}
        /**
         * Executes a query and returns a single result
         *
         * @param string $query The SQL query to execute.
         * @param bool $entireRow By default, querySingle() returns the value of the first column returned by the query. If $entireRow is true, then it returns an array of the entire first row.
         * @return mixed Returns the value of the first column of results or an array of the entire first row (if $entireRow is true).
         */
        public function querySingle(string $query, bool $entireRow = false): mixed {}
        /**
         * Registers a PHP function for use as an SQL scalar function
         *
         * @param string $name Name of the SQL function to be created or redefined.
         * @param callable $callback The name of a PHP function or user-defined function to apply as a callback, defining the behavior of the SQL function.
         * @param int $argCount The number of arguments that the SQL function takes. If this parameter is -1, then the SQL function may take any number of arguments.
         * @param int $flags A bitwise conjunction of flags. Currently, only SQLITE3_DETERMINISTIC is supported, which specifies that the function always returns the same result given the same inputs within a single SQL statement.
         * @return bool Returns true upon successful creation of the function, false on failure.
         */
        public function createFunction(string $name, callable $callback, int $argCount = -1, int $flags = 0): bool {}
        /**
         * Registers a PHP function for use as an SQL aggregate function
         *
         * @param string $name Name of the SQL aggregate to be created or redefined.
         * @param callable $stepCallback Callback function called for each row of the result set. Your PHP function should accumulate the result and store it in the aggregation context.
         * @param callable $finalCallback Callback function to aggregate the "stepped" data from each row. Once all the rows have been processed, this function will be called and it should then take the data from the aggregation context and return the result. This callback function should return a type understood by SQLite (i.e. scalar type).
         * @param int $argCount The number of arguments that the SQL aggregate takes. If this parameter is negative, then the SQL aggregate may take any number of arguments.
         * @return bool Returns true upon successful creation of the aggregate, or false on failure.
         */
        public function createAggregate(string $name, callable $stepCallback, callable $finalCallback, int $argCount = -1): bool {}
        /**
         * Registers a PHP function for use as an SQL collating function
         *
         * @param string $name Name of the SQL collating function to be created or redefined
         * @param callable $callback The name of a PHP function or user-defined function to apply as a callback, defining the behavior of the collation. It should accept two values and return as strcmp() does, i.e. it should return -1, 1, or 0 if the first string sorts before, sorts after, or is equal to the second.
         * @return bool Returns true on success or false on failure.
         */
        public function createCollation(string $name, callable $callback): bool {}
        /**
         * Opens a stream resource to read a BLOB
         *
         * @param string $table The table name.
         * @param string $column The column name.
         * @param int $rowid The row ID.
         * @param string $database The symbolic name of the DB
         * @param int $flags Either SQLITE3_OPEN_READONLY or SQLITE3_OPEN_READWRITE to open the stream for reading only, or for reading and writing, respectively.
         */
        public function openBlob(string $table, string $column, int $rowid, string $database = 'main', int $flags = SQLITE3_OPEN_READONLY) {}
        /**
         * Enable throwing exceptions
         *
         * @param bool $enable When true, the SQLite3 instance, and SQLite3Stmt and SQLite3Result instances derived from it, will throw exceptions on error.
         * @return bool Returns the old value; true if exceptions were enabled, false otherwise.
         */
        public function enableExceptions(bool $enable = false): bool {}
        /**
         * Enables or disables the use of extended result codes
         *
         * @param bool $enable Whether to enable (true) or disable (false) the use of extended result codes.
         * @return bool Returns true on success or false on failure.
         */
        public function enableExtendedResultCodes(bool $enable = true): bool {}
        /**
         * Configures a callback to be used as an authorizer to limit what a statement can do
         *
         * @param ?callable $callback The callable to be called.
         * @return bool Returns true on success or false on failure.
         */
        public function setAuthorizer(?callable $callback): bool {}
    }
    /**
     * A class that handles prepared statements for the SQLite 3 extension. Instances are obtained from SQLite3::prepare(). Calling SQLite3Stmt::execute() runs the query and returns a SQLite3Result for result sets.
     */
    class SQLite3Stmt
    {
        /**
         * The statement operates in normal prepared statement mode (no EXPLAIN). Available as of PHP 8.5.0, when compiled against libsqlite >= 3.43.0.
         */
        public const int EXPLAIN_MODE_PREPARED = 0;
        /**
         * The statement operates as if prefixed with EXPLAIN, returning opcode information from the virtual machine. Available as of PHP 8.5.0, when compiled against libsqlite >= 3.43.0.
         */
        public const int EXPLAIN_MODE_EXPLAIN = 1;
        /**
         * The statement operates as if prefixed with EXPLAIN QUERY PLAN, returning high-level query plan information. Available as of PHP 8.5.0, when compiled against libsqlite >= 3.43.0.
         */
        public const int EXPLAIN_MODE_EXPLAIN_QUERY_PLAN = 2;
        /**
         * Constructs an SQLite3Stmt object
         */
        private function __construct(\SQLite3 $sqlite3, string $query) {}
        /**
         * Binds a parameter to a statement variable
         *
         * @param string|int $param Either a string (for named parameters) or an int (for positional parameters) identifying the statement variable to which the value should be bound. If a named parameter does not start with a colon (:) or an at sign (@), a colon (:) is automatically prepended. Positional parameters start with 1.
         * @param mixed $var The parameter to bind to a statement variable.
         * @param int $type The data type of the parameter to bind.
         * @return bool Returns true if the parameter is bound to the statement variable, false on failure.
         */
        public function bindParam(string|int $param, mixed &$var, int $type = SQLITE3_TEXT): bool {}
        /**
         * Binds the value of a parameter to a statement variable
         *
         * @param string|int $param Either a string (for named parameters) or an int (for positional parameters) identifying the statement variable to which the value should be bound. If a named parameter does not start with a colon (:) or an at sign (@), a colon (:) is automatically prepended. Positional parameters start with 1.
         * @param mixed $value The value to bind to a statement variable.
         * @param int $type The data type of the value to bind.
         * @return bool Returns true if the value is bound to the statement variable, or false on failure.
         */
        public function bindValue(string|int $param, mixed $value, int $type = SQLITE3_TEXT): bool {}
        /**
         * Clears all current bound parameters
         *
         * @return bool Returns true on successful clearing of bound parameters, false on failure.
         */
        public function clear(): bool {}
        /**
         * Closes the prepared statement
         *
         * @return true Always returns true.
         */
        public function close(): true {}
        /**
         * Executes a prepared statement and returns a result set object
         *
         * @return \SQLite3Result|false Returns an SQLite3Result object on successful execution of the prepared statement, false on failure.
         */
        public function execute(): \SQLite3Result|false {}
        /**
         * Get the SQL of the statement
         *
         * @param bool $expand Whether to retrieve the expanded SQL. Passing true is only supported as of libsqlite 3.14.
         * @return string|false Returns the SQL of the prepared statement, or false on failure.
         */
        public function getSQL(bool $expand = false): string|false {}
        /**
         * Returns the number of parameters within the prepared statement
         *
         * @return int Returns the number of parameters within the prepared statement.
         */
        public function paramCount(): int {}
        /**
         * Returns whether a statement is definitely read only
         *
         * @return bool Returns true if a statement is definitely read only, false otherwise.
         */
        public function readOnly(): bool {}
        /**
         * Resets the prepared statement
         *
         * @return bool Returns true if the statement is successfully reset, or false on failure.
         */
        public function reset(): bool {}
        /**
         * Returns whether the statement has been fetched but not yet completed
         *
         * @return bool Returns true if the statement has been executed and still has rows to fetch, false otherwise.
         */
        public function busy(): bool {}
        /**
         * Returns the explain mode of the statement
         *
         * @return int Returns one of SQLite3Stmt::EXPLAIN_MODE_PREPARED, SQLite3Stmt::EXPLAIN_MODE_EXPLAIN, or SQLite3Stmt::EXPLAIN_MODE_EXPLAIN_QUERY_PLAN.
         */
        public function explain(): int {}
        /**
         * Changes the explain mode of the statement
         *
         * @param int $mode One of SQLite3Stmt::EXPLAIN_MODE_PREPARED, SQLite3Stmt::EXPLAIN_MODE_EXPLAIN, or SQLite3Stmt::EXPLAIN_MODE_EXPLAIN_QUERY_PLAN.
         * @return bool Returns true on success or false on failure.
         */
        public function setExplain(int $mode): bool {}
    }
    /**
     * A class that handles result sets for the SQLite 3 extension.
     */
    class SQLite3Result
    {
        /**
         * Constructs an SQLite3Result
         */
        private function __construct() {}
        /**
         * Returns the number of columns in the result set
         *
         * @return int Returns the number of columns in the result set.
         */
        public function numColumns(): int {}
        /**
         * Returns the name of the nth column
         *
         * @param int $column The numeric zero-based index of the column.
         * @return string|false Returns the string name of the column identified by $column, or false if the column does not exist.
         */
        public function columnName(int $column): string|false {}
        /**
         * Returns the type of the nth column
         *
         * @param int $column The numeric zero-based index of the column.
         * @return int|false Returns the data type index of the column identified by $column (one of SQLITE3_INTEGER, SQLITE3_FLOAT, SQLITE3_TEXT, SQLITE3_BLOB, or SQLITE3_NULL), or false if the column does not exist.
         */
        public function columnType(int $column): int|false {}
        /**
         * Fetches a result row as an associative or numerically indexed array or both
         *
         * @param int $mode Controls how the next row will be returned to the caller. This value must be one of either SQLITE3_ASSOC, SQLITE3_NUM, or SQLITE3_BOTH.
         * @return array|false Returns a result row as an associatively or numerically indexed array or both. Alternately will return false if there are no more rows.
         */
        public function fetchArray(int $mode = SQLITE3_BOTH): array|false {}
        /**
         * Fetches every remaining row of the result, as an array of rows.
         */
        public function fetchAll(int $mode = SQLITE3_BOTH): array|false {}
        /**
         * Resets the result set back to the first row
         *
         * @return bool Returns true if the result set is successfully reset back to the first row, false on failure.
         */
        public function reset(): bool {}
        /**
         * Closes the result set
         *
         * @return true Always returns true.
         */
        public function finalize(): true {}
    }
}
