/**
 * Moving PHP files between folders that composer.json maps to namespaces:
 * the edits that give each moved file its new namespace and keep every name
 * in the project standing for the class it stood for.
 *
 * A file follows only when it holds classes and nothing else, under one
 * `namespace` line, as PSR-4 has it. Everything is worked out from the files as
 * they were before the move. Where some name cannot be kept with a plain edit,
 * the whole move is left alone: undefined, and the file keeps its namespace.
 */
import { walk, type Name } from './ast';
import { lex } from './lexer';
import { BUILTIN_TYPES } from './parser';
import { leadingTypeSpan } from './phpdoc';
import { contextAt, keyOf, resolveName, type NameContext } from './symbols';
import type { Doc } from './service';

export interface Moved {
  doc: Doc;
  /** The namespace the file's new folder maps to. */
  namespace: string;
}

export interface TextEdit {
  uri: string;
  start: number;
  end: number;
  text: string;
}

const NOT_CLASSES = new Set([...BUILTIN_TYPES, 'self', 'static', 'parent']);
/** PHPDoc tags whose leading argument is a type expression that may name classes. */
const DOC_TYPE_TAG = /@(?:param|return|throws|var|mixin|property(?:-read|-write)?|(?:\w+-)?(?:template-)?(?:extends|implements|use))[ \t]+/g;
const lower = (name: string): string => name.toLowerCase();
const namespaceOf = (fqn: string): string => fqn.slice(0, Math.max(0, fqn.lastIndexOf('\\')));

/** The namespace a file declares, when it holds classes and nothing else under one `namespace` line. */
export function movable(doc: Doc): string | undefined {
  const spaces = doc.program.body.filter((stmt) => stmt.kind === 'Namespace');
  const declaresOther = doc.info.symbols.some((sym) => !sym.container && !sym.members);
  if (spaces.length !== 1 || spaces[0].kind !== 'Namespace' || !spaces[0].name || declaresOther) {
    return undefined;
  }
  return spaces[0].name.name;
}

/**
 * The edits a move needs. `docs` is every file of the project, the moved ones included; `declared(kind, fqn)` says
 * whether the project or PHP declares a function or constant of that name, which decides how an unqualified call reads.
 */
export function moveEdits(moves: readonly Moved[], docs: readonly Doc[], declared: (kind: 'function' | 'const', fqn: string) => boolean): TextEdit[] | undefined {
  // Each moved class's old name, by its lower case, to its new one.
  const renamed = new Map<string, string>();
  const movedTo = new Map<string, string>();
  for (const { doc, namespace } of moves) {
    const from = movable(doc);
    if (from === undefined || !namespace || lower(from) === lower(namespace)) {
      continue;
    }
    movedTo.set(doc.uri, namespace);
    for (const sym of doc.info.symbols.filter((each) => each.members && !each.container)) {
      renamed.set(lower(sym.fqn), `${namespace}\\${sym.name}`);
    }
  }
  if (renamed.size === 0) {
    return [];
  }

  const edits: TextEdit[] = [];
  for (const doc of docs) {
    const to = movedTo.get(doc.uri);
    // The imports each namespace block of the file needs, by short name, and where they go.
    const imports = new Map<NameContext, Map<string, string>>();
    const need = (context: NameContext, short: string, fqn: string): boolean => {
      const lines = imports.get(context) ?? new Map<string, string>();
      imports.set(context, lines);
      const held = lines.get(lower(short));
      lines.set(lower(short), fqn);
      // A short name the block already imports, or wants for two classes, cannot take the line.
      return !context.uses.class.has(keyOf('class', short)) && (held === undefined || lower(held) === lower(fqn));
    };
    let ok = true;
    walk(doc.program, (node, ancestors) => {
      if (!ok) {
        return false;
      }
      if (node.kind === 'Namespace' && node.name && to) {
        edits.push({ uri: doc.uri, start: node.name.start, end: node.name.end, text: to });
        return true;
      }
      if (node.kind === 'UseItem') {
        const fqn = renamed.get(lower(node.name.name.replace(/^\\/, '')));
        if (fqn && node.name.as === 'class') {
          // In a group, `use A\{B, C}`, the name as written is only the end of it.
          ok = doc.src.slice(node.name.start, node.name.end).replace(/^\\/, '') === node.name.name.replace(/^\\/, '');
          edits.push({ uri: doc.uri, start: node.name.start, end: node.name.end, text: fqn });
        }
        return false;
      }
      if (node.kind !== 'Name' || node.as === 'namespace' || ancestors.at(-1)?.kind === 'Namespace') {
        return true;
      }
      ok = name(doc, node, to);
      return ok;
    });
    if (!ok) {
      return undefined;
    }
    // Update class names inside all PHPDoc blocks (scanning inter-token gaps so consecutive docblocks are all seen).
    let prevEnd = 0;
    for (const token of lex(doc.src)) {
      if (token.start > prevEnd + 4) {
        const gap = doc.src.slice(prevEnd, token.start);
        for (const comment of gap.matchAll(/\/\*\*[\s\S]*?\*\//g)) {
          const raw = comment[0];
          const docStart = prevEnd + comment.index;
          const context = contextAt(doc.info, docStart);
          for (const match of raw.matchAll(DOC_TYPE_TAG)) {
            const typeStart = match.index + match[0].length;
            const lineEnd = raw.indexOf('\n', typeStart);
            const rest = raw.slice(typeStart, lineEnd < 0 ? raw.length : lineEnd).replace(/\*\/\s*$/, '');
            const { type, end: endInRest } = leadingTypeSpan(rest);
            if (!type || type.startsWith('$') || endInRest <= 0) {
              continue;
            }
            const firstIdx = rest.length - rest.trimStart().length;
            const typeText = rest.slice(firstIdx, endInRest);
            const typeOffset = docStart + typeStart + firstIdx;
            for (const id of typeText.matchAll(/\\?[A-Za-z_][\w\\]*/g)) {
              if (id.index > 0 && typeText[id.index - 1] === '$') {
                continue;
              }
              if (id.index >= 2 && typeText.slice(id.index - 2, id.index) === '::') {
                continue;
              }
              const written = id[0];
              // Skip array-shape keys (`array{foo: Bar}`) and quoted string literal types (`'Old\B'`).
              if (/^\s*(?:\?\s*)?:(?!:)/.test(typeText.slice(id.index + written.length))
                || (typeText.slice(0, id.index).match(/['"]/g)?.length ?? 0) % 2 === 1) {
                continue;
              }
              if (NOT_CLASSES.has(lower(written))) {
                continue;
              }
              const old = resolveName(context, written, 'class');
              if (!renamed.has(lower(old))) {
                continue;
              }
              const start = typeOffset + id.index;
              if (!name(doc, { kind: 'Name', name: written, as: 'class', start, end: start + written.length }, to)) {
                return undefined;
              }
            }
          }
        }
      }
      prevEnd = token.end;
    }
    for (const [context, lines] of imports) {
      if (lines.size > 0) {
        if (context.insertAt < context.start) {
          return undefined;
        }
        const text = [...lines.values()].sort((a, b) => lower(a).localeCompare(lower(b))).map((fqn) => `use ${fqn};`).join('\n');
        edits.push({ uri: doc.uri, start: context.insertAt, end: context.insertAt, text: `\n${context.hasUses ? '' : '\n'}${text}` });
      }
    }

    /** Whether one name can be kept, adding its edit or import. */
    function name(file: Doc, node: Name, newNamespace: string | undefined): boolean {
      const context = contextAt(file.info, node.start);
      if (node.as === 'namespace') {
        return true;
      }
      const [first, ...rest] = node.name.split('\\');
      const imported = context.uses.class.has(keyOf('class', first));
      const old = resolveName(context, node.name, node.as);
      // Only a class moves: a function may share a moved class's name.
      const fqn = node.as === 'class' ? renamed.get(lower(old)) : undefined;
      if (node.name.startsWith('\\') || (node.as === 'class' && NOT_CLASSES.has(lower(node.name)))) {
        if (fqn) {
          edits.push({ uri: file.uri, start: node.start, end: node.end, text: `\\${fqn}` });
        }
        return true;
      }
      if (rest.length > 0) {
        // Moved along with what it names, `Sub\X` or `namespace\X` reads the same from the new namespace.
        const follows = newNamespace && !imported && lower(fqn ?? '') === lower(`${newNamespace}\\${node.name.replace(/^namespace\\/i, '')}`);
        if (fqn && !follows) {
          edits.push({ uri: file.uri, start: node.start, end: node.end, text: `\\${fqn}` });
        } else if (!fqn && newNamespace && !imported) {
          // `Sub\X`, `Sub\f()` or `namespace\X` read from the old namespace: written in full, it keeps its meaning.
          edits.push({ uri: file.uri, start: node.start, end: node.end, text: `\\${old}` });
        }
        return true;
      }
      if (node.as !== 'class') {
        // An unqualified function or constant falls back to the global one when the namespace's own is missing:
        // in a moved file, one its old namespace declares would no longer be found.
        const unqualified = !context.uses[node.as].has(keyOf(node.as, node.name));
        return !(newNamespace && unqualified && declared(node.as, `${context.namespace}\\${node.name}`));
      }
      if (imported) {
        // The `use` line carries it.
        return true;
      }
      // A short name read from its file's namespace: what it stands for after the move, and where the file then is.
      const target = fqn ?? old;
      const space = newNamespace ?? context.namespace;
      return lower(namespaceOf(target)) === lower(space) || need(context, node.name, target);
    }
  }
  return edits;
}
