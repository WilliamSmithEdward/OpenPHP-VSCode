<?php

/**
 * Writes OpenPHP's stubs: one file of declarations per PHP extension, read
 * from the running PHP with Reflection. Every signature is what this PHP
 * reports about itself, but for the properties a class keeps from
 * reflection, which are declared as the manual declares them. The doc comments are the PHP manual's words for the
 * same names, read from a checkout of its source, github.com/php/doc-en,
 * which the PHP Documentation Group publishes under the Creative Commons
 * Attribution 3.0 License. Run it with `npm run generate:stubs`, which uses
 * the pinned image in scripts/php/Dockerfile, so the output is the same on
 * every machine.
 *
 * Usage: php generate-stubs.php <output folder> <manual folder>
 */

declare(strict_types=1);

/**
 * What the PHP manual says of built-ins, in plain text: what a function, method, class or constant is for, and
 * what each parameter and return value means. The manual is DocBook with entities this script does not have a
 * catalogue for, so its pages are read as text, not parsed as XML.
 */
final class Manual
{
    /** Text longer than this is cut at the end of a sentence. */
    private const LONGEST = 500;

    /** @var array<string, string> What each entity stands for. Those of XML itself are decoded last, with the tags gone. */
    private array $entities = [
        'true' => 'true', 'false' => 'false', 'null' => 'null', 'php' => 'PHP', 'array' => 'array', 'string' => 'string',
        'integer' => 'int', 'float' => 'float', 'boolean' => 'bool', 'object' => 'object', 'resource' => 'resource',
        'callable' => 'callable', 'mixed' => 'mixed', 'iterable' => 'iterable', 'zwsp' => '', 'nbsp' => ' ',
        'Description' => 'Description',
    ];

    /** @var array<string, array{summary: string, params: array<string, string>, returns: string}> By lower-case name; a method's is `class::method`. */
    public array $callables = [];

    /** @var array<string, string> A class's first words about itself, by lower-case name. */
    public array $classes = [];

    /** @var array<string, string> By name as written; a class constant's is `Class::NAME`. */
    public array $constants = [];

    /**
     * @var array<string, string> What a page says of a constant in passing, as one of a list of the values a
     * parameter takes, by name as written. Used for a constant no page describes under its own entry.
     */
    public array $mentioned = [];

    /** @var array<string, string> What a magic method is for, by lower-case name: the same for every class that has it. */
    public array $magic = [];

    /**
     * @var array<string, array<string, string>> This project's own words for what the manual leaves undescribed,
     * from descriptions.php: by kind, then by name as written.
     */
    public array $ours = [];

    /** @var array<string, true> The entries of `$ours` that were used, as `kind name`. */
    public array $taken = [];

    /** This project's own words for a name, asked for only where the manual has none. */
    public function ours(string $kind, string $name): string
    {
        $words = $this->ours[$kind][$name] ?? '';
        if ($words !== '') {
            $this->taken["$kind $name"] = true;
        }
        return $words;
    }

    /** @var array<string, string> A property's words, by `class::name` with the class in lower case. */
    public array $properties = [];

    /**
     * @var array<string, list<array{string, string, string}>> The properties a class's page declares, by lower-case
     * class name: the modifiers, the type and the name of each.
     */
    public array $fields = [];

    /**
     * @var array<string, string> The older class a class is the equivalent of, by the newer one's lower-case name.
     * The manual says so on the pages of the newer DOM, and documents many of its methods only on the older class.
     */
    public array $equivalents = [];

    /** @var array<string, array{string, string}> The name and the words of each entry of a list of properties, by its id. */
    private array $entriesById = [];

    /** @var list<array{string, string}> Each class and the id of an entry its page shows among its properties. */
    private array $shown = [];

    public function __construct(string $folder)
    {
        preg_match_all('/<!ENTITY\s+([\w.-]+)\s+(?:\'([^\']*)\'|"([^"]*)")\s*>/s', (string) file_get_contents("$folder/language-snippets.ent"), $found, PREG_SET_ORDER);
        foreach ($found as $entity) {
            $this->entities[$entity[1]] ??= $entity[2] !== '' ? $entity[2] : ($entity[3] ?? '');
        }
        // The appendices come last: they hold the core's constants, and a page of the reference says more of a name both have.
        foreach (['reference', 'language/predefined', 'appendices'] as $part) {
            $pages = [];
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator("$folder/$part", FilesystemIterator::SKIP_DOTS)) as $file) {
                if ($file->getExtension() === 'xml') {
                    $pages[] = $file->getPathname();
                }
            }
            // The order files are found in differs between machines, and the first page to describe a name is kept.
            sort($pages);
            foreach ($pages as $page) {
                $this->read($this->expanded((string) file_get_contents($page)), str_starts_with(basename($page), 'constants'));
            }
        }
        // With every page read, an entry shown on another class's page can be found.
        foreach ($this->shown as [$class, $id]) {
            [$name, $words] = $this->entriesById[$id] ?? ['', ''];
            if ($words !== '') {
                $this->properties[strtolower($class) . "::$name"] ??= $words;
            }
        }
        // The magic methods share one page, a section to a method or to a pair of them. A method's words are the
        // section's first paragraph, or with a pair the first that names it. Notes and warnings are not its words.
        $aside = 'note|warning|caution|tip|example|informalexample';
        foreach (array_slice(explode('<sect2', $this->expanded((string) file_get_contents("$folder/language/oop5/magic.xml"))), 1) as $section) {
            $section = (string) preg_replace("/<($aside)\\b.*?<\\/\\1>/s", '', $section);
            preg_match_all('/<methodsynopsis\b.*?<methodname>\s*(\w+)\s*<\/methodname>.*?<\/methodsynopsis>/s', $section, $methods);
            $paragraphs = array_slice(preg_split('/(?=<(?:sim)?para\b)/', (string) substr($section, (int) strrpos($section, '</methodsynopsis>'))) ?: [], 1);
            foreach ($methods[1] as $method) {
                $about = count($methods[1]) === 1 ? $paragraphs : array_filter($paragraphs, fn(string $paragraph): bool => str_contains($paragraph, "$method()"));
                $this->magic[strtolower($method)] ??= $this->firstParagraph((string) reset($about));
            }
        }
        // `include` and its kind are statements, each with a page that is prose under a title.
        foreach (['include', 'include-once', 'require', 'require-once'] as $statement) {
            $xml = $this->expanded((string) file_get_contents("$folder/language/control-structures/$statement.xml"));
            if (preg_match('/<title>\s*(\w+)\s*<\/title>/', $xml, $title)) {
                $this->callables[$title[1]] ??= ['summary' => $this->firstParagraph($xml), 'params' => [], 'returns' => ''];
            }
        }
    }

    /** A page with its comments gone and its entities replaced by what they stand for. One nothing defines is dropped. */
    private function expanded(string $xml): string
    {
        $xml = (string) preg_replace('/<!--.*?-->/s', '', $xml);
        for ($round = 0; $round < 5; $round++) {
            $next = (string) preg_replace_callback(
                '/&([\w.-]+);/',
                fn(array $m): string => in_array($m[1], ['lt', 'gt', 'amp', 'quot', 'apos'], true) ? $m[0] : $this->entities[$m[1]] ?? '',
                $xml,
            );
            if ($next === $xml) {
                break;
            }
            $xml = $next;
        }
        return $xml;
    }

    /** @param bool $ofConstants Whether the page is one of an extension's pages of constants. */
    private function read(string $xml, bool $ofConstants): void
    {
        if (preg_match('/<refpurpose>(.*?)<\/refpurpose>/s', $xml, $purpose) && preg_match_all('/<refname>\s*(.*?)\s*<\/refname>/s', $xml, $names)) {
            $entry = ['summary' => $this->text($purpose[1]), 'params' => [], 'returns' => ''];
            if (preg_match('/<refsect1\b[^>]*role="parameters"[^>]*>(.*?)<\/refsect1>/s', $xml, $section)) {
                foreach ($this->entries($section[1]) as [$term, $item]) {
                    if (preg_match('/<parameter\b[^>]*>\s*(\w+)\s*<\/parameter>/', $term, $name)) {
                        $entry['params'][$name[1]] ??= $this->firstParagraph($item);
                    }
                }
            }
            if (preg_match('/<refsect1\b[^>]*role="returnvalues"[^>]*>(.*?)<\/refsect1>/s', $xml, $section)) {
                $entry['returns'] = $this->firstParagraph($section[1]);
            }
            foreach ($names[1] as $name) {
                $this->callables[strtolower($this->text($name))] ??= $entry;
            }
        }
        $class = preg_match('/<titleabbrev>\s*([\w\\\\]+)\s*<\/titleabbrev>/', $xml, $titled) ? $titled[1] : null;
        if ($class !== null && preg_match('/<section\b[^>]*xml:id="[^"]*\.intro"[^>]*>(.*?)<\/section>/s', $xml, $intro)) {
            $this->classes[strtolower($class)] ??= $this->firstParagraph($intro[1]);
        }
        // A class's page lists its properties, each entry under an id of the page's own. One class may show another's
        // entry in place of its own words.
        if ($class !== null && preg_match_all('/<varlistentry\b[^>]*xml:id="([^"]*\.props\.[^"]*)"[^>]*>(.*?)<\/varlistentry>/s', $xml, $listed, PREG_SET_ORDER)) {
            foreach ($listed as [, $id, $entry]) {
                if (preg_match('/<term>.*?<varname>\s*(\w+)\s*<\/varname>.*?<\/term>\s*<listitem>(.*)<\/listitem>/s', $entry, $own)) {
                    $this->entriesById[$id] = [$own[1], $this->firstParagraph($own[2])];
                    $this->shown[] = [$class, $id];
                } elseif (preg_match('/<xi:include\b[^>]*\bid\(\'([^\']+)\'\)/', $entry, $other)) {
                    $this->shown[] = [$class, $other[1]];
                }
            }
        }
        if ($class !== null && preg_match('/equivalent of\s+<classname>\s*([\w\\\\]+)\s*<\/classname>/', $xml, $older)) {
            $this->equivalents[strtolower($class)] ??= $older[1];
        }
        // The properties the page itself declares, which is all there is to know of one PHP keeps from reflection.
        if ($class !== null && preg_match_all('/<fieldsynopsis>((?:(?!<\/fieldsynopsis>).)*?)<varname\b[^>]*linkend="[^"]*\.props\.[^"]*"[^>]*>\s*(\w+)\s*<\/varname>/s', $xml, $declared, PREG_SET_ORDER)) {
            foreach ($declared as [, $before, $name]) {
                preg_match_all('/<modifier>\s*(\w+)\s*<\/modifier>/', $before, $modifiers);
                preg_match_all('/<type>\s*([\w\\\\]+)\s*<\/type>/', $before, $types);
                $this->fields[strtolower($class)][] = [implode(' ', $modifiers[1]), implode('|', $types[1]), $name];
            }
        }
        // An enum's page lists its cases, which are constants of the enum.
        if ($class !== null && preg_match_all('/<enumidentifier>\s*(\w+)\s*<\/enumidentifier>\s*<enumitemdescription>(.*?)<\/enumitemdescription>/s', $xml, $cases, PREG_SET_ORDER)) {
            foreach ($cases as [, $case, $words]) {
                $this->describe("$class::$case", $this->text($words));
            }
        }
        foreach ($this->entries($xml) as [$term, $item]) {
            if (preg_match('/<constant>\s*([\w\\\\]+(?:::\w+)?)\s*<\/constant>/', $term, $name)) {
                $this->describe($name[1], $this->firstParagraph($item));
            }
        }
        // A list of the values a parameter takes names a constant and says what it does: `NAME - words` or
        // `NAME: words`. Words that speak of a parameter mean nothing away from the function.
        preg_match_all('/<(member|para|simpara)>\s*<constant>\s*([\w\\\\]+(?:::\w+)?)\s*<\/constant>\s*(?:-|:)\s+((?:(?!<\/?(?:member|para|simpara|itemizedlist|variablelist|simplelist|programlisting|note)\b).)+)/s', $xml, $listed, PREG_SET_ORDER);
        foreach ($listed as [, , $name, $words]) {
            $words = $this->text($words);
            if ($words !== '' && !str_contains($words, '$') && ($this->mentioned[$name] ?? '') === '') {
                $this->mentioned[$name] = $words;
            }
        }
        // Some constants are rows of a table: the name in the first cell, the words in the column the table heads as
        // its description, or for a token of the language as its syntax. A table without such a column pairs a
        // constant with something else, its value or its type.
        // A row counts where the manual marks it as the constant's own, or the page is of constants: a table on a
        // function's page says what a constant does to that function.
        preg_match_all('/<(informaltable|table)\b.*?<\/\1>/s', $xml, $tables);
        foreach ($tables[0] as $table) {
            $column = false;
            foreach (preg_split('/<row\b/', $table) ?: [] as $row) {
                $cells = $this->cells($row);
                if ($column === false) {
                    // The heading is the first row that names such a column.
                    $column = array_find_key($cells, fn(string $cell): bool => in_array($this->text($cell), ['Description', 'Summary', 'Syntax'], true)) ?? false;
                } elseif (($ofConstants || preg_match('/^[^>]*\bxml:id="constant\./', $row)) && isset($cells[$column]) && preg_match('/^\s*<constant>\s*([\w\\\\]+(?:::\w+)?)\s*<\/constant>/', $cells[0], $name)) {
                    $this->describe($name[1], str_contains($cells[$column], 'para>') ? $this->firstParagraph($cells[$column]) : $this->text($cells[$column]));
                }
            }
        }
    }

    /** @return list<string> What each cell of a table's row holds. */
    private function cells(string $row): array
    {
        preg_match_all('/<entry\b[^>]*?(?:\/>|>(.*?)<\/entry>)/s', $row, $found);
        return $found[1];
    }

    /** Keeps the first words found for a constant. Many of the manual's entries for one are empty, and say nothing against a later page. */
    private function describe(string $constant, string $words): void
    {
        if (($this->constants[$constant] ?? '') === '') {
            $this->constants[$constant] = $words;
        }
    }

    /** @return list<array{string, string}> The term and the text of each entry of the page's lists of terms. */
    private function entries(string $xml): array
    {
        preg_match_all('/<varlistentry\b[^>]*>\s*<term>(.*?)<\/term>\s*<listitem>(.*?)<\/listitem>/s', $xml, $found, PREG_SET_ORDER);
        return array_map(fn(array $m): array => [$m[1], $m[2]], $found);
    }

    /** The first paragraph of a piece of a page, up to where a list, a table, an example or a note starts inside it. */
    private function firstParagraph(string $xml): string
    {
        $block = 'variablelist|itemizedlist|orderedlist|simplelist|informaltable|table|example|informalexample|programlisting|screen|note|warning|caution|tip|para|simpara';
        return preg_match("/<(?:sim)?para\\b[^>]*>(.*?)(?=<\\/(?:sim)?para>|<(?:$block)\\b)/s", $xml, $m) ? $this->text($m[1]) : '';
    }

    /** Markup as one line of text: a parameter as `$name`, a function as `name()`, every other tag dropped. */
    private function text(string $xml): string
    {
        $xml = (string) preg_replace_callback('/<parameter\b[^>]*>\s*(\w+)\s*<\/parameter>/', fn(array $m): string => '$' . $m[1], $xml);
        $xml = (string) preg_replace('/<(function|methodname)\b[^>]*>\s*([^<]*?)\s*<\/\1>/', '$2()', $xml);
        $text = trim((string) preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($xml), ENT_QUOTES | ENT_XML1, 'UTF-8')));
        // What would end the comment the text is written into.
        $text = str_replace('*/', '* /', $text);
        if (strlen($text) > self::LONGEST) {
            $end = strrpos(substr($text, 0, self::LONGEST), '. ');
            $text = $end === false ? '' : substr($text, 0, $end + 1);
        }
        return $text;
    }
}

/** A doc comment of a summary and tags, indented, or nothing when there is neither. */
function comment(string $indent, string $summary, array $tags): string
{
    if ($summary === '') {
        return $tags ? "$indent/** " . implode(' ', $tags) . " */\n" : '';
    }
    $lines = [$summary, ...($tags ? ['', ...$tags] : [])];
    return "$indent/**\n" . implode('', array_map(fn(string $line): string => rtrim("$indent * $line") . "\n", $lines)) . "$indent */\n";
}

/** Classes whose methods are another's own, which is where the manual describes them: PharData's are Phar's. */
const SHARED = ['PharData' => 'Phar'];

/**
 * The doc comment of a function or method: the manual's summary, and its words for each parameter and for what
 * is returned. A tag's type is the declared one, so the comment adds words and changes no type.
 */
function callableComment(Manual $manual, string $name, ReflectionFunctionAbstract $function, string $indent): string
{
    $entry = $manual->callables[strtolower($name)] ?? null;
    if ($entry === null && $function instanceof ReflectionMethod) {
        $class = $function->getDeclaringClass();
        $method = strtolower($function->getName());
        $given = ['cases' => 'unitenum', 'from' => 'backedenum', 'tryfrom' => 'backedenum'][$method] ?? null;
        $older = $manual->callables[strtolower(($manual->equivalents[strtolower($class->getName())] ?? '') . "::$method")] ?? null;
        if ($class->isEnum() && $given !== null) {
            // PHP gives every enum these, and the manual describes them once, on the interface.
            $entry = $manual->callables["$given::$method"] ?? null;
        } elseif (isset(SHARED[$class->getName()])) {
            $entry = $manual->callables[strtolower(SHARED[$class->getName()]) . "::$method"] ?? null;
        } elseif ($older !== null && !array_any($manual->equivalents, fn(string $name): bool => str_contains($older['summary'], $name))) {
            // Only what the method is for, and only in words that name no class of the older kind: its parameters
            // and what it returns may differ between the two classes.
            $entry = ['summary' => $older['summary'], 'params' => [], 'returns' => ''];
        } elseif (isset($manual->magic[$method])) {
            $entry = ['summary' => $manual->magic[$method], 'params' => [], 'returns' => ''];
        }
    }
    $entry ??= ['summary' => '', 'params' => [], 'returns' => ''];
    if ($entry['summary'] === '') {
        $entry['summary'] = $manual->ours('callables', $function instanceof ReflectionMethod ? "{$function->getDeclaringClass()->getName()}::{$function->getName()}" : $name);
    }
    $tags = [];
    foreach ($function->getParameters() as $param) {
        $text = $entry['params'][$param->getName()] ?? '';
        if ($text !== '') {
            $type = typeText($param->getType());
            $tags[] = '@param ' . ($type === '' ? 'mixed' : $type) . ' ' . ($param->isVariadic() ? '...' : '') . '$' . $param->getName() . " $text";
        }
    }
    $return = $function->getReturnType() ?? $function->getTentativeReturnType();
    if ($return !== null && $entry['returns'] !== '' && !in_array((string) $return, ['void', 'never'], true)) {
        $tags[] = '@return ' . typeText($return) . " {$entry['returns']}";
    }
    if ($function->isDeprecated()) {
        $tags[] = '@deprecated';
    }
    return comment($indent, $entry['summary'], $tags);
}

/**
 * What PHP's grammar has in place of a function, which reflection therefore does not list: its parameters and
 * what it gives, as the manual's synopsis has them. No file may declare one, and none is called: the stubs hold
 * them so that the editor finds the manual's words for `array(` as it does for `count(`.
 */
const CONSTRUCTS = [
    'array' => ['mixed ...$values', 'array'],
    'list' => ['mixed $var, mixed ...$vars', 'array'],
    'isset' => ['mixed $var, mixed ...$vars', 'bool'],
    'unset' => ['mixed $var, mixed ...$vars', 'void'],
    'empty' => ['mixed $var', 'bool'],
    'echo' => ['string ...$expressions', 'void'],
    'print' => ['string $expression', 'int'],
    'eval' => ['string $code', 'mixed'],
    'include' => ['string $path', 'mixed'],
    'include_once' => ['string $path', 'mixed'],
    'require' => ['string $path', 'mixed'],
    'require_once' => ['string $path', 'mixed'],
    '__halt_compiler' => ['', 'void'],
];

/** A construct as a function's declaration, under the manual's words for it. */
function constructText(Manual $manual, string $name, string $params, string $return): string
{
    $entry = $manual->callables[$name] ?? ['summary' => '', 'params' => [], 'returns' => ''];
    $tags = [];
    preg_match_all('/(\S+) ((?:\.\.\.)?\$(\w+))/', $params, $found, PREG_SET_ORDER);
    foreach ($found as [, $type, $written, $param]) {
        if (($entry['params'][$param] ?? '') !== '') {
            $tags[] = "@param $type $written {$entry['params'][$param]}";
        }
    }
    if ($return !== 'void' && $entry['returns'] !== '') {
        $tags[] = "@return $return {$entry['returns']}";
    }
    return comment('    ', $entry['summary'], $tags) . "    function $name($params): $return {}\n";
}

const BUILTIN = [
    'int', 'float', 'string', 'bool', 'array', 'callable', 'iterable', 'object', 'mixed', 'void', 'null', 'never',
    'false', 'true', 'static', 'self', 'parent',
];

/** A type as source. Class names get a leading backslash, because the stubs sit inside namespace blocks. */
function typeText(?ReflectionType $type): string
{
    if ($type === null) {
        return '';
    }
    return preg_replace_callback(
        '/[A-Za-z_][\w\\\\]*/',
        fn(array $m): string => in_array(strtolower($m[0]), BUILTIN, true) ? $m[0] : '\\' . $m[0],
        (string) $type,
    );
}

/** A value as one line of source, or null when it has no literal form. */
function valueText(mixed $value): ?string
{
    if (is_object($value) || is_resource($value)) {
        return null;
    }
    if (is_array($value)) {
        $items = [];
        foreach ($value as $key => $item) {
            $items[] = (is_int($key) ? '' : var_export($key, true) . ' => ') . (valueText($item) ?? 'null');
        }
        return '[' . implode(', ', $items) . ']';
    }
    if (is_string($value)) {
        // Control characters would break the one-line form, so they are written as escapes.
        return preg_match('/[\x00-\x1f\x7f-\xff]/', $value)
            ? '"' . preg_replace_callback('/[\x00-\x1f\x7f-\xff"\\\\$]/', fn(array $m): string => sprintf('\x%02x', ord($m[0])), $value) . '"'
            : var_export($value, true);
    }
    return $value === null ? 'null' : var_export($value, true);
}

function paramsText(ReflectionFunctionAbstract $function): string
{
    $params = [];
    foreach ($function->getParameters() as $param) {
        $type = typeText($param->getType());
        $text = ($type === '' ? '' : "$type ") . ($param->isPassedByReference() ? '&' : '') . ($param->isVariadic() ? '...' : '') . '$' . $param->getName();
        if ($param->isOptional() && !$param->isVariadic()) {
            $default = 'null';
            try {
                if ($param->isDefaultValueAvailable()) {
                    $default = $param->isDefaultValueConstant()
                        ? preg_replace('/^(?!self::|static::|parent::)(?=.*(::|\\\\))/', '\\', $param->getDefaultValueConstantName())
                        : (valueText($param->getDefaultValue()) ?? 'null');
                }
            } catch (Throwable) {
                // Some internal defaults cannot be evaluated; the parameter stays optional.
            }
            $text .= " = $default";
        }
        $params[] = $text;
    }
    return implode(', ', $params);
}

function signature(ReflectionFunctionAbstract $function): string
{
    $return = $function->getReturnType() ?? $function->getTentativeReturnType();
    return 'function ' . ($function->returnsReference() ? '&' : '') . $function->getShortName()
        . '(' . paramsText($function) . ')' . ($return === null ? '' : ': ' . typeText($return));
}

/** The doc comment of a constant: the manual's words for it, and whether it is deprecated. */
function constantComment(Manual $manual, string $name, bool $deprecated, string $indent): string
{
    $words = ($manual->constants[$name] ?? '') ?: $manual->mentioned[$name] ?? '';
    return comment($indent, $words ?: $manual->ours('constants', $name), $deprecated ? ['@deprecated'] : []);
}

function classText(ReflectionClass $class, Manual $manual): string
{
    $name = $class->getShortName();
    $interfaces = array_map(fn(string $n): string => "\\$n", array_diff(
        $class->getInterfaceNames(),
        // Interfaces that arrive through the parent or through another interface are not repeated.
        $class->getParentClass() ? $class->getParentClass()->getInterfaceNames() : [],
        ...array_map(fn(ReflectionClass $i): array => $i->getInterfaceNames(), array_values($class->getInterfaces())),
    ));
    if ($class->isEnum()) {
        $backing = (new ReflectionEnum($class->getName()))->getBackingType();
        $interfaces = array_diff($interfaces, ['\UnitEnum', '\BackedEnum']);
        $head = "enum $name" . ($backing ? ': ' . typeText($backing) : '') . ($interfaces ? ' implements ' . implode(', ', $interfaces) : '');
    } elseif ($class->isInterface()) {
        $head = "interface $name" . ($interfaces ? ' extends ' . implode(', ', $interfaces) : '');
    } elseif ($class->isTrait()) {
        $head = "trait $name";
    } else {
        $head = ($class->isFinal() ? 'final ' : '') . ($class->isAbstract() ? 'abstract ' : '') . ($class->isReadOnly() ? 'readonly ' : '') . "class $name"
            . ($class->getParentClass() ? ' extends \\' . $class->getParentClass()->getName() : '')
            . ($interfaces ? ' implements ' . implode(', ', $interfaces) : '');
    }
    $own = fn(Reflector $member): bool => $member->getDeclaringClass()->getName() === $class->getName();
    $visibility = fn(Reflector $member): string => $member->isPrivate() ? 'private' : ($member->isProtected() ? 'protected' : 'public');
    $lines = [];
    foreach (array_filter($class->getReflectionConstants(), $own) as $constant) {
        if ($constant->isEnumCase()) {
            $value = $constant->getValue();
            $lines[] = constantComment($manual, "{$class->getName()}::{$constant->getName()}", $constant->isDeprecated(), '') . "case {$constant->getName()}" . ($value instanceof BackedEnum ? ' = ' . valueText($value->value) : '') . ';';
            continue;
        }
        $type = typeText($constant->getType());
        $lines[] = constantComment($manual, "{$class->getName()}::{$constant->getName()}", $constant->isDeprecated(), '') . ($constant->isFinal() ? 'final ' : '') . $visibility($constant) . ' const '
            . ($type === '' ? '' : "$type ") . $constant->getName() . ' = ' . (valueText($constant->getValue()) ?? 'null') . ';';
    }
    // An enum's `name` and `value` are reported as properties, which an enum cannot declare.
    foreach ($class->isEnum() ? [] : array_filter($class->getProperties(), $own) as $property) {
        $type = typeText($property->getType());
        $words = $manual->properties[strtolower($class->getName()) . "::{$property->getName()}"] ?? '';
        $lines[] = comment('', $words ?: $manual->ours('properties', "{$class->getName()}::{$property->getName()}"), [])
            . $visibility($property) . ($property->isStatic() ? ' static' : '') . ($property->isReadOnly() ? ' readonly' : '')
            . ($type === '' ? '' : " $type") . ' $' . $property->getName() . ';';
    }
    // Some classes keep their properties from reflection, DateInterval's `y` and `days` among them. Those are
    // declared as the manual's page for the class declares them: the one place a stub is not PHP's own report.
    foreach ($class->isEnum() || $class->isInterface() ? [] : $manual->fields[strtolower($class->getName())] ?? [] as [$modifiers, $type, $field]) {
        if (!$class->hasProperty($field) && $modifiers !== '') {
            $type = preg_replace_callback('/[A-Za-z_][\w\\\\]*/', fn(array $m): string => in_array(strtolower($m[0]), BUILTIN, true) ? $m[0] : '\\' . $m[0], $type);
            $lines[] = comment('', $manual->properties[strtolower($class->getName()) . "::$field"] ?? '', []) . $modifiers . ($type === '' ? '' : " $type") . " \$$field;";
        }
    }
    foreach (array_filter($class->getMethods(), $own) as $method) {
        $abstract = $method->isAbstract();
        $lines[] = callableComment($manual, "{$class->getName()}::{$method->getName()}", $method, '')
            . ($method->isFinal() && !$class->isEnum() ? 'final ' : '') . ($abstract && !$class->isInterface() ? 'abstract ' : '')
            . $visibility($method) . ($method->isStatic() ? ' static' : '') . ' ' . signature($method) . ($abstract ? ';' : ' {}');
    }
    $body = $lines ? "\n    {\n        " . implode("\n        ", str_replace("\n", "\n        ", $lines)) . "\n    }" : ' {}';
    return comment('    ', ($manual->classes[strtolower($class->getName())] ?? '') ?: $manual->ours('classes', $class->getName()), []) . "    $head$body\n";
}

/** The namespace part of a name, and '' for a global one. */
function namespaceOf(string $name): string
{
    $at = strrpos($name, '\\');
    return $at === false ? '' : substr($name, 0, $at);
}

if ($argc < 3 || !is_dir($argv[1]) || !is_file("{$argv[2]}/language-snippets.ent")) {
    fwrite(STDERR, "Usage: php generate-stubs.php <output folder> <manual folder>\n");
    exit(1);
}
$manual = new Manual($argv[2]);
$manual->ours = require __DIR__ . '/descriptions.php';

// extension => namespace => source of each declaration
$files = [];
foreach (get_defined_constants(true) as $extension => $constants) {
    if ($extension === 'user') {
        continue;
    }
    foreach ($constants as $name => $value) {
        $text = valueText($value);
        if ($text !== null && preg_match('/^[A-Za-z_][\w\\\\]*$/', $name)) {
            $short = substr($name, strlen(namespaceOf($name)) + (namespaceOf($name) === '' ? 0 : 1));
            $files[strtolower($extension)][namespaceOf($name)][] = constantComment($manual, $name, (new ReflectionConstant($name))->isDeprecated(), '    ') . "    const $short = $text;\n";
        }
    }
}
foreach (get_defined_functions()['internal'] as $name) {
    $function = new ReflectionFunction($name);
    $extension = strtolower((string) $function->getExtensionName());
    $files[$extension][$function->getNamespaceName()][] = callableComment($manual, $name, $function, '    ') . '    ' . signature($function) . " {}\n";
}
foreach (CONSTRUCTS as $name => [$params, $return]) {
    $files['core'][''][] = constructText($manual, $name, $params, $return);
}
foreach ([...get_declared_interfaces(), ...get_declared_classes(), ...get_declared_traits()] as $name) {
    $class = new ReflectionClass($name);
    if ($class->isInternal() && !$class->isAnonymous()) {
        $files[strtolower((string) $class->getExtensionName())][$class->getNamespaceName()][] = classText($class, $manual);
    }
}

ksort($files);
$total = 0;
foreach ($files as $extension => $namespaces) {
    $source = "<?php\n\n// Declarations of PHP's `$extension` extension, generated from PHP " . PHP_VERSION
        . " by scripts/generate-stubs.php.\n// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.\n"
        . "// The doc comments are from the PHP Manual, (c) the PHP Documentation Group, used under the Creative Commons\n"
        . "// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.\n"
        . "// Where the manual describes a name nowhere, the words are OpenPHP's own, from scripts/descriptions.php.\n";
    ksort($namespaces);
    foreach ($namespaces as $namespace => $declarations) {
        $source .= "\nnamespace" . ($namespace === '' ? '' : " $namespace") . "\n{\n" . implode('', $declarations) . "}\n";
        $total += count($declarations);
    }
    file_put_contents("{$argv[1]}/" . str_replace(" ", "_", $extension) . ".php", $source);
}
echo "Wrote $total declarations in " . count($files) . " files from PHP " . PHP_VERSION . ".\n";

// An entry of descriptions.php that nothing asked for names something PHP no longer has, or that the manual now
// describes: either way it is to be deleted, so that the file holds only words that are shown.
$unused = [];
foreach ($manual->ours as $kind => $entries) {
    foreach (array_keys($entries) as $name) {
        if (!isset($manual->taken["$kind $name"])) {
            $unused[] = "$kind $name";
        }
    }
}
if ($unused) {
    fwrite(STDERR, "descriptions.php has " . count($unused) . " unused entries, to delete:\n  " . implode("\n  ", $unused) . "\n");
    exit(1);
}
