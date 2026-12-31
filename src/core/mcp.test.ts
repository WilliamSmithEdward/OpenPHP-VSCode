import { describe, expect, test } from 'vitest';
import {
  DEFAULT_PROTOCOL_VERSION,
  handleMcpMessage,
  hasValidBearerToken,
  isAllowedOrigin,
  isLoopbackHost,
  JSON_RPC_INVALID_PARAMS,
  JSON_RPC_INVALID_REQUEST,
  JSON_RPC_METHOD_NOT_FOUND,
  MCP_RESOURCE_NOT_FOUND,
  type McpHandlers,
} from './mcp';

function makeHandlers(): McpHandlers {
  const subscribed = new Set<string>();
  let logLevel = 'info';
  return {
    serverInfo: { name: 'openphp', title: 'OpenPHP', version: '1.3.1' },
    instructions: 'Use OpenPHP semantic tools for PHP analysis.',
    listTools: () => [
      {
        name: 'openphp_echo',
        title: 'Echo',
        description: 'Echoes text.',
        inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
        outputSchema: { type: 'object', properties: { echoed: { type: 'string' } }, required: ['echoed'] },
        annotations: { readOnlyHint: true, idempotentHint: true },
      },
      {
        name: 'openphp_fail',
        description: 'Throws an error.',
        inputSchema: { type: 'object', properties: {} },
      },
    ],
    async callTool(name, args) {
      if (name === 'openphp_fail') {
        throw new Error('boom');
      }
      const value = `echo:${String(args.text ?? '')}`;
      return { text: value, structuredContent: { echoed: value } };
    },
    listResources: () => [
      { uri: 'openphp://project/context', name: 'Project Context', title: 'Project Context', mimeType: 'text/markdown' },
    ],
    listResourceTemplates: () => [
      { uriTemplate: 'openphp://symbol/{fqn}', name: 'PHP Symbol Source', title: 'PHP Symbol Source', mimeType: 'text/x-php' },
    ],
    async readResource(uri) {
      if (uri === 'openphp://project/context') {
        return { uri, mimeType: 'text/markdown', text: 'PHP 8.4' };
      }
      return undefined;
    },
    subscribeResource(uri) {
      if (uri === 'openphp://project/context') {
        subscribed.add(uri);
        return true;
      }
      return false;
    },
    unsubscribeResource(uri) {
      subscribed.delete(uri);
    },
    listPrompts: () => [
      {
        name: 'php_review',
        title: 'Review PHP File',
        arguments: [{ name: 'file', required: true }],
      },
    ],
    async getPrompt(name, args) {
      if (name !== 'php_review' || !args.file) {
        return undefined;
      }
      return {
        description: `Review ${args.file}`,
        messages: [{ role: 'user', content: { type: 'text', text: `Review ${args.file}` } }],
      };
    },
    async complete(ref, arg) {
      if (ref.type === 'ref/resource' && arg.name === 'fqn') {
        return { values: ['App\\User'].filter((v) => v.includes(arg.value)), total: 1, hasMore: false };
      }
      return { values: [], total: 0, hasMore: false };
    },
    setLogLevel(level) {
      logLevel = level;
      void logLevel;
    },
  };
}

describe('MCP protocol dispatcher', () => {
  test('negotiates latest protocol versions, advertises full capabilities, and ignores notifications', async () => {
    const handlers = makeHandlers();
    const init = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25' } }, handlers);
    expect(init).toMatchObject({
      jsonrpc: '2.0',
      id: 1,
      result: {
        protocolVersion: '2025-11-25',
        capabilities: {
          tools: {},
          resources: { subscribe: true },
          prompts: {},
          completions: {},
          logging: {},
        },
        serverInfo: { name: 'openphp', title: 'OpenPHP', version: '1.3.1' },
      },
    });

    const init2026 = await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2026-07-28' } }, handlers);
    expect((init2026?.result as { protocolVersion: string }).protocolVersion).toBe('2026-07-28');

    const fallback = await handleMcpMessage({ jsonrpc: '2.0', id: 3, method: 'initialize', params: { protocolVersion: '2099-01-01' } }, handlers);
    expect((fallback?.result as { protocolVersion: string }).protocolVersion).toBe(DEFAULT_PROTOCOL_VERSION);

    expect(await handleMcpMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }, handlers)).toBeUndefined();
    expect(await handleMcpMessage({ jsonrpc: '2.0', id: 99, result: {} }, handlers)).toBeUndefined();
    expect(await handleMcpMessage({ jsonrpc: '2.0', id: 100, error: { code: -32601, message: 'nope' } }, handlers)).toBeUndefined();
    expect(await handleMcpMessage({ jsonrpc: '2.0', id: 4, method: 'ping' }, handlers)).toEqual({ jsonrpc: '2.0', id: 4, result: {} });
  });

  test('lists and invokes tools with structuredContent and surfaces errors with isError', async () => {
    const handlers = makeHandlers();
    const list = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, handlers);
    expect((list?.result as { tools: { name: string }[] }).tools.map((t) => t.name)).toEqual(['openphp_echo', 'openphp_fail']);

    const call = await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'openphp_echo', arguments: { text: 'hi' } } }, handlers);
    expect(call?.result).toEqual({
      content: [{ type: 'text', text: 'echo:hi' }],
      structuredContent: { echoed: 'echo:hi' },
    });

    const failed = await handleMcpMessage({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'openphp_fail' } }, handlers);
    expect(failed?.result).toEqual({ content: [{ type: 'text', text: 'Tool error: boom' }], isError: true });

    const unknown = await handleMcpMessage({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'nope' } }, handlers);
    expect(unknown?.error?.code).toBe(JSON_RPC_INVALID_PARAMS);

    const badArgs = await handleMcpMessage({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'openphp_echo', arguments: ['bad'] } }, handlers);
    expect(badArgs?.error?.code).toBe(JSON_RPC_INVALID_PARAMS);
  });

  test('lists, reads, subscribes, and unsubscribes resources', async () => {
    const handlers = makeHandlers();
    const listed = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'resources/list' }, handlers);
    expect((listed?.result as { resources: { uri: string }[] }).resources).toHaveLength(1);

    const templates = await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'resources/templates/list' }, handlers);
    expect((templates?.result as { resourceTemplates: { uriTemplate: string }[] }).resourceTemplates).toHaveLength(1);

    const found = await handleMcpMessage({ jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'openphp://project/context' } }, handlers);
    expect(found?.result).toEqual({ contents: [{ uri: 'openphp://project/context', mimeType: 'text/markdown', text: 'PHP 8.4' }] });

    const missing = await handleMcpMessage({ jsonrpc: '2.0', id: 4, method: 'resources/read', params: { uri: 'openphp://missing' } }, handlers);
    expect(missing?.error?.code).toBe(MCP_RESOURCE_NOT_FOUND);

    const sub = await handleMcpMessage({ jsonrpc: '2.0', id: 5, method: 'resources/subscribe', params: { uri: 'openphp://project/context' } }, handlers);
    expect(sub?.result).toEqual({});
    const badSub = await handleMcpMessage({ jsonrpc: '2.0', id: 6, method: 'resources/subscribe', params: { uri: 'openphp://missing' } }, handlers);
    expect(badSub?.error?.code).toBe(MCP_RESOURCE_NOT_FOUND);
    const unsub = await handleMcpMessage({ jsonrpc: '2.0', id: 7, method: 'resources/unsubscribe', params: { uri: 'openphp://project/context' } }, handlers);
    expect(unsub?.result).toEqual({});
  });

  test('handles prompts, completions, and logging/setLevel', async () => {
    const handlers = makeHandlers();
    const prompts = await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'prompts/list' }, handlers);
    expect((prompts?.result as { prompts: { name: string }[] }).prompts[0].name).toBe('php_review');

    const got = await handleMcpMessage({ jsonrpc: '2.0', id: 2, method: 'prompts/get', params: { name: 'php_review', arguments: { file: 'src/App.php' } } }, handlers);
    expect((got?.result as { messages: { content: { text: string } }[] }).messages[0].content.text).toBe('Review src/App.php');

    const missingArg = await handleMcpMessage({ jsonrpc: '2.0', id: 3, method: 'prompts/get', params: { name: 'php_review' } }, handlers);
    expect(missingArg?.error?.code).toBe(JSON_RPC_INVALID_PARAMS);

    const protoSafe = await handleMcpMessage({
      jsonrpc: '2.0', id: 31, method: 'prompts/get',
      params: { name: 'php_review', arguments: JSON.parse('{"file":"src/App.php","extra":"ignored","__proto__":{"polluted":"1"},"constructor":"bad"}') },
    }, handlers);
    expect((protoSafe?.result as { messages: { content: { text: string } }[] }).messages[0].content.text).toBe('Review src/App.php');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const unknownPrompt = await handleMcpMessage({
      jsonrpc: '2.0', id: 32, method: 'prompts/get',
      params: { name: 'does_not_exist' },
    }, handlers);
    expect(unknownPrompt?.error?.code).toBe(JSON_RPC_INVALID_PARAMS);

    const comp = await handleMcpMessage({
      jsonrpc: '2.0', id: 4, method: 'completion/complete',
      params: { ref: { type: 'ref/resource', uri: 'openphp://symbol/{fqn}' }, argument: { name: 'fqn', value: 'User' } },
    }, handlers);
    expect(comp?.result).toEqual({ completion: { values: ['App\\User'], total: 1, hasMore: false } });

    const setLog = await handleMcpMessage({ jsonrpc: '2.0', id: 5, method: 'logging/setLevel', params: { level: 'debug' } }, handlers);
    expect(setLog?.result).toEqual({});
    const badLog = await handleMcpMessage({ jsonrpc: '2.0', id: 6, method: 'logging/setLevel', params: { level: 'loud' } }, handlers);
    expect(badLog?.error?.code).toBe(JSON_RPC_INVALID_PARAMS);
  });

  test('rejects malformed requests and unknown methods', async () => {
    const handlers = makeHandlers();
    expect((await handleMcpMessage('not-an-object', handlers))?.error?.code).toBe(JSON_RPC_INVALID_REQUEST);
    expect((await handleMcpMessage({ jsonrpc: '1.0', id: 1, method: 'ping' }, handlers))?.error?.code).toBe(JSON_RPC_INVALID_REQUEST);
    expect((await handleMcpMessage({ jsonrpc: '2.0', id: 1, method: 'unknown/method' }, handlers))?.error?.code).toBe(JSON_RPC_METHOD_NOT_FOUND);
    expect(await handleMcpMessage({ jsonrpc: '2.0', method: 'unknown/notification' }, handlers)).toBeUndefined();
  });
});

describe('MCP loopback security guards', () => {
  test('isLoopbackHost allows only exact loopback host and port', () => {
    expect(isLoopbackHost('127.0.0.1:43210', 43210)).toBe(true);
    expect(isLoopbackHost('localhost:43210', 43210)).toBe(true);
    expect(isLoopbackHost('[::1]:43210', 43210)).toBe(true);
    expect(isLoopbackHost('127.0.0.1:9999', 43210)).toBe(false);
    expect(isLoopbackHost('evil.example:43210', 43210)).toBe(false);
    expect(isLoopbackHost(undefined, 43210)).toBe(false);
  });

  test('isAllowedOrigin permits absent, loopback, and vscode-webview origins only', () => {
    expect(isAllowedOrigin(undefined)).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:1234')).toBe(true);
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true);
    expect(isAllowedOrigin('vscode-webview://abc123')).toBe(true);
    expect(isAllowedOrigin('vscode-file://vscode-app')).toBe(true);
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
    expect(isAllowedOrigin('http://localhost.evil.example')).toBe(false);
    expect(isAllowedOrigin('file:///etc/passwd')).toBe(false);
    expect(isAllowedOrigin('null')).toBe(false);
  });

  test('hasValidBearerToken requires exact Bearer match', () => {
    expect(hasValidBearerToken('Bearer secret-token-123', 'secret-token-123')).toBe(true);
    expect(hasValidBearerToken('bearer secret-token-123', 'secret-token-123')).toBe(true);
    expect(hasValidBearerToken('Bearer wrong', 'secret-token-123')).toBe(false);
    expect(hasValidBearerToken('Basic secret-token-123', 'secret-token-123')).toBe(false);
    expect(hasValidBearerToken(undefined, 'secret-token-123')).toBe(false);
  });
});
