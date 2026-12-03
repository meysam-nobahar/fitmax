import { getSetting } from '../lib/settings.js';

export function telegramConfig() {
  return {
    enabled: getSetting('telegram_enabled') === '1',
    token: getSetting('telegram_bot_token'),
    chatId: getSetting('telegram_chat_id'),
  };
}

function apiUrl(token, method) {
  return `https://api.telegram.org/bot${token}/${method}`;
}

/** Call getMe to validate a token without sending anything. */
export async function telegramGetMe(token) {
  const res = await fetch(apiUrl(token, 'getMe'), { method: 'GET' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `Telegram HTTP ${res.status}`);
  }
  return data.result;
}

export async function sendTelegramMessage(text, { token, chatId } = {}) {
  const t = token || getSetting('telegram_bot_token');
  const c = chatId || getSetting('telegram_chat_id');
  if (!t) throw new Error('توکن ربات تلگرام تنظیم نشده است');
  if (!c) throw new Error('شناسه چت تلگرام تنظیم نشده است');

  const res = await fetch(apiUrl(t, 'sendMessage'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: c, text, parse_mode: 'HTML' }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.description || `Telegram HTTP ${res.status}`);
  }
  return data.result;
}

export function buildBirthdayMessage({ person, categoryName, birthdayJalali, reminderType, ageNext }) {
  const remaining = reminderType === '10_day' ? '10 روز' : '48 ساعت';
  const lines = [
    '🎂 FITMAX HUB — یادآوری تولد',
    '',
    'تولد یکی از اعضا نزدیک است!',
    '',
    `👤 نام: ${person.full_name}`,
    categoryName ? `🏷 دسته‌بندی: ${categoryName}` : null,
    `📅 تاریخ تولد: ${birthdayJalali}`,
    '',
    `⏳ زمان باقی‌مانده: ${remaining}`,
    '',
    'FITMAX',
  ].filter((l) => l !== null);
  return lines.join('\n');
}
