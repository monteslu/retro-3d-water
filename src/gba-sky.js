import { foreground } from './sea.js';
// Keep water indices 48..255 for the lens. Reserve 32 shades for the sky.
import { color, light } from './gba-light.js';
const { sin, cos, round, hypot, min, max, exp, abs } = Math;
function gradient(stops, count) {
  return Array.from({ length: count }, (_, i) => {
    const s = ((stops.length - 1) * i) / (count - 1),
      j = min(stops.length - 2, Math.floor(s)),
      f = s - j;
    return [0, 8, 16].reduce(
      (c, b) => c | (round(((stops[j] >> b) & 255) * (1 - f) + ((stops[j + 1] >> b) & 255) * f) << b),
      0,
    );
  });
}
export const inks = [...color];
inks.splice(16, 32, ...gradient([0x12449d, 0x218cda, 0x50c9f2, 0xa0ecf7, 0xffdf9c, 0xfffcec], 32));
const clamp = (x, a, b) => min(b, max(a, x));
export function bay(frame) {
  const phase = frame / 80,
    t = phase * 2 * Math.PI;
  const image = light(240, 160, phase);
  for (let y = 0; y < 160; y++)
    for (let x = 0; x < 240; x++) {
      const pos = y * 240 + x,
        c = image[pos];
      if (y >= 45) {
        if (c < 16) continue;
        const z = (y - 45) / 115;
        const m = x + 5 * sin(y * 1.47 + t * 3) + z * 11 * sin(x * 0.12 + y * 0.74 + t);
        const island = max(0, 1 - (y - 45) / 34) * max(0, 1 - min(abs(m - 25), abs(m - 222)) / 48);
        const sliver = 18 * max(0, 1 - abs(m - 41) / 5) * max(0, 1 - (y - 45) / 24);
        image[pos] = clamp(round(c - 25 * island + sliver), 48, 255);
        continue;
      }
      if (land[pos] >= 0) {
        image[pos] = land[pos];
        continue;
      }
      if (c === 1 && x > 78 && x < 112) continue;
      const d = hypot(x - 160, y - 22);
      const ray = exp((-d * d) / 630);
      let shade = 18 + 0.32 * y + ray * 11 + exp(-((x - 160) ** 2) / 3200) * 4;
      if (d < 9.2) shade = 47;
      const cloudX = x + sin(t) * 1.5;
      for (const [a, b, w, h] of clouds) {
        const u = (cloudX - a) / w;
        if (abs(u) > 1) continue;
        const line =
          b - h * (1 - u * u) * (0.72 + 0.16 * cos(u * 8) + 0.09 * sin(17 * u) + 0.06 * sin(u * 37));
        if (y < line || y > b) continue;
        const edge = y - line;
        shade = clamp(32 + 4 * ray + 5 * u + 9 * exp(-edge * 0.6) + 1.8 * sin(0.28 * x + y * 0.57), 29, 47);
      }
      if (
        y >=
        42 -
          6 * exp(-(((x - 124) / 20) ** 2)) -
          3 * exp(-(((x - 90) / 12) ** 2)) +
          sin(0.27 * x) +
          0.5 * cos(x * 0.56)
      )
        shade = 23 + 5 * ray;
      if (y >= 44 - 3 * exp(-(((x - 96) / 23) ** 2)) + sin(0.19 * x)) shade = 20 + 5 * ray;
      image[pos] = clamp(round(shade), 16, 47);
    }
  return image;
}
const clouds = [
  [18, 14, 26, 6],
  [55, 22, 29, 14],
  [74, 22, 15, 6],
  [121, 30, 17, 5],
  [213, 12, 31, 10],
  [185, 15, 12, 3],
  [8, 26, 19, 4],
];
const land = Int16Array.from({ length: 240 * 45 }, (_, i) =>
  foreground(Math.floor(((i % 240) * 256) / 240), Math.floor((Math.floor(i / 240) * 192) / 160)),
);
