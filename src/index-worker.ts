/**
 * Worker-thread entry point for parallel cold workspace indexing. Reads local
 * files, parses them in outline mode (unless a file mentions framework hooks or
 * container calls that live inside bodies), and streams batches of FileInfo,
 * word filters, and line-start tables back to the extension host.
 */
import { open } from 'node:fs/promises';
import { parentPort, workerData } from 'node:worker_threads';
import { magentoXml } from './core/magento';
import { indexDoc } from './core/service';
import type { FileInfo } from './core/symbols';
import { wordFilterAndLines } from './core/words';

export interface WorkerInput {
  files: { uri: string; fsPath: string }[];
  maxSize: number;
}

export interface WorkerIndexedItem {
  uri: string;
  info: FileInfo;
  words?: Uint32Array;
  lines: Int32Array;
  mtimeMs: number;
  size: number;
}

export type WorkerMessage =
  | { type: 'batch'; items: WorkerIndexedItem[] }
  | { type: 'done' };

const BATCH_SIZE = 64;
const WORKER_IO_CONCURRENCY = 8;
const isMagentoXml = (uri: string): boolean => /\/(di|extension_attributes|events)\.xml$/i.test(uri);
const decoder = new TextDecoder();

function lineStartsOf(src: string): Int32Array {
  const starts: number[] = [0];
  for (let i = src.indexOf('\n'); i >= 0; i = src.indexOf('\n', i + 1)) {
    starts.push(i + 1);
  }
  return Int32Array.from(starts);
}

async function run(): Promise<void> {
  const port = parentPort;
  if (!port) {
    return;
  }
  const { files, maxSize } = workerData as WorkerInput;
  let batch: WorkerIndexedItem[] = [];
  const flush = (): void => {
    if (batch.length > 0) {
      const transfer: ArrayBuffer[] = [];
      for (const it of batch) {
        if (it.words) {
          transfer.push(it.words.buffer as ArrayBuffer);
        }
        transfer.push(it.lines.buffer as ArrayBuffer);
      }
      port.postMessage({ type: 'batch', items: batch } satisfies WorkerMessage, transfer);
      batch = [];
    }
  };
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < files.length) {
      const item = files[next++];
      try {
        const fh = await open(item.fsPath, 'r');
        let mtimeMs: number;
        let size: number;
        let bytes: Buffer;
        try {
          const st = await fh.stat();
          if (st.size > maxSize) {
            continue;
          }
          mtimeMs = st.mtimeMs;
          size = st.size;
          bytes = await fh.readFile();
        } finally {
          await fh.close();
        }
        if (bytes.length > maxSize) {
          continue;
        }
        const src = decoder.decode(bytes);
        const xml = isMagentoXml(item.uri) ? magentoXml(item.uri, src) : undefined;
        if (xml) {
          batch.push({ uri: item.uri, info: xml, lines: lineStartsOf(src), mtimeMs, size });
        } else {
          const info = indexDoc(item.uri, src);
          const { words, lines } = wordFilterAndLines(src);
          batch.push({ uri: item.uri, info, words, lines, mtimeMs, size });
        }
        if (batch.length >= BATCH_SIZE) {
          flush();
        }
      } catch {
        // File vanished or became unreadable mid-scan; skip quietly.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(WORKER_IO_CONCURRENCY, files.length) }, worker));
  flush();
  port.postMessage({ type: 'done' } satisfies WorkerMessage);
}

void run();
