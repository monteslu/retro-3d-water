// Mode 4 can reflect each background pattern about either axis. Fit one
// quadrant of the splash and use the VDP flips to reconstruct the others.
import { sea, foreground } from './sea.js';
import { quantize } from './ridge-tiles.js';
import { light } from './gba-light.js';
const { min, max, round, abs, sin, cos, exp, hypot } = Math;
const limit = (x, l, h) => max(l, min(h, x));
const flip = (x, y) => (x ? 7 : 0) ^ (y ? 56 : 0);
const flags = (mask) => (mask & 7 ? 512 : 0) | (mask & 56 ? 1024 : 0);
function train(samples, count) {
  const book = quantize(samples, count);
  for (let pass = 0; pass < 5; pass++) {
    const sums = book.map(() => new Uint32Array(64)),
      counts = new Uint32Array(count);
    for (const t of samples) {
      let best = Infinity;
      for (let n = 0; n < book.length; n++) {
        const row = book[n];
        let d = 0;
        for (let i = 0; i < 64 && d < best; i++) d += (row[i] - t[i]) ** 2;
        if (d < best) {
          t.id = n;
          best = d;
        }
        if (!d) break;
      }
      counts[t.id]++;
      const sum = sums[t.id];
      for (let i = 0; i < 64; i++) sum[i] += t[i];
    }
    book.forEach((row, n) => {
      if (counts[n]) for (let i = 0; i < 64; i++) row[i] = sums[n][i] / counts[n];
    });
  }
  return book;
}
// Quantize after fitting to preserve fractional highlights through the fit.
const pattern = (row) =>
  row.map((v, i) => limit(Math.floor(v / 24 + 0.5 + 0.035 * sin(i * 19.113 + i * i * 1.39)), 1, 8));
function ripple() {
  const samples = [],
    frames = [];
  for (let n = 0; n < 56; n++) {
    const large = n >= 24,
      age = large ? n - 24 : n;
    const r = 6 + age * (large ? 3.48 : 1.8);
    const decay = max(0, min(1, ((large ? 32 : 16) - age) / (large ? 8 : 7)));
    const patches = [];
    for (let y = -7; y <= 7; y++)
      for (let x = -14; x <= 14; x++) {
        if (abs(hypot(x * 8, y * 16) - r) > 24) continue;
        const mask = flip(x < 0, y < 0);
        const tile = new Uint8Array(64);
        let energy = 0;
        for (let i = 0; i < 64; i++) {
          const u = x * 8 + (i & 7) - 3.5,
            v = (y * 8 + (i >> 3) - 3.5) * 2;
          const d = hypot(u, v);
          const z =
            (d - r + 0.48 * sin(u * 0.17 + age * 0.37 + 0.09 * v)) / (1 + (0.32 * abs(v)) / max(d, 1));
          const g = (a, b) => exp(-(((z + a) / b) ** 2));
          const glint = sin(u * 0.45 + v * 0.48 + n * 0.33) + cos(u * 0.26 - v * 0.17 + n * 0.5);
          const h =
            decay *
            (large
              ? 4.25 * g(0, 3.45) - 3.25 * g(5.8, 4.25) + 2.4 * g(11.4, 2.7)
              : (3.95 * g(0, 2.6) - 2.05 * g(4.1, 3.1)) * (0.88 + 0.16 * glint));
          tile[i ^ mask] = round(24 * limit(4.74 + h + glint * 0.24, 1, 8));
          energy += abs(h);
        }
        if (energy > (large ? 39 : 26)) {
          samples.push(tile);
          patches.push({ x, y, tile, mask });
        }
      }
    frames.push(patches);
  }
  const book = train(samples, 122);
  const stamps = frames.map((row) =>
    row.flatMap(({ x, y, tile, mask }) => [x + 16, y + 8, tile.id, 1 + (flags(mask) >> 8) + (y < 0 ? 8 : 0)]),
  );
  return { waves: book.map(pattern), stamps };
}
export function ocean() {
  const { waves, stamps } = ripple();
  const sky = sea();
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 256; x++) {
      const i = 256 * y + x;
      const land = foreground(x, y);
      if (land >= 0) {
        sky[i] = land;
        continue;
      }
      if (y >= 54) {
        const spec = abs(x - 171 + sin(y * 1.3) * 5);
        sky[i] = spec < 6 ? 8 : spec < 13 ? 5 : y < 58 ? 3 : 2;
        continue;
      }
      if (sky[i] === 1) continue;
      const r = hypot(x - 171, y - 26);
      let c = y < 16 ? 3 : y < 32 ? 4 : y < 40 ? 5 : 6;
      if (r < 46) c = max(c, 5);
      if (r < 36) c = max(c, 6);
      if (r < 24) c = 7;
      if (r < 15) c = 13;
      if (r < 12) c = 9;
      for (const [cx, cy, w, h] of [
        [0, 14, 22, 7],
        [60, 23, 31, 13],
        [85, 26, 18, 6],
        [122, 37, 22, 7],
        [221, 15, 27, 11],
      ]) {
        const u = (x - cx) / w;
        if (abs(u) > 1 || y > cy) continue;
        const edge = cy - h * (1 - u * u) * (0.7 + 0.21 * cos(u * 8) + 0.075 * sin(16 * u));
        if (y >= edge) c = y - edge < 2 ? 9 : y > cy - 2 ? 6 : 7;
      }
      if (y > 51 - 9 * exp(-(((x - 128) / 20) ** 2)) - 4 * exp(-(((x - 80) / 16) ** 2)) + sin(x * 0.31))
        c = 4;
      if (y > 53 - 5 * exp(-(((x - 99) / 23) ** 2)) + sin(x * 0.17)) c = 3;
      sky[i] = c;
    }
  const fixed = [],
    index = new Map(),
    top = [];
  for (let j = 0; j < 256; j++) {
    const at = (j % 32) * 8 + (j >> 5) * 2048;
    const tile = Array.from({ length: 64 }, (_, i) => sky[at + (i & 7) + (i >> 3) * 256]);
    let key = tile.join(',');
    let orientation = 0;
    for (const mask of [7, 56, 63]) {
      const flipped = tile.map((_, i) => tile[i ^ mask]).join(',');
      if (index.has(flipped)) {
        key = flipped;
        orientation = mask;
        break;
      }
    }
    if (!index.has(key)) {
      index.set(key, fixed.length);
      fixed.push(tile);
    }
    top.push([index.get(key), orientation]);
  }
  // Preserve silhouettes and flat colors exactly.
  const skyBook = fixed;
  if (skyBook.length >= 256) throw Error('SMS sky exceeds tile budget');
  const samples = [],
    frames = [];
  for (let n = 0; n < 48; n++) {
    const image = light(256, 192, n / 48);
    const frame = [];
    for (let j = 256; j < 768; j++) {
      const at = (j % 32) * 8 + (j >> 5) * 2048;
      const t = new Uint8Array(64);
      let dx = 0,
        dy = 0;
      for (let i = 0; i < 64; i++) {
        const v = image[at + (i & 7) + (i >> 3) * 256];
        const shade = (v - 16) * 0.0305 + 0.77;
        const value = limit(shade + (shade > 7.35 ? 0.6 : shade > 5.5 ? -0.18 : 0), 1, 8);
        t[i] = round(value * 24);
        dx += (i & 7) < 4 ? -value : value;
        dy += i < 32 ? -value : value;
      }
      const mask = flip(dx < 0, dy < 0);
      const dim = max(...t) <= 144;
      const tile = t.map((_, i) => t[i ^ mask] + (dim ? 24 : 0));
      samples.push(tile);
      frame.push({ tile, mask, dim });
    }
    frames.push(frame);
  }
  const start = skyBook.length;
  const water = train(samples, 256 - start).map(pattern);
  const maps = frames.map((row) => [
    ...top.map(([i, m]) => i + flags(m)),
    ...row.map(({ tile, mask, dim }) => start + tile.id + flags(mask) + (dim ? 2048 : 0)),
  ]);
  console.log(
    'Sky, water and ripple patterns',
    start,
    water.length,
    waves.length,
    'peak patches',
    max(...stamps.map((s) => s.length / 4)),
  );
  return { banks: [[...skyBook, ...water, ...waves]], maps, stamps };
}
