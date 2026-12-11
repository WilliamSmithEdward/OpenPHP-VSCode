/**
 * Names that a plain string stands for, which PHP itself knows nothing of:
 * WordPress hooks, fired by `do_action` and `apply_filters` and listened to
 * by `add_action` and the like, and Symfony routes, declared by a `#[Route]`
 * attribute and used by a controller's `generateUrl` and `redirectToRoute`.
 * Each use is the span of the name's text inside its string. A name built as
 * the code runs is not one anyone can follow, so it is left out.
 */
import { walk, type Arg, type Attr, type ClassDecl, type Node, type Program } from './ast';

export type KeyKind = 'hook' | 'route' | 'binding' | 'gate' | 'event';

export interface KeyUse {
  kind: KeyKind;
  name: string;
  /** The name's text, inside the quotes. A route under a class's name prefix has the prefix in `name` and not in the span. */
  start: number;
  end: number;
  /** Where the name is defined: a hook fired, a route declared. */
  declares: boolean;
  /** A route's path, when it is written as plain strings. */
  path?: string;
  /** The class a container binding makes, or the policy an ability is a method of, fully qualified without the leading backslash. */
  target?: string;
  /** A binding's name given to `app()`, `resolve()` or `make()`, whose result is what the binding makes. */
  made?: boolean;
  /** The span is a method's name, a policy's ability, which is a method first: the caret there finds the method. */
  method?: boolean;
  /** A dynamic WordPress hook whose variable parts were turned into `*`, such as `save_post_*`. */
  pattern?: boolean;
}

const FIRES = /^\\?(do_action(_ref_array|_deprecated)?|apply_filters(_ref_array|_deprecated)?)$/i;
const LISTENS = /^\\?(add|remove|has|did|doing)_(action|filter)$|^\\?remove_all_(actions|filters)$/i;
/**
 * The route attributes, each with the place of `name` among its positional arguments. Before Symfony 6 the
 * annotation class took an array of options first, so there only `name:` is certain.
 */
const ROUTE_ATTRIBUTES = new Map([['symfony\\component\\routing\\attribute\\route', 1], ['symfony\\component\\routing\\annotation\\route', -1]]);
/** Laravel's container: the methods that bind a name, and those that make what a name is bound to. */
const BINDS = /^(bind|singleton|scoped|instance|bindIf|singletonIf|scopedIf)$/i;
const MAKES = /^(make|makeWith|get)$/i;
/**
 * Laravel's gates: `Gate::define` names an ability, and the facade's checks and a controller's `authorize` take one.
 * A policy's public methods are abilities too, named after the method.
 */
const GATE_CHECKS = /^(allows|denies|check|authorize|inspect|has)$/i;
const AUTHORIZES = /^(authorize|authorizeForUser)$/i;
/** A policy's methods that are no ability: Laravel calls `before` and `after` around every check. */
const NOT_ABILITIES = /^(before|after|__\w+)$/i;
/** What a file has to mention to have a key at all, which spares a walk of most files. */
const MENTIONS = /_action|_filter|Route|generateUrl|app\b|App::|resolve\(|getFacadeAccessor|Gate::|authorize|Policy\b|->\s*dispatch\s*\(/i;

/** Whether an expression is Laravel's container as code reaches it: `$this->app`, `app()`, `App::` (checked by the caller). */
function isContainer(node: Node): boolean {
  return (node.kind === 'Member' && !node.paren && node.object.kind === 'Variable' && node.object.name === '$this' && node.name.kind === 'Ident' && node.name.name === 'app')
    || (node.kind === 'Call' && !node.callee.paren && node.callee.kind === 'Name' && /^\\?app$/i.test(node.callee.name) && node.args.length === 0);
}

/** The class a binding's concrete side names: `Billing::class`, or a closure that returns `new Billing(...)`. */
function concrete(node: Node | undefined, resolveClass: (name: string, offset: number) => string): string | undefined {
  const named = (expr: Node | undefined): string | undefined =>
    expr?.kind === 'Static' && expr.class.kind === 'Name' && expr.member.kind === 'Ident' && expr.member.name.toLowerCase() === 'class' ? resolveClass(expr.class.name, expr.class.start)
      : expr?.kind === 'New' && expr.class.kind === 'Name' ? resolveClass(expr.class.name, expr.class.start) : undefined;
  if (node?.kind !== 'Function') {
    return node?.kind === 'Static' ? named(node) : undefined;
  }
  // A closure of one statement, or an arrow function: anything longer is a guess at what it returns.
  const body = node.expr ?? (node.body?.length === 1 && node.body[0].kind === 'Simple' && node.body[0].keyword.toLowerCase() === 'return' ? node.body[0].exprs[0] : undefined);
  return body?.kind === 'New' ? named(body) : undefined;
}

/** The text of a plain string literal, when it holds nothing the name could differ from: no escape, quote, backtick or space. */
function plain(node: Node | undefined, src: string): { text: string; start: number; end: number } | undefined {
  if (node?.kind !== 'Literal' || node.type !== 'string' || node.parts || !/^['"]/.test(src[node.start])) {
    return undefined;
  }
  const text = src.slice(node.start + 1, node.end - 1);
  return /[\\'"`\s]/.test(text) ? undefined : { text, start: node.start + 1, end: node.end - 1 };
}

/**
 * Matches a dynamic hook pattern such as `save_post_*` or `manage_*_columns` against a concrete hook name.
 * Each `*` stands for one or more characters, without regex backtracking.
 */
export function hookPatternMatch(pattern: string, name: string): boolean {
  const parts = pattern.split('*');
  if (parts.length < 2) {
    return pattern === name;
  }
  const first = parts[0];
  const last = parts[parts.length - 1];
  if (!name.startsWith(first) || !name.endsWith(last)) {
    return false;
  }
  let pos = first.length;
  const end = name.length - last.length;
  if (pos > end) {
    return false;
  }
  for (let i = 1; i < parts.length - 1; i++) {
    const part = parts[i];
    // At least one character must stand for the preceding `*`.
    const found = name.indexOf(part, pos + 1);
    if (found < 0 || found + part.length > end) {
      return false;
    }
    pos = found + part.length;
  }
  // The final `*` must match at least one character before `last`.
  return pos < end;
}

/**
 * A hook name written as a plain string, an interpolated string (`"save_post_{$type}"`), or a `.` concatenation
 * (`'save_post_' . $type`). Dynamic names keep their static parts with `*` for each variable part, and require at
 * least one static piece of two or more characters so a bare `$hook` variable is still left out.
 */
function hookName(node: Node | undefined, src: string): { text: string; start: number; end: number; pattern?: boolean } | undefined {
  const simple = plain(node, src);
  if (simple) {
    return simple;
  }
  if (!node) {
    return undefined;
  }
  const segments: string[] = [];
  const pushWildcard = (): void => {
    if (segments[segments.length - 1] !== '*') {
      segments.push('*');
    }
  };
  const collect = (expr: Node): boolean => {
    const lit = plain(expr, src);
    if (lit) {
      if (lit.text.includes('*')) {
        return false;
      }
      segments.push(lit.text);
      return true;
    }
    if (expr.kind === 'Literal' && expr.type === 'string' && expr.parts && src[expr.start] === '"') {
      let at = expr.start + 1;
      const limit = expr.end - 1;
      for (const part of expr.parts) {
        let before = part.start;
        let after = part.end;
        // Strip surrounding `{...}` or `${...}` syntax from the static slices around an interpolated expression.
        if (before > at && src[before - 1] === '{') {
          before--;
          if (before > at && src[before - 1] === '$') {
            before--;
          }
          if (after < limit && src[after] === '}') {
            after++;
          }
        }
        if (before > at) {
          const piece = src.slice(at, before);
          if (/[\\'"`\s*]/.test(piece)) {
            return false;
          }
          segments.push(piece);
        }
        pushWildcard();
        at = after;
      }
      if (at < limit) {
        const tail = src.slice(at, limit);
        if (/[\\'"`\s*]/.test(tail)) {
          return false;
        }
        segments.push(tail);
      }
      return true;
    }
    if (expr.kind === 'Binary' && expr.op === '.') {
      return collect(expr.left) && collect(expr.right);
    }
    pushWildcard();
    return true;
  };
  if (!collect(node)) {
    return undefined;
  }
  const hasWildcard = segments.includes('*');
  const hasStatic = segments.some((seg) => seg !== '*' && seg.length >= 2);
  if (!hasWildcard || !hasStatic) {
    return undefined;
  }
  const text = segments.join('');
  const quoted = node.kind === 'Literal' && node.type === 'string' && src[node.start] === '"';
  return { text, start: quoted ? node.start + 1 : node.start, end: quoted ? node.end - 1 : node.end, pattern: true };
}

/** The argument a parameter takes: by its name, else by its place among the positional arguments. */
export function argument(args: readonly Arg[], name: string, position: number): Node | undefined {
  const named = args.find((arg) => arg.name?.name === name);
  if (named) {
    return named.value;
  }
  const positional = args.filter((arg) => !arg.name);
  return positional.slice(0, position + 1).some((arg) => arg.spread) ? undefined : positional[position]?.value;
}

/**
 * The keys a file defines and uses, in source order. `resolveClass` gives the
 * fully qualified name an attribute's name stands for at an offset.
 */
export function keyUses(program: Program, src: string, resolveClass: (name: string, offset: number) => string): KeyUse[] {
  const uses: KeyUse[] = [];
  if (!MENTIONS.test(src)) {
    return uses;
  }
  /** Where a route attribute takes `name` positionally; undefined for an attribute that is no route. */
  const routeName = (attr: Attr): number | undefined => ROUTE_ATTRIBUTES.get(resolveClass(attr.name.name, attr.start).toLowerCase());
  /** A route attribute's path when it is written as a plain string, '' for none, undefined when it cannot be known. */
  const pathOf = (attr: Attr, at: number): string | undefined => {
    const path = argument(attr.args, 'path', at - 1);
    return path ? plain(path, src)?.text : at < 1 && attr.args.some((arg) => !arg.name) ? undefined : '';
  };
  /** A class's `#[Route]`: the name and path every route of its methods starts with. */
  const prefixes = new Map<ClassDecl, { name: string; path?: string } | undefined>();
  const prefixOf = (cls: ClassDecl): { name: string; path?: string } | undefined => {
    if (!prefixes.has(cls)) {
      const attr = cls.attrs.find((candidate) => routeName(candidate) !== undefined);
      const name = attr && argument(attr.args, 'name', routeName(attr)!);
      // A prefix that is not a plain string makes every name below it unknown.
      prefixes.set(cls, name && !plain(name, src) ? undefined : { name: plain(name, src)?.text ?? '', path: attr ? pathOf(attr, routeName(attr)!) : '' });
    }
    return prefixes.get(cls);
  };
  /** The method a call makes on Laravel's container: `$this->app->bind`, `app()->make`, `App::singleton`. */
  const containerMethod = (callee: Node): string | undefined =>
    callee.kind === 'Member' && callee.name.kind === 'Ident' && isContainer(callee.object) ? callee.name.name
      : callee.kind === 'Static' && callee.member.kind === 'Ident' && callee.class.kind === 'Name'
        && /^(Illuminate\\Support\\Facades\\)?App$/i.test(resolveClass(callee.class.name, callee.class.start)) ? callee.member.name : undefined;
  walk(program, (node, ancestors) => {
    if (node.kind === 'Call' && node.callee.kind === 'Name' && !node.callee.paren) {
      // `(add_action)('init')` calls the value of a constant named add_action.
      const fires = FIRES.test(node.callee.name);
      const first = node.args[0];
      const name = (fires || LISTENS.test(node.callee.name)) && first && !first.name && !first.spread ? hookName(first.value, src) : undefined;
      if (name) {
        uses.push({ kind: 'hook', name: name.text, start: name.start, end: name.end, declares: fires, ...(name.pattern ? { pattern: true } : {}) });
      }
      // `app('billing')` and `resolve('billing')` make what the container binds the name to.
      const made = /^\\?(app|resolve)$/i.test(node.callee.name) ? plain(argument(node.args, 'abstract', 0), src) : undefined;
      if (made) {
        uses.push({ kind: 'binding', name: made.text, start: made.start, end: made.end, declares: false, made: true });
      }
    } else if (node.kind === 'Call' && !node.callee.paren && containerMethod(node.callee)) {
      const method = containerMethod(node.callee)!;
      const name = plain(argument(node.args, 'abstract', 0), src);
      if (name && BINDS.test(method)) {
        uses.push({ kind: 'binding', name: name.text, start: name.start, end: name.end, declares: true, target: concrete(argument(node.args, 'concrete', 1), resolveClass) });
      } else if (name && MAKES.test(method)) {
        uses.push({ kind: 'binding', name: name.text, start: name.start, end: name.end, declares: false, made: true });
      }
    } else if (node.kind === 'Call' && !node.callee.paren && node.callee.kind === 'Static' && node.callee.member.kind === 'Ident'
      && node.callee.class.kind === 'Name' && /^(Illuminate\\Support\\Facades\\)?Gate$/i.test(resolveClass(node.callee.class.name, node.callee.class.start))
      && (node.callee.member.name.toLowerCase() === 'define' || GATE_CHECKS.test(node.callee.member.name))) {
      const name = plain(argument(node.args, 'ability', 0), src);
      if (name) {
        uses.push({ kind: 'gate', name: name.text, start: name.start, end: name.end, declares: node.callee.member.name.toLowerCase() === 'define' });
      }
    } else if (node.kind === 'Call' && !node.callee.paren && node.callee.kind === 'Member' && node.callee.object.kind === 'Variable'
      && node.callee.object.name === '$this' && node.callee.name.kind === 'Ident' && AUTHORIZES.test(node.callee.name.name)) {
      // A controller's `authorize`; `authorizeForUser` takes the user first.
      const name = plain(argument(node.args, 'ability', node.callee.name.name.toLowerCase() === 'authorize' ? 0 : 1), src);
      if (name) {
        uses.push({ kind: 'gate', name: name.text, start: name.start, end: name.end, declares: false });
      }
    } else if (node.kind === 'Call' && !node.callee.paren && node.callee.kind === 'Member' && node.callee.name.kind === 'Ident'
      && node.callee.name.name.toLowerCase() === 'dispatch') {
      // Magento event dispatch: `$eventManager->dispatch('event_name', [...])`.
      const name = plain(argument(node.args, 'eventName', 0), src);
      if (name) {
        uses.push({ kind: 'event', name: name.text, start: name.start, end: name.end, declares: true });
      }
    } else if (node.kind === 'Class' && node.classKind === 'class' && node.name && /Policy$/.test(node.name.name)) {
      for (const member of node.members) {
        if (member.kind === 'Function' && member.name && !NOT_ABILITIES.test(member.name.name)
          && !member.modifiers.some((modifier) => /^(private|protected|static|abstract)$/i.test(modifier))) {
          uses.push({
            kind: 'gate', name: member.name.name, start: member.name.start, end: member.name.end, declares: true, method: true,
            target: resolveClass(node.name.name, node.name.start),
          });
        }
      }
    } else if (node.kind === 'Function' && node.name?.name.toLowerCase() === 'getfacadeaccessor' && node.body?.length === 1
      && node.body[0].kind === 'Simple' && node.body[0].keyword.toLowerCase() === 'return') {
      // A facade that names the binding behind it.
      const name = plain(node.body[0].exprs[0], src);
      if (name) {
        uses.push({ kind: 'binding', name: name.text, start: name.start, end: name.end, declares: false });
      }
    } else if (node.kind === 'Call' && node.callee.kind === 'Member' && !node.callee.paren && node.callee.object.kind === 'Variable'
      && node.callee.object.name === '$this' && node.callee.name.kind === 'Ident' && /^(generateUrl|redirectToRoute)$/i.test(node.callee.name.name)) {
      // A controller's own helpers; any other generate() is a guess at what the object is.
      const name = plain(argument(node.args, 'route', 0), src);
      if (name) {
        uses.push({ kind: 'route', name: name.text, start: name.start, end: name.end, declares: false });
      }
    } else if (node.kind === 'Attr' && routeName(node) !== undefined) {
      const at = routeName(node)!;
      const owner = ancestors[ancestors.length - 1];
      const cls = ancestors[ancestors.length - 2];
      const method = owner?.kind === 'Function' && cls?.kind === 'Class';
      // On a class, `#[Route]` is a prefix, unless the class is a controller called as a whole, through __invoke,
      // with no route of its own on any method.
      const methods = owner?.kind === 'Class' ? owner.members.filter((member) => member.kind === 'Function') : [];
      const invoked = methods.some((member) => member.name?.name.toLowerCase() === '__invoke')
        && !methods.some((member) => member.attrs.some((attr) => routeName(attr) !== undefined));
      const prefix = method ? prefixOf(cls) : { name: '', path: '' };
      const name = plain(argument(node.args, 'name', at), src);
      if (name && prefix && (method || invoked)) {
        const written = pathOf(node, at);
        uses.push({
          kind: 'route', name: prefix.name + name.text, start: name.start, end: name.end, declares: true,
          path: written !== undefined && prefix.path !== undefined ? prefix.path + written || undefined : undefined,
        });
      }
    }
  });
  // The walk reaches a method's attributes after its body.
  return uses.sort((a, b) => a.start - b.start);
}

/** The key use whose name holds an offset, the end included so a name just typed counts. */
export function keyAt(uses: readonly KeyUse[], offset: number): KeyUse | undefined {
  // The uses are sorted and never overlap, so the one that can hold the offset is the last to start at or before it.
  let low = 0;
  let high = uses.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (uses[middle].start <= offset) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  const use = uses[low];
  return use && !use.method && use.start <= offset && offset <= use.end ? use : undefined;
}
