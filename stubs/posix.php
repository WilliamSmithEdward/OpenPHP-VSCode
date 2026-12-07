<?php

// Declarations of PHP's `posix` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * Check whether the file exists.
     */
    const POSIX_F_OK = 0;
    /**
     * Check whether the file exists and has execute permissions.
     */
    const POSIX_X_OK = 1;
    /**
     * Check whether the file exists and has write permissions.
     */
    const POSIX_W_OK = 2;
    /**
     * Check whether the file exists and has read permissions.
     */
    const POSIX_R_OK = 4;
    /**
     * Normal file
     */
    const POSIX_S_IFREG = 32768;
    /**
     * Character special file
     */
    const POSIX_S_IFCHR = 8192;
    /**
     * Block special file
     */
    const POSIX_S_IFBLK = 24576;
    /**
     * FIFO (named pipe) special file
     */
    const POSIX_S_IFIFO = 4096;
    /**
     * Socket
     */
    const POSIX_S_IFSOCK = 49152;
    /**
     * The maximum size of the process's address space in bytes. See also PHP's memory_limit configuration directive.
     */
    const POSIX_RLIMIT_AS = 9;
    /**
     * The maximum size of a core file. If the limit is set to 0, no core file will be generated.
     */
    const POSIX_RLIMIT_CORE = 4;
    /**
     * The maximum amount of CPU time that the process can use, in seconds. When the soft limit is hit, a SIGXCPU signal will be sent, which can be caught with pcntl_signal(). Depending on the operating system, additional SIGXCPU signals may be sent each second until the hard limit is hit, at which point an uncatchable SIGKILL signal is sent.
     */
    const POSIX_RLIMIT_CPU = 0;
    /**
     * The maximum size of the process's data segment, in bytes. It is extremely unlikely that this will have any effect on the execution of PHP unless an extension is in use that calls brk() or sbrk().
     */
    const POSIX_RLIMIT_DATA = 2;
    /**
     * The maximum size of files that the process can create, in bytes.
     */
    const POSIX_RLIMIT_FSIZE = 1;
    /**
     * The maximum number of locks that the process can create. This is only supported on extremely old Linux kernels.
     */
    const POSIX_RLIMIT_LOCKS = 10;
    /**
     * The maximum number of bytes that can be locked into memory.
     */
    const POSIX_RLIMIT_MEMLOCK = 8;
    /**
     * The maximum number of bytes that can be allocated for POSIX message queues. PHP does not ship with support for POSIX message queues, so this limit will not have any effect unless you are using an extension that implements that support.
     */
    const POSIX_RLIMIT_MSGQUEUE = 12;
    /**
     * The maximum value to which the process can be reniced to. The value that will be used will be 20 - limit, as resource limit values cannot be negative.
     */
    const POSIX_RLIMIT_NICE = 13;
    /**
     * A value one greater than the maximum file descriptor number that can be opened by this process.
     */
    const POSIX_RLIMIT_NOFILE = 7;
    /**
     * The maximum number of processes (and/or threads, on some operating systems) that can be created for the real user ID of the process.
     */
    const POSIX_RLIMIT_NPROC = 6;
    /**
     * The maximum size of the process's resident set, in pages.
     */
    const POSIX_RLIMIT_RSS = 5;
    /**
     * The maximum real time priority that can be set via the sched_setscheduler() and sched_setparam() system calls.
     */
    const POSIX_RLIMIT_RTPRIO = 14;
    /**
     * The maximum amount of CPU time, in microseconds, that the process can consume without making a blocking system call if it is using real time scheduling.
     */
    const POSIX_RLIMIT_RTTIME = 15;
    /**
     * The maximum number of signals that can be queued for the real user ID of the process.
     */
    const POSIX_RLIMIT_SIGPENDING = 11;
    /**
     * The maximum size of the process stack, in bytes.
     */
    const POSIX_RLIMIT_STACK = 3;
    /**
     * Used to indicate an infinite value for a resource limit.
     */
    const POSIX_RLIMIT_INFINITY = -1;
    /**
     * The maximum number of bytes the arguments (and environment variables) can have. Available as of PHP 8.3.0.
     */
    const POSIX_SC_ARG_MAX = 0;
    /**
     * The maximum number of simultaneous processes per user. Available as of PHP 8.4.0.
     */
    const POSIX_SC_CHILD_MAX = 1;
    /**
     * The number of clock ticks per second. Available as of PHP 8.4.0.
     */
    const POSIX_SC_CLK_TCK = 2;
    /**
     * The number of bytes of the current page. Available as of PHP 8.3.0.
     */
    const POSIX_SC_PAGESIZE = 30;
    /**
     * The number of cpus configured system wise. Available as of PHP 8.3.0.
     */
    const POSIX_SC_NPROCESSORS_CONF = 83;
    /**
     * The number of cpus currently active system wise. Available as of PHP 8.3.0.
     */
    const POSIX_SC_NPROCESSORS_ONLN = 84;
    /**
     * The maximum number of links a given file or directory can have. Available as of PHP 8.3.0.
     */
    const POSIX_PC_LINK_MAX = 0;
    /**
     * The maximum number of bytes in a terminal canonical input buffer (pathname being then a character special file). Available as of PHP 8.3.0.
     */
    const POSIX_PC_MAX_CANON = 1;
    /**
     * The maximum number of bytes of a terminal input queue (pathname being then a character special file). Available as of PHP 8.3.0.
     */
    const POSIX_PC_MAX_INPUT = 2;
    /**
     * The maximum number of characters for a file name alone, not its path. Available as of PHP 8.3.0.
     */
    const POSIX_PC_NAME_MAX = 3;
    /**
     * The maximum number of characters for a full path name. Available as of PHP 8.3.0.
     */
    const POSIX_PC_PATH_MAX = 4;
    /**
     * The maximum number of bytes that can be written to a pipe in one operation. Available as of PHP 8.3.0.
     */
    const POSIX_PC_PIPE_BUF = 5;
    /**
     * If privileges are required to be allow chown() to work. Available as of PHP 8.3.0.
     */
    const POSIX_PC_CHOWN_RESTRICTED = 6;
    /**
     * If a file name (or files under a directory) is longer than POSIX_PC_NAME_MAX. Available as of PHP 8.3.0.
     */
    const POSIX_PC_NO_TRUNC = 7;
    /**
     * The minimum number of bytes of storage allocated for any portion of a file. Available as of PHP 8.3.0.
     */
    const POSIX_PC_ALLOC_SIZE_MIN = 18;
    /**
     * The maximum number of bytes in a symbolic link. Available as of PHP 8.3.0.
     */
    const POSIX_PC_SYMLINK_MAX = 19;
    /**
     * The maximum number of files that a process can have open at any time. Available as of PHP 8.5.0.
     */
    const POSIX_SC_OPEN_MAX = 4;
    /**
     * Send a signal to a process
     *
     * @param int $process_id The process identifier.
     * @param int $signal One of the PCNTL signals constants.
     * @return bool Returns true on success or false on failure.
     */
    function posix_kill(int $process_id, int $signal): bool {}
    /**
     * Return the current process identifier
     *
     * @return int Returns the identifier, as an int.
     */
    function posix_getpid(): int {}
    /**
     * Return the parent process identifier
     *
     * @return int Returns the identifier, as an int.
     */
    function posix_getppid(): int {}
    /**
     * Return the real user ID of the current process
     *
     * @return int Returns the user id, as an int
     */
    function posix_getuid(): int {}
    /**
     * Set the UID of the current process
     *
     * @param int $user_id The user id.
     * @return bool Returns true on success or false on failure.
     */
    function posix_setuid(int $user_id): bool {}
    /**
     * Return the effective user ID of the current process
     *
     * @return int Returns the user id, as an int
     */
    function posix_geteuid(): int {}
    /**
     * Set the effective UID of the current process
     *
     * @param int $user_id The user id.
     * @return bool Returns true on success or false on failure.
     */
    function posix_seteuid(int $user_id): bool {}
    /**
     * Return the real group ID of the current process
     *
     * @return int Returns the real group id, as an int.
     */
    function posix_getgid(): int {}
    /**
     * Set the GID of the current process
     *
     * @param int $group_id The group id.
     * @return bool Returns true on success or false on failure.
     */
    function posix_setgid(int $group_id): bool {}
    /**
     * Return the effective group ID of the current process
     *
     * @return int Returns an int of the effective group ID.
     */
    function posix_getegid(): int {}
    /**
     * Set the effective GID of the current process
     *
     * @param int $group_id The group id.
     * @return bool Returns true on success or false on failure.
     */
    function posix_setegid(int $group_id): bool {}
    /**
     * Return the group set of the current process
     *
     * @return array|false Returns an array of integers containing the numeric group ids of the group set of the current process, or false on failure.
     */
    function posix_getgroups(): array|false {}
    /**
     * Return login name
     *
     * @return string|false Returns the login name of the user, as a string, or false on failure.
     */
    function posix_getlogin(): string|false {}
    /**
     * Return the current process group identifier
     *
     * @return int Returns the identifier, as an int.
     */
    function posix_getpgrp(): int {}
    /**
     * Make the current process a session leader
     *
     * @return int Returns the session id, or -1 on errors.
     */
    function posix_setsid(): int {}
    /**
     * Set process group id for job control
     *
     * @param int $process_id The process id.
     * @param int $process_group_id The process group id.
     * @return bool Returns true on success or false on failure.
     */
    function posix_setpgid(int $process_id, int $process_group_id): bool {}
    /**
     * Get process group id for job control
     *
     * @param int $process_id The process id.
     * @return int|false Returns the identifier, as an int.
     */
    function posix_getpgid(int $process_id): int|false {}
    /**
     * Get the current sid of the process
     *
     * @param int $process_id The process identifier. If set to 0, the current process is assumed. If an invalid $process_id is specified, then false is returned and an error is set which can be checked with posix_get_last_error().
     * @return int|false Returns the identifier, as an int, or false on failure.
     */
    function posix_getsid(int $process_id): int|false {}
    /**
     * Get system name
     *
     * @return array|false Returns a hash of strings with information about the system. The indices of the hash are
     */
    function posix_uname(): array|false {}
    /**
     * Get process times
     *
     * @return array|false Returns a hash of strings with information about the current process CPU usage. The indices of the hash are:
     */
    function posix_times(): array|false {}
    /**
     * Get path name of controlling terminal
     *
     * @return string|false Upon successful completion, returns string of the pathname to the current controlling terminal. Otherwise false is returned and errno is set, which can be checked with posix_get_last_error().
     */
    function posix_ctermid(): string|false {}
    /**
     * Determine terminal device name
     *
     * @param mixed $file_descriptor The file descriptor, which is expected to be either a file resource or an int. An int will be assumed to be a file descriptor that can be passed directly to the underlying system call.
     * @return string|false On success, returns a string of the absolute path of the $file_descriptor. On failure, returns false
     */
    function posix_ttyname($file_descriptor): string|false {}
    /**
     * Determine if a file descriptor is an interactive terminal
     *
     * @param mixed $file_descriptor The file descriptor, which is expected to be either a file resource or an int. An int will be assumed to be a file descriptor that can be passed directly to the underlying system call.
     * @return bool Returns true if $file_descriptor is an open descriptor connected to a terminal and false otherwise.
     */
    function posix_isatty($file_descriptor): bool {}
    /**
     * Pathname of current directory
     *
     * @return string|false Returns a string of the absolute pathname on success. On error, returns false and sets errno which can be checked with posix_get_last_error().
     */
    function posix_getcwd(): string|false {}
    /**
     * Create a fifo special file (a named pipe)
     *
     * @param string $filename Path to the FIFO file.
     * @param int $permissions The second parameter $permissions has to be given in octal notation (e.g. 0644). The permission of the newly created FIFO also depends on the setting of the current umask(). The permissions of the created file are (mode & ~umask).
     * @return bool Returns true on success or false on failure.
     */
    function posix_mkfifo(string $filename, int $permissions): bool {}
    /**
     * Create a special or ordinary file (POSIX.1)
     *
     * @param string $filename The file to create
     * @param int $flags This parameter is constructed by a bitwise OR between file type (one of the following constants: POSIX_S_IFREG, POSIX_S_IFCHR, POSIX_S_IFBLK, POSIX_S_IFIFO or POSIX_S_IFSOCK) and permissions.
     * @param int $major The major device kernel identifier (required to pass when using S_IFCHR or S_IFBLK).
     * @param int $minor The minor device kernel identifier.
     * @return bool Returns true on success or false on failure.
     */
    function posix_mknod(string $filename, int $flags, int $major = 0, int $minor = 0): bool {}
    /**
     * Determine accessibility of a file
     *
     * @param string $filename The name of the file to be tested.
     * @param int $flags A mask consisting of one or more of POSIX_F_OK, POSIX_R_OK, POSIX_W_OK and POSIX_X_OK.
     * @return bool Returns true on success or false on failure.
     */
    function posix_access(string $filename, int $flags = 0): bool {}
    /**
     * Determine accessibility of a file
     *
     * @param string $filename The name of a file to be tested.
     * @param int $flags A mask consisting of one or more of POSIX_F_OK, POSIX_R_OK, POSIX_W_OK and POSIX_X_OK.
     * @return bool Returns true on success or false on failure.
     */
    function posix_eaccess(string $filename, int $flags = 0): bool {}
    /**
     * Return info about a group by name
     *
     * @param string $name The name of the group
     * @return array|false Returns an array on success, or false on failure. The array elements returned are:
     */
    function posix_getgrnam(string $name): array|false {}
    /**
     * Return info about a group by group id
     *
     * @param int $group_id The group id.
     * @return array|false The array elements returned are:
     */
    function posix_getgrgid(int $group_id): array|false {}
    /**
     * Return info about a user by username
     *
     * @param string $username An alphanumeric username.
     * @return array|false On success an array with the following elements is returned, else false is returned:
     */
    function posix_getpwnam(string $username): array|false {}
    /**
     * Return info about a user by user id
     *
     * @param int $user_id The user identifier.
     * @return array|false Returns an associative array with the following elements:
     */
    function posix_getpwuid(int $user_id): array|false {}
    /**
     * Return info about system resource limits
     *
     * @param ?int $resource If null, all current resource limits will be returned. Otherwise, specify the resource limit constant to retrieve a specific limit.
     * @return array|false Returns an associative array of elements for each limit that is defined. Each limit has a soft and a hard limit.
     */
    function posix_getrlimit(?int $resource = null): array|false {}
    /**
     * Set system resource limits
     *
     * @param int $resource The resource limit constant corresponding to the limit that is being set.
     * @param int $soft_limit The soft limit, in whatever unit the resource limit requires, or POSIX_RLIMIT_INFINITY.
     * @param int $hard_limit The hard limit, in whatever unit the resource limit requires, or POSIX_RLIMIT_INFINITY.
     * @return bool Returns true on success or false on failure.
     */
    function posix_setrlimit(int $resource, int $soft_limit, int $hard_limit): bool {}
    /**
     * Retrieve the error number set by the last posix function that failed
     *
     * @return int Returns the errno (error number) set by the last posix function that failed. If no errors exist, 0 is returned.
     */
    function posix_get_last_error(): int {}
    /**
     * posix_get_last_error()
     */
    function posix_errno(): int {}
    /**
     * Retrieve the system error message associated with the given errno
     *
     * @param int $error_code A POSIX error number, returned by posix_get_last_error(). If set to 0, then the string "Success" is returned.
     * @return string Returns the error message, as a string.
     */
    function posix_strerror(int $error_code): string {}
    /**
     * Calculate the group access list
     *
     * @param string $username The user to calculate the list for.
     * @param int $group_id Typically the group number from the password file.
     * @return bool Returns true on success or false on failure.
     */
    function posix_initgroups(string $username, int $group_id): bool {}
    /**
     * Returns system runtime information
     *
     * @param int $conf_id Identifier of the variable with the following constants POSIX_SC_ARG_MAX, POSIX_SC_PAGESIZE, POSIX_SC_NPROCESSORS_CONF, POSIX_SC_NPROCESSORS_ONLN, POSIX_SC_CHILD_MAX, POSIX_SC_CLK_TCK, POSIX_SC_OPEN_MAX
     * @return int Returns the numeric value related to $conf_id
     */
    function posix_sysconf(int $conf_id): int {}
    /**
     * Returns the value of a configurable limit
     *
     * @param string $path The name of the file whose limit you want to get.
     * @param int $name The name of the configurable limit, one of the following. POSIX_PC_LINK_MAX, POSIX_PC_MAX_CANON, POSIX_PC_MAX_INPUT, POSIX_PC_NAME_MAX, POSIX_PC_PATH_MAX, POSIX_PC_PIPE_BUF, POSIX_PC_CHOWN_RESTRICTED, POSIX_PC_NO_TRUNC, POSIX_PC_ALLOC_SIZE_MIN, POSIX_PC_SYMLINK_MAX.
     * @return int|false Returns the configurable limit or false.
     */
    function posix_pathconf(string $path, int $name): int|false {}
    /**
     * Returns the value of a configurable limit
     *
     * @param mixed $file_descriptor The file descriptor, which is expected to be either a file resource or an int. An int will be assumed to be a file descriptor that can be passed directly to the underlying system call.
     * @param int $name The name of the configurable limit, one of the following. POSIX_PC_LINK_MAX, POSIX_PC_MAX_CANON, POSIX_PC_MAX_INPUT, POSIX_PC_NAME_MAX, POSIX_PC_PATH_MAX, POSIX_PC_PIPE_BUF, POSIX_PC_CHOWN_RESTRICTED, POSIX_PC_NO_TRUNC, POSIX_PC_ALLOC_SIZE_MIN, POSIX_PC_SYMLINK_MAX.
     * @return int|false Returns the configurable limit or false.
     */
    function posix_fpathconf($file_descriptor, int $name): int|false {}
}
