<?php

/**
 * Writes OpenPHP's stubs: one file of declarations per PHP extension, read
 * from the running PHP with Reflection. Every signature is what this PHP
 * reports about itself. The doc comments are the PHP manual's words for the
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
    ];

    /** @var array<string, array{summary: string, params: array<string, string>, returns: string}> By lower-case name; a method's is `class::method`. */
    public array $callables = [];

    /** @var array<string, string> A class's first words about itself, by lower-case name. */
    public array $classes = [];

    /** @var array<string, string> By name as written; a class constant's is `Class::NAME`. */
    public array $constants = [];

    public function __construct(string $folder)
    {
        preg_match_all('/<!ENTITY\s+([\w.-]+)\s+(?:\'([^\']*)\'|"([^"]*)")\s*>/s', (string) file_get_contents("$folder/language-snippets.ent"), $found, PREG_SET_ORDER);
        foreach ($found as $entity) {
            $this->entities[$entity[1]] ??= $entity[2] !== '' ? $entity[2] : ($entity[3] ?? '');
        }
        foreach (['reference', 'language/predefined'] as $part) {
            $pages = [];
            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator("$folder/$part", FilesystemIterator::SKIP_DOTS)) as $file) {
                if ($file->getExtension() === 'xml') {
                    $pages[] = $file->getPathname();
                }
            }
            // The order files are found in differs between machines, and the first page to describe a name is kept.
            sort($pages);
            foreach ($pages as $page) {
                $this->read($this->expanded((string) file_get_contents($page)));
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

    private function read(string $xml): void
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
        if (preg_match('/<titleabbrev>\s*([\w\\\\]+)\s*<\/titleabbrev>/', $xml, $class) && preg_match('/<section\b[^>]*xml:id="[^"]*\.intro"[^>]*>(.*?)<\/section>/s', $xml, $intro)) {
            $this->classes[strtolower($class[1])] ??= $this->firstParagraph($intro[1]);
        }
        foreach ($this->entries($xml) as [$term, $item]) {
            if (preg_match('/<constant>\s*([\w\\\\]+(?:::\w+)?)\s*<\/constant>/', $term, $name)) {
                $this->constants[$name[1]] ??= $this->firstParagraph($item);
            }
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

/**
 * The doc comment of a function or method: the manual's summary, and its words for each parameter and for what
 * is returned. A tag's type is the declared one, so the comment adds words and changes no type.
 */
function callableComment(Manual $manual, string $name, ReflectionFunctionAbstract $function, string $indent): string
{
    $entry = $manual->callables[strtolower($name)] ?? ['summary' => '', 'params' => [], 'returns' => ''];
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
    return comment($indent, $manual->constants[$name] ?? '', $deprecated ? ['@deprecated'] : []);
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
            $lines[] = "case {$constant->getName()}" . ($value instanceof BackedEnum ? ' = ' . valueText($value->value) : '') . ';';
            continue;
        }
        $type = typeText($constant->getType());
        $lines[] = constantComment($manual, "{$class->getName()}::{$constant->getName()}", $constant->isDeprecated(), '') . ($constant->isFinal() ? 'final ' : '') . $visibility($constant) . ' const '
            . ($type === '' ? '' : "$type ") . $constant->getName() . ' = ' . (valueText($constant->getValue()) ?? 'null') . ';';
    }
    // An enum's `name` and `value` are reported as properties, which an enum cannot declare.
    foreach ($class->isEnum() ? [] : array_filter($class->getProperties(), $own) as $property) {
        $type = typeText($property->getType());
        $lines[] = $visibility($property) . ($property->isStatic() ? ' static' : '') . ($property->isReadOnly() ? ' readonly' : '')
            . ($type === '' ? '' : " $type") . ' $' . $property->getName() . ';';
    }
    foreach (array_filter($class->getMethods(), $own) as $method) {
        $abstract = $method->isAbstract();
        $lines[] = callableComment($manual, "{$class->getName()}::{$method->getName()}", $method, '')
            . ($method->isFinal() && !$class->isEnum() ? 'final ' : '') . ($abstract && !$class->isInterface() ? 'abstract ' : '')
            . $visibility($method) . ($method->isStatic() ? ' static' : '') . ' ' . signature($method) . ($abstract ? ';' : ' {}');
    }
    $body = $lines ? "\n    {\n        " . implode("\n        ", str_replace("\n", "\n        ", $lines)) . "\n    }" : ' {}';
    return comment('    ', $manual->classes[strtolower($class->getName())] ?? '', []) . "    $head$body\n";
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
        . "// Attribution 3.0 License (https://creativecommons.org/licenses/by/3.0/), each cut to its first paragraph.\n";
    ksort($namespaces);
    foreach ($namespaces as $namespace => $declarations) {
        $source .= "\nnamespace" . ($namespace === '' ? '' : " $namespace") . "\n{\n" . implode('', $declarations) . "}\n";
        $total += count($declarations);
    }
    file_put_contents("{$argv[1]}/" . str_replace(" ", "_", $extension) . ".php", $source);
}
echo "Wrote $total declarations in " . count($files) . " files from PHP " . PHP_VERSION . ".\n";
