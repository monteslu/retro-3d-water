import { readFileSync } from 'node:fs';
import { ocean } from './nes-ocean.js';
import { crest } from './crest.js';
import { quantize } from './ridge-tiles.js';
import { fox } from './fox.js';

// Each name table byte is a permanent slot. ExRAM picks a pattern and
// palette for that slot. Four 256 KiB pages carry consecutive wave phases.
export function makeProject() {
  const chr = Buffer.alloc(1 << 20),
    maps = Buffer.alloc(512 * 1024);
  function put(tile, fn) {
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const v = fn(x, y);
        for (let p = 0; p < 2; p++) chr[16 * tile + 8 * p + y] |= ((v >> p) & 1) << (7 - x);
      }
  }
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let f = 0; f < 24; f++) {
    const { ink, pal } = ocean(f / 24);
    for (let j = 0; j < 960; j++) {
      const bank = j < 256 ? 9 : 10 + ((j >> 8) - 1) * 6 + (f % 6);
      const base = (j % 32) * 8 + (j >> 5) * 2048;
      maps[f * 1024 + j] = bank + 64 * pal[j];
      put((Math.floor(f / 6) * 64 + bank) * 256 + (j & 255), (x, y) => ink[base + 256 * y + x]);
    }
  }
  // Learn 36 reusable ripple fragments from every frame of the wake.
  // Keep the codebook independent of the ocean phase and screen position.
  const fronts = [],
    samples = [];
  for (let n = 0; n < 52; n++) {
    const r = 7 + n * 2.15,
      rows = [];
    for (let y = -9; y <= 9; y++) {
      const line = [];
      for (let x = -15; x <= 15; x++) {
        if (Math.abs(Math.hypot(x * 8, y * 14.8) - r) > 21) continue;
        const t = new Uint8Array(64);
        let energy = 0;
        for (let k = 0; k < 64; k++) {
          const u = 8 * x + (k % 8) - 3.5,
            v = (8 * y + (k >> 3) - 3.5) * 1.85,
            theta = Math.atan2(v, u);
          const z =
            Math.hypot(u, v) -
            r +
            1.2 * Math.sin(theta * 5 + n * 0.18) +
            0.7 * Math.cos(theta * 11 - n * 0.09);
          const f = crest(z);
          t[k] = Math.max(0, Math.min(96, Math.round(40 + f * 17)));
          energy += Math.abs(f);
        }
        if (energy > 39) {
          samples.push(t);
          line.push([x, t]);
        }
      }
      rows.push(line);
    }
    fronts.push(rows);
  }
  const codebook = quantize(samples, 36);
  // Refine the initial split against per-pixel luminance error.
  for (let iteration = 0; iteration < 7; iteration++) {
    const totals = codebook.map(() => new Uint32Array(64)),
      counts = new Uint32Array(36);
    for (const t of samples) {
      let best = Infinity;
      for (let i = 0; i < 36; i++) {
        let err = 0;
        for (let j = 0; j < 64 && err < best; j++) err += (t[j] - codebook[i][j]) ** 2;
        if (err < best) {
          t.id = i;
          best = err;
        }
      }
      counts[t.id]++;
      for (let j = 0; j < 64; j++) totals[t.id][j] += t[j];
    }
    codebook.forEach((c, i) => {
      if (counts[i]) for (let j = 0; j < 64; j++) c[j] = totals[i][j] / counts[i];
    });
  }
  for (let page = 0; page < 4; page++)
    for (let slot = 0; slot < 256; slot++)
      codebook.forEach((c, k) =>
        put((page * 64 + 28 + k) * 256 + slot, (x, y) => {
          const light = c[x + 8 * y] / 32 + 0.23 * Math.sin((slot % 32) * 2.4 + page + y * 0.52 + x * 0.18);
          return Math.min(3, Math.max(0, Math.floor(light + (bayer[(y % 4) * 4 + (x % 4)] + 0.5) / 16)));
        }),
      );
  // Generate row programs for the expanding wave. Every frame gets an
  // 8 KiB PRG page with 6502 code and immediate tile selectors.
  for (let n = 0; n < 52; n++) {
    let off = (n + 4) * 8192;
    function emit(...ins) {
      for (const v of ins) maps[off++] = v;
    }
    for (let y = -9; y <= 9; y++) {
      const line = fronts[n][y + 9].map(([x, t]) => [x, 28 + t.id + 64]);
      if (!line.length) continue;
      // indexed row pointers, clamped to a discard area outside the sea
      emit(0xbd, 0x00 + 9 + y, 7, 0x85, 9, 0xbd, 0x40 + 9 + y, 7, 0x85, 10);
      for (const [x, tile] of line) {
        emit(
          0xa4,
          22,
          0x98,
          0x18,
          0x69,
          x + 16,
          0xa8,
          0xc0,
          16,
          0x90,
          8,
          0xc0,
          48,
          0xb0,
          4,
          0xa9,
          tile,
          0x91,
          9,
        );
      }
    }
    emit(0x60);
    if (off > (n + 5) * 8192) throw Error('ring bank overflow');
  }
  // Six poses in the first 1 KiB sprite page.
  for (let turn = 0; turn < 3; turn++)
    for (let pose = 0; pose < 2; pose++) {
      const pic = fox(15, pose, turn * 2);
      for (let k = 0; k < 9; k++)
        put(1 + (turn * 2 + pose) * 9 + k, (x, y) => pic[24 * (y + 8 * Math.floor(k / 3)) + (k % 3) * 8 + x]);
    }
  for (let i = 0; i < 8; i++)
    put(55 + i, (x, y) => (Math.abs(Math.hypot(x - 3.5, y - 3.5) - (1 + (i % 3))) < 0.55 ? 3 : 0));
  // Reserve the last sprite page for paws, a broken reflection and spray.
  for (let i = 0; i < 8; i++) {
    put(34 * 64 + i, (x, y) => {
      const d = Math.hypot((x - 3.5) * 0.68, y - 3.5);
      return d < 1.4 ? 3 : d < 2.25 ? 2 : d < 3.1 ? 1 : 0;
    });
    for (let side = 0; side < 2; side++)
      put(34 * 64 + 8 + 2 * i + side, (x, y) => {
        const u = x + 8 * side - 8 + Math.sin(i * 0.77 + y * 3) * 2.8;
        if (Math.abs(u) > 8 - y * 0.54 || y % 2 === 1) return 0;
        return y > 4 ? 1 : Math.abs(u) < 3 ? 2 : 1;
      });
    put(34 * 64 + 24 + i, (x, y) => (Math.hypot(x - 4, (y - 4) / 1.32) < 1.9 - i * 0.17 ? 3 : 0));
  }
  for (let direction = 0; direction < 3; direction++) {
    const pic = fox(15, 2, direction * 2);
    for (let k = 0; k < 6; k++)
      put(
        34 * 64 + 32 + 6 * direction + k,
        (x, y) => pic[24 * (24 + y + 8 * ((k / 3) | 0)) + (k % 3) * 8 + x],
      );
  }
  let data = '';
  const ptr = [];
  // Build a sparse ring of sprite tiles. Limit to eight per row including
  // the swimmer, retaining both sides of the wave as it widens.
  for (let i = 0; i < 32; i++) {
    const r = 6 + i * 0.56,
      items = [];
    for (let y = -32; y < 32; y += 8) {
      const row = [];
      for (let x = -72; x < 72; x += 8) {
        const pixels = [];
        for (let k = 0; k < 64; k++) {
          const u = x + (k % 8),
            v = y + (k >> 3),
            a = Math.atan2(v * 2.17, u);
          const q =
            Math.hypot(u, v * 2.17) - r + 0.8 * Math.sin(a * 7 + i * 0.2) + 0.5 * Math.cos(a * 11 - i * 0.14);
          const sun = Math.cos(a * 5 + i * 0.17) + Math.sin(a * 8 + i * 0.11);
          pixels.push(
            q > -1.5 && q < 1.8 && sun > i / 21 - 1.6
              ? sun > 0.05
                ? 3
                : 2
              : q < -1.6 && q > -3.4 && sun > -0.7
                ? 1
                : 0,
          );
        }
        const strength = pixels.reduce((a, b) => a + b, 0);
        if (strength) row.push({ x, y, pixels, strength });
      }
      for (const side of [-1, 1])
        items.push(
          ...row
            .filter((p) => p.x * side > 0 || (p.x === 0 && side > 0))
            .sort((a, b) => b.strength - a.strength)
            .slice(0, y === -8 || y === 0 ? 3 : 4),
        );
    }
    ptr.push('ring' + i);
    data += 'ring' + i + ': .byte ' + items.length + '\n';
    items.forEach(({ x, y, pixels }, k) => {
      put(64 + i * 64 + k, (u, v) => pixels[v * 8 + u]);
      data += '.byte ' + [x + 80, y + 40, k + 64].join(',') + '\n';
    });
  }
  const bytes = (name, arr) => name + ': .byte ' + arr.join(',') + '\n';
  const asm =
    `.segment "HEADER"
 .byte $4e,$45,$53,$1a,32,128,$50,0,0,0,0,0,0,0,0,0
.segment "WATER"
.incbin "maps.bin",0,507904
.segment "CHR"
.incbin "water.chr"
.segment "AUX"
` +
    data +
    bytes(
      'ringLo',
      ptr.map((p) => '<' + p),
    ) +
    bytes(
      'ringHi',
      ptr.map((p) => '>' + p),
    ) +
    bytes(
      'rowsLo',
      Array.from({ length: 50 }, (_, j) => (j < 18 || j >= 38 ? 128 : ((j - 9) * 32 - 16) & 255)),
    ) +
    bytes(
      'rowsHi',
      Array.from({ length: 50 }, (_, j) => (j < 18 || j >= 38 ? 7 : 3 + (((j - 9) * 32 - 16) >> 8))),
    ) +
    bytes(
      'leaps',
      Array.from({ length: 39 }, (_, i) => Math.round(i * (38 - i) * 0.113)),
    ) +
    bytes(
      'pages',
      Array.from({ length: 24 }, (_, i) => (i / 6) | 0),
    ) +
    readFileSync(new URL('nes.s', import.meta.url), 'utf8');
  const cfg = `MEMORY {
 HEADER:start=0,size=16,file=%O;
 WATER:start=0,size=507904,file=%O,fill=yes;
 AUX:start=$c000,size=8192,file=%O,fill=yes;
 FIXED:start=$e000,size=8186,file=%O,fill=yes;
 VECTORS:start=$fffa,size=6,file=%O;
 CHR:start=0,size=1048576,file=%O;
 }
 SEGMENTS {
 HEADER:load=HEADER,type=ro;
 WATER:load=WATER,type=ro;
 AUX:load=AUX,type=ro;
 FIXED:load=FIXED,type=ro;
 VECTORS:load=VECTORS,type=ro;
 CHR:load=CHR,type=ro;
 }`;
  return { asm, cfg, files: { 'maps.bin': maps, 'water.chr': chr }, ext: 'nes' };
}
