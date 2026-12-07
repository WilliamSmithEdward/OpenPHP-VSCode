<?php

/**
 * Writes OpenPHP's stubs: one file of declarations per PHP extension, read
 * from the running PHP with Reflection. Nothing is copied from documentation
 * or from anyone's source: every signature is what this PHP reports about
 * itself. Run it with `npm run generate:stubs`, which uses the pinned image in
 * scripts/php/Dockerfile, so the output is the same on every machine.
 *
 * Usage: php generate-stubs.php <output folder>
 */

declare(strict_types=1);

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

function deprecated(bool $is, string $indent): string
{
    return $is ? "$indent/** @deprecated */\n" : '';
}

function classText(ReflectionClass $class): string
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
        $lines[] = deprecated($constant->isDeprecated(), '') . ($constant->isFinal() ? 'final ' : '') . $visibility($constant) . ' const '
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
        $lines[] = deprecated($method->isDeprecated(), '')
            . ($method->isFinal() && !$class->isEnum() ? 'final ' : '') . ($abstract && !$class->isInterface() ? 'abstract ' : '')
            . $visibility($method) . ($method->isStatic() ? ' static' : '') . ' ' . signature($method) . ($abstract ? ';' : ' {}');
    }
    $body = $lines ? "\n    {\n        " . implode("\n        ", str_replace("\n", "\n        ", $lines)) . "\n    }" : ' {}';
    return "    $head$body\n";
}

/** The namespace part of a name, and '' for a global one. */
function namespaceOf(string $name): string
{
    $at = strrpos($name, '\\');
    return $at === false ? '' : substr($name, 0, $at);
}

if ($argc < 2 || !is_dir($argv[1])) {
    fwrite(STDERR, "Usage: php generate-stubs.php <output folder>\n");
    exit(1);
}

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
            $files[strtolower($extension)][namespaceOf($name)][] = deprecated((new ReflectionConstant($name))->isDeprecated(), '    ') . "    const $short = $text;\n";
        }
    }
}
foreach (get_defined_functions()['internal'] as $name) {
    $function = new ReflectionFunction($name);
    $extension = strtolower((string) $function->getExtensionName());
    $files[$extension][$function->getNamespaceName()][] = deprecated($function->isDeprecated(), '    ') . '    ' . signature($function) . " {}\n";
}
foreach ([...get_declared_interfaces(), ...get_declared_classes(), ...get_declared_traits()] as $name) {
    $class = new ReflectionClass($name);
    if ($class->isInternal() && !$class->isAnonymous()) {
        $files[strtolower((string) $class->getExtensionName())][$class->getNamespaceName()][] = classText($class);
    }
}

ksort($files);
$total = 0;
foreach ($files as $extension => $namespaces) {
    $source = "<?php\n\n// Declarations of PHP's `$extension` extension, generated from PHP " . PHP_VERSION
        . " by scripts/generate-stubs.php.\n// Do not edit: run `npm run generate:stubs`. The bodies are empty; this file is never run.\n";
    ksort($namespaces);
    foreach ($namespaces as $namespace => $declarations) {
        $source .= "\nnamespace" . ($namespace === '' ? '' : " $namespace") . "\n{\n" . implode('', $declarations) . "}\n";
        $total += count($declarations);
    }
    file_put_contents("{$argv[1]}/" . str_replace(" ", "_", $extension) . ".php", $source);
}
echo "Wrote $total declarations in " . count($files) . " files from PHP " . PHP_VERSION . ".\n";
