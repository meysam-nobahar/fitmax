/**
 * Synchronous PostgreSQL backend.
 *
 * PostgreSQL drivers are asynchronous, but ~200 call sites in this codebase use
 * the synchronous `node:sqlite` shape (`db.prepare(sql).get(...)`,
 * `.all(...)`, `.run(...)`, `db.exec(sql)`). Rather than rewriting every route,
 * the async `pg` connection runs in a worker thread and each call blocks the
 * calling thread on `Atomics.wait()` until the worker publishes the result in a
 * SharedArrayBuffer.
 *
 * This keeps request handlers synchronous, so a transaction started with
 * `db.exec('BEGIN')` cannot be interleaved with another request.
 */
import { Worker } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { appendReturningId, canReturnId, toPgSql } from './dialect.js';

const BUFFER_BYTES = 32 * 1024 * 1024;
const INIT_TIMEOUT_MS = 20000;
const QUERY_TIMEOUT_MS = 20000;

/**
 * Locate the worker file. It normally sits next to this module, but bundled
 * serverless builds may place it relative to the deployment root instead — try
 * both before giving up.
 */
function resolveWorkerUrl() {
  const candidates = [
    new URL('./pgWorker.mjs', import.meta.url),
    pathToFileURL(path.join(process.cwd(), 'server', 'db', 'pgWorker.mjs')),
    pathToFileURL(path.join(process.cwd(), 'pgWorker.mjs')),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(fileURLToPath(candidate))) return candidate;
    } catch { /* try the next candidate */ }
  }
  return candidates[0];
}

export class PgBackend {
  constructor(connectionString) {
    this.dialect = 'pg';
    this.sab = new SharedArrayBuffer(BUFFER_BYTES);
    this.header = new Int32Array(this.sab, 0, 4);
    this.data = new Uint8Array(this.sab, 16);
    this.decoder = new TextDecoder();

    this.worker = new Worker(resolveWorkerUrl(), {
      workerData: { sab: this.sab, connectionString },
    });
    this.worker.on('error', () => { /* surfaced by the wait timeout */ });
    // Do not keep the process alive just for the worker (CLI scripts exit).
    this.worker.unref();

    const ready = this.#wait(INIT_TIMEOUT_MS);
    if (!ready.ok) {
      throw new Error(`PostgreSQL connection failed: ${ready.error}`);
    }
    this.connected = true;
  }

  /** Block until the worker publishes a payload, then parse it. */
  #wait(timeoutMs) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      if (Atomics.load(this.header, 0) === 1) {
        const length = Atomics.load(this.header, 1);
        const json = this.decoder.decode(this.data.subarray(0, length));
        Atomics.store(this.header, 0, 0);
        Atomics.store(this.header, 1, 0);
        return JSON.parse(json);
      }
      const left = deadline - Date.now();
      if (left <= 0) {
        throw new Error('PostgreSQL did not respond in time');
      }
      Atomics.wait(this.header, 0, 0, left);
    }
  }

  #call(op, sql, params) {
    if (!this.connected) throw new Error('PostgreSQL backend is not connected');
    this.worker.postMessage({ op, sql, params });
    const message = this.#wait(QUERY_TIMEOUT_MS);
    if (!message.ok) {
      const err = new Error(message.error || 'PostgreSQL error');
      if (message.code) err.code = message.code;
      if (message.detail) err.detail = message.detail;
      throw err;
    }
    return message.result;
  }

  exec(sql) {
    this.#call('exec', toPgSql(sql), undefined);
  }

  prepare(sql) {
    const text = toPgSql(sql);
    const withReturning = canReturnId(text) ? appendReturningId(text) : text;

    const normalise = (params) => params.map((p) => (p === undefined ? null : p));

    return {
      run: (...params) => {
        const result = this.#call('query', withReturning, normalise(params));
        return {
          changes: result.rowCount ?? 0,
          lastInsertRowid: result.rows?.[0]?.id ?? 0,
        };
      },
      get: (...params) => {
        const result = this.#call('query', text, normalise(params));
        return result.rows?.[0];
      },
      all: (...params) => {
        const result = this.#call('query', text, normalise(params));
        return result.rows ?? [];
      },
    };
  }

  close() {
    this.connected = false;
    this.worker.terminate();
  }
}

export default PgBackend;
