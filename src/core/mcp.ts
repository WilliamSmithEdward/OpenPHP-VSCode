/**
 * Pure Model Context Protocol (MCP) JSON-RPC 2.0 dispatcher and loopback
 * security guards supporting the 2024-11-05 through 2026-07-28 specifications
 * (tools + annotations + structuredContent/outputSchema, resources + templates +
 * subscriptions, prompts, argument completions, logging, titles, and icons).
 * No `vscode` import and no third-party dependencies.
 */
import { timingSafeEqual } from 'node:crypto';

export const SUPPORTED_PROTOCOL_VERSIONS = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;
export const DEFAULT_PROTOCOL_VERSION = '2025-11-25';

export const LOG_LEVELS = ['debug', 'info', 'notice', 'warning', 'error', 'critical', 'alert', 'emergency'] as const;
export type McpLogLevel = (typeof LOG_LEVELS)[number];

export interface McpIcon {
  src: string;
  mimeType?: string;
  sizes?: string[];
}

export interface McpToolAnnotations {
  title?: string;
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
}

export interface McpToolDef {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: McpToolAnnotations;
  icons?: McpIcon[];
}

export interface McpResourceDef {
  uri: string;
  name: string;
  title?: string;
  description?: string;
  mimeType?: string;
  icons?: McpIcon[];
}

export interface McpResourceTemplateDef {
  uriTemplate: string;
  name: string;
  title?: string;
  description?: string;
  mimeType?: string;
  icons?: McpIcon[];
}

export interface McpResourceContent {
  uri: string;
  mimeType: string;
  text: string;
}

export interface McpPromptArgument {
  name: string;
  description?: string;
  required?: boolean;
}

export interface McpPromptDef {
  name: string;
  title?: string;
  description?: string;
  arguments?: McpPromptArgument[];
  icons?: McpIcon[];
}

export interface McpPromptMessage {
  role: 'user' | 'assistant';
  content: { type: 'text'; text: string };
}

export interface McpPromptResult {
  description?: string;
  messages: McpPromptMessage[];
}

export type McpCompletionRef =
  | { type: 'ref/prompt'; name: string }
  | { type: 'ref/resource'; uri: string };

export interface McpCompletionResult {
  values: string[];
  total?: number;
  hasMore?: boolean;
}

export interface McpToolCallResult {
  text: string;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpHandlers {
  serverInfo: { name: string; title?: string; version: string; icons?: McpIcon[] };
  instructions?: string;
  listTools(): McpToolDef[];
  callTool(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<McpToolCallResult>;
  listResources(): McpResourceDef[];
  listResourceTemplates(): McpResourceTemplateDef[];
  readResource(uri: string, signal?: AbortSignal): Promise<McpResourceContent | undefined>;
  subscribeResource?(uri: string): boolean;
  unsubscribeResource?(uri: string): void;
  listPrompts?(): McpPromptDef[];
  getPrompt?(name: string, args: Record<string, string>, signal?: AbortSignal): Promise<McpPromptResult | undefined>;
  complete?(ref: McpCompletionRef, argument: { name: string; value: string }): Promise<McpCompletionResult>;
  setLogLevel?(level: McpLogLevel): void;
}

export type JsonRpcId = string | number | null;

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result?: unknown;
  error?: JsonRpcError;
}

export const JSON_RPC_PARSE_ERROR = -32700;
export const JSON_RPC_INVALID_REQUEST = -32600;
export const JSON_RPC_METHOD_NOT_FOUND = -32601;
export const JSON_RPC_INVALID_PARAMS = -32602;
export const JSON_RPC_INTERNAL_ERROR = -32603;
export const MCP_RESOURCE_NOT_FOUND = -32002;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const err = (id: JsonRpcId, code: number, message: string, data?: unknown): JsonRpcResponse => ({
  jsonrpc: '2.0',
  id,
  error: data === undefined ? { code, message } : { code, message, data },
});

const ok = (id: JsonRpcId, result: unknown): JsonRpcResponse => ({
  jsonrpc: '2.0',
  id,
  result,
});

/** Validates that the HTTP Host header targets loopback on the server's own port (prevents DNS rebinding). */
export function isLoopbackHost(host: string | undefined, expectedPort: number): boolean {
  if (!host) {
    return false;
  }
  const lower = host.trim().toLowerCase();
  const port = String(expectedPort);
  return lower === `127.0.0.1:${port}` || lower === `localhost:${port}` || lower === `[::1]:${port}`;
}

/** Validates that an HTTP Origin header is omitted or local/VS Code webview (blocks cross-site web pages). */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (origin === undefined || origin === '') {
    return true;
  }
  const trimmed = origin.trim();
  if (/^vscode-(?:webview|file):\/\/[a-z0-9._-]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1';
  } catch {
    return false;
  }
}

/** Constant-time Bearer token check for Authorization headers. */
export function hasValidBearerToken(authHeader: string | undefined, expectedToken: string): boolean {
  if (!authHeader || !expectedToken) {
    return false;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authHeader.trim());
  if (!match) {
    return false;
  }
  const actual = Buffer.from(match[1], 'utf8');
  const expected = Buffer.from(expectedToken, 'utf8');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Dispatches one parsed JSON-RPC 2.0 MCP message.
 * Returns `undefined` for valid notifications (no `id`), or a `JsonRpcResponse` for requests/errors.
 */
export async function handleMcpMessage(
  raw: unknown,
  handlers: McpHandlers,
  signal?: AbortSignal,
): Promise<JsonRpcResponse | undefined> {
  if (!isPlainObject(raw)) {
    return err(null, JSON_RPC_INVALID_REQUEST, 'Invalid Request: expected JSON object.');
  }
  const hasId = Object.prototype.hasOwnProperty.call(raw, 'id');
  const rawId = raw.id;
  const id: JsonRpcId = typeof rawId === 'string' || typeof rawId === 'number' || rawId === null ? rawId : null;
  if (hasId && typeof rawId !== 'string' && typeof rawId !== 'number' && rawId !== null) {
    return err(null, JSON_RPC_INVALID_REQUEST, 'Invalid Request: id must be string, number, or null.');
  }
  // Client JSON-RPC responses (id + result/error, no method) receive HTTP 202 with no body per MCP Streamable HTTP.
  if (raw.jsonrpc === '2.0' && hasId && raw.method === undefined && ('result' in raw || 'error' in raw)) {
    return undefined;
  }
  if (raw.jsonrpc !== '2.0' || typeof raw.method !== 'string' || raw.method.length === 0) {
    return hasId ? err(id, JSON_RPC_INVALID_REQUEST, 'Invalid Request: jsonrpc "2.0" and method string are required.') : undefined;
  }

  const { method } = raw;
  const params = raw.params;

  // Notifications carry no `id` and receive no JSON-RPC response.
  if (!hasId) {
    return undefined;
  }

  try {
    switch (method) {
      case 'initialize': {
        const requested = isPlainObject(params) && typeof params.protocolVersion === 'string' ? params.protocolVersion : undefined;
        const protocolVersion = requested && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
          ? requested
          : DEFAULT_PROTOCOL_VERSION;
        return ok(id, {
          protocolVersion,
          capabilities: {
            tools: {},
            resources: handlers.subscribeResource ? { subscribe: true } : {},
            ...(handlers.listPrompts ? { prompts: {} } : {}),
            ...(handlers.complete ? { completions: {} } : {}),
            ...(handlers.setLogLevel ? { logging: {} } : {}),
          },
          serverInfo: handlers.serverInfo,
          ...(handlers.instructions ? { instructions: handlers.instructions } : {}),
        });
      }
      case 'ping':
        return ok(id, {});
      case 'tools/list':
        return ok(id, { tools: handlers.listTools() });
      case 'tools/call': {
        if (!isPlainObject(params) || typeof params.name !== 'string' || !params.name) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: tool name is required.');
        }
        const toolArgs = params.arguments === undefined ? {} : params.arguments;
        if (!isPlainObject(toolArgs)) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: arguments must be an object.');
        }
        const known = handlers.listTools().some((tool) => tool.name === params.name);
        if (!known) {
          return err(id, JSON_RPC_INVALID_PARAMS, `Unknown tool: ${params.name}`);
        }
        try {
          const res = await handlers.callTool(params.name, toolArgs, signal);
          return ok(id, {
            content: [{ type: 'text', text: res.text }],
            ...(!res.isError && res.structuredContent ? { structuredContent: res.structuredContent } : {}),
            ...(res.isError ? { isError: true } : {}),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return ok(id, {
            content: [{ type: 'text', text: `Tool error: ${message}` }],
            isError: true,
          });
        }
      }
      case 'resources/list':
        return ok(id, { resources: handlers.listResources() });
      case 'resources/templates/list':
        return ok(id, { resourceTemplates: handlers.listResourceTemplates() });
      case 'resources/read': {
        if (!isPlainObject(params) || typeof params.uri !== 'string' || !params.uri) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: resource uri is required.');
        }
        const content = await handlers.readResource(params.uri, signal);
        if (!content) {
          return err(id, MCP_RESOURCE_NOT_FOUND, `Resource not found: ${params.uri}`, { uri: params.uri });
        }
        return ok(id, { contents: [content] });
      }
      case 'resources/subscribe': {
        if (!handlers.subscribeResource) {
          return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
        }
        if (!isPlainObject(params) || typeof params.uri !== 'string' || !params.uri) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: resource uri is required.');
        }
        if (!handlers.subscribeResource(params.uri)) {
          return err(id, MCP_RESOURCE_NOT_FOUND, `Resource cannot be subscribed: ${params.uri}`, { uri: params.uri });
        }
        return ok(id, {});
      }
      case 'resources/unsubscribe': {
        if (!handlers.unsubscribeResource) {
          return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
        }
        if (!isPlainObject(params) || typeof params.uri !== 'string' || !params.uri) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: resource uri is required.');
        }
        handlers.unsubscribeResource(params.uri);
        return ok(id, {});
      }
      case 'prompts/list': {
        if (!handlers.listPrompts) {
          return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
        }
        return ok(id, { prompts: handlers.listPrompts() });
      }
      case 'prompts/get': {
        if (!handlers.getPrompt) {
          return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
        }
        if (!isPlainObject(params) || typeof params.name !== 'string' || !params.name) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: prompt name is required.');
        }
        const rawArgs = params.arguments === undefined ? {} : params.arguments;
        if (!isPlainObject(rawArgs)) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: prompt arguments must be an object.');
        }
        const promptDef = handlers.listPrompts?.().find((p) => p.name === params.name);
        if (handlers.listPrompts && !promptDef) {
          return err(id, JSON_RPC_INVALID_PARAMS, `Unknown prompt: ${params.name}`);
        }
        const allowedNames = promptDef?.arguments?.map((a) => a.name) ?? [];
        const entries: [string, string][] = [];
        for (const argName of allowedNames) {
          if (!Object.prototype.hasOwnProperty.call(rawArgs, argName)) {
            continue;
          }
          const v = rawArgs[argName];
          if (typeof v === 'string') {
            entries.push([argName, v]);
          } else if (v !== undefined && v !== null) {
            entries.push([argName, String(v)]);
          }
        }
        const stringArgs: Record<string, string> = Object.fromEntries(entries);
        const prompt = await handlers.getPrompt(params.name, stringArgs, signal);
        if (!prompt) {
          return err(id, JSON_RPC_INVALID_PARAMS, `Unknown prompt or missing required arguments: ${params.name}`);
        }
        return ok(id, prompt);
      }
      case 'completion/complete': {
        if (!handlers.complete) {
          return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
        }
        if (!isPlainObject(params) || !isPlainObject(params.ref) || !isPlainObject(params.argument)) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: ref and argument objects are required.');
        }
        const argName = params.argument.name;
        const argVal = params.argument.value;
        if (typeof argName !== 'string' || typeof argVal !== 'string') {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: argument.name and argument.value must be strings.');
        }
        let ref: McpCompletionRef;
        if (params.ref.type === 'ref/prompt' && typeof params.ref.name === 'string') {
          ref = { type: 'ref/prompt', name: params.ref.name };
        } else if (params.ref.type === 'ref/resource' && typeof params.ref.uri === 'string') {
          ref = { type: 'ref/resource', uri: params.ref.uri };
        } else {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: ref must be ref/prompt or ref/resource.');
        }
        const completion = await handlers.complete(ref, { name: argName, value: argVal });
        return ok(id, { completion });
      }
      case 'logging/setLevel': {
        if (!handlers.setLogLevel) {
          return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
        }
        if (!isPlainObject(params) || typeof params.level !== 'string' || !(LOG_LEVELS as readonly string[]).includes(params.level)) {
          return err(id, JSON_RPC_INVALID_PARAMS, 'Invalid params: level must be a valid RFC 5424 severity.');
        }
        handlers.setLogLevel(params.level as McpLogLevel);
        return ok(id, {});
      }
      default:
        return err(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return err(id, JSON_RPC_INTERNAL_ERROR, message);
  }
}
