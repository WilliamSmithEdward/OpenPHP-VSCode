/**
 * In-process VS Code Model Context Protocol (MCP) server over loopback
 * Streamable HTTP (`127.0.0.1:0` + per-session CSPRNG Bearer token).
 *
 * Implements modern MCP capabilities (2024-11-05 through 2026-07-28):
 * - Tools with annotations, titles, and typed `outputSchema` / `structuredContent`
 * - Resources, Resource Templates, and live SSE `notifications/resources/updated`
 * - Context-aware PHP workflow Prompts (`prompts/list`, `prompts/get`)
 * - Live argument Completions (`completion/complete`)
 * - Logging (`logging/setLevel`) and SVG server icon metadata
 *
 * Serves directly from OpenPHP's live Workspace index, unsaved buffers,
 * diagnostics, Test Explorer, Xdebug profiler, and atomic WorkspaceEdit
 * refactors, with zero third-party runtime dependencies.
 */
import { randomBytes } from 'node:crypto';
import * as http from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import * as vscode from 'vscode';
import {
  DEFAULT_PROTOCOL_VERSION,
  handleMcpMessage,
  hasValidBearerToken,
  isAllowedOrigin,
  isLoopbackHost,
  JSON_RPC_INVALID_REQUEST,
  JSON_RPC_PARSE_ERROR,
  SUPPORTED_PROTOCOL_VERSIONS,
  type JsonRpcResponse,
  type McpHandlers,
  type McpIcon,
  type McpLogLevel,
} from './core/mcp';
import type { AgentCatalog } from './lmTools';

const MCP_PROVIDER_ID = 'openphp.mcp';
const MCP_PATH = '/mcp';
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const BODY_READ_TIMEOUT_MS = 15_000;
const HTTP_TIMEOUT_MS = 15_000;
const MAX_BATCH_SIZE = 32;
const MAX_SSE_STREAMS = 8;
const MAX_CONCURRENT_REQUESTS = 16;
const NOTIFY_DEBOUNCE_MS = 1000;

const SUBSCRIBABLE_RESOURCES = new Set([
  'openphp://project/context',
  'openphp://diagnostics/workspace',
  'openphp://profile/latest',
]);

/** OpenPHP's own activity-bar SVG mark encoded as a data URI for MCP `icons` metadata (2025-11-25+). */
const OPENPHP_ICON: McpIcon = {
  src: `data:image/svg+xml;base64,${Buffer.from(
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">'
    + '<ellipse cx="12" cy="12" rx="10.25" ry="6.25" stroke="#4F5B93" stroke-width="1.6"/>'
    + '<path d="M9.25 9.5L6.5 12L9.25 14.5" stroke="#4F5B93" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M14.75 9.5L17.5 12L14.75 14.5" stroke="#4F5B93" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M13 8.75L11 15.25" stroke="#4F5B93" stroke-width="1.6" stroke-linecap="round"/>'
    + '</svg>',
    'utf8',
  ).toString('base64')}`,
  mimeType: 'image/svg+xml',
  sizes: ['24x24'],
};

const SERVER_INSTRUCTIONS = [
  'OpenPHP provides semantic PHP analysis, navigation, diagnostics, testing, profiling, and deterministic AST-backed refactoring tools directly from the live VS Code workspace.',
  'Prefer OpenPHP tools over text grep when searching symbols, reading definitions, inspecting types, finding references/callers/dependencies, checking diagnostics, renaming symbols, or changing function signatures.',
].join(' ');

interface McpHttpServerDef {
  label: string;
  uri: vscode.Uri;
  headers?: Record<string, string>;
  version?: string;
}

type McpHttpServerDefCtor = new (
  label: string,
  uri: vscode.Uri,
  headers?: Record<string, string>,
  version?: string,
) => McpHttpServerDef;

interface McpProviderApi {
  registerMcpServerDefinitionProvider?(
    id: string,
    provider: {
      onDidChangeMcpServerDefinitions?: vscode.Event<void>;
      provideMcpServerDefinitions(token: vscode.CancellationToken): vscode.ProviderResult<McpHttpServerDef[]>;
      resolveMcpServerDefinition?(server: McpHttpServerDef, token: vscode.CancellationToken): vscode.ProviderResult<McpHttpServerDef>;
    },
  ): vscode.Disposable;
}

export interface McpServerHandle {
  disposables: vscode.Disposable[];
  /** Starts the loopback MCP server if enabled and returns its endpoint and Bearer token (for tests/diagnostics). */
  endpoint(): Promise<{ url: string; token: string } | undefined>;
  /** Whether VS Code exposed the MCP server definition provider API. */
  supported: boolean;
}

interface RunningServer {
  server: http.Server;
  port: number;
  token: string;
  sockets: Set<Socket>;
  sseStreams: Set<http.ServerResponse>;
}

/** Reads an HTTP request body up to `MAX_BODY_BYTES` within `BODY_READ_TIMEOUT_MS`. */
function readBody(req: http.IncomingMessage): Promise<string | 'too-large' | 'timeout' | 'aborted'> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    const done = (value: string | 'too-large' | 'timeout' | 'aborted'): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => {
      chunks.length = 0;
      req.pause();
      done('timeout');
    }, BODY_READ_TIMEOUT_MS);
    req.on('data', (chunk: Buffer) => {
      if (settled) {
        return;
      }
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        chunks.length = 0;
        done('too-large');
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => done(Buffer.concat(chunks).toString('utf8')));
    req.on('aborted', () => {
      chunks.length = 0;
      done('aborted');
    });
    req.on('close', () => {
      if (!req.complete) {
        chunks.length = 0;
        done('aborted');
      }
    });
    req.on('error', (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    });
  });
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown, protocolVersion: string): void {
  if (res.writableEnded || res.destroyed) {
    return;
  }
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(body)),
    'Cache-Control': 'no-store',
    'MCP-Protocol-Version': protocolVersion,
  });
  res.end(body);
}

export interface McpServerEvents {
  onWorkspaceChange?: vscode.Event<void>;
  onProfileChange?: vscode.Event<void>;
}

export function registerMcpServer(
  catalog: AgentCatalog,
  version: string,
  log: vscode.LogOutputChannel,
  events: McpServerEvents = {},
): McpServerHandle {
  const lmApi = vscode.lm as unknown as McpProviderApi | undefined;
  const McpHttpCtor = (vscode as unknown as { McpHttpServerDefinition?: McpHttpServerDefCtor }).McpHttpServerDefinition;
  const supported = typeof lmApi?.registerMcpServerDefinitionProvider === 'function' && typeof McpHttpCtor === 'function';

  let running: RunningServer | undefined;
  let starting: Promise<RunningServer | undefined> | undefined;
  let disposed = false;
  let minLogLevel: McpLogLevel = 'info';
  let activeRequests = 0;
  const subscriptions = new Set<string>();
  const pendingNotify = new Set<string>();
  let notifyTimer: ReturnType<typeof setTimeout> | undefined;

  const enabled = (): boolean => vscode.workspace.getConfiguration('openphp.mcp').get<boolean>('enabled', true);

  const broadcastNotification = (method: string, params: Record<string, unknown>): void => {
    const active = running;
    if (!active || active.sseStreams.size === 0) {
      return;
    }
    const payload = `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', method, params })}\n\n`;
    for (const stream of [...active.sseStreams]) {
      if (stream.writableEnded || stream.destroyed) {
        active.sseStreams.delete(stream);
        continue;
      }
      try {
        stream.write(payload);
      } catch {
        active.sseStreams.delete(stream);
      }
    }
  };

  const scheduleResourceNotify = (uris: readonly string[]): void => {
    if (!running || running.sseStreams.size === 0) {
      return;
    }
    let any = false;
    for (const uri of uris) {
      if (subscriptions.has(uri)) {
        pendingNotify.add(uri);
        any = true;
      }
    }
    if (!any) {
      return;
    }
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => {
      notifyTimer = undefined;
      const toSend = [...pendingNotify];
      pendingNotify.clear();
      for (const uri of toSend) {
        if (subscriptions.has(uri)) {
          broadcastNotification('notifications/resources/updated', { uri });
        }
      }
    }, NOTIFY_DEBOUNCE_MS);
  };

  const stop = (): void => {
    clearTimeout(notifyTimer);
    notifyTimer = undefined;
    pendingNotify.clear();
    subscriptions.clear();
    const active = running;
    running = undefined;
    if (!active) {
      return;
    }
    for (const stream of active.sseStreams) {
      if (!stream.writableEnded) {
        try {
          stream.end();
        } catch {
          // Ignore broken pipe on teardown.
        }
      }
    }
    active.sseStreams.clear();
    for (const socket of active.sockets) {
      socket.destroy();
    }
    active.sockets.clear();
    active.server.close();
  };

  /** Validates incoming `MCP-Protocol-Version`: returns version string, or `undefined` if explicitly unsupported. */
  const validateProtocolHeader = (req: http.IncomingMessage): string | undefined => {
    const raw = req.headers['mcp-protocol-version'];
    const header = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (!header) {
      return DEFAULT_PROTOCOL_VERSION;
    }
    return (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(header) ? header : undefined;
  };

  const handleHttpRequest = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    active: { port: number; token: string; sseStreams: Set<http.ServerResponse> },
  ): Promise<void> => {
    const urlPath = (req.url ?? '/').split('?')[0];
    if (urlPath !== MCP_PATH) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    if (!isLoopbackHost(req.headers.host, active.port) || !isAllowedOrigin(req.headers.origin)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }
    if (!hasValidBearerToken(req.headers.authorization, active.token)) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8', 'WWW-Authenticate': 'Bearer' });
      res.end('Unauthorized');
      return;
    }

    const protocolHeader = validateProtocolHeader(req);
    if (!protocolHeader) {
      sendJson(res, 400, {
        jsonrpc: '2.0',
        id: null,
        error: { code: JSON_RPC_INVALID_REQUEST, message: `Unsupported MCP-Protocol-Version header. Supported: ${SUPPORTED_PROTOCOL_VERSIONS.join(', ')}` },
      }, DEFAULT_PROTOCOL_VERSION);
      return;
    }

    const method = (req.method ?? 'GET').toUpperCase();
    if (method === 'DELETE') {
      clearTimeout(notifyTimer);
      notifyTimer = undefined;
      subscriptions.clear();
      pendingNotify.clear();
      res.writeHead(200, { 'Cache-Control': 'no-store', 'MCP-Protocol-Version': protocolHeader });
      res.end();
      return;
    }
    if (method === 'GET') {
      const accept = req.headers.accept ?? '';
      if (!accept.includes('text/event-stream')) {
        res.writeHead(405, { Allow: 'POST, GET, DELETE', 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
      }
      if (active.sseStreams.size >= MAX_SSE_STREAMS) {
        res.writeHead(429, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Too Many Streams');
        return;
      }
      res.setTimeout(0);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        'MCP-Protocol-Version': protocolHeader,
      });
      res.on('error', () => active.sseStreams.delete(res));
      res.on('close', () => active.sseStreams.delete(res));
      active.sseStreams.add(res);
      try {
        res.write(': openphp-mcp\n\n');
      } catch {
        active.sseStreams.delete(res);
      }
      return;
    }
    if (method !== 'POST') {
      res.writeHead(405, { Allow: 'POST, GET, DELETE', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const contentType = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') {
      res.writeHead(415, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Unsupported Media Type');
      return;
    }
    const declaredLength = req.headers['content-length'];
    if (declaredLength !== undefined) {
      const len = Number(Array.isArray(declaredLength) ? declaredLength[0] : declaredLength);
      if (!Number.isFinite(len) || len < 0 || len > MAX_BODY_BYTES) {
        res.writeHead(413, { Connection: 'close', 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Payload Too Large');
        return;
      }
    }
    if (activeRequests >= MAX_CONCURRENT_REQUESTS) {
      res.writeHead(429, { 'Retry-After': '1', Connection: 'close', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Too Many Requests');
      return;
    }

    let rawBody: string | 'too-large' | 'timeout' | 'aborted';
    try {
      rawBody = await readBody(req);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }
    if (rawBody === 'aborted') {
      return;
    }
    if (rawBody === 'too-large') {
      res.writeHead(413, { Connection: 'close', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Payload Too Large');
      return;
    }
    if (rawBody === 'timeout') {
      if (!res.headersSent) {
        res.writeHead(408, { Connection: 'close', 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Request Timeout');
      }
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      sendJson(res, 400, { jsonrpc: '2.0', id: null, error: { code: JSON_RPC_PARSE_ERROR, message: 'Parse error: invalid JSON.' } }, protocolHeader);
      return;
    }

    activeRequests++;
    const cts = new vscode.CancellationTokenSource();
    const ac = new AbortController();
    const onClose = (): void => {
      if (!res.writableEnded) {
        cts.cancel();
        ac.abort();
      }
    };
    req.on('aborted', onClose);
    res.on('close', onClose);

    const handlers: McpHandlers = {
      serverInfo: { name: 'openphp', title: 'OpenPHP Language Server', version, icons: [OPENPHP_ICON] },
      instructions: SERVER_INSTRUCTIONS,
      listTools: () => catalog.listMcpTools(),
      callTool: (name, args) => catalog.callTool(name, args, cts.token),
      listResources: () => catalog.listResources(),
      listResourceTemplates: () => catalog.listResourceTemplates(),
      readResource: (uri) => catalog.readResource(uri, cts.token),
      subscribeResource: (uri) => {
        if (!SUBSCRIBABLE_RESOURCES.has(uri)) {
          return false;
        }
        subscriptions.add(uri);
        return true;
      },
      unsubscribeResource: (uri) => {
        subscriptions.delete(uri);
        pendingNotify.delete(uri);
      },
      listPrompts: () => catalog.listPrompts(),
      getPrompt: (name, args) => catalog.getPrompt(name, args, cts.token),
      complete: (ref, arg) => catalog.complete(ref, arg),
      setLogLevel: (level) => {
        minLogLevel = level;
        log.debug(`OpenPHP MCP client set log level to ${minLogLevel}`);
      },
    };

    try {
      let replyVersion = protocolHeader;
      if (Array.isArray(parsed)) {
        if (parsed.length === 0 || parsed.length > MAX_BATCH_SIZE) {
          sendJson(res, 400, {
            jsonrpc: '2.0',
            id: null,
            error: { code: JSON_RPC_INVALID_REQUEST, message: `Invalid Request: batch size must be 1..${MAX_BATCH_SIZE}.` },
          }, protocolHeader);
          return;
        }
        const responses: JsonRpcResponse[] = [];
        for (const item of parsed) {
          const reply = await handleMcpMessage(item, handlers, ac.signal);
          if (reply) {
            const negotiated = (reply.result as { protocolVersion?: unknown } | undefined)?.protocolVersion;
            if (typeof negotiated === 'string') {
              replyVersion = negotiated;
            }
            responses.push(reply);
          }
        }
        if (res.writableEnded) {
          return;
        }
        if (responses.length === 0) {
          res.writeHead(202, { 'Cache-Control': 'no-store', 'MCP-Protocol-Version': replyVersion });
          res.end();
        } else {
          sendJson(res, 200, responses, replyVersion);
        }
        return;
      }

      const reply = await handleMcpMessage(parsed, handlers, ac.signal);
      if (res.writableEnded) {
        return;
      }
      if (!reply) {
        res.writeHead(202, { 'Cache-Control': 'no-store', 'MCP-Protocol-Version': replyVersion });
        res.end();
        return;
      }
      const negotiated = (reply.result as { protocolVersion?: unknown } | undefined)?.protocolVersion;
      if (typeof negotiated === 'string') {
        replyVersion = negotiated;
      }
      sendJson(res, 200, reply, replyVersion);
    } finally {
      activeRequests--;
      req.off('aborted', onClose);
      res.off('close', onClose);
      cts.dispose();
    }
  };

  const ensureStarted = async (): Promise<RunningServer | undefined> => {
    if (disposed || !enabled()) {
      return undefined;
    }
    if (running) {
      return running;
    }
    if (starting) {
      return starting;
    }
    starting = new Promise<RunningServer | undefined>((resolve, reject) => {
      const token = randomBytes(32).toString('hex');
      const sockets = new Set<Socket>();
      const sseStreams = new Set<http.ServerResponse>();
      const state = { port: 0, token, sseStreams };
      const server = http.createServer((req, res) => {
        void handleHttpRequest(req, res, state).catch((error) => {
          log.debug(`MCP request failed: ${error instanceof Error ? error.message : String(error)}`);
          if (!res.headersSent && !res.destroyed) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Internal Server Error');
          }
        });
      });
      server.headersTimeout = HTTP_TIMEOUT_MS;
      server.keepAliveTimeout = HTTP_TIMEOUT_MS;
      // Disable overall request timeout so long test/analyzer runs and SSE streams are not cut off; body reads use BODY_READ_TIMEOUT_MS.
      server.requestTimeout = 0;
      server.on('connection', (socket) => {
        sockets.add(socket);
        socket.on('close', () => sockets.delete(socket));
      });
      const onStartupError = (error: Error): void => {
        server.close();
        reject(error);
      };
      server.once('error', onStartupError);
      server.listen(0, '127.0.0.1', () => {
        server.off('error', onStartupError);
        server.on('error', (error) => log.debug(`MCP server error: ${error.message}`));
        if (disposed || !enabled()) {
          server.close();
          resolve(undefined);
          return;
        }
        state.port = (server.address() as AddressInfo).port;
        const started: RunningServer = { server, port: state.port, token, sockets, sseStreams };
        running = started;
        log.info(`OpenPHP MCP server listening on http://127.0.0.1:${state.port}${MCP_PATH}`);
        resolve(started);
      });
    });
    try {
      return await starting;
    } finally {
      starting = undefined;
    }
  };

  const didChange = new vscode.EventEmitter<void>();
  const disposables: vscode.Disposable[] = [
    didChange,
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('openphp.mcp.enabled')) {
        if (!enabled()) {
          stop();
        }
        didChange.fire();
      }
    }),
    vscode.languages.onDidChangeDiagnostics(() => {
      scheduleResourceNotify(['openphp://diagnostics/workspace']);
    }),
    ...(events.onWorkspaceChange ? [events.onWorkspaceChange(() => {
      scheduleResourceNotify(['openphp://project/context', 'openphp://diagnostics/workspace']);
    })] : []),
    ...(events.onProfileChange ? [events.onProfileChange(() => {
      scheduleResourceNotify(['openphp://profile/latest']);
    })] : []),
    {
      dispose: () => {
        disposed = true;
        stop();
      },
    },
  ];

  if (supported) {
    const makeDefinition = (label: string, started: RunningServer): McpHttpServerDef =>
      new McpHttpCtor!(
        label,
        vscode.Uri.parse(`http://127.0.0.1:${started.port}${MCP_PATH}`),
        { Authorization: `Bearer ${started.token}` },
        version,
      );
    disposables.push(
      lmApi!.registerMcpServerDefinitionProvider!(MCP_PROVIDER_ID, {
        onDidChangeMcpServerDefinitions: didChange.event,
        async provideMcpServerDefinitions() {
          if (!enabled()) {
            return [];
          }
          try {
            const started = await ensureStarted();
            return started ? [makeDefinition('OpenPHP', started)] : [];
          } catch (error) {
            log.error(`Failed to start OpenPHP MCP server: ${error instanceof Error ? error.message : String(error)}`);
            return [];
          }
        },
        async resolveMcpServerDefinition(server) {
          try {
            const started = await ensureStarted();
            return started ? makeDefinition(server.label, started) : undefined;
          } catch (error) {
            log.error(`Failed to resolve OpenPHP MCP server: ${error instanceof Error ? error.message : String(error)}`);
            return undefined;
          }
        },
      }),
    );
  }

  return {
    disposables,
    supported,
    async endpoint() {
      const started = await ensureStarted();
      return started ? { url: `http://127.0.0.1:${started.port}${MCP_PATH}`, token: started.token } : undefined;
    },
  };
}
