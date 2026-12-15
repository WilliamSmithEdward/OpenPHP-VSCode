/**
 * Xdebug's profiles, in the Callgrind format: what each function cost itself,
 * what it cost with the calls it made, who called it and what it called.
 *
 * Xdebug writes a block for each function, with lines of `position cost...`
 * for the function's own cost, and after each `calls=` line the cost of that
 * call, callees included. A name is written once in full with a number,
 * `fn=(4) {main}`, and after that by the number alone. Blocks for the same
 * function are added together.
 */

export interface ProfiledCall {
  /** The function at the other end of the call. */
  name: string;
  calls: number;
  /** The cost of the calls, callees included, one number per event. */
  cost: number[];
}

export interface ProfiledFunction {
  name: string;
  /** The file it is in, as PHP saw it, and the line of its first cost; undefined for PHP's own functions. */
  file?: string;
  line?: number;
  /** How many times it was called; the script's entry point counts once. */
  calls: number;
  /** What it cost itself, and with its callees, one number per event. */
  self: number[];
  inclusive: number[];
  callers: ProfiledCall[];
  callees: ProfiledCall[];
}

export interface Profile {
  /** The script that was profiled. */
  command?: string;
  /** The events counted, as the file names them: `Time_(10ns)`, `Memory_(bytes)`. */
  events: string[];
  /** Nanoseconds in one unit of the first event, when that is a time with a unit the file states. */
  nanoseconds?: number;
  functions: ProfiledFunction[];
}

const UNITS: Record<string, number> = { ns: 1, us: 1e3, ms: 1e6, s: 1e9 };

/** Reads a Callgrind file. Lines it does not know are skipped, as the format allows. */
export function parseProfile(text: string): Profile {
  const names = new Map<string, string>();
  /** A name written as `(4) name` or `(4)`; plain names are taken as they are. */
  const named = (value: string, kind: string): string => {
    const match = /^\((\d+)\)(?:\s(.*))?$/.exec(value);
    if (!match) {
      return value;
    }
    const key = `${kind}${match[1]}`;
    if (match[2] !== undefined) {
      names.set(key, match[2]);
    }
    return names.get(key) ?? value;
  };
  const byName = new Map<string, ProfiledFunction>();
  const fn = (name: string): ProfiledFunction => {
    let found = byName.get(name);
    if (!found) {
      found = { name, calls: 0, self: [], inclusive: [], callers: [], callees: [] };
      byName.set(name, found);
    }
    return found;
  };
  const add = (into: number[], from: number[]): void => {
    from.forEach((value, n) => {
      into[n] = (into[n] ?? 0) + value;
    });
  };
  const edgeIndex = new WeakMap<ProfiledCall[], Map<string, ProfiledCall>>();
  const edge = (list: ProfiledCall[], name: string, calls: number, cost: number[]): void => {
    let byName = edgeIndex.get(list);
    if (!byName) {
      byName = new Map();
      edgeIndex.set(list, byName);
    }
    let found = byName.get(name);
    if (!found) {
      found = { name, calls: 0, cost: [] };
      list.push(found);
      byName.set(name, found);
    }
    found.calls += calls;
    add(found.cost, cost);
  };

  const profile: Profile = { events: [], functions: [] };
  let file: string | undefined;
  let current: ProfiledFunction | undefined;
  let calleeFile: string | undefined;
  let callee: string | undefined;
  /** Set by a `calls=` line: the next cost line is the call's. */
  let pendingCalls: number | undefined;
  for (const raw of text.split('\n')) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const assign = /^(\w+)[=:]\s?(.*)$/.exec(line);
    if (assign) {
      const [, key, value] = assign;
      if (key === 'fl' || key === 'fi' || key === 'fe') {
        file = named(value, 'fl');
      } else if (key === 'fn') {
        current = fn(named(value, 'fn'));
        if (current.file === undefined && file && !file.startsWith('php:')) {
          current.file = file;
        }
        calleeFile = undefined;
      } else if (key === 'cfl' || key === 'cfi') {
        calleeFile = named(value, 'fl');
      } else if (key === 'cfn') {
        callee = named(value, 'fn');
        const target = fn(callee);
        if (target.file === undefined && calleeFile && !calleeFile.startsWith('php:')) {
          target.file = calleeFile;
        }
      } else if (key === 'calls') {
        pendingCalls = Number(value.split(/\s+/)[0]) || 0;
      } else if (key === 'cmd') {
        profile.command = value;
      } else if (key === 'events') {
        profile.events = value.trim().split(/\s+/);
        const unit = /^Time_?\((\d*)\s*(ns|us|ms|s)\)$/i.exec(profile.events[0] ?? '');
        profile.nanoseconds = unit ? (Number(unit[1]) || 1) * UNITS[unit[2].toLowerCase()] : undefined;
      }
      continue;
    }
    // A cost line: a position, then one number per event. `+n`, `-n` and `*` are positions relative to the last.
    const parts = line.trim().split(/\s+/);
    if (!current || parts.length < 2 || !/^[+-]?\d+$|^\*$/.test(parts[0])) {
      continue;
    }
    const cost = parts.slice(1).map(Number);
    if (cost.some(Number.isNaN)) {
      continue;
    }
    if (pendingCalls !== undefined && callee !== undefined) {
      edge(current.callees, callee, pendingCalls, cost);
      const target = fn(callee);
      edge(target.callers, current.name, pendingCalls, cost);
      target.calls += pendingCalls;
      add(current.inclusive, cost);
      pendingCalls = undefined;
    } else {
      add(current.self, cost);
      add(current.inclusive, cost);
      if (current.line === undefined && /^\d+$/.test(parts[0]) && current.file) {
        current.line = Number(parts[0]);
      }
    }
  }
  for (const found of byName.values()) {
    // The entry point is called by nothing in the file, and ran once.
    found.calls ||= 1;
    // Every function's numbers are as long as the events, so a reader can index them.
    for (const list of [found.self, found.inclusive]) {
      for (let n = 0; n < profile.events.length; n++) {
        list[n] ??= 0;
      }
    }
  }
  profile.functions = [...byName.values()];
  return profile;
}

/** A cost in the profile's first event as a person reads it: `12.4 ms` for a time with a known unit, else the number. */
export function formatCost(value: number, nanoseconds: number | undefined): string {
  if (nanoseconds === undefined) {
    return value.toLocaleString('en-US');
  }
  const ns = value * nanoseconds;
  return ns >= 1e9 ? `${(ns / 1e9).toFixed(2)} s` : ns >= 1e6 ? `${(ns / 1e6).toFixed(1)} ms` : ns >= 1e3 ? `${(ns / 1e3).toFixed(1)} µs` : `${ns} ns`;
}

/** A byte count or signed memory delta as a person reads it: `424 B`, `12.4 KB`, `-4.0 KB`, `1.5 MB`. */
export function formatBytes(bytes: number): string {
  const sign = bytes < 0 ? '-' : '';
  const abs = Math.abs(bytes);
  if (abs >= 1024 * 1024 * 1024) {
    return `${sign}${(abs / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (abs >= 1024 * 1024) {
    return `${sign}${(abs / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (abs >= 1024) {
    return `${sign}${(abs / 1024).toFixed(1)} KB`;
  }
  return `${sign}${abs} B`;
}
