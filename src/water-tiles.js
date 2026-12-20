import { quantize } from './ridge-tiles.js';
import { sea, palette } from './sea.js';
import { fox } from './fox.js';
export { palette };
// Common ocean codec for the handhelds, Mode 4 and SCREEN 2.
// Fixed sky, dictionary-coded wave sequence and a separate set of
// relative ring stamps, composited at the player's last splash.
export const table = (name, a) => 'const unsigned char ' + name + '[]={' + Array.from(a).join(',') + '};\n';
const take = (src, w, x, y) =>
  Uint8Array.from({ length: 64 }, (_, k) => src[(y * 8 + (k >> 3)) * w + x * 8 + (k & 7)]);
const clamp = (x, l, h) => Math.min(h, Math.max(x, l));
// Lloyd passes recover elongated foam and glints that straddle tile
// edges. Give the outermost texels greater weight to suppress seams.
function train(samples, limit) {
  const dict = quantize(samples, limit);
  const weights = Uint8Array.from({ length: 64 }, (_, i) =>
    i < 8 || i >= 56 || !(i & 7) || (i & 7) === 7 ? 2 : 1,
  );
  for (let k = 0; k < 2; k++) {
    const sums = dict.map(() => new Uint32Array(64)),
      hits = new Uint32Array(dict.length);
    for (const t of samples) {
      let best = Infinity;
      for (let n = 0; n < dict.length; n++) {
        const center = dict[n];
        let cost = 0;
        for (let i = 0; i < 64; i++) {
          const d = t[i] - center[i];
          cost += d * d * weights[i];
          if (cost >= best) break;
        }
        if (cost < best) {
          best = cost;
          t.id = n;
        }
        if (!best) break;
      }
      hits[t.id]++;
      const sum = sums[t.id];
      for (let i = 0; i < 64; i++) sum[i] += t[i];
    }
    if (k === 0)
      dict.forEach((tile, n) => {
        if (hits[n]) for (let i = 0; i < 64; i++) tile[i] = Math.round(sums[n][i] / hits[n]);
      });
  }
  return dict;
}
function ringStages(count, small) {
  const all = [],
    stages = [];
  for (let f = 0; f < 48; f++) {
    const big = f >= 24,
      phase = (f % 24) / 24;
    const rad = (big ? (small ? 66 : 102) : small ? 26 : 43) * (1 - (1 - phase) ** 1.45) + 6;
    const patches = [];
    for (let y = -7; y <= 7; y++)
      for (let x = -14; x <= 14; x++) {
        let active = false;
        const tile = Uint8Array.from({ length: 64 }, (_, j) => {
          const dx = x * 8 + (j & 7) - 3.5,
            dy = (y * 8 + (j >> 3) - 3.5) * 2;
          const d = Math.hypot(dx, dy) + Math.sin(dx * 0.21 + (f % 24) * 0.34 + dy * 0.07) * 0.85 - rad;
          const angle = Math.atan2(dy, dx);
          const shine =
            (1 - phase ** 5) *
            (0.94 + 0.19 * Math.sin(7 * angle + phase * 3) + 0.13 * Math.cos(3 * angle + phase));
          let l = 0;
          if (Math.abs(d) < 3.4) l = shine * 7.8 * (1 - Math.abs(d) / 3.5);
          else if (d < 0 && d > -8) l = -3.9 * shine;
          else if (Math.abs(d + 10) < 2.4 && rad > 19) l = 3.9 * shine;
          if (Math.abs(l) > 1.2) active = true;
          return clamp(Math.round(4.8 + l + 0.49 * Math.sin(j * 8.314 + x * 1.1 + y)), 1, 9);
        });
        if (active) {
          patches.push({ x, y, tile });
          all.push(tile);
        }
      }
    stages.push(patches);
  }
  const waves = train(all, count);
  return { waves, stages };
}
export function bake(w, h, kind) {
  const msx = kind === 'msx',
    gb = kind === 'gb',
    small = w === 160;
  const rows = small ? 6 : 8;
  const n = 145,
    limit = msx || gb ? 256 : 378;
  const { waves, stages } = ringStages(msx ? 111 : gb ? 97 : 122, small);
  const sky = [],
    water = [[], []],
    maps = [];
  for (let f = 0; f < 48; f++) {
    const img = sea(w, h, f / 48),
      map = [];
    for (let y = 0; y < h / 8; y++)
      for (let x = 0; x < w / 8; x++) {
        const j = y * (w / 8) + x;
        if (y < rows && f) {
          map.push(sky[j]);
          continue;
        }
        const t = take(img, w, x, y);
        if (y < rows) sky.push(t);
        else water[msx && y >= 16 ? 1 : 0].push(t);
        map.push(t);
      }
    maps.push(map);
  }
  const code = [];
  // Preserve every sky tile for MSX. Else discard duplicates before
  // quantizing so the tower, trees and sun keep their silhouettes.
  const ids = new Map();
  for (const t of sky) {
    const key = t.join(',');
    if (!ids.has(key)) {
      ids.set(key, code.length);
      code.push(t);
    }
    t.id = ids.get(key);
  }
  const skyCap = msx ? 256 : gb ? 72 : 176;
  if (code.length > skyCap) {
    const compressed = quantize(code, skyCap);
    for (const t of sky) t.id = code[ids.get(t.join(','))].id;
    code.splice(0, code.length, ...compressed);
  }
  const start = msx ? 0 : code.length;
  const a = train(water[0], (msx ? n : limit - waves.length) - start);
  for (const t of water[0]) t.id += start;
  const banks = msx
    ? [code, [...a, ...waves], [...train(water[1], n), ...waves]]
    : [[...code, ...a, ...waves]];
  const stamps = stages.map((patches) =>
    patches.flatMap(({ x, y, tile }) => [x + 16, y + 8, limit - waves.length + tile.id]),
  );
  return { banks, maps: maps.map((m) => m.map((t) => t.id)), stamps };
}
export function actor(dir, pose) {
  // 16x24 source sprite with feet submerged, a small bow wave and bubbles.
  const img = fox(11, pose & 1, dir),
    out = new Uint8Array(16 * 24);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 16; x++) {
      const i = y * 16 + x;
      if (pose === 2) {
        const t = img[(y + 5) * 24 + x + 4];
        out[i] = y > 6 && y < 22 && t ? (t === 1 ? 1 : 4) : 0;
        if ((y === 2 && x === 7) || (y === 5 && x === 10) || (y === 4 && x === 4)) out[i] = 3;
      } else {
        const sy = y + 4 - pose;
        const t = img[sy * 24 + x + 4];
        out[i] =
          y < 21 ? t : y === 21 ? (x >= 1 && x <= 14 ? 3 : 0) : y === 22 && (x + pose * 3) % 7 < 4 ? 4 : 0;
      }
    }
  return out;
}
export function tileActor(dir, pose, cb) {
  const src = actor(dir, pose);
  for (let i = 0; i < 6; i++) cb(take(src, 16, i % 2, i >> 1), i);
}
