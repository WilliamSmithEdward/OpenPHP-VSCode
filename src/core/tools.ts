/**
 * What a project's own PHP tools say, read from their output: the problems
 * PHPStan (`--error-format=json`), Psalm (`--output-format=json`) and
 * PHP_CodeSniffer (`--report=json`) report, the edits PHP CS Fixer makes to a
 * file it reads from stdin (`--diff --format=json`), which it gives as a
 * unified diff, and the text phpcbf writes back for one. Output that is not
 * what these formats say is not read at all.
 */
import type { Edit } from './actions';

export interface ToolProblem {
  /** The file as the tool saw it, perhaps inside a container. */
  file: string;
  /** From 1; 0 when the tool gave none. */
  line: number;
  /** From 1, where the tool gives one. */
  column?: number;
  message: string;
  severity: 'error' | 'warning' | 'information';
  /** The tool's name for the kind of problem: `return.type`, `UndefinedMethod`, `PSR12.Files.FileHeader`. */
  identifier?: string;
}

/** A tool's problems, and the errors that belong to no file. */
export interface ToolReport {
  problems: ToolProblem[];
  general: string[];
}

/** The JSON object in a tool's output. Something a project's bootstrap prints may come first. */
function json(output: string, starts: string): unknown {
  for (const at of [0, output.indexOf(starts)]) {
    if (at >= 0) {
      try {
        return JSON.parse(output.slice(at));
      } catch {
        // Tried from where the object starts next.
      }
    }
  }
  return undefined;
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * PHPStan's report: the problems of each file, and the errors that belong to no
 * file (a configuration it could not read, a run out of memory). A tip is added
 * to its message without the console's colour tags.
 */
export function phpstanReport(output: string): ToolReport | undefined {
  const report = json(output, '{"totals"');
  if (!record(report) || !record(report.totals) || (!record(report.files) && !(Array.isArray(report.files) && report.files.length === 0))) {
    return undefined;
  }
  const problems: ToolProblem[] = [];
  if (record(report.files)) {
    for (const [file, entry] of Object.entries(report.files)) {
      const messages = record(entry) && Array.isArray(entry.messages) ? entry.messages : [];
      for (const each of messages) {
        if (record(each) && typeof each.message === 'string') {
          const tip = typeof each.tip === 'string' ? `\n${each.tip.replace(/<\/?(?:fg=[a-z]+|options=[a-z,]+)?>/g, '')}` : '';
          problems.push({
            file,
            line: typeof each.line === 'number' && each.line > 0 ? each.line : 0,
            message: each.message + tip,
            severity: 'error',
            identifier: typeof each.identifier === 'string' ? each.identifier : undefined,
          });
        }
      }
    }
  }
  const general = Array.isArray(report.errors) ? report.errors.filter((each): each is string => typeof each === 'string') : [];
  return { problems, general };
}

const positive = (value: unknown): number | undefined => (typeof value === 'number' && value > 0 ? value : undefined);

/** Psalm's report: a list of issues, each an error or, below the project's error level, information. */
export function psalmReport(output: string): ToolReport | undefined {
  let report = json(output, '[{"link"');
  if (report === undefined) {
    const emptyAt = output.lastIndexOf('[]');
    if (emptyAt >= 0 && output.slice(emptyAt).trim() === '[]') {
      report = [];
    }
  }
  if (!Array.isArray(report)) {
    return undefined;
  }
  const problems = report.filter(record).filter((each) => typeof each.message === 'string' && typeof each.file_path === 'string').map((each): ToolProblem => ({
    file: each.file_path as string,
    line: positive(each.line_from) ?? 0,
    column: positive(each.column_from),
    message: each.message as string,
    severity: each.severity === 'error' ? 'error' : 'information',
    identifier: typeof each.type === 'string' ? each.type : undefined,
  }));
  return { problems, general: [] };
}

/** PHP_CodeSniffer's report: the errors and warnings of each file, by the sniff that found each. */
export function phpcsReport(output: string): ToolReport | undefined {
  const report = json(output, '{"totals"');
  if (!record(report) || !record(report.totals) || (!record(report.files) && !(Array.isArray(report.files) && report.files.length === 0))) {
    return undefined;
  }
  const problems: ToolProblem[] = [];
  if (record(report.files)) {
    for (const [file, entry] of Object.entries(report.files)) {
      for (const each of record(entry) && Array.isArray(entry.messages) ? entry.messages : []) {
        if (record(each) && typeof each.message === 'string') {
          problems.push({
            file,
            line: positive(each.line) ?? 0,
            column: positive(each.column),
            message: each.message,
            severity: each.type === 'ERROR' ? 'error' : 'warning',
            identifier: typeof each.source === 'string' ? each.source : undefined,
          });
        }
      }
    }
  }
  return { problems, general: [] };
}

/**
 * The text phpcbf wrote back for `src`, which it read from stdin, as one edit of
 * the part that changed: none when nothing did, and undefined when it wrote
 * nothing at all, which is not a file.
 */
export function rewriteEdits(src: string, fixed: string): Edit[] | undefined {
  if (fixed === '') {
    return src === '' ? [] : undefined;
  }
  let start = 0;
  while (start < src.length && start < fixed.length && src[start] === fixed[start]) {
    start++;
  }
  if (start === src.length && start === fixed.length) {
    return [];
  }
  let end = 0;
  while (end < src.length - start && end < fixed.length - start && src[src.length - 1 - end] === fixed[fixed.length - 1 - end]) {
    end++;
  }
  return [{ start, end: src.length - end, text: fixed.slice(start, fixed.length - end) }];
}

/**
 * PHP CS Fixer's changes to `src`, which it read from stdin, as edits: none when
 * it changes nothing or the file does not parse, and undefined when the output
 * is not its report, or the diff does not fit `src`.
 */
export function fixerEdits(output: string, src: string): Edit[] | undefined {
  const report = json(output, '{"about"');
  if (!record(report) || !Array.isArray(report.files)) {
    return undefined;
  }
  const edits: Edit[] = [];
  for (const file of report.files) {
    const made = record(file) && typeof file.diff === 'string' ? diffEdits(file.diff, src) : undefined;
    if (!made) {
      return undefined;
    }
    for (const edit of made) {
      edits.push(edit);
    }
  }
  return edits;
}

/**
 * A unified diff of `src` as edits, one per hunk. Each line the diff says `src`
 * has must be there; otherwise the diff is of another text and gives nothing.
 */
export function diffEdits(diff: string, src: string): Edit[] | undefined {
  // Where each line of src starts, and the line without its "\n" (a "\r" stays, as it does in the diff).
  const starts = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  const breakAtEnd = src.endsWith('\n');
  /** How many lines src has: a line break at the end ends a line rather than starting one. */
  const count = breakAtEnd ? starts.length - 1 : starts.length;
  const lineAt = (n: number): string | undefined => (n < count ? src.slice(starts[n], n + 1 < starts.length ? starts[n + 1] - 1 : src.length) : undefined);
  const lines = diff.split('\n');
  if (lines.at(-1) === '') {
    lines.pop();
  }
  const edits: Edit[] = [];
  let i = 0;
  while (i < lines.length && !lines[i].startsWith('@@')) {
    i++;
  }
  while (i < lines.length) {
    const header = /^@@ -(\d+)(?:,(\d+))? \+\d+(?:,\d+)? @@/.exec(lines[i++]);
    if (!header) {
      return undefined;
    }
    const oldCount = header[2] === undefined ? 1 : Number(header[2]);
    // A hunk that takes nothing away is placed after the line it names.
    let line = oldCount === 0 ? Number(header[1]) : Number(header[1]) - 1;
    const first = line;
    let text = '';
    // The last old line ends without a line break when the diff says so after it; so does the last new line.
    let lastOld = true;
    for (; i < lines.length && !lines[i].startsWith('@@'); i++) {
      const [mark, rest] = [lines[i][0], lines[i].slice(1)];
      if (mark === '\\') {
        const previous = lines[i - 1][0];
        if (previous !== '+') {
          lastOld = false;
        }
        if (previous !== '-') {
          text = text.slice(0, -1);
        }
        continue;
      }
      if (mark === ' ' || mark === '-') {
        if (lineAt(line) !== rest) {
          return undefined;
        }
        line++;
      }
      if (mark === ' ' || mark === '+') {
        text += `${rest}\n`;
      } else if (mark !== '-') {
        return undefined;
      }
    }
    if (line - first !== oldCount) {
      return undefined;
    }
    // Whether the old lines reach the end of src, and so whether the last of them has a line break, must be as src has it.
    const toEnd = line === count && (oldCount > 0 || !breakAtEnd);
    if (line > count || (oldCount > 0 && toEnd && lastOld !== breakAtEnd) || (!lastOld && !toEnd) || (oldCount === 0 && toEnd && !breakAtEnd)) {
      return undefined;
    }
    const start = first < starts.length ? starts[first] : src.length;
    const end = line < starts.length ? starts[line] : src.length;
    edits.push({ start, end, text });
  }
  return edits;
}
