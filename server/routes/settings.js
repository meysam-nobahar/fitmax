import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import { getSetting, setSetting } from '../lib/settings.js';
import { parseTime } from '../lib/time.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  ok(res, {
    settings: {
      reminders_enabled: getSetting('reminders_enabled') !== '0',
      reminder_10_day_enabled: getSetting('reminder_10_day_enabled') !== '0',
      reminder_48_hour_enabled: getSetting('reminder_48_hour_enabled') !== '0',
      birthday_notify_time: getSetting('birthday_notify_time') || '09:00',
    },
  });
});

router.put('/', asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (body.reminders_enabled !== undefined) setSetting('reminders_enabled', body.reminders_enabled ? '1' : '0');
  if (body.reminder_10_day_enabled !== undefined) setSetting('reminder_10_day_enabled', body.reminder_10_day_enabled ? '1' : '0');
  if (body.reminder_48_hour_enabled !== undefined) setSetting('reminder_48_hour_enabled', body.reminder_48_hour_enabled ? '1' : '0');
  if (body.birthday_notify_time !== undefined) {
    const t = parseTime(body.birthday_notify_time);
    const v = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
    if (body.birthday_notify_time && !/^\d{1,2}:\d{2}$/.test(String(body.birthday_notify_time).trim())) {
      throw new ApiError(400, 'فرمت ساعت باید HH:MM باشد');
    }
    setSetting('birthday_notify_time', v);
  }
  logActivity(req.user.id, 'settings.update', 'setting', null, body, req.ip);
  ok(res, {
    settings: {
      reminders_enabled: getSetting('reminders_enabled') !== '0',
      reminder_10_day_enabled: getSetting('reminder_10_day_enabled') !== '0',
      reminder_48_hour_enabled: getSetting('reminder_48_hour_enabled') !== '0',
      birthday_notify_time: getSetting('birthday_notify_time') || '09:00',
    },
  });
}));

export default router;
