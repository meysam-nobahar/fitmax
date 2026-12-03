/**
 * PostgreSQL worker for the synchronous bridge.
 *
 * The Express handlers use a fully synchronous `db.prepare(...).run/get/all`
 * API (as they did with `node:sqlite`). PostgreSQL only has an async driver, so
 * the (async) `pg` client lives in this worker thread while the HTTP handler
 * blocks on `Atomics.wait()` in the main thread. Results travel back through a
 * SharedArrayBuffer; requests come in over `postMessage`.
 */
import { parentPort, workerData } from 'node:worker_threads';

const { sab, connectionString } = workerData;
const header = new Int32Array(sab, 0, 4); // [0]=ready flag, [1]=payload bytes
const data = new Uint8Array(sab, 16);
const encoder = new TextEncoder();

function send(payload) {
  let bytes;
  try {
    bytes = encoder.encode(JSON.stringify(payload));
  } catch (e) {
    bytes = encoder.encode(JSON.stringify({ ok: false, error: `Could not serialise result: ${e.message}` }));
  }
  if (bytes.length > data.length) {
    bytes = encoder.encode(JSON.stringify({ ok: false, error: 'Result set is too large for the sync bridge' }));
  }
  data.set(bytes, 0);
  Atomics.store(header, 1, bytes.length);
  Atomics.store(header, 0, 1);
  Atomics.notify(header, 0);
}

let client = null;

async function connect() {
  const pg = (await import('pg')).default;
  // COUNT(*) and SUM() come back as int8/numeric; expose them as numbers like
  // SQLite did so the existing code keeps working.
  pg.types.setTypeParser(20, (value) => Number(value));
  pg.types.setTypeParser(1700, (value) => Number(value));

  const c = new pg.Client({
    connectionString,
    keepAlive: true,
    application_name: 'fitmax-hub',
    statement_timeout: 20000,
    query_timeout: 20000,
  });
  c.on('error', () => { /* handled per query; avoid crashing the worker */ });
  await c.connect();
  return c;
}

try {
  client = await connect();
  send({ ok: true, result: { ready: true } });
} catch (e) {
  send({ ok: false, error: e.message, code: e.code });
  process.exit(0);
}

const RETRYABLE = new Set(['ECONNRESET', 'EPIPE', 'ETIMEDOUT', '57P01', '57P02', '57P03', '08000', '08003', '08006']);

function isRetryable(e) {
  if (RETRYABLE.has(e.code)) return true;
  return /Connection terminated|connection error|server closed the connection|ECONNRESET|EPIPE/i.test(String(e.message || ''));
}

async function runQuery(text, values) {
  const attempt = () => (values === undefined
    ? client.query(text)
    : client.query({ text, values, rowMode: 'array' }));

  try {
    return await attempt();
  } catch (e) {
    if (!isRetryable(e)) throw e;
    try { await client.end(); } catch { /* already gone */ }
    client = await connect();
    return await attempt();
  }
}

function rowsFrom(result) {
  if (!result || Array.isArray(result) || !result.fields) return [];
  const fields = result.fields;
  return result.rows.map((row) => {
    if (!Array.isArray(row)) return row;
    const out = {};
    for (let i = 0; i < fields.length; i += 1) {
      let value = row[i];
      if (typeof value === 'bigint') value = Number(value);
      out[fields[i].name] = value;
    }
    return out;
  });
}

parentPort.on('message', async (msg) => {
  try {
    const result = await runQuery(msg.sql, msg.params);
    if (msg.op === 'exec') {
      const last = Array.isArray(result) ? result[result.length - 1] : result;
      send({ ok: true, result: { rows: [], rowCount: last?.rowCount ?? 0 } });
      return;
    }
    send({
      ok: true,
      result: {
        rows: rowsFrom(result),
        rowCount: result?.rowCount ?? 0,
      },
    });
  } catch (e) {
    send({ ok: false, error: e.message, code: e.code, detail: e.detail });
  }
});
