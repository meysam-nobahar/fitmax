/**
 * Translate the small subset of SQLite-flavoured SQL used by FITMAX HUB into
 * PostgreSQL. The rest of the application keeps calling the synchronous
 * `db.prepare(...).run/get/all` API; only this module knows about the dialect.
 */

const TABLES_WITHOUT_ID = new Set(['settings']);

/** Table targeted by an INSERT statement, lower-cased, or null. */
export function insertTable(sql) {
  const m = /^\s*insert\s+(?:or\s+\w+\s+)?into\s+["`]?([a-zA-Z_][a-zA-Z0-9_]*)["`]?/i.exec(sql);
  return m ? m[1].toLowerCase() : null;
}

export function isInsert(sql) {
  return /^\s*insert\s/i.test(sql);
}

/** Whether `RETURNING id` can be appended to an INSERT for this table. */
export function canReturnId(sql) {
  if (!isInsert(sql) || /\breturning\b/i.test(sql)) return false;
  const table = insertTable(sql);
  return Boolean(table) && !TABLES_WITHOUT_ID.has(table);
}

export function appendReturningId(sql) {
  return `${String(sql).replace(/;\s*$/, '')} RETURNING id`;
}

/**
 * Rewrite `?` placeholders as `$1..$n`, leaving question marks inside string
 * literals (and quoted identifiers) untouched.
 */
export function replacePlaceholders(sql) {
  let out = '';
  let index = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (inSingle) {
      out += ch;
      if (ch === "'") {
        if (sql[i + 1] === "'") {
          out += "'";
          i += 1;
        } else {
          inSingle = false;
        }
      }
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      out += ch;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      out += ch;
      continue;
    }
    if (ch === '?') {
      index += 1;
      out += `$${index}`;
      continue;
    }
    out += ch;
  }
  return out;
}

const INTERVAL_RE = /datetime\(\s*'now'\s*,\s*'([+-]?\d+)\s+(day|days|hour|hours|minute|minutes|second|seconds|month|months|year|years)'\s*\)/gi;

/** Convert a single statement (or a DDL script) to PostgreSQL. */
export function toPgSql(sql) {
  let out = String(sql);

  // Generated columns / autoincrement primary keys.
  out = out.replace(/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, 'SERIAL PRIMARY KEY');
  out = out.replace(/\bINTEGER\s+PRIMARY\s+KEY\b/gi, 'SERIAL PRIMARY KEY');

  // SQLite date helpers used by the reports screen. Timestamps are stored as
  // ISO-8601 TEXT, so the PostgreSQL side is rendered back to the same shape
  // (…T…Z) to keep string comparisons correct.
  out = out.replace(INTERVAL_RE, (_m, amount, unit) => (
    `to_char((now() + interval '${amount} ${unit}'), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`
  ));
  out = out.replace(/datetime\(\s*'now'\s*\)/gi, 'now()');
  out = out.replace(/date\(\s*'now'\s*\)/gi, 'current_date');

  // `INSERT OR IGNORE` → `INSERT ... ON CONFLICT DO NOTHING`.
  if (/^\s*insert\s+or\s+ignore\s+into\s/i.test(out)) {
    out = out.replace(/^\s*insert\s+or\s+ignore\s+into\s/i, 'INSERT INTO ');
    out = `${out.replace(/;\s*$/, '')} ON CONFLICT DO NOTHING`;
  }

  return replacePlaceholders(out);
}
