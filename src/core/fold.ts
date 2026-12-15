/**
 * The values PHP works out while it compiles: what a literal holds and what
 * an operator makes of two of them, as PHP 8 on a 64-bit machine does it.
 * Every answer here was compared with `php -l` on a typed constant, which
 * refuses a value of the wrong type. Where PHP leaves the work for when the
 * code runs (a division by zero, a shift by a negative number) or the value
 * is not followed here (a float as text, a numeric string), there is no
 * answer, and no answer means nothing is said.
 */

export type FoldedType = 'int' | 'float' | 'string' | 'bool' | 'null' | 'array';

/** A value's type, and the value where it is known: an array's is how many items it has. */
export interface Folded {
  type: FoldedType;
  value?: bigint | number | string | boolean;
  /** An array's items by key, where every key is known. */
  items?: Map<string, Folded>;
}

const MAX = 2n ** 63n - 1n;
const MIN = -(2n ** 63n);
const COMPARISONS = new Set(['==', '!=', '<>', '===', '!==', '<', '>', '<=', '>=']);

/** An integer result, which is a float once it is past what an integer holds. */
const whole = (value: bigint): Folded => (value >= MIN && value <= MAX ? { type: 'int', value } : { type: 'float', value: Number(value) });
const float = (value: number | undefined): Folded => ({ type: 'float', value });

/** What a literal holds. `text` is the literal as written. */
export function foldLiteral(type: 'int' | 'float' | 'string' | 'bool' | 'null', text: string): Folded | undefined {
  switch (type) {
    case 'bool':
      return { type, value: text.toLowerCase().endsWith('true') };
    case 'null':
      return { type };
    case 'int': {
      const digits = text.replace(/_/g, '');
      try {
        return whole(BigInt(/^0\d/.test(digits) ? `0o${digits.slice(1)}` : digits));
      } catch {
        return undefined;
      }
    }
    case 'float': {
      const value = Number(text.replace(/_/g, ''));
      return Number.isNaN(value) ? undefined : float(value);
    }
    case 'string':
      // A string in backquotes is a command.
      return text.startsWith('`') ? undefined : { type, value: unquote(text) };
  }
}

/** The value of a built-in constant from the text of its declaration in the stubs, which is a literal or `-9223372036854775807-1`. */
export function foldText(text: string): Folded | undefined {
  const sum = /^(-?\d+)(?:-(\d+))?$/.exec(text);
  if (sum) {
    return whole(BigInt(sum[1]) - BigInt(sum[2] ?? 0));
  }
  if (/^-?\d[\d.]*(?:e[-+]?\d+)?$/i.test(text)) {
    return float(Number(text));
  }
  if (/^(?:true|false)$/i.test(text)) {
    return { type: 'bool', value: text.toLowerCase() === 'true' };
  }
  return /^null$/i.test(text) ? { type: 'null' } : /^['"]/.test(text) ? { type: 'string', value: unquote(text) } : undefined;
}

const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '\r', v: '\v', e: '\x1b', f: '\f', '\\': '\\', $: '$', '"': '"' };

/**
 * The bytes a quoted string holds, one character a byte. Only a string written in ASCII is followed, so that each
 * character written is one byte, and only one with no variable in it.
 */
function unquote(text: string): string | undefined {
  if (!/^[\x00-\x7f]*$/.test(text) || text.length < 2 || text[0] !== text[text.length - 1]) {
    return undefined;
  }
  const body = text.slice(1, -1);
  if (text[0] === "'") {
    return /^(?:[^'\\]|\\[\s\S])*$/.test(body) ? body.replace(/\\([\\'])/g, '$1') : undefined;
  }
  // A variable in it makes it no literal: the parser keeps such a string's parts, and this is not asked about it.
  if (text[0] !== '"') {
    return undefined;
  }
  let out = '';
  for (let i = 0; i < body.length; i++) {
    if (body[i] !== '\\' || i + 1 === body.length) {
      out += body[i];
      continue;
    }
    const next = body[i + 1];
    if (Object.hasOwn(ESCAPES, next)) {
      out += ESCAPES[next];
      i++;
      continue;
    }
    const octalRe = /[0-7]{1,3}/y;
    octalRe.lastIndex = i + 1;
    const octal = octalRe.exec(body);
    if (octal) {
      // Past 0377 the value wraps to a byte, as PHP does.
      out += String.fromCharCode(parseInt(octal[0], 8) & 0xff);
      i += octal[0].length;
      continue;
    }
    const hexRe = /x([0-9A-Fa-f]{1,2})/y;
    hexRe.lastIndex = i + 1;
    const hex = hexRe.exec(body);
    if (hex) {
      out += String.fromCharCode(parseInt(hex[1], 16));
      i += hex[0].length;
      continue;
    }
    const unicodeRe = /u\{([0-9A-Fa-f]+)\}/y;
    unicodeRe.lastIndex = i + 1;
    const unicode = unicodeRe.exec(body);
    if (unicode) {
      const point = parseInt(unicode[1], 16);
      if (point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) {
        return undefined;
      }
      // The code point as UTF-8, a byte a character.
      out += [...new TextEncoder().encode(String.fromCodePoint(point))].map((byte) => String.fromCharCode(byte)).join('');
      i += unicode[0].length;
    } else {
      // Any other backslash stays as it is written.
      out += '\\';
    }
  }
  return out;
}

/**
 * A scalar as `var_dump` prints it: `int(31)`, `float(1.0E+25)`, `bool(true)`, `NULL`, and a string, whose characters
 * here are bytes, as `string(5) "admin"`. A float has the fewest digits that read back as the same number, and PHP's
 * exponent form once it would need more than 17 digits before the point or 4 zeros after it.
 */
export function dumped(of: Folded): string | undefined {
  switch (of.type) {
    case 'int':
      return of.value === undefined ? undefined : `int(${of.value})`;
    case 'bool':
      return of.value === undefined ? undefined : `bool(${of.value})`;
    case 'null':
      return 'NULL';
    case 'string':
      return typeof of.value === 'string' ? `string(${of.value.length}) "${of.value}"` : undefined;
    case 'float': {
      const value = of.value;
      if (typeof value !== 'number') {
        return undefined;
      }
      if (!Number.isFinite(value) || value === 0) {
        return `float(${Number.isNaN(value) ? 'NAN' : value === Infinity ? 'INF' : value === -Infinity ? '-INF' : Object.is(value, -0) ? '-0' : '0'})`;
      }
      const [mantissa, power] = Math.abs(value).toExponential().split('e');
      const digits = mantissa.replace('.', '');
      const exponent = Number(power);
      const sign = value < 0 ? '-' : '';
      if (exponent < -4 || exponent >= 17) {
        return `float(${sign}${digits[0]}.${digits.slice(1) || '0'}E${exponent < 0 ? '-' : '+'}${Math.abs(exponent)})`;
      }
      const whole = exponent < 0 ? `0.${'0'.repeat(-exponent - 1)}${digits}` : digits.padEnd(exponent + 1, '0');
      return `float(${sign}${exponent < 0 ? whole : `${whole.slice(0, exponent + 1)}${digits.length > exponent + 1 ? `.${digits.slice(exponent + 1)}` : ''}`})`;
    }
    default:
      return undefined;
  }
}

/** Whether a value counts as true, where the value is known. */
export function truthy(of: Folded): boolean | undefined {
  switch (of.type) {
    case 'null':
      return false;
    case 'string':
      return of.value === undefined ? undefined : of.value !== '' && of.value !== '0';
    case 'int':
      return of.value === undefined ? undefined : of.value !== 0n;
    case 'bool':
      return of.value as boolean | undefined;
    default:
      return of.value === undefined ? undefined : of.value !== 0;
  }
}

/**
 * A value as the number arithmetic takes it for: a bool or null is an integer, and so is a string that spells one,
 * with white space around it or without. A string that only starts with a number is left for when the code runs.
 */
function numeric(of: Folded): { float: boolean; value?: bigint | number } | undefined {
  switch (of.type) {
    case 'string': {
      const text = typeof of.value === 'string' ? of.value.replace(/^[ \t\n\r\v\f]+|[ \t\n\r\v\f]+$/g, '') : '';
      const number = /^[+-]?\d+$/.test(text) ? whole(BigInt(text)) : /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ? float(Number(text)) : undefined;
      return number && { float: number.type === 'float', value: number.value as bigint | number };
    }
    case 'int':
      return { float: false, value: of.value as bigint | undefined };
    case 'float':
      return { float: true, value: of.value as number | undefined };
    case 'bool':
      return { float: false, value: of.value === undefined ? undefined : of.value ? 1n : 0n };
    case 'null':
      return { float: false, value: 0n };
    default:
      return undefined;
  }
}

/** A number as the integer `%`, `|` and `~` take it for, where it is known and an integer can hold it. */
function integer(of: { float: boolean; value?: bigint | number }): bigint | undefined {
  if (typeof of.value === 'bigint') {
    return of.value;
  }
  return of.value !== undefined && Number.isFinite(of.value) && Math.abs(of.value) < 2 ** 53 ? BigInt(Math.trunc(of.value)) : undefined;
}

export function foldUnary(op: string, operand: Folded): Folded | undefined {
  if (op === '!') {
    const truth = truthy(operand);
    return { type: 'bool', value: truth === undefined ? undefined : !truth };
  }
  if (op === '~' && operand.type === 'string') {
    return { type: 'string' };
  }
  const number = operand.type === 'array' ? undefined : numeric(operand);
  if (!number || (op !== '-' && op !== '+' && op !== '~')) {
    return undefined;
  }
  if (op === '~') {
    const value = integer(number);
    return operand.type !== 'int' && operand.type !== 'float' ? undefined : { type: 'int', value: value === undefined ? undefined : ~value };
  }
  if (number.float) {
    return float(number.value === undefined ? undefined : op === '-' ? -(number.value as number) : (number.value as number));
  }
  // Whether the result is still an integer depends on the value.
  return number.value === undefined ? undefined : whole(op === '-' ? -(number.value as bigint) : (number.value as bigint));
}

export function foldBinary(op: string, left: Folded, right: Folded): Folded | undefined {
  const word = op.toLowerCase();
  if (word === '&&' || word === '||' || word === 'and' || word === 'or' || word === 'xor') {
    const [a, b] = [truthy(left), truthy(right)];
    const value = word === 'xor' ? (a === undefined || b === undefined ? undefined : a !== b)
      : word === '&&' || word === 'and' ? (a === false || b === false ? false : a && b) : (a === true || b === true ? true : a === undefined ? undefined : b);
    return { type: 'bool', value };
  }
  if (COMPARISONS.has(op)) {
    return { type: 'bool', value: compare(op, left, right) };
  }
  if (left.type === 'array' || right.type === 'array') {
    return op === '+' && left.type === right.type ? { type: 'array' } : undefined;
  }
  if (op === '.') {
    const text = (of: Folded): string | undefined => (of.type === 'null' ? '' : of.type === 'bool' ? (of.value === undefined ? undefined : of.value ? '1' : '')
      : of.type === 'float' || of.value === undefined ? undefined : String(of.value));
    const [a, b] = [text(left), text(right)];
    return { type: 'string', value: a === undefined || b === undefined || a.length + b.length > 65536 ? undefined : a + b };
  }
  if (op === '<=>') {
    return { type: 'int' };
  }
  if ((op === '|' || op === '&' || op === '^') && left.type === 'string' && right.type === 'string') {
    return { type: 'string' };
  }
  const [a, b] = [numeric(left), numeric(right)];
  if (!a || !b) {
    return undefined;
  }
  const known = a.value !== undefined && b.value !== undefined;
  switch (op) {
    case '+': case '-': case '*': {
      if (a.float || b.float) {
        const [x, y] = [Number(a.value), Number(b.value)];
        return float(known ? (op === '+' ? x + y : op === '-' ? x - y : x * y) : undefined);
      }
      const [x, y] = [a.value as bigint, b.value as bigint];
      return known ? whole(op === '+' ? x + y : op === '-' ? x - y : x * y) : undefined;
    }
    case '/': {
      if (!known || Number(b.value) === 0) {
        return undefined;
      }
      if (!a.float && !b.float && (a.value as bigint) % (b.value as bigint) === 0n) {
        return whole((a.value as bigint) / (b.value as bigint));
      }
      return float(Number(a.value) / Number(b.value));
    }
    case '**': {
      if (!known) {
        return a.float || b.float ? float(undefined) : undefined;
      }
      const [x, y] = [a.value as bigint, b.value as bigint];
      if (a.float || b.float || y < 0n) {
        return float(Number(a.value) ** Number(b.value));
      }
      // A power that an integer cannot hold is not worked out to the last digit.
      return y > 64n && (x > 1n || x < -1n) ? float(Number(x) ** Number(y)) : whole(x ** y);
    }
    case '%': case '|': case '&': case '^': case '<<': case '>>': {
      const [x, y] = [integer(a), integer(b)];
      const numbers = (of: Folded): boolean => of.type === 'int' || of.type === 'float' || (op === '%' && of.type === 'string');
      if (!numbers(left) || !numbers(right) || y === undefined || (op === '%' && y === 0n) || ((op === '<<' || op === '>>') && y < 0n)) {
        return undefined;
      }
      if (x === undefined) {
        return { type: 'int' };
      }
      const value = op === '%' ? x % y : op === '|' ? x | y : op === '&' ? x & y : op === '^' ? x ^ y
        : op === '<<' ? (y >= 64n ? 0n : x << y) : y >= 64n ? (x < 0n ? -1n : 0n) : x >> y;
      return { type: 'int', value: BigInt.asIntN(64, value) };
    }
    default:
      return undefined;
  }
}

/** The answer of a comparison, where both values are known and of kinds that compare without surprises. */
function compare(op: string, left: Folded, right: Folded): boolean | undefined {
  const strict = op === '===' || op === '!==';
  if (strict && left.type !== right.type) {
    return op === '!==';
  }
  const number = (of: Folded): boolean => of.type === 'int' || of.type === 'float';
  const comparable = left.value !== undefined && right.value !== undefined
    && ((number(left) && number(right)) || (strict && left.type === right.type && left.type !== 'array'));
  if (left.type === 'null' && right.type === 'null') {
    return op === '==' || op === '===' || op === '<=' || op === '>=';
  }
  if (!comparable) {
    return undefined;
  }
  // An integer beside a float is compared as a float.
  const mixed = left.type !== right.type;
  const [a, b] = [left.value, right.value].map((value) => (mixed ? Number(value) : value)) as (bigint | number | string)[];
  switch (op) {
    case '==': case '===':
      // eslint-disable-next-line eqeqeq -- an integer and a float of one value are equal
      return a == b;
    case '!=': case '<>': case '!==':
      // eslint-disable-next-line eqeqeq
      return a != b;
    case '<':
      return a < b;
    case '>':
      return a > b;
    case '<=':
      return a <= b;
    default:
      return a >= b;
  }
}
