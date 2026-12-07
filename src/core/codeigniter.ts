/**
 * CodeIgniter 3: the models and libraries a class loads with `$this->load`,
 * which it then has as properties, named as CodeIgniter's loader names them.
 */
import { walk, type ClassDecl, type Node } from './ast';
import { foldLiteral } from './fold';

/** One model or library loaded: the property it gives, and the class the file declares. */
export interface Load {
  kind: 'model' | 'library';
  /** The property the object is put in: the alias given, else the file's name, in lower case for a library. */
  property: string;
  /** The class's name as CodeIgniter makes it: the file's name with its first letter in upper case. */
  cls: string;
  /** The name as written, inside its quotes. */
  start: number;
  end: number;
}

/** Libraries the loader puts under another name than their own. */
const VARMAP: Record<string, string> = { unit_test: 'unit', user_agent: 'agent' };

/**
 * The loads in a class's methods, in source order: `model('blog/post_model', 'posts')`, `library('email', $config,
 * 'mailer')`, and either given an array, `model(['users', 'post_model' => 'posts'])`. A name given as anything but a
 * plain string is the code's to work out as it runs, and left out.
 */
export function loadCalls(node: ClassDecl, src: string): Load[] {
  const out: Load[] = [];
  const literal = (value: Node | undefined): string | undefined => {
    const text = value?.kind === 'Literal' && value.type === 'string' && !value.parts ? foldLiteral('string', src.slice(value.start, value.end))?.value : undefined;
    return typeof text === 'string' && /^[\w/]+$/.test(text) ? text : undefined;
  };
  const isNull = (value: Node | undefined): boolean => value?.kind === 'Literal' && /^null$/i.test(src.slice(value.start, value.end));
  const add = (kind: Load['kind'], name: Node | undefined, alias: Node | undefined): void => {
    const path = literal(name);
    const given = alias && !isNull(alias) ? alias : undefined;
    const named = given && literal(given);
    if (!path || (given && !named)) {
      return;
    }
    const file = path.slice(path.lastIndexOf('/') + 1);
    // A model goes in a property named as written; a library in one named in lower case, or the loader's own name for it.
    const property = named ?? (kind === 'model' ? file : VARMAP[file.toLowerCase()] ?? file.toLowerCase());
    out.push({ kind, property, cls: file.charAt(0).toUpperCase() + file.slice(1), start: name!.start + 1, end: name!.end - 1 });
  };
  walk(node, (call) => {
    if (call.kind !== 'Call' || call.callee.kind !== 'Member' || call.callee.name.kind !== 'Ident' || !/^(model|library)$/i.test(call.callee.name.name)) {
      return true;
    }
    const loader = call.callee.object;
    if (loader.kind !== 'Member' || loader.name.kind !== 'Ident' || loader.name.name !== 'load' || loader.object.kind !== 'Variable' || loader.object.name !== '$this') {
      return true;
    }
    const kind = call.callee.name.name.toLowerCase() as Load['kind'];
    const [first, second, third] = call.args.map((arg) => arg.value);
    if (first?.kind === 'Array') {
      // An item with a key loads the key under the name its value gives.
      first.items.forEach((item) => (item.key ? add(kind, item.key, item.value) : add(kind, item.value, undefined)));
    } else {
      // A model's alias is its second argument; a library's is its third, the second being its settings.
      add(kind, first, kind === 'model' ? second : third);
    }
    return true;
  });
  return out;
}
