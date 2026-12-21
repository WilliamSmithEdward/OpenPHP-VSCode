import { describe, expect, test } from 'vitest';
import { Index } from './index';
import { openDoc, Service } from './service';
import { changeSignatureEdits, functionDeclOf, parseSignatureInput } from './signature';

function applyEdits(src: string, edits: { start: number; end: number; text: string }[]): string {
  let out = src;
  for (const edit of [...edits].sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  return out;
}

describe('changeSignature', () => {
  test('reorders, adds, and removes parameters across files including named arguments', () => {
    const index = new Index();
    const service = new Service(index);
    const declSrc = '<?php\nclass Mailer {\n    public function send(string $to, string $subject, bool $html = false): void {}\n}\n';
    const callSrc = "<?php\n$m = new Mailer();\n$m->send('a@b.com', 'Hi', true);\n$m->send(subject: 'Yo', to: 'c@d.com');\n";
    const declDoc = openDoc('file:///Mailer.php', declSrc);
    const callDoc = openDoc('file:///use.php', callSrc);
    index.set(declDoc.info);
    index.set(callDoc.info);
    const sym = declDoc.info.byStart.get(declSrc.indexOf('send'))!;
    const fn = functionDeclOf(declDoc, sym)!;
    // Reorder ($subject, $to), drop $html, add required int $priority with callDefault '1'.
    const parsed = parseSignatureInput(fn, 'string $subject, string $to, int $priority')!;
    parsed[2].callDefault = '1';
    const edits = changeSignatureEdits(service, declDoc, fn, sym, parsed, [declDoc, callDoc]);
    const declOut = applyEdits(declSrc, edits.find((e) => e.uri === declDoc.uri)!.edits);
    const callOut = applyEdits(callSrc, edits.find((e) => e.uri === callDoc.uri)!.edits);
    expect(declOut).toContain('public function send(string $subject, string $to, int $priority): void');
    expect(callOut).toContain("$m->send('Hi', 'a@b.com', 1);");
    expect(callOut).toContain("$m->send(subject: 'Yo', to: 'c@d.com', priority: 1);");
  });

  test('renames a parameter in the declaration, body, and named-argument call sites', () => {
    const index = new Index();
    const service = new Service(index);
    const src = "<?php\nfunction greet(string $who): string { return 'Hi ' . $who; }\ngreet(who: 'World');\n";
    const doc = openDoc('file:///greet.php', src);
    index.set(doc.info);
    const sym = doc.info.byStart.get(src.indexOf('greet'))!;
    const fn = functionDeclOf(doc, sym)!;
    const parsed = parseSignatureInput(fn, 'string $name')!;
    const edits = changeSignatureEdits(service, doc, fn, sym, parsed, [doc]);
    expect(applyEdits(src, edits[0].edits)).toBe("<?php\nfunction greet(string $name): string { return 'Hi ' . $name; }\ngreet(name: 'World');\n");
  });

  test('emits default expression when a new optional parameter precedes an existing argument', () => {
    const src = '<?php\nfunction send(int $id): void {}\nsend(42);\n';
    const doc = openDoc('file:///sig3.php', src);
    const index = new Index();
    index.set(doc.info);
    const service = new Service(index);
    const sym = doc.info.symbols[0];
    const fn = functionDeclOf(doc, sym)!;
    const parsed = parseSignatureInput(fn, "string $prefix = 'ok', int $id")!;
    const edits = changeSignatureEdits(service, doc, fn, sym, parsed, [doc]);
    expect(applyEdits(src, edits[0].edits)).toBe("<?php\nfunction send(string $prefix = 'ok', int $id): void {}\nsend('ok', 42);\n");
  });

  test('propagates renamed params into closure use bodies, ignores shadowed arrow params, and composes nested calls', () => {
    const src = '<?php\nfunction calc(int $x, int $y): int {\n    $c = function () use ($x) { return $x + 1; };\n    $a = fn($x) => $x + $y;\n    return $c() + $a(1);\n}\ncalc(calc(1, 2), 3);\n';
    const doc = openDoc('file:///nested.php', src);
    const index = new Index();
    index.set(doc.info);
    const service = new Service(index);
    const sym = doc.info.byStart.get(src.indexOf('calc'))!;
    const fn = functionDeclOf(doc, sym)!;
    // Swap $y and $x while renaming $x -> $val
    const swapped = parseSignatureInput(fn, 'int $y, int $val')!;
    swapped[1].originalIndex = 0;
    const edits = changeSignatureEdits(service, doc, fn, sym, swapped, [doc]);
    const result = applyEdits(src, edits[0].edits);
    expect(result).toContain('function calc(int $y, int $val): int');
    expect(result).toContain('use ($val) { return $val + 1; }');
    expect(result).toContain('fn($x) => $x + $y;');
    expect(result).toContain('calc(3, calc(2, 1));');
  });

  test('rewrites new Class(...) constructor calls and dynamic class constant variables', () => {
    const src = '<?php\nclass Box {\n    public const A = 1;\n    public function __construct(string $a, int $b) {\n        $x = self::{$a};\n    }\n}\n$box = new Box(\'A\', 2);\n';
    const doc = openDoc('file:///box.php', src);
    const index = new Index();
    index.set(doc.info);
    const service = new Service(index);
    const sym = doc.info.byStart.get(src.indexOf('__construct'))!;
    const fn = functionDeclOf(doc, sym)!;
    const swapped = parseSignatureInput(fn, 'int $b, string $key')!;
    swapped[1].originalIndex = 0;
    const edits = changeSignatureEdits(service, doc, fn, sym, swapped, [doc]);
    const out = applyEdits(src, edits[0].edits);
    expect(out).toContain('public function __construct(int $b, string $key)');
    expect(out).toContain('$x = self::{$key};');
    expect(out).toContain("$box = new Box(2, 'A');");
  });
});
