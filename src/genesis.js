import { sea, palette, source, casts } from './gba-water.js';
import { quantize } from './amiga-tiles.js';
const store = (buf, at, p) => {
  for (let i = 0; i < 64; i += 2) buf[at + (i >> 1)] = p[i] * 16 + p[i + 1];
};
export function makeProject() {
  const world = Buffer.alloc(32 * 32768),
    actors = Buffer.alloc(10272 + 64 * 384 + 28 * 3072);
  palette.forEach((v, i) =>
    actors.writeUInt16BE(((v >> 20) & 14) | ((v >> 8) & 224) | ((v << 4) & 3584), i * 2),
  );
  for (let n = 0; n < 32; n++) {
    const f = sea(320, 224, n / 32),
      t = [],
      b = world.subarray(n * 32768);
    for (let j = 0; j < 1120; j++) {
      const a = 8 * (j % 40) + 2560 * ((j / 40) | 0);
      const tile = Uint8Array.from({ length: 64 }, (_, i) => f[a + (i & 7) + (i >> 3) * 320]);
      if (j < 320) store(actors, 32 + j * 32, tile);
      else t.push(tile);
    }
    quantize(t, 480).forEach((p, i) => store(b, i * 32, p));
    for (let j = 0; j < 1120; j++)
      b.writeUInt16BE(
        j < 320 ? 960 + j : (n & 1) * 480 + t[j - 320].id,
        15360 + 128 * ((j / 40) | 0) + 2 * (j % 40),
      );
  }
  const models = casts();
  for (let i = 0; i < 64; i++) {
    for (let j = 0; j < 12; j++) {
      let top = 8 * ((j / 3) | 0) + (i & 16 ? 0 : 6);
      let p = Uint8Array.from({ length: 64 }, (_, k) => {
        let y = top + (k >> 3),
          x = (j % 3) * 8 + (k % 8);
        const c = models[(i % 32) * 960 + 24 * y + x];
        if (i >= 32) return !c ? 0 : c == 1 ? 1 : c == 14 ? 3 : 7;
        return y >= (i & 16 ? 29 : 35) ? 0 : c;
      });
      store(actors, 10272 + i * 384 + j * 32, p);
    }
  }
  // One quadrant of a double annular wavefront fits 84 sprite tiles.
  // The VDP reconstructs the other three with its native flip bits.
  for (let i = 0; i < 28; i++) {
    const b = actors.subarray(10272 + 64 * 384 + i * 3072);
    function wave(x, y) {
      const r = Math.hypot(x, y * 2.38),
        a = Math.atan2(y * 2.38, x);
      const f = Math.sin(a * 8 + 0.33 * i) + Math.cos(a * 17 - 0.31 * i);
      const d = r - (8 + 3.7 * i) + f * 0.62;
      if (i > 22 && Math.sin(11 * a) * Math.sin(21 * a) > (27 - i) * 0.17) return 0;
      if (d > 1 && d < 2.6 && f > 0.15) return 7;
      if (d <= 1 && d >= -1.35) return i > 23 || f < -1 ? 8 : 9;
      if (d < -1.35 && d > -4.6) return i > 21 ? 4 : 2;
      if (d <= -4.6 && d > -6 && f > 0.1) return 5;
      if (d < -10 && d > -12.2 && f > -0.33) return i < 23 ? 8 : 6;
      if (d < -12.2 && d > -14.5 && f > 0.3) return 3;
      return 0;
    }
    let index = 0;
    for (let row = 0; row < 2; row++)
      for (let block = 0; block < 4; block++)
        for (let col = 0; col < (block === 3 ? 2 : 4); col++)
          for (let sub = 0; sub < 3; sub++)
            store(
              b,
              32 * index++,
              Uint8Array.from({ length: 64 }, (_, j) =>
                wave(block * 32 + col * 8 + (j & 7) + 0.5, row * 24 + sub * 8 + (j >> 3) + 0.5),
              ),
            );
    const drop = Buffer.alloc(64);
    for (const j of [19, 20, 26, 27, 29, 34, 36, 37, 43, 44]) drop[j] = j < 29 ? 9 : 7;
    store(b, 84 * 32, drop);
  }
  return {
    sources: { 'main.c': source('genesis.c'), 'assets.s': source('genesis.s') },
    files: { 'actors.bin': actors, 'world.bin': world },
    language: 'c',
    ext: 'bin',
  };
}
