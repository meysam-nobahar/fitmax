/** SQLite backend (local development, tests, and any host with a real disk). */
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export class SqliteBackend {
  constructor(file) {
    this.dialect = 'sqlite';
    const dir = file.replace(/[\\/][^\\/]+$/, '');
    if (dir) fs.mkdirSync(dir, { recursive: true });
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA journal_mode = WAL;');
    this.raw.exec('PRAGMA foreign_keys = ON;');
    this.raw.exec('PRAGMA busy_timeout = 5000;');
  }

  exec(sql) {
    this.raw.exec(sql);
  }

  prepare(sql) {
    return this.raw.prepare(sql);
  }

  close() {
    this.raw.close();
  }
}

export default SqliteBackend;
