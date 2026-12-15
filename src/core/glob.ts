/**
 * Glob patterns as the settings write them: `**` crosses folders, `*` and `?`
 * stay inside one path segment, `{a,b}` is a choice. The editor matches globs
 * only when it searches; a single changed file has to be tested here.
 */
export function globToRegExp(glob: string): RegExp {
  // Collapse consecutive `**/` and `**` runs to prevent exponential backtracking.
  const normalized = glob.replace(/(?:\*\*\/)+/g, '**/').replace(/\*{2,}/g, '**');
  let source = '';
  let depth = 0;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized[i];
    if (c === '*' && normalized[i + 1] === '*') {
      // `**/` also matches no folder at all, so `**/vendor/**` covers a top-level vendor.
      const slash = normalized[i + 2] === '/';
      source += slash ? '(?:.*/)?' : '.*';
      i += slash ? 2 : 1;
    } else if (c === '*') {
      source += '[^/]*';
    } else if (c === '?') {
      source += '[^/]';
    } else if (c === '{') {
      depth++;
      source += '(?:';
    } else if (c === '}' && depth > 0) {
      depth--;
      source += ')';
    } else if (c === ',' && depth > 0) {
      source += '|';
    } else {
      source += c.replace(/[.+^$()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}${')'.repeat(depth)}$`);
}

/** Whether a workspace-relative path with forward slashes matches any of the globs. */
export function matchesAny(path: string, globs: RegExp[]): boolean {
  return globs.some((glob) => glob.test(path));
}
