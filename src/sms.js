import { readFileSync } from 'node:fs';
import { palette, bake, tileActor, table } from './water-tiles.js';
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const rgb = [
  ...palette,
  ...[0, 1, 2, 2, 3, 4, 5, 7, 8, 9, 0, 0].map((i) => palette[i]),
  0x120e24,
  0xff5914,
  0xfff9dd,
  0x3adcf0,
];
const sega = [
  0x10, 0x20, 0x24, 0x34, 0x38, 0x39, 0x3d, 0x3e, 0x3f, 0x3f, 0x14, 0x18, 0x1e, 0x1f, 0x07, 0x12, 0, 0x20,
  0x20, 0x24, 0x34, 0x38, 0x39, 0x3d, 0x3e, 0x3f, 0, 0, 0, 7, 63, 62,
];
export function makeProject(gg = false) {
  const {
    banks: [tiles],
    maps,
    stamps,
  } = bake(gg ? 160 : 256, gg ? 144 : 192, 'sega');
  const rom = Buffer.alloc(1 << 20),
    patterns = rom.subarray(51 * 16384);
  function pack(tile, id) {
    tile.forEach((p, j) => {
      for (let b = 0; b < 4; b++) patterns[id * 32 + (j >> 3) * 4 + b] |= ((p >> b) & 1) << (7 - (j & 7));
    });
  }
  tiles.forEach(pack);
  const actors = Buffer.alloc(72 * 32);
  for (let n = 0; n < 12; n++)
    tileActor(((n / 3) | 0) * 2, n % 3, (t, j) => {
      t.forEach((p, i) => {
        for (let b = 0; b < 4; b++)
          actors[32 * (n * 6 + j) + (i >> 3) * 4 + b] |= (((p ? p + 11 : 0) >> b) & 1) << (7 - (i & 7));
      });
    });
  for (let i = 0; i < 48; i++) {
    const off = (i + 2) * 16384;
    maps[i].forEach((t, j) =>
      rom.writeUInt16LE(t, off + 2 * (gg ? 102 + ((j / 20) | 0) * 32 + (j % 20) : j)),
    );
  }

  stamps.forEach((s, i) => {
    if (s.length / 3 > 255) throw Error('too many ripple tiles');
    rom.set([s.length / 3, ...s], (i + 2) * 16384 + 4096);
  });
  const colors = gg ? rgb.flatMap((v) => [((v >> 20) & 15) | ((v >> 8) & 240), (v >> 4) & 15]) : sega;
  return {
    language: 'c',
    ext: gg ? 'gg' : 'sms',
    sources: {
      'main.c':
        '#define GEAR ' +
        Number(gg) +
        '\n' +
        table('colors', colors) +
        table('fox', actors) +
        read('sms.c').replace('/*PAD*/', read('water-pad.c')),
    },
    pack(code) {
      if (code.length !== 32768) throw Error('header mismatch');
      rom.set(code);
      return rom;
    },
  };
}
