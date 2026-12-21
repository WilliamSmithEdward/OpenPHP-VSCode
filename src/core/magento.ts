/**
 * Magento's classes that no PHP file declares: those it generates the first time the code asks for one, and the
 * virtual types a module's di.xml names.
 */
import type { FileInfo, Sym } from './symbols';

/** The generator every generated kind extends: a project that has it is Magento, or a module for it. */
export const MAGENTO_GENERATOR = 'Magento\\Framework\\Code\\Generator\\EntityAbstract';

/**
 * What Magento writes after a class's name for a class it generates: `ProductFactory`, `Session\Proxy`,
 * `ProductExtensionInterface`. `generatedClass` understands the first three, and the extension classes where an
 * extension_attributes.xml says what they hold; the rest are only known to exist.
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
export function generatedClass(declared: Declared, fqn: string, attributes: Attributes = () => []): Sym | undefined {
  if (!declared(MAGENTO_GENERATOR)) {
    return undefined;
  }
  const extension = extensionClass(fqn, attributes);
  if (extension) {
    return extension;
  }
  const ending = /(Factory|\\Proxy|\\Interceptor|SearchResultsInterface|SearchResults)$/i.exec(fqn)?.[1];
  const named = ending && fqn.slice(0, -ending.length);
  const endingLower = ending?.toLowerCase();
  // A factory is generated for an extension interface too, which is itself generated.
  // SearchResults may be named after `Product` or `ProductInterface`.
  const from = named && (declared(named)
    ?? (endingLower === 'factory' ? extensionClass(named, attributes) : undefined)
    ?? ((endingLower === 'searchresults' || endingLower === 'searchresultsinterface') ? declared(`${named}Interface`) : undefined));
  if (!ending || !from || !from.members) {
    return undefined;
  }
  const at = { uri: from.uri, start: from.start, end: from.end, nameStart: from.nameStart, nameEnd: from.nameEnd };
  const isInterface = endingLower === 'searchresultsinterface';
  const made: Sym = { ...at, kind: isInterface ? 'interface' : 'class', name: fqn.slice(fqn.lastIndexOf('\\') + 1), fqn, modifiers: [], members: [], generated: true };
  if (endingLower === 'factory') {
    made.summary = `Magento generates this factory. It makes ${from.name} objects.`;
    made.members!.push({
      ...at, kind: 'method', name: 'create', fqn: `${fqn}::create`, container: fqn, modifiers: ['public'], generated: true,
      summary: `Creates a ${from.name} with the given constructor arguments, by name.`,
      params: [{ name: '$data', type: 'array', declared: 'array', default: '[]', variadic: false, byRef: false }],
      type: `\\${from.fqn}`,
    });
  } else if (endingLower === 'searchresults' || endingLower === 'searchresultsinterface') {
    made.summary = `Magento generates this search results ${isInterface ? 'interface' : 'class'} for ${from.name}.`;
    made.extends = [isInterface ? 'Magento\\Framework\\Api\\SearchResultsInterface' : 'Magento\\Framework\\Api\\SearchResults'];
    made.members!.push(
      { ...at, kind: 'method', name: 'getItems', fqn: `${fqn}::getItems`, container: fqn, modifiers: ['public'], generated: true, params: [], type: `\\${from.fqn}[]`, summary: `Gets the ${from.name} list.` },
      { ...at, kind: 'method', name: 'setItems', fqn: `${fqn}::setItems`, container: fqn, modifiers: ['public'], generated: true, params: [{ name: '$items', type: `\\${from.fqn}[]`, declared: 'array', variadic: false, byRef: false }], type: 'static', summary: `Sets the ${from.name} list.` },
    );
  } else {
    made.summary = `Magento generates this class. It stands in for ${from.name}.`;
    made[from.kind === 'interface' ? 'implements' : 'extends'] = [from.fqn];
  }
  return made;
}

/** One `<preference for type>` of a di.xml, binding an interface or base class to its concrete implementation. */
export interface MagentoPreference {
  for: string;
  type: string;
  uri: string;
  start: number;
  end: number;
}

/** One `<type name><plugin name type/></type>` of a di.xml, intercepting methods of `target` via `before*`/`after*`/`around*` on `plugin`. */
export interface MagentoPlugin {
  target: string;
  plugin: string;
  name: string;
  uri: string;
  start: number;
  end: number;
}

/** One `<attribute code type>` of an extension_attributes.xml, for the interface its `<extension_attributes for>` names. */
export interface ExtensionAttribute {
  for: string;
  code: string;
  /** The type as PHP code writes one: a class as `\Fully\Qualified`. */
  type: string;
  uri: string;
  /** Where the code is written. */
  start: number;
  end: number;
}

/** The attributes every extension_attributes.xml gives an interface. */
type Attributes = (of: string) => readonly ExtensionAttribute[];

const SCALARS: Record<string, string> = { boolean: 'bool', bool: 'bool', integer: 'int', int: 'int', float: 'float', double: 'float', string: 'string', array: 'array', mixed: 'mixed' };

/**
 * The extension attributes class or interface Magento generates for `ProductInterface`: `ProductExtensionInterface`
 * and the `ProductExtension` that implements it, with a getter and a setter for each attribute the modules'
 * extension_attributes.xml files give the interface. Each method stands at its attribute's code. Undefined when
 * the name is neither, or no file gives the interface an attribute.
 */
function extensionClass(fqn: string, attributes: Attributes): Sym | undefined {
  const ending = /(ExtensionInterface|Extension)$/.exec(fqn)?.[1];
  const of = ending && attributes(`${fqn.slice(0, -ending.length)}Interface`);
  if (!ending || !of || of.length === 0) {
    return undefined;
  }
  const [{ uri, start, end }] = of;
  const at = { uri, start, end, nameStart: start, nameEnd: end };
  const base = fqn.slice(0, -ending.length);
  const made: Sym = {
    ...at, kind: ending === 'Extension' ? 'class' : 'interface', name: fqn.slice(fqn.lastIndexOf('\\') + 1), fqn, modifiers: [], members: [], generated: true,
    summary: `Magento generates this from the extension attributes of ${of[0].for}.`,
    ...(ending === 'Extension' ? { implements: [`${base}ExtensionInterface`] } : {}),
  };
  const seen = new Set<string>();
  for (const attribute of of) {
    // `stock_item` is read with getStockItem() and written with setStockItem(), as Magento names them.
    const camel = attribute.code.replace(/(?:^|_)(\w)/g, (_, letter: string) => letter.toUpperCase());
    if (!/^\w+$/.test(camel) || seen.has(camel.toLowerCase())) {
      continue;
    }
    seen.add(camel.toLowerCase());
    const member = { uri: attribute.uri, start: attribute.start, end: attribute.end, nameStart: attribute.start, nameEnd: attribute.end, kind: 'method' as const, container: fqn, modifiers: ['public'], generated: true };
    const param = `$${camel[0].toLowerCase()}${camel.slice(1)}`;
    made.members!.push(
      { ...member, name: `get${camel}`, fqn: `${fqn}::get${camel}`, params: [], type: `${attribute.type}|null`, summary: `The extension attribute ${attribute.code}.` },
      { ...member, name: `set${camel}`, fqn: `${fqn}::set${camel}`, type: 'static', summary: `Sets the extension attribute ${attribute.code}.`,
        params: [{ name: param, type: attribute.type, variadic: false, byRef: false }] },
    );
  }
  return made;
}

/** The attributes an extension_attributes.xml gives interfaces. It declares no class itself. */
export function extensionAttributes(uri: string, xml: string): FileInfo {
  const info = emptyInfo(uri);
  info.extensions = [];
  const live = uncommented(xml);
  for (const block of live.matchAll(/<extension_attributes\b[^>]*\bfor\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)\1[^>]*>([\s\S]*?)(?:<\/extension_attributes>|$)/g)) {
    if (!block[0].endsWith('</extension_attributes>')) {
      continue;
    }
    const inner = block.index + block[0].indexOf(block[3], block[0].indexOf('>'));
    for (const tag of block[3].matchAll(/<attribute\b[^>]*>/g)) {
      const code = /\scode\s*=\s*(["'])(\w+)\1/.exec(tag[0]);
      const written = /\stype\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)((?:\[\])?)\1/.exec(tag[0]);
      if (code && written) {
        const start = inner + tag.index + code.index + code[0].length - 1 - code[2].length;
        const key = written[2].toLowerCase();
        const resolved = Object.hasOwn(SCALARS, key) ? SCALARS[key] : `\\${written[2]}`;
        info.extensions.push({ for: block[2], code: code[2], type: `${resolved}${written[3]}`, uri, start, end: start + code[2].length });
      }
    }
  }
  return info;
}

/** XML with its comments blanked, so offsets stay true: a comment may hold a tag that was switched off. */
// The opening is written `<!-{2}`: Semgrep's parser takes `<!--` in a pattern for the start of a comment.
const uncommented = (xml: string): string => xml.replace(/<!-{2}[\s\S]*?(?:-->|$)/g, (comment) => (comment.endsWith('-->') ? ' '.repeat(comment.length) : comment));

const emptyInfo = (uri: string): FileInfo => ({
  uri, symbols: [], contexts: [{ start: 0, namespace: '', uses: { class: new Map(), function: new Map(), const: new Map() }, insertAt: 0, hasUses: false }], byStart: new Map(), keys: [],
});

/** The active `<event name><observer instance/></event>` registrations in a Magento `events.xml`. */
export function eventsXml(uri: string, xml: string): FileInfo {
  const info = emptyInfo(uri);
  const live = uncommented(xml);
  for (const block of live.matchAll(/<event\b[^>]*\bname\s*=\s*(["'])([^"'\s]+)\1[^>]*>([\s\S]*?)(?:<\/event>|$)/g)) {
    if (!block[0].endsWith('</event>')) {
      continue;
    }
    const eventName = block[2];
    const inner = block.index + block[0].indexOf(block[3], block[0].indexOf('>'));
    for (const tag of block[3].matchAll(/<observer\b[^>]*>/g)) {
      if (/\sdisabled\s*=\s*(["'])true\1/i.test(tag[0])) {
        continue;
      }
      const instance = /\sinstance\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)\1/.exec(tag[0]);
      if (instance) {
        const start = inner + tag.index + instance.index + instance[0].length - 1 - instance[2].length;
        info.keys.push({ kind: 'event', name: eventName, start, end: start + instance[2].length, declares: false, target: instance[2] });
      }
    }
  }
  return info;
}

/** Whether a file is one of Magento's that the index reads beside PHP, and what it holds. */
export function magentoXml(uri: string, xml: string): FileInfo | undefined {
  return /\/di\.xml$/i.test(uri) ? virtualTypes(uri, xml)
    : /\/extension_attributes\.xml$/i.test(uri) ? extensionAttributes(uri, xml)
      : /\/events\.xml$/i.test(uri) ? eventsXml(uri, xml) : undefined;
}

/**
 * Reads a Magento `di.xml`:
 * - `<virtualType name="A" type="B">`: declares a generated class `A` extending `B`.
 * - `<preference for="I" type="C">`: binds interface/class `I` to implementation `C`.
 * - `<type name="T"><plugin name="p" type="P"/></type>`: links interceptor plugin `P` to target `T` (unless disabled).
 */
const DI_ATTR_PATTERNS: Record<'name' | 'type' | 'for', RegExp> = {
  name: /\sname\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)\1/,
  type: /\stype\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)\1/,
  for: /\sfor\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)\1/,
};

export function virtualTypes(uri: string, xml: string): FileInfo {
  const info = emptyInfo(uri);
  const live = uncommented(xml);
  const attrOf = (tag: string, offset: number, wanted: 'name' | 'type' | 'for'): { value: string; start: number } | undefined => {
    const found = DI_ATTR_PATTERNS[wanted].exec(tag);
    return found ? { value: found[2], start: offset + found.index + found[0].length - 1 - found[2].length } : undefined;
  };
  for (const tag of live.matchAll(/<virtualType\b[^>]*>/g)) {
    const name = attrOf(tag[0], tag.index, 'name');
    const type = attrOf(tag[0], tag.index, 'type');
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
  const preferences: MagentoPreference[] = [];
  for (const tag of live.matchAll(/<preference\b[^>]*>/g)) {
    const target = attrOf(tag[0], tag.index, 'for');
    const type = attrOf(tag[0], tag.index, 'type');
    if (target && type) {
      preferences.push({ for: target.value, type: type.value, uri, start: type.start, end: type.start + type.value.length });
    }
  }
  if (preferences.length > 0) {
    info.preferences = preferences;
  }
  const plugins: MagentoPlugin[] = [];
  for (const block of live.matchAll(/<type\b[^>]*\bname\s*=\s*(["'])\\?([A-Za-z_][\w\\]*)\1[^>]*>([\s\S]*?)(?:<\/type>|$)/g)) {
    if (!block[0].endsWith('</type>')) {
      continue;
    }
    const target = block[2];
    const inner = block.index + block[0].indexOf(block[3], block[0].indexOf('>'));
    for (const tag of block[3].matchAll(/<plugin\b[^>]*>/g)) {
      if (/\sdisabled\s*=\s*(["'])true\1/i.test(tag[0])) {
        continue;
      }
      const type = attrOf(tag[0], inner + tag.index, 'type');
      const name = /\sname\s*=\s*(["'])([^"']+)\1/.exec(tag[0])?.[2] ?? '';
      if (type) {
        plugins.push({ target, plugin: type.value, name, uri, start: type.start, end: type.start + type.value.length });
      }
    }
  }
  if (plugins.length > 0) {
    info.plugins = plugins;
  }
  return info;
}
