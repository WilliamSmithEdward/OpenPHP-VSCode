/**
 * Syntax a project's PHP version does not have yet. Each rule names the
 * version that first accepts a construct, and was checked by giving a snippet
 * to `php -l` in that version and the one before it, which refused it
 * (fixtures/versions). Only what the older version refuses is here: `mixed`
 * or `never` as a type means a class of that name to PHP 7.4 or 8.0, which is
 * a mistake a check cannot call one.
 */
import { walk, type Arg, type Call, type Cast, type ClassDecl, type ConstDecl, type FunctionDecl, type Literal, type Member, type Node, type Param, type Property, type Static, type TypeNode, type Unary } from './ast';

export interface Newer { start: number; end: number; since: string; what: string }

/** `8.1` as 801, to compare. */
export const versionNumber = (version: string): number => {
  const [major, minor] = version.split('.').map(Number);
  return major * 100 + (minor || 0);
};

interface Rule<N extends Node = Node> {
  since: string;
  sinceNum: number;
  what: string;
  kind: N['kind'];
  /** Whether the node is the construct; `src` is the file and `above` runs from the root to the parent. */
  is: (node: N, src: string, above: Node[]) => boolean;
}

const rule = <K extends Node['kind']>(since: string, what: string, kind: K, is: Rule<Extract<Node, { kind: K }>>['is']): Rule =>
  ({ since, sinceNum: versionNumber(since), what, kind, is: is as Rule['is'] });

const modified = (node: { modifiers: string[] }, pattern: RegExp): boolean => node.modifiers.some((modifier) => pattern.test(modifier));
const typeText = (type: TypeNode | undefined): string => type?.text.replace(/\s+/g, '').toLowerCase() ?? '';
/** Where an expression stands that PHP evaluates as it compiles: a default, a constant, an attribute's argument. */
const initializer = (above: Node[]): Node | undefined => above.findLast((node) => ['Param', 'Const', 'Attr', 'StaticVars', 'Function', 'Property'].includes(node.kind));
/** Whether a comma comes next after `offset`, past white space; read in place, not from a copy of the rest of the file. */
const followedByComma = (src: string, offset: number): boolean => {
  const comma = /\s*,/y;
  comma.lastIndex = offset;
  return comma.test(src);
};
/** A `new` written straight before `->`, `::` or `[`, without parentheses around it. */
const bareNew = (node: Node): boolean => node.kind === 'New' && !node.paren;

const RULES: Rule[] = [
  rule('8.0', 'A match expression', 'Match', () => true),
  rule('8.0', 'The nullsafe operator ?->', 'Member', (node: Member, src) => src.slice(node.opEnd - 3, node.opEnd) === '?->'),
  rule('8.0', 'A named argument', 'Arg', (node: Arg) => node.name !== undefined),
  rule('8.0', 'A union type', 'Type', (node) => typeText(node).includes('|') && !typeText(node).includes('(')),
  rule('8.0', 'The static return type', 'Function', (node: FunctionDecl) => /(^|[|?])static($|\|)/.test(typeText(node.returnType))),
  rule('8.0', 'A promoted constructor parameter', 'Param', (node: Param) => node.modifiers.length > 0),
  rule('8.0', 'throw as an expression', 'Unary', (node: Unary, _src, above) => node.op === 'throw' && !(above.at(-1)?.kind === 'Simple')),
  rule('8.0', '::class on an object', 'Static', (node: Static) => node.member.kind === 'Ident' && node.member.name.toLowerCase() === 'class' && node.class.kind !== 'Name'),
  rule('8.0', 'A catch without a variable', 'Catch', (node) => node.variable === undefined),
  rule('8.0', 'A trailing comma after parameters', 'Function', (node: FunctionDecl, src) => node.params.length > 0 && followedByComma(src, node.params.at(-1)!.end)),
  rule('8.1', 'An enum', 'Class', (node: ClassDecl) => node.classKind === 'enum'),
  rule('8.1', 'A readonly property', 'Property', (node: Property) => modified(node, /^readonly$/i)),
  rule('8.1', 'A readonly promoted parameter', 'Param', (node: Param) => modified(node, /^readonly$/i)),
  rule('8.1', 'A first-class callable', 'Call', (node: Call) => node.args.length === 1 && node.args[0].value === undefined),
  // Not a class constant's value or a property's default, which PHP 8.5 still refuses.
  rule('8.1', 'new in an initializer', 'New', (_node, _src, above) => ['Param', 'Attr', 'StaticVars'].includes(initializer(above)?.kind ?? '')
    || (initializer(above)?.kind === 'Const' && above[above.lastIndexOf(initializer(above)!) - 1]?.kind !== 'Class')),
  rule('8.1', 'An intersection type', 'Type', (node) => typeText(node).includes('&') && !typeText(node).includes('(')),
  rule('8.1', 'The 0o octal prefix', 'Literal', (node: Literal, src) => node.type === 'int' && /^0[oO]/.test(src.slice(node.start, node.end))),
  rule('8.1', 'A final class constant', 'Const', (node: ConstDecl) => modified(node, /^final$/i)),
  rule('8.2', 'A readonly class', 'Class', (node: ClassDecl) => node.name !== undefined && modified(node, /^readonly$/i)),
  rule('8.2', 'A type in disjunctive normal form', 'Type', (node) => typeText(node).includes('(')),
  rule('8.2', 'null, false or true as a type of its own', 'Type', (node) => /^\??(null|false|true)$/.test(typeText(node))),
  rule('8.2', 'A constant in a trait', 'Class', (node: ClassDecl) => node.classKind === 'trait' && node.members.some((member) => member.kind === 'Const')),
  rule('8.3', 'A typed class constant', 'Const', (node: ConstDecl, _src, above) => node.type !== undefined && above.at(-1)?.kind === 'Class'),
  // `A::{$name}()` calls a method, as it always could.
  rule('8.3', 'A class constant named by an expression', 'Static', (node: Static, _src, above) => node.braced === true
    && !(above.at(-1)?.kind === 'Call' && (above.at(-1) as Call).callee === node)),
  rule('8.3', 'A readonly anonymous class', 'Class', (node: ClassDecl) => node.name === undefined && modified(node, /^readonly$/i)),
  rule('8.4', 'A property hook', 'Property', (node: Property) => node.hooks !== undefined),
  rule('8.4', 'A property hook', 'Param', (node: Param) => node.hooks !== undefined),
  rule('8.4', 'Asymmetric visibility', 'Property', (node: Property) => modified(node, /\(set\)$/i)),
  rule('8.4', 'Asymmetric visibility', 'Param', (node: Param) => modified(node, /\(set\)$/i)),
  rule('8.4', 'new without parentheses before ->', 'Member', (node: Member) => bareNew(node.object)),
  rule('8.4', 'new without parentheses before ::', 'Static', (node: Static) => bareNew(node.class)),
  rule('8.4', 'new without parentheses before [', 'Index', (node) => bareNew(node.object)),
  rule('8.4', 'new without parentheses before a call', 'Call', (node: Call) => bareNew(node.callee)),
  rule('8.5', 'The pipe operator |>', 'Binary', (node) => node.op === '|>'),
  rule('8.5', 'clone with arguments', 'Call', (node: Call) => node.callee.kind === 'Name' && node.callee.name.toLowerCase() === 'clone'),
  rule('8.5', 'The (void) cast', 'Cast', (node: Cast) => node.type === 'void'),
  rule('8.5', 'A final promoted parameter', 'Param', (node: Param) => modified(node, /^final$/i)),
  rule('8.5', 'An attribute on a constant', 'Const', (node: ConstDecl, _src, above) => (node.attrs?.length ?? 0) > 0 && above.at(-1)?.kind !== 'Class'),
  rule('8.5', 'A closure in a constant expression', 'Function', (node: FunctionDecl, _src, above) => node.name === undefined
    && ['Param', 'Attr', 'Const'].includes(initializer(above)?.kind ?? '')),
];

const BY_KIND = new Map<string, Rule[]>();
for (const each of RULES) {
  BY_KIND.set(each.kind, [...BY_KIND.get(each.kind) ?? [], each]);
}

/** The constructs in `program` that a PHP version before `since` refuses, for every `since` above `target`. */
export function newerSyntax(program: Node, src: string, target: string): Newer[] {
  const floor = versionNumber(target);
  // Before 8.0, `#` starts a comment, so whatever follows `#[` on its line is not code there,
  // nor is a parameter or property that begins with its attribute.
  const commented = (offset: number): boolean => floor < 800 && src.slice(src.lastIndexOf('\n', offset - 1) + 1, offset + 2).includes('#[');
  const out: Newer[] = [];
  walk(program, (node, above) => {
    for (const each of BY_KIND.get(node.kind) ?? []) {
      if (each.sinceNum > floor && each.is(node, src, above) && !commented(node.start)) {
        out.push({ start: node.start, end: node.end, since: each.since, what: each.what });
      }
    }
  });
  return out;
}

/**
 * The lowest PHP version a composer.json `require.php` constraint allows, as
 * `8.1`: `^8.1`, `>=8.1`, `~8.1.0`, `8.1.*` and `^7.4 || ^8.0` (7.4) all name
 * it. A bound that only caps (`<9`) names nothing, nor does `*`.
 */
export function lowestVersion(constraint: string): string | undefined {
  const versions = [...constraint.matchAll(/(<=?|!=)?\s*v?(\d+)(?:\.(\d+|\*|x))?(?:\.(?:\d+|\*|x))*/gi)]
    .filter((match) => match[1] === undefined)
    .map((match) => `${match[2]}.${/^\d+$/.test(match[3] ?? '') ? match[3] : '0'}`);
  return versions.sort((a, b) => versionNumber(a) - versionNumber(b))[0];
}
