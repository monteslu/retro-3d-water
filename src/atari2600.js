import { source } from './swim.js';
import { sea } from './sea.js';
export function makeProject() {
  const image = Buffer.alloc(44 * 2048);
  for (let a = 0; a < 88; a++) {
    const p = sea(40, 84, a / 88);
    const tones = p.map((v, i) => {
      const y = (i / 40) | 0;
      if (y < 12) return v >= 8 ? 3 : v >= 7 ? 1 : 0;
      if (y < 25) return v >= 10 || v < 4 ? 3 : 0;
      const light = v - 2.6 - (3.5 * (y - 24)) / 60;
      return light > 1.2 ? 3 : light > 0.25 ? 2 : light > -0.25 ? 1 : 0;
    });
    for (let y = 0; y < 84; y++) {
      for (let x = 0; x < 40; x++) {
        const bit = x % 20;
        const mask = bit < 4 ? 16 << bit : bit < 12 ? 128 >> (bit - 4) : 1 << (bit - 12);
        for (let plane = 0; plane < 2; plane++) {
          // Four 256-byte pages per phase. Each stores the six TIA
          // playfield registers in columns of 42 bytes for indexed reads.
          const strip = (x >= 20 ? 3 : 0) + (bit < 4 ? 0 : bit < 12 ? 1 : 2);
          const offset = a * 1024 + (2 * (y % 2) + plane) * 256 + strip * 42 + (y >> 1);
          if (tones[y * 40 + x] & (1 << plane)) image[offset] |= mask;
        }
      }
    }
  }
  const rings = Buffer.alloc(640);
  for (let n = 0; n < 13; n++) {
    for (let y = -5; y <= 5; y++)
      for (let x = 0; x < 8; x++) {
        const d = Math.hypot(x - 3.5, y * 1.25);
        if (Math.abs(d - (0.7 + n * 0.3)) < 0.6 || (n > 6 && Math.abs(d - (n * 0.3 - 1.4)) < 0.38))
          rings[256 * ((n / 5) | 0) + 48 * (n % 5) + 42 + y] |= 128 >> x;
      }
  }
  const data = [];
  for (let i = 0; i < 640; i += 16) data.push('    .byte ' + rings.subarray(i, i + 16).join(','));
  const lines = ['    processor 6502', '    org 0'];
  for (let i = 0; i < image.length; i += 32) lines.push('    .byte ' + image.subarray(i, i + 32).join(','));
  lines.push(source('atari2600.asm').replace('RINGDATA', data.join('\n')));
  return {
    files: {},
    asm: lines.join('\n'),
    ext: 'bin',
  };
}
