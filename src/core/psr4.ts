/** The namespace Composer's PSR-4 autoloading gives a folder, and the source of a new class-like file. */

export type ClassKind = 'class' | 'interface' | 'trait' | 'enum';

/**
 * The namespace for a folder, from composer.json's `autoload` and
 * `autoload-dev` PSR-4 maps. `folder` is relative to composer.json, with
 * forward slashes. Returns undefined when no mapped folder holds it.
 */
export function namespaceFor(folder: string, composerJson: unknown): string | undefined {
  const clean = (path: string): string => path.replace(/\\/g, '/').replace(/^\.?\/+|\/+$/g, '');
  const target = clean(folder);
  let best: { base: string; prefix: string } | undefined;
  for (const section of ['autoload', 'autoload-dev']) {
    const map = (composerJson as Record<string, { 'psr-4'?: Record<string, string | string[]> } | undefined> | null)?.[section]?.['psr-4'];
    for (const [prefix, paths] of Object.entries(map ?? {})) {
      for (const base of [paths].flat().filter((p): p is string => typeof p === 'string').map(clean)) {
        const inside = base === '' || target === base || target.startsWith(`${base}/`);
        if (inside && (!best || base.length > best.base.length)) {
          best = { base, prefix };
        }
      }
    }
  }
  if (!best) {
    return undefined;
  }
  const rest = target.slice(best.base.length).replace(/^\//, '');
  return [best.prefix.replace(/\\+$/, ''), ...rest.split('/')].filter((part) => part !== '').join('\\');
}

/**
 * Whether composer.json's PSR-4 maps put a name in the project's own folders: a class under such a prefix that
 * no file declares is missing, not merely uninstalled. The empty prefix, a fallback for any name, says nothing.
 */
export function autoloads(fqn: string, composerJson: unknown): boolean {
  return ['autoload', 'autoload-dev'].some((section) => {
    const map = (composerJson as Record<string, { 'psr-4'?: Record<string, unknown> } | undefined> | null)?.[section]?.['psr-4'];
    return Object.keys(map ?? {}).some((written) => {
      const prefix = written.replace(/\\+$/, '').toLowerCase();
      return prefix !== '' && fqn.toLowerCase().startsWith(`${prefix}\\`);
    });
  });
}

/**
 * The file composer.json's PSR-4 maps give a class, relative to composer.json: the reverse of `namespaceFor`.
 * The longest prefix that holds the name wins, and of several folders the first, as Composer looks there first.
 * Returns undefined when no prefix holds the name.
 */
export function fileFor(fqn: string, composerJson: unknown): string | undefined {
  let best: { prefix: string; base: string } | undefined;
  for (const section of ['autoload', 'autoload-dev']) {
    const map = (composerJson as Record<string, { 'psr-4'?: Record<string, string | string[]> } | undefined> | null)?.[section]?.['psr-4'];
    for (const [written, paths] of Object.entries(map ?? {})) {
      const prefix = written.replace(/\\+$/, '');
      const [base] = [paths].flat();
      if (typeof base === 'string' && (prefix === '' || fqn.startsWith(`${prefix}\\`)) && (!best || prefix.length > best.prefix.length)) {
        best = { prefix, base: base.replace(/\\/g, '/').replace(/^\.?\/+|\/+$/g, '') };
      }
    }
  }
  const rest = best && fqn.slice(best.prefix.length).replace(/^\\/, '');
  return best && rest && /^\w+(\\\w+)*$/.test(rest) ? [best.base, ...rest.split('\\')].filter((part) => part !== '').join('/') + '.php' : undefined;
}

/**
 * Where the test of a class goes, relative to composer.json: the class's path under its PSR-4 folder, repeated
 * under the first folder `autoload-dev` maps, or under `tests` when it maps none. `file` is the class's file,
 * relative to composer.json, with forward slashes.
 */
export function testFileFor(file: string, composerJson: unknown): string {
  const maps = (section: string): string[] => Object.values((composerJson as Record<string, { 'psr-4'?: Record<string, string | string[]> } | undefined> | null)?.[section]?.['psr-4'] ?? {})
    .flatMap((paths) => [paths].flat()).filter((path): path is string => typeof path === 'string').map((path) => path.replace(/\\/g, '/').replace(/^\.?\/+|\/+$/g, ''));
  const clean = file.replace(/\\/g, '/').replace(/^\.?\/+/, '');
  // The longest source folder that holds the file; what follows it is the class's place in its namespace.
  const base = maps('autoload').filter((path) => path === '' || clean.startsWith(`${path}/`)).sort((a, b) => b.length - a.length)[0];
  const rest = base === undefined ? clean.slice(clean.lastIndexOf('/') + 1) : clean.slice(base.length).replace(/^\//, '');
  return [maps('autoload-dev')[0] ?? 'tests', rest.replace(/\.php$/i, 'Test.php')].filter((part) => part !== '').join('/');
}

/** Composer's rule for a package name: lower case, `vendor/package`, with `.`, `_` and `-` between the parts. */
// Runs of letters and digits joined by separators: the same names as Composer's own pattern, written so that no run
// can be split two ways, which would make a long name of one character take exponential time to refuse.
const PACKAGE = /^[a-z0-9]+(?:[_.-][a-z0-9]+)*\/[a-z0-9]+(?:(?:[_.]|-{1,2})[a-z0-9]+)*$/;

/**
 * What is wrong with the words given to `composer require`, or undefined: each is a flag such as `--dev`, or a
 * package name, which may carry a version after `:` or `=`.
 */
export function requireProblem(words: string[]): string | undefined {
  const wrong = words.find((word) => !word.startsWith('-') && !PACKAGE.test(word.split(/[:=]/)[0]));
  return wrong === undefined ? undefined : `'${wrong}' is not a package name. Composer names packages in lower case as vendor/package.`;
}

/** The scripts composer.json declares, each with the offsets of its name as written. */
export function composerScripts(text: string): { name: string; start: number; end: number }[] {
  return composerKeys(text, ['scripts']);
}

/**
 * The keys of composer.json's top-level objects named in `sections`, such as
 * `require`, each with the offsets of the key as written, quotes included.
 * Text that is not JSON gives what could be read before it went wrong.
 */
export function composerKeys(text: string, sections: string[]): { section: string; name: string; start: number; end: number }[] {
  const out: { section: string; name: string; start: number; end: number }[] = [];
  const colon = /\s*:/y;
  let depth = 0;
  let topKey: unknown;
  let inSection = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') {
        j += text[j] === '\\' ? 2 : 1;
      }
      colon.lastIndex = j + 1;
      if (colon.test(text)) {
        let key: unknown;
        try {
          key = JSON.parse(text.slice(i, j + 1));
        } catch {
          key = undefined;
        }
        if (depth === 1) {
          topKey = key;
        } else if (depth === 2 && inSection && typeof key === 'string') {
          out.push({ section: topKey as string, name: key, start: i, end: j + 1 });
        }
      }
      i = j;
    } else if (c === '{' || c === '[') {
      depth++;
      inSection = depth === 2 ? c === '{' && typeof topKey === 'string' && sections.includes(topKey) : inSection;
    } else if (c === '}' || c === ']') {
      depth--;
      inSection = depth >= 2 && inSection;
    }
  }
  return out;
}

/** What Composer recorded of a package it installed. */
export interface InstalledPackage {
  version: string;
  description?: string;
  homepage?: string;
  /** Where its source is kept, as a repository URL. */
  source?: string;
  /** The package's folder, relative to the vendor folder's `composer` folder, as Composer writes it. */
  installPath?: string;
}

/**
 * A package as `vendor/composer/installed.json` records it, or undefined when
 * it is not there. Composer 2 writes `{"packages": [...]}`, Composer 1 the
 * list alone.
 */
export function installedPackage(installed: unknown, name: string): InstalledPackage | undefined {
  const list = Array.isArray(installed) ? installed : (installed as { packages?: unknown } | null)?.packages;
  const found = (Array.isArray(list) ? list : []).find((entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null && entry.name === name);
  if (!found || typeof found.version !== 'string') {
    return undefined;
  }
  const text = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);
  return {
    version: found.version,
    description: text(found.description),
    homepage: text(found.homepage),
    source: text((found.source as { url?: unknown } | undefined)?.url),
    installPath: text(found['install-path']),
  };
}

export function classSource(kind: ClassKind, name: string, namespace: string | undefined): string {
  return `<?php\n\ndeclare(strict_types=1);\n\n${namespace ? `namespace ${namespace};\n\n` : ''}${kind} ${name}\n{\n}\n`;
}
