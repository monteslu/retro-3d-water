import { surf } from './surf.js';
import { palette } from './sea.js';
import { crest } from './crest.js';
import { fox } from './fox.js';
import { quantize } from './ridge-tiles.js';
import { readFileSync } from 'node:fs';
import { soundtrack } from './snes-music.js';

const tile = (dst, n, data) =>
  data.forEach((v, i) => {
    for (let p = 0; p < 4; p++)
      dst[n * 32 + (p & 2) * 8 + (p & 1) + 2 * (i >> 3)] |= ((v >> p) & 1) << (7 - (i & 7));
  });
const block = (pixels, j) =>
  Uint8Array.from(
    { length: 64 },
    (_, i) => pixels[(j >> 5) * 2048 + (j % 32) * 8 + (i >> 3) * 256 + (i % 8)],
  );
const color = (v) => ((v >> 19) & 31) | ((v >> 6) & 992) | ((v << 7) & 31744);
export function makeProject() {
  const ocean = Buffer.alloc(32768),
    foam = Buffer.alloc(16384),
    poses = Buffer.alloc(16384);
  const tiles = [],
    rings = [],
    files = { 'sea.bin': ocean, 'foam.bin': foam, 'poses.bin': poses };
  const banks = Array.from({ length: 8 }, () => Buffer.alloc(32768));
  for (let n = 0; n < 64; n++) {
    const image = surf(256, 224, n / 64),
      buf = banks[n >> 4],
      at = (n % 16) * 2048;
    for (let j = 0; j < 896; j++) {
      const t = block(image, j);
      if (j < 256) {
        if (!n) tile(ocean, j, t);
        buf.writeUInt16LE(j | 0x2000, at + 2 * j);
      } else tiles.push(t);
    }
    // Bake expanding wave fronts as sparse transparent BG2 maps.
    const front = new Uint8Array(256 * 144);
    const radius = 5 + 1.89 * n;
    if (n < 63)
      for (let y = -70; y < 70; y++)
        for (let x = -127; x < 127; x++) {
          const angle = Math.atan2(y * 1.94, x);
          const d =
            Math.hypot(x, y * 1.94) -
            radius +
            1.1 * Math.sin(angle * 5 + n * 0.24) +
            0.81 * Math.cos(angle * 12 - n * 0.2) +
            0.4 * Math.sin(angle * 18);
          const f = crest(d);
          const light = Math.sin(angle * 3 + n * 0.11) + 0.3 * Math.cos(angle * 16 + n * 0.13);
          if (Math.abs(f) > 0.55 + (n > 48 ? (n - 48) * 0.21 : 0)) {
            front[(y + 72) * 256 + x + 128] = Math.max(
              1,
              Math.min(9, Math.round(5.45 + f * 0.93 + light * 0.7)),
            );
          }
        }
    for (let j = 0; j < 576; j++) {
      const t = block(front, j);
      if (t.some(Boolean)) {
        for (let i = 0; i < 64; i++) if (!t[i]) t[i] = 5;
        t.dest = n * 576 + j;
        rings.push(t);
      }
    }
  }
  quantize(tiles, 768).forEach((t, i) => tile(ocean, 256 + i, t));
  tiles.forEach((t, i) =>
    banks[(i / 10240) | 0].writeUInt16LE(256 + t.id, ((i / 640) % 16 | 0) * 2048 + 512 + (i % 640) * 2),
  );
  quantize(rings, 511).forEach((t, i) =>
    tile(
      foam,
      i + 1,
      t.map((x) => (x === 5 ? 0 : x)),
    ),
  );
  rings.forEach((t) => {
    const n = (t.dest / 576) | 0;
    banks[4 + (n >> 4)].writeUInt16LE(1 + t.id + 0x2000, (n % 16) * 2048 + (t.dest % 576) * 2);
  });
  for (let n = 0; n < 16; n++) {
    const body = fox(15, (n >> 2) & 1, [0, 2, 4, 6][n & 3]),
      under = n >= 8;
    const image = new Uint8Array(32 * 32);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x - 16;
        let v = body[x - 4 + 24 * y] || 0;
        if (x < 4 || x >= 28) v = 0;
        if (under) {
          if ((x + y) % 5 !== 0) image[y * 32 + x] = [0, 2, 4, 7][v];
          continue;
        }
        const r = Math.hypot(dx, (y - 24) * 3.5);
        if (Math.abs(r - (13 + (n >> 2))) < 1.4) image[y * 32 + x] = r < 13 ? 7 : 9;
        if (y > 25) {
          const k = 12 + dx + Math.round(Math.sin(y * 4 + n) * 1.9);
          if (Math.abs(dx) < 8 && y & 1 && body[k + 24 * (49 - y)]) image[y * 32 + x] = 3;
        } else if (v) image[y * 32 + x] = [0, 1, 14, 9][v];
      }
    for (let j = 0; j < 16; j++)
      tile(
        poses,
        n * 16 + j,
        Uint8Array.from(
          { length: 64 },
          (_, i) => image[(j >> 2) * 256 + (j % 4) * 8 + (i >> 3) * 32 + (i % 8)],
        ),
      );
  }
  const inc = (path) => '\nincbin "' + path + '"\n';
  let asm =
    readFileSync(new URL('snes.asm', import.meta.url), 'utf8') +
    soundtrack() +
    'colors: dw ' +
    palette.map(color).join(',') +
    '\n';
  asm += 'org $818000' + inc('sea.bin') + 'org $828000' + inc('foam.bin') + inc('poses.bin');
  banks.forEach((buf, i) => {
    files['map' + i + '.bin'] = buf;
    asm += 'org $' + (131 + i).toString(16) + '8000' + inc('map' + i + '.bin');
  });
  asm += 'org $8fffff\ndb $ff\n';
  return { asm, files, ext: 'sfc' };
}
