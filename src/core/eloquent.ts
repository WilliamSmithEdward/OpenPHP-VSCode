/**
 * Laravel's Eloquent: the columns a project's migrations give each table, and
 * the table and casts a model reads them through, so that a model has its
 * columns as properties.
 */
import { walk, type Arg, type FunctionDecl, type Node, type Program } from './ast';
import { foldLiteral } from './fold';

/** The class every model extends, in lower case. */
export const MODEL = 'illuminate\\database\\eloquent\\model';
const CARBON = '\\Illuminate\\Support\\Carbon';

/** A column a migration adds to a table or drops from it, at the name as written. */
export interface ColumnEvent {
  table: string;
  name: string;
  start: number;
  end: number;
  drop?: boolean;
  /** What the attribute holds when the model does not cast it, where that is certain. */
  type?: string;
  nullable?: boolean;
}

/**
 * The column methods of Laravel's `Blueprint`, by name, with the type the attribute holds. A column whose value
 * depends on the database driver (a boolean is 0 or 1 on one and true on another, a decimal is a string) has none.
 */
const COLUMNS = new Map<string, string | undefined>([
  ...['string', 'char', 'text', 'tinyText', 'mediumText', 'longText', 'uuid', 'ulid', 'ipAddress', 'macAddress', 'enum', 'set', 'binary']
    .map((name) => [name, 'string'] as const),
  ...['increments', 'tinyIncrements', 'smallIncrements', 'mediumIncrements', 'bigIncrements', 'integer', 'tinyInteger', 'smallInteger',
    'mediumInteger', 'bigInteger', 'unsignedInteger', 'unsignedTinyInteger', 'unsignedSmallInteger', 'unsignedMediumInteger',
    'unsignedBigInteger', 'foreignId', 'year'].map((name) => [name, 'int'] as const),
  ...['boolean', 'float', 'double', 'decimal', 'unsignedDecimal', 'json', 'jsonb', 'date', 'dateTime', 'dateTimeTz', 'time', 'timeTz',
    'timestamp', 'timestampTz', 'geometry', 'geography', 'vector', 'foreignUuid', 'foreignUlid'].map((name) => [name, undefined] as const),
]);

/** Methods that add columns of their own naming. */
const FIXED: Record<string, { name: string; type?: string; nullable?: boolean }[]> = {
  id: [{ name: 'id', type: 'int' }],
  timestamps: [{ name: 'created_at', type: CARBON, nullable: true }, { name: 'updated_at', type: CARBON, nullable: true }],
  timestampsTz: [{ name: 'created_at', type: CARBON, nullable: true }, { name: 'updated_at', type: CARBON, nullable: true }],
  nullableTimestamps: [{ name: 'created_at', type: CARBON, nullable: true }, { name: 'updated_at', type: CARBON, nullable: true }],
  softDeletes: [{ name: 'deleted_at', type: CARBON, nullable: true }],
  softDeletesTz: [{ name: 'deleted_at', type: CARBON, nullable: true }],
  rememberToken: [{ name: 'remember_token', type: 'string', nullable: true }],
};
/** Methods that drop columns of their own naming. */
const DROPS: Record<string, string[]> = {
  dropTimestamps: ['created_at', 'updated_at'], dropTimestampsTz: ['created_at', 'updated_at'],
  dropSoftDeletes: ['deleted_at'], dropSoftDeletesTz: ['deleted_at'], dropRememberToken: ['remember_token'],
};

/** A plain string argument's text and where it is, inside the quotes. */
function text(node: Node | undefined, src: string): { value: string; start: number; end: number } | undefined {
  if (node?.kind !== 'Literal' || node.type !== 'string' || node.parts) {
    return undefined;
  }
  const value = foldLiteral('string', src.slice(node.start, node.end))?.value;
  return typeof value === 'string' && /^\w+$/.test(value) ? { value, start: node.start + 1, end: node.end - 1 } : undefined;
}

/** `user_id` for `foreignIdFor(User::class)`: the class's short name in snake case. */
const snake = (name: string): string => name.replace(/([a-z\d])([A-Z])/g, '$1_$2').toLowerCase();

/**
 * The columns `Schema::create()` and `Schema::table()` add and drop, in source order: each call on the closure's
 * Blueprint parameter, with `->nullable()` after it read too. A table or column not named by a plain string is left out.
 */
export function schemaColumns(program: Program, src: string): ColumnEvent[] {
  const out: ColumnEvent[] = [];
  walk(program, (node) => {
    if (node.kind !== 'Call' || node.callee.kind !== 'Static' || node.callee.member.kind !== 'Ident'
      || !/^(create|table)$/.test(node.callee.member.name) || node.callee.class.kind !== 'Name' || !/(^|\\)Schema$/.test(node.callee.class.name)) {
      return true;
    }
    const table = text(node.args[0]?.value, src)?.value;
    const body = node.args[1]?.value;
    const blueprint = body?.kind === 'Function' ? body.params[0]?.name.name : undefined;
    if (table && blueprint) {
      columnsOf(body as FunctionDecl, blueprint, table, src, out);
    }
    return false;
  });
  return out;
}

function columnsOf(body: FunctionDecl, blueprint: string, table: string, src: string, out: ColumnEvent[]): void {
  const seen = new Set<Node>();
  walk(body, (node) => {
    if (node.kind !== 'Call' || seen.has(node)) {
      return true;
    }
    // The calls of a chain, outermost first, down to the one on the Blueprint: `$table->string('a')->nullable()`.
    const chain: { name: string; args: Arg[] }[] = [];
    let at: Node = node;
    while (at.kind === 'Call' && at.callee.kind === 'Member' && at.callee.name.kind === 'Ident') {
      seen.add(at);
      chain.unshift({ name: at.callee.name.name, args: at.args });
      at = at.callee.object;
    }
    if (at.kind !== 'Variable' || at.name !== blueprint || chain.length === 0) {
      return true;
    }
    const [column, ...after] = chain;
    const nullable = after.some((call) => call.name === 'nullable' && !(call.args[0]?.value?.kind === 'Literal' && /^false$/i.test(src.slice(call.args[0].value.start, call.args[0].value.end))));
    const first = text(column.args[0]?.value, src);
    const add = (name: string, start: number, end: number, type?: string, isNullable = nullable): void => {
      out.push({ table, name, start, end, type, nullable: isNullable || undefined });
    };
    if (COLUMNS.has(column.name) && first) {
      add(first.value, first.start, first.end, COLUMNS.get(column.name));
    } else if (Object.hasOwn(FIXED, column.name)) {
      FIXED[column.name].forEach((fixed) => add(fixed.name, node.start, node.start, fixed.type, fixed.nullable ?? nullable));
    } else if (column.name === 'foreignIdFor') {
      const of = column.args[0]?.value;
      const named = of?.kind === 'Static' && of.class.kind === 'Name' ? of.class.name.slice(of.class.name.lastIndexOf('\\') + 1) : undefined;
      const given = text(column.args[1]?.value, src);
      if (given) {
        add(given.value, given.start, given.end, 'int');
      } else if (named) {
        add(`${snake(named)}_id`, of!.start, of!.end, 'int');
      }
    } else if (/^(nullable|uuid|ulid)?(morphs|Morphs)$/.test(column.name) && first) {
      add(`${first.value}_id`, first.start, first.end, undefined, nullable || column.name.startsWith('nullable'));
      add(`${first.value}_type`, first.start, first.end, 'string', nullable || column.name.startsWith('nullable'));
    } else if (column.name === 'renameColumn' && first) {
      const to = text(column.args[1]?.value, src);
      out.push({ table, name: first.value, start: first.start, end: first.end, drop: true });
      if (to) {
        add(to.value, to.start, to.end);
      }
    } else if (column.name === 'dropColumn') {
      // `dropColumn('a', 'b')` and `dropColumn(['a', 'b'])` both drop two.
      const values = column.args.flatMap((arg) => (arg.value?.kind === 'Array' ? arg.value.items.map((item) => item.value) : [arg.value]));
      values.map((value) => text(value, src)).forEach((dropped) => dropped && out.push({ table, name: dropped.value, start: dropped.start, end: dropped.end, drop: true }));
    } else if (Object.hasOwn(DROPS, column.name)) {
      DROPS[column.name].forEach((name) => out.push({ table, name, start: node.start, end: node.start, drop: true }));
    }
    return true;
  });
}

/** The table a model reads when it names none: its short name in snake case, the last word made plural. */
export function modelTable(className: string): string {
  const name = snake(className);
  return /[^aeiou]y$/.test(name) ? `${name.slice(0, -1)}ies` : /(s|x|z|ch|sh)$/.test(name) ? `${name}es` : `${name}s`;
}

/**
 * The type an attribute has under a cast as `$casts` writes it: `'boolean'`, `'datetime:Y-m-d'`. A class (written
 * `\Fully\Qualified`) is the attribute's type only when it is an enum, which the caller knows and this does not.
 */
const CAST_TYPES: Record<string, string> = {
  bool: 'bool', boolean: 'bool', int: 'int', integer: 'int', timestamp: 'int', float: 'float', double: 'float', real: 'float',
  string: 'string', decimal: 'string', array: 'array', json: 'array', object: '\\stdClass', collection: '\\Illuminate\\Support\\Collection',
  date: CARBON, datetime: CARBON, custom_datetime: CARBON, immutable_date: '\\Carbon\\CarbonImmutable', immutable_datetime: '\\Carbon\\CarbonImmutable',
};

export function castType(cast: string): string | undefined {
  const kind = cast.split(':')[0].toLowerCase();
  return Object.hasOwn(CAST_TYPES, kind) ? CAST_TYPES[kind] : undefined;
}
