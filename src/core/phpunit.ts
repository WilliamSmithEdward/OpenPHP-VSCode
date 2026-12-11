/** PHPUnit and Pest as the test explorer needs them: which classes, methods and calls are tests, how to select them, and what a run reports. */
import { pathAt, type ClassDecl, type Expr, type FunctionDecl, type Stmt } from './ast';
import { parseXml, type Xml } from './dbgp';
import { foldLiteral } from './fold';
import type { Index } from './index';
import type { Doc } from './service';
import type { FileInfo, Sym } from './symbols';

const TEST_CASE = 'phpunit\\framework\\testcase';

/** The test classes a file declares: concrete classes under PHPUnit's TestCase. */
export function testClasses(index: Index, info: FileInfo): Sym[] {
  return info.symbols.filter((sym) => {
    if (sym.kind !== 'class' || sym.modifiers.includes('abstract') || !sym.extends?.length) {
      return false;
    }
    const hierarchy = index.hierarchy(sym.fqn);
    if (hierarchy.some((owner) => owner.fqn.toLowerCase() === TEST_CASE)) {
      return true;
    }
    // PHPUnit itself is often not indexed: it is a PHAR, or vendor is left out. Then the name decides.
    const known = new Set(hierarchy.map((owner) => owner.fqn.toLowerCase()));
    const complete = hierarchy.every((owner) => (owner.extends ?? []).every((name) => known.has(name.toLowerCase())));
    return !complete && /Test$/.test(sym.name);
  });
}

/** The test methods a test class declares: public, and named `test...`, tagged `@test` or marked `#[Test]`. */
export function testMethods(doc: Doc, cls: Sym): FunctionDecl[] {
  const node = pathAt(doc.program, cls.nameStart).findLast((candidate): candidate is ClassDecl => candidate.kind === 'Class');
  return (node?.members ?? []).filter((member): member is FunctionDecl =>
    member.kind === 'Function' && member.name !== undefined
    && !member.modifiers.some((modifier) => /^(private|protected|abstract|static)$/i.test(modifier))
    && (/^test/i.test(member.name.name) || /@test\b/.test(member.doc ?? '') || member.attrs.some((attr) => /(^|\\)Test$/i.test(attr.name.name))));
}

/**
 * The `--filter` that selects test classes (`Ns\Class`) and methods
 * (`Ns\Class::method`). A namespace separator is written as `.`: PHPUnit
 * rewrites backslashes in a filter, and one that holds any matches nothing.
 */
export function testFilter(ids: string[]): string {
  return `^(${ids.map((id) => id.replace(/\\/g, '.') + (id.includes('::') ? '( |$)' : '::')).join('|')})`;
}

/**
 * A Pest test or `describe` group. `name` is what Pest calls it: `it` adds
 * "it ", and a group puts "`group` → " in front of what it holds.
 */
export interface PestTest { name: string; label: string; start: number; end: number; children?: PestTest[] }

/** The Pest tests a file's statements declare with `test()`, `it()` and `describe()`, each named by a plain string. */
export function pestTests(body: Stmt[], src: string, prefix = ''): PestTest[] {
  const out: PestTest[] = [];
  for (const statement of body) {
    let call: Expr | undefined = statement.kind === 'Simple' && statement.keyword === 'expr' ? statement.exprs[0] : undefined;
    // `it('...', fn)->with([...])->skip()`: the test is the call the chain starts from.
    while (call?.kind === 'Call' && call.callee.kind === 'Member') {
      call = call.callee.object;
    }
    if (call?.kind !== 'Call' || call.callee.kind !== 'Name' || call.callee.paren) {
      continue;
    }
    const kind = call.callee.name.toLowerCase();
    const title = call.args[0]?.value;
    const text = title?.kind === 'Literal' && title.type === 'string' && !title.parts ? foldLiteral('string', src.slice(title.start, title.end))?.value : undefined;
    if (!['test', 'it', 'describe'].includes(kind) || typeof text !== 'string') {
      continue;
    }
    const span = { start: statement.start, end: statement.end };
    if (kind === 'describe') {
      const closure = call.args[1]?.value;
      const name = `${prefix}\`${text}\``;
      const children = closure?.kind === 'Function' && closure.body ? pestTests(closure.body, src, `${name} → `) : [];
      out.push({ name, label: text, ...span, children });
    } else {
      out.push({ name: `${prefix}${kind === 'it' ? 'it ' : ''}${text}`, label: kind === 'it' ? `it ${text}` : text, ...span });
    }
  }
  return out;
}

/**
 * The `--filter` that selects Pest tests and groups by name, in the files the
 * run is given. Pest matches it, ignoring case, against a class it names after
 * the file's path, then `::` and the test's name; the class is left out, as
 * Pest drops characters from the path to make it. A character that means
 * something in a pattern stands as `.`, since PHPUnit rewrites backslashes.
 */
export function pestFilter(names: string[]): string {
  const plain = (text: string): string => text.replace(/[\\^$.|?*+()[\]{}/#]/g, '.');
  return `::(${names.map((name) => `${plain(name)}${name.endsWith('`') ? ' → ' : '( |$)'}`).join('|')})`;
}

/** How often each statement line ran, by file as PHPUnit names it, from a Clover report (`--coverage-clover`). */
export function parseClover(xml: string): Map<string, Map<number, number>> {
  const files = new Map<string, Map<number, number>>();
  const visit = (node: Xml): void => {
    if (node.name === 'file' && node.attrs.name) {
      const lines = files.get(node.attrs.name) ?? new Map<number, number>();
      for (const line of node.children) {
        if (line.name === 'line' && line.attrs.type === 'stmt') {
          const num = Number(line.attrs.num);
          if (Number.isInteger(num) && num > 0) {
            lines.set(num, Number(line.attrs.count));
          }
        }
      }
      files.set(node.attrs.name, lines);
    }
    node.children.forEach(visit);
  };
  visit(parseXml(xml));
  return files;
}

export interface TeamCityMessage {
  event: string;
  attrs: Record<string, string>;
  /** `Ns\Class::method` for a test, or `path::name` for a Pest test, without the data set it ran with. */
  id?: string;
  /** The data set a data provider's test ran with, as PHPUnit or Pest names it: `#0`, or `"name"` for a keyed one. */
  dataSet?: string;
}

const ESCAPES: Record<string, string> = { n: '\n', r: '\r', '|': '|', "'": "'", '[': '[', ']': ']' };

/** One line of `phpunit --teamcity` output, or undefined when the line is something else. */
export function parseTeamCity(line: string): TeamCityMessage | undefined {
  const message = /^##teamcity\[(\w+)(.*)\]\s*$/.exec(line);
  if (!message) {
    return undefined;
  }
  const attrs: Record<string, string> = {};
  for (const [, key, value] of message[2].matchAll(/\s(\w+)='((?:\|.|[^'|])*)'/g)) {
    attrs[key] = value.replace(/\|(0x[\da-fA-F]{4}|.)/g, (_, code: string) => (code.length > 1 ? String.fromCharCode(parseInt(code.slice(2), 16)) : ESCAPES[code] ?? code));
  }
  // PHPUnit: `php_qn:///path/File.php::\Ns\Class::method`. Pest: `pest_qn://tests/FileTest.php::name`.
  const hint = /^pest_qn:\/\/(.+?\.php::.+)$/s.exec(attrs.locationHint ?? '') ?? /::\\(.+)$/s.exec(attrs.locationHint ?? '');
  const dataSet = (/ with data set (.+)$/s.exec(hint?.[1] ?? '') ?? / with data set (.+)$/s.exec(attrs.name ?? ''))?.[1];
  return { event: message[1], attrs, id: hint?.[1].replace(/ with data set .*$/s, ''), dataSet };
}

/** The file a class and its test answer to each other by: `UserTest` is the test of `User`. */
export function counterpart(name: string): { name: string; isTest: boolean } {
  return /.Test$/.test(name) ? { name: name.slice(0, -4), isTest: false } : { name: `${name}Test`, isTest: true };
}

/**
 * Of several files with the name looked for, those nearest the file asked from: the ones that share the most
 * trailing folders with it, as `src/Model/User.php` does with `tests/Unit/Model/UserTest.php`. More than one may tie.
 */
export function nearest(from: string, candidates: string[]): string[] {
  const folders = (path: string): string[] => path.split('/').slice(0, -1).reverse();
  const mine = folders(from);
  const shared = (path: string): number => {
    const theirs = folders(path);
    let count = 0;
    while (count < mine.length && count < theirs.length && mine[count].toLowerCase() === theirs[count].toLowerCase()) {
      count++;
    }
    return count;
  };
  const best = Math.max(...candidates.map(shared));
  return candidates.filter((path) => shared(path) === best);
}

/**
 * A new test file named `name`, such as `UserTest`: a PHPUnit test case whose one test is marked incomplete, or for
 * Pest a test that is still to do. Either runs, and says that nothing is tested yet.
 */
export function testSource(name: string, namespace: string | undefined, pest: boolean): string {
  const subject = name.replace(/Test$/, '');
  if (pest) {
    return `<?php\n\ntest('${subject}')->todo();\n`;
  }
  return `<?php\n\ndeclare(strict_types=1);\n\n${namespace ? `namespace ${namespace};\n\n` : ''}use PHPUnit\\Framework\\TestCase;\n\n`
    + `final class ${name} extends TestCase\n{\n    public function test${subject}(): void\n    {\n        self::markTestIncomplete('Not written yet.');\n    }\n}\n`;
}
