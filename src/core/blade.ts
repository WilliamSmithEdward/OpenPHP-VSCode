/**
 * Blade templates: the directives offered after `@`, the sections a template
 * declares, and the views and components it names, as offsets into its text.
 * Also Laravel's names in strings, which PHP files use as much as templates.
 */
import { walk, type Node } from './ast';
import { foldLiteral } from './fold';
import { parse } from './parser';

export interface Directive {
  name: string;
  /** What completing it writes after the `@`, as a snippet. */
  snippet: string;
  summary: string;
}

const block = (name: string, summary: string, args = true): Directive => ({
  name, summary, snippet: `${name}${args ? '(${1})' : ''}\n\t$0\n@end${name}`,
});
const call = (name: string, summary: string, placeholder = '${1}'): Directive => ({ name, summary, snippet: `${name}(${placeholder})` });
const word = (name: string, summary: string): Directive => ({ name, summary, snippet: name });

/** Laravel's Blade directives. Taken from what Blade compiles, written for this table. */
export const DIRECTIVES: Directive[] = [
  block('if', 'Shows its content when the condition holds.'),
  call('elseif', 'Another condition of an @if.'),
  word('else', 'What an @if shows when nothing held.'),
  block('unless', 'Shows its content unless the condition holds.'),
  block('isset', 'Shows its content when the variable is set and not null.'),
  block('empty', 'Shows its content when the value is empty.'),
  block('auth', 'Shows its content to a signed-in user, of the guard given.', false),
  block('guest', 'Shows its content when no user is signed in.', false),
  block('production', 'Shows its content in the production environment.', false),
  block('env', 'Shows its content in the environments named.'),
  block('switch', 'Picks a @case by value.'),
  { name: 'case', summary: 'A value of a @switch.', snippet: 'case(${1})\n\t$0\n\t@break' },
  word('break', 'Leaves a @switch case or a loop.'),
  word('continue', 'Goes on to the next round of a loop.'),
  word('default', 'The @switch case for any other value.'),
  block('for', 'A for loop.'),
  { name: 'foreach', summary: 'A loop over a collection, with $loop.', snippet: 'foreach(${1:\\$items} as ${2:\\$item})\n\t$0\n@endforeach' },
  { name: 'forelse', summary: 'A loop with an @empty part for an empty collection.', snippet: 'forelse(${1:\\$items} as ${2:\\$item})\n\t$0\n@empty\n\t\n@endforelse' },
  block('while', 'A while loop.'),
  { name: 'php', summary: 'Plain PHP, up to @endphp.', snippet: 'php\n\t$0\n@endphp' },
  word('verbatim', 'Leaves what follows, up to @endverbatim, as it is written.'),
  call('include', 'Includes another view.', "'${1:view.name}'"),
  call('includeIf', 'Includes a view if it exists.', "'${1:view.name}'"),
  call('includeWhen', 'Includes a view when the condition holds.', "${1:\\$condition}, '${2:view.name}'"),
  call('includeUnless', 'Includes a view unless the condition holds.', "${1:\\$condition}, '${2:view.name}'"),
  call('includeFirst', 'Includes the first of the views that exists.', "['${1:view.name}']"),
  call('each', 'Includes a view once for each item.', "'${1:view.name}', ${2:\\$items}, '${3:item}'"),
  call('extends', 'The layout this view fills.', "'${1:layouts.app}'"),
  { name: 'section', summary: 'Content for a layout\'s @yield.', snippet: "section('${1:content}')\n\t$0\n@endsection" },
  word('show', 'Ends a @section and shows it at once.'),
  word('parent', 'The parent layout\'s content for this section.'),
  call('yield', 'Where a section\'s content goes.', "'${1:content}'"),
  call('hasSection', 'Whether a section has content.', "'${1:name}'"),
  { name: 'push', summary: 'Adds content to a stack.', snippet: "push('${1:scripts}')\n\t$0\n@endpush" },
  { name: 'prepend', summary: 'Adds content to the start of a stack.', snippet: "prepend('${1:scripts}')\n\t$0\n@endprepend" },
  call('stack', 'Where a stack\'s content goes.', "'${1:scripts}'"),
  block('once', 'Shows its content once per render.', false),
  { name: 'component', summary: 'Renders a component, with its slots.', snippet: "component('${1:name}')\n\t$0\n@endcomponent" },
  { name: 'slot', summary: 'A named slot of a component.', snippet: "slot('${1:name}')\n\t$0\n@endslot" },
  call('props', 'The data properties of an anonymous component.', "[${1}]"),
  call('aware', 'Data a component takes from its parent.', "[${1}]"),
  { name: 'error', summary: 'Shows its content when the field has a validation error, as $message.', snippet: "error('${1:field}')\n\t$0\n@enderror" },
  block('can', 'Shows its content when the user is allowed the ability.'),
  block('cannot', 'Shows its content when the user is not allowed the ability.'),
  word('csrf', 'A hidden field with the CSRF token.'),
  call('method', 'A hidden field that sets the HTTP method of a form.', "'${1:PUT}'"),
  call('json', 'A value written as JSON.', '${1:\\$value}'),
  call('class', 'A class attribute from an array of conditions.', "[${1}]"),
  call('style', 'A style attribute from an array of conditions.', "[${1}]"),
  call('checked', 'Writes checked when the condition holds.'),
  call('selected', 'Writes selected when the condition holds.'),
  call('disabled', 'Writes disabled when the condition holds.'),
  call('readonly', 'Writes readonly when the condition holds.'),
  call('required', 'Writes required when the condition holds.'),
  call('vite', 'Script and style tags for Vite entry points.', "['${1:resources/js/app.js}']"),
  call('lang', 'A translated string.', "'${1:key}'"),
  call('dump', 'Dumps a value.'),
  call('dd', 'Dumps a value and stops.'),
  call('use', 'Imports a class into the template.', "'${1:App\\\\Models\\\\User}'"),
  block('session', 'Shows its content when the session holds the key, as $value.'),
  block('fragment', 'A part of the view that can be rendered alone.'),
];

const OPENS = new Set(DIRECTIVES.filter((directive) => directive.snippet.includes('\n@end')).map((directive) => directive.name));

/** The `@` word being typed before `offset`, or undefined when the caret is not after one. `@@` and an e-mail address are not. */
export function directivePrefix(text: string, offset: number): string | undefined {
  const match = /(?:^|[^\w@.])@(\w*)$/.exec(text.slice(Math.max(0, offset - 100), offset));
  return match?.[1];
}

export interface BladeSymbol {
  /** `section`, `yield`, `push`, `stack`, `slot` or `component`. */
  kind: string;
  name: string;
  start: number;
  end: number;
  /** Where the name is written. */
  nameStart: number;
  nameEnd: number;
}

/**
 * The sections, stacks and slots a template declares or fills, each from its
 * directive to the `@end...` that closes it when it has one. A name that is not
 * a plain string literal is left out.
 */
export function bladeSymbols(text: string): BladeSymbol[] {
  const out: BladeSymbol[] = [];
  const open: BladeSymbol[] = [];
  const pattern = /(?<![\w@])@(section|yield|push|prepend|stack|slot|component|fragment|end(?:section|push|prepend|slot|component|fragment)|stop|show|overwrite|append)\b(?:\s*\(\s*(['"])([^'"\\]+)\2)?/g;
  for (const match of text.matchAll(pattern)) {
    const [whole, directive, , name] = match;
    const start = match.index;
    if (/^(end|stop|show|overwrite|append)/.test(directive)) {
      const target = directive.startsWith('end') ? directive.slice(3) : 'section';
      for (let i = open.length - 1; i >= 0; i--) {
        if (open[i].kind === target) {
          const closing = open.splice(i, 1)[0];
          closing.end = start + whole.length;
          break;
        }
      }
      continue;
    }
    if (name === undefined) {
      continue;
    }
    const nameStart = start + whole.lastIndexOf(name);
    const symbol = { kind: directive, name, start, end: start + whole.length, nameStart, nameEnd: nameStart + name.length };
    out.push(symbol);
    // `@section('title', 'Text')` is complete on its own line; only the one-argument form has a body.
    const rest = text.slice(start + whole.length, start + whole.length + 64);
    if (OPENS.has(directive) && !/^\s*,/.test(rest)) {
      open.push(symbol);
    }
  }
  return out;
}

export interface BladeFold {
  start: number;
  end: number;
  kind?: 'comment';
}

/** Folding ranges for Blade templates: multi-line `{{-- ... --}}` comments and block directives (`@if`..`@endif`, `@section`..`@endsection`, `@php`..`@endphp`, etc.). */
export function bladeFolds(text: string): BladeFold[] {
  const out: BladeFold[] = [];
  const lineBefore = (offset: number): number => {
    const nl = text.lastIndexOf('\n', offset - 1);
    return nl > 0 && text[nl - 1] === '\r' ? nl - 1 : nl;
  };
  const comments: { start: number; end: number }[] = [];
  for (const match of text.matchAll(/\{\{--[\s\S]*?(?:--\}\}|$)/g)) {
    if (!match[0].endsWith('--}}')) {
      continue;
    }
    const start = match.index;
    const end = start + match[0].length;
    comments.push({ start, end });
    if (lineBefore(end) > start) {
      out.push({ start, end: lineBefore(end), kind: 'comment' });
    }
  }
  let commentIdx = 0;
  const inComment = (offset: number): boolean => {
    while (commentIdx < comments.length && comments[commentIdx].end <= offset) {
      commentIdx++;
    }
    return commentIdx < comments.length && offset >= comments[commentIdx].start;
  };
  const stack: { name: string; start: number }[] = [];
  const dirPattern = /(?<![\w@])@([A-Za-z]\w*)\b/g;
  for (const match of text.matchAll(dirPattern)) {
    const start = match.index;
    if (inComment(start)) {
      continue;
    }
    const name = match[1];
    if (name === 'stop' || name === 'show' || name === 'overwrite' || name === 'append') {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === 'section') {
          const opened = stack.splice(i, 1)[0];
          const end = lineBefore(start);
          if (end > opened.start) {
            out.push({ start: opened.start, end });
          }
          break;
        }
      }
      continue;
    }
    if (name.startsWith('end')) {
      const target = name.slice(3);
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name === target) {
          const opened = stack.splice(i, 1)[0];
          const end = lineBefore(start);
          if (end > opened.start) {
            out.push({ start: opened.start, end });
          }
          break;
        }
      }
      continue;
    }
    if (!OPENS.has(name)) {
      continue;
    }
    // Single-line `@section('title', 'Text')` or `@php($a = 1)` has no closing tag.
    if (name === 'section') {
      const after = text.slice(start + match[0].length, start + match[0].length + 200);
      if (/^\s*\(\s*(['"])[^'"\\]+\1\s*,/.test(after)) {
        continue;
      }
    } else if (name === 'php') {
      const after = text.slice(start + match[0].length, start + match[0].length + 4);
      if (/^\s*\(/.test(after)) {
        continue;
      }
    }
    stack.push({ name, start });
  }
  return out;
}

export interface ViewReference {
  /** The view's name as Laravel takes it: `layouts.app`, `components.alert`. */
  view: string;
  start: number;
  end: number;
}

/**
 * The views a template names: the first argument of `@include`, `@extends`,
 * `@each` and the like, of `view()`, and the tag of a component, `<x-alert>`
 * or `<x-forms.input>`. A view in a package (`mail::message`) is left out.
 */
export function viewReferences(text: string): ViewReference[] {
  const out: ViewReference[] = [];
  const named = /(?<![\w@])(?:@(?:include|includeIf|includeFirst|extends|each|component)|\bview|View::make)\s*\(\s*\[?\s*(['"])([\w.\-/]+)\1/g;
  for (const match of text.matchAll(named)) {
    const start = match.index + match[0].lastIndexOf(match[2]);
    out.push({ view: match[2].replace(/\//g, '.'), start, end: start + match[2].length });
  }
  const conditional = /(?<![\w@])@include(?:When|Unless)\s*\([^,)\r\n]{0,200},\s*(['"])([\w.\-/]+)\1/g;
  for (const match of text.matchAll(conditional)) {
    const start = match.index + match[0].lastIndexOf(match[2]);
    out.push({ view: match[2].replace(/\//g, '.'), start, end: start + match[2].length });
  }
  for (const match of text.matchAll(/<x-([\w\-.]+)/g)) {
    // `x-slot` is a slot of the component around it, and `x-dynamic-component` names its view at run time.
    if (!/^(slot|dynamic-component)(\.|:|$)/.test(match[1])) {
      const start = match.index + 3;
      out.push({ view: `components.${match[1]}`, start, end: start + match[1].length });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

export interface NamedReference {
  /** A config value, a translation, or a route, each read by its name. */
  kind: 'config' | 'lang' | 'route';
  /** The name as written: `app.name`, `messages.welcome`, `users.show`. */
  name: string;
  start: number;
  end: number;
}

/** What a string names: a config value, a translation, a route, or an environment variable. */
export type NameKind = NamedReference['kind'] | 'env';

/** The calls that read a value by the name in their first argument, by kind. */
const CALLEES: Record<NameKind, string> = {
  config: 'config|Config::(?:get|has|string|integer|boolean|array)',
  lang: '__|trans|trans_choice|Lang::(?:get|has|choice)|@lang|@choice',
  route: 'route|to_route|URL::route|Route::has|redirect\\(\\)\\s*->\\s*route',
  env: 'env',
};
const callOf = (kind: NameKind): string => `(?<![\\w$>:])(?:${CALLEES[kind]})\\s*\\(\\s*(['"])`;

/** The calls that read a value by name, by kind. A name must be a plain string of words and dots. */
const NAMED: [NamedReference['kind'], RegExp][] = [
  ['config', new RegExp(`${callOf('config')}([\\w-]+(?:\\.[\\w-]+)*)\\1`, 'g')],
  // A translation key with no dot is a sentence looked up in a JSON file, which is left out.
  ['lang', new RegExp(`${callOf('lang')}([\\w-]+(?:\\.[\\w-]+)+)\\1`, 'g')],
  ['route', new RegExp(`${callOf('route')}([\\w-]+(?:\\.[\\w-]+)*)\\1`, 'g')],
];
const TYPING = (Object.keys(CALLEES) as NameKind[]).map((kind) => [kind, new RegExp(`${callOf(kind)}([\\w.-]*)$`)] as const);

/** The name being typed at `offset` in a call that reads a value by name, `config('app.na|`, and where it starts. */
export function namedPrefix(text: string, offset: number): { kind: NameKind; typed: string; start: number } | undefined {
  const before = text.slice(Math.max(0, offset - 200), offset);
  for (const [kind, pattern] of TYPING) {
    const typed = pattern.exec(before)?.[2];
    if (typed !== undefined) {
      return { kind, typed, start: offset - typed.length };
    }
  }
  return undefined;
}

/**
 * The keys of the array a config or translation file returns, each nested key
 * after its parents' with a dot, and the value as written when it is short.
 * Only keys written as plain strings are followed.
 */
export function arrayKeys(src: string): { key: string; value?: string }[] {
  const out: { key: string; value?: string }[] = [];
  const returned = parse(src).program.body.find((stmt) => stmt.kind === 'Simple' && stmt.keyword.toLowerCase() === 'return');
  const visit = (list: Node | undefined, prefix: string, depth: number): void => {
    if (list?.kind !== 'Array' || depth > 8) {
      return;
    }
    for (const item of list.items) {
      const key = item.key?.kind === 'Literal' && item.key.type === 'string' && !item.key.parts
        ? foldLiteral('string', src.slice(item.key.start, item.key.end))?.value : undefined;
      if (typeof key !== 'string' || !/^[\w-]+$/.test(key)) {
        continue;
      }
      const written = src.slice(item.value.start, item.value.end);
      out.push({ key: prefix + key, value: item.value.kind === 'Array' || written.length > 60 || written.includes('\n') ? undefined : written });
      visit(item.value, `${prefix}${key}.`, depth + 1);
    }
  };
  visit(returned?.kind === 'Simple' ? returned.exprs[0] : undefined, '', 0);
  return out;
}

/**
 * The parameters an Artisan command's signature declares, as `Artisan::call` takes them: an argument by its name,
 * `{user}` or `{user?}` or `{user=1}` or `{users*}`, and an option with its dashes, `{--queue}` or `{--Q|queue=}`.
 */
export function signatureParameters(signature: string): string[] {
  const out: string[] = [];
  for (const match of signature.matchAll(/\{([^}]*)\}/g)) {
    // A description follows ` : `.
    const spec = match[1].trim().split(/\s+:\s+/)[0];
    const option = /^--(?:\w\|)?([\w-]+)/.exec(spec);
    const argument = /^([\w-]+)/.exec(spec);
    if (option) {
      out.push(`--${option[1]}`);
    } else if (argument) {
      out.push(argument[1]);
    }
  }
  return out;
}

/**
 * The class names a stylesheet's selectors use: `.btn-primary`, `.card .title`. Comments, strings and `url(...)`
 * are left out first, and a number such as `.5em`, or a file's extension, is no class.
 */
export function cssClasses(css: string): string[] {
  const text = css.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, (m) => (m.endsWith('*/') ? ' ' : m)).replace(/url\([^)]*\)/gi, ' ').replace(/"[^"\n]*"|'[^'\n]*'/g, ' ');
  const out = new Set<string>();
  for (const match of text.matchAll(/(?<![\w-])\.(-?[_a-zA-Z][\w-]*)/g)) {
    out.add(match[1]);
  }
  return [...out];
}

/**
 * The string keys of the arrays a file gives to a call of one of `calls` as its first argument, or as the default of a
 * property in `properties`: `$middleware->alias(['admin' => ...])`, `protected $middlewareAliases = [...]`,
 * `Passport::tokensCan(['place-orders' => ...])`.
 */
export function namedArrayKeys(src: string, calls: RegExp, properties: RegExp): string[] {
  const out = new Set<string>();
  const keys = (list: Node | undefined): void => {
    for (const item of list?.kind === 'Array' ? list.items : []) {
      const key = item.key?.kind === 'Literal' && item.key.type === 'string' && !item.key.parts
        ? foldLiteral('string', src.slice(item.key.start, item.key.end))?.value : undefined;
      if (typeof key === 'string' && key.length > 0 && key.length < 200) {
        out.add(key);
      }
    }
  };
  walk(parse(src).program, (node) => {
    if (node.kind === 'Call') {
      const name = node.callee.kind === 'Member' || node.callee.kind === 'Static' ? (node.callee.kind === 'Member' ? node.callee.name : node.callee.member) : undefined;
      if (name?.kind === 'Ident' && calls.test(name.name) && !node.args[0]?.name) {
        keys(node.args[0]?.value);
      }
    } else if (node.kind === 'Property') {
      node.items.filter((item) => properties.test(item.name.name.slice(1))).forEach((item) => keys(item.default));
    }
  });
  return [...out];
}

/**
 * Where an attribute name of a component tag is being typed: `<x-forms.input :val` gives the component's name, the
 * text typed so far (its `:` included) and where it starts, and the attributes already written, without their `:`.
 * `<livewire:counter` is a Livewire component, whose attributes are its public properties.
 */
export function componentTagAt(text: string, offset: number): { component: string; livewire: boolean; start: number; typed: string; written: string[] } | undefined {
  const open = text.lastIndexOf('<', offset - 1);
  if (open < 0) {
    return undefined;
  }
  const tag = text.slice(open, offset);
  const match = /^<(x-|livewire:)([\w\-.:]+)(\s[^<>]*)?$/.exec(tag);
  // Inside an attribute's single or double quotes is a value; `x-slot` and `x-dynamic-component` take no props of their own.
  const attrs = match?.[3];
  let quote = '';
  if (attrs) {
    for (let i = 0; i < attrs.length; i++) {
      const ch = attrs[i];
      if (quote) {
        if (ch === quote) {
          quote = '';
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      }
    }
  }
  if (!match || !attrs || quote !== '' || (match[1] === 'x-' && /^(slot|dynamic-component)(:|$)/.test(match[2]))) {
    return undefined;
  }
  const typed = /(?<=\s)(::?|:?[\w-]*)$/.exec(attrs)?.[1];
  if (typed === undefined || typed === '::') {
    return undefined;
  }
  const written = [...attrs.slice(0, attrs.length - typed.length).matchAll(/(?<=\s):?([\w-]+)(?==|\s|$)/g)].map((found) => found[1]);
  return { component: match[2], livewire: match[1] === 'livewire:', start: offset - typed.length, typed, written };
}

const studly = (part: string): string => part.split(/[-_]/).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');

/**
 * The classes a Livewire component may be, by its name: `posts.create-form` is `App\Livewire\Posts\CreateForm` in
 * Livewire 3 and `App\Http\Livewire\Posts\CreateForm` in Livewire 2.
 */
export function livewireClasses(component: string): string[] {
  const path = component.split('.').map(studly).join('\\');
  return [`App\\Livewire\\${path}`, `App\\Http\\Livewire\\${path}`];
}

/** The Livewire component a view under `resources/views` belongs to by Livewire's convention: `livewire/posts/create-form` is `posts.create-form`. */
export function livewireOfView(path: string): string | undefined {
  const match = /^livewire\/(.+)\.blade\.php$/.exec(path);
  return match ? match[1].replace(/\//g, '.') : undefined;
}

/**
 * Where a `wire:` attribute's value is being typed: `wire:model.live="na` gives `model`, the text typed and where it
 * starts. A value that is already more than a name, `save(1)` or `$set(...)`, is not a name to complete.
 */
export function wireValueAt(text: string, offset: number): { directive: string; start: number; typed: string } | undefined {
  const line = text.slice(Math.max(0, offset - 300), offset);
  const match = /\swire:([\w-]+)(?:\.[\w-]+)*\s*=\s*(["'])([\w.]*)$/.exec(line);
  return match ? { directive: match[1], start: offset - match[3].length, typed: match[3] } : undefined;
}

/** The class a component tag stands for: `forms.input-text` is `App\View\Components\Forms\InputText`. */
export function componentClass(component: string): string {
  return `App\\View\\Components\\${component.split('.').map(studly).join('\\')}`;
}

/** An attribute name as a component tag writes it: the parameter `$alertType` is `alert-type`. */
export const kebab = (name: string): string => name.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase();

/**
 * The component a view under `resources/views` is, as `<x-...>` names it, the way back of `viewFiles`:
 * `components/forms/input.blade.php` is `forms.input`, and `components/card/index.blade.php` and
 * `components/card/card.blade.php` are `card`.
 */
export function componentOfView(path: string): string | undefined {
  const match = /^components\/(.+)\.blade\.php$/.exec(path);
  if (!match) {
    return undefined;
  }
  const parts = match[1].split('/');
  if (parts.length > 1 && (parts[parts.length - 1] === 'index' || parts[parts.length - 1] === parts[parts.length - 2])) {
    parts.pop();
  }
  return parts.join('.');
}

/**
 * The component a class is, the way back of `componentClass` and `livewireClasses`: `App\View\Components\Forms\InputText`
 * is `forms.input-text`, and `App\Livewire\Posts\CreateForm` is the Livewire component `posts.create-form`.
 */
export function componentOfClass(fqn: string, livewire: boolean): string | undefined {
  const match = (livewire ? /^App\\(?:Http\\)?Livewire\\(.+)$/ : /^App\\View\\Components\\(.+)$/).exec(fqn);
  return match ? match[1].split('\\').map(kebab).join('.') : undefined;
}

/** Where a component's name is being typed in a tag: after `<x-` or `<livewire:`, with what is typed and where it starts. */
export function componentNameAt(text: string, offset: number): { livewire: boolean; start: number; typed: string } | undefined {
  const match = /<(x-|livewire:)([\w\-.]*)$/.exec(text.slice(Math.max(0, offset - 200), offset));
  return match ? { livewire: match[1] === 'livewire:', start: offset - match[2].length, typed: match[2] } : undefined;
}

/**
 * The props an anonymous component declares with `@props([...])`: each name, and its default as written when it has
 * one. A prop with no default is written as a plain string, `@props(['type'])`.
 */
export function componentProps(template: string): { name: string; value?: string }[] {
  const at = /(?<![\w@])@props\s*\(/.exec(template);
  if (!at) {
    return [];
  }
  // The argument is PHP. Parsed as a call's, from the bracket on, the call's own `)` ends it, wherever that is.
  const src = `<?php f(${template.slice(at.index + at[0].length)}`;
  // What follows the `)` is the template, which the parser takes for more expression around the call.
  let list: Node | undefined;
  walk(parse(src).program, (node) => {
    if (node.kind === 'Call' && node.start === '<?php '.length) {
      list = node.args[0]?.value;
    }
    return list === undefined;
  });
  if (list?.kind !== 'Array') {
    return [];
  }
  const string = (node: Node | undefined): string | undefined => {
    const value = node?.kind === 'Literal' && node.type === 'string' && !node.parts ? foldLiteral('string', src.slice(node.start, node.end))?.value : undefined;
    return typeof value === 'string' && /^[\w-]+$/.test(value) ? value : undefined;
  };
  return list.items.flatMap((item) => {
    const name = string(item.key ?? item.value);
    const written = item.key ? src.slice(item.value.start, item.value.end) : undefined;
    return name ? [{ name: kebab(name), value: written && written.length <= 60 && !written.includes('\n') ? written : undefined }] : [];
  });
}

/**
 * What comes before a route's name where a route is named: in a routes file `->name(` or `'as' =>`, and in a Folio
 * page under `resources/views/pages` a call of the function `name(`, where `->name(` is any object's method.
 */
const NAMING = {
  routes: String.raw`(?:->\s*name\s*\(\s*|(?<as>['"])as\k<as>\s*=>\s*)`,
  page: String.raw`(?<![\w$>:\\]|function\s{1,20})(?:\\?Laravel\\Folio\\)?name\s*\(\s*`,
};
export type RouteFile = keyof typeof NAMING;

const ROUTE_NAME_PATTERNS: Record<RouteFile, RegExp> = {
  routes: new RegExp(`${NAMING.routes}(?<q>['"])(?<name>[\\w.-]+)\\k<q>`, 'g'),
  page: new RegExp(`${NAMING.page}(?<q>['"])(?<name>[\\w.-]+)\\k<q>`, 'g'),
};

/** The route names a route file or a Folio page gives: `->name('users.show')`, `'as' => 'users.show'`, `name('users.show')`. */
export function routeNames(text: string, file: RouteFile = 'routes'): string[] {
  return [...text.matchAll(ROUTE_NAME_PATTERNS[file])].map((match) => match.groups!.name);
}

/** The names a `.env` file sets. Their values are not read. */
export function envNames(text: string): string[] {
  return [...text.matchAll(/^[ \t]*(?:export[ \t]+)?([A-Za-z_]\w*)[ \t]*=/gm)].map((match) => match[1]);
}

/** The config values, translations and routes code reads by name: `config('app.name')`, `__('messages.welcome')`, `route('users.show')`. */
export function namedReferences(text: string): NamedReference[] {
  const out: NamedReference[] = [];
  for (const [kind, pattern] of NAMED) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index + match[0].lastIndexOf(match[2]);
      out.push({ kind, name: match[2], start, end: start + match[2].length });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/**
 * Where a route file names a route: `->name('users.show')` or `'as' =>
 * 'users.show'`. Every place it is written, since a name given twice, or under
 * a group's prefix, cannot be told apart from the text alone.
 */
export function routeNameOffsets(text: string, name: string, file: RouteFile = 'routes'): number[] {
  const escaped = name.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
  const pattern = new RegExp(`${NAMING[file]}(?<q>['"])${escaped}\\k<q>`, 'g');
  return [...text.matchAll(pattern)].map((match) => match.index + match[0].length - name.length - 2);
}

/** The locale a Laravel app is set to in `config/app.php`: the last string on its `'locale' =>` line, which is `env()`'s default when it calls that. */
export function appLocale(config: string): string | undefined {
  const line = /(['"])locale\1\s*=>([^\n]*)/.exec(config)?.[2];
  const strings = line ? [...line.matchAll(/(['"])([\w-]+)\1/g)].map((match) => match[2]) : [];
  return strings.at(-1);
}

/**
 * The offset of a key in a config file that returns an array: the first
 * `'key' =>` for each part in turn, each searched for after the last. Undefined
 * when a part is not written as a plain string key.
 */
export function configKeyOffset(text: string, keys: string[]): number | undefined {
  let at = 0;
  for (const key of keys) {
    const found = new RegExp(`(['"])${key.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')}\\1\\s*=>`, 'g');
    found.lastIndex = at;
    const match = found.exec(text);
    if (!match) {
      return undefined;
    }
    at = match.index;
  }
  return at;
}

/** The files a view name may be, relative to the views folder: `layouts.app` is `layouts/app.blade.php`, or `layouts/app.php`; a component may be a folder's `index`. */
export function viewFiles(view: string): string[] {
  const path = view.replace(/\./g, '/');
  const files = [`${path}.blade.php`, `${path}.php`];
  return view.startsWith('components.') ? [...files, `${path}/index.blade.php`, `${path}/${path.slice(path.lastIndexOf('/') + 1)}.blade.php`] : files;
}
