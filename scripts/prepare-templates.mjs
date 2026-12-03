import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'assets-src/templates';
const DST = 'public/templates';

fs.mkdirSync(path.join(DST, 'thumbs'), { recursive: true });

for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.png')).sort()) {
  fs.copyFileSync(path.join(SRC, f), path.join(DST, f));
  await sharp(path.join(SRC, f)).resize({ width: 270 }).webp({ quality: 72 })
    .toFile(path.join(DST, 'thumbs', f.replace(/\.png$/, '.webp')));
  console.log('prepared', f);
}
console.log('done');
