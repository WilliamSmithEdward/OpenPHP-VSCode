import { describe, expect, test } from 'vitest';
import { check } from './checks';
import { Index } from './index';
import { virtualTypes } from './magento';
import { openDoc, Service } from './service';

const MAGENTO = '<?php namespace Magento\\Framework\\Code\\Generator; abstract class EntityAbstract {}';
const SHOP = `<?php
namespace Acme\\Shop\\Model;
class Product { public function getSku(): string { return ''; } public function __construct(private string $sku) {} }
interface ProductInterface { public function getName(): string; }
class Session { public function start(): bool { return true; } }
`;

function project(...sources: string[]): { index: Index; service: Service } {
  const index = new Index();
  sources.forEach((src, n) => index.set(openDoc(`file:///src/${n}.php`, src).info));
  return { index, service: new Service(index) };
}

/** What the last file reports, and the type of the expression that ends at each `|` in it. */
function types(sources: string[], last: string): { types: (string | undefined)[]; problems: string[] } {
  const { index, service } = project(...sources);
  const marks: number[] = [];
  const src = last.replace(/\|/g, (_, at: number) => {
    marks.push(at - marks.length);
    return '';
  });
  const doc = openDoc('file:///src/use.php', src);
  index.set(doc.info);
  return {
    types: marks.map((at) => service.hover(doc, at - 1)?.code),
    problems: check(service, doc, { undefinedNames: true }).map((problem) => problem.message),
  };
}

describe('the classes Magento generates', () => {
  const uses = `<?php
namespace Acme\\Shop\\Block;
use Acme\\Shop\\Model\\ProductFactory;
use Acme\\Shop\\Model\\ProductInterfaceFactory;
class View {
  public function __construct(private ProductFactory $products, private ProductInterfaceFactory $made, private \\Acme\\Shop\\Model\\Session\\Proxy $session) {}
  public function show(): void {
    $product| = $this->products->create();
    $product->getSku|();
    $this->made->create(['sku' => 'a'])->getName|();
    $this->session->start|();
    $this->products->gone();
    $this->session->gone();
  }
}`;

  test('a factory makes the class it is named after, and a proxy is that class', () => {
    const found = types([MAGENTO, SHOP], uses);
    expect(found.types).toEqual([
      '(local variable) Product $product',
      'string Product::getSku()',
      'string ProductInterface::getName()',
      'bool Session::start()',
    ]);
    // Nothing is missing: the classes exist, and a method is called missing only on an exact class.
    expect(found.problems).toEqual([]);
  });

  test('without Magento in the project nothing is generated', () => {
    const { index } = project(SHOP);
    expect(index.lookup('class', 'Acme\\Shop\\Model\\ProductFactory')).toEqual([]);
  });

  test('a file that declares the class is the class', () => {
    const { index } = project(MAGENTO, SHOP, '<?php namespace Acme\\Shop\\Model; class ProductFactory { public function build(): Product {} }');
    const [found] = index.lookup('class', 'Acme\\Shop\\Model\\ProductFactory');
    expect(found.generated).toBeUndefined();
    expect(found.members?.map((member) => member.name)).toEqual(['build']);
  });

  test('a generated class is of the class it comes from, and goes when that does', () => {
    const { index } = project(MAGENTO, SHOP);
    const [factory] = index.lookup('class', 'acme\\shop\\model\\productFactory');
    expect(factory).toMatchObject({ generated: true, name: 'productFactory', uri: 'file:///src/1.php' });
    expect(factory.members?.[0]).toMatchObject({ name: 'create', type: '\\Acme\\Shop\\Model\\Product' });
    expect(index.lookup('class', 'Acme\\Shop\\Model\\Session\\Interceptor')[0].extends).toEqual(['Acme\\Shop\\Model\\Session']);
    expect(index.lookup('class', 'Acme\\Shop\\Model\\ProductInterface\\Proxy')[0].implements).toEqual(['Acme\\Shop\\Model\\ProductInterface']);
    // Only what a class is named after is generated from, and nothing is made of a name that is only an ending.
    expect(index.lookup('class', 'Acme\\Shop\\Model\\GoneFactory')).toEqual([]);
    expect(index.lookup('class', 'Acme\\Shop\\Model\\Factory')).toEqual([]);
    index.delete('file:///src/1.php');
    expect(index.lookup('class', 'Acme\\Shop\\Model\\ProductFactory')).toEqual([]);
  });
});

describe('the virtual types of a di.xml', () => {
  const xml = `<?xml version="1.0"?>
<config>
    <!-- <virtualType name="Acme\\Shop\\Model\\Off" type="Acme\\Shop\\Model\\Session"/> -->
    <virtualType name="Acme\\Shop\\Model\\QuietSession" type="Acme\\Shop\\Model\\Session">
        <arguments><argument name="quiet" xsi:type="boolean">true</argument></arguments>
    </virtualType>
    <virtualType type='\\Acme\\Shop\\Model\\QuietSession' name='AcmeShopAdminSession' />
    <virtualType name="Acme\\Shop\\Model\\Untyped"/>
    <type name="Acme\\Shop\\Model\\Product"/>
</config>`;

  test('each is a class with everything its type has, standing at its name', () => {
    const info = virtualTypes('file:///etc/di.xml', xml);
    expect(info.symbols.map((sym) => [sym.fqn, sym.extends, xml.slice(sym.nameStart, sym.nameEnd)])).toEqual([
      ['Acme\\Shop\\Model\\QuietSession', ['Acme\\Shop\\Model\\Session'], 'QuietSession'],
      ['AcmeShopAdminSession', ['Acme\\Shop\\Model\\QuietSession'], 'AcmeShopAdminSession'],
    ]);
  });

  test('code that names one sees the type behind it', () => {
    const { index, service } = project(SHOP);
    index.set(virtualTypes('file:///etc/di.xml', xml));
    const src = '<?php namespace Acme\\Shop\\Block; function f(\\Acme\\Shop\\Model\\QuietSession $a, \\AcmeShopAdminSession $b) { $a->start(); $b->start(); $b->gone(); new \\Acme\\Shop\\Model\\Untyped; }';
    const doc = openDoc('file:///src/use.php', src);
    index.set(doc.info);
    expect(service.hover(doc, src.indexOf('start()') + 1)?.code).toBe('bool Session::start()');
    expect(check(service, doc, { undefinedNames: true }).map((problem) => problem.message)).toEqual(['Undefined class Acme\\Shop\\Model\\Untyped']);
  });
});
