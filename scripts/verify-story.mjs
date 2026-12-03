import sharp from 'sharp';
import { initDb, getDb } from '../server/db.js';
import { generateCard } from '../server/services/storyCardService.js';
import { STORY_TEMPLATES } from '../src/data/storyTemplates.js';

initDb();
const person = getDb().prepare('SELECT * FROM people WHERE id = 43').get();
console.log('person:', person.id, person.full_name);

async function countIn(path, region, test) {
  const { data } = await sharp(path)
    .extract({ left: region.left, top: region.top, width: region.width, height: region.height })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let i = 0; i < data.length; i += 3) {
    if (test(data[i], data[i + 1], data[i + 2])) n += 1;
  }
  return n;
}
const isWhite = (r, g, b) => r > 200 && g > 200 && b > 200;
const isRed = (r, g, b) => r > 150 && g < 110 && b < 110;

for (const t of STORY_TEMPLATES) {
  const { filePath } = await generateCard({ person, templateId: t.id, percent: '30', code: 'FITMAX30' });
  const spec = t.overlay.name;
  const cx = Math.round(spec.x * 1086);
  const cy = Math.round(spec.y * 1448);
  const half = Math.round(spec.size * 1.05);
  const region = { left: Math.max(0, cx - 420), top: Math.max(0, cy - Math.round(spec.size * 0.75)), width: 840, height: Math.round(spec.size * 1.6) };
  const before = await countIn(`public/templates/${t.id}.png`, region, isWhite);
  const after = await countIn(filePath, region, isWhite);
  console.log(`${t.id} name@y=${(spec.y * 1448).toFixed(0)}: white-px ${before} -> ${after} (delta ${after - before})`);
}

// t1 box verification: red text present inside both white boxes
const t1 = STORY_TEMPLATES[0];
const { filePath } = await generateCard({ person, templateId: 't1', percent: '30', code: 'FITMAX30' });
const big = { left: 286, top: 813, width: 321, height: 77 };
const pill = { left: 677, top: 851, width: 200, height: 39 };
console.log('t1 big-box white px:', await countIn(filePath, big, isWhite), 'red px:', await countIn(filePath, big, isRed));
console.log('t1 pill white px:', await countIn(filePath, pill, isWhite), 'red px:', await countIn(filePath, pill, isRed));
