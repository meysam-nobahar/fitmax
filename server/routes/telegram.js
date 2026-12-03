import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import { getSetting, setSetting, maskSecret } from '../lib/settings.js';
import { telegramConfig, telegramGetMe, sendTelegramMessage } from '../services/telegramService.js';

const router = Router();
router.use(requireAuth);

router.get('/status', (req, res) => {
  const cfg = telegramConfig();
  ok(res, {
    enabled: cfg.enabled,
    hasToken: !!cfg.token,
    tokenMasked: cfg.token ? maskSecret(cfg.token) : '',
    chatId: cfg.chatId || '',
  });
});

router.post('/settings', asyncHandler(async (req, res) => {
  const { enabled, bot_token, chat_id } = req.body || {};
  if (enabled !== undefined) setSetting('telegram_enabled', enabled ? '1' : '0');
  if (bot_token !== undefined) setSetting('telegram_bot_token', String(bot_token).trim());
  if (chat_id !== undefined) setSetting('telegram_chat_id', String(chat_id).trim());
  logActivity(req.user.id, 'telegram.settings_update', 'setting', null, { enabled, chatId: chat_id, tokenChanged: bot_token !== undefined }, req.ip);
  const cfg = telegramConfig();
  ok(res, { enabled: cfg.enabled, hasToken: !!cfg.token, tokenMasked: cfg.token ? maskSecret(cfg.token) : '', chatId: cfg.chatId || '' });
}));

router.post('/test-connection', asyncHandler(async (req, res) => {
  const cfg = telegramConfig();
  if (!cfg.token) throw Object.assign(new Error('توکن ربات تنظیم نشده است'), { status: 400 });
  const me = await telegramGetMe(cfg.token);
  logActivity(req.user.id, 'telegram.test_connection', 'setting', null, { username: me.username }, req.ip);
  ok(res, { ok: true, bot: { id: me.id, username: me.username, firstName: me.first_name } });
}));

router.post('/test-message', asyncHandler(async (req, res) => {
  const cfg = telegramConfig();
  if (!cfg.token || !cfg.chatId) throw Object.assign(new Error('توکن و شناسه چت تنظیم نشده است'), { status: 400 });
  const result = await sendTelegramMessage('✅ FITMAX HUB — پیام تست تلگرام با موفقیت ارسال شد.', { token: cfg.token, chatId: cfg.chatId });
  logActivity(req.user.id, 'telegram.test_message', 'setting', null, { messageId: result.message_id }, req.ip);
  ok(res, { ok: true, messageId: result.message_id });
}));

router.get('/logs', (req, res) => {
  const total = getDb().prepare(`SELECT COUNT(*) AS c FROM notification_logs WHERE channel = 'telegram'`).get().c;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const perPage = Math.min(100, Math.max(1, parseInt(req.query.perPage, 10) || 25));
  const rows = getDb().prepare(
    `SELECT l.*, p.full_name, r.reminder_type
     FROM notification_logs l
     LEFT JOIN people p ON p.id = l.person_id
     LEFT JOIN scheduled_reminders r ON r.id = l.reminder_id
     WHERE l.channel = 'telegram'
     ORDER BY l.created_at DESC LIMIT ? OFFSET ?`
  ).all(perPage, (page - 1) * perPage);
  ok(res, { logs: rows, total, page, perPage, pages: Math.max(1, Math.ceil(total / perPage)) });
});

export default router;
