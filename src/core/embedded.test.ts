import { expect, test } from 'vitest';
import { bladeCode, bladeView, embedded, indentBlade, layout, layoutEdits } from './embedded';
import { parse } from './parser';

/** The source with edits applied, last first. */
const apply = (src: string, edits: { start: number; end: number; text: string }[]): string =>
  [...edits].sort((a, b) => b.start - a.start).reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), src);

test('shows the HTML formatter each stretch of PHP as one word, and maps its white space back', () => {
  const src = '<ul>\n<?php foreach ($items as $item): ?>\n<li class="<?= $item->css ?>"><?= $item ?></li>\n<?php endforeach; ?>\n</ul>\n';
  const laid = layout(src);
  expect(laid.text).toBe('<ul>\n_p0_\n<li class="_p1_">_p2_</li>\n_p3_\n</ul>\n');
  expect(laid.hasHtml).toBe(true);
  // What the editor's HTML formatter does with it: the list's items indented.
  const formatted = '<ul>\n    _p0_\n    <li class="_p1_">_p2_</li>\n    _p3_\n</ul>\n';
  const edits = layoutEdits(laid, formatted)!;
  expect(apply(src, edits)).toBe('<ul>\n    <?php foreach ($items as $item): ?>\n    <li class="<?= $item->css ?>"><?= $item ?></li>\n    <?php endforeach; ?>\n</ul>\n');
  // Anything but white space changed, or a word split, and nothing is done.
  expect(layoutEdits(laid, formatted.replace('<li', '<LI'))).toBe(undefined);
  expect(layoutEdits(laid, formatted.replace('class="_p1_">', 'class="_p1_" >'))).toBe(undefined);
  expect(layoutEdits(laid, formatted.replace('<ul>\n', '<ul> '))).toEqual(expect.any(Array));
  // A formatter that drops the file's last newline does not get its way.
  expect(apply(src, layoutEdits(laid, formatted.replace(/\n$/, ''))!)).toBe(apply(src, edits));
});

test('leaves a file that is all PHP, and picks a word the file does not hold', () => {
  expect(layout('<?php\nfunction f() {}\n').hasHtml).toBe(false);
  const laid = layout('<p>_p0_ <?= $a ?></p>');
  expect(laid.text).toBe('<p>_p0_ _pp0_</p>');
});

test('indents the lines inside a Blade block directive', () => {
  const src = "@extends('app')\n@section('title', 'Home')\n@section('content')\n@foreach ($users as $user)\n<p>{{ $user->name }}</p>\n@if ($user->admin)\n<b>admin</b>\n@else\n<i>user</i>\n@endif\n@endforeach\n<pre>\nkept\n</pre>\n@endsection\n";
  const laid = layout(src, true);
  expect(laid.words.map((word) => word.code)).toEqual([
    "@extends('app')", "@section('title', 'Home')", "@section('content')", '@foreach ($users as $user)', '{{ $user->name }}', '@if ($user->admin)', '@else', '@endif', '@endforeach', '@endsection',
  ]);
  const indented = indentBlade(laid.text, laid, '  ');
  const edits = layoutEdits(laid, indented)!;
  expect(apply(src, edits)).toBe("@extends('app')\n@section('title', 'Home')\n@section('content')\n  @foreach ($users as $user)\n    <p>{{ $user->name }}</p>\n    @if ($user->admin)\n      <b>admin</b>\n    @else\n      <i>user</i>\n    @endif\n  @endforeach\n  <pre>\nkept\n</pre>\n@endsection\n");
});

test('blanks the PHP of a file and keeps the HTML in place', () => {
  const src = '<h1><?php echo $title; ?></h1>\n<?php if ($a):\n  $b = 1; ?>\n<p class="x">\n<?php endif;';
  const { html, covers } = embedded(src);
  expect(html.split('\n').map((line) => line.trimEnd())).toEqual(['<h1>                     </h1>', '', '', '<p class="x">', '']);
  expect(html.split('\n').map((line) => line.length)).toEqual(src.split('\n').map((line) => line.length));
  expect([0, 4, 5, 26, src.indexOf('$b'), src.indexOf('class'), src.length].map(covers)).toEqual([true, true, false, true, false, true, false]);
});

test('blanks the Blade of a template too, and keeps an e-mail address and an escaped echo', () => {
  const src = "{{-- note --}}<div @if($a === ')') class=\"x\" @endif>{{ $b }}{!! $c !!}</div>\n@php\n$d = 1;\n@endphp\n<a>me@example.com @{{ raw }}</a>";
  const { html, covers } = embedded(src, true);
  expect(html.split('\n').map((line) => line.replace(/ +/g, ' ').trim())).toEqual(['<div class="x" > </div>', '', '', '', '<a>me@example.com @{{ raw }}</a>']);
  expect(html.length).toBe(src.length);
  expect([src.indexOf('$a'), src.indexOf('class'), src.indexOf('$b'), src.indexOf('$d'), src.indexOf('example')].map(covers)).toEqual([false, true, false, false, true]);
  // Without the flag, Blade is HTML as far as PHP is concerned.
  expect(embedded(src).html).toBe(src);
});

test('reads a Blade template as PHP, every offset and line in place', () => {
  const src = "@extends('app')\n{{-- note --}}\n@foreach ($users as $user)\n<p class=\"{{ $user->css }}\">{!! $user->bio !!}</p>\n@include('row', ['a' => $b])\n@endforeach\n@php\n/** @var \\App\\Post $post */\n$post = f();\n@endphp\n<?php echo $c; ?>\n<a>me@example.com</a>";
  const code = bladeCode(src);
  expect(code.length).toBe(src.length);
  expect(code.split('\n').map((line) => line.replace(/ +/g, ' ').trim())).toEqual([
    "; ['app']", '', ';foreach ($users as $user)', '; $user->css ; ; $user->bio ;', "; ['row', ['a' => $b]]", ';', ';',
    '/** @var \\App\\Post $post */', '$post = f();', ';', '; echo $c; ;', '',
  ]);
  for (const name of ['$user->css', '$user->bio', '$post = f()', '$c']) {
    expect(code.indexOf(name)).toBe(src.indexOf(name));
  }
  const { errors } = parse(code, true);
  expect(errors).toEqual([]);
  // The PHP is in the echoes, the arguments and the blocks; a directive's name and the HTML hold none.
  const { regions } = bladeView(src);
  const inPhp = (needle: string, delta = 0): boolean => {
    const offset = src.indexOf(needle) + delta;
    return regions.some((region) => region.start <= offset && offset <= region.end);
  };
  expect([inPhp('$user->css'), inPhp('$users as'), inPhp('$post = f'), inPhp('$c'), inPhp(" }}\">", 1)]).toEqual([true, true, true, true, true]);
  expect([inPhp('@include', 3), inPhp('<p class'), inPhp('example')]).toEqual([false, false, false]);
});

test('a file that is all PHP has no HTML', () => {
  const { html, covers } = embedded('<?php\necho 1;\n');
  expect(html.trim()).toBe('');
  expect(covers(3)).toBe(false);
});

test('Blade directive arguments containing @word or {{ ... }} are not corrupted', () => {
  const src = "@if($s === '@foo')\n@section('tpl', '{{ $x }}')\n@toString('ok')\n@endif\n";
  const code = bladeCode(src);
  expect(code.length).toBe(src.length);
  expect(code).toContain("'$s === '@foo'".slice(1));
  expect(code).toContain("'{{ $x }}'");
  expect(code).not.toContain('native code');
});

test('indentBlade handles unclosed escaped strings in linear time without ReDoS', () => {
  const src = `@section("${'\\'.repeat(80)})\n<p>hi</p>\n@endsection\n`;
  const laid = layout(src);
  const start = performance.now();
  indentBlade(laid.text, laid, '    ');
  expect(performance.now() - start).toBeLessThan(200);
});
