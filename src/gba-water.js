// Water data shared by the framebuffer ports.
import { sea, palette } from './sea.js';
import { fox } from './fox.js';
import { readFileSync } from 'node:fs';
export { sea, palette };
export const source = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
export const casts = () =>
  Buffer.concat(
    Array.from({ length: 32 }, (_, p) => {
      let v = fox(p >= 16 ? 15 : 7, (p >> 3) & 1, p & 7);
      return Buffer.from(v.map((x) => [0, 1, 14, 9][x]));
    }),
  );
export function engine(w, h, scale) {
  // Store the vertical intersections of each ripple age. Rendering a column
  // costs two traced points regardless of the radius. Signed subpixel phase
  // for the two sides is independent so the water never mirrors perfectly.
  let offsets = [0],
    data = [];
  for (let n = 0; n < 28; n++) {
    let r = 7 + 4 * n;
    for (let x = -r; x <= r; x++) {
      let q = Math.sqrt(1 - (x * x) / (r * r)),
        a = Math.acos(x / r);
      for (let sign of [1, -1]) {
        const f = Math.cos(5 * a + sign * n * 0.25) + 0.6 * Math.cos(sign * a * 12 + n * 0.32);
        let y = Math.round(q * (r * 0.46 + f));
        data.push((y << 2) + (f < -0.6 ? 0 : f > 0.5 ? 2 : 1));
      }
    }
    offsets.push(data.length);
  }
  return (
    '#define W ' +
    w +
    '\n#define H ' +
    h +
    '\n#define SPEED ' +
    scale +
    '\n' +
    'static const unsigned short starts[]={' +
    offsets +
    '};\n' +
    'static const unsigned char lines[]={' +
    data +
    '};\n' +
    source('gba-water.h')
  );
}
