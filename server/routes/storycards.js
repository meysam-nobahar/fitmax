import { Router } from 'express';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, ok, ApiError } from '../lib/http.js';
import { logActivity } from '../lib/audit.js';
import { STORY_TEMPLATES, getTemplate } from '../../src/data/storyTemplates.js';
import { generateCard, saveCardRecord, sendCardToTelegram } from '../services/storyCardService.js';

const router = Router();
router.use(requireAuth);

router.get('/templates', (req, res) => {
  ok(res, {
    templates: STORY_TEMPLATES.map((t) => ({
      id: t.id,
      title: t.title,
      kind: t.kind,
      fields: t.fields,
      thumb: `/templates/thumbs/${t.id}.webp`,
      image: `/templates/${t.id}.png`,
    })),
  });
});

router.get('/person/:id', (req, res) => {
  const rows = getDb().prepare(
    'SELECT * FROM story_cards WHERE person_id = ? ORDER BY created_at DESC'
  ).all(Number(req.params.id));
  ok(res, { cards: rows });
});

router.post('/generate', asyncHandler(async (req, res) => {
  const { person_id, template_id, percent, code } = req.body || {};
  const person = getDb().prepare('SELECT * FROM people WHERE id = ?').get(Number(person_id));
  if (!person) throw new ApiError(404, 'فرد یافت نشد');

  const template = getTemplate(String(template_id || ''));
  if (!template) throw new ApiError(404, 'قالب یافت نشد');

  const needsPercent = !!template.fields.percent;
  const needsCode = !!template.fields.code;

  let pct = '';
  if (needsPercent) {
    pct = String(percent ?? '').trim();
    if (!/^\d{1,3}$/.test(pct)) throw new ApiError(400, 'درصد تخفیف باید عددی بین ۰ تا ۱۰۰ باشد');
    if (Number(pct) > 100) throw new ApiError(400, 'درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد');
  }
  let cd = '';
  if (needsCode) {
    cd = String(code ?? '').trim();
    if (!cd) throw new ApiError(400, 'کد تخفیف الزامی است');
  }

  const { imagePath } = await generateCard({ person, templateId: template.id, percent: pct, code: cd });
  const id = saveCardRecord(person.id, template.id, pct || null, cd || null, imagePath);
  logActivity(req.user.id, 'storycard.generate', 'story_card', id, { person_id: person.id, template_id: template.id, percent: pct }, req.ip);
  ok(res, { card: getDb().prepare('SELECT * FROM story_cards WHERE id = ?').get(id) }, 201);
}));

router.post('/:id/telegram', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const card = getDb().prepare('SELECT * FROM story_cards WHERE id = ?').get(id);
  if (!card) throw new ApiError(404, 'کارت یافت نشد');
  const person = getDb().prepare('SELECT full_name FROM people WHERE id = ?').get(card.person_id);
  try {
    await sendCardToTelegram(card, `🎁 FITMAX HUB — کارت استوری برای ${person ? person.full_name : ''}`);
  } catch (e) {
    // Telegram config/API errors are user-fixable → report them as 400 with the message
    throw new ApiError(400, e.message);
  }
  logActivity(req.user.id, 'storycard.send_telegram', 'story_card', id, null, req.ip);
  ok(res, { sent: true });
}));

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const card = getDb().prepare('SELECT * FROM story_cards WHERE id = ?').get(id);
  if (!card) throw new ApiError(404, 'کارت یافت نشد');
  getDb().prepare('DELETE FROM story_cards WHERE id = ?').run(id);
  logActivity(req.user.id, 'storycard.delete', 'story_card', id, null, req.ip);
  ok(res, { deleted: true });
});

export default router;
