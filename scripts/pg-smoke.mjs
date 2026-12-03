/**
 * End-to-end smoke test for the PostgreSQL backend.
 * Usage:
 *   node --env-file=.env.pgtest scripts/pg-smoke.mjs seed
 *   node --env-file=.env.pgtest scripts/pg-smoke.mjs verify   (new process!)
 *   node --env-file=.env.pgtest scripts/pg-smoke.mjs cleanup
 */
import assert from 'node:assert/strict';

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.APP_SECRET = process.env.APP_SECRET || 'pg-smoke-secret-0123456789abcdef';
process.env.ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'owner';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'pg-smoke-password';
process.env.DATA_DIR = process.env.DATA_DIR || `${process.env.TEMP || '/tmp'}/fitmax-pg-smoke`;

const phase = process.argv[2] || 'seed';
const marker = 'تست-پستگرس';

const { createApp } = await import('../server/app.js');
const { config } = await import('../server/config.js');
const { getDb } = await import('../server/db.js');

if (!config.usesPostgres) {
  console.error('DATABASE_URL is not set — refusing to run');
  process.exit(2);
}

const app = createApp({ serveStatic: false, startScheduling: false });
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;

let cookie = '';
async function req(method, path, body) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const res = await fetch(base + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const sc = res.headers.get('set-cookie');
  if (sc) cookie = sc.split(';')[0];
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

function pass(label) { console.log(`  ok  ${label}`); }

try {
  const login = await req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });
  assert.equal(login.status, 200, JSON.stringify(login.data));
  pass('login');

  if (phase === 'seed') {
    const cats = (await req('GET', '/api/categories')).data.data.categories;
    assert.ok(cats.length >= 9);

    const created = [];
    for (let i = 1; i <= 3; i += 1) {
      const res = await req('POST', '/api/people', {
        full_name: `${marker} ${i}`,
        gender: i % 2 ? 'male' : 'female',
        category_id: cats.find((c) => c.name === 'ورزشکاران').id,
        birth: { year: 1370, month: (i % 12) + 1, day: 10 },
        phone: `0912000000${i}`,
        description: 'created by pg-smoke',
      });
      assert.equal(res.status, 201, JSON.stringify(res.data));
      created.push(res.data.data.person.id);
    }
    pass(`created ${created.length} people`);

    const dash = await req('GET', '/api/dashboard');
    assert.equal(dash.status, 200, JSON.stringify(dash.data));
    assert.ok(dash.data.data.totalPeople >= 3);
    pass(`dashboard (totalPeople=${dash.data.data.totalPeople})`);

    const summary = await req('GET', '/api/reports/summary');
    assert.equal(summary.status, 200, JSON.stringify(summary.data));
    assert.ok(Array.isArray(summary.data.data.gender));
    pass('reports summary');

    const cal = await req('GET', '/api/calendar');
    assert.equal(cal.status, 200, JSON.stringify(cal.data));
    pass('calendar');

    const reminders = await req('POST', '/api/reminders/run');
    assert.equal(reminders.status, 200, JSON.stringify(reminders.data));
    pass('reminder run');

    const notifs = await req('GET', '/api/notifications');
    assert.equal(notifs.status, 200);
    pass('notifications list');

    const activity = await req('GET', '/api/activity');
    assert.equal(activity.status, 200);
    assert.ok(activity.data.data.logs.length > 0);
    pass('activity list');

    const settings = await req('PUT', '/api/settings', { birthday_notify_time: '08:30' });
    assert.equal(settings.status, 200, JSON.stringify(settings.data));
    pass('settings upsert');

    const people = await req('GET', '/api/people?perPage=200');
    assert.ok(people.data.data.total >= 3);
    pass(`people list (total=${people.data.data.total})`);

    const bulk = await req('POST', '/api/people/bulk', { action: 'deactivate', ids: created });
    assert.equal(bulk.status, 200, JSON.stringify(bulk.data));
    assert.equal(bulk.data.data.affected, created.length);
    pass('bulk update');
  }

  if (phase === 'verify') {
    const people = await req('GET', `/api/people?search=${encodeURIComponent(marker)}&perPage=200`);
    assert.equal(people.status, 200);
    assert.ok(people.data.data.total >= 3, `expected persisted people, got ${people.data.data.total}`);
    const first = people.data.data.people[0];
    assert.ok(first.full_name.startsWith(marker));
    assert.equal(first.phone, first.phone);
    assert.ok(/^912000000\d$/.test(first.phone), `unexpected phone ${first.phone}`);
    pass(`persisted people after restart (total=${people.data.data.total})`);

    const detail = await req('GET', `/api/people/${first.id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.data.person.full_name, first.full_name);
    pass('person detail');

    const cats = await req('GET', '/api/categories');
    assert.ok(cats.data.data.categories.length >= 9);
    pass('categories persisted');

    const dash = await req('GET', '/api/dashboard');
    assert.equal(dash.status, 200);
    pass('dashboard');

    const exportCsv = await fetch(`${base}/api/reports/people?format=csv`, { headers: { cookie } });
    assert.equal(exportCsv.status, 200);
    const csv = Buffer.from(await exportCsv.arrayBuffer()).toString('utf8');
    assert.ok(csv.includes(marker));
    pass('CSV export');

    const counts = getDb().prepare('SELECT COUNT(*) AS people FROM people').get();
    console.log(`  db  people=${counts.people}`);
  }

  if (phase === 'cleanup') {
    const rows = getDb().prepare('SELECT id FROM people WHERE full_name LIKE ?').all(`${marker}%`);
    for (const row of rows) {
      await req('DELETE', `/api/people/${row.id}`);
    }
    getDb().prepare('DELETE FROM activity_logs WHERE entity_type = ?').run('person');
    pass(`removed ${rows.length} test people`);
  }

  console.log(`PASS ${phase}`);
} finally {
  server.close();
  setTimeout(() => process.exit(0), 200).unref();
}
