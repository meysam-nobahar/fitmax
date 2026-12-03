import { config } from './config.js';
import { migrations } from './migrations.js';
import { PgBackend } from './db/pgBackend.js';
import { SqliteBackend } from './db/sqliteBackend.js';

let db = null;

export function getDb() {
  if (!db) throw new Error('Database not initialised. Call initDb() first.');
  return db;
}

export function initDb() {
  if (db) return db;
  if (config.databaseUrl) {
    db = new PgBackend(config.databaseUrl);
  } else {
    db = new SqliteBackend(config.dbFile);
  }
  runMigrations();
  return db;
}

/**
 * Apply pending migrations. On PostgreSQL a session-level advisory lock makes
 * concurrent cold starts safe: one instance migrates while the others wait,
 * then they find everything already applied.
 */
function runMigrations() {
  db.exec('CREATE TABLE IF NOT EXISTS _migrations (id INTEGER PRIMARY KEY, name TEXT UNIQUE, applied_at TEXT NOT NULL)');
  const lockId = 720215;
  if (db.dialect === 'pg') db.prepare('SELECT pg_advisory_lock(?)').get(lockId);
  try {
    const applied = new Set(db.prepare('SELECT name FROM _migrations').all().map((r) => r.name));
    for (const m of migrations) {
      if (applied.has(m.name)) continue;
      db.exec('BEGIN');
      try {
        db.exec(m.sql);
        db.prepare('INSERT INTO _migrations (name, applied_at) VALUES (?, ?)').run(m.name, new Date().toISOString());
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
  } finally {
    if (db.dialect === 'pg') db.prepare('SELECT pg_advisory_unlock(?)').get(lockId);
  }
}

export function nowIso() {
  return new Date().toISOString();
}
