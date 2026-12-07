<?php

// Declarations of PHP's `tokenizer` extension, generated from PHP 8.5.13 by scripts/generate-stubs.php.
// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.
// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons
// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.
// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.

namespace
{
    /**
     * 123, 012, 0x1ac, etc.
     */
    const T_LNUMBER = 260;
    /**
     * 0.12, etc.
     */
    const T_DNUMBER = 261;
    /**
     * parent, self, etc.
     */
    const T_STRING = 262;
    /**
     * \App\Namespace
     */
    const T_NAME_FULLY_QUALIFIED = 263;
    /**
     * namespace\Namespace
     */
    const T_NAME_RELATIVE = 264;
    /**
     * App\Namespace
     */
    const T_NAME_QUALIFIED = 265;
    /**
     * $foo
     */
    const T_VARIABLE = 266;
    /**
     * Text outside PHP tags.
     */
    const T_INLINE_HTML = 267;
    /**
     * " $a"
     */
    const T_ENCAPSED_AND_WHITESPACE = 268;
    /**
     * "foo" or 'bar'
     */
    const T_CONSTANT_ENCAPSED_STRING = 269;
    /**
     * "${a
     */
    const T_STRING_VARNAME = 270;
    /**
     * "$a[0]"
     */
    const T_NUM_STRING = 271;
    /**
     * include
     */
    const T_INCLUDE = 272;
    /**
     * include_once
     */
    const T_INCLUDE_ONCE = 273;
    /**
     * eval()
     */
    const T_EVAL = 274;
    /**
     * require
     */
    const T_REQUIRE = 275;
    /**
     * require_once
     */
    const T_REQUIRE_ONCE = 276;
    /**
     * or
     */
    const T_LOGICAL_OR = 277;
    /**
     * xor
     */
    const T_LOGICAL_XOR = 278;
    /**
     * and
     */
    const T_LOGICAL_AND = 279;
    /**
     * print
     */
    const T_PRINT = 280;
    /**
     * yield
     */
    const T_YIELD = 281;
    /**
     * yield from
     */
    const T_YIELD_FROM = 282;
    /**
     * instanceof
     */
    const T_INSTANCEOF = 283;
    /**
     * new
     */
    const T_NEW = 284;
    /**
     * clone
     */
    const T_CLONE = 285;
    /**
     * exit or die
     */
    const T_EXIT = 286;
    /**
     * if
     */
    const T_IF = 287;
    /**
     * elseif
     */
    const T_ELSEIF = 288;
    /**
     * else
     */
    const T_ELSE = 289;
    /**
     * endif
     */
    const T_ENDIF = 290;
    /**
     * echo
     */
    const T_ECHO = 291;
    /**
     * do
     */
    const T_DO = 292;
    /**
     * while
     */
    const T_WHILE = 293;
    /**
     * endwhile
     */
    const T_ENDWHILE = 294;
    /**
     * for
     */
    const T_FOR = 295;
    /**
     * endfor
     */
    const T_ENDFOR = 296;
    /**
     * foreach
     */
    const T_FOREACH = 297;
    /**
     * endforeach
     */
    const T_ENDFOREACH = 298;
    /**
     * declare
     */
    const T_DECLARE = 299;
    /**
     * enddeclare
     */
    const T_ENDDECLARE = 300;
    /**
     * as
     */
    const T_AS = 301;
    /**
     * switch
     */
    const T_SWITCH = 302;
    /**
     * endswitch
     */
    const T_ENDSWITCH = 303;
    /**
     * case
     */
    const T_CASE = 304;
    /**
     * default
     */
    const T_DEFAULT = 305;
    /**
     * match
     */
    const T_MATCH = 306;
    /**
     * break
     */
    const T_BREAK = 307;
    /**
     * continue
     */
    const T_CONTINUE = 308;
    /**
     * goto
     */
    const T_GOTO = 309;
    /**
     * function
     */
    const T_FUNCTION = 310;
    /**
     * fn
     */
    const T_FN = 311;
    /**
     * const
     */
    const T_CONST = 312;
    /**
     * return
     */
    const T_RETURN = 313;
    /**
     * try
     */
    const T_TRY = 314;
    /**
     * catch
     */
    const T_CATCH = 315;
    /**
     * finally
     */
    const T_FINALLY = 316;
    /**
     * throw
     */
    const T_THROW = 317;
    /**
     * use
     */
    const T_USE = 318;
    /**
     * insteadof
     */
    const T_INSTEADOF = 319;
    /**
     * global
     */
    const T_GLOBAL = 320;
    /**
     * static
     */
    const T_STATIC = 321;
    /**
     * abstract
     */
    const T_ABSTRACT = 322;
    /**
     * final
     */
    const T_FINAL = 323;
    /**
     * private
     */
    const T_PRIVATE = 324;
    /**
     * protected
     */
    const T_PROTECTED = 325;
    /**
     * public
     */
    const T_PUBLIC = 326;
    /**
     * private(set)
     */
    const T_PRIVATE_SET = 327;
    /**
     * protected(set)
     */
    const T_PROTECTED_SET = 328;
    /**
     * public(set)
     */
    const T_PUBLIC_SET = 329;
    /**
     * readonly
     */
    const T_READONLY = 330;
    /**
     * var
     */
    const T_VAR = 331;
    /**
     * unset()
     */
    const T_UNSET = 332;
    /**
     * isset()
     */
    const T_ISSET = 333;
    /**
     * empty
     */
    const T_EMPTY = 334;
    /**
     * __halt_compiler()
     */
    const T_HALT_COMPILER = 335;
    /**
     * class
     */
    const T_CLASS = 336;
    /**
     * trait
     */
    const T_TRAIT = 337;
    /**
     * interface
     */
    const T_INTERFACE = 338;
    /**
     * enum
     */
    const T_ENUM = 339;
    /**
     * extends
     */
    const T_EXTENDS = 340;
    /**
     * implements
     */
    const T_IMPLEMENTS = 341;
    /**
     * namespace
     */
    const T_NAMESPACE = 342;
    /**
     * list()
     */
    const T_LIST = 343;
    /**
     * array()
     */
    const T_ARRAY = 344;
    /**
     * callable
     */
    const T_CALLABLE = 345;
    /**
     * __LINE__
     */
    const T_LINE = 346;
    /**
     * __FILE__
     */
    const T_FILE = 347;
    /**
     * __DIR__
     */
    const T_DIR = 348;
    /**
     * __CLASS__
     */
    const T_CLASS_C = 349;
    /**
     * __TRAIT__
     */
    const T_TRAIT_C = 350;
    /**
     * __METHOD__
     */
    const T_METHOD_C = 351;
    /**
     * __FUNCTION__
     */
    const T_FUNC_C = 352;
    /**
     * __PROPERTY__
     */
    const T_PROPERTY_C = 353;
    /**
     * __NAMESPACE__
     */
    const T_NS_C = 354;
    /**
     * #[
     */
    const T_ATTRIBUTE = 355;
    /**
     * +=
     */
    const T_PLUS_EQUAL = 356;
    /**
     * -=
     */
    const T_MINUS_EQUAL = 357;
    /**
     * *=
     */
    const T_MUL_EQUAL = 358;
    /**
     * /=
     */
    const T_DIV_EQUAL = 359;
    /**
     * .=
     */
    const T_CONCAT_EQUAL = 360;
    /**
     * %=
     */
    const T_MOD_EQUAL = 361;
    /**
     * &=
     */
    const T_AND_EQUAL = 362;
    /**
     * |=
     */
    const T_OR_EQUAL = 363;
    /**
     * ^=
     */
    const T_XOR_EQUAL = 364;
    /**
     * <<=
     */
    const T_SL_EQUAL = 365;
    /**
     * >>=
     */
    const T_SR_EQUAL = 366;
    /**
     * ??=
     */
    const T_COALESCE_EQUAL = 367;
    /**
     * ||
     */
    const T_BOOLEAN_OR = 368;
    /**
     * &&
     */
    const T_BOOLEAN_AND = 369;
    /**
     * ==
     */
    const T_IS_EQUAL = 370;
    /**
     * != or <>
     */
    const T_IS_NOT_EQUAL = 371;
    /**
     * ===
     */
    const T_IS_IDENTICAL = 372;
    /**
     * !==
     */
    const T_IS_NOT_IDENTICAL = 373;
    /**
     * <=
     */
    const T_IS_SMALLER_OR_EQUAL = 374;
    /**
     * >=
     */
    const T_IS_GREATER_OR_EQUAL = 375;
    /**
     * <=>
     */
    const T_SPACESHIP = 376;
    /**
     * <<
     */
    const T_SL = 377;
    /**
     * >>
     */
    const T_SR = 378;
    /**
     * ++
     */
    const T_INC = 379;
    /**
     * --
     */
    const T_DEC = 380;
    /**
     * (int) or (integer)
     */
    const T_INT_CAST = 381;
    /**
     * (real), (double) or (float)
     */
    const T_DOUBLE_CAST = 382;
    /**
     * (string)
     */
    const T_STRING_CAST = 383;
    /**
     * (array)
     */
    const T_ARRAY_CAST = 384;
    /**
     * (object)
     */
    const T_OBJECT_CAST = 385;
    /**
     * (bool) or (boolean)
     */
    const T_BOOL_CAST = 386;
    /**
     * (unset)
     */
    const T_UNSET_CAST = 387;
    /**
     * (void)
     */
    const T_VOID_CAST = 388;
    /**
     * ->
     */
    const T_OBJECT_OPERATOR = 389;
    /**
     * ?->
     */
    const T_NULLSAFE_OBJECT_OPERATOR = 390;
    /**
     * =>
     */
    const T_DOUBLE_ARROW = 391;
    /**
     * // or #, and /* * /
     */
    const T_COMMENT = 392;
    /**
     * /** * /
     */
    const T_DOC_COMMENT = 393;
    /**
     * <?php, <? or <%
     */
    const T_OPEN_TAG = 394;
    /**
     * <?= or <%=
     */
    const T_OPEN_TAG_WITH_ECHO = 395;
    /**
     * ?> or %>
     */
    const T_CLOSE_TAG = 396;
    /**
     * \t \r\n
     */
    const T_WHITESPACE = 397;
    /**
     * <<<
     */
    const T_START_HEREDOC = 398;
    /**
     * The closing identifier of a heredoc or nowdoc.
     */
    const T_END_HEREDOC = 399;
    /**
     * ${
     */
    const T_DOLLAR_OPEN_CURLY_BRACES = 400;
    /**
     * {$
     */
    const T_CURLY_OPEN = 401;
    /**
     * ::
     */
    const T_PAAMAYIM_NEKUDOTAYIM = 402;
    /**
     * \
     */
    const T_NS_SEPARATOR = 403;
    /**
     * ...
     */
    const T_ELLIPSIS = 404;
    /**
     * ??
     */
    const T_COALESCE = 405;
    /**
     * **
     */
    const T_POW = 406;
    /**
     * **=
     */
    const T_POW_EQUAL = 407;
    /**
     * |>
     */
    const T_PIPE = 408;
    /**
     * &
     */
    const T_AMPERSAND_FOLLOWED_BY_VAR_OR_VARARG = 409;
    /**
     * &
     */
    const T_AMPERSAND_NOT_FOLLOWED_BY_VAR_OR_VARARG = 410;
    /**
     * A character the lexer does not accept: anything below ASCII 32 but a tab, a line feed and a carriage return.
     */
    const T_BAD_CHARACTER = 411;
    /**
     * ::
     */
    const T_DOUBLE_COLON = 402;
    /**
     * Recognises the ability to use reserved words in specific contexts.
     */
    const TOKEN_PARSE = 1;
    /**
     * Split given source into PHP tokens
     *
     * @param string $code The PHP source to parse.
     * @param int $flags Valid flags:
     * @return array An array of token identifiers. Each individual token identifier is either a single character (i.e.: ;, ., >, !, etc...), or a three element array containing the token index in element 0, the string content of the original token in element 1 and the line number in element 2.
     */
    function token_get_all(string $code, int $flags = 0): array {}
    /**
     * Get the symbolic name of a given PHP token
     *
     * @param int $id The token value.
     * @return string The symbolic name of the given $id.
     */
    function token_name(int $id): string {}
    /**
     * This class provides an alternative to token_get_all(). While the function returns tokens either as a single-character string, or an array with a token ID, token text and line number, PhpToken::tokenize() normalizes all tokens into PhpToken objects, which makes code operating on tokens more memory efficient and readable.
     */
    class PhpToken implements \Stringable
    {
        /**
         * One of the T_* constants, or an ASCII codepoint representing a single-char token.
         */
        public int $id;
        /**
         * The textual content of the token.
         */
        public string $text;
        /**
         * The starting line number (1-based) of the token.
         */
        public int $line;
        /**
         * The starting position (0-based) in the tokenized string (the number of bytes).
         */
        public int $pos;
        /**
         * Splits given source into PHP tokens, represented by PhpToken objects.
         *
         * @param string $code The PHP source to parse.
         * @param int $flags Valid flags:
         * @return array An array of PHP tokens represented by instances of PhpToken or its descendants. This method returns static[] so that PhpToken can be seamlessly extended.
         */
        public static function tokenize(string $code, int $flags = 0): array {}
        /**
         * Returns a new PhpToken object
         *
         * @param int $id One of the T_* constants (see ), or an ASCII codepoint representing a single-char token.
         * @param string $text The textual content of the token.
         * @param int $line The starting line number (1-based) of the token.
         * @param int $pos The starting position (0-based) in the tokenized string (the number of bytes).
         */
        final public function __construct(int $id, string $text, int $line = -1, int $pos = -1) {}
        /**
         * Tells whether the token is of given kind.
         *
         * @param mixed $kind Either a single value to match the token's id or textual content, or an array thereof.
         * @return bool A boolean value whether the token is of given kind.
         */
        public function is($kind): bool {}
        /**
         * Tells whether the token would be ignored by the PHP parser.
         *
         * @return bool A boolean value whether the token would be ignored by the PHP parser (such as whitespace or comments).
         */
        public function isIgnorable(): bool {}
        /**
         * Returns the name of the token.
         *
         * @return ?string An ASCII character for single-char tokens, or one of T_* constant names for known tokens (see ), or null for unknown tokens.
         */
        public function getTokenName(): ?string {}
        /**
         * Returns the textual content of the token.
         *
         * @return string A textual content of the token.
         */
        public function __toString(): string {}
    }
}
