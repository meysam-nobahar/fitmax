import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { config, ROOT } from '../config.js';
import { getDb, nowIso } from '../db.js';
import { getTemplate, TEMPLATE_W, TEMPLATE_H } from '../../src/data/storyTemplates.js';
import { toPersianDigits } from '../lib/jalaali.js';
import { telegramConfig } from './telegramService.js';

// Text is rendered with Skia (@napi-rs/canvas) instead of librsvg/SVG:
// shaping, bidi and text measurement are reliable, so Persian names stay
// connected and centered exactly where the template expects them.
const FONT_FAMILY = 'Vazirmatn';
let fontsReady = false;

function ensureFonts() {
  if (fontsReady) return;
  fontsReady = true;
  const dir = path.join(ROOT, 'fonts');
  for (const file of ['Vazirmatn-Bold.ttf', 'Vazirmatn-Medium.ttf']) {
    const filePath = path.join(dir, file);
    if (!fs.existsSync(filePath)) continue;
    try {
      GlobalFonts.registerFromPath(filePath, FONT_FAMILY);
    } catch { /* fall back to the system font below */ }
  }
}

function templateFilePath(id) {
  return path.join(ROOT, 'public', 'templates', `${id}.png`);
}

function fontFor(spec, size) {
  const weight = spec.weight === undefined ? 700 : spec.weight;
  return `${weight} ${size}px ${FONT_FAMILY}, sans-serif`;
}

/** Draw `text` centred at spec.x/spec.y, shrinking it to fit spec.maxWidth. */
function drawText(ctx, spec, text, { rtl = true } = {}) {
  if (!text) return;
  const cx = spec.x * TEMPLATE_W;
  const baseline = spec.y * TEMPLATE_H;
  const maxWidth = spec.maxWidth ? spec.maxWidth * TEMPLATE_W : 0;

  let size = spec.size;
  ctx.font = fontFor(spec, size);
  while (maxWidth && size > 22 && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = fontFor(spec, size);
  }

  ctx.save();
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = spec.color || '#ffffff';
  if (spec.shadow) {
    ctx.shadowColor = spec.shadow;
    ctx.shadowBlur = Math.round(size * 0.35);
    ctx.shadowOffsetY = Math.round(size * 0.06);
  }
  ctx.fillText(text, cx, baseline);
  ctx.restore();
}

/** Cheap self-test: proves the native canvas + Vazirmatn font load correctly. */
export function rendererStatus() {
  ensureFonts();
  const canvas = createCanvas(64, 64);
  const ctx = canvas.getContext('2d');
  ctx.font = `700 40px ${FONT_FAMILY}, sans-serif`;
  ctx.direction = 'rtl';
  const width = ctx.measureText('تست').width;
  const loaded = (GlobalFonts.families || []).some((f) => f.family === FONT_FAMILY);
  return {
    ok: Number.isFinite(width) && width > 0,
    font: FONT_FAMILY,
    loaded,
    width: Math.round(width * 100) / 100,
  };
}

/** Draw the personalised text on top of a template image and save a PNG. */
export async function generateCard({ person, templateId, percent, code }) {
  const template = getTemplate(templateId);
  if (!template) throw Object.assign(new Error('قالب یافت نشد'), { status: 404 });
  const tp = templateFilePath(template.id);
  if (!fs.existsSync(tp)) throw Object.assign(new Error('فایل قالب یافت نشد'), { status: 404 });

  ensureFonts();

  const image = await loadImage(tp);
  const canvas = createCanvas(TEMPLATE_W, TEMPLATE_H);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, TEMPLATE_W, TEMPLATE_H);

  // Repaint the white slot boxes (clears any placeholder baked into the design).
  for (const box of template.whiteBoxes || []) {
    const x = Math.round(box.x * TEMPLATE_W);
    const y = Math.round(box.y * TEMPLATE_H);
    const w = Math.round(box.w * TEMPLATE_W);
    const h = Math.round(box.h * TEMPLATE_H);
    const r = Math.round(Math.min(w, h) * 0.26);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  if (template.overlay.name) drawText(ctx, template.overlay.name, person.full_name, { rtl: true });
  if (template.overlay.percent) {
    const pct = String(percent ?? '').trim();
    if (pct) drawText(ctx, template.overlay.percent, `${toPersianDigits(pct)}٪`, { rtl: true });
  }
  if (template.overlay.code) drawText(ctx, template.overlay.code, code, { rtl: false });

  const outName = `story-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.png`;
  const outPath = path.join(config.uploadsDir, outName);
  fs.writeFileSync(outPath, await canvas.encode('png'));
  return { imagePath: `/uploads/${outName}`, filePath: outPath };
}

export function saveCardRecord(personId, templateId, percent, code, imagePath) {
  return getDb().prepare(
    `INSERT INTO story_cards (person_id, template_id, discount_percent, discount_code, image_path, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(personId, templateId, percent ? String(percent) : null, code || null, imagePath, nowIso()).lastInsertRowid;
}

/** Send a generated card image to the configured Telegram chat (sendPhoto). */
export async function sendCardToTelegram(card, caption) {
  const cfg = telegramConfig();
  if (!cfg.token) throw new Error('توکن ربات تلگرام تنظیم نشده است');
  if (!cfg.chatId) throw new Error('شناسه چت تلگرام تنظیم نشده است');

  const file = path.join(config.uploadsDir, path.basename(card.image_path));
  if (!fs.existsSync(file)) throw new Error('فایل کارت یافت نشد');
  const buf = fs.readFileSync(file);

  const form = new FormData();
  form.append('chat_id', cfg.chatId);
  form.append('caption', caption || '🎂 FITMAX HUB — کارت استوری');
  form.append('photo', new Blob([buf], { type: 'image/png' }), 'story-card.png');

  const res = await fetch(`https://api.telegram.org/bot${cfg.token}/sendPhoto`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(data.description || `Telegram HTTP ${res.status}`);
  return data.result;
}
