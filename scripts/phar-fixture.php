<?php

// Writes fixtures/phar/sample.phar, which phar.test.ts reads: run with
// php -d phar.readonly=0 scripts/phar-fixture.php
// in the image `npm run generate:stubs` builds.
$target = __DIR__ . '/../fixtures/phar/sample.phar';
@unlink($target);
$phar = new Phar($target);
$phar->addFromString('src/Plain.php', "<?php\n\nnamespace Sample;\n\nclass Plain\n{\n}\n");
$phar->addFromString('src/Packed.php', "<?php\n\nnamespace Sample;\n\nfunction packed(): string\n{\n    return 'packed';\n}\n");
$phar['src/Packed.php']->compress(Phar::GZ);
if (Phar::canCompress(Phar::BZ2)) {
    $phar->addFromString('notes.txt', 'Stored as bzip2.');
    $phar['notes.txt']->compress(Phar::BZ2);
}
$phar->setStub("<?php\n__HALT_COMPILER(); ?>\n");
foreach (new RecursiveIteratorIterator($phar) as $file) {
    echo $file->getPathName(), ' ', $file->getCompressedSize(), '/', $file->getSize(), "\n";
}
