/**
 * Parses `.phpstorm.meta.php` return-type overrides (`override(...)`) so
 * container locators, factories, and service getters resolve to exact types:
 *   override(\Psr\Container\ContainerInterface::get(0), map(['' => '@', 'db' => Db::class]));
 *   override(\GeneralUtility::makeInstance(0), type(0));
 *   override(\array_pop(0), elementType(0));
 */
import { walk, type Call, type Node, type Program } from './ast';
import { foldLiteral } from './fold';

export interface MetaOverride {
  /** Lowercase callee key: `class::method` (without leading `\`) or `function`. */
  callee: string;
  /** Zero-based argument index inspected by the override. */
  arg: number;
  kind: 'type' | 'elementType' | 'map';
  /** For `map`: argument key (or `''` for default class-name pattern) -> type (`\Fqcn`, `'@'`, or `'@Suffix'`). */
  map?: Record<string, string>;
}

/** Whether a file URI is a `.phpstorm.meta.php` metadata file (or inside a `.phpstorm.meta.php/` folder). */
export function isMetaFile(uri: string): boolean {
  return /(?:^|\/)\.phpstorm\.meta\.php(?:\/|$)/i.test(uri);
}

function intArg(node: Node | undefined, src: string): number {
  if (node?.kind === 'Literal' && node.type === 'int') {
    const parsed = Number.parseInt(src.slice(node.start, node.end), 10);
    if (Number.isInteger(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return 0;
}

function plainString(node: Node | undefined, src: string): string | undefined {
  if (node?.kind !== 'Literal' || node.type !== 'string' || node.parts) {
    return undefined;
  }
  const value = foldLiteral('string', src.slice(node.start, node.end))?.value;
  return typeof value === 'string' ? value : undefined;
}

/** Extracts `override(...)` return-type rules from a parsed `.phpstorm.meta.php` file. */
export function metaOverrides(
  program: Program,
  src: string,
  resolveClass: (name: string, offset: number) => string,
): MetaOverride[] {
  const out: MetaOverride[] = [];
  walk(program, (node) => {
    if (node.kind !== 'Call' || node.callee.kind !== 'Name' || !/^\\?(?:PHPSTORM_META\\)?override$/i.test(node.callee.name)) {
      return true;
    }
    const target = node.args[0]?.value;
    const rule = node.args[1]?.value;
    if (target?.kind !== 'Call' || rule?.kind !== 'Call' || rule.callee.kind !== 'Name') {
      return false;
    }
    let callee: string | undefined;
    if (target.callee.kind === 'Static' && target.callee.class.kind === 'Name' && target.callee.member.kind === 'Ident') {
      const cls = resolveClass(target.callee.class.name, target.callee.class.start).replace(/^\\/, '');
      callee = `${cls}::${target.callee.member.name}`.toLowerCase();
    } else if (target.callee.kind === 'Name') {
      callee = target.callee.name.replace(/^\\/, '').toLowerCase();
    }
    if (!callee) {
      return false;
    }
    const targetArg = intArg(target.args[0]?.value, src);
    const ruleName = rule.callee.name.replace(/^\\?(?:PHPSTORM_META\\)?/i, '').toLowerCase();
    if (ruleName === 'type') {
      out.push({ callee, arg: intArg(rule.args[0]?.value, src), kind: 'type' });
    } else if (ruleName === 'elementtype') {
      out.push({ callee, arg: intArg(rule.args[0]?.value, src), kind: 'elementType' });
    } else if (ruleName === 'map' && rule.args[0]?.value?.kind === 'Array') {
      const map: Record<string, string> = {};
      for (const item of rule.args[0].value.items) {
        const key = plainString(item.key, src);
        if (key === undefined) {
          continue;
        }
        const val = item.value;
        if (val.kind === 'Static' && val.class.kind === 'Name' && val.member.kind === 'Ident' && val.member.name.toLowerCase() === 'class') {
          map[key] = `\\${resolveClass(val.class.name, val.class.start).replace(/^\\/, '')}`;
        } else {
          const text = plainString(val, src);
          if (text !== undefined && text !== '') {
            map[key] = text;
          }
        }
      }
      if (Object.keys(map).length > 0) {
        out.push({ callee, arg: targetArg, kind: 'map', map });
      }
    }
    return false;
  });
  return out;
}

/** Whether `call` sits as the first argument of a `.phpstorm.meta.php` directive (`override`, `expectedArguments`, `expectedReturnValues`). */
export function isMetaOverrideTarget(ancestors: readonly Node[], call: Call): boolean {
  const arg = ancestors[ancestors.length - 1];
  const outer = ancestors[ancestors.length - 2];
  return arg?.kind === 'Arg' && arg.value === call && outer?.kind === 'Call' && outer.args[0] === arg
    && outer.callee.kind === 'Name' && /^\\?(?:PHPSTORM_META\\)?(override|expectedArguments|expectedReturnValues)$/i.test(outer.callee.name);
}
