import { describe, expect, test } from 'vitest';
import { check } from './checks';
import { Index } from './index';
import { eventsXml, extensionAttributes, virtualTypes } from './magento';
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

  test('a factory is offered once the word has gone past the class\'s own name', () => {
    const labels = (sources: string[], src: string): string[] => {
      const { index, service } = project(...sources);
      const at = src.indexOf('|');
      const doc = openDoc('file:///src/use.php', src.slice(0, at) + src.slice(at + 1));
      index.set(doc.info);
      return service.complete(doc, at).map((found) => found.label).sort();
    };
    const typed = (word: string): string => `<?php namespace Acme\\Shop\\Model; function f(${word}| $a) {}`;
    // `ProductInterface` holds the letters of `ProductF` in order, as the list has always matched.
    expect(labels([MAGENTO, SHOP], typed('ProductF'))).toEqual(['ProductFactory', 'ProductInterface']);
    expect(labels([MAGENTO, SHOP], typed('ProductInterfaceFac'))).toEqual(['ProductInterfaceFactory']);
    // The class's own name lists the class and its neighbours, as before.
    expect(labels([MAGENTO, SHOP], typed('Produc'))).toEqual(['Product', 'ProductInterface']);
    expect(labels([MAGENTO, SHOP], typed('\\Acme\\Shop\\Model\\SessionF'))).toEqual(['Acme\\Shop\\Model\\SessionFactory']);
    expect(labels([SHOP], typed('ProductF'))).toEqual(['ProductInterface']);
    // One that a file declares is listed once, as that file's.
    expect(labels([MAGENTO, SHOP, '<?php namespace Acme\\Shop\\Model; class ProductFactory {}'], typed('ProductF'))).toEqual(['ProductFactory', 'ProductInterface']);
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

describe('the extension attributes of an extension_attributes.xml', () => {
  const xml = `<?xml version="1.0"?>
<config>
    <extension_attributes for="Acme\\Shop\\Model\\ProductInterface">
        <!-- <attribute code="off" type="string"/> -->
        <attribute code="stock_item" type="Acme\\Shop\\Model\\Session">
            <resources><resource ref="Acme_Shop::stock"/></resources>
        </attribute>
        <attribute code="tags" type="string[]"/>
        <attribute code="is_new" type="boolean" />
    </extension_attributes>
</config>`;
  const more = '<config><extension_attributes for="Acme\\Shop\\Model\\ProductInterface"><attribute code="weight" type="float"/></extension_attributes></config>';

  test('each attribute is read with its interface, its type and where its code stands', () => {
    const { extensions } = extensionAttributes('file:///etc/extension_attributes.xml', xml);
    expect(extensions?.map((found) => [found.for, found.code, found.type, xml.slice(found.start, found.end)])).toEqual([
      ['Acme\\Shop\\Model\\ProductInterface', 'stock_item', '\\Acme\\Shop\\Model\\Session', 'stock_item'],
      ['Acme\\Shop\\Model\\ProductInterface', 'tags', 'string[]', 'tags'],
      ['Acme\\Shop\\Model\\ProductInterface', 'is_new', 'bool', 'is_new'],
    ]);
  });

  test('the extension interface has a getter and a setter for each, from every file', () => {
    const { index, service } = project(MAGENTO, SHOP);
    index.set(extensionAttributes('file:///a/etc/extension_attributes.xml', xml));
    index.set(extensionAttributes('file:///b/etc/extension_attributes.xml', more));
    const [extension] = index.lookup('class', 'Acme\\Shop\\Model\\ProductExtensionInterface');
    expect(extension.kind).toBe('interface');
    expect(extension.members?.map((member) => `${member.name}: ${member.type}`)).toEqual([
      'getStockItem: \\Acme\\Shop\\Model\\Session|null', 'setStockItem: static',
      'getTags: string[]|null', 'setTags: static',
      'getIsNew: bool|null', 'setIsNew: static',
      'getWeight: float|null', 'setWeight: static',
    ]);
    expect(index.lookup('class', 'Acme\\Shop\\Model\\ProductExtension')[0]).toMatchObject({ kind: 'class', implements: ['Acme\\Shop\\Model\\ProductExtensionInterface'] });
    // Its factory makes it, and what a getter returns has its own members.
    const src = `<?php namespace Acme\\Shop\\Block;
function f(\\Acme\\Shop\\Model\\ProductExtensionInterfaceFactory $factory, \\Acme\\Shop\\Model\\ProductExtension $made) {
  $factory->create()->getStockItem()?->start();
  $made->setWeight(1.5)->getWeight();
}`;
    const doc = openDoc('file:///src/use.php', src);
    index.set(doc.info);
    expect(service.hover(doc, src.indexOf('start()') + 1)?.code).toBe('bool Session::start()');
    expect(service.hover(doc, src.indexOf('getWeight') + 1)?.code).toBe('float|null ProductExtension::getWeight()');
    expect(check(service, doc, { undefinedNames: true })).toEqual([]);
    // One file's attributes go with the file.
    index.delete('file:///b/etc/extension_attributes.xml');
    expect(index.lookup('class', 'Acme\\Shop\\Model\\ProductExtensionInterface')[0].members).toHaveLength(6);
    index.delete('file:///a/etc/extension_attributes.xml');
    expect(index.lookup('class', 'Acme\\Shop\\Model\\ProductExtensionInterface')).toEqual([]);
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

  test('preferences and plugins link interfaces to implementations and plugin methods to target methods', () => {
    const { index, service } = project('<?php namespace Acme\\Shop\\Api; interface ProductRepositoryInterface { public function save(): void; }');
    index.set(openDoc('file:///src/repo.php', '<?php namespace Acme\\Shop\\Model; class CustomProductRepo { public function save(): void {} }').info);
    index.set(openDoc('file:///src/plugin.php', '<?php namespace Acme\\Shop\\Plugin; class SaveLogger { public function beforeSave(): void {} public function afterSave(): void {} }').info);
    index.set(openDoc('file:///src/off.php', '<?php namespace Acme\\Shop\\Plugin; class OffPlugin { public function aroundSave(): void {} }').info);
    const di = `<?xml version="1.0"?>
<config>
    <preference for="Acme\\Shop\\Api\\ProductRepositoryInterface" type="Acme\\Shop\\Model\\CustomProductRepo"/>
    <type name="Acme\\Shop\\Model\\CustomProductRepo">
        <plugin name="save_logger" type="Acme\\Shop\\Plugin\\SaveLogger"/>
        <plugin name="off_plugin" type="Acme\\Shop\\Plugin\\OffPlugin" disabled="true"/>
    </type>
</config>`;
    index.set(virtualTypes('file:///etc/di.xml', di));
    const iface = index.lookup('class', 'Acme\\Shop\\Api\\ProductRepositoryInterface')[0];
    expect(service.implementationsOf(iface).map((sym) => sym.fqn)).toEqual(['Acme\\Shop\\Model\\CustomProductRepo']);
    const ifaceSave = index.member('Acme\\Shop\\Api\\ProductRepositoryInterface', ['method'], 'save')!;
    expect(service.implementationsOf(ifaceSave).map((sym) => sym.fqn)).toEqual(['Acme\\Shop\\Model\\CustomProductRepo::save']);
    const repoSave = index.member('Acme\\Shop\\Model\\CustomProductRepo', ['method'], 'save')!;
    expect(service.implementationsOf(repoSave).map((sym) => sym.fqn)).toEqual([
      'Acme\\Shop\\Plugin\\SaveLogger::beforeSave',
      'Acme\\Shop\\Plugin\\SaveLogger::afterSave',
    ]);
    const beforeSave = index.member('Acme\\Shop\\Plugin\\SaveLogger', ['method'], 'beforeSave')!;
    expect(service.bases(beforeSave).map((sym) => sym.fqn)).toEqual(['Acme\\Shop\\Model\\CustomProductRepo::save']);
    index.delete('file:///etc/di.xml');
    expect(service.implementationsOf(iface)).toEqual([]);
    expect(service.implementationsOf(repoSave)).toEqual([]);
    expect(service.bases(beforeSave)).toEqual([]);
  });

  test('events.xml observers link to ->dispatch() calls and SearchResults gets typed getItems/setItems', () => {
    const { index, service } = project(MAGENTO, SHOP);
    const events = `<?xml version="1.0"?>
<config>
    <event name="catalog_product_save_after">
        <observer name="log_save" instance="Acme\\Shop\\Observer\\LogSave"/>
        <observer name="disabled_obs" instance="Acme\\Shop\\Observer\\Off" disabled="true"/>
    </event>
</config>`;
    index.set(eventsXml('file:///etc/events.xml', events));
    const src = `<?php
namespace Acme\\Shop\\Model;
function run($eventManager, ProductSearchResults $results) {
    $eventManager->dispatch('catalog_product_save_after', []);
    foreach ($results->getItems() as $item) {
        $item->getSku();
    }
}`;
    const doc = openDoc('file:///src/run.php', src);
    index.set(doc.info);
    expect(index.keys('event', 'catalog_product_save_after').map(({ uri, use }) => `${uri}:${use.declares}:${use.target ?? ''}`)).toEqual([
      'file:///etc/events.xml:false:Acme\\Shop\\Observer\\LogSave',
      'file:///src/run.php:true:',
    ]);
    expect(service.hover(doc, src.indexOf('getItems') + 1)?.code).toBe('Product[] ProductSearchResults::getItems()');
    expect(service.hover(doc, src.indexOf('getSku') + 1)?.code).toBe('string Product::getSku()');
  });
});
