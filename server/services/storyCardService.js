import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { config, ROOT } from '../config.js';
import { getDb, nowIso } from '../db.js';
import { getTemplate, TEMPLATE_W, TEMPLATE_H } from '../../src/data/storyTemplates.js';
import { toPersianDigits } from '../lib/jalaali.js';
import { telegramConfig } from './telegramService.js';

const FONT_STACK = "Vazirmatn, 'Segoe UI', Tahoma, 'DejaVu Sans', sans-serif";

function escapeXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function templateFilePath(id) {
  return path.join(ROOT, 'public', 'templates', `${id}.png`);
}

function fitSize(spec, text) {
  let size = spec.size;
  if (spec.maxWidth) {
    const maxPx = spec.maxWidth * TEMPLATE_W;
    const approx = Math.floor((maxPx * 0.9) / Math.max(1, [...text].length) / 0.62);
    size = Math.min(size, Math.max(26, approx));
  }
  return size;
}

/** Build a transparent SVG overlay with the personalised text. */
export function buildOverlaySvg(template, { name, percent, code }) {
  const parts = [`<svg width="${TEMPLATE_W}" height="${TEMPLATE_H}" xmlns="http://www.w3.org/2000/svg">`];

  // Repaint the white slot boxes (clears any placeholder baked into the design).
  for (const box of template.whiteBoxes || []) {
    const rx = Math.round(box.w * TEMPLATE_W * 0.07);
    parts.push(
      `<rect x="${Math.round(box.x * TEMPLATE_W)}" y="${Math.round(box.y * TEMPLATE_H)}" ` +
      `width="${Math.round(box.w * TEMPLATE_W)}" height="${Math.round(box.h * TEMPLATE_H)}" rx="${rx}" fill="#ffffff"/>`
    );
  }

  const render = (spec, text) => {
    if (!text) return;
    const size = fitSize(spec, text);
    const x = Math.round(spec.x * TEMPLATE_W);
    const y = Math.round(spec.y * TEMPLATE_H);
    const weight = spec.weight || 700;
    const stroke = spec.stroke === undefined ? 'rgba(0,0,0,0.55)' : spec.stroke;

    if (spec.backdrop) {
      const w = Math.round([...text].length * size * 0.62 + size * 0.9);
      const h = Math.round(size * 1.32);
      parts.push(
        `<rect x="${Math.round(x - w / 2)}" y="${Math.round(y - h * 0.72)}" width="${w}" height="${h}" rx="${Math.round(h / 2)}" fill="${spec.backdrop}"/>`
      );
    }

    const strokeAttr = stroke && stroke !== 'none'
      ? ` stroke="${stroke}" stroke-width="${Math.max(2, Math.round(size * 0.07))}" paint-order="stroke"`
      : '';
    parts.push(
      `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT_STACK}" font-size="${size}" ` +
      `font-weight="${weight}" fill="${spec.color}"${strokeAttr}>${escapeXml(text)}</text>`
    );
  };

  if (template.overlay.name) render(template.overlay.name, name);
  if (template.overlay.percent) {
    const pct = String(percent ?? '').trim();
    if (pct) render(template.overlay.percent, `${toPersianDigits(pct)}٪`);
  }
  if (template.overlay.code) render(template.overlay.code, code);

  parts.push('</svg>');
  return Buffer.from(parts.join(''));
}

/** Composite the personalised overlay onto the template and save a PNG. */
export async function generateCard({ person, templateId, percent, code }) {
  const template = getTemplate(templateId);
  if (!template) throw Object.assign(new Error('قالب یافت نشد'), { status: 404 });
  const tp = templateFilePath(template.id);
  if (!fs.existsSync(tp)) throw Object.assign(new Error('فایل قالب یافت نشد'), { status: 404 });

  const svg = buildOverlaySvg(template, { name: person.full_name, percent, code });
  const outName = `story-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.png`;
  const outPath = path.join(config.uploadsDir, outName);

  await sharp(tp).composite([{ input: svg }]).png().toFile(outPath);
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
