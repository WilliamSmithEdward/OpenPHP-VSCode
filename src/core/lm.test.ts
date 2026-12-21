import { describe, expect, test } from 'vitest';
import { Index } from './index';
import {
  findSymbols, formatOutline, formatProfileSummary, formatSymbolSignature,
  frameworkMap, inspectType, truncateOutput, typeHierarchyOf,
} from './lm';
import { parseProfile } from './profile';
import { openDoc, Service } from './service';
import { lineAtOffset, lineStartsOf } from './words';

const lineFinder = (src: string): ((offset: number) => number) => {
  const starts = lineStartsOf(src);
  return (offset) => lineAtOffset(starts, offset);
};

describe('lm core helpers', () => {
  test('findSymbols resolves exact FQNs, Class::member, and ranks project before vendor', () => {
    const index = new Index();
    const project = openDoc('file:///app/src/Billing.php', `<?php
namespace App;
class Billing {
    /** Charges a customer. */
    public function charge(int $cents, ?string $key = null): bool { return true; }
}
`);
    const vendor = openDoc('file:///app/vendor/acme/Billing.php', `<?php
namespace Vendor\\Acme;
class Billing {
    public function charge(): void {}
}
`);
    index.set(project.info);
    index.set(vendor.info);

    const byFqn = findSymbols(index, '\\App\\Billing');
    expect(byFqn.map((s) => s.fqn)).toEqual(['App\\Billing']);

    const byMember = findSymbols(index, 'App\\Billing::charge');
    expect(byMember).toHaveLength(1);
    expect(formatSymbolSignature(byMember[0])).toBe('public function App\\Billing::charge(int $cents, ?string $key = null): bool');

    const projectOnly = findSymbols(index, 'Billing');
    expect(projectOnly.map((s) => s.fqn)).toEqual(['App\\Billing']);

    const withVendor = findSymbols(index, 'Billing', { includeVendor: true });
    expect(withVendor[0].fqn).toBe('App\\Billing');
    expect(withVendor.map((s) => s.fqn)).toContain('Vendor\\Acme\\Billing');
  });

  test('formatOutline renders compact skeleton without method bodies', () => {
    const src = `<?php
namespace App\\Service;

use App\\Model\\User;

/** Handles greetings. */
final class Greeter {
    public const VERSION = 1;
    private string $prefix = 'Hi';

    /** Formats a greeting. */
    public function greet(User $user): string {
        $secretBodyLine = 'should-not-appear';
        return $this->prefix . $secretBodyLine;
    }
}
`;
    const doc = openDoc('file:///app/src/Service/Greeter.php', src);
    const out = formatOutline(doc, lineFinder(src), 'src/Service/Greeter.php');
    expect(out).toContain('File: src/Service/Greeter.php');
    expect(out).toContain('Namespace: App\\Service');
    expect(out).toContain('App\\Model\\User');
    expect(out).toContain('final class App\\Service\\Greeter');
    expect(out).toContain('public function App\\Service\\Greeter::greet(App\\Model\\User $user): string');
    expect(out).not.toContain('should-not-appear');
  });

  test('typeHierarchyOf lists parents, interfaces, traits, and subtypes', () => {
    const index = new Index();
    const doc = openDoc('file:///app/src/Types.php', `<?php
namespace App;
interface Payable {}
trait Logs {}
abstract class BaseGateway implements Payable { use Logs; }
final class StripeGateway extends BaseGateway {}
`);
    index.set(doc.info);

    const h = typeHierarchyOf(index, 'App\\BaseGateway');
    expect(h).toBeDefined();
    expect(h!.interfaces.map((s) => s.fqn)).toEqual(['App\\Payable']);
    expect(h!.traits.map((s) => s.fqn)).toEqual(['App\\Logs']);
    expect(h!.subtypes.map((s) => s.fqn)).toEqual(['App\\StripeGateway']);
  });

  test('inspectType resolves class members and variable hover types', () => {
    const index = new Index();
    const src = `<?php
namespace App;
class Repo {
    public function find(int $id): ?string { return null; }
}
function run(): void {
    $repo = new Repo();
    $repo->find(1);
}
`;
    const doc = openDoc('file:///app/src/Repo.php', src);
    index.set(doc.info);
    const service = new Service(index);

    const byFqn = inspectType(service, { fqn: 'App\\Repo' });
    expect(byFqn?.classSym?.fqn).toBe('App\\Repo');
    expect(byFqn?.members.map((m) => m.name)).toContain('find');

    const offset = src.indexOf('$repo->find') + 1;
    const atPos = inspectType(service, { doc, offset });
    expect(atPos?.classSym?.fqn).toBe('App\\Repo');
    expect(atPos?.members.map((m) => m.name)).toContain('find');
  });

  test('frameworkMap queries indexed WordPress hooks and Symfony routes', () => {
    const index = new Index();
    const doc = openDoc('file:///app/src/Hooks.php', `<?php
do_action('my_plugin_init');
add_action('my_plugin_init', 'on_init');
`);
    index.set(doc.info);
    const hooks = frameworkMap(index, { kind: 'hook', query: 'my_plugin' });
    expect(hooks.length).toBeGreaterThanOrEqual(2);
    expect(hooks.some((h) => h.detail.startsWith('declares'))).toBe(true);
    expect(hooks.some((h) => h.detail.startsWith('uses'))).toBe(true);
  });

  test('formatProfileSummary formats Callgrind hotspots and truncateOutput bounds length', () => {
    const profile = parseProfile([
      'version: 1',
      'creator: xdebug 3.5',
      'cmd: /app/index.php',
      'events: Time_(10ns) Memory_(bytes)',
      '',
      'fl=/app/index.php',
      'fn={main}',
      '1 500 1024',
      'cfn=App\\Work::run',
      'calls=2 0 0',
      '5 1500 4096',
      '',
      'fl=/app/Work.php',
      'fn=App\\Work::run',
      '10 1500 4096',
    ].join('\n'));
    const md = formatProfileSummary(profile, { sortBy: 'inclusive', limit: 5 });
    expect(md).toContain('Profile: /app/index.php');
    expect(md).toContain('`{main}`');
    expect(md).toContain('`App\\Work::run`');
    expect(md).toContain('Mem (incl)');

    const long = 'line\n'.repeat(500);
    const cut = truncateOutput(long, 200);
    expect(cut.length).toBeLessThan(260);
    expect(cut).toContain('truncated');

    // Guard small maxChars <= 80 against negative slice indices.
    expect(truncateOutput(long, 50).length).toBeLessThanOrEqual(50);
  });

  test('formatOutline omits bogus aliases on unaliased PascalCase and global imports', () => {
    const src = `<?php
namespace App;
use App\\Model\\User;
use App\\Model\\Order as SalesOrder;
use function strlen;
use const PHP_EOL;
class Demo {}
`;
    const doc = openDoc('file:///app/src/Demo.php', src);
    const out = formatOutline(doc, lineFinder(src), 'src/Demo.php');
    expect(out).toContain('App\\Model\\User');
    expect(out).not.toContain('App\\Model\\User as user');
    expect(out).toContain('App\\Model\\Order as salesorder');
    expect(out).toContain('function strlen');
    expect(out).not.toContain('function strlen as strlen');
    expect(out).toContain('const PHP_EOL');
    expect(out).not.toContain('const PHP_EOL as PHP_EOL');
  });

  test('frameworkMap includes listener-only WordPress hooks and inspectType resolves method calls', () => {
    const index = new Index();
    const hookDoc = openDoc('file:///app/src/Plugin.php', `<?php
add_action('init', 'my_init');
`);
    const typeSrc = `<?php
namespace App;
class Result { public function value(): string { return ''; } }
class Maker { public function make(): Result { return new Result(); } }
function go(Maker $m): void {
    $m->make();
}
`;
    const typeDoc = openDoc('file:///app/src/Maker.php', typeSrc);
    index.set(hookDoc.info);
    index.set(typeDoc.info);

    const hooks = frameworkMap(index, { kind: 'hook', query: 'init' });
    expect(hooks).toHaveLength(1);
    expect(hooks[0].detail).toBe('uses');

    const service = new Service(index);
    const callOffset = typeSrc.indexOf('make();') + 1;
    const inspected = inspectType(service, { doc: typeDoc, offset: callOffset });
    expect(inspected?.classSym?.fqn).toBe('App\\Result');
    expect(inspected?.members.map((m) => m.name)).toContain('value');
  });
});
