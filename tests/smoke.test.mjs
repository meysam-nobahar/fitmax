import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

// Use an isolated temporary database before importing the app.
process.env.NODE_ENV = 'test';
process.env.DB_FILE = path.join(os.tmpdir(), `fitmax-smoke-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
// The suite always exercises the SQLite backend, even when the developer has a
// PostgreSQL connection string in .env.
process.env.DATABASE_URL = '';
process.env.POSTGRES_URL = '';

const { createApp } = await import('../server/app.js');
const { config } = await import('../server/config.js');

let server;
let base;

function makeClient() {
  let cookie = '';
  return {
    async req(method, p, body, opts = {}) {
      const headers = {};
      if (cookie) headers.cookie = cookie;
      if (body !== undefined) headers['content-type'] = 'application/json';
      const res = await fetch(`${base}${p}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const sc = res.headers.get('set-cookie');
      if (sc) cookie = sc.split(';')[0];
      const ct = res.headers.get('content-type') || '';
      let data;
      if (opts.raw) data = Buffer.from(await res.arrayBuffer());
      else data = ct.includes('application/json') ? await res.json() : await res.text();
      return { status: res.status, data, headers: res.headers };
    },
  };
}

before(async () => {
  const app = createApp({ serveStatic: false, startScheduling: false });
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      base = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(() => server?.close());

test('login, me, logout flow', async () => {
  const c = makeClient();
  const bad = await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: 'wrong-password' });
  assert.equal(bad.status, 401);

  const good = await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });
  assert.equal(good.status, 200);
  assert.equal(good.data.data.user.username, config.adminUsername);

  const me = await c.req('GET', '/api/auth/me');
  assert.equal(me.status, 200);

  // unauthenticated request is rejected
  const anon = makeClient();
  assert.equal((await anon.req('GET', '/api/people')).status, 401);
});

test('category CRUD and safe delete with reassignment', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });

  const cat = await c.req('POST', '/api/categories', { name: 'تیم تست', color: '#123456', icon: 'users' });
  assert.equal(cat.status, 201);
  const catId = cat.data.data.category.id;

  const list = await c.req('GET', '/api/categories');
  assert.ok(list.data.data.categories.some((x) => x.id === catId && x.name === 'تیم تست'));

  // put a person in this category, then delete without reassign → 409
  const person = await c.req('POST', '/api/people', {
    full_name: 'مریم احمدی', gender: 'female', category_id: catId,
    birth: { year: 1380, month: 3, day: 4 }, phone: '09121110000',
  });
  const personId = person.data.data.person.id;
  const blocked = await c.req('DELETE', `/api/categories/${catId}`);
  assert.equal(blocked.status, 409);

  // reassign to another category then delete succeeds
  const cats = (await c.req('GET', '/api/categories')).data.data.categories;
  const other = cats.find((x) => x.id !== catId).id;
  const deleted = await c.req('DELETE', `/api/categories/${catId}?reassignTo=${other}`);
  assert.equal(deleted.status, 200);

  // person now points at the reassigned category
  const p = (await c.req('GET', `/api/people/${personId}`)).data.data.person;
  assert.equal(p.category_id, other);
});

test('person creation preserves Persian text and Jalali birth date', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });

  const cats = (await c.req('GET', '/api/categories')).data.data.categories;
  const athlete = cats.find((x) => x.name === 'ورزشکاران').id;

  const res = await c.req('POST', '/api/people', {
    full_name: 'علی رضایی', gender: 'male', category_id: athlete,
    birth: { year: 1370, month: 6, day: 15 }, phone: '09121234567', description: 'مشتری ویژه',
  });
  assert.equal(res.status, 201);
  const id = res.data.data.person.id;

  const got = (await c.req('GET', `/api/people/${id}`)).data.data.person;
  assert.equal(got.full_name, 'علی رضایی');
  assert.equal(got.birth_year_jalali, 1370);
  assert.equal(got.birth_month_jalali, 6);
  assert.equal(got.birth_day_jalali, 15);
  assert.equal(got.birth_date_gregorian, '1991-09-06');
  assert.equal(got.age, 35);
  assert.equal(got.phone, '9121234567'); // normalised (leading zero stripped)
});

test('duplicate detection by mobile number', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });
  const cats = (await c.req('GET', '/api/categories')).data.data.categories;
  const other = cats.find((x) => x.name === 'سایر').id;

  // same phone again → duplicates returned in the create response
  const res = await c.req('POST', '/api/people', {
    full_name: 'رضا رضایی', gender: 'male', category_id: other,
    birth: { year: 1368, month: 1, day: 1 }, phone: '09121234567',
  });
  assert.equal(res.status, 201);
  assert.ok(res.data.data.duplicates.length >= 1);

  const dup = await c.req('GET', '/api/people/duplicates');
  assert.ok(dup.data.data.groups.length >= 1);
});

test('search and filter return correct records', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });

  const byName = await c.req('GET', '/api/people?search=علی');
  assert.ok(byName.data.data.people.some((p) => p.full_name === 'علی رضایی'));

  const byGender = await c.req('GET', '/api/people?gender=female');
  assert.ok(byGender.data.data.people.every((p) => p.gender === 'female'));
  assert.ok(byGender.data.data.people.some((p) => p.full_name === 'مریم احمدی'));
});

test('reminder generation is idempotent and archive excludes people', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });

  const { getDb } = await import('../server/db.js');
  const { generateReminders } = await import('../server/services/birthdayEngine.js');

  // person with a birthday ~5 days from now (within horizon)
  const today = (await c.req('GET', '/api/dashboard')).data.data.today; // {jy,jm,jd}
  const cats = (await c.req('GET', '/api/categories')).data.data.categories;
  const cat = cats[0].id;
  const target = { year: today.jy, month: today.jm, day: Math.min(today.jd + 5, 28) };
  const res = await c.req('POST', '/api/people', {
    full_name: 'تولد نزدیک', gender: 'male', category_id: cat,
    birth: target,
  });
  const personId = res.data.data.person.id;

  const first = generateReminders();
  assert.ok(first.created >= 4, `expected >=4 reminders, got ${first.created}`);
  const count1 = getDb().prepare('SELECT COUNT(*) AS c FROM scheduled_reminders WHERE person_id = ?').get(personId).c;

  // second run must not create duplicates
  const second = generateReminders();
  assert.equal(second.created, 0);
  const count2 = getDb().prepare('SELECT COUNT(*) AS c FROM scheduled_reminders WHERE person_id = ?').get(personId).c;
  assert.equal(count2, count1);

  // archive the person → pending reminders removed, and none are regenerated
  await c.req('POST', `/api/people/${personId}/archive`);
  generateReminders();
  const after = getDb().prepare('SELECT COUNT(*) AS c FROM scheduled_reminders WHERE person_id = ? AND status IN (\'pending\',\'processing\')').get(personId).c;
  assert.equal(after, 0);
});

test('in-app reminder is delivered', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });

  const { runScheduler } = await import('../server/services/birthdayEngine.js');
  const { deliverDueReminders } = await import('../server/services/reminderDelivery.js');
  const { getDb } = await import('../server/db.js');

  const today = (await c.req('GET', '/api/dashboard')).data.data.today;
  const cats = (await c.req('GET', '/api/categories')).data.data.categories;
  const cat = cats[0].id;

  const { jalaliMonthLength } = await import('../server/lib/jalaali.js');
  let d = today.jd + 10;
  let m = today.jm;
  let y = today.jy;
  if (d > jalaliMonthLength(y, m)) { d -= jalaliMonthLength(y, m); m += 1; if (m > 12) { m = 1; y += 1; } }

  const res = await c.req('POST', '/api/people', {
    full_name: 'تولد ده روزه', gender: 'female', category_id: cat, birth: { year: y, month: m, day: d },
  });
  const personId = res.data.data.person.id;

  const result = await runScheduler();
  assert.ok(result.generated.created >= 4);

  // Force the in-app 10-day reminder to be due, then deliver — deterministic regardless of clock.
  getDb().prepare(
    `UPDATE scheduled_reminders SET scheduled_at = ?, status = 'pending' WHERE person_id = ? AND reminder_type = '10_day' AND channel = 'in_app'`
  ).run(new Date(Date.now() - 60_000).toISOString(), personId);

  await deliverDueReminders();

  const notifs = (await c.req('GET', '/api/notifications')).data.data.notifications;
  assert.ok(notifs.some((n) => n.person_id === personId), 'an in-app notification should exist for the due reminder');
});

test('CSV export preserves Persian text and has a UTF-8 BOM', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });
  const res = await c.req('GET', '/api/reports/people?format=csv', undefined, { raw: true });
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('content-type').includes('text/csv'));
  const buf = res.data;
  assert.equal(buf[0], 0xef, 'BOM byte 1');
  assert.equal(buf[1], 0xbb, 'BOM byte 2');
  assert.equal(buf[2], 0xbf, 'BOM byte 3');
  const text = buf.toString('utf8').replace(/^\uFEFF/, '');
  assert.ok(text.includes('علی رضایی'), 'Persian names must be preserved in CSV');
  assert.ok(text.includes('نام و نام خانوادگی'), 'Persian headers must be present');
});

test('XLSX export produces a valid workbook', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });
  const res = await c.req('GET', '/api/reports/people?format=xlsx');
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('content-type').includes('spreadsheetml'));
  // xlsx is a zip archive, so the decoded payload starts with "PK"
  assert.ok(res.data.startsWith('PK'), 'xlsx payload should be a zip archive');
});

test('story card templates, generation, listing and validation', async () => {
  const c = makeClient();
  await c.req('POST', '/api/auth/login', { username: config.adminUsername, password: config.adminPassword });

  const templates = await c.req('GET', '/api/storycards/templates');
  assert.equal(templates.status, 200);
  assert.equal(templates.data.data.templates.length, 8);

  const cats = (await c.req('GET', '/api/categories')).data.data.categories;
  const res = await c.req('POST', '/api/people', {
    full_name: 'کارت تستی', gender: 'male', category_id: cats[0].id,
    birth: { year: 1375, month: 2, day: 3 },
  });
  const personId = res.data.data.person.id;

  // invalid percent is rejected
  const bad = await c.req('POST', '/api/storycards/generate', {
    person_id: personId, template_id: 't1', percent: '150', code: 'X',
  });
  assert.equal(bad.status, 400);

  // generate a real card
  const gen = await c.req('POST', '/api/storycards/generate', {
    person_id: personId, template_id: 't1', percent: '25', code: 'TEST25',
  });
  assert.equal(gen.status, 201);
  const card = gen.data.data.card;
  assert.equal(card.discount_code, 'TEST25');
  assert.equal(card.discount_percent, '25');
  assert.ok(card.image_path.startsWith('/uploads/'));

  // name-only template generates without percent/code
  const gen2 = await c.req('POST', '/api/storycards/generate', {
    person_id: personId, template_id: 't2',
  });
  assert.equal(gen2.status, 201);
  assert.equal(gen2.data.data.card.discount_code, null);
  assert.equal(gen2.data.data.card.discount_percent, null);

  // the generated image is served and is a PNG
  const img = await fetch(`${base}${card.image_path}`);
  assert.equal(img.status, 200);
  assert.ok(img.headers.get('content-type').includes('image/png'));

  // listed under the person
  const list = await c.req('GET', `/api/storycards/person/${personId}`);
  assert.ok(list.data.data.cards.some((x) => x.id === card.id));

  // telegram send fails gracefully when not configured
  const tg = await c.req('POST', `/api/storycards/${card.id}/telegram`);
  assert.equal(tg.status, 400);

  // delete
  const del = await c.req('DELETE', `/api/storycards/${card.id}`);
  assert.equal(del.status, 200);
});
