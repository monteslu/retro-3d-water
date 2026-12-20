import { sea } from './sea.js';
// A second, warped light field on the shallow sand. The distance between
// the closest two moving wave foci picks out the bright folds.
export function surf(w, h, phase) {
  const pixels = sea(w, h, phase),
    t = phase * Math.PI * 2;
  const { sin, cos, floor, min, max } = Math;
  const sites = [];
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 24; i++) {
      let a = Math.sin(i * 23.8 + j * 19.57) * 745;
      sites.push([
        i + 0.25 + 0.56 * sin(a) + 0.26 * sin(t + a),
        j + 0.47 + 0.41 * cos(a * 3) + 0.31 * cos(t + a * 0.4),
      ]);
    }
  for (let y = Math.floor(h * 0.33); y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = y / h,
        k = y * w + x;
      const u = 2 + x / 18 + 0.25 * sin(y * 0.12 + sin(x * 0.21) + t) + 0.12 * cos(x * 0.4 + t);
      const b =
        1 + 11 * Math.log(1 + v * 1.25) + 0.31 * cos(0.092 * x + t) + 0.19 * sin(x * 0.15 + y * 0.24 - t);
      let f = 8,
        g = 8;
      for (let j = floor(b) - 1; j <= floor(b) + 1; j++)
        for (let i = floor(u) - 1; i <= floor(u) + 1; i++) {
          const site = sites[j * 24 + i],
            d = (site[0] - u) ** 2 + (site[1] - b) ** 2;
          if (d < f) {
            g = f;
            f = d;
          } else if (d < g) g = d;
        }
      const foam = max(0, 1 - 4 * (g - f)) * max(0, v - 0.55) * 4.5;
      const spread =
        sin(x * 0.06 + y * 0.19 + sin(x * 0.17 + y * 0.15 + t) * 1.6 + t) * 0.45 +
        0.32 * cos(y * 0.31 - x * 0.04 + t);
      pixels[k] = max(1, min(9, Math.round(pixels[k] + foam + spread + v * 0.57)));
    }
  return pixels;
}
