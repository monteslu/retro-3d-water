import { spray, wake } from './snes-spray.js';
import { colors, skylineTile, oceanFrame, quadrant } from './snes-bay.js';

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
    files = { 'sea.bin': ocean, 'foam.bin': foam, 'poses.bin': poses };
  const banks = Array.from({ length: 12 }, () => Buffer.alloc(32768));
  for (let n = 0; n < 64; n++) {
    const image = oceanFrame(n),
      buf = banks[n >> 4],
      at = (n % 16) * 2048;
    for (let j = 0; j < 896; j++) {
      const t = block(image, j);
      if (j < 256) {
        const sky = skylineTile(j);
        if (!n) tile(ocean, j, sky.data);
        buf.writeUInt16LE(j | 0x2000 | (sky.index << 10), at + 2 * j);
      } else tiles.push(t);
    }
    const q = quadrant(n),
      map = banks[4 + (n >> 4)],
      chr = banks[8 + (n >> 4)].subarray(at, at + 2048);
    let id = 0;
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 16; x++) {
        const t = Uint8Array.from({ length: 64 }, (_, i) => q[(8 * y + (i >> 3)) * 128 + x * 8 + (i % 8)]);
        if (!t.some(Boolean)) continue;
        if (++id > 64) throw Error('ring overflow ' + n);
        tile(chr, id - 1, t);
        for (let flip = 0; flip < 4; flip++) {
          const tx = flip & 1 ? 15 - x : 16 + x,
            ty = flip & 2 ? 8 - y : 9 + y;
          map.writeUInt16LE(id | (flip & 2 ? 0x2c00 : 0x3000) | (flip << 14), at + 2 * (ty * 32 + tx));
        }
      }
  }
  // Choose the closest surface tile with extra weight on boundary
  // pixels. This avoids grid lines where the sun crosses tile seams.
  const dictionary = quantize(tiles, 768);
  const edges = Uint8Array.from({ length: 64 }, (_, j) =>
    j < 8 || j > 55 || (j & 7) === 0 || (j & 7) === 7 ? 3 : 1,
  );
  const means = dictionary.map((t) => t.reduce((n, v) => n + v, 0));
  for (const t of tiles) {
    const mean = t.reduce((n, v) => n + v, 0);
    let best = Infinity;
    for (let i = 0; i < dictionary.length; i++) {
      if ((mean - means[i]) ** 2 > best * 64) continue;
      const c = dictionary[i];
      let err = 0;
      for (let j = 0; j < 64 && err < best; j++) err += edges[j] * (t[j] - c[j]) ** 2;
      if (err < best) {
        t.id = i;
        best = err;
      }
      if (!best) break;
    }
  }
  dictionary.forEach((t, i) => tile(ocean, 256 + i, t));
  tiles.forEach((t, i) =>
    banks[(i / 10240) | 0].writeUInt16LE(0x900 + t.id, ((i / 640) % 16 | 0) * 2048 + 512 + (i % 640) * 2),
  );
  for (let n = 0; n < 12; n++) {
    const body = fox(15, (n >> 2) & 1, [0, 2, 4, 6][n & 3]),
      under = n >= 8;
    const image = new Uint8Array(32 * 32);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const dx = x - 16;
        let v = body[x - 4 + 24 * y] || 0;
        if (x < 4 || x >= 28) v = 0;
        if (under) {
          image[y * 32 + x] = [0, 2, 4, 7][v];
          continue;
        }
        const r = Math.hypot(dx, (y - 24) * 3.5);
        if (r < 13 && y > 23) image[y * 32 + x] = 3;
        if (Math.abs(r - (13 + (n >> 2))) < 1.1) image[y * 32 + x] = r < 13 ? 6 : 8;
        if (y >= 23 && y <= 25 && Math.abs(dx) > 7 && Math.abs(dx) < 12)
          image[y * 32 + x] = y === 25 ? 14 : 9;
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
    spray(poses, tile) +
    wake(poses, tile) +
    'colors: dw ' +
    colors.map(color).join(',') +
    '\n';
  asm += 'org $818000' + inc('sea.bin') + 'org $828000' + inc('foam.bin') + inc('poses.bin');
  banks.forEach((buf, i) => {
    files['map' + i + '.bin'] = buf;
    asm += 'org $' + (131 + i).toString(16) + '8000' + inc('map' + i + '.bin');
  });
  asm += 'org $8fffff\ndb $ff\n';
  return { asm, files, ext: 'sfc' };
}
