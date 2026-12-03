import sharp from 'sharp';
import fs from 'node:fs';

// --- 1. Persian text rendering test (Pango via librsvg) ---
const svg = (font) => `<svg width="700" height="220" xmlns="http://www.w3.org/2000/svg">
  <rect width="700" height="220" fill="#151518"/>
  <text x="350" y="130" font-family="${font}" font-size="80" fill="#ffffff" text-anchor="middle">علی رضایی ۳۰٪</text>
</svg>`;

async function inkCount(buf) {
  const { data } = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true });
  let ink = 0;
  for (let i = 0; i < data.length; i += 1) if (data[i] > 180) ink += 1;
  return ink;
}

for (const font of ['Tahoma', 'Segoe UI', 'Arial', 'DejaVu Sans', 'sans-serif']) {
  try {
    const buf = await sharp(Buffer.from(svg(font))).png().toBuffer();
    console.log(`font "${font}": white-ink pixels = ${await inkCount(buf)}`);
  } catch (e) {
    console.log(`font "${font}": ERROR ${e.message}`);
  }
}

// --- 2. layout analysis per template ---
const RAMP = ' .:-=+*#%@'; // dark -> bright
const files = fs.readdirSync('assets-src/templates').filter((f) => f.endsWith('.png')).sort();

function colorClass(r, g, b) {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const brt = (r + g + b) / 3;
  if (brt < 50) return 'K';
  if (mx - mn < 36) {
    if (brt > 210) return 'W';
    if (brt > 140) return 'L';
    if (brt > 70) return 'D';
    return 'K';
  }
  let h = 0;
  if (mx === r) h = ((g - b) / (mx - mn)) * 60;
  else if (mx === g) h = (2 + (b - r) / (mx - mn)) * 60;
  else h = (4 + (r - g) / (mx - mn)) * 60;
  if (h < 0) h += 360;
  if (h < 18 || h >= 340) return 'R';
  if (h < 68) return 'Y';
  if (h < 165) return 'G';
  if (h < 200) return 'C';
  if (h < 262) return 'B';
  return 'M';
}

for (const f of files) {
  console.log('\n==================================================');
  console.log(`TEMPLATE ${f}`);
  const { data, info } = await sharp(`assets-src/templates/${f}`)
    .resize(54, 36, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // brightness map
  let bmap = '';
  for (let y = 0; y < info.height; y += 1) {
    let line = '';
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 3;
      const b = (data[i] + data[i + 1] + data[i + 2]) / 3;
      line += RAMP[Math.min(9, Math.floor(b / 25.6))];
    }
    bmap += line + '\n';
  }
  console.log('-- brightness (dark . -> bright @) --');
  console.log(bmap);

  // color map
  let cmap = '';
  for (let y = 0; y < info.height; y += 1) {
    let line = '';
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 3;
      line += colorClass(data[i], data[i + 1], data[i + 2]);
    }
    cmap += line + '\n';
  }
  console.log('-- colors (K black, W white, L/D gray, R red, Y yellow, G green, C cyan, B blue, M magenta) --');
  console.log(cmap);

  // row busyness: avg brightness per row + variance
  console.log('-- row profile (row: avg brightness / busyness) --');
  for (let y = 0; y < info.height; y += 1) {
    let sum = 0;
    let sumSq = 0;
    for (let x = 0; x < info.width; x += 1) {
      const i = (y * info.width + x) * 3;
      const b = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sum += b; sumSq += b * b;
    }
    const avg = sum / info.width;
    const variance = sumSq / info.width - avg * avg;
    const bar = '#'.repeat(Math.min(40, Math.floor(Math.sqrt(variance) / 2)));
    console.log(String(y).padStart(2) + ' avg=' + String(Math.round(avg)).padStart(3) + ' sd=' + String(Math.round(Math.sqrt(variance))).padStart(3) + ' |' + bar);
  }
}
