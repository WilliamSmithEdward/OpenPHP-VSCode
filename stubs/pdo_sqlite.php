<?php

// Declarations of PHP's `pdo_sqlite` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace Pdo
{
    /**
     * A PDO subclass representing a connection using the SQLite PDO driver.
     */
    class Sqlite extends \PDO
    {
        /**
         * Says that a function made with createFunction() gives the same result for the same arguments, which lets SQLite optimise calls to it.
         */
        public const int DETERMINISTIC = 2048;
        /**
         * Opens the database for reading only.
         */
        public const int OPEN_READONLY = 1;
        /**
         * Opens the database for reading and writing.
         */
        public const int OPEN_READWRITE = 2;
        /**
         * Creates the database if it does not exist.
         */
        public const int OPEN_CREATE = 4;
        /**
         * The flags the database is opened with, a combination of the OPEN_ constants. Set in the options of the constructor.
         */
        public const int ATTR_OPEN_FLAGS = 1000;
        /**
         * Whether a statement only reads the database. Read with PDOStatement::getAttribute().
         */
        public const int ATTR_READONLY_STATEMENT = 1001;
        /**
         * Whether errors carry the extended result codes of SQLite.
         */
        public const int ATTR_EXTENDED_RESULT_CODES = 1002;
        /**
         * A read-only statement attribute, retrieved with PDOStatement::getAttribute(), which is true if the statement has been executed and still has a pending row, and false otherwise. Available as of PHP 8.5.0.
         */
        public const int ATTR_BUSY_STATEMENT = 1003;
        /**
         * A statement attribute controlling the explain mode, set with PDOStatement::setAttribute(). Possible values are Pdo\Sqlite::EXPLAIN_MODE_PREPARED, Pdo\Sqlite::EXPLAIN_MODE_EXPLAIN, and Pdo\Sqlite::EXPLAIN_MODE_EXPLAIN_QUERY_PLAN. A ValueError is thrown if PHP has been compiled against a libsqlite older than 3.43.0. Available as of PHP 8.5.0.
         */
        public const int ATTR_EXPLAIN_STATEMENT = 1004;
        /**
         * A connection attribute configuring the transaction mode used by PDO::beginTransaction(). Possible values are Pdo\Sqlite::TRANSACTION_MODE_DEFERRED, Pdo\Sqlite::TRANSACTION_MODE_IMMEDIATE, and Pdo\Sqlite::TRANSACTION_MODE_EXCLUSIVE. Available as of PHP 8.5.0.
         */
        public const int ATTR_TRANSACTION_MODE = 1005;
        /**
         * Value for Pdo\Sqlite::ATTR_TRANSACTION_MODE: uses SQLite's DEFERRED transaction mode (the default). Available as of PHP 8.5.0.
         */
        public const int TRANSACTION_MODE_DEFERRED = 0;
        /**
         * Value for Pdo\Sqlite::ATTR_TRANSACTION_MODE: uses SQLite's IMMEDIATE transaction mode. Available as of PHP 8.5.0.
         */
        public const int TRANSACTION_MODE_IMMEDIATE = 1;
        /**
         * Value for Pdo\Sqlite::ATTR_TRANSACTION_MODE: uses SQLite's EXCLUSIVE transaction mode. Available as of PHP 8.5.0.
         */
        public const int TRANSACTION_MODE_EXCLUSIVE = 2;
        /**
         * Value for Pdo\Sqlite::ATTR_EXPLAIN_STATEMENT: returns the statement as prepared (no explanation). Available as of PHP 8.5.0, when compiled against libsqlite >= 3.43.0.
         */
        public const int EXPLAIN_MODE_PREPARED = 0;
        /**
         * Value for Pdo\Sqlite::ATTR_EXPLAIN_STATEMENT: returns the opcodes of the virtual machine used to execute the statement (equivalent to SQLite's EXPLAIN). Available as of PHP 8.5.0, when compiled against libsqlite >= 3.43.0.
         */
        public const int EXPLAIN_MODE_EXPLAIN = 1;
        /**
         * Value for Pdo\Sqlite::ATTR_EXPLAIN_STATEMENT: returns the query plan (equivalent to SQLite's EXPLAIN QUERY PLAN). Available as of PHP 8.5.0, when compiled against libsqlite >= 3.43.0.
         */
        public const int EXPLAIN_MODE_EXPLAIN_QUERY_PLAN = 2;
        /**
         * Return value of an authorizer callback set with Pdo\Sqlite::setAuthorizer(), allowing the action. Available as of PHP 8.5.0.
         */
        public const int OK = 0;
        /**
         * Return value of an authorizer callback set with Pdo\Sqlite::setAuthorizer(), denying the action. Available as of PHP 8.5.0.
         */
        public const int DENY = 1;
        /**
         * Return value of an authorizer callback set with Pdo\Sqlite::setAuthorizer(), substituting a null value for the column that would have been read. Available as of PHP 8.5.0.
         */
        public const int IGNORE = 2;
        /**
         * Registers an aggregating user-defined function for use in SQL statements
         *
         * @param string $name The name of the function used in SQL statements.
         * @param callable $step Callback function called for each row of the result set. The callback should accumulate the result and store it in the aggregation context.
         * @param callable $finalize Callback function to aggregate the "stepped" data from each row. Once all the rows have been processed, this function will be called, and it should then take the data from the aggregation context and return the result. This callback function should return a type understood by SQLite (i.e. scalar type).
         * @param int $numArgs Hint to the SQLite parser if the callback function accepts a predetermined number of arguments.
         * @return bool Returns true on success or false on failure.
         */
        public function createAggregate(string $name, callable $step, callable $finalize, int $numArgs = -1): bool {}
        /**
         * Registers a user-defined function for use as a collating function in SQL statements
         *
         * @param string $name Name of the SQL collating function to be created or redefined.
         * @param callable $callback Callback function that defines the behaviour of a collation. It must accept two strings and return -1, 0, or 1 if the first string sorts before, sorts identically, or sorts after the second string respectively. An internal function that behaves like this is strcmp().
         * @return bool Returns true on success or false on failure.
         */
        public function createCollation(string $name, callable $callback): bool {}
        /**
         * Registers a user-defined function for use in SQL statements
         *
         * @param string $function_name The name of the function used in SQL statements.
         * @param callable $callback Callback function to handle the defined SQL function.
         * @param int $num_args The number of arguments that the SQL function takes. If this parameter is -1, then the SQL function may take any number of arguments.
         * @param int $flags A bitmask of flags. Currently, only Pdo\Sqlite::DETERMINISTIC is supported, which specifies that the function always returns the same result given the same inputs within a single SQL statement.
         * @return bool Returns true on success or false on failure.
         */
        public function createFunction(string $function_name, callable $callback, int $num_args = -1, int $flags = 0): bool {}
        /**
         * Description
         *
         * @param string $name Description.
         */
        public function loadExtension(string $name): void {}
        /**
         * Description
         *
         * @param string $table Description.
         * @param string $column Description.
         * @param int $rowid Description.
         * @param ?string $dbname Description.
         * @param int $flags One of the Pdo\Sqlite::OPEN_*
         */
        public function openBlob(string $table, string $column, int $rowid, ?string $dbname = 'main', int $flags = \Pdo\Sqlite::OPEN_READONLY) {}
        /**
         * Configures a callback to be used as an authorizer to limit what a statement can do
         *
         * @param ?callable $callback The callable to be invoked, or null to disable the current authorizer callback.
         */
        public function setAuthorizer(?callable $callback): void {}
    }
}
