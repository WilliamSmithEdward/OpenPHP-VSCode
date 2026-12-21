/**
 * Change Signature refactoring: rewrites a function or method's parameter list
 * (add, remove, reorder, rename, retype) and updates every call site across
 * the workspace, including named arguments and local parameter renames.
 */
import { pathAt, walk, type Call, type FunctionDecl, type New, type Node } from './ast';
import { lex } from './lexer';
import { parse } from './parser';
import type { Doc, Service } from './service';
import type { Sym } from './symbols';

export interface SignatureParam {
  /** Zero-based index in the original parameter list, or -1 for a newly added parameter. */
  originalIndex: number;
  /** Full parameter declaration text (e.g. `string $name = ''`). */
  declaration: string;
  /** Parameter name without `$`. */
  name: string;
  /** Whether the new declaration has a default value (`= ...`). */
  hasDefault: boolean;
  /** Default expression text from the new declaration (used if a non-omitted argument follows it). */
  defaultExpr?: string;
  /** Expression inserted at existing call sites when `originalIndex === -1` and `!hasDefault`. */
  callDefault?: string;
}

export interface FileEdits {
  uri: string;
  edits: { start: number; end: number; text: string }[];
}

/** Parses a user-edited parameter list string (e.g. `int $b, string $a = ''`) against the original parameters. */
export function parseSignatureInput(original: FunctionDecl, editedList: string): SignatureParam[] | undefined {
  const probe = `<?php function __sig(${editedList}) {}`;
  const parsed = parse(probe);
  if (parsed.errors.length > 0) {
    return undefined;
  }
  const fn = parsed.program.body.find((stmt): stmt is FunctionDecl => stmt.kind === 'Function');
  if (!fn) {
    return undefined;
  }
  const origNames = original.params.map((p) => p.name.name.slice(1));
  const usedOrig = new Set<number>();
  const out: SignatureParam[] = [];
  for (const param of fn.params) {
    const name = param.name.name.slice(1);
    const decl = probe.slice(param.start, param.end).trim();
    const byName = origNames.indexOf(name);
    let originalIndex = -1;
    if (byName >= 0 && !usedOrig.has(byName)) {
      originalIndex = byName;
      usedOrig.add(byName);
    }
    const defaultExpr = param.default ? probe.slice(param.default.start, param.default.end).trim() : undefined;
    out.push({ originalIndex, declaration: decl, name, hasDefault: param.default !== undefined, defaultExpr });
  }
  // If exactly one original parameter was unmatched and one new parameter sits at the same position with the same type, treat it as a rename.
  if (out.length === original.params.length) {
    const missingOrig = original.params.map((_, i) => i).filter((i) => !usedOrig.has(i));
    const addedNew = out.map((p, i) => (p.originalIndex === -1 ? i : -1)).filter((i) => i >= 0);
    if (missingOrig.length === 1 && addedNew.length === 1 && missingOrig[0] === addedNew[0]) {
      const idx = missingOrig[0];
      if ((original.params[idx].type?.text ?? '') === (fn.params[idx].type?.text ?? '')) {
        out[idx].originalIndex = idx;
      }
    }
  }
  return out;
}

/** Finds the enclosing `FunctionDecl` for a resolved function or method symbol in its declaring document. */
export function functionDeclOf(doc: Doc, sym: Sym): FunctionDecl | undefined {
  const path = pathAt(doc.program, sym.nameStart);
  return path.findLast((node): node is FunctionDecl => node.kind === 'Function' && node.name?.start === sym.nameStart);
}

/** Extracts the raw parameter list text inside `(...)` of `fn`, plus the offsets of `(` and `)`. */
export function paramListSpan(src: string, fn: FunctionDecl): { open: number; close: number; text: string } | undefined {
  const start = fn.name ? fn.name.end : fn.start;
  const open = src.indexOf('(', start);
  if (open < 0 || open >= fn.end) {
    return undefined;
  }
  const limit = fn.returnType?.start ?? fn.body?.[0]?.start ?? fn.expr?.start ?? fn.end;
  let depth = 0;
  let close = -1;
  for (const token of lex(src, open, limit, true)) {
    if (token.kind === 'op' && token.text === '(') {
      depth++;
    } else if (token.kind === 'op' && token.text === ')' && --depth === 0) {
      close = token.start;
      break;
    }
  }
  if (close <= open) {
    return undefined;
  }
  return { open, close, text: src.slice(open + 1, close) };
}

/** Computes all file edits needed to change `sym`'s signature to `params` across `declDoc` and every `callDoc`. */
export function changeSignatureEdits(
  service: Service,
  declDoc: Doc,
  fn: FunctionDecl,
  sym: Sym,
  params: readonly SignatureParam[],
  callDocs: readonly Doc[],
): FileEdits[] {
  const byUri = new Map<string, { start: number; end: number; text: string }[]>();
  const add = (uri: string, start: number, end: number, text: string): void => {
    const list = byUri.get(uri) ?? [];
    list.push({ start, end, text });
    byUri.set(uri, list);
  };

  // 1. Rewrite parameter list on declaration.
  const span = paramListSpan(declDoc.src, fn);
  if (!span) {
    return [];
  }
  add(declDoc.uri, span.open + 1, span.close, params.map((p) => p.declaration).join(', '));

  // 2. Rename any renamed parameter inside the function's own body/expr.
  const renames = new Map<string, string>();
  for (const p of params) {
    if (p.originalIndex >= 0) {
      const oldName = fn.params[p.originalIndex]?.name.name.slice(1);
      if (oldName && oldName !== p.name) {
        renames.set(`$${oldName}`, `$${p.name}`);
      }
    }
  }
  if (renames.size > 0) {
    const renameIn = (nodes: Node[], active: Map<string, string>): void => {
      if (active.size === 0) {
        return;
      }
      for (const root of nodes) {
        walk(root, (node, ancestors) => {
          if (node.kind === 'Class') {
            return false;
          }
          if (node.kind === 'Function') {
            const shadowed = new Set(node.params.map((p) => p.name.name));
            if (node.body) {
              // Closure: rename matching `use ($x)` captures and propagate non-shadowed captures into the body.
              const captured = new Map<string, string>();
              for (const useVar of node.uses ?? []) {
                const replacement = active.get(useVar.name);
                if (replacement) {
                  add(declDoc.uri, useVar.start, useVar.end, replacement);
                  if (!shadowed.has(useVar.name)) {
                    captured.set(useVar.name, replacement);
                  }
                }
              }
              if (captured.size > 0) {
                renameIn(node.body, captured);
              }
            } else if (node.expr) {
              // Arrow function: inherits outer scope except parameters it shadows.
              const remaining = new Map<string, string>();
              for (const [k, v] of active) {
                if (!shadowed.has(k)) {
                  remaining.set(k, v);
                }
              }
              if (remaining.size > 0) {
                renameIn([node.expr], remaining);
              }
            }
            return false;
          }
          if (node.kind === 'Variable') {
            const parent = ancestors[ancestors.length - 1];
            if (!(parent?.kind === 'Static' && parent.member === node && !parent.braced)) {
              const replacement = active.get(node.name);
              if (replacement) {
                add(declDoc.uri, node.start, node.end, replacement);
              }
            }
          }
          return true;
        });
      }
    };
    const roots: Node[] = fn.body ?? (fn.expr ? [fn.expr] : []);
    renameIn(roots, renames);
  }

  // 3. Update every call site across all provided documents (using callsTo so `__construct` includes `new Class(...)`).
  const origParamNames = fn.params.map((p) => p.name.name.slice(1));
  for (const callDoc of callDocs) {
    const calls = service.callsTo(callDoc, sym);
    const callNodes: (Call | New)[] = [];
    const seenStarts = new Set<number>();
    for (const { span: ref } of calls) {
      if (callDoc.uri === declDoc.uri && ref.start === sym.nameStart) {
        continue;
      }
      const path = pathAt(callDoc.program, ref.start);
      const callNode = path.findLast((node): node is Call | New => {
        if (node.kind === 'Call') {
          return node.callee.start <= ref.start && ref.end <= node.callee.end;
        }
        if (node.kind === 'New' && sym.name.toLowerCase() === '__construct') {
          return node.class.start <= ref.start && ref.end <= node.class.end;
        }
        return false;
      });
      if (!callNode || callNode.argsStart === undefined || callNode.args.some((arg) => arg.spread || !arg.value) || seenStarts.has(callNode.start)) {
        continue;
      }
      seenStarts.add(callNode.start);
      callNodes.push(callNode);
    }
    // Process innermost calls first so nested calls like `foo(foo(1, 2), 3)` compose cleanly into one non-overlapping edit.
    callNodes.sort((a, b) => (a.end - a.start) - (b.end - b.start));
    const callEdits: { start: number; end: number; text: string }[] = [];
    const sliceWithInner = (start: number, end: number): string => {
      const inner = callEdits.filter((e) => e.start >= start && e.end <= end).sort((a, b) => b.start - a.start);
      let text = callDoc.src.slice(start, end);
      for (const e of inner) {
        text = text.slice(0, e.start - start) + e.text + text.slice(e.end - start);
      }
      return text;
    };
    for (const callNode of callNodes) {
      // Map original parameter index -> argument text (preserving whether it was named).
      const byOrig = new Map<number, { text: string; named: boolean }>();
      let posIndex = 0;
      for (const arg of callNode.args) {
        if (!arg.value) {
          continue;
        }
        if (arg.name) {
          const idx = origParamNames.indexOf(arg.name.name);
          if (idx >= 0) {
            byOrig.set(idx, { text: sliceWithInner(arg.value.start, arg.value.end), named: true });
          }
        } else {
          byOrig.set(posIndex++, { text: sliceWithInner(arg.value.start, arg.value.end), named: false });
        }
      }

      // Build new argument list in the new parameter order. Once a named argument appears,
      // PHP forbids subsequent positional arguments, so emit remaining arguments as named.
      const built: { text: string; omitted: boolean }[] = [];
      let hasNamed = false;
      for (const p of params) {
        if (p.originalIndex >= 0) {
          const existing = byOrig.get(p.originalIndex);
          if (existing) {
            if (existing.named) {
              hasNamed = true;
            }
            built.push({ text: existing.named || hasNamed ? `${p.name}: ${existing.text}` : existing.text, omitted: false });
          } else {
            const origDefault = fn.params[p.originalIndex]?.default;
            const expr = origDefault ? declDoc.src.slice(origDefault.start, origDefault.end) : 'null';
            built.push({ text: hasNamed ? `${p.name}: ${expr}` : expr, omitted: true });
          }
        } else if (p.hasDefault && p.callDefault === undefined) {
          const expr = p.defaultExpr ?? 'null';
          built.push({ text: hasNamed ? `${p.name}: ${expr}` : expr, omitted: true });
        } else {
          const expr = p.callDefault ?? 'null';
          built.push({ text: hasNamed ? `${p.name}: ${expr}` : expr, omitted: false });
        }
      }
      // Trim trailing omitted arguments that have defaults.
      while (built.length > 0 && built[built.length - 1].omitted) {
        built.pop();
      }
      const closeParen = callDoc.src.lastIndexOf(')', callNode.end - 1);
      if (closeParen > callNode.argsStart!) {
        const editStart = callNode.argsStart! + 1;
        // Remove any inner call edits now subsumed by this outer call edit.
        for (let i = callEdits.length - 1; i >= 0; i--) {
          if (callEdits[i].start >= editStart && callEdits[i].end <= closeParen) {
            callEdits.splice(i, 1);
          }
        }
        callEdits.push({ start: editStart, end: closeParen, text: built.map((item) => item.text).join(', ') });
      }
    }
    for (const e of callEdits) {
      add(callDoc.uri, e.start, e.end, e.text);
    }
  }

  return [...byUri].map(([uri, edits]) => ({ uri, edits }));
}
