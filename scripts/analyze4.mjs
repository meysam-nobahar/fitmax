import sharp from 'sharp';
import fs from 'node:fs';

const files = fs.readdirSync('assets-src/templates').filter((f) => f.endsWith('.png')).sort();

async function analyze(f) {
  const { data, info } = await sharp(`assets-src/templates/${f}`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const x0 = Math.round(W * 0.30);
  const x1 = Math.round(W * 0.70);

  // center-strip strong-contrast ink, 10px bins
  console.log(`\n==== ${f} (center strip x ${x0}-${x1}) ====`);
  for (let y0 = 0; y0 < H; y0 += 10) {
    let ink = 0;
    let bright = 0;
    const y1m = Math.min(H, y0 + 10);
    for (let y = y0; y < y1m; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = (y * W + x) * 3;
        const g = (data[i] + data[i + 1] + data[i + 2]) / 3;
        let sum = 0, n = 0;
        for (let dx = -24; dx <= 24; dx += 6) {
          const xx = x + dx;
          if (xx < 0 || xx >= W) continue;
          const ii = (y * W + xx) * 3;
          sum += (data[ii] + data[ii + 1] + data[ii + 2]) / 3;
          n += 1;
        }
        if (Math.abs(g - sum / n) > 60) {
          ink += 1;
          if (g > 180) bright += 1;
        }
      }
    }
    const total = (y1m - y0) * (x1 - x0);
    const frac = ink / total;
    if (frac > 0.0005) {
      const bar = '#'.repeat(Math.min(60, Math.round(frac * 4000)));
      console.log(String(y0).padStart(4) + ' |' + bar + `  ink=${(frac * 100).toFixed(1)}% bright=${(bright / total * 100).toFixed(1)}%`);
    }
  }
}

for (const f of files) await analyze(f);
