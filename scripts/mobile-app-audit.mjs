// Mobile-first UI audit for the FITMAX app shell.
// Real browser, phone viewports, screenshots and touch-flow checks.
import { chromium } from 'playwright-core';
import fs from 'node:fs';

if (typeof process.loadEnvFile === 'function') { try { process.loadEnvFile('.env'); } catch { /* no .env */ } }
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'owner';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) throw new Error('Set ADMIN_PASSWORD in .env before running this script.');

const BASE = 'http://localhost:4000';
const SHOTS = 'scripts/shots';
fs.mkdirSync(SHOTS, { recursive: true });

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
];

async function launch() {
  for (const channel of ['msedge', 'chrome']) {
    try { return await chromium.launch({ channel, headless: true }); }
    catch (e) { console.log(`launch failed with ${channel}: ${e.message.split('\n')[0]}`); }
  }
  throw new Error('no browser available');
}

const browser = await launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();

const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 200)}`); });
page.on('response', (r) => {
  if (r.status() >= 400 && !r.url().includes('/api/auth/me')) errors.push(`HTTP ${r.status()}: ${r.url()}`);
});

await page.goto(`${BASE}/#/login`, { waitUntil: 'networkidle' });
await page.fill('input[autocomplete="username"]', ADMIN_USERNAME);
await page.fill('input[type="password"]', ADMIN_PASSWORD);
await page.click('button[type="submit"]');
await page.waitForTimeout(1200);
const loggedIn = await page.locator('.app-shell').count() > 0;
console.log('login ok:', loggedIn);
if (!loggedIn) { await browser.close(); process.exit(1); }

// First person id for the profile screenshots.
const firstPerson = await page.evaluate(async () => {
  const r = await fetch('/api/people?perPage=1', { credentials: 'same-origin' });
  const j = await r.json();
  const p = (j.data || j).people?.[0];
  return p ? { id: p.id, name: p.full_name } : null;
});
console.log('sample person:', firstPerson);

const report = [];
const overflowCheck = async () => page.evaluate(() => {
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const offenders = [];
  for (const el of document.querySelectorAll('body *')) {
    const self = getComputedStyle(el);
    if (self.position === 'fixed' || self.position === 'absolute') continue;
    let inFixed = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const pos = getComputedStyle(a).position;
      if (pos === 'fixed' || pos === 'absolute') { inFixed = true; break; }
    }
    if (inFixed) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.right > vw + 2 || r.left < -2)) {
      offenders.push({
        tag: el.tagName,
        cls: typeof el.className === 'string' ? el.className.slice(0, 70) : '',
        left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
      });
    }
  }
  return { scrollW: doc.scrollWidth, clientW: vw, offenders: offenders.slice(0, 10) };
});

for (const vp of VIEWPORTS) {
  await page.setViewportSize({ width: vp.width, height: vp.height });
  for (const route of ROUTES) {
    await page.goto(`${BASE}/${route.path}`, { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForTimeout(350);
    const res = await overflowCheck();
    const diff = res.scrollW - res.clientW;
    report.push({ vp: vp.name, route: route.name, overflow: diff, offenders: diff > 0 ? res.offenders : [] });
  }
}

// ---------- touch flows at iPhone 12 ----------
await page.setViewportSize({ width: 390, height: 844 });

await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const shell = await page.evaluate(() => {
  const nav = document.querySelector('.bottom-nav');
  const fab = document.querySelector('.fab');
  const bar = document.querySelector('.topbar');
  const nr = nav?.getBoundingClientRect();
  const fr = fab?.getBoundingClientRect();
  return {
    bottomNavVisible: !!nav && getComputedStyle(nav).display !== 'none' && nr.bottom <= window.innerHeight + 1,
    bottomNavItems: nav ? nav.querySelectorAll('.bottom-nav-item').length : 0,
    fabVisible: !!fab && getComputedStyle(fab).display !== 'none',
    fabAboveNav: fr && nr ? fr.bottom <= nr.top + 1 : null,
    bottomNavAboveContent: nr ? nr.top < window.innerHeight : null,
    topbarHeight: bar ? Math.round(bar.getBoundingClientRect().height) : null,
    themeColor: document.querySelector('meta[name="theme-color"]')?.content || null,
    manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href') || null,
  };
});
report.push({ vp: 'interaction', route: 'app-shell', shell });
await page.screenshot({ path: `${SHOTS}/01-dashboard.png` });

// bottom tab -> calendar
await page.tap('.bottom-nav-item >> nth=2');
await page.waitForTimeout(600);
report.push({ vp: 'interaction', route: 'bottom-nav-calendar', hash: await page.evaluate(() => location.hash) });
await page.screenshot({ path: `${SHOTS}/02-calendar.png` });

// more sheet
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.tap('.bottom-nav-item >> nth=4');
await page.waitForTimeout(500);
const more = await page.evaluate(() => {
  const m = document.querySelector('.modal');
  if (!m) return null;
  const r = m.getBoundingClientRect();
  return {
    open: true, left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom),
    vw: window.innerWidth, vh: window.innerHeight,
    isBottomSheet: r.bottom >= window.innerHeight - 2 && r.left <= 1 && r.right >= window.innerWidth - 1,
    tiles: document.querySelectorAll('.more-tile').length,
  };
});
report.push({ vp: 'interaction', route: 'more-sheet', more });
await page.screenshot({ path: `${SHOTS}/03-more-sheet.png` });
await page.keyboard.press('Escape');

// side menu (hamburger) opens fully on-screen, then closes
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
const sidebarClosed = await page.evaluate(() => {
  const sb = document.querySelector('.sidebar');
  const r = sb.getBoundingClientRect();
  return { offscreen: r.left >= window.innerWidth - 1 };
});
await page.tap('.hamburger');
await page.waitForTimeout(450);
const sidebarOpen = await page.evaluate(() => {
  const sb = document.querySelector('.sidebar');
  const r = sb.getBoundingClientRect();
  const close = document.querySelector('.sidebar-close');
  return {
    onScreen: r.right >= window.innerWidth - 1 && r.left >= 0 && r.width > 200,
    closeVisible: !!close && close.getBoundingClientRect().left >= 0,
    items: document.querySelectorAll('.sidebar-nav .nav-item').length,
  };
});
report.push({ vp: 'interaction', route: 'sidebar', sidebarClosed, sidebarOpen });
await page.screenshot({ path: `${SHOTS}/03b-sidebar.png` });
await page.tap('.sidebar-close');
await page.waitForTimeout(400);
const sidebarAfter = await page.evaluate(() => {
  const r = document.querySelector('.sidebar').getBoundingClientRect();
  return { closedAgain: r.left >= window.innerWidth - 1 };
});
report.push({ vp: 'interaction', route: 'sidebar-close', sidebarAfter });

// quick search
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.tap('.search-btn');
await page.waitForTimeout(300);
await page.fill('.command-input-wrap input', 'رها');
await page.waitForTimeout(900);
const search = await page.evaluate(() => ({
  open: !!document.querySelector('.command-panel'),
  people: document.querySelectorAll('.command-avatar').length,
}));
report.push({ vp: 'interaction', route: 'quick-search', search });
await page.screenshot({ path: `${SHOTS}/04-quick-search.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

// people cards + add sheet
await page.goto(`${BASE}/#/people`, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
const people = await page.evaluate(() => ({
  cards: document.querySelectorAll('.person-card').length,
  tableVisible: !!document.querySelector('.people-table-wrap') && getComputedStyle(document.querySelector('.people-table-wrap')).display !== 'none',
  filterToggle: !!document.querySelector('.filter-toggle') && getComputedStyle(document.querySelector('.filter-toggle')).display !== 'none',
}));
report.push({ vp: 'interaction', route: 'people-cards', people });
await page.screenshot({ path: `${SHOTS}/05-people.png` });

await page.tap('.filter-toggle');
await page.waitForTimeout(400);
const filters = await page.evaluate(() => {
  const f = document.querySelector('.people-filters');
  const r = f.getBoundingClientRect();
  return { open: getComputedStyle(f).display !== 'none', width: Math.round(r.width), selects: f.querySelectorAll('select').length };
});
report.push({ vp: 'interaction', route: 'people-filters', filters });
await page.screenshot({ path: `${SHOTS}/06-people-filters.png` });
await page.tap('.filter-toggle');
await page.waitForTimeout(250);

await page.tap('.fab');
await page.waitForTimeout(600);
const addSheet = await page.evaluate(() => {
  const m = document.querySelector('.modal');
  if (!m) return null;
  const r = m.getBoundingClientRect();
  return {
    open: true, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: window.innerHeight,
    isBottomSheet: r.bottom >= window.innerHeight - 2,
    bodyOverflow: m.querySelector('.modal-body')?.scrollHeight - m.querySelector('.modal-body')?.clientHeight,
  };
});
report.push({ vp: 'interaction', route: 'add-person-sheet', addSheet });
await page.screenshot({ path: `${SHOTS}/07-add-sheet.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// profile + tabs
if (firstPerson) {
  await page.goto(`${BASE}/#/people/${firstPerson.id}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const profile = await page.evaluate(() => ({
    quickActions: document.querySelectorAll('.quick-action').length,
    tabs: document.querySelectorAll('.app-segmented-item').length,
    tabsVisible: getComputedStyle(document.querySelector('.app-segmented')).display !== 'none',
    overviewVisible: getComputedStyle(document.querySelector('.panel-overview')).display !== 'none',
    relationshipVisible: getComputedStyle(document.querySelector('.panel-relationship')).display !== 'none',
  }));
  report.push({ vp: 'interaction', route: 'profile-overview', profile });
  await page.screenshot({ path: `${SHOTS}/08-profile.png` });

  await page.tap('.app-segmented-item >> nth=1');
  await page.waitForTimeout(800);
  const rel = await page.evaluate(() => {
    const w = document.querySelector('.relationship-workspace');
    return {
      visible: !!w && getComputedStyle(document.querySelector('.panel-relationship')).display !== 'none',
      followups: document.querySelectorAll('.followup-row').length,
      interactions: document.querySelectorAll('.interaction-row').length,
      width: w ? Math.round(w.getBoundingClientRect().width) : 0,
    };
  });
  report.push({ vp: 'interaction', route: 'profile-relationship', rel });
  await page.screenshot({ path: `${SHOTS}/09-profile-relationship.png` });

  await page.tap('.app-segmented-item >> nth=2');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/10-profile-cards.png` });
}

await browser.close();

const bad = report.filter((r) => r.overflow > 0);
console.log(`\n=== SUMMARY: ${report.length} checks, ${bad.length} overflow issues ===`);
for (const b of bad) {
  console.log(`${b.vp} ${b.route}: overflow ${b.overflow}px`);
  for (const o of b.offenders) console.log(`    <${o.tag} class="${o.cls}"> left=${o.left} right=${o.right}`);
}
console.log('\n=== interactions ===');
for (const i of report.filter((r) => r.vp === 'interaction')) console.log(JSON.stringify(i));
console.log('\nconsole/page errors:', errors.length);
for (const e of errors.slice(0, 20)) console.log('  ' + e);

fs.writeFileSync('scripts/mobile-app-audit.json', JSON.stringify({ report, errors, firstPerson }, null, 2), 'utf8');
console.log('\nfull report: scripts/mobile-app-audit.json');
