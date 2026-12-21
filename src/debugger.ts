/**
 * The step debugger. VS Code speaks the Debug Adapter Protocol; Xdebug speaks
 * DBGp and connects to the editor, not the other way round. This adapter runs
 * inside the extension, listens for Xdebug, and translates between the two.
 * Each connection from Xdebug (one per PHP request or script) is a thread.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import * as net from 'node:net';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import * as vscode from 'vscode';
import { globToRegExp, matchesAny } from './core/glob';
import {
  controlReply, describeProperty, encodeCommand, hitCondition, interpolate, PacketReader, parseXml, proxyReply, samePath, textOf, toLocalPath, toServerPath, toServerUri,
  type PathMappings, type Xml,
} from './core/dbgp';
import { activeFolder, offerBrowser, phpFileOf, serverRoot } from './launchpad';

const TYPE = 'openphp';

/** The attributes of a launch configuration; package.json documents them. */
interface LaunchArgs {
  program?: string;
  /** Instead of a program, PHP's built-in web server on this address, every request it answers debugged. */
  serve?: string;
  /** The folder the server serves, relative to `cwd`. */
  documentRoot?: string;
  cwd?: string;
  args?: string[];
  env?: Record<string, string>;
  runtimeExecutable?: string;
  runtimeArgs?: string[];
  port?: number;
  hostname?: string;
  pathMappings?: PathMappings;
  stopOnEntry?: boolean;
  /** Xdebug features to set for each connection, over the defaults (`max_children`, `max_data`, `max_depth`). */
  xdebugSettings?: Record<string, number | string>;
  /** Files, as globs, that stepping does not stop in. */
  skipFiles?: string[];
  /** Exception classes, as globs over the class name, that do not pause when exceptions do. */
  ignoreExceptions?: string[];
  /** A DBGp proxy to register with, which hands this session Xdebug's connections that carry the key. */
  proxy?: { host?: string; port?: number; key?: string };
  /** Profile the program too, writing to `profileOutput`, and open the profile when it ends. */
  profile?: boolean;
  profileOutput?: string;
}

/** How long a DBGp proxy has to answer a registration, and Xdebug's control socket a pause. */
const ASK_TIMEOUT_MS = 5000;

interface Request {
  seq: number;
  command: string;
  arguments?: Record<string, any>;
}

interface SourceBreakpoint {
  line: number;
  condition?: string;
  hitCondition?: string;
  /** A logpoint's message: it prints this and goes on instead of pausing. */
  logMessage?: string;
  /** A function breakpoint's function, `name` or `Class::method`; it has no line. */
  name?: string;
}

/** The key function breakpoints are kept under, beside each file's line breakpoints. No file has this path. */
const CALLS = '\0calls';

/** What Xdebug is told for a function breakpoint: `-m` the function, and `-a` the class for a method. */
function callTarget(name: string): Record<string, string> {
  const [cls, method] = name.trim().replace(/^\\/, '').split('::');
  return method === undefined ? { m: cls } : { a: cls, m: method };
}

/** What a frame, scope or expandable variable id stands for. */
interface Ref {
  engine: Engine;
  depth: number;
  context?: number;
  fullname?: string;
  /** Children that came with the value and cannot be asked for again, as after `eval`. */
  loaded?: Xml[];
  /** How many children the value has; past a page of them the editor asks for them a range at a time. */
  count?: number;
}

/** How many children Xdebug sends with a value at once (its `max_children`) unless `xdebugSettings` says otherwise. */
const PAGE = 100;

const baseName = (path: string): string => path.split(/[\\/]/).pop()!;
const errorOf = (response: Xml): string | undefined => {
  const error = response.children.find((child) => child.name === 'error');
  return error && (error.children.find((child) => child.name === 'message')?.text || `Xdebug error ${error.attrs.code}`);
};

/**
 * Sends one command over a connection of its own and reads the answer, which `read` recognizes once it is whole.
 * The other end may close the connection once it has answered.
 */
const MAX_ASK_BYTES = 1024 * 1024;

function ask<T>(target: net.NetConnectOpts, command: string, read: (text: string) => T | undefined, who: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;
    const socket = net.connect(target, () => socket.write(command));
    const fail = (err: Error): void => {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      reject(err);
    };
    const settle = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      socket.destroy();
      const reply = read(Buffer.concat(chunks).toString('utf8'));
      if (reply) {
        resolve(reply);
      } else {
        reject(new Error(vscode.l10n.t("No answer to '{0}' from {1}.", command.split(/[\s\0]/)[0], who)));
      }
    };
    socket.setTimeout(ASK_TIMEOUT_MS, settle);
    socket.on('data', (chunk: Buffer) => {
      if (settled) {
        return;
      }
      totalBytes += chunk.byteLength;
      if (totalBytes > MAX_ASK_BYTES) {
        fail(new Error(vscode.l10n.t("No answer to '{0}' from {1}.", command.split(/[\s\0]/)[0], who)));
        return;
      }
      chunks.push(chunk);
      if (read(Buffer.concat(chunks).toString('utf8'))) {
        settle();
      }
    });
    socket.on('end', settle);
    socket.on('error', (error) => fail(new Error(vscode.l10n.t('Could not reach {0}: {1}', who, error.message))));
  });
}

/** One connection from Xdebug. */
class Engine {
  name = 'PHP';
  /** True between a run or step command and the break that answers it; Xdebug reads nothing meanwhile. */
  running = false;
  /** The engine's breakpoint ids by local file, so a file's set can be replaced. */
  readonly breakpoints = new Map<string, string[]>();
  exceptionBreakpoint?: string;
  /** The exception that paused this engine on the current break, for DAP `exceptionInfo`. */
  lastException?: { id: string; message?: string };
  /** What the function a step just left returned, when Xdebug says. */
  returned?: Xml;
  /** The name of Xdebug's control socket, which can pause a running script on the machine PHP runs on. */
  control?: string;
  /** A pause was asked for and the break it causes has not come yet. */
  pausing = false;
  /** Breakpoint changes run one after another, in the order the editor made them. */
  queue: Promise<unknown> = Promise.resolve();
  private readonly reader = new PacketReader();
  private readonly waiting = new Map<string, (response: Xml) => void>();
  private next = 1;

  constructor(readonly id: number, private readonly socket: net.Socket, onPacket: (packet: Xml) => void, onClose: () => void) {
    socket.on('data', (chunk) => {
      try {
        for (const packet of this.reader.push(chunk)) {
          const xml = parseXml(packet);
          const waiter = xml.name === 'response' ? this.waiting.get(xml.attrs.transaction_id) : undefined;
          if (waiter) {
            this.waiting.delete(xml.attrs.transaction_id);
            waiter(xml);
          } else {
            onPacket(xml);
          }
        }
      } catch {
        socket.destroy();
      }
    });
    socket.on('error', () => socket.destroy());
    socket.on('close', () => {
      // Whoever still waits for an answer learns that the engine is gone.
      for (const waiter of this.waiting.values()) {
        waiter({ name: 'response', attrs: { status: 'stopped' }, children: [], text: '' });
      }
      this.waiting.clear();
      onClose();
    });
  }

  send(name: string, args?: Record<string, string | number | undefined>, data?: string): Promise<Xml> {
    if (this.socket.destroyed) {
      return Promise.resolve({ name: 'response', attrs: { status: 'stopped' }, children: [], text: '' });
    }
    const id = this.next++;
    return new Promise((resolve) => {
      this.waiting.set(String(id), resolve);
      this.socket.write(encodeCommand(name, id, args, data));
    });
  }

  get closed(): boolean {
    return this.socket.destroyed;
  }

  /** Ends the script and the connection. */
  stop(): void {
    this.socket.end(encodeCommand('stop', this.next++));
  }
}

class Session implements vscode.DebugAdapter {
  private readonly emitter = new vscode.EventEmitter<vscode.DebugProtocolMessage>();
  readonly onDidSendMessage = this.emitter.event;
  private seq = 1;
  private args: LaunchArgs = {};
  private port = 0;
  private server?: net.Server;
  private child?: ChildProcess;
  private connected = false;
  /** Registered with the launch configuration's DBGp proxy. */
  private registered = false;
  /** Said once that Xdebug runs a file the editor cannot find. */
  private warnedUnmapped = false;
  private readonly engines = new Map<number, Engine>();
  private readonly sockets = new Set<net.Socket>();
  private shuttingDown = false;
  private disposed = false;
  private nextEngine = 1;
  private readonly refs = new Map<number, Ref>();
  private nextRef = 1;
  private readonly breakpoints = new Map<string, SourceBreakpoint[]>();
  private breakOnExceptions = false;
  private configure!: () => void;
  private readonly configured = new Promise<void>((resolve) => (this.configure = resolve));

  private readonly handlers: Record<string, (args: Record<string, any>) => unknown> = {
    initialize: () => ({
      supportsConfigurationDoneRequest: true,
      supportsConditionalBreakpoints: true,
      supportsHitConditionalBreakpoints: true,
      supportsLogPoints: true,
      supportsFunctionBreakpoints: true,
      supportsEvaluateForHovers: true,
      supportsSetVariable: true,
      supportsSetExpression: true,
      supportsExceptionInfoRequest: true,
      exceptionBreakpointFilters: [{ filter: 'all', label: vscode.l10n.t('Exceptions and Errors') }],
    }),
    exceptionInfo: async (args) => {
      const engine = this.engine(args.threadId);
      const info = engine.lastException;
      if (!info) {
        return { exceptionId: 'Exception', breakMode: 'always' };
      }
      const stack = await engine.send('stack_get').catch(() => undefined);
      const frames = stack?.children.filter((child) => child.name === 'stack').map((frame) => {
        const local = toLocalPath(frame.attrs.filename ?? '', this.args.pathMappings) ?? frame.attrs.filename ?? '';
        const where = frame.attrs.where ?? '{main}';
        return `${where} (${local}:${frame.attrs.lineno ?? '?'})`;
      }) ?? [];
      return {
        exceptionId: info.id,
        description: info.message || undefined,
        breakMode: 'always',
        details: {
          typeName: info.id,
          message: info.message || undefined,
          stackTrace: frames.length > 0 ? frames.join('\n') : undefined,
        },
      };
    },
    launch: async (args) => {
      this.args = args;
      this.port = await this.listen(args.port ?? 9003, args.hostname ?? '127.0.0.1');
      if (args.proxy) {
        // -m 1: this session takes more than one connection at a time.
        let reply: NonNullable<ReturnType<typeof proxyReply>>;
        try {
          reply = await this.toProxy(`proxyinit -p ${this.port} -k ${this.proxyKey()} -m 1`);
        } catch (error) {
          this.server?.close();
          throw error;
        }
        if (!reply.ok) {
          this.server?.close();
          throw new Error(reply.message ? vscode.l10n.t("The DBGp proxy refused the key '{0}': {1}", this.proxyKey(), reply.message)
            : vscode.l10n.t("The DBGp proxy refused the key '{0}'.", this.proxyKey()));
        }
        if (this.shuttingDown || this.disposed) {
          void this.toProxy(`proxystop -k ${this.proxyKey()}`).catch(() => undefined);
          return;
        }
        this.registered = true;
        this.output('console', `${vscode.l10n.t("Registered with the DBGp proxy for the key '{0}'.", this.proxyKey())}\n`);
      }
      this.event('initialized');
    },
    setBreakpoints: async (args) => {
      const file: string | undefined = args.source?.path;
      const wanted: SourceBreakpoint[] = args.breakpoints ?? [];
      if (!file) {
        return { breakpoints: wanted.map((breakpoint) => ({ verified: false, line: breakpoint.line })) };
      }
      // A hit count the engine cannot count is not set at all, rather than set to pause on every hit.
      const counted = (breakpoint: SourceBreakpoint): boolean => !breakpoint.hitCondition || hitCondition(breakpoint.hitCondition) !== undefined;
      this.breakpoints.set(file, wanted.filter(counted));
      await Promise.all([...this.engines.values()].map((engine) => this.syncFile(engine, file)));
      return {
        breakpoints: wanted.map((breakpoint) => (counted(breakpoint)
          ? { verified: true, line: breakpoint.line }
          : { verified: false, line: breakpoint.line, message: vscode.l10n.t('Xdebug counts hits as 5, >= 5, > 4, == 5 or % 5.') })),
      };
    },
    // A function breakpoint pauses where the function or method is called. Xdebug holds it to a hit count, not a condition.
    setFunctionBreakpoints: async (args) => {
      const wanted: SourceBreakpoint[] = (args.breakpoints ?? []).map((breakpoint: SourceBreakpoint) => ({ ...breakpoint, line: 0 }));
      const usable = (breakpoint: SourceBreakpoint): string | undefined => (breakpoint.condition
        ? vscode.l10n.t('Xdebug cannot hold a function breakpoint to a condition; a hit count works.')
        : breakpoint.hitCondition && hitCondition(breakpoint.hitCondition) === undefined ? vscode.l10n.t('Xdebug counts hits as 5, >= 5, > 4, == 5 or % 5.')
          : !/^\\?[\w\\]+(::\w+)?$/.test(breakpoint.name?.trim() ?? '')
            ? vscode.l10n.t('Name a function, as strlen or App\\helper, or a method, as App\\User::save.') : undefined);
      this.breakpoints.set(CALLS, wanted.filter((breakpoint) => !usable(breakpoint)));
      await Promise.all([...this.engines.values()].map((engine) => this.syncFile(engine, CALLS)));
      return { breakpoints: wanted.map((breakpoint) => (usable(breakpoint) ? { verified: false, message: usable(breakpoint) } : { verified: true })) };
    },
    setExceptionBreakpoints: async (args) => {
      this.breakOnExceptions = args.filters.length > 0;
      await Promise.all([...this.engines.values()].map((engine) => this.syncExceptions(engine)));
    },
    configurationDone: () => {
      this.configure();
      if (this.args.program || this.args.serve) {
        this.spawn();
      }
    },
    // Xdebug reads nothing from the debug connection while the script runs. Its control socket, an abstract Unix socket
    // on the machine PHP runs on, can make it break where it is, and the command that set it running answers.
    pause: async (args) => {
      const engine = this.engine(args.threadId);
      if (!engine.running) {
        return;
      }
      if (!engine.control || process.platform !== 'linux') {
        throw new Error(engine.control
          ? vscode.l10n.t('Xdebug can pause a running script only through a socket on the Linux machine PHP runs on, which the editor cannot reach from here. Set a breakpoint instead.')
          : vscode.l10n.t('This Xdebug offers no control socket to pause a running script through. Set a breakpoint instead.'));
      }
      engine.pausing = true;
      const reply = await ask({ path: `\0${engine.control}` }, 'pause -i 1', controlReply, vscode.l10n.t("Xdebug's control socket"))
        .catch((error: Error) => ({ ok: false, message: `${error.message}. ${vscode.l10n.t('The socket is reachable only on the machine, or in the container, that PHP runs in.')}` }));
      if (!reply.ok) {
        engine.pausing = false;
        throw new Error(reply.message ?? vscode.l10n.t('Xdebug did not pause the script.'));
      }
    },
    threads: () => ({ threads: [...this.engines.values()].map((engine) => ({ id: engine.id, name: engine.name })) }),
    stackTrace: async (args) => {
      const engine = this.engine(args.threadId);
      const stackFrames = (await engine.send('stack_get')).children.filter((child) => child.name === 'stack').map((frame) => {
        const file = toLocalPath(frame.attrs.filename, this.args.pathMappings);
        return {
          id: this.ref({ engine, depth: Number(frame.attrs.level) }),
          name: frame.attrs.where || '{main}',
          line: Number(frame.attrs.lineno),
          column: 1,
          source: file ? { name: baseName(file), path: file } : undefined,
        };
      });
      return { stackFrames, totalFrames: stackFrames.length };
    },
    scopes: async (args) => {
      const frame = this.frame(args.frameId);
      const names = await frame.engine.send('context_names', { d: frame.depth });
      return {
        scopes: names.children.filter((child) => child.name === 'context').map((context) => ({
          name: context.attrs.name,
          variablesReference: this.ref({ ...frame, context: Number(context.attrs.id) }),
          // Superglobals and constants are long lists nobody needs on every step.
          expensive: context.attrs.id !== '0',
        })),
      };
    },
    variables: async (args) => {
      const ref = this.frame(args.variablesReference);
      const where = { d: ref.depth, c: ref.context };
      const size = this.pageSize();
      const paged = (ref.count ?? 0) > size;
      if (paged && args.filter === 'named') {
        return { variables: [] };
      }
      // A value with more than a page of children is shown in ranges (`indexedVariables`); a range is read from the
      // pages of Xdebug's that hold it.
      const first = paged ? args.start ?? 0 : 0;
      const end = paged ? first + (args.count || size) : size;
      const pages: Xml[] = [];
      if (!ref.loaded && ref.fullname !== undefined) {
        for (let page = Math.floor(first / size); page * size < end; page++) {
          const got = (await ref.engine.send('property_get', { ...where, n: ref.fullname, ...(page > 0 ? { p: page } : {}) })).children[0]?.children ?? [];
          for (const node of got) {
            if (node.name === 'property') {
              pages.push(node);
            }
          }
        }
      }
      const skip = paged ? first - Math.floor(first / size) * size : 0;
      const nodes = ref.loaded
        ?? (ref.fullname === undefined
          ? (await ref.engine.send('context_get', where)).children
          : pages.slice(skip, skip + end - first));
      // The top frame's Locals begin with what the function just stepped out of returned.
      const returned = !ref.loaded && ref.fullname === undefined && ref.depth === 0 && ref.context === 0 && ref.engine.returned
        ? [{ ...this.variable(ref, ref.engine.returned), name: 'Return value', evaluateName: undefined, presentationHint: { kind: 'virtual', attributes: ['readOnly'] } }] : [];
      return { variables: [...returned, ...nodes.filter((node) => node.name === 'property').map((node) => this.variable(ref, node))] };
    },
    evaluate: async (args) => {
      const ref = args.frameId === undefined ? undefined : this.frame(args.frameId);
      const engine = ref?.engine ?? [...this.engines.values()].find((candidate) => !candidate.running);
      if (!engine) {
        throw new Error(vscode.l10n.t('Nothing is paused to evaluate in.'));
      }
      // A hover reads a variable by name, which cannot run code; anything typed is evaluated in the top frame.
      const response = args.context === 'hover'
        ? await engine.send('property_get', { d: ref?.depth ?? 0, n: args.expression })
        : await engine.send('eval', {}, args.expression);
      const failed = errorOf(response);
      if (failed) {
        throw new Error(failed);
      }
      const node = response.children.find((child) => child.name === 'property');
      const shown = node ? this.variable({ engine, depth: ref?.depth ?? 0 }, node) : { value: '', variablesReference: 0 };
      return { result: shown.value, type: 'type' in shown ? shown.type : undefined, variablesReference: shown.variablesReference };
    },
    // Set Value in the Variables view: a name in a scope, or what a variable's evaluateName says, given any PHP expression.
    setVariable: async (args) => {
      const ref = this.frame(args.variablesReference);
      // An element or property is named by the full name the engine gave it inside what holds it.
      let name: string | undefined = ref.fullname === undefined ? args.name : undefined;
      if (ref.fullname !== undefined) {
        const findIn = (nodes: Xml[]): string | undefined =>
          nodes.find((child) => child.name === 'property' && child.attrs.name === args.name)?.attrs.fullname;
        if (ref.loaded) {
          name = findIn(ref.loaded);
        } else {
          const perPage = Math.max(this.pageSize(), 1);
          const maxPages = Math.min(Math.max(Math.ceil((ref.count ?? perPage) / perPage), 1), 100);
          for (let page = 0; page < maxPages && !name; page++) {
            const response = await ref.engine.send('property_get', { d: ref.depth, c: ref.context, n: ref.fullname, ...(page > 0 ? { p: page } : {}) });
            const props = response.children[0]?.children ?? [];
            name = findIn(props);
            if (props.length < perPage) {
              break;
            }
          }
        }
      }
      if (!name) {
        throw new Error(vscode.l10n.t('{0} cannot be named to the engine.', args.name));
      }
      return this.assign(ref, name, args.value);
    },
    setExpression: async (args) => this.assign(args.frameId === undefined ? undefined : this.frame(args.frameId), args.expression, args.value),
    continue: (args) => this.resume(this.engine(args.threadId), 'run'),
    next: (args) => this.resume(this.engine(args.threadId), 'step_over'),
    stepIn: (args) => this.resume(this.engine(args.threadId), 'step_into'),
    stepOut: (args) => this.resume(this.engine(args.threadId), 'step_out'),
    disconnect: async () => {
      // A proxy that is not told keeps handing the key's connections to a port nothing listens on.
      if (this.registered && this.args.proxy) {
        this.registered = false;
        await this.toProxy(`proxystop -k ${this.proxyKey()}`).catch(() => undefined);
      }
      this.shutdown();
    },
  };

  handleMessage(message: vscode.DebugProtocolMessage): void {
    const request = message as unknown as Request;
    const respond = (success: boolean, rest: object): void =>
      this.send({ type: 'response', request_seq: request.seq, command: request.command, success, ...rest });
    const handler = this.handlers[request.command];
    Promise.resolve()
      .then(() => (handler ? handler(request.arguments ?? {}) : Promise.reject(new Error(vscode.l10n.t("OpenPHP's debugger does not support {0}.", request.command)))))
      .then((body) => respond(true, { body }), (error: Error) => respond(false, { message: error.message }));
  }

  private shutdown(): void {
    if (this.shuttingDown) {
      return;
    }
    this.shuttingDown = true;
    this.configure();
    for (const engine of this.engines.values()) {
      engine.stop();
    }
    this.engines.clear();
    const lingering = [...this.sockets];
    this.sockets.clear();
    if (lingering.length > 0) {
      setTimeout(() => {
        for (const socket of lingering) {
          if (!socket.destroyed) {
            socket.destroy();
          }
        }
      }, 250).unref();
    }
    this.refs.clear();
    this.server?.close();
    this.child?.kill();
  }

  dispose(): void {
    this.shutdown();
    if (!this.disposed) {
      this.disposed = true;
      this.emitter.dispose();
    }
  }

  private send(message: object): void {
    if (this.disposed) {
      return;
    }
    this.emitter.fire({ seq: this.seq++, ...message } as vscode.DebugProtocolMessage);
  }

  private event(event: string, body?: object): void {
    this.send({ type: 'event', event, body });
  }

  private output(category: string, output: string): void {
    this.event('output', { category, output });
  }

  /** How many children Xdebug sends with a value at once: its `max_children`, as the launch configuration sets it. */
  private pageSize(): number {
    const value = Number(this.args.xdebugSettings?.max_children);
    if (!Number.isFinite(value) || value === 0) {
      return PAGE;
    }
    return value < 0 ? Number.MAX_SAFE_INTEGER : Math.floor(value);
  }

  /** Globs as `skipFiles` and `ignoreExceptions` write them, with `\` read as `/` so a namespace is a folder. */
  private globs(patterns: string[] | undefined): RegExp[] {
    return (patterns ?? []).map((pattern) => globToRegExp(pattern.replace(/\\/g, '/').replace(/^\//, '')));
  }

  private ref(ref: Ref): number {
    this.refs.set(this.nextRef, ref);
    return this.nextRef++;
  }

  private frame(id: number): Ref {
    const ref = this.refs.get(id);
    if (!ref) {
      throw new Error(vscode.l10n.t('That frame is gone; the program has moved on.'));
    }
    return ref;
  }

  private engine(id: number): Engine {
    const engine = this.engines.get(id);
    if (!engine) {
      throw new Error(vscode.l10n.t('That PHP process has ended.'));
    }
    return engine;
  }

  private variable(ref: Ref, node: Xml): { name: string; value: string; type: string; evaluateName?: string; variablesReference: number; indexedVariables?: number } {
    const property = describeProperty(node);
    // Only a value the engine can be asked about again by name can be read a page at a time.
    const count = property.fullname === undefined ? undefined : property.childCount;
    return {
      name: property.name,
      value: property.value,
      type: property.type,
      evaluateName: property.fullname,
      variablesReference: property.childCount
        ? this.ref({ ...ref, fullname: property.fullname, loaded: property.fullname === undefined ? property.children : undefined, count })
        : 0,
      indexedVariables: count !== undefined && count > this.pageSize() ? count : undefined,
    };
  }

  /** Gives the place `name` names the value of `value`, a PHP expression, and answers with what it now holds. */
  private async assign(ref: Ref | undefined, name: string, value: string): Promise<{ value: string; type?: string; variablesReference: number }> {
    const engine = ref?.engine ?? [...this.engines.values()].find((candidate) => !candidate.running);
    if (!engine) {
      throw new Error(vscode.l10n.t('Nothing is paused to change.'));
    }
    const where = { d: ref?.depth ?? 0, c: ref?.context, n: name };
    const set = await engine.send('property_set', where, value);
    const failed = errorOf(set) ?? (set.attrs.success === '0' ? `PHP could not set ${name} to ${value}.` : undefined);
    if (failed) {
      throw new Error(failed);
    }
    const node = (await engine.send('property_get', where)).children.find((child) => child.name === 'property');
    const shown = node ? this.variable({ engine, depth: ref?.depth ?? 0, context: ref?.context }, node) : { value, variablesReference: 0 };
    return { value: shown.value, type: 'type' in shown ? shown.type : undefined, variablesReference: shown.variablesReference };
  }

  /** An expression's value as a logpoint prints it: a string as its text, an error in braces. */
  private async value(engine: Engine, expression: string): Promise<string> {
    const response = await engine.send('eval', {}, expression);
    const failed = errorOf(response);
    const node = response.children.find((child) => child.name === 'property');
    return failed ? `{${failed}}` : !node ? '' : node.attrs.type === 'string' ? textOf(node) : describeProperty(node).value;
  }

  /** Listens for Xdebug and yields the port, which is the one asked for unless that was 0. */
  private listen(port: number, hostname: string): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this.accept(socket));
      const onStartError = (error: NodeJS.ErrnoException): void => reject(new Error(error.code === 'EADDRINUSE'
        ? vscode.l10n.t('Port {0} is in use, so Xdebug cannot reach OpenPHP. Stop the other debug session or set "port" in the launch configuration.', port)
        : vscode.l10n.t('Could not listen for Xdebug on {0}: {1}', `${hostname}:${port}`, error.message)));
      server.once('error', onStartError);
      server.listen(port, hostname, () => {
        server.off('error', onStartError);
        if (this.shuttingDown || this.disposed) {
          server.close();
          reject(new Error(vscode.l10n.t('Could not listen for Xdebug on {0}: {1}', `${hostname}:${port}`, 'closed')));
          return;
        }
        server.on('error', (error: NodeJS.ErrnoException) => this.output('stderr', `${error.message}\n`));
        this.server = server;
        resolve((server.address() as net.AddressInfo).port);
      });
    });
  }

  /** The key the proxy knows this session by: the configuration's, else the name the user is logged in under. */
  private proxyKey(): string {
    return this.args.proxy?.key || userInfo().username;
  }

  /**
   * Sends one command to the launch configuration's DBGp proxy and reads its
   * answer. The proxy closes the connection once it has answered, and takes
   * the address to hand connections to from where this one came from.
   */
  private toProxy(command: string): Promise<NonNullable<ReturnType<typeof proxyReply>>> {
    const { host = '127.0.0.1', port = 9001 } = this.args.proxy!;
    return ask({ port, host }, `${command}\0`, proxyReply, vscode.l10n.t('the DBGp proxy at {0}', `${host}:${port}`));
  }

  private accept(socket: net.Socket): void {
    if (this.shuttingDown || this.disposed) {
      socket.destroy();
      return;
    }
    this.sockets.add(socket);
    socket.once('close', () => this.sockets.delete(socket));
    this.connected = true;
    const engine: Engine = new Engine(this.nextEngine++, socket, (packet) => {
      if (packet.name === 'init') {
        void this.start(engine, packet).catch(() => undefined);
      } else if (packet.name === 'stream') {
        this.output(packet.attrs.type === 'stderr' ? 'stderr' : 'stdout', textOf(packet));
      }
    }, () => {
      this.forget(engine);
      if (this.engines.delete(engine.id)) {
        this.event('thread', { reason: 'exited', threadId: engine.id });
      }
    });
  }

  private async start(engine: Engine, init: Xml): Promise<void> {
    const local = toLocalPath(init.attrs.fileuri ?? '', this.args.pathMappings);
    engine.name = baseName(local ?? 'PHP');
    engine.control = init.attrs['xdebug:ctrl_socket'];
    // PHP in a container or on a server names its files by its own paths. Said once: nothing set in a file the editor cannot find is hit.
    if (local && !this.warnedUnmapped && !existsSync(local)) {
      this.warnedUnmapped = true;
      const rawUri = init.attrs.fileuri!.replace(/^file:\/\//, '');
      let remotePath = rawUri;
      try {
        remotePath = decodeURIComponent(rawUri);
      } catch {
        // Malformed percent-encoding in Xdebug fileuri; keep raw path.
      }
      this.output('console', `${vscode.l10n.t(
        'Xdebug is running {0}, which is not a file here as {1}. Breakpoints are hit only in files the editor can find: add a "pathMappings" entry from where PHP sees the files to where they are here.',
        remotePath, local)}\n`);
    }
    // Breakpoints reach the adapter before configurationDone; the script must not start ahead of them.
    await this.configured;
    if (this.shuttingDown || this.disposed || engine.closed) {
      return;
    }
    this.engines.set(engine.id, engine);
    for (const [feature, value] of Object.entries({ max_children: PAGE, max_data: 2048, max_depth: 1, ...this.args.xdebugSettings })) {
      const set = await engine.send('feature_set', { n: feature, v: value });
      if (errorOf(set) || set.attrs.success === '0') {
        this.output('console', `${errorOf(set) ? vscode.l10n.t('Xdebug did not take the setting {0}: {1}', `${feature} = ${value}`, errorOf(set)!)
          : vscode.l10n.t('Xdebug did not take the setting {0}.', `${feature} = ${value}`)}\n`);
      }
    }
    // A step out of a function then reports what it returned. An Xdebug without the feature refuses it, which changes nothing else.
    await engine.send('feature_set', { n: 'breakpoint_include_return_value', v: 1 });
    if (!this.child) {
      // A script this session did not start prints somewhere the editor cannot see, so Xdebug copies it here.
      await engine.send('stdout', { c: 1 });
    }
    await Promise.all([...this.breakpoints.keys()].map((file) => this.syncFile(engine, file)));
    await this.syncExceptions(engine);
    this.event('thread', { reason: 'started', threadId: engine.id });
    this.resume(engine, this.args.stopOnEntry ? 'step_into' : 'run', 'entry');
  }

  /** Replaces the engine's breakpoints in one file with the editor's. */
  private syncFile(engine: Engine, file: string): Promise<unknown> {
    engine.queue = engine.queue.catch(() => undefined).then(async () => {
      for (const id of engine.breakpoints.get(file) ?? []) {
        await engine.send('breakpoint_remove', { d: id });
      }
      const ids: string[] = [];
      for (const breakpoint of this.breakpoints.get(file) ?? []) {
        const set = await engine.send(
          'breakpoint_set',
          {
            ...(file === CALLS ? { t: 'call', ...callTarget(breakpoint.name!) }
              : { t: breakpoint.condition ? 'conditional' : 'line', f: toServerUri(file, this.args.pathMappings), n: breakpoint.line }),
            ...(breakpoint.hitCondition ? hitCondition(breakpoint.hitCondition) : {}),
          },
          breakpoint.condition || undefined,
        );
        if (set.attrs.id) {
          ids.push(set.attrs.id);
        }
      }
      engine.breakpoints.set(file, ids);
    });
    // A running script reads the change at its next break, so the editor is not kept waiting for that.
    return engine.running ? Promise.resolve() : engine.queue;
  }

  private syncExceptions(engine: Engine): Promise<unknown> {
    engine.queue = engine.queue.catch(() => undefined).then(async () => {
      if (this.breakOnExceptions && !engine.exceptionBreakpoint) {
        engine.exceptionBreakpoint = (await engine.send('breakpoint_set', { t: 'exception', x: '*' })).attrs.id;
      } else if (!this.breakOnExceptions && engine.exceptionBreakpoint) {
        await engine.send('breakpoint_remove', { d: engine.exceptionBreakpoint });
        engine.exceptionBreakpoint = undefined;
      }
    });
    return engine.running ? Promise.resolve() : engine.queue;
  }

  private forget(engine: Engine): void {
    for (const [id, ref] of this.refs) {
      if (ref.engine === engine) {
        this.refs.delete(id);
      }
    }
  }

  /** Lets the script go on, and reports where it stops next. The request is answered at once; the stop is an event. */
  private resume(engine: Engine, command: string, firstStop?: string): void {
    this.forget(engine);
    engine.running = true;
    engine.returned = undefined;
    void engine.send(command).then((response) => {
      engine.running = false;
      engine.returned = response.children.find((child) => child.name === 'xdebug:return_value')?.children.find((child) => child.name === 'property');
      if (response.attrs.status !== 'break') {
        // 'stopping' is the script's end with the engine still attached; stop lets PHP exit.
        engine.stop();
        return;
      }
      const message = response.children.find((child) => child.name === 'xdebug:message');
      const exception = message?.attrs.exception;
      // The break a pause asked for stops where it is, past logpoints and skipped files alike.
      const paused = engine.pausing;
      engine.pausing = false;
      if (paused && !exception) {
        this.stopped(engine, 'pause');
        return;
      }
      // A run that stops at a logpoint prints its message and runs on; a step that lands on one pauses there.
      const file = message && toLocalPath(message.attrs.filename ?? '', this.args.pathMappings);
      const logpoint = !exception && command === 'run' && file
        ? [...this.breakpoints].find(([path]) => samePath(path, file))?.[1].find((breakpoint) => breakpoint.line === Number(message.attrs.lineno))?.logMessage
        : undefined;
      if (logpoint !== undefined) {
        void interpolate(logpoint, (expression) => this.value(engine, expression)).then((text) => {
          this.output('console', `${text}\n`);
          this.resume(engine, 'run', firstStop);
        }).catch(() => undefined);
        return;
      }
      // An exception `ignoreExceptions` names runs on. A step that lands in a file `skipFiles` names steps out of it,
      // or goes on stepping over, until it reaches code that is not skipped.
      if (exception && matchesAny(exception.replace(/\\/g, '/'), this.globs(this.args.ignoreExceptions))) {
        this.resume(engine, 'run', firstStop);
        return;
      }
      const skipped = this.globs(this.args.skipFiles);
      if (!exception && command !== 'run' && !firstStop && skipped.length > 0) {
        // The stop on the way out of a function, with what it returned, names the caller's line, though the function
        // is still the top frame: that frame says where it is, as it does for a stop that names no file.
        void (async () => {
          const where = (!engine.returned && file) || toLocalPath((await engine.send('stack_get', { d: 0 })).children.find((child) => child.name === 'stack')?.attrs.filename ?? '', this.args.pathMappings);
          if (where && matchesAny(where.replace(/\\/g, '/'), skipped)) {
            this.resume(engine, command === 'step_into' ? 'step_out' : command, firstStop);
          } else {
            this.stopped(engine, firstStop ?? 'step');
          }
        })().catch(() => undefined);
        return;
      }
      this.stopped(engine, command === 'run' ? 'breakpoint' : firstStop ?? 'step', exception, message?.text);
    }).catch(() => undefined);
  }

  /** Tells the editor the engine has paused, and why: the reason, unless an exception paused it. */
  private stopped(engine: Engine, reason: string, exception?: string, text?: string): void {
    engine.lastException = exception ? { id: exception, message: text } : undefined;
    this.event('stopped', {
      reason: exception ? 'exception' : reason,
      description: exception ? vscode.l10n.t('Paused on {0}', exception) : undefined,
      text: exception ? text : undefined,
      threadId: engine.id,
      allThreadsStopped: false,
    });
  }

  /** Starts the launch configuration's program, or its web server, with Xdebug told to connect to this session. */
  private spawn(): void {
    const args = this.args;
    const program = args.program;
    const folder = program ? vscode.workspace.getWorkspaceFolder(vscode.Uri.file(program)) : vscode.workspace.workspaceFolders?.[0];
    const executable = args.runtimeExecutable ?? vscode.workspace.getConfiguration('openphp', folder?.uri).get<string>('php.executable')!;
    // A server answers request after request, and a profile is opened when the program ends: profiling is for a program.
    const profile = Boolean(args.profile && program);
    // A profile is named after the run's start, so the one this run wrote is told from older ones in the folder.
    const output = args.profileOutput ?? join(tmpdir(), 'openphp-profiles');
    const stamp = `${Date.now()}`;
    if (profile) {
      try {
        mkdirSync(output, { recursive: true });
      } catch (error) {
        this.output('stderr', `${vscode.l10n.t('Could not make the profile folder {0}: {1}', output, (error as Error).message)}\n`);
      }
    }
    const child = spawn(executable, [
      ...(args.runtimeArgs ?? []),
      `-dxdebug.mode=${profile ? 'debug,profile' : 'debug'}`, '-dxdebug.start_with_request=yes', `-dxdebug.client_port=${this.port}`,
      ...(profile ? [`-dxdebug.output_dir=${toServerPath(output, args.pathMappings)}`, `-dxdebug.profiler_output_name=cachegrind.out.${stamp}.%p`] : []),
      ...(program ? [toServerPath(program, args.pathMappings), ...(args.args ?? [])] : ['-S', args.serve!, '-t', args.documentRoot ?? '.']),
    ], { cwd: args.cwd ?? folder?.uri.fsPath, env: { ...process.env, ...args.env }, windowsHide: true });
    this.child = child;
    if (!program) {
      this.output('console', `${vscode.l10n.t('Serving on http://{0}. Each request the server answers is debugged.', args.serve!)}\n`);
    }
    child.stdout.on('data', (chunk: Buffer) => this.output('stdout', chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => this.output('stderr', chunk.toString()));
    child.on('error', (error: NodeJS.ErrnoException) => {
      this.output('stderr', `${vscode.l10n.t("Could not start '{0}': {1}", executable, error.message)}\n`);
      if (error.code === 'ENOENT') {
        const open = vscode.l10n.t('Open Settings');
        void vscode.window.showWarningMessage(
          vscode.l10n.t("PHP was not found at '{0}'. Set openphp.php.executable to the PHP to run.", executable), open,
        ).then((chosen) => chosen === open && vscode.commands.executeCommand('openphp.openSettings', 'openphp.php.executable'));
      }
      this.event('terminated');
    });
    child.on('close', (code) => {
      if (!this.connected && program) {
        this.output('console', `${vscode.l10n.t("The script ran without Xdebug connecting, so no breakpoint could stop it. Check that 'php -v' names Xdebug, and if PHP runs in a container or another machine, that it can reach this one (xdebug.client_host, and \"hostname\" in the launch configuration).")}\n`);
      }
      if (profile) {
        let written: string[] = [];
        try {
          written = readdirSync(output).filter((name) => name.startsWith(`cachegrind.out.${stamp}.`));
        } catch {
          // A folder that cannot be read holds no profile this session can open; the message below says so.
        }
        if (written.length > 0) {
          void vscode.commands.executeCommand('openphp.openProfile', vscode.Uri.file(join(output, written.sort().pop()!)));
        } else {
          this.output('console', `${vscode.l10n.t('Xdebug wrote no profile to {0}. Check that the PHP running the script can write there; for PHP in a container, set "profileOutput" to a folder "pathMappings" maps.', output)}\n`);
        }
      }
      this.event('exited', { exitCode: code ?? 0 });
      this.event('terminated');
    });
  }
}

async function start(name: string, program?: vscode.Uri, profile = false): Promise<void> {
  if (program) {
    await vscode.workspace.textDocuments.find((document) => document.uri.toString() === program.toString())?.save();
  }
  const folder = program ? vscode.workspace.getWorkspaceFolder(program) : vscode.workspace.workspaceFolders?.[0];
  await vscode.debug.startDebugging(folder, { type: TYPE, request: 'launch', name, program: program?.fsPath, ...(profile ? { profile } : {}) });
}

export function registerDebugger(): vscode.Disposable[] {
  return [
    vscode.debug.registerDebugAdapterDescriptorFactory(TYPE, {
      createDebugAdapterDescriptor: () => new vscode.DebugAdapterInlineImplementation(new Session()),
    }),
    vscode.debug.registerDebugConfigurationProvider(TYPE, {
      // F5 in a PHP file with no launch.json debugs that file.
      async resolveDebugConfiguration(folder, config) {
        const document = vscode.window.activeTextEditor?.document;
        // A server serves what the Start Built-in Web Server action would.
        const at = folder ?? vscode.workspace.workspaceFolders?.[0];
        if (config.serve && !config.program && config.documentRoot === undefined && at) {
          config.documentRoot = await serverRoot(at);
        }
        return config.request || document?.languageId !== 'php' || document.uri.scheme !== 'file'
          ? config
          : { type: TYPE, request: 'launch', name: vscode.l10n.t('Debug Current File'), program: document.uri.fsPath };
      },
    }),
    vscode.commands.registerCommand('openphp.debugServer', async () => {
      const folder = activeFolder();
      if (!folder) {
        return vscode.window.showWarningMessage(vscode.l10n.t('Open a folder to serve it.'));
      }
      const address = vscode.workspace.getConfiguration('openphp', folder.uri).get<string>('server.address')!;
      const started = await vscode.debug.startDebugging(folder, { type: TYPE, request: 'launch', name: vscode.l10n.t('Debug {0} on the Built-in Web Server', folder.name), serve: address });
      if (started) {
        await offerBrowser(vscode.l10n.t("PHP's built-in web server is starting on {0}, each request debugged.", address), address);
      }
    }),
    vscode.commands.registerCommand('openphp.debugFile', (resource?: vscode.Uri) => {
      const uri = phpFileOf(resource);
      return uri
        ? start(vscode.l10n.t('Debug {0}', vscode.workspace.asRelativePath(uri, false)), uri)
        : vscode.window.showWarningMessage(vscode.l10n.t('Open a PHP file to debug it.'));
    }),
    vscode.commands.registerCommand('openphp.listenForXdebug', () => start(vscode.l10n.t('Listen for Xdebug'))),
    vscode.commands.registerCommand('openphp.profileFile', (resource?: vscode.Uri) => {
      const uri = phpFileOf(resource);
      return uri
        ? start(vscode.l10n.t('Profile {0}', vscode.workspace.asRelativePath(uri, false)), uri, true)
        : vscode.window.showWarningMessage(vscode.l10n.t('Open a PHP file to profile it.'));
    }),
  ];
}
