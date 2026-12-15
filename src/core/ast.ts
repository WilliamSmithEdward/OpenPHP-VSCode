/** The syntax tree the parser builds, and the two generic ways to move through it. */

interface Base<K extends string> {
  kind: K;
  start: number;
  end: number;
  /** Written in parentheses. A call tells `($a->b)()`, which calls a value, from `$a->b()` by it. */
  paren?: boolean;
  /** The doc comment in front of a declaration or statement. */
  doc?: string;
}

export interface Ident extends Base<'Ident'> { name: string }
/** A class, function, constant or namespace name as written. The parser records which of them the position calls for. */
export interface Name extends Base<'Name'> { name: string; as: 'class' | 'function' | 'const' | 'namespace' }
export interface TypeNode extends Base<'Type'> { text: string; names: Name[] }
/** `name` keeps its `$`. It is empty for `$$a` and `${expr}`. */
/** `dollarBrace` is `${name}` or `${expr}` inside a string, which PHP deprecates. */
export interface Variable extends Base<'Variable'> { name: string; expr?: Expr; dollarBrace?: boolean }
export interface Literal extends Base<'Literal'> { type: 'int' | 'float' | 'string' | 'bool' | 'null'; parts?: Expr[] }
export interface ArrayLiteral extends Base<'Array'> { items: Item[] }
/** `spread` is `...$value`, and `byRef` is `&$value`. */
export interface Item extends Base<'Item'> { key?: Expr; value: Expr; spread?: boolean; byRef?: boolean }
/** No value is `f(...)`, which makes a closure of `f`. `spread` is `...$value`. */
export interface Arg extends Base<'Arg'> { name?: Ident; value?: Expr; spread?: boolean }
export interface Call extends Base<'Call'> { callee: Expr; args: Arg[]; argsStart: number }
export interface New extends Base<'New'> { class: Expr | ClassDecl; args: Arg[]; argsStart?: number }
/** `opEnd` is the offset after `->` or `::`, where a member name is typed. */
export interface Member extends Base<'Member'> { object: Expr; name: Ident | Expr; opEnd: number }
/** `braced` is `A::{expr}`: a constant named by an expression, where `A::$b` is a static property. */
export interface Static extends Base<'Static'> { class: Expr; member: Ident | Expr; opEnd: number; braced?: boolean }
export interface Index extends Base<'Index'> { object: Expr; index?: Expr }
export interface Unary extends Base<'Unary'> { op: string; operand?: Expr; key?: Expr }
export interface Binary extends Base<'Binary'> { op: string; left: Expr; right: Expr }
/** `byRef` is `$a = &$b`. */
export interface Assign extends Base<'Assign'> { op: string; target: Expr; value: Expr; byRef?: boolean }
export interface Ternary extends Base<'Ternary'> { cond: Expr; then?: Expr; else: Expr }
export interface Cast extends Base<'Cast'> { type: string; expr: Expr }
export interface Match extends Base<'Match'> { subject: Expr; arms: Arm[] }
export interface Arm extends Base<'Arm'> { conds: Expr[]; body: Expr }
/** Stands where an expression was expected and none was written. */
export interface Missing extends Base<'Missing'> {}

export interface Attr extends Base<'Attr'> { name: Name; args: Arg[]; argsStart?: number }
export interface Param extends Base<'Param'> {
  name: Variable;
  type?: TypeNode;
  default?: Expr;
  variadic: boolean;
  byRef: boolean;
  modifiers: string[];
  hooks?: FunctionDecl[];
  attrs?: Attr[];
}
/** A function, method, closure, arrow function or property hook. A closure has no name; an arrow function has `expr`. */
export interface FunctionDecl extends Base<'Function'> {
  name?: Ident;
  params: Param[];
  uses?: Variable[];
  returnType?: TypeNode;
  body?: Stmt[];
  expr?: Expr;
  modifiers: string[];
  attrs: Attr[];
  /** Declared `function &name`: what it returns is a reference. */
  byRef?: boolean;
}
export interface ClassDecl extends Base<'Class'> {
  classKind: 'class' | 'interface' | 'trait' | 'enum';
  name?: Ident;
  modifiers: string[];
  extends: Name[];
  implements: Name[];
  members: ClassMember[];
  attrs: Attr[];
  /** The type after an enum's name: `enum Suit: string`. */
  backing?: TypeNode;
}
export interface Property extends Base<'Property'> { modifiers: string[]; type?: TypeNode; items: VarItem[]; hooks?: FunctionDecl[]; attrs?: Attr[] }
export interface VarItem extends Base<'VarItem'> { name: Variable; default?: Expr }
export interface ConstDecl extends Base<'Const'> { modifiers: string[]; type?: TypeNode; items: ConstItem[]; attrs?: Attr[] }
export interface ConstItem extends Base<'ConstItem'> { name: Ident; value: Expr }
export interface TraitUse extends Base<'TraitUse'> { names: Name[]; rules: TraitRule[] }
/** One line of a trait use block: `A::m insteadof B;` or `m as protected n;`. `modifier` is the one word after `as`. */
export interface TraitRule extends Base<'TraitRule'> { trait?: Name; method: Ident; instead?: Name[]; modifier?: string; alias?: Ident }
export interface EnumCase extends Base<'Case'> { name: Ident; value?: Expr; attrs?: Attr[] }
export type ClassMember = FunctionDecl | Property | ConstDecl | TraitUse | EnumCase;

export interface Block extends Base<'Block'> { body: Stmt[] }
export interface If extends Base<'If'> { cond: Expr; then: Stmt; else?: Stmt }
export interface Loop extends Base<'Loop'> { init: Expr[]; cond: Expr[]; step: Expr[]; body: Stmt }
/** `byRef` is `as &$value`. */
export interface Foreach extends Base<'Foreach'> { subject: Expr; key?: Expr; value: Expr; body: Stmt; byRef?: boolean }
export interface Switch extends Base<'Switch'> { subject: Expr; cases: SwitchCase[] }
export interface SwitchCase extends Base<'SwitchCase'> { test?: Expr; body: Stmt[] }
export interface Try extends Base<'Try'> { body: Stmt[]; catches: Catch[]; finally?: Stmt[] }
export interface Catch extends Base<'Catch'> { types: Name[]; variable?: Variable; body: Stmt[] }
/** `return`, `echo`, `break`, `continue`, `goto`, `global`, `declare` and a bare expression: a keyword, its expressions and an optional body. */
export interface Simple extends Base<'Simple'> { keyword: string; exprs: Expr[]; body?: Stmt[] }
export interface StaticVars extends Base<'StaticVars'> { items: VarItem[] }
export interface Namespace extends Base<'Namespace'> { name?: Name; body?: Stmt[] }
export interface Use extends Base<'Use'> { items: UseItem[] }
export interface UseItem extends Base<'UseItem'> { name: Name; alias?: Ident }
export interface Program extends Base<'Program'> { body: Stmt[] }

export type Expr =
  | Name | Variable | Literal | ArrayLiteral | Call | New | Member | Static | Index | Unary | Binary | Assign
  | Ternary | Cast | Match | FunctionDecl | Missing;
export type Stmt =
  | Block | If | Loop | Foreach | Switch | Try | Simple | StaticVars | Namespace | Use | ConstDecl | ClassDecl
  | FunctionDecl;
export type Node =
  | Expr | Stmt | Program | Ident | TypeNode | Item | Arg | Arm | Attr | Param | ClassMember | VarItem | ConstItem
  | SwitchCase | Catch | UseItem | TraitRule;

export interface SyntaxError {
  message: string;
  start: number;
  end: number;
}

/**
 * Calls `each` for the nodes directly under `node`. This is the one place that
 * knows a node's shape: any property holding a node, or a list of nodes, is a
 * child. It is the hottest loop in the engine, so it allocates nothing.
 */
/** A list this long is searched, not scanned, when one offset is looked for. */
const LONG_LIST = 32;

/** Child-holding properties of each node kind, so `eachChild` avoids megamorphic `for..in` over scalar fields. */
const CHILD_FIELDS: Record<Node['kind'], readonly string[]> = {
  Ident: [],
  Name: [],
  Missing: [],
  Type: ['names'],
  Variable: ['expr'],
  Literal: ['parts'],
  Array: ['items'],
  Item: ['key', 'value'],
  Arg: ['name', 'value'],
  Call: ['callee', 'args'],
  New: ['class', 'args'],
  Member: ['object', 'name'],
  Static: ['class', 'member'],
  Index: ['object', 'index'],
  Unary: ['operand', 'key'],
  Binary: ['left', 'right'],
  Assign: ['target', 'value'],
  Ternary: ['cond', 'then', 'else'],
  Cast: ['expr'],
  Match: ['subject', 'arms'],
  Arm: ['conds', 'body'],
  Attr: ['name', 'args'],
  Param: ['name', 'type', 'default', 'hooks', 'attrs'],
  Function: ['name', 'params', 'uses', 'returnType', 'body', 'expr', 'attrs'],
  Class: ['name', 'extends', 'implements', 'members', 'attrs', 'backing'],
  Property: ['type', 'items', 'hooks', 'attrs'],
  VarItem: ['name', 'default'],
  Const: ['type', 'items', 'attrs'],
  ConstItem: ['name', 'value'],
  TraitUse: ['names', 'rules'],
  TraitRule: ['trait', 'method', 'instead', 'alias'],
  Case: ['name', 'value', 'attrs'],
  Block: ['body'],
  If: ['cond', 'then', 'else'],
  Loop: ['init', 'cond', 'step', 'body'],
  Foreach: ['subject', 'key', 'value', 'body'],
  Switch: ['subject', 'cases'],
  SwitchCase: ['test', 'body'],
  Try: ['body', 'catches', 'finally'],
  Catch: ['types', 'variable', 'body'],
  Simple: ['exprs', 'body'],
  StaticVars: ['items'],
  Namespace: ['name', 'body'],
  Use: ['items'],
  UseItem: ['name', 'alias'],
  Program: ['body'],
};

/** Calls `each` with every node directly under `node`, leaving out lists of `below` items or more. */
export function eachChild(node: Node, each: (child: Node) => void, below = Infinity): void {
  const fields = CHILD_FIELDS[node.kind];
  if (fields.length === 0) {
    return;
  }
  const rec = node as unknown as Record<string, unknown>;
  for (let f = 0; f < fields.length; f++) {
    const value = rec[fields[f]];
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length >= below) {
        continue;
      }
      for (let i = 0; i < value.length; i++) {
        const item = value[i] as Node | undefined;
        if (item !== undefined && item !== null) {
          each(item);
        }
      }
    } else {
      each(value as Node);
    }
  }
}

/** The nodes directly under `node`. */
export function children(node: Node): Node[] {
  const out: Node[] = [];
  eachChild(node, (child) => void out.push(child));
  return out;
}

/** Visits `node` and everything under it. `ancestors` runs from the root down to the parent. Return false to skip a node's children. */
export function walk(node: Node, visit: (node: Node, ancestors: Node[]) => boolean | void, ancestors: Node[] = []): void {
  const descend = (current: Node): void => {
    if (visit(current, ancestors) === false) {
      return;
    }
    ancestors.push(current);
    eachChild(current, descend);
    ancestors.pop();
  };
  descend(node);
}

/** The chain of nodes from `root` down to the innermost one at `offset`. A node ending at the offset still counts, so a caret after a name finds it. */
export function pathAt(root: Node, offset: number): Node[] {
  const path = [root];
  for (;;) {
    // The first child the offset is strictly inside wins; failing that, the last one that ends at it.
    let inside: Node | undefined;
    let touching: Node | undefined;
    const consider = (child: Node): void => {
      if (child.start <= offset && offset <= child.end) {
        if (offset < child.end) {
          inside ??= child;
        } else {
          touching = child;
        }
      }
    };
    const current = path[path.length - 1];
    const fields = CHILD_FIELDS[current.kind];
    const parent = current as unknown as Record<string, unknown>;
    for (let f = 0; f < fields.length; f++) {
      const value = parent[fields[f]];
      if (!Array.isArray(value) || value.length < LONG_LIST) {
        continue;
      }
      // A long list is in source order, so the few items at the offset are found by halving: a file of
      // twenty thousand statements is asked this once for every name in it.
      let low = 0;
      let high = value.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        const item = value[middle] as Node | undefined;
        if (typeof item?.end !== 'number') {
          low = 0;
          break;
        }
        if (item.end < offset) {
          low = middle + 1;
        } else {
          high = middle;
        }
      }
      for (let n = low; n < value.length; n++) {
        const item = value[n] as Node | undefined;
        if (typeof item?.kind === 'string') {
          if (item.start > offset) {
            break;
          }
          consider(item);
        }
      }
    }
    eachChild(path[path.length - 1], consider, LONG_LIST);
    const next = inside ?? touching;
    if (!next) {
      return path;
    }
    path.push(next);
  }
}
