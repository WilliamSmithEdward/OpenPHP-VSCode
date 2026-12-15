import { expect, test } from 'vitest';
import { controlReply, describeProperty, encodeCommand, hitCondition, interpolate, PacketReader, parseXml, proxyReply, samePath, textOf, toLocalPath, toServerPath, toServerUri } from './dbgp';

const base64 = (text: string): string => Buffer.from(text).toString('base64');

test('reads a hit count as the engine takes it', () => {
  expect(hitCondition('5')).toEqual({ h: 5, o: '>=' });
  expect(hitCondition(' >= 5 ')).toEqual({ h: 5, o: '>=' });
  expect(hitCondition('>4')).toEqual({ h: 5, o: '>=' });
  expect(hitCondition('== 3')).toEqual({ h: 3, o: '==' });
  expect(hitCondition('=3')).toEqual({ h: 3, o: '==' });
  expect(hitCondition('%2')).toEqual({ h: 2, o: '%' });
  expect(hitCondition('< 3')).toBeUndefined();
  expect(hitCondition('often')).toBeUndefined();
});

test('fills in a logpoint message and compares paths as the file system does', async () => {
  const values: Record<string, string> = { '$a': '1', '$b["k"]': 'x' };
  expect(await interpolate('a={$a} b={$b["k"]}, {}', async (expression) => values[expression])).toBe('a=1 b=x, {}');
  expect(await interpolate('plain', async () => 'never')).toBe('plain');
  expect(samePath('C:\\App\\a.php', 'c:/app/a.php')).toBe(true);
  expect(samePath('/app/A.php', '/app/a.php')).toBe(false);
});

test('parses an engine response with attributes, children, entities and CDATA', () => {
  const xml = parseXml(
    '<?xml version="1.0" encoding="iso-8859-1"?>\n<response xmlns="urn:debugger_protocol_v1" command="run" status=\'break\' reason="ok">'
    + '<xdebug:message filename="file:///app/a%20b.php" lineno="13" exception="A&amp;B"><![CDATA[1 < 2]]> &lt;ok&gt; &#65;&#x42;</xdebug:message><empty/></response>',
  );
  expect(xml.name).toBe('response');
  expect(xml.attrs).toMatchObject({ command: 'run', status: 'break', reason: 'ok' });
  expect(xml.children.map((child) => child.name)).toEqual(['xdebug:message', 'empty']);
  expect(xml.children[0].attrs.exception).toBe('A&B');
  expect(xml.children[0].text).toBe('1 < 2 <ok> AB');
  expect(() => parseXml('<response')).toThrow();
});

test("keeps an attribute named like an object's own machinery as a plain attribute", () => {
  const xml = parseXml('<response __proto__="x" constructor="y" status="break"/>');
  expect(Object.getPrototypeOf(xml.attrs)).toBe(Object.prototype);
  expect(Object.getOwnPropertyNames(xml.attrs).sort()).toEqual(['__proto__', 'constructor', 'status']);
  expect(xml.attrs.status).toBe('break');
});

test('splits a byte stream into packets wherever the chunks fall', () => {
  const one = '<init fileuri="file:///app/x.php"/>';
  const two = '<response note="h\u00e9"/>';
  const bytes = Buffer.from(`${Buffer.byteLength(one)}\0${one}\0${Buffer.byteLength(two)}\0${two}\0`);
  const whole = new PacketReader();
  expect(whole.push(bytes)).toEqual([one, two]);
  const pieces = new PacketReader();
  const got: string[] = [];
  for (const byte of bytes) {
    got.push(...pieces.push(Uint8Array.of(byte)));
  }
  expect(got).toEqual([one, two]);
});

test('encodes commands with quoted arguments and base64 data', () => {
  expect(encodeCommand('run', 3)).toBe('run -i 3\0');
  expect(encodeCommand('breakpoint_set', 4, { t: 'line', f: 'file:///app/x.php', n: 12, s: undefined })).toBe('breakpoint_set -i 4 -t line -f file:///app/x.php -n 12\0');
  expect(encodeCommand('property_get', 5, { n: '$a["k y"]' }, '$x > 1')).toBe(`property_get -i 5 -n "$a[\\"k y\\"]" -- ${base64('$x > 1')}\0`);
});

test('maps paths between the editor and a container', () => {
  const mappings = { '/app': 'C:\\Work\\site', '/app/vendor': 'D:\\cache\\vendor' };
  expect(toServerPath('c:\\work\\site\\src\\A.php', mappings)).toBe('/app/src/A.php');
  expect(toServerUri('C:\\Work\\site\\src\\My File.php', mappings)).toBe('file:///app/src/My%20File.php');
  expect(toServerUri('C:\\Work\\sites\\A.php', mappings)).toBe('file:///C:/Work/sites/A.php');
  expect(toLocalPath('file:///app/src/My%20File.php', mappings)).toBe('C:\\Work\\site\\src\\My File.php');
  expect(toLocalPath('file:///app/vendor/x/y.php', mappings)).toBe('D:\\cache\\vendor\\x\\y.php');
  expect(toLocalPath('file:///application/x.php', mappings)).toBe('/application/x.php');
  expect(toLocalPath('file:///C:/Other/x.php', mappings)).toBe('C:\\Other\\x.php');
  expect(toLocalPath('dbgp://eval/1', mappings)).toBeUndefined();
  expect(toServerUri('/srv/www/a.php', { '/var/www': '/srv/www' })).toBe('file:///var/www/a.php');
});

test('describes properties the way a variables view shows them', () => {
  const text = (xml: string) => describeProperty(parseXml(xml));
  expect(text(`<property name="$name" fullname="$name" type="string" size="3" encoding="base64">${base64('Ada')}</property>`))
    .toMatchObject({ name: '$name', fullname: '$name', type: 'string', value: '"Ada"', childCount: 0 });
  expect(text('<property name="$ok" type="bool">1</property>').value).toBe('true');
  expect(text('<property name="$n" type="null"/>').value).toBe('null');
  expect(text('<property name="$i" type="int">42</property>').value).toBe('42');
  expect(text('<property name="$list" type="array" children="1" numchildren="2"><property name="0" type="int">1</property></property>'))
    .toMatchObject({ value: 'array(2)', childCount: 2, children: [{ name: 'property' }] });
  expect(text('<property name="$user" type="object" classname="App\\Model\\User" children="1" numchildren="3"/>'))
    .toMatchObject({ value: 'App\\Model\\User', type: 'App\\Model\\User', childCount: 3 });
  expect(textOf(parseXml(`<stream type="stdout" encoding="base64">${base64('hi\n')}</stream>`))).toBe('hi\n');
});

// Answers in the form the DBGp specification gives (section 5.3), alone and framed as an engine's packet. The messages are made up.
test('reads a DBGp proxy\'s answer to proxyinit and proxystop', () => {
  expect(proxyReply('<proxyinit success="1" idekey="me" address="127.0.0.1" port="9003"/>')).toEqual({ ok: true, message: undefined, address: '127.0.0.1', port: '9003' });
  const refused = '<?xml version="1.0" encoding="UTF-8"?>\n<proxyinit success="0"><error id="3"><message>IDE Key already exists</message></error></proxyinit>';
  expect(proxyReply(`${Buffer.byteLength(refused)}\0${refused}\0`)).toMatchObject({ ok: false, message: 'IDE Key already exists' });
  expect(proxyReply('<proxystop success="1" idekey="me"/>')).toMatchObject({ ok: true });
  expect(proxyReply('<init appid="1"/>')).toBeUndefined();
  expect(proxyReply('<proxyinit success="1"')).toBeUndefined();
  expect(proxyReply('')).toBeUndefined();
});

test('reads what the control socket answers', () => {
  // As Xdebug 3.5.3 answered `pause -i 1`.
  const paused = '<?xml version="1.0" encoding="UTF-8"?>\n<ctrl-response xmlns:xdebug-ctrl="https://xdebug.org/ctrl/xdebug"><pause success="1"><pid><![CDATA[1]]></pid>'
    + '<action><![CDATA[Breakpoint Signalled]]></action></pause></ctrl-response>';
  expect(controlReply(paused)).toEqual({ ok: true, message: undefined });
  expect(controlReply('<ctrl-response><pause success="0"><error><message>no</message></error></pause></ctrl-response>')).toEqual({ ok: false, message: 'no' });
  expect(controlReply(paused.slice(0, 80))).toBeUndefined();
  expect(controlReply('<proxyinit success="1"/>')).toBeUndefined();
  expect(controlReply('')).toBeUndefined();
});

test('parseXml fails cleanly on unclosed comments and ignores prototype entity names', () => {
  expect(() => parseXml('<root><!-- unclosed')).toThrow(/Malformed XML/);
  expect(parseXml('<root>&toString;&amp;&#99999999;</root>').text).toBe('&toString;&&#99999999;');
});

test('PacketReader handles multi-chunk frames and rejects malformed length floods', () => {
  const reader = new PacketReader();
  const payload = '<response command="status" status="break"/>';
  const frame = Buffer.from(`${Buffer.byteLength(payload)}\0${payload}\0`, 'utf8');
  const got: string[] = [];
  for (let i = 0; i < frame.length; i += 3) {
    got.push(...reader.push(frame.subarray(i, i + 3)));
  }
  expect(got).toEqual([payload]);
  expect(() => reader.push(Buffer.from('9'.repeat(40), 'latin1'))).toThrow(/Malformed DBGp packet length/);
});

test('parseXml rejects excessively nested XML without overflowing the call stack', () => {
  const deep = `${'<a>'.repeat(600)}${'</a>'.repeat(600)}`;
  expect(() => parseXml(deep)).toThrow(/Malformed XML/);
});
