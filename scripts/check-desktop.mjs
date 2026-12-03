import { chromium } from 'playwright-core';

// Credentials come from .env (or the environment), never hard-coded.
if (typeof process.loadEnvFile === 'function') { try { process.loadEnvFile('.env'); } catch { /* no .env */ } }
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'owner';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) throw new Error('Set ADMIN_PASSWORD in .env before running this script.');

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 320, height: 568 } });

// login page at 320
await page.goto('http://localhost:4000/#/login', { waitUntil: 'networkidle' });
let res = await page.evaluate(() => ({
  vw: document.documentElement.clientWidth,
  sw: document.documentElement.scrollWidth,
}));
console.log('login@320 overflow:', res.sw - res.vw);

// login
await page.fill('input[autocomplete="username"]', ADMIN_USERNAME);
await page.fill('input[type="password"]', ADMIN_PASSWORD);
await page.click('button[type="submit"]');
await page.waitForTimeout(1000);

// desktop checks at 1280
await page.setViewportSize({ width: 1280, height: 800 });
for (const route of ['#/', '#/people', '#/people/43', '#/categories', '#/calendar', '#/notifications', '#/reports', '#/settings', '#/activity']) {
  await page.goto(`http://localhost:4000/${route}`, { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({
    vw: document.documentElement.clientWidth,
    sw: document.documentElement.scrollWidth,
  }));
  if (r.sw - r.vw > 0) console.log(`OVERFLOW desktop ${route}: ${r.sw - r.vw}px`);
  else console.log(`ok desktop ${route}`);
}

// wide mobile-landscape check at 900x500
await page.setViewportSize({ width: 900, height: 500 });
for (const route of ['#/', '#/people', '#/calendar', '#/people/43']) {
  await page.goto(`http://localhost:4000/${route}`, { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({
    vw: document.documentElement.clientWidth,
    sw: document.documentElement.scrollWidth,
  }));
  if (r.sw - r.vw > 0) console.log(`OVERFLOW 900 ${route}: ${r.sw - r.vw}px`);
  else console.log(`ok 900 ${route}`);
}

await browser.close();
console.log('done');
