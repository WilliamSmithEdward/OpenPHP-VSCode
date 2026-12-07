// The engine over a real project, for docs/corpus-runs.md. Skipped unless CORPUS is the path of a project's folder
// and CORPUS_REPORT the file the report is written to:
//   CORPUS=/path/to/project CORPUS_REPORT=/path/to/report.json NODE_OPTIONS=--expose-gc npx vitest run src/core/corpus.test.ts
// CORPUS_ONLY keeps the files whose path contains it.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { test } from 'vitest';
import { check } from './checks';
import { compile } from './compile';
import { Index } from './index';
import { magentoXml } from './magento';
import { openDoc, Service } from './service';
import type { Sym } from './symbols';

const root = process.env.CORPUS ? resolve(process.env.CORPUS) : '';
const name = basename(root);
const only = process.env.CORPUS_ONLY;
const reportPath = process.env.CORPUS_REPORT ?? '';

const quantile = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
const round = (n: number): number => Math.round(n * 100) / 100;

test.skipIf(!root || !reportPath)('corpus', { timeout: 3_600_000 }, () => {
  const files = (readdirSync(root, { recursive: true }) as string[])
    .map((file) => file.replace(/\\/g, '/'))
    .filter((file) => file.endsWith('.php') && !file.startsWith('.git/') && !/(^|\/)node_modules\//.test(file) && !/(^|\/)vendor\/.*\/[Tt]ests\//.test(file))
    .filter((file) => statSync(join(root, file)).isFile() && statSync(join(root, file)).size <= 1_000_000)
    .filter((file) => !only || file.includes(only))
    .sort();
  const index = new Index();
  const service = new Service(index);
  const stubs = join(__dirname, '..', '..', 'stubs');
  const stubStart = performance.now();
  let stubBytes = 0;
  for (const stub of readdirSync(stubs)) {
    const text = readFileSync(join(stubs, stub), 'utf8');
    stubBytes += text.length;
    index.set(openDoc(`file:///stubs/${stub}`, text).info);
  }
  const stubMs = performance.now() - stubStart;
  const isStub = (uri: string): boolean => uri.startsWith('file:///stubs/');
  const uriOf = (file: string): string => `file:///w/${file}`;

  // Pass one: parse and index everything, as the workspace does on start.
  const parseTimes: { file: string; ms: number; kb: number }[] = [];
  const syntax: { file: string; line: number; message: string }[] = [];
  let bytes = 0;
  const indexStart = performance.now();
  for (const file of files) {
    const src = readFileSync(join(root, file), 'utf8');
    bytes += src.length;
    const start = performance.now();
    const doc = openDoc(uriOf(file), src);
    parseTimes.push({ file, ms: performance.now() - start, kb: Math.round(src.length / 1024) });
    for (const error of doc.errors.slice(0, 3)) {
      syntax.push({ file, line: src.slice(0, error.start).split('\n').length, message: error.message });
    }
    index.set(doc.info);
  }
  // Magento's di.xml and extension_attributes.xml files, as the workspace reads them.
  let virtual = 0;
  let extensions = 0;
  for (const file of (readdirSync(root, { recursive: true }) as string[]).map((found) => found.replace(/\\/g, '/')).filter((found) => /(^|\/)(di|extension_attributes)\.xml$/.test(found) && !found.startsWith('.git/'))) {
    const info = magentoXml(uriOf(file), readFileSync(join(root, file), 'utf8'))!;
    virtual += info.symbols.length;
    extensions += info.extensions?.length ?? 0;
    index.set(info);
  }
  const indexMs = performance.now() - indexStart;
  (globalThis as { gc?: () => void }).gc?.();
  const heapAfterIndex = Math.round(process.memoryUsage().heapUsed / 1048576);

  // Pass two: each file's diagnostics, as an editor that opens it computes them.
  const builtin = (table: 'function' | 'const' | 'class', wanted: string): Sym | undefined => index.lookup(table, wanted).find((sym) => isStub(sym.uri));
  const native = (cls: string, of?: string): boolean | undefined => {
    if (of === undefined || !builtin('class', cls) || !builtin('class', of)) {
      return builtin('class', cls) !== undefined;
    }
    const above = index.hierarchy(cls);
    return above.every((up) => isStub(up.uri) && index.lookup('class', up.fqn).length === 1) ? above.includes(builtin('class', of)!) : undefined;
  };
  const byCode = new Map<string, { count: number; files: Set<string>; samples: string[] }>();
  const note = (code: string, file: string, line: number, message: string): void => {
    const entry = byCode.get(code) ?? { count: 0, files: new Set<string>(), samples: [] };
    entry.count++;
    entry.files.add(file);
    if (code === 'undefined-class' || code === 'undefined-function') {
      undefinedNames.push(message.replace(/^Undefined (class|function) /, '').replace(/\(\)$/, ''));
    }
    if (entry.samples.length < 40 && !entry.samples.some((sample) => sample.endsWith(message))) {
      entry.samples.push(`${file}:${line} ${message}`);
    }
    byCode.set(code, entry);
  };
  const undefinedNames: string[] = [];
  const checkTimes: { file: string; ms: number; kb: number }[] = [];
  const hoverTimes: number[] = [];
  const completeTimes: number[] = [];
  const completeSlow: { file: string; ms: number; kb: number }[] = [];
  const crashes: string[] = [];
  let hovers = 0;
  let hoversAnswered = 0;
  for (const [n, file] of files.entries()) {
    const src = readFileSync(join(root, file), 'utf8');
    const doc = openDoc(uriOf(file), src);
    const lineOf = (offset: number): number => src.slice(0, offset).split('\n').length;
    const start = performance.now();
    try {
      for (const problem of check(service, doc, { undefinedNames: true, builtin: isStub })) {
        note(problem.code, file, lineOf(problem.start), problem.message);
      }
      if (doc.errors.length === 0) {
        const compiled = compile(doc.program, doc.src, (wanted) => builtin('function', wanted)?.params,
          (wanted) => (builtin('const', wanted)?.deprecated ? undefined : builtin('const', wanted)?.value), native);
        for (const error of compiled.errors) {
          note('compile-error', file, lineOf(error.start), error.message);
        }
      }
    } catch (error) {
      crashes.push(`${file}: check ${(error as Error).stack?.split('\n').slice(0, 3).join(' | ')}`);
    }
    checkTimes.push({ file, ms: performance.now() - start, kb: Math.round(src.length / 1024) });
    // One file in twenty: hover and completion at up to forty names, as typing would ask.
    if (n % 20 === 0) {
      const names = [...src.matchAll(/[A-Za-z_]\w{2,}/g)].filter((_, at) => at % 7 === 0).slice(0, 40);
      for (const found of names) {
        const at = found.index + 1;
        try {
          let from = performance.now();
          const hover = service.hover(doc, at);
          hoverTimes.push(performance.now() - from);
          hovers++;
          hoversAnswered += hover ? 1 : 0;
          from = performance.now();
          service.complete(doc, at + 1);
          const took = performance.now() - from;
          completeTimes.push(took);
          if (took > 8) {
            completeSlow.push({ file: `${file}:${lineOf(at)} at '${src.slice(at - 12, at + 1).replace(/\s+/g, ' ')}'`, ms: took, kb: Math.round(src.length / 1024) });
          }
        } catch (error) {
          crashes.push(`${file}@${at}: ${(error as Error).stack?.split('\n').slice(0, 3).join(' | ')}`);
        }
      }
    }
  }
  const slowest = (times: { file: string; ms: number; kb: number }[]): string[] => [...times].sort((a, b) => b.ms - a.ms).slice(0, 12).map((item) => `${round(item.ms)} ms ${item.kb} KB ${item.file}`);
  const sorted = (times: number[]): number[] => [...times].sort((a, b) => a - b);
  const dist = (times: number[]): Record<string, number> => {
    const list = sorted(times);
    return { n: list.length, p50: round(quantile(list, 0.5)), p95: round(quantile(list, 0.95)), p99: round(quantile(list, 0.99)), max: round(list[list.length - 1] ?? 0) };
  };
  const report = {
    project: name,
    files: files.length,
    megabytes: round(bytes / 1048576),
    virtualTypes: virtual,
    extensionAttributes: extensions,
    indexSeconds: round(indexMs / 1000),
    stubs: `${round(stubBytes / 1048576)} MB in ${round(stubMs)} ms`,
    heapAfterIndexMegabytes: heapAfterIndex,
    // Indexing less this is reading the files and filing their symbols.
    parseSeconds: round(parseTimes.reduce((sum, item) => sum + item.ms, 0) / 1000),
    parse: dist(parseTimes.map((item) => item.ms)),
    parseSlowest: slowest(parseTimes),
    checks: dist(checkTimes.map((item) => item.ms)),
    checkSeconds: round(checkTimes.reduce((sum, item) => sum + item.ms, 0) / 1000),
    checkSlowest: slowest(checkTimes),
    hover: dist(hoverTimes),
    hoverAnswered: `${hoversAnswered}/${hovers}`,
    complete: dist(completeTimes),
    completeSlowest: slowest(completeSlow),
    heapMegabytes: Math.round(process.memoryUsage().heapUsed / 1048576),
    syntaxErrorFiles: new Set(syntax.map((item) => item.file)).size,
    syntax: syntax.slice(0, 400),
    problems: Object.fromEntries([...byCode].sort((a, b) => b[1].count - a[1].count).map(([code, entry]) => [code, { count: entry.count, files: entry.files.size, samples: entry.samples }])),
    crashes: crashes.slice(0, 50),
    // The last word of each undefined name, counted: generated classes show as a few endings.
    undefinedByEnding: (() => {
      const counts = new Map<string, number>();
      for (const item of undefinedNames) {
        const ending = /[A-Z][a-z0-9]*$/.exec(item)?.[0] ?? item;
        counts.set(ending, (counts.get(ending) ?? 0) + 1);
      }
      return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([ending, count]) => `${count} ${ending}`);
    })(),
    undefinedByPrefix: (() => {
      const two = (fqn: string): string => fqn.split('\\').slice(0, 2).join('\\').toLowerCase();
      const declared = new Set<string>();
      for (const info of index.files.values()) {
        for (const sym of info.symbols) {
          if (!isStub(sym.uri) && sym.fqn.includes('\\')) {
            declared.add(two(sym.fqn));
          }
        }
      }
      const counts = new Map<string, number>();
      for (const item of undefinedNames) {
        const key = `${declared.has(two(item)) ? 'own' : 'unseen'} ${two(item)}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([key, count]) => `${count} ${key}`);
    })(),
  };
  writeFileSync(reportPath, JSON.stringify(report, null, 1));
});
