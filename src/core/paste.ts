/**
 * Paste with imports: the class names a copied stretch of code writes and
 * what each stands for where it was copied, then the `use` lines the place it
 * is pasted needs for each to stand for the same class there.
 *
 * Only class names are carried. A function or constant falls back to the
 * global one at run time, so whether a paste changes its meaning depends on
 * what exists, and that is left alone. A name the paste target already
 * imports as something else is left alone too: the `use` line it would need
 * is one PHP refuses.
 */
import { walk } from './ast';
import { BUILTIN_TYPES } from './parser';
import { contextAt, keyOf, resolveName, type FileInfo } from './symbols';
import type { Doc } from './service';

/** The words that look like class names but are not looked up. */
const NOT_CLASSES = new Set([...BUILTIN_TYPES, 'self', 'static', 'parent']);
/** One segment of a name, as PHP's lexer reads it. A copy's names arrive as data, so each is checked before it is written. */
const SEGMENT = /^[A-Za-z_\x80-￿][\w\x80-￿]*$/;

/**
 * The class names written between `start` and `end`, by their first segment as written, with the fully qualified
 * name that segment stands for in the file. `Models\User` under `use App\Models;` gives `Models` and `App\Models`.
 */
export function namesUsed(doc: Doc, start: number, end: number): Record<string, string> {
  const out: Record<string, string> = {};
  // What a copied `use` line imports arrives with it, and a copied `namespace` line gives every name its meaning.
  const brought = new Set<string>();
  let namespaced = false;
  walk(doc.program, (node) => {
    if (node.end <= start || node.start >= end) {
      return false;
    }
    if (node.kind === 'Namespace' && node.start >= start) {
      namespaced = true;
    } else if (node.kind === 'UseItem' && node.start >= start && node.end <= end) {
      brought.add((node.alias?.name ?? node.name.name.split('\\').pop()!).toLowerCase());
    }
    return !namespaced;
  });
  if (namespaced) {
    return out;
  }
  walk(doc.program, (node, ancestors) => {
    if (node.end <= start || node.start >= end) {
      return false;
    }
    if (node.kind === 'Name' && node.as === 'class' && node.start >= start && node.end <= end && ancestors.at(-1)?.kind !== 'UseItem'
      && !node.name.startsWith('\\') && !/^namespace\\/i.test(node.name) && !NOT_CLASSES.has(node.name.toLowerCase())) {
      const first = node.name.split('\\')[0];
      if (!brought.has(first.toLowerCase())) {
        out[first] = resolveName(contextAt(doc.info, node.start), first, 'class');
      }
    }
    return true;
  });
  return out;
}

/**
 * The `use` lines a paste at `offset` needs so each name stands for what it did where it was copied, as one insert,
 * or undefined when none is needed. `declared(fqn)` says whether the project has a class of that name, so that an
 * import never hides one the target's namespace already holds.
 */
export function pasteImports(info: FileInfo, offset: number, names: Readonly<Record<string, string>>,
  declared: (fqn: string) => boolean): { offset: number; text: string } | undefined {
  const context = contextAt(info, offset);
  // In a file of braced namespaces, code outside any of them can take no `use` line.
  if (context.insertAt < context.start) {
    return undefined;
  }
  const lines: string[] = [];
  for (const [written, fqn] of Object.entries(names)) {
    if (!SEGMENT.test(written) || typeof fqn !== 'string' || !fqn.split('\\').every((part) => SEGMENT.test(part)) ||resolveName(context, written, 'class').toLowerCase() === fqn.toLowerCase()) {
      continue;
    }
    if (context.uses.class.has(keyOf('class', written)) || declared(resolveName(context, written, 'class'))) {
      continue;
    }
    const short = fqn.split('\\').pop()!;
    lines.push(short.toLowerCase() === written.toLowerCase() ? `use ${fqn};` : `use ${fqn} as ${written};`);
  }
  if (lines.length === 0) {
    return undefined;
  }
  lines.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  return { offset: context.insertAt, text: `\n${context.hasUses ? '' : '\n'}${lines.join('\n')}` };
}
