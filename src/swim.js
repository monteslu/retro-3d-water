import { fox } from './fox.js';
import { readFileSync } from 'node:fs';
export const source = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
export const table = (name, n, f) =>
  name + ': .byte ' + Array.from({ length: n }, (_, i) => f(i) & 255).join(',') + '\n';
export function swimmer(n, w, h) {
  const body = fox(14, (n >> 3) & 1, n & 7),
    data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ix = ((24 * x) / w) | 0,
        iy = ((y * 40) / h) | 0;
      const near = body[iy * 24 + ix],
        alt = body[iy * 24 + Math.min(23, ix + 1)];
      const ink = near || alt;
      if (n < 16) {
        if (iy < 26 + (n >> 3)) data[y * w + x] = ink;
        if (Math.abs(Math.hypot((ix - 12) / 11, (iy - 26) / 3) - 1) < 0.24 && iy >= 25) data[y * w + x] = 3;
      } else if (iy <= 33) data[y * w + x] = ink;
    }
  return data;
}
export function ring(x, y, n, ratio = 1) {
  const a = Math.atan2(y, x),
    r = 6 + n * 1.64,
    dist =
      Math.hypot(x, y * ratio) - r + 0.55 * Math.sin(a * 7 + n * 0.3) + 0.37 * Math.sin(a * 11 - n * 0.42);
  if (n >= 13 && Math.cos(a * 9 + n * 0.3) + Math.sin(a * 15) < (n - 14) * 0.43) return 0;
  if (Math.abs(dist) < 1.23) return 3;
  if (dist < 0 && dist > -3.35) return 1;
  if (n > 3 && Math.abs(dist + 5.2) < 0.89) return 2;
  if (n > 4 && Math.abs(dist + 6.6) < 0.62) return 1;
  return 0;
}
