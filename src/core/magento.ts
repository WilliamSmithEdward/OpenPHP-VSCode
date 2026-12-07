/**
 * Magento's classes that no PHP file declares: those it generates the first time the code asks for one, and the
 * virtual types a module's di.xml names.
 */
import type { FileInfo, Sym } from './symbols';

/** The generator every generated kind extends: a project that has it is Magento, or a module for it. */
export const MAGENTO_GENERATOR = 'Magento\\Framework\\Code\\Generator\\EntityAbstract';

/**
 * What Magento writes after a class's name for a class it generates: `ProductFactory`, `Session\Proxy`,
 * `ProductExtensionInterface`. The first three are understood, by `generatedClass`; the rest are only known to exist.
 */
const ENDINGS = ['Factory', '\\Proxy', '\\Interceptor', '\\Logger', '\\ProxyDeferred', 'ExtensionInterface', 'Extension', 'SearchResults', 'Mapper', 'Persistor', 'Converter', 'Repository', 'Remote'];

/** Looks a class up among those files declare. */
type Declared = (fqn: string) => Sym | undefined;

/**
 * Whether Magento generates the class `fqn`: its name is a declared class's, or that class's interface's, and one
 * of the endings. A factory is generated for a generated class too: `ProductExtensionInterfaceFactory`.
 */
export function magentoGenerates(declared: Declared, fqn: string, nested = false): boolean {
  if (!nested && !declared(MAGENTO_GENERATOR)) {
    return false;
  }
  return ENDINGS.some((ending) => {
    const from = fqn.endsWith(ending) ? fqn.slice(0, -ending.length) : '';
    return from !== '' && !from.endsWith('\\') && (declared(from) !== undefined || declared(`${from}Interface`) !== undefined
      || (!nested && ending === 'Factory' && magentoGenerates(declared, from, true)));
  });
}

/**
 * The class Magento generates under the name `fqn`, as far as its shape is fixed: a factory, whose `create()` makes
 * the class it is named after, and a proxy or an interceptor, which is that class to whoever uses it. It stands
 * where the class it comes from is declared, since that is the only place to go to. Undefined for any other name.
 */
export function generatedClass(declared: Declared, fqn: string): Sym | undefined {
  const ending = /(Factory|\\Proxy|\\Interceptor)$/i.exec(fqn)?.[1];
  const from = ending && declared(fqn.slice(0, -ending.length));
  if (!from || !from.members || !declared(MAGENTO_GENERATOR)) {
    return undefined;
  }
  const at = { uri: from.uri, start: from.start, end: from.end, nameStart: from.nameStart, nameEnd: from.nameEnd };
  const made: Sym = { ...at, kind: 'class', name: fqn.slice(fqn.lastIndexOf('\\') + 1), fqn, modifiers: [], members: [], generated: true };
  if (ending.toLowerCase() === 'factory') {
    made.summary = `Magento generates this factory. It makes ${from.name} objects.`;
    made.members!.push({
      ...at, kind: 'method', name: 'create', fqn: `${fqn}::create`, container: fqn, modifiers: ['public'], generated: true,
      summary: `Creates a ${from.name} with the given constructor arguments, by name.`,
      params: [{ name: '$data', type: 'array', declared: 'array', default: '[]', variadic: false, byRef: false }],
      type: `\\${from.fqn}`,
    });
  } else {
    made.summary = `Magento generates this class. It stands in for ${from.name}.`;
    made[from.kind === 'interface' ? 'implements' : 'extends'] = [from.fqn];
  }
  return made;
}

/**
 * The virtual types a di.xml declares, as the classes they are to the code: `<virtualType name="A" type="B">` is
 * a `B` that the object manager builds with other arguments, so `A` has everything `B` has. Each stands at its
 * name in the file. One without a type says too little to be a class.
 */
export function virtualTypes(uri: string, xml: string): FileInfo {
  const info: FileInfo = { uri, symbols: [], contexts: [{ start: 0, namespace: '', uses: { class: new Map(), function: new Map(), const: new Map() }, insertAt: 0, hasUses: false }], byStart: new Map(), keys: [] };
  // A comment may hold a tag that was switched off.
  const live = xml.replace(/<!--[^]*?-->/g, (comment) => ' '.repeat(comment.length));
  for (const tag of live.matchAll(/<virtualType\b[^>]*>/g)) {
    const attribute = (wanted: string): { value: string; start: number } | undefined => {
      const found = new RegExp(`\\s${wanted}\\s*=\\s*(["'])\\\\?([A-Za-z_][\\w\\\\]*)\\1`).exec(tag[0]);
      return found ? { value: found[2], start: tag.index + found.index + found[0].length - 1 - found[2].length } : undefined;
    };
    const name = attribute('name');
    const type = attribute('type');
    if (!name || !type || info.symbols.some((sym) => sym.fqn.toLowerCase() === name.value.toLowerCase())) {
      continue;
    }
    const short = name.value.slice(name.value.lastIndexOf('\\') + 1);
    const end = name.start + name.value.length;
    const made: Sym = {
      kind: 'class', name: short, fqn: name.value, uri, start: tag.index, end: tag.index + tag[0].length, nameStart: end - short.length, nameEnd: end,
      modifiers: [], extends: [type.value], members: [], generated: true, summary: `A virtual type of ${type.value}, declared in di.xml.`,
    };
    info.symbols.push(made);
    info.byStart.set(made.nameStart, made);
  }
  return info;
}
