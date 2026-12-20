import { art } from './art.js';
let chr;
// Unscaled 24x40 Ridge poses. 0 transparent, 1 outline, 2 coat, 3 cream.
export function fox(size = 12, action = 0, dir = 0) {
  if (!chr) {
    chr = Buffer.alloc(65536);
    art(chr);
  }
  const n = (3 * size + action) * 5 + Math.min(dir, 8 - dir),
    base = 64 * (1 + (n >> 2)) + 15 * (n % 4);
  return Uint8Array.from({ length: 960 }, (_, i) => {
    const x = dir > 4 ? 23 - (i % 24) : i % 24,
      y = (i / 24) | 0,
      p = 16 * (base + 3 * (y >> 3) + (x >> 3)) + (y & 7),
      s = 7 - (x & 7);
    return ((chr[p] >> s) & 1) | (((chr[p + 8] >> s) & 1) << 1);
  });
}
