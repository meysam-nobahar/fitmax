import { config } from '../server/config.js';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || config.publicBaseUrl;
const out = [];
const log = (s) => { out.push(s); console.log(s); };

async function api(method, p, body, cookie) {
  const res = await fetch(`${BASE}${p}`, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data: data.data ?? data };
}

async function main() {
  const raw = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: config.adminUsername, password: config.adminPassword }),
  });
  const ck = raw.headers.get('set-cookie').split(';')[0];

  const run = await api('POST', '/api/reminders/run', null, ck);
  log('reminders:run => ' + JSON.stringify(run.data));

  const reminders = await api('GET', '/api/reminders?perPage=100', null, ck);
  const byStatus = {};
  const byChannelType = {};
  for (const r of reminders.data.reminders) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byChannelType[`${r.channel}:${r.reminder_type}`] = (byChannelType[`${r.channel}:${r.reminder_type}`] || 0) + 1;
  }
  log('total reminders: ' + reminders.data.total);
  log('by status: ' + JSON.stringify(byStatus));
  log('by channel:type: ' + JSON.stringify(byChannelType));

  // idempotency: run again, count must not grow
  const run2 = await api('POST', '/api/reminders/run', null, ck);
  log('second run created: ' + run2.data.generated.created);
  const reminders2 = await api('GET', '/api/reminders?perPage=100', null, ck);
  log('total after second run: ' + reminders2.data.total);

  const notifs = await api('GET', '/api/notifications?perPage=100', null, ck);
  log('notifications total: ' + notifs.data.total + ' unread: ' + notifs.data.unread);

  const dash = await api('GET', '/api/dashboard', null, ck);
  log('dashboard: totalPeople=' + dash.data.totalPeople +
    ' todayBirthdays=' + dash.data.todayBirthdays.length +
    ' within48h=' + dash.data.within48h.length +
    ' upcoming=' + dash.data.upcomingBirthdays.length +
    ' birthdaysThisMonth=' + dash.data.birthdaysThisMonth);

  const people = await api('GET', '/api/people?perPage=100', null, ck);
  log('people total: ' + people.data.total);

  const failed = reminders.data.reminders.filter((r) => r.status === 'failed');
  log('failed reminders: ' + failed.length + (failed.length ? ' -> ' + JSON.stringify(failed.map((f) => ({ id: f.id, channel: f.channel, err: f.error }))) : ''));

  fs.writeFileSync('scripts/check-reminders.report.txt', out.join('\n'), 'utf8');
}

main().catch((e) => { console.error(e); process.exit(1); });
