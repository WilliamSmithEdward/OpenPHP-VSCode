/**
 * The DBGp wire format, which Xdebug speaks: packets from the engine, commands
 * to it, the XML inside, and the mapping between the editor's file paths and
 * the engine's. Nothing here opens a socket; src/debugger.ts does.
 */

export interface Xml {
  name: string;
  attrs: Record<string, string>;
  children: Xml[];
  /** The element's own text, entities and CDATA resolved, child elements left out. */
  text: string;
}

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const unescape = (text: string): string => text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, entity: string) => {
  if (entity[0] !== '#') {
    return Object.hasOwn(ENTITIES, entity) ? ENTITIES[entity] : whole;
  }
  const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
  return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});

/**
 * Parses the XML an engine sends: one root element, attributes, text and
 * CDATA. It is not a general XML parser; it has no DTDs and no namespaces
 * beyond keeping a prefixed name whole. Throws when the text is not that.
 */
const XML_OPEN = /<([\w:.-]+)/y;
const XML_ATTR = /\s*([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
const XML_CLOSE = /\s*(\/?)>/y;

export function parseXml(src: string): Xml {
  let at = 0;
  const fail = (): never => {
    throw new Error(`Malformed XML at ${at}`);
  };
  const element = (depth = 0): Xml => {
    if (depth > 512) {
      fail();
    }
    XML_OPEN.lastIndex = at;
    const name = XML_OPEN.exec(src)?.[1] ?? fail();
    at = XML_OPEN.lastIndex;
    // Attribute names come off the wire: gathered as entries and made into own properties at once, so a name such as
    // `__proto__` is an attribute like any other and never reaches an object's prototype.
    const attrs: [string, string][] = [];
    for (;;) {
      XML_ATTR.lastIndex = at;
      const found = XML_ATTR.exec(src);
      if (!found) {
        break;
      }
      attrs.push([found[1], unescape(found[2] ?? found[3])]);
      at = XML_ATTR.lastIndex;
    }
    const node: Xml = { name, attrs: Object.fromEntries(attrs), children: [], text: '' };
    XML_CLOSE.lastIndex = at;
    const closed = XML_CLOSE.exec(src) ?? fail();
    at = XML_CLOSE.lastIndex;
    if (closed[1]) {
      return node;
    }
    for (;;) {
      if (src.startsWith('</', at)) {
        at = src.indexOf('>', at) + 1 || fail();
        return node;
      }
      if (src.startsWith('<![CDATA[', at)) {
        const end = src.indexOf(']]>', at);
        node.text += src.slice(at + 9, end < 0 ? fail() : end);
        at = end + 3;
      } else if (src.startsWith('<!--', at)) {
        const end = src.indexOf('-->', at + 4);
        at = end < 0 ? fail() : end + 3;
      } else if (src[at] === '<') {
        node.children.push(element(depth + 1));
      } else {
        const end = src.indexOf('<', at);
        node.text += unescape(src.slice(at, end < 0 ? fail() : end));
        at = end;
      }
    }
  };
  at = src.startsWith('<?xml') ? src.indexOf('?>') + 2 : 0;
  at = src.indexOf('<', at);
  return at < 0 ? fail() : element();
}

/**
 * What a DBGp proxy answers to `proxyinit` or `proxystop`: `<proxyinit
 * success="1" idekey="..." address="..." port="..."/>`, or `success="0"` with
 * an `<error><message>` in it. The XML may come framed as an engine's packet,
 * with its length and NULs around it. Undefined when it is not such an answer.
 */
export function proxyReply(text: string): { ok: boolean; message?: string; address?: string; port?: string } | undefined {
  const root = answerOf(text);
  if (!root || !/^proxy(init|stop)$/.test(root.name)) {
    return undefined;
  }
  return { ok: root.attrs.success === '1', message: errorText(root), address: root.attrs.address, port: root.attrs.port };
}

/**
 * What Xdebug's control socket answers a command such as `pause`:
 * `<ctrl-response><pause success="1">...</pause></ctrl-response>`, or an
 * error inside. Undefined when it is not such an answer.
 */
export function controlReply(text: string): { ok: boolean; message?: string } | undefined {
  const root = answerOf(text);
  const answer = root?.name === 'ctrl-response' ? root.children[0] : undefined;
  return answer && { ok: answer.attrs.success === '1', message: errorText(answer) ?? errorText(root!) };
}

/** The root element of a whole answer, with any framing around it; undefined while it is not all there. */
function answerOf(text: string): Xml | undefined {
  const start = text.indexOf('<');
  try {
    return start < 0 ? undefined : parseXml(text.slice(start).replace(/\0+$/, ''));
  } catch {
    return undefined;
  }
}

const errorText = (node: Xml): string | undefined => {
  const message = node.children.find((child) => child.name === 'error')?.children.find((child) => child.name === 'message');
  return message && textOf(message);
};

/** An element's text, decoded when the engine sent it as base64. */
export function textOf(node: Xml): string {
  return node.attrs.encoding === 'base64' ? Buffer.from(node.text, 'base64').toString('utf8') : node.text;
}

/** Cap buffered DBGp packet size to prevent unbounded memory growth from malformed streams. */
const MAX_PACKET_BYTES = 64 * 1024 * 1024;

/**
 * Splits the engine's byte stream into packets. Each one is its length in
 * decimal, a NUL, that many bytes of XML, and a NUL; a packet may arrive in
 * pieces or several at once.
 */
export class PacketReader {
  private chunks: Buffer[] = [];
  private total = 0;
  private needed = 0;

  push(chunk: Uint8Array): string[] {
    if (chunk.byteLength > 0) {
      this.chunks.push(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength));
      this.total += chunk.byteLength;
    }
    if (this.total > MAX_PACKET_BYTES) {
      this.chunks = [];
      this.total = 0;
      this.needed = 0;
      throw new Error('DBGp packet exceeds maximum size');
    }
    if (this.needed > 0 && this.total < this.needed) {
      return [];
    }
    if (this.total === 0) {
      return [];
    }
    const buf = this.chunks.length === 1 ? this.chunks[0] : Buffer.concat(this.chunks, this.total);
    const packets: string[] = [];
    let pos = 0;
    for (;;) {
      if (pos >= buf.length) {
        this.needed = 0;
        break;
      }
      const nul = buf.indexOf(0, pos);
      if (nul < 0) {
        if (buf.length - pos > 32) {
          this.chunks = [];
          this.total = 0;
          this.needed = 0;
          throw new Error('Malformed DBGp packet length');
        }
        this.needed = 0;
        break;
      }
      const length = Number(buf.toString('latin1', pos, nul));
      if (!Number.isInteger(length) || length < 0 || length > MAX_PACKET_BYTES) {
        this.chunks = [];
        this.total = 0;
        this.needed = 0;
        throw new Error('Malformed DBGp packet length');
      }
      const end = nul + 1 + length;
      if (buf.length <= end) {
        this.needed = end + 1 - pos;
        break;
      }
      packets.push(buf.toString('utf8', nul + 1, end));
      pos = end + 1;
      this.needed = 0;
    }
    const remaining = buf.length - pos;
    if (remaining === 0) {
      this.chunks = [];
      this.total = 0;
    } else {
      const tail = buf.subarray(pos);
      // Copy a small remainder so a large multi-chunk buffer is not pinned by a subarray view.
      this.chunks = [pos > 0 && remaining < 64 * 1024 && buf.byteLength > 256 * 1024 ? Buffer.from(tail) : tail];
      this.total = remaining;
    }
    return packets;
  }
}

/** One command as the engine reads it: `name -i id -k value ... -- base64(data)` and a NUL. */
export function encodeCommand(name: string, id: number, args: Record<string, string | number | undefined> = {}, data?: string): string {
  let text = `${name} -i ${id}`;
  for (const [flag, value] of Object.entries(args)) {
    if (value !== undefined) {
      const plain = String(value);
      text += ` -${flag} ${/^[^\s"\\]+$/.test(plain) ? plain : `"${plain.replace(/["\\]/g, '\\$&')}"`}`;
    }
  }
  return `${text}${data === undefined ? '' : ` -- ${Buffer.from(data, 'utf8').toString('base64')}`}\0`;
}

/** Engine folder to the editor's folder for the same files, as in a container mount. */
export type PathMappings = Record<string, string>;

const isWindows = (path: string): boolean => /^[A-Za-z]:[\\/]|^\\\\/.test(path);
const slashed = (path: string): string => path.replace(/\\/g, '/').replace(/\/+$/, '');

/** Moves `path` from under one folder to under another; the longest matching folder wins. */
function remap(path: string, pairs: [from: string, to: string][]): string | undefined {
  const plain = slashed(path);
  let best: [string, string] | undefined;
  for (const [from, to] of pairs) {
    const prefix = slashed(from);
    const same = isWindows(from) ? plain.toLowerCase().startsWith(prefix.toLowerCase()) : plain.startsWith(prefix);
    if (same && (plain.length === prefix.length || plain[prefix.length] === '/') && (!best || prefix.length > slashed(best[0]).length)) {
      best = [from, to];
    }
  }
  if (!best) {
    return undefined;
  }
  const moved = slashed(best[1]) + plain.slice(slashed(best[0]).length);
  return isWindows(best[1]) ? moved.replace(/\//g, '\\') : moved;
}

/** The engine's path of a file the editor has open. Unmapped paths are the same on both sides. */
export function toServerPath(local: string, mappings: PathMappings = {}): string {
  return remap(local, Object.entries(mappings).map(([server, mine]) => [mine, server])) ?? local;
}

/** The `file://` URI the engine knows a local file by. */
export function toServerUri(local: string, mappings: PathMappings = {}): string {
  const path = slashed(toServerPath(local, mappings));
  return `file://${path.startsWith('/') ? '' : '/'}${path.split('/').map((part, index) => (index === 0 && /^[A-Za-z]:$/.test(part) ? part : encodeURIComponent(part))).join('/')}`;
}

/** Whether two paths name one file: Windows paths are compared without case, either slash. */
export function samePath(a: string, b: string): boolean {
  return isWindows(a) && isWindows(b) ? slashed(a).toLowerCase() === slashed(b).toLowerCase() : a === b;
}

/**
 * A hit count as the editor writes it, `5`, `>= 5`, `> 4`, `== 5` or `% 5`, as the
 * engine takes it: break once the hits reach the value, on that hit only, or on
 * every multiple of it. Undefined for anything else.
 */
export function hitCondition(text: string): { h: number; o: '>=' | '==' | '%' } | undefined {
  const match = /^\s*(>=|>|==|=|%)?\s*(\d+)\s*$/.exec(text);
  if (!match) {
    return undefined;
  }
  const value = Number(match[2]);
  const op = match[1] ?? '>=';
  return op === '>' ? { h: value + 1, o: '>=' } : { h: value, o: op === '=' ? '==' : op as '>=' | '==' | '%' };
}

/** A logpoint's message with each `{expression}` replaced by its value, as `evaluate` gives it. */
export async function interpolate(message: string, evaluate: (expression: string) => Promise<string>): Promise<string> {
  const parts = message.split(/\{([^{}]+)\}/);
  const values = await Promise.all(parts.map((part, n) => (n % 2 === 1 ? evaluate(part) : Promise.resolve(part))));
  return values.join('');
}

/** The editor's path of a file the engine names by URI, or undefined when it is not a file (evaluated code). */
export function toLocalPath(uri: string, mappings: PathMappings = {}): string | undefined {
  if (!uri.startsWith('file://')) {
    return undefined;
  }
  let path: string;
  try {
    path = decodeURIComponent(uri.slice(7));
  } catch {
    return undefined;
  }
  // file:///C:/x is the Windows path C:/x; file://host/share is \\host\share.
  path = /^\/[A-Za-z]:/.test(path) ? path.slice(1) : path.startsWith('/') ? path : `//${path}`;
  return remap(path, Object.entries(mappings)) ?? (isWindows(path) || path.startsWith('//') ? path.replace(/\//g, '\\') : path);
}

/** A DBGp `<property>` as a debugger shows it. */
export interface Property {
  name: string;
  /** The expression that reaches this value again, when the engine gave one. */
  fullname?: string;
  type: string;
  value: string;
  /** How many children the value has, loaded or not. */
  childCount: number;
  children: Xml[];
}

export function describeProperty(node: Xml): Property {
  const type = node.attrs.type ?? 'unknown';
  const children = node.children.filter((child) => child.name === 'property');
  const childCount = node.attrs.children === '1' ? Number(node.attrs.numchildren ?? children.length) : 0;
  const text = textOf(node);
  const value = type === 'string' ? JSON.stringify(text)
    : type === 'bool' ? (text === '1' ? 'true' : 'false')
    : type === 'null' || type === 'uninitialized' ? type
    : type === 'array' ? `array(${childCount})`
    : type === 'object' ? node.attrs.classname ?? 'object'
    : text;
  return { name: node.attrs.name ?? '', fullname: node.attrs.fullname, type: type === 'object' ? node.attrs.classname ?? type : type, value, childCount, children };
}
