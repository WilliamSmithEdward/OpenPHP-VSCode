// Integration tests: a real VS Code, this extension in development mode, and a
// throwaway copy of the fixture project. Run with `npm run test:integration`.
// The first run downloads a VS Code build into .vscode-test/, which takes
// minutes rather than seconds.
import { defineConfig } from '@vscode/test-cli';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

const cache = new URL('./.vscode-test/', import.meta.url);
mkdirSync(cache, { recursive: true });

// Every run starts from the fixture as committed: the suites edit, rename and
// create files, so a leftover from the last run would make results depend on
// history, and working on a copy keeps the fixture itself clean.
const workspace = new URL('integration-workspace/', cache);
rmSync(workspace, { recursive: true, force: true });
cpSync(new URL('./fixtures/workspace/', import.meta.url), workspace, { recursive: true });

export default defineConfig({
  label: 'integration',
  files: 'out/test/**/*.test.js',
  workspaceFolder: fileURLToPath(workspace),
  // Not pinned: the extension has to work in the editor people run, which is
  // the current stable release.
  version: 'stable',
  mocha: {
    ui: 'tdd',
    // Above the minute `until` waits by default.
    timeout: 120000,
  },
  launchArgs: [
    // Other extensions would change which providers answer, making results
    // depend on whatever the developer happens to have installed.
    '--disable-extensions',
    '--user-data-dir', fileURLToPath(new URL('user-data/', cache)),
  ],
});
