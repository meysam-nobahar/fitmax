import { chromium } from 'playwright-core';

// Credentials come from .env (or the environment), never hard-coded.
if (typeof process.loadEnvFile === 'function') { try { process.loadEnvFile('.env'); } catch { /* no .env */ } }
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'owner';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) throw new Error('Set ADMIN_PASSWORD in .env before running this script.');

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 360, height: 800 } });

await page.goto('http://localhost:4000/#/login', { waitUntil: 'networkidle' });
await page.fill('input[autocomplete="username"]', ADMIN_USERNAME);
await page.fill('input[type="password"]', ADMIN_PASSWORD);
await page.click('button[type="submit"]');
await page.waitForTimeout(1000);

await page.goto('http://localhost:4000/#/', { waitUntil: 'networkidle' });
await page.waitForSelector('.stat-card', { timeout: 8000 }).catch(() => console.log('no stat-card'));
await page.waitForTimeout(800);

const buttons = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.textContent.trim().slice(0, 40)));
console.log('buttons:', JSON.stringify(buttons));

try {
  await page.click('button:has-text("افزودن سریع")', { timeout: 5000 });
  console.log('clicked');
} catch (e) {
  console.log('click failed:', e.message.split('\n')[0]);
}
await page.waitForTimeout(600);
const modal = await page.evaluate(() => {
  const m = document.querySelector('.modal-backdrop');
  return m ? 'present' : 'absent';
});
console.log('modal:', modal);

await browser.close();
