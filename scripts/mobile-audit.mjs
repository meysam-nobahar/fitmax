// Browser-based mobile audit: real headless browser, phone/tablet viewports,
// checks horizontal overflow, console errors and key touch interactions.
import { chromium } from 'playwright-core';
import fs from 'node:fs';

// Credentials come from .env (or the environment), never hard-coded.
if (typeof process.loadEnvFile === 'function') { try { process.loadEnvFile('.env'); } catch { /* no .env */ } }
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'owner';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) throw new Error('Set ADMIN_PASSWORD in .env before running this script.');

const BASE = 'http://localhost:4000';

const VIEWPORTS = [
  { name: 'iphone-se', width: 320, height: 568 },
  { name: 'android', width: 360, height: 800 },
  { name: 'iphone-12', width: 390, height: 844 },
  { name: 'pixel-xl', width: 412, height: 915 },
  { name: 'tablet', width: 768, height: 1024 },
];

const ROUTES = [
  { path: '#/', name: 'dashboard' },
  { path: '#/people', name: 'people' },
  { path: '#/categories', name: 'categories' },
  { path: '#/calendar', name: 'calendar' },
  { path: '#/notifications', name: 'notifications' },
  { path: '#/reports', name: 'reports' },
  { path: '#/settings', name: 'settings' },
  { path: '#/activity', name: 'activity' },
  { path: '#/people/43', name: 'person-profile' },
];

const report = [];

async function launch() {
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch (e) {
      console.log(`launch failed with ${channel}: ${e.message.split('\n')[0]}`);
    }
  }
  throw new Error('no browser available');
}

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();

const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 200)}`); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });

// ---- login ----
await page.goto(`${BASE}/#/login`, { waitUntil: 'networkidle' });
await page.fill('input[autocomplete="username"]', ADMIN_USERNAME);
await page.fill('input[type="password"]', ADMIN_PASSWORD);
await page.click('button[type="submit"]');
await page.waitForTimeout(1000);
const loggedIn = page.url().includes('#/') && await page.locator('.app-shell').count() > 0;
console.log('login ok:', loggedIn);
if (!loggedIn) {
  console.log('LOGIN FAILED — aborting');
  await browser.close();
  process.exit(1);
}

for (const vp of VIEWPORTS) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  for (const route of ROUTES) {
    await page.goto(`${BASE}/${route.path}`, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(500);
    const res = await page.evaluate(() => {
      const doc = document.documentElement;
      const vw = doc.clientWidth;
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        const self = getComputedStyle(el);
        if (self.position === 'fixed') continue;
        let inFixed = false;
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          if (getComputedStyle(a).position === 'fixed') { inFixed = true; break; }
        }
        if (inFixed) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > vw + 2 || r.left < -2)) {
          offenders.push({
            tag: el.tagName,
            cls: typeof el.className === 'string' ? el.className.slice(0, 60) : '',
            left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
          });
        }
      }
      return { scrollW: doc.scrollWidth, clientW: vw, offenders: offenders.slice(0, 14) };
    });
    const diff = res.scrollW - res.clientW;
    report.push({
      vp: vp.name, route: route.name, overflow: diff,
      offenders: diff > 0 ? res.offenders : [],
    });
  }
}

// ---- interactions on mobile ----
await page.setViewportSize({ width: 360, height: 800 });

// sidebar drawer opens
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForSelector('.stat-card', { timeout: 8000 }).catch(() => {});
await page.click('.hamburger').catch(() => {});
await page.waitForTimeout(400);
const sidebar = await page.evaluate(() => {
  const sb = document.querySelector('.sidebar');
  const r = sb.getBoundingClientRect();
  return { left: Math.round(r.left), width: Math.round(r.width), visible: r.left >= -2 && r.left < window.innerWidth };
});
report.push({ vp: 'interaction', route: 'sidebar-drawer', sidebar });
// close the drawer by clicking the scrim at a point clear of the drawer itself
await page.mouse.click(30, 400);
await page.waitForTimeout(300);

// dashboard quick-add modal fits viewport
await page.click('button:has-text("افزودن سریع")').catch(() => {});
await page.waitForTimeout(700);
const modal = await page.evaluate(() => {
  const m = document.querySelector('.modal-backdrop');
  if (!m) return null;
  const box = m.querySelector('.modal');
  const r = box.getBoundingClientRect();
  return {
    left: Math.round(r.left), right: Math.round(r.right), vw: window.innerWidth,
    fits: r.left >= 0 && r.right <= window.innerWidth + 1,
    innerOverflow: box.scrollWidth - box.clientWidth,
  };
});
report.push({ vp: 'interaction', route: 'quickadd-modal', modal });
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(400);
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(300);

// story-card dialog on person profile
await page.goto(`${BASE}/#/people/43`, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.click('.template-item >> nth=0').catch(() => {});
await page.waitForTimeout(500);
const story = await page.evaluate(() => {
  const m = document.querySelector('.modal-backdrop');
  if (!m) return null;
  const r = m.querySelector('.modal').getBoundingClientRect();
  return { left: Math.round(r.left), right: Math.round(r.right), vw: window.innerWidth, fits: r.left >= 0 && r.right <= window.innerWidth + 1 };
});
report.push({ vp: 'interaction', route: 'story-dialog', story });

await browser.close();

const bad = report.filter((r) => r.overflow > 0);
console.log(`\n=== SUMMARY: ${report.length} checks, ${bad.length} overflow issues ===`);
for (const b of bad) {
  console.log(`${b.vp} ${b.route}: overflow ${b.overflow}px`);
  for (const o of b.offenders) console.log(`    <${o.tag} class="${o.cls}"> left=${o.left} right=${o.right}`);
}
const interactions = report.filter((r) => r.vp === 'interaction');
console.log('\n=== interactions ===');
for (const i of interactions) console.log(JSON.stringify(i));
console.log('\nconsole/page errors:', errors.length);
for (const e of errors.slice(0, 20)) console.log('  ' + e);

fs.writeFileSync('scripts/mobile-audit.json', JSON.stringify({ report, errors }, null, 2), 'utf8');
console.log('full report: scripts/mobile-audit.json');
