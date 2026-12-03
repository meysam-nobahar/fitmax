import sharp from 'sharp';
import fs from 'node:fs';

const files = fs.readdirSync('assets-src/templates').filter((f) => f.endsWith('.png')).sort();

async function analyze(f) {
  const img = sharp(`assets-src/templates/${f}`);
  const meta = await img.metadata();
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;

  // ---- row ink profile (pixels far from the row median) ----
  const rowInk = new Uint32Array(H);
  for (let y = 0; y < H; y += 1) {
    const hist = new Uint32Array(256);
    const rowStart = y * W * 3;
    for (let x = 0; x < W; x += 1) {
      const i = rowStart + x * 3;
      hist[Math.round((data[i] + data[i + 1] + data[i + 2]) / 3)] += 1;
    }
    let acc = 0, med = 0;
    while (acc < W / 2 && med < 255) { acc += hist[med]; med += 1; }
    let ink = 0;
    for (let x = 0; x < W; x += 1) {
      const i = rowStart + x * 3;
      const b = Math.round((data[i] + data[i + 1] + data[i + 2]) / 3);
      if (Math.abs(b - med) > 42) ink += 1;
    }
    rowInk[y] = ink;
  }

  // text bands: runs of rows with ink > 0.15% of width
  const bands = [];
  let start = -1;
  for (let y = 0; y <= H; y += 1) {
    const isInk = y < H && rowInk[y] > W * 0.0015;
    if (isInk && start === -1) start = y;
    if (!isInk && start !== -1) {
      if (y - start >= 6) bands.push({ y0: start, y1: y - 1 });
      start = -1;
    }
  }

  // empty bands (no ink at all) longer than 40px, in the middle region
  const empty = [];
  start = -1;
  for (let y = 0; y <= H; y += 1) {
    const isInk = y < H && rowInk[y] > W * 0.0006;
    if (isInk && start === -1) start = y;
    if (!isInk && start !== -1) {
      if (y - start >= 40) empty.push({ y0: start, y1: y - 1, h: y - start });
      start = -1;
    }
  }

  console.log(`\n==== ${f} ${W}x${H} ====`);
  console.log('text bands (y ranges):', JSON.stringify(bands));
  console.log('empty bands >=40px:', JSON.stringify(empty));

  // ---- white box detection (for t1) ----
  const whiteComps = [];
  {
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i += 1) {
      const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      if (mx > 228 && mx - mn < 26) mask[i] = 1;
    }
    // simple flood-fill components
    const seen = new Uint8Array(W * H);
    const comps = [];
    for (let i = 0; i < W * H; i += 1) {
      if (!mask[i] || seen[i]) continue;
      const queue = [i];
      seen[i] = 1;
      let minX = W, maxX = 0, minY = H, maxY = 0, cnt = 0;
      while (queue.length) {
        const p = queue.pop();
        const px = p % W, py = (p / W) | 0;
        if (px < minX) minX = px; if (px > maxX) maxX = px;
        if (py < minY) minY = py; if (py > maxY) maxY = py;
        cnt += 1;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const ni = ny * W + nx;
          if (mask[ni] && !seen[ni]) { seen[ni] = 1; queue.push(ni); }
        }
      }
      if (cnt > 2000) comps.push({ x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, cnt });
    }
    console.log('white components (>2000px):', JSON.stringify(comps));
  }

  return { W, H, bands, empty };
}

for (const f of files) {
  await analyze(f);
}
