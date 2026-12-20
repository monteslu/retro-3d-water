import { source, casts } from './gba-water.js';
import { colors, waves, crest, wake, stroke } from './genesis-bay.js';
const store = (buf, at, p) => {
  for (let i = 0; i < 64; i += 2) buf[at + (i >> 1)] = p[i] * 16 + p[i + 1];
};
export function makeProject() {
  const world = Buffer.alloc(48 * 32768),
    actors = Buffer.alloc(60160 + 3 * 32 * 3072 + 4096);
  colors.forEach((v, i) =>
    actors.writeUInt16BE(((v >> 20) & 14) | ((v >> 8) & 224) | ((v << 4) & 3584), i * 2),
  );
  const { frames, common } = waves();
  common.forEach((p, j) => store(actors, 34944 + j * 32, p));
  for (let n = 0; n < 48; n++) {
    const frame = frames[n],
      b = world.subarray(n * 32768);
    if (!n) for (let j = 0; j < 320; j++) store(actors, 128 + j * 32, frame[j]);
    frame.moving.forEach((p, j) => store(b, j * 32, p));
    for (let j = 0; j < 1120; j++) {
      const id = frame[j].id;
      const entry = j < 320 ? 960 + j : 0x2000 + (id < 150 ? (n & 1) * 150 + id : id);
      b.writeUInt16BE(entry, 15360 + 128 * Math.floor(j / 40) + 2 * (j % 40));
    }
  }
  for (let frame = 0; frame < 16; frame++)
    for (let j = 0; j < 8; j++)
      store(
        actors,
        56064 + frame * 256 + j * 32,
        Uint8Array.from({ length: 64 }, (_, i) =>
          wake(frame, 8 * (j >> 1) + (i & 7), 8 * (j & 1) + (i >> 3)),
        ),
      );
  for (let frame = 0; frame < 16; frame++)
    for (let j = 0; j < 8; j++)
      store(
        actors,
        355072 + frame * 256 + j * 32,
        Uint8Array.from({ length: 64 }, (_, k) =>
          stroke(frame, (j >> 1) * 8 + (k & 7) + 0.5, (j & 1) * 8 + (k >> 3) + 0.5),
        ),
      );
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
      store(actors, 10368 + i * 384 + j * 32, p);
    }
  }
  // One quadrant of a double annular wavefront fits 84 sprite tiles.
  // The VDP reconstructs the other three with its native flip bits.
  for (let depth = 0; depth < 3; depth++)
    for (let i = 0; i < 32; i++) {
      const b = actors.subarray(60160 + (32 * depth + i) * 3072);
      let index = 0;
      for (let row = 0; row < 2; row++)
        for (let block = 0; block < 4; block++)
          for (let col = 0; col < (block === 3 ? 2 : 4); col++)
            for (let sub = 0; sub < 3; sub++)
              store(
                b,
                32 * index++,
                Uint8Array.from({ length: 64 }, (_, j) =>
                  crest(block * 32 + col * 8 + (j & 7) + 0.5, row * 24 + sub * 8 + (j >> 3) + 0.5, i, depth),
                ),
              );
      // Suppress blank sprite rectangles to reserve scanline bandwidth
      // for the overlapping strokes. Track the mask of the resident frame.
      let mask = 0;
      for (let j = 0; j < 8; j++) {
        const start = (j >> 2) * 42 + (j & 3) * 12;
        if (b.subarray(start * 32, (start + ((j & 3) === 3 ? 6 : 12)) * 32).some(Boolean)) mask |= 1 << j;
      }
      b[2720] = mask;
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
