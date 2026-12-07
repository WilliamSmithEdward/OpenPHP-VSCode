// Bundles the extension, and in a development build the integration suite the
// VS Code test runner loads from out/test/. Also pre-indexes stubs/*.php into
// out/stubs.json so startup loads built-ins without lexing and parsing them.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

/** Prints each error as one line the watch task's problem matcher reads. */
const problemReporter = {
  name: 'problem-reporter',
  setup(build) {
    build.onStart(() => console.log('[watch] build started'));
    build.onEnd((result) => {
      for (const { text, location } of result.errors) {
        console.error(`[ERROR] ${text}${location ? ` (${location.file}:${location.line}:${location.column})` : ''}`);
      }
      console.log('[watch] build finished');
    });
  },
};

/** Pre-indexes stubs/*.php into out/stubs.json using the extension's own parser and analyzer. */
async function buildStubsCache() {
  const outDir = path.join(__dirname, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const helperPath = path.join(outDir, '.stubs-service.cjs');
  await esbuild.build({
    entryPoints: ['src/core/service.ts'],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    outfile: helperPath,
  });
  let openDoc;
  try {
    delete require.cache[require.resolve('./out/.stubs-service.cjs')];
    ({ openDoc } = require('./out/.stubs-service.cjs'));
  } finally {
    fs.rmSync(helperPath, { force: true });
  }
  const stripUri = (syms) => {
    for (const sym of syms) {
      sym.uri = '';
      if (sym.members) {
        stripUri(sym.members);
      }
    }
  };
  const stubsDir = path.join(__dirname, 'stubs');
  const files = fs.readdirSync(stubsDir).filter((name) => name.endsWith('.php')).sort();
  const entries = files.map((file) => {
    const src = fs.readFileSync(path.join(stubsDir, file), 'utf8');
    const lines = [0];
    for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
      lines.push(i + 1);
    }
    const { info } = openDoc(file, src);
    stripUri(info.symbols);
    return { file, length: src.length, lines, symbols: info.symbols };
  });
  fs.writeFileSync(path.join(outDir, 'stubs.json'), JSON.stringify(entries));
}

async function main() {
  const context = await esbuild.context({
    entryPoints: ['src/extension.ts', 'src/index-worker.ts', ...(production ? [] : ['src/test/integration.test.ts'])],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    outdir: 'out',
    outbase: 'src',
    // Both come from the host at run time: `vscode` from the editor, `mocha`
    // from the integration test runner.
    external: ['vscode', 'mocha'],
    minify: production,
    sourcemap: !production,
    sourcesContent: false,
    logLevel: 'silent',
    plugins: [problemReporter],
  });
  await buildStubsCache();
  if (watch) {
    await context.watch();
  } else {
    await context.rebuild();
    await context.dispose();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
